/* Three-room cave prototype. The world starts as one solid rock volume, then
 * chambers and bent descent tunnels are carved out of it. This gives every
 * teaching layer a real ceiling and prevents sightlines into later areas. */
const DIVE_LEVELS = Object.freeze({shallow:56,middle:31,deep:6});

const SHALLOW_SHELF = Object.freeze({x:40,z:128,radius:28,height:DIVE_LEVELS.shallow,ramp:4});
const MID_SHELF = Object.freeze({x:72,z:80,radius:27,height:DIVE_LEVELS.middle,ramp:4});
const BLUE_HOLE = Object.freeze({x:68,z:98,radius:5,bottom:DIVE_LEVELS.middle});
const DEEP_HOLE = Object.freeze({x:36,z:46,radius:5,bottom:DIVE_LEVELS.deep});

const CAVE_CHAMBERS = Object.freeze([
  {id:'shallow',name:'浅海穹窟',x:40,z:128,rx:30,rz:24,floor:DIVE_LEVELS.shallow,roof:24},
  {id:'middle',name:'中层石厅',x:72,z:80,rx:29,rz:24,floor:DIVE_LEVELS.middle,roof:23},
  {id:'deep',name:'深海洞庭',x:43,z:30,rx:31,rz:23,floor:DIVE_LEVELS.deep,roof:22},
]);

// These side rooms are deliberately simple, flat sockets for future lessons.
// A short neck keeps each room readable as a destination rather than scenery.
const LESSON_ROOMS = Object.freeze([
  {id:'shallow-lesson',x:84,z:132,rx:11,rz:9,floor:DIVE_LEVELS.shallow,roof:14},
  {id:'shallow-west',x:16,z:132,rx:10,rz:9,floor:DIVE_LEVELS.shallow,roof:14},
  {id:'shallow-south',x:62,z:150,rx:10,rz:8,floor:DIVE_LEVELS.shallow,roof:13},
  {id:'shallow-north',x:40,z:98,rx:10,rz:8,floor:DIVE_LEVELS.shallow,roof:13},
  {id:'shallow-east',x:74,z:120,rx:9,rz:9,floor:DIVE_LEVELS.shallow,roof:13},
  {id:'middle-lesson',x:31,z:84,rx:10,rz:10,floor:DIVE_LEVELS.middle,roof:14},
  {id:'middle-east',x:97,z:80,rx:9,rz:10,floor:DIVE_LEVELS.middle,roof:14},
  {id:'middle-west',x:38,z:70,rx:9,rz:9,floor:DIVE_LEVELS.middle,roof:13},
  {id:'middle-north',x:52,z:54,rx:10,rz:8,floor:DIVE_LEVELS.middle,roof:13},
  {id:'middle-south',x:72,z:110,rx:10,rz:8,floor:DIVE_LEVELS.middle,roof:13},
  {id:'deep-lesson',x:88,z:29,rx:11,rz:9,floor:DIVE_LEVELS.deep,roof:14},
  {id:'deep-west',x:11,z:22,rx:9,rz:9,floor:DIVE_LEVELS.deep,roof:14},
  {id:'deep-south',x:62,z:9,rx:10,rz:8,floor:DIVE_LEVELS.deep,roof:13},
  {id:'deep-north',x:30,z:8,rx:9,rz:6,floor:DIVE_LEVELS.deep,roof:12},
  {id:'deep-east',x:80,z:40,rx:9,rz:8,floor:DIVE_LEVELS.deep,roof:13},
]);

// Natural columns interrupt long sightlines and make the halls feel excavated
// rather than mathematically empty. Their bases and caps flare into the cave.
const CAVE_COLUMNS = Object.freeze([
  {room:'shallow',x:18,z:126,radius:3.4},
  {room:'shallow',x:56,z:140,radius:2.8},
  {room:'middle',x:91,z:82,radius:3.5},
  {room:'middle',x:57,z:70,radius:2.8},
  {room:'deep',x:24,z:27,radius:3.6},
  {room:'deep',x:59,z:36,radius:3.1},
]);

// Low stepped shelves hug the perimeter. They provide authored-looking places
// for scenery while keeping the chamber centres and lesson sockets clear.
const CAVE_LEDGES = Object.freeze([
  {room:'shallow',x:53,z:117,rx:9,rz:5,height:2},
  {room:'shallow',x:24,z:140,rx:7,rz:4,height:2},
  {room:'middle',x:85,z:68,rx:8,rz:5,height:3},
  {room:'middle',x:58,z:91,rx:8,rz:5,height:2},
  {room:'deep',x:35,z:17,rx:8,rz:4,height:2},
  {room:'deep',x:59,z:27,rx:7,rz:5,height:3},
]);

