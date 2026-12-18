// Static preview server plus the C++ compile endpoint used by the sorting
// programming trials. No packages or build step required.
//
//   node serve.mjs
//   HOST=0.0.0.0 PORT=4173 node serve.mjs
//   CXX="C:\msys64\mingw64\bin\g++.exe" node serve.mjs
//
// SECURITY: /api/compile compiles and runs arbitrary student code on this
// machine. That is fine for a trusted classroom LAN under a dedicated
// low-privilege account, but it is not a sandbox. For a public deployment, put
// Piston (Docker) or another isolated runner in front and keep this server
// bound to localhost.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const mime={
  '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8',
  '.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon',
  '.json':'application/json; charset=utf-8',
};

const port=Number(process.env.PORT||4173);
const host=process.env.HOST||'127.0.0.1';
const cxxCommand=(process.env.CXX||'g++').trim();
const compileTimeout=Number(process.env.COMPILE_TIMEOUT||10000);
const runTimeout=Number(process.env.RUN_TIMEOUT||3000);
const maxConcurrency=Math.max(1,Number(process.env.MAX_CONCURRENCY||3));
const maxRequestsPerMinute=Math.max(1,Number(process.env.MAX_REQUESTS_PER_MINUTE||30));
const maxCodeBytes=16000;
const maxBodyBytes=32768;
const maxStdoutBytes=65536;
const maxStderrBytes=8192;

const cxxParts=cxxCommand.split(/\s+/).filter(Boolean);
const cxxBin=cxxParts[0]||'g++';
const cxxPrefix=cxxParts.slice(1);
const cxxName=path.basename(cxxBin).toLowerCase();
const isMsvc=cxxName==='cl'||cxxName==='cl.exe';
const exeName=process.platform==='win32'?'main.exe':'main';

function compileArgs(){
  if(isMsvc)return [...cxxPrefix,'/nologo','/std:c++17','/EHsc','/Od','/Fe:'+exeName,'main.cpp'];
  return [...cxxPrefix,'-std=c++17','-O0','-o',exeName,'main.cpp'];
}

function compilerName(){
  return `${path.basename(cxxBin)}${cxxPrefix.length?` ${cxxPrefix.join(' ')}`:''}`;
}

function compilerMissingMessage(){
  return '找不到 g++。Linux 可以运行 sudo apt install g++；Windows 请安装 MinGW-w64 并把 bin 目录加入 PATH；也可以用 CXX 环境变量指定编译器，例如 CXX="C:\\msys64\\mingw64\\bin\\g++.exe"。';
}

/* ---------- process helpers ---------- */

function killTree(child){
  if(!child||child.killed)return;
  if(process.platform==='win32'){
    const killer=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{windowsHide:true});
    killer.on('error',()=>{try{child.kill('SIGKILL');}catch{}});
  }else{
    try{process.kill(-child.pid,'SIGKILL');}catch{try{child.kill('SIGKILL');}catch{}}
  }
}

function programEnv(dir){
  const env={PATH:process.env.PATH||'',HOME:dir,TMPDIR:dir,TEMP:dir,TMP:dir,LANG:'C'};
  for(const key of ['SystemRoot','WINDIR','COMSPEC','PATHEXT'])if(process.env[key])env[key]=process.env[key];
  return env;
}

