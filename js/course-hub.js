/* Course navigation, lesson plans and depth unlocks. The curriculum is a
 * 10-topic x 3-depth matrix: every topic card shows its shallow, middle and
 * deep rows; a row can be playable, planned (shell tablet) or undesigned. */
(() => {
  'use strict';

  const SAVE_KEY='abyss-course-progress-v1';
  const GAME_PATH='games/karnaugh-hunt/index.html?embedded=1&mission=logic-kmap';
  const courseMap=document.querySelector('#course-map');
  const lessonModal=document.querySelector('#lesson-modal');
  const lessonFrame=document.querySelector('#lesson-frame');
  const cards=document.querySelector('#course-cards');
  const navButtons=[...document.querySelectorAll('[data-depth]')];
  const closeMapButton=document.querySelector('#close-course-map');
  const closeLessonButton=document.querySelector('#close-lesson');
  const toast=document.querySelector('#course-toast');

  const LAYERS=[
    {id:'shallow',tag:'I',name:'I 区',description:'先看见规则：一次运算、一个变量、一条语句。'},
    {id:'middle',tag:'II',name:'II 区',description:'把规则组织起来：结构、查找、状态与边界。'},
    {id:'deep',tag:'III',name:'III 区',description:'综合求解：把多种结构合在一起完成一个目标。'},
  ];
  const STATUS={built:{label:'已开放',cls:'is-built'},planned:{label:'规划中',cls:'is-planned'},undesigned:{label:'未设计',cls:'is-undesigned'}};

  // site: the 3D tablet id. Built rows open a level; planned rows are shells
  // that only guide the player to the tablet; undesigned rows have no tablet.
  const TOPICS=[
    {
      id:'operators',title:'运算符优先级',concept:'括号最优先，其次乘除，最后加减；用栈可以按顺序算完整个表达式。',
      layers:{
        shallow:[{title:'双栈走 3+4*5',status:'built',site:'operators-shallow'}],
        middle:[{title:'Shunting-yard',status:'built',site:'operators-middle'}],
        deep:[{title:'表达式解析器',status:'planned',site:'operators-deep'}],
      },
    },
    {
      id:'memory',title:'变量与内存',concept:'变量是盒子，类型决定盒子多大；数组、指针、链表只是不同的摆放方式。',
      layers:{
        shallow:[{title:'变量盒子与类型',status:'planned',site:'memory-shallow'},{title:'走一遍基础内存分配',status:'planned',site:'memory-shallow'}],
        middle:[{title:'数组与指针',status:'planned',site:'memory-middle'},{title:'布尔化简 · 卡诺图',status:'built',site:'kmap'}],
        deep:[{title:'结构体链表',status:'planned',site:'memory-deep'}],
      },
    },
    {
      id:'control',title:'控制流',concept:'顺序、分支、循环是三种基本走法；嵌套、跳转和状态机把它们组合起来。',
      layers:{
        shallow:[{title:'分别设计顺序 / 分支 / 循环',status:'planned',site:'control-shallow'}],
        middle:[{title:'嵌套结构（待确认）',status:'planned',site:'control-middle'},{title:'break / continue',status:'planned',site:'control-middle'},{title:'状态机',status:'planned',site:'control-middle'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
    {
      id:'functions',title:'函数',concept:'把一段过程命名、传参、返回，让同一段逻辑可以被复用。',
      layers:{
        shallow:[{title:'函数构建',status:'planned',site:'functions-shallow'}],
        middle:[{title:'未设计',status:'undesigned'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
    {
      id:'linear',title:'线性结构',concept:'栈后进先出，队列先进先出；它们决定了数据进出的一侧。',
      layers:{
        shallow:[{title:'栈的出入',status:'planned',site:'linear-shallow'},{title:'队列',status:'planned',site:'linear-shallow'}],
        middle:[{title:'未设计',status:'undesigned'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
    {
      id:'sorting',title:'排序与查找',concept:'比较和交换把顺序排好；顺序查找、二分和哈希分别用不同代价找到目标。',
      layers:{
        shallow:[{title:'小鱼冒泡排序',status:'built',site:'bubble'},{title:'简单查找',status:'planned',site:'sort-shallow'}],
        middle:[{title:'选择排序',status:'built',site:'selection'},{title:'二分查找',status:'planned',site:'sort-middle'},{title:'哈希表',status:'planned',site:'sort-middle'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
    {
      id:'recursion',title:'递归与分治',concept:'自己调用自己，直到触底；把大问题拆成相似的小问题再合并。',
      layers:{
        shallow:[{title:'简单递归',status:'planned',site:'recursion-shallow'}],
        middle:[{title:'未设计',status:'undesigned'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
    {
      id:'trees',title:'树',concept:'父子层级与分支路径；二叉树和堆用不同的堆叠规则组织数据。',
      layers:{
        shallow:[{title:'未设计',status:'undesigned'}],
        middle:[{title:'二叉树',status:'planned',site:'tree-middle'},{title:'堆',status:'planned',site:'tree-middle'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
    {
      id:'graphs',title:'图',concept:'地点是顶点，通路是边；邻接矩阵、BFS/DFS 和最小生成树回答不同的连接问题。',
      layers:{
        shallow:[{title:'未设计',status:'undesigned'}],
        middle:[{title:'邻接矩阵',status:'planned',site:'graph-middle'},{title:'BFS / DFS',status:'planned',site:'graph-middle'}],
        deep:[{title:'最小生成树',status:'planned',site:'graph-deep'}],
      },
    },
    {
      id:'strings',title:'字符串',concept:'字符序列的匹配与摘要；KMP 和字符串哈希用预处理换速度。',
      layers:{
        shallow:[{title:'未设计',status:'undesigned'}],
        middle:[{title:'KMP',status:'planned',site:'string-middle'}],
        deep:[{title:'未设计',status:'undesigned'}],
      },
    },
  ];
  const COMPREHENSIVE=[
    {depth:'shallow',title:'I 综合',description:'把运算符、变量、控制流串成一个小任务。',status:'undesigned'},
    {depth:'middle',title:'II 综合',description:'用线性结构、查找和状态机完成一次组合挑战。',status:'undesigned'},
    {depth:'deep',title:'III 最终检验',description:'Dijkstra + 字符串哈希，把图与字符串放在同一条航线上。',status:'planned',site:'deep-final'},
  ];

  function freshProgress(){return {version:2,operators:{completed:false,updatedAt:null},'operators-middle':{completed:false,updatedAt:null},bubble:{completed:false,updatedAt:null},selection:{completed:false,updatedAt:null},kmap:{levels:[0,0,0,0],completions:[0,0,0,0],updatedAt:null}};}
  // The gates are deliberately open while the per-depth comprehensive level is
  // still undisigned; they will return when that level exists.
  try {localStorage.removeItem(SAVE_KEY);} catch {}
  const progress=freshProgress();
  let selectedDepth='all';
  let lastFocus=null;
  let toastTimer=null;

  function saveProgress(){return true;}
  function completedCount(){return progress.kmap.levels.filter(level=>level>0).length;}
  function totalStars(){return progress.kmap.levels.reduce((sum,level)=>sum+level,0);}
  function gates(){return {middle:true,deep:true};}
  function builtCount(){return [progress.operators,progress['operators-middle'],progress.bubble,progress.selection].filter(item=>item.completed).length+(completedCount()===4?1:0);}
  function objective(){
    if(!progress.operators.completed)return 'operators-shallow';
    if(!progress.bubble.completed)return 'bubble';
    if(!progress.selection.completed)return 'selection';
    if(completedCount()<4)return 'kmap';
    return 'deep-final';
  }
  function publishProgress(){window.dispatchEvent(new CustomEvent('abyss:progress',{detail:{...gates(),objective:objective(),operatorsCompleted:progress.operators.completed,bubbleCompleted:progress.bubble.completed,selectionCompleted:progress.selection.completed,kmapCompleted:completedCount(),kmapStars:totalStars(),builtCount:builtCount()}}));}
  function showToast(message){
    toast.textContent=message;toast.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},5200);
  }
  function levelStatus(level){return STATUS[level.status]||STATUS.undesigned;}

  function refreshProgress(){
    const done=completedCount();
    const built=builtCount();
    const planned=TOPICS.reduce((sum,topic)=>sum+Object.values(topic.layers).flat().filter(level=>level.status==='planned').length,0);
    const undesigned=TOPICS.reduce((sum,topic)=>sum+Object.values(topic.layers).flat().filter(level=>level.status==='undesigned').length,0);
    const missionData={
      'operators-shallow':['运算符优先级','双栈手走 3+4×5：数字入数栈、符号入符栈，先乘后加算出 23。','靠近 I 区「运算符优先级」入口按 E'],
      bubble:['让排序交给程序','先在鱼群里手动排 6 条鱼，再分四步写 C++ 冒泡排序。','靠近 I 区「排序鱼群」按 E'],
      selection:['选择排序移到 II 区','先手动找 3 次最小，再分四步写选择排序；它现在是 II 区 6.排序与查找的第一关。','靠近 II 区「选择鱼群」按 E'],
      kmap:['完成卡诺图四关',`卡诺图已完成 ${done} / 4 关。`,'II 区卡诺图'],
      'deep-final':['III 最终检验','Dijkstra 与字符串哈希已经写进 III 最终检验的规划。','沿小地图前往 III 区课室'],
    };
    const currentId=objective();
    const sequence=['operators-shallow','bubble','selection','kmap','deep-final'];
    const currentIndex=Math.max(0,sequence.indexOf(currentId));
    const nextId=sequence[Math.min(currentIndex+1,sequence.length-1)];
    const current=missionData[currentId],next=missionData[nextId];
    const percentFor=(id)=>{
      if(id==='kmap')return Math.round(done/4*100);
      if(id==='deep-final')return 0;
      const key=id==='operators-shallow'?'operators':id;
      return progress[key]?.completed?100:0;
    };
    document.querySelector('#mission-peek-title').textContent=current[0];
    document.querySelector('#mission-peek-description').textContent=current[1];
    document.querySelector('#mission-peek-note').textContent=current[2];
    document.querySelector('#mission-next-title').textContent=nextId===currentId?'课程路线已完成':next[0];
    document.querySelector('#mission-current-percent').textContent=`${percentFor(currentId)}%`;
    document.querySelector('#mission-next-percent').textContent=nextId===currentId?'—':`${percentFor(nextId)}%`;
    document.querySelector('#world-objective-title').textContent=current[0];
    document.querySelector('#course-build-count').textContent=`${built} / 10 主题开放`;
    document.querySelector('#course-summary-progress').innerHTML=`<b>${built}</b> 个已开放 · <b>${planned}</b> 个规划中 · <b>${undesigned}</b> 个未设计`;
    document.querySelector('#lesson-status').textContent=`${done} / 4 关完成 · 最佳星级 ${totalStars()} / 12`;
    document.querySelector('#course-summary-topics').textContent=`10 个主题 · 3 层`;
    navButtons.forEach(button=>{button.classList.remove('is-locked');button.title='已开放课程区域';});
    publishProgress();
    if(!courseMap.hidden)renderCards();
  }

  function levelRow(level){
    const status=levelStatus(level);
    const item=document.createElement('div');
    item.className=`course-level ${status.cls}`;
    const dot=document.createElement('i');dot.className='course-level__dot';
    const title=document.createElement('span');title.className='course-level__title';title.textContent=level.title;
    const tag=document.createElement('span');tag.className='course-level__status';tag.textContent=status.label;
    item.append(dot,title,tag);
    if(level.site&&level.status!=='undesigned'){
      const go=document.createElement('button');go.type='button';go.className='course-level__go';
      go.textContent=level.status==='built'?'进入':'标记入口';
      go.addEventListener('click',()=>guideTo(level.site));
      item.append(go);
    }
    return item;
  }

  function renderCards(){
    const layer=LAYERS.find(item=>item.id===selectedDepth);
    document.querySelector('#depth-tag').textContent=selectedDepth==='all'?'ALL LAYERS':`DEPTH 0${LAYERS.indexOf(layer)+1}`;
    document.querySelector('#depth-title').textContent=selectedDepth==='all'?'10 个主题 · I / II / III':`${layer.name} · 主题切片`;
    document.querySelector('#depth-description').textContent=selectedDepth==='all'?'每个主题展开三层：已开放的可玩，规划中的入口已经出现在海底，未设计的等后续补充。':layer.description;
    cards.replaceChildren();
    const visible=TOPICS.filter(topic=>selectedDepth==='all'||(topic.layers[selectedDepth]||[]).some(level=>level.status!=='undesigned'));
    visible.forEach((topic,index)=>{
      const card=document.createElement('article');card.className='course-topic';
      const top=document.createElement('div');top.className='course-topic__top';
      const number=document.createElement('span');number.textContent=String(index+1).padStart(2,'0');
      const count=document.createElement('span');count.textContent=`${Object.values(topic.layers).flat().filter(level=>level.status==='built').length} / 3 层开放`;
      top.append(number,count);
      const heading=document.createElement('h4');heading.textContent=topic.title;
      const description=document.createElement('p');description.className='course-topic__concept';description.textContent=topic.concept;
      const layers=document.createElement('div');layers.className='course-topic__layers';
      LAYERS.forEach(layer=>{
        const levels=topic.layers[layer.id]||[];
        const row=document.createElement('div');row.className='course-layer';
        const tag=document.createElement('span');tag.className=`course-layer__tag is-${layer.id}`;tag.textContent=layer.tag;
        const body=document.createElement('div');body.className='course-layer__body';
        const shown=selectedDepth==='all'?levels:levels.filter(level=>level.status!=='undesigned');
        if(!shown.length){
          const empty=document.createElement('span');empty.className='course-level is-undesigned';empty.textContent='未设计';
          body.append(empty);
        }else shown.forEach(level=>body.append(levelRow(level)));
        row.append(tag,body);layers.append(row);
      });
      card.append(top,heading,description,layers);cards.append(card);
    });
    // One comprehensive card per depth closes the matrix.
    cards.append(...COMPREHENSIVE.map(entry=>{
      const card=document.createElement('article');card.className='course-topic course-topic--final';
      const top=document.createElement('div');top.className='course-topic__top';
      const tag=document.createElement('span');tag.textContent=LAYERS.find(layer=>layer.id===entry.depth)?.name||'综合';
      const status=levelStatus(entry);const badge=document.createElement('span');badge.className=`course-level__status ${status.cls}`;badge.textContent=status.label;
      top.append(tag,badge);
      const heading=document.createElement('h4');heading.textContent=entry.title;
      const description=document.createElement('p');description.className='course-topic__concept';description.textContent=entry.description;
      const body=document.createElement('div');body.className='course-topic__layers';
      const row=document.createElement('div');row.className='course-layer';
      const tag2=document.createElement('span');tag2.className=`course-layer__tag is-${entry.depth}`;tag2.textContent=LAYERS.find(layer=>layer.id===entry.depth)?.tag||'综';
      const content=document.createElement('div');content.className='course-layer__body';
      content.append(levelRow({title:entry.title,status:entry.status,site:entry.site}));
      row.append(tag2,content);body.append(row);
      card.append(top,heading,description,body);return card;
    }));
  }

  function chooseDepth(id){
    if(id!=='all'&&!LAYERS.some(layer=>layer.id===id))return;
    selectedDepth=id;
    navButtons.forEach(button=>{const active=button.dataset.depth===id;button.classList.toggle('is-current',active);button.setAttribute('aria-pressed',String(active));});
    renderCards();
  }
  function openCourseMap(depth='all'){
    if(!lessonModal.hidden)return;
    lastFocus=document.activeElement;
    chooseDepth(depth);
    courseMap.hidden=false;
    document.body.classList.add('course-open');
    closeMapButton.focus({preventScroll:true});
  }
  function closeCourseMap(){
    if(courseMap.hidden)return;
    courseMap.hidden=true;document.body.classList.remove('course-open');
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  }
  function guideTo(target){
    closeCourseMap();
    window.AbyssWorld?.guideTo(target);
    document.querySelector('#ocean').focus({preventScroll:true});
  }
  function openLesson(){
    if(!lessonModal.hidden)return;
    if(courseMap.hidden)lastFocus=document.activeElement;
    courseMap.hidden=true;document.body.classList.remove('course-open');
    lessonModal.hidden=false;document.body.classList.add('lesson-open');
    lessonFrame.src=GAME_PATH;
    closeLessonButton.focus({preventScroll:true});
  }
  function closeLesson(){
    if(lessonModal.hidden)return;
    lessonModal.hidden=true;document.body.classList.remove('lesson-open');
    window.dispatchEvent(new CustomEvent('abyss:tablet-close'));
    lessonFrame.removeAttribute('src');
    refreshProgress();
    document.querySelector('#ocean').focus({preventScroll:true});
    if(completedCount()===4)showToast('卡诺图四关已完成。本次探索的中层数字逻辑记录已更新。');
  }

  function completePuzzle(id){
    if(id!=='operators'&&id!=='operators-middle'&&id!=='bubble'&&id!=='selection'&&id!=='kmap')return false;
    if(id==='kmap'){refreshProgress();return true;}
    if(progress[id].completed)return true;
    progress[id].completed=true;progress[id].updatedAt=new Date().toISOString();
    const saved=saveProgress();refreshProgress();
    showToast(`${id==='operators'?'双栈求值 3+4×5':id==='operators-middle'?'Shunting-yard 中缀转后缀':id==='bubble'?'C++ 冒泡排序':'选择排序'}完成${saved?'':' · 浏览器未允许永久保存'}`);
    return true;
  }

  document.querySelector('#open-course-map').addEventListener('click',()=>openCourseMap());
  document.querySelector('#peek-map').addEventListener('click',()=>openCourseMap());
  document.querySelector('#guide-mission').addEventListener('click',()=>guideTo(objective()));
  closeMapButton.addEventListener('click',closeCourseMap);
  document.querySelector('[data-close-course]').addEventListener('click',closeCourseMap);
  closeLessonButton.addEventListener('click',closeLesson);
  navButtons.forEach(button=>button.addEventListener('click',()=>chooseDepth(button.dataset.depth)));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!lessonModal.hidden){event.preventDefault();closeLesson();}
    else if(event.key==='Escape'&&!courseMap.hidden){event.preventDefault();closeCourseMap();}
  },true);
  window.addEventListener('message',event=>{
    if(lessonModal.hidden||event.source!==lessonFrame.contentWindow)return;
    if(location.protocol!=='file:'&&event.origin!==location.origin)return;
    const result=event.data;
    if(!result||result.type!=='abyss:lesson-complete'||result.version!==1||result.missionId!=='logic-kmap')return;
    const level=Number(result.level),stars=Number(result.stars),nets=Number(result.netsUsed),optimal=Number(result.optimal);
    if(!Number.isInteger(level)||level<1||level>4||!Number.isInteger(stars)||stars<1||stars>3||!Number.isInteger(nets)||nets<1||nets>16||!Number.isInteger(optimal)||optimal<1||optimal>4)return;
    const index=level-1,previous=progress.kmap.levels[index];
    progress.kmap.levels[index]=Math.max(previous,stars);
    progress.kmap.completions[index]++;
    progress.kmap.updatedAt=new Date().toISOString();
    const saved=saveProgress();refreshProgress();
    showToast(`第 ${level} 关完成 · 获得 ${stars} 星${stars>previous?' · 新最佳':''}${saved?'':' · 浏览器未允许永久保存'}`);
  });
  window.AbyssCourse={getProgress:()=>({...gates(),objective:objective(),bubbleCompleted:progress.bubble.completed,selectionCompleted:progress.selection.completed,kmapCompleted:completedCount()}),completePuzzle,openKmap:openLesson,openCourseMap,guideTo,notify:showToast};
  refreshProgress();
})();