// Capsules join the chambers. Each descent changes direction before dropping,
// so no straight ray can reveal the next teaching space from the previous one.
const CAVE_TUNNELS = Object.freeze([
  {radius:4.6,points:[[48,63,108],[62,63,104],[68,57,98]]},
  {radius:5.0,points:[[68,57,98],[68,42,98],[70,39,101]]},
  {radius:4.4,points:[[55,38,58],[42,38,52],[36,32,47]]},
  {radius:4.8,points:[[36,32,47],[36,20,46],[42,17,51]]},
  {radius:4.6,points:[[67,63,130],[75,63,132]]},
  {radius:4.6,points:[[45,38,83],[39,38,84]]},
  {radius:4.6,points:[[73,13,29],[79,13,29]]},
  // Side caves: two extra pockets per layer, joined by short bent tunnels.
  {radius:3.6,points:[[26,58,130],[20,58,132],[17,58,132]]},
  {radius:3.6,points:[[55,60,142],[62,60,149]]},
  {radius:3.6,points:[[90,40,81],[96,40,80]]},
  {radius:3.6,points:[[60,40,66],[52,40,55]]},
  {radius:3.6,points:[[30,14,28],[20,14,22],[12,14,22]]},
  {radius:3.6,points:[[58,14,24],[62,14,10]]},
  {radius:3.4,points:[[40,58,110],[40,58,100]]},
  {radius:3.4,points:[[66,60,124],[74,60,120]]},
  {radius:3.4,points:[[46,40,78],[38,40,70]]},
  {radius:3.4,points:[[72,40,102],[72,40,110]]},
  {radius:3.4,points:[[34,14,22],[30,14,10]]},
  {radius:3.4,points:[[72,14,32],[80,14,40]]},
]);

const REEF_MAP = Object.freeze({
  size:160,
  alcoves:[],
  rocks:[
    [21,137,2.0],[34,143,1.5],[55,132,1.8],[28,116,1.3],
    [57,88,2.0],[76,91,1.5],[89,77,1.8],[68,66,1.4],
    [23,34,2.1],[41,18,1.5],[58,35,1.8],[36,43,1.3],
  ],
  kelp:[
    [22,132,4.8],[32,142,5.5],[48,139,4.2],[57,125,5.0],
    [55,82,4.7],[69,91,5.4],[83,88,4.1],[91,75,5.0],
    [24,28,4.0],[37,19,4.8],[52,24,4.2],[59,36,4.6],
  ],
  coral:[
    [27,137,1.5],[51,136,1.3],[31,115,1.2],
    [60,90,1.6],[84,88,1.3],[90,72,1.4],
    [27,36,1.7],[48,18,1.3],[60,32,1.5],
  ],
  fish:[
    [24,64,132,1.0],[37,68,139,.8],[52,65,132,.72],[44,70,117,.82],
    [56,41,82,.9],[69,44,91,.72],[84,40,84,.8],[89,43,70,.66],
    [25,15,29,.9],[42,18,20,.75],[58,14,34,.82],
  ],
});

const EXPEDITION = Object.freeze({
  minX:0,maxX:112,minZ:0,maxZ:160,height:88,chunkSize:16,
  spawn:{x:40,y:61,z:143},
  routes:[],
  chambers:CAVE_CHAMBERS,
  arches:[],
});

function chamberShape(room,x,z){
  const dx=(x-room.x)/room.rx,dz=(z-room.z)/room.rz;
  const q=dx*dx+dz*dz;
  if(q>=1)return null;
  const rim=q>.78?2:q>.58?1:0;
  const floor=room.floor+rim;
  const dome=Math.sqrt(Math.max(0,1-q));
  const ceiling=room.floor+9+Math.round(room.roof*dome*.62);
  return {q,floor,ceiling};
}

function distanceToSegment3D(x,y,z,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  const length2=dx*dx+dy*dy+dz*dz;
  const t=length2?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/length2)):0;
  return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t,z-a[2]-dz*t);
}

function insideTunnel(x,y,z){
  for(const tunnel of CAVE_TUNNELS){
    for(let i=1;i<tunnel.points.length;i++){
      if(distanceToSegment3D(x,y,z,tunnel.points[i-1],tunnel.points[i])<=tunnel.radius)return true;
    }
  }
  return false;
}