function runCommand(command,args,cwd,timeout,env=process.env){
  return new Promise((resolve)=>{
    const started=Date.now();
    let stdout='',stderr='',outSize=0,errSize=0,timedOut=false,truncated=false,settled=false,timer;
    function finish(code,signal,extra={}){
      if(settled)return;
      settled=true;
      clearTimeout(timer);
      resolve({code,signal:signal||null,stdout,stderr,timedOut,truncated,duration:Date.now()-started,...extra});
    }
    let child;
    try{
      child=spawn(command,args,{cwd,env,windowsHide:true,detached:process.platform!=='win32'});
    }catch(error){
      resolve({code:-1,signal:null,stdout:'',stderr:String(error.message||error),timedOut:false,spawnError:true,duration:0});
      return;
    }
    timer=setTimeout(()=>{
      timedOut=true;
      killTree(child);
    },Math.max(100,timeout));
    child.stdout?.on('data',(chunk)=>{
      if(outSize>=maxStdoutBytes){truncated=true;return;}
      outSize+=chunk.length;
      stdout+=chunk.toString('utf8');
      if(outSize>=maxStdoutBytes){stdout=stdout.slice(0,maxStdoutBytes);truncated=true;}
    });
    child.stderr?.on('data',(chunk)=>{
      if(errSize>=maxStderrBytes){truncated=true;return;}
      errSize+=chunk.length;
      stderr+=chunk.toString('utf8');
      if(errSize>=maxStderrBytes){stderr=stderr.slice(0,maxStderrBytes);truncated=true;}
    });
    child.on('error',(error)=>{finish(-1,null,{spawnError:true,stderr:String(error.message||error)});});
    child.on('close',(code,signal)=>{finish(code??-1,signal);});
  });
}

/* ---------- compiler health ---------- */

let compilerCache=null;
async function compilerInfo(){
  if(compilerCache&&Date.now()-compilerCache.at<30000)return compilerCache.value;
  const result=await runCommand(cxxBin,[...cxxPrefix,...(isMsvc?['/Bv']:['--version'])],root,4000);
  const text=(result.stdout||result.stderr||'').trim();
  const versionLine=text.split(/\r?\n/).map((line)=>line.trim()).find(Boolean)||'';
  const value={
    name:compilerName(),
    version:versionLine.slice(0,120),
    ok:!result.spawnError,
  };
  compilerCache={at:Date.now(),value};
  return value;
}

/* ---------- rate limiting ---------- */

const requestLog=new Map();
function rateLimited(ip){
  const now=Date.now();
  const recent=(requestLog.get(ip)||[]).filter((time)=>now-time<60000);
  const limited=recent.length>=maxRequestsPerMinute;
  if(!limited)recent.push(now);
  requestLog.set(ip,recent);
  if(requestLog.size>800){
    for(const [key,times] of requestLog)if(!times.some((time)=>now-time<60000))requestLog.delete(key);
  }
  return limited;
}

/* ---------- HTTP helpers ---------- */

function sendJson(res,status,payload){
  const body=JSON.stringify(payload);
  res.writeHead(status,{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store',
    'Content-Length':Buffer.byteLength(body),
  });
  res.end(body);
}

function readJson(req){
  return new Promise((resolve,reject)=>{
    let size=0;
    const chunks=[];
    req.on('data',(chunk)=>{
      size+=chunk.length;
      if(size>maxBodyBytes){
        reject(Object.assign(new Error('body-too-large'),{status:413}));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end',()=>{
      try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}
      catch{reject(Object.assign(new Error('bad-json'),{status:400}));}
    });
    req.on('error',reject);
  });
}

/* ---------- API ---------- */

let activeCompiles=0;

async function handleHealth(res){
  const info=await compilerInfo();
  if(info.ok)sendJson(res,200,{ok:true,compiler:info});
  else sendJson(res,200,{ok:false,error:'compiler-missing',message:compilerMissingMessage(),compiler:info});
}