function getCaveFloorAt(x,z){
  let result=null;
  for(const room of [...CAVE_CHAMBERS,...LESSON_ROOMS]){
    const shape=chamberShape(room,x,z);
    if(shape&&(result===null||shape.floor>result))result=shape.floor;
  }
  return result;
}

function getCaveCeilingAt(x,z){
  let result=null;
  for(const room of [...CAVE_CHAMBERS,...LESSON_ROOMS]){
    const shape=chamberShape(room,x,z);
    if(shape&&(result===null||shape.ceiling>result))result=shape.ceiling;
  }
  return result;
}

function insideSupportColumn(x,y,z){
  for(const column of CAVE_COLUMNS){
    const room=CAVE_CHAMBERS.find(candidate=>candidate.id===column.room);
    const shape=chamberShape(room,column.x,column.z);
    if(!shape||y<shape.floor||y>shape.ceiling)continue;
    const half=(shape.ceiling-shape.floor)/2;
    const vertical=Math.abs((y-(shape.floor+shape.ceiling)/2)/half);
    const radius=column.radius*(.72+.34*Math.pow(vertical,1.7));
    if(Math.hypot(x-column.x,z-column.z)<=radius)return true;
  }
  return false;
}

function insideRaisedLedge(x,y,z){
  for(const ledge of CAVE_LEDGES){
    const room=CAVE_CHAMBERS.find(candidate=>candidate.id===ledge.room);
    const shape=chamberShape(room,x,z);
    if(!shape)continue;
    const q=((x-ledge.x)/ledge.rx)**2+((z-ledge.z)/ledge.rz)**2;
    if(q<=1&&y>=shape.floor&&y<room.floor+ledge.height)return true;
  }
  return false;
}

function shelfHeightAt(x,z){
  const shape=chamberShape(CAVE_CHAMBERS[0],x,z);
  return shape?shape.floor:0;
}

function middleHeightAt(x,z){
  const shape=chamberShape(CAVE_CHAMBERS[1],x,z);
  return shape?shape.floor:0;
}

function blueHoleFloorAt(x,z){
  return Math.hypot(x-BLUE_HOLE.x,z-BLUE_HOLE.z)<=BLUE_HOLE.radius?BLUE_HOLE.bottom:null;
}

function deepHoleFloorAt(x,z){
  return Math.hypot(x-DEEP_HOLE.x,z-DEEP_HOLE.z)<=DEEP_HOLE.radius?DEEP_HOLE.bottom:null;
}

function getSeabedHeight(x,z){
  const floor=getCaveFloorAt(x,z);
  return floor===null?DIVE_LEVELS.shallow+8:floor;
}

function getExpeditionVoxel(x,y,z){
  if(x<EXPEDITION.minX||x>=EXPEDITION.maxX||z<EXPEDITION.minZ||z>=EXPEDITION.maxZ||y<0||y>=EXPEDITION.height)return 0;

  if(insideSupportColumn(x,y,z)||insideRaisedLedge(x,y,z))return 1;

  // Carve the main halls and lesson sockets from the solid rock mass.
  for(const room of [...CAVE_CHAMBERS,...LESSON_ROOMS]){
    const shape=chamberShape(room,x,z);
    if(shape&&y>=shape.floor&&y<=shape.ceiling)return 0;
  }
  if(insideTunnel(x,y,z))return 0;

  // One narrow skylight gives the first chamber an open-water reference while
  // keeping the deeper rooms fully enclosed.
  if(Math.hypot(x-31,z-138)<=5&&y>=68)return 0;
  return 1;
}

class ExpeditionWorld extends VoxelWorld {
  constructor(){super(EXPEDITION.chunkSize);this.columns=new Map();}
  getVoxel(x,y,z){
    if(x<EXPEDITION.minX||x>=EXPEDITION.maxX||z<EXPEDITION.minZ||z>=EXPEDITION.maxZ||y<0||y>=EXPEDITION.height)return 0;
    const key=x+','+z;
    if(!this.columns.has(key)){
      const column=new Uint8Array(EXPEDITION.height);
      for(let level=0;level<EXPEDITION.height;level++)column[level]=getExpeditionVoxel(x,level,z);
      this.columns.set(key,column);
    }
    return this.columns.get(key)[y]||0;
  }
}