async function handleCompile(req,res){
  const ip=req.socket.remoteAddress||'unknown';
  if(rateLimited(ip)){
    sendJson(res,429,{ok:false,error:'rate-limited',message:'编译请求太频繁，等几秒再试。'});
    return;
  }
  if(activeCompiles>=maxConcurrency){
    sendJson(res,429,{ok:false,error:'busy',message:'已经有太多程序在编译，等几秒再试。'});
    return;
  }
  if(!/application\/json/i.test(req.headers['content-type']||'')){
    sendJson(res,415,{ok:false,error:'bad-content-type',message:'请求必须是 application/json。'});
    return;
  }
  let body;
  try{
    body=await readJson(req);
  }catch(error){
    sendJson(res,error.status||400,{ok:false,error:'bad-request',message:'请求格式不对。'});
    return;
  }
  const code=body?.code;
  if(typeof code!=='string'||!code.trim()){
    sendJson(res,400,{ok:false,error:'empty-code',message:'没有收到代码。'});
    return;
  }
  if(Buffer.byteLength(code,'utf8')>maxCodeBytes){
    sendJson(res,413,{ok:false,error:'code-too-large',message:'代码太长。这一关只需要几步短代码。'});
    return;
  }

  activeCompiles++;
  let dir=null;
  try{
    dir=await fsp.mkdtemp(path.join(os.tmpdir(),'abyss-cpp-'));
    await fsp.writeFile(path.join(dir,'main.cpp'),code,{encoding:'utf8',mode:0o600});
    const compile=await runCommand(cxxBin,compileArgs(),dir,compileTimeout);
    const info=await compilerInfo();
    if(compile.spawnError){
      sendJson(res,200,{ok:false,stage:'compile',error:'compiler-missing',message:compilerMissingMessage(),compiler:info,compile});
      return;
    }
    if(compile.timedOut){
      sendJson(res,200,{ok:false,stage:'compile',error:'compile-timeout',message:`编译超过 ${compileTimeout}ms，可能代码里有异常结构。`,compiler:info,compile});
      return;
    }
    if(compile.code!==0){
      sendJson(res,200,{ok:false,stage:'compile',error:'compile-error',compiler:info,compile});
      return;
    }
    const run=await runCommand(path.join(dir,exeName),[],dir,runTimeout,programEnv(dir));
    // A nonzero exit code is a normal teaching outcome (bounds guard, timeout,
    // crash). The frontend reads stdout/stderr; only a failed pipeline is
    // marked not-ok.
    sendJson(res,200,{ok:true,stage:'run',compiler:info,compile,run});
  }catch(error){
    sendJson(res,500,{ok:false,error:'server-error',message:`编译服务内部错误：${error?.message||error}`});
  }finally{
    activeCompiles--;
    if(dir)await fsp.rm(dir,{recursive:true,force:true}).catch(()=>{});
  }
}

/* ---------- static files ---------- */

function serveStatic(req,res,pathname){
  let file;
  try{
    file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403).end('Forbidden');return;}
  }catch{res.writeHead(400).end('Bad request');return;}
  fs.readFile(file,(error,data)=>{
    if(error){res.writeHead(404).end('Not found');return;}
    res.writeHead(200,{
      'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream',
      'Cache-Control':'no-cache',
    }).end(data);
  });
}

/* ---------- server ---------- */

http.createServer((req,res)=>{
  let pathname;
  try{
    pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  }catch{
    res.writeHead(400).end('Bad request');return;
  }
  if(pathname==='/api/health'){
    if(req.method!=='GET'){sendJson(res,405,{ok:false,error:'method-not-allowed'});return;}
    handleHealth(res).catch((error)=>{sendJson(res,500,{ok:false,error:'server-error',message:String(error?.message||error)});});
    return;
  }
  if(pathname==='/api/compile'){
    if(req.method!=='POST'){sendJson(res,405,{ok:false,error:'method-not-allowed'});return;}
    handleCompile(req,res).catch((error)=>{sendJson(res,500,{ok:false,error:'server-error',message:String(error?.message||error)});});
    return;
  }
  if(pathname.startsWith('/api/')){sendJson(res,404,{ok:false,error:'not-found'});return;}
  serveStatic(req,res,pathname);
}).listen(port,host,()=>{
  console.log(`ABYSS server: http://${host}:${port}`);
  console.log(`Compiler: ${compilerName()}`);
  console.log(`Limits: ${maxConcurrency} concurrent · ${maxRequestsPerMinute} requests/min · compile ${compileTimeout}ms · run ${runTimeout}ms`);
  if(host==='0.0.0.0'){
    const addresses=Object.values(os.networkInterfaces()).flat().filter((entry)=>entry&&entry.family==='IPv4'&&!entry.internal).map((entry)=>entry.address);
    if(addresses.length)console.log(`LAN: ${addresses.map((address)=>`http://${address}:${port}`).join('  ')}`);
  }
});
