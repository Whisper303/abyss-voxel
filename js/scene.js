/* global THREE, ExpeditionWorld, EXPEDITION, ReefNavigator, BubbleSortChallenge, SelectionSortChallenge, ExpressionStackChallenge, ShuntingYardChallenge, REEF_MAP, getSeabedHeight, getCaveFloorAt, getCaveCeilingAt, CAVE_TUNNELS, SHALLOW_SHELF, MID_SHELF, BLUE_HOLE, DEEP_HOLE, DIVE_LEVELS, NICECHUNK_TILES, createHandsView, createReefCameraRig */
(() => {
  'use strict';
  const canvas = document.querySelector('#ocean');
  const loading = document.querySelector('#loading');
  const failure = document.querySelector('#error');
  function showError(error) {
    console.error(error);
    loading.hidden = true;
    loading.style.display = 'none';
    failure.hidden = false;
  }
  try {
    const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const hands = createHandsView(THREE);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3b739a');
    const waterFog = new THREE.Fog('#3b739a', 65, 180);
    scene.fog = waterFog;

    const ambient = new THREE.HemisphereLight('#ecf7fa','#737265',1.5);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight('#f4fcff',2.2);
    sun.position.set(7,55,16);
    sun.target.position.set(48,24,48);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:130});
    sun.shadow.bias = -.0005;
    sun.shadow.normalBias = .035;
    sun.shadow.radius = 3;
    scene.add(sun,sun.target);

    // Actual baked NICECHUNK tiles. Luminance-only copies let the existing
    // underwater palette supply the color, without another global color filter.
    const tileSize=NICECHUNK_TILES.size;
    const tileNames=Object.keys(NICECHUNK_TILES.tiles);
    function pixelsFor(name){
      const values=atob(NICECHUNK_TILES.tiles[name]);
      const rgba=new Uint8Array(tileSize*tileSize*4);
      for(let i=0;i<values.length;i++){
        rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=values.charCodeAt(i);rgba[i*4+3]=255;
      }
      return rgba;
    }
    function makeTexture(pixels,width,height){
      const map=new THREE.DataTexture(pixels,width,height);
      map.magFilter=map.minFilter=THREE.NearestFilter;
      map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.needsUpdate=true;
      return map;
    }
    const blockTextures=Object.fromEntries(tileNames.map(name=>[name,makeTexture(pixelsFor(name),tileSize,tileSize)]));
    const atlasPixels=new Uint8Array(tileSize*tileSize*tileNames.length*4);
    tileNames.forEach((name,column)=>{
      const pixels=pixelsFor(name);
      for(let row=0;row<tileSize;row++)atlasPixels.set(pixels.subarray(row*tileSize*4,(row+1)*tileSize*4),(row*tileSize*tileNames.length+column*tileSize)*4);
    });
    const terrainTexture=makeTexture(atlasPixels,tileSize*tileNames.length,tileSize);
    const world = new ExpeditionWorld();
    const floorHeight=getSeabedHeight;
    const terrainMaterial=new THREE.MeshStandardMaterial({map:terrainTexture,vertexColors:true,roughness:1});
    const faceUV=[[0,1],[0,0],[1,1],[1,0]];
    const c=new THREE.Color();
    const cell=EXPEDITION.chunkSize;
    for(let cz=EXPEDITION.minZ/cell;cz<EXPEDITION.maxZ/cell;cz++)for(let cx=EXPEDITION.minX/cell;cx<EXPEDITION.maxX/cell;cx++){
    const data={positions:[],normals:[],indices:[]};
    for(let cy=0;cy<Math.ceil(EXPEDITION.height/cell);cy++){
      const part=world.generateGeometryDataForCell(cx,cy,cz),base=data.positions.length/3;
      for(let i=0;i<part.positions.length;i+=3)data.positions.push(part.positions[i],part.positions[i+1]+cy*cell,part.positions[i+2]);
      for(const normal of part.normals)data.normals.push(normal);
      for(const index of part.indices)data.indices.push(base+index);
    }
    if(!data.indices.length)continue;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));
    geometry.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));
    geometry.setIndex(data.indices);
    const colors=[],uvs=[];
    for(let i=0;i<data.positions.length;i+=12) {
      const x=data.positions[i]+cx*cell,y=data.positions[i+1],z=data.positions[i+2]+cz*cell;
      const top = data.normals[i+1] > 0;
      const variation = THREE.MathUtils.euclideanModulo(Math.floor(x)*7+Math.floor(z)*11+Math.floor(y)*3,7)*.012;
      // Each platform has its own readable value while keeping the established
      // sand/blue-grey palette. Hard height bands make the vertical syllabus
      // legible from the third-person camera.
      const onShallow=top&&y>=DIVE_LEVELS.shallow-1;
      const onMiddle=top&&y>=DIVE_LEVELS.middle-1&&!onShallow;
      const onDeep=top&&y<=DIVE_LEVELS.deep+2;
      c.set(onShallow?'#ddc99a':onMiddle?'#7897a0':onDeep?'#53687a':top?'#6f7d80':y>DIVE_LEVELS.middle?'#77796e':y>DIVE_LEVELS.deep?'#53636d':'#3d4d5b');
      c.multiplyScalar(1-variation);
      const tileName=onShallow?'sand':onMiddle?'gravel':onDeep?'deepStone':!top&&(Math.floor(y)%7<2)?'deepStone':'stone';
      const column=tileNames.indexOf(tileName);
      for(let j=0;j<4;j++){
        colors.push(c.r,c.g,c.b);
        uvs.push((column+(faceUV[j][0]*(tileSize-1)+.5)/tileSize)/tileNames.length,(faceUV[j][1]*(tileSize-1)+.5)/tileSize);
      }
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.computeBoundingSphere();
    const terrain=new THREE.Mesh(geometry,terrainMaterial);
    terrain.position.set(cx*cell,0,cz*cell);
    terrain.receiveShadow=true; terrain.castShadow=true;
    scene.add(terrain);
    }
    const deepFloor=new THREE.Mesh(new THREE.PlaneGeometry(260,260),new THREE.MeshLambertMaterial({color:'#3d4d5b'}));
    deepFloor.rotation.x=-Math.PI/2; deepFloor.position.set(48,-.1,48); deepFloor.receiveShadow=true; scene.add(deepFloor);

    const cube=new THREE.BoxGeometry(1,1,1);
    const materials={
      rock:new THREE.MeshStandardMaterial({color:'#77796e',map:blockTextures.stone,roughness:1}),
      rockLight:new THREE.MeshStandardMaterial({color:'#aaa895',map:blockTextures.gravel,roughness:1}),
      ruin:new THREE.MeshStandardMaterial({color:'#c2b99e',map:blockTextures.sandstoneBlock,roughness:1}),
      ruinDark:new THREE.MeshStandardMaterial({color:'#817c66',map:blockTextures.deepStone,roughness:1}),
      kelp:new THREE.MeshStandardMaterial({color:'#357b35',roughness:1}),
      kelpLight:new THREE.MeshStandardMaterial({color:'#83a847',roughness:1}),
      coral:new THREE.MeshStandardMaterial({color:'#e17d51',roughness:1}),
      coralDark:new THREE.MeshStandardMaterial({color:'#a276b4',roughness:1}),
      fish:new THREE.MeshStandardMaterial({color:'#ebbd55',roughness:.7}),
      fin:new THREE.MeshStandardMaterial({color:'#c07d35',roughness:1}),
      eye:new THREE.MeshBasicMaterial({color:'#17283c'}),
      // Shelf shoals stay lit and colourful; the deep species are unlit so they
      // read as bioluminescent against the dark trench water.
      fishShoal:new THREE.MeshStandardMaterial({color:'#63d3e8',roughness:.6}),
      finShoal:new THREE.MeshStandardMaterial({color:'#2e9fb8',roughness:1}),
      fishCoral:new THREE.MeshStandardMaterial({color:'#e8705f',roughness:.6}),
      finCoral:new THREE.MeshStandardMaterial({color:'#b04a3d',roughness:1}),
      glowFish:new THREE.MeshBasicMaterial({color:'#5ef0cf'}),
      glowFin:new THREE.MeshBasicMaterial({color:'#2fae95'}),
      glowBlueFish:new THREE.MeshBasicMaterial({color:'#9beeff'}),
      glowBlueFin:new THREE.MeshBasicMaterial({color:'#52bcd8'}),
      relicGlow:new THREE.MeshBasicMaterial({color:'#86e8ff'}),
    };
    function block(parent,x,y,z,sx,sy,sz,material) {
      const mesh=new THREE.Mesh(cube,material);
      mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
      mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
    }
    const extraKelp=[],extraCoral=[],extraRocks=[];
    for(const route of EXPEDITION.routes)for(let i=1;i<route.points.length;i++){
      const a=route.points[i-1],b=route.points[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const nx=-(b[1]-a[1])/length,nz=(b[0]-a[0])/length;
      for(let distance=4;distance<length;distance+=9){
        const t=distance/length,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
        if(z>0)continue;
        const side=(i+Math.floor(distance))%2?1:-1;
        extraKelp.push([x+nx*(route.width-1)*side,z+nz*(route.width-1)*side,3.5+(i%3)*1.2]);
        if(i%2)extraCoral.push([x-nx*(route.width-1)*side,z-nz*(route.width-1)*side,1.2]);
        else extraRocks.push([x-nx*(route.width+.8)*side,z-nz*(route.width+.8)*side,1.3]);
      }
    }
    [...REEF_MAP.rocks,...extraRocks].forEach(([x,z,s],i)=>{
      const y=floorHeight(x,z);
      block(scene,x,y+s*.3,z,s*1.8,s*.6,s*1.35,materials.rock);
      block(scene,x-.25,y+s*.77,z-.1,s*1.15,s*.42,s*.92,materials.rockLight);
      block(scene,x+s*.85,y+.2,z+.7,s*.65,.4,s*.55,materials.rock);
      if(i%2===0)block(scene,x+.2,y+s*1.04,z-.25,s*.62,s*.22,s*.67,materials.rock);
    });

    // One neutral landmark in each chamber establishes scale without assigning
    // a subject to the space yet.
    const ruin=new THREE.Group();ruin.position.set(23,floorHeight(23,134),134);scene.add(ruin);
    for(let i=0;i<3;i++)block(ruin,0,.22+i*.34,1.7-i*.65,10-i*.6,.34,4.3-i*.5,materials.ruinDark);
    for(const x of [-3.3,3.3]){
      block(ruin,x,1,0,2,1.3,2.1,materials.ruinDark);
      for(let y=0;y<5;y++){
        block(ruin,x+(y%2)*.06,1.9+y*.92,0,1.4,.88,1.55,y%2?materials.ruinDark:materials.ruin);
      }
      block(ruin,x,6.5,0,1.9,.6,1.9,materials.ruin);
    }
    for(let x=-2;x<=2;x++)block(ruin,x*1.26,7.2,0,1.22,.8,1.65,materials.ruin);
    block(ruin,0,7.92,0,4.7,.55,1.8,materials.ruinDark);
    block(ruin,-1.4,8.35,0,1.8,.35,1.7,materials.ruin);
    for(let i=0;i<5;i++){
      const fragment=block(ruin,4.6+(i%2)*1.4,.5+(i%2)*.32,2.5+Math.floor(i/2)*1.5,1.2,.85,1.2,materials.ruinDark);
      fragment.rotation.y=i*.3;
    }
    block(ruin,-6.8,1.7,-.7,1.35,3.4,1.45,materials.ruinDark);
    block(ruin,-6.8,3.65,-.7,1.8,.5,1.8,materials.ruin);
    // Middle layer: an asymmetric collapsed column court instead of another gate.
    const middleGate=new THREE.Group();middleGate.position.set(82,floorHeight(82,86),86);middleGate.rotation.y=-.22;scene.add(middleGate);
    block(middleGate,0,.22,0,11,.44,8,materials.ruinDark);
    block(middleGate,-.6,.55,.3,8.6,.34,5.8,materials.ruin);
    [[-3.4,-1.8,4],[1.2,1.5,6],[3.7,-1.1,3]].forEach(([x,z,h],column)=>{
      block(middleGate,x,.95,z,2.1,.8,2.1,materials.ruinDark);
      for(let i=0;i<h;i++)block(middleGate,x+(i%2)*.08,1.75+i*.86,z,1.25,.78,1.28,(i+column)%2?materials.ruin:materials.ruinDark);
      block(middleGate,x,1.4+h*.86,z,1.6,.34,1.62,materials.rockLight);
    });
    const fallenBeam=block(middleGate,-.5,.95,-2.5,8.2,.72,1.25,materials.ruinDark);fallenBeam.rotation.y=.38;fallenBeam.rotation.z=.08;
    for(let i=0;i<5;i++){
      const fragment=block(middleGate,-4.5+i*2,.42,3.6-(i%2)*.6,1.25,.7,1.1,i%2?materials.rock:materials.ruinDark);
      fragment.rotation.y=i*.47;
    }

    // Deep layer: a compact stepped altar and lone obelisk, visually distinct
    // from both the shallow gateway and the broken middle court.
    const deepGate=new THREE.Group();deepGate.position.set(31,floorHeight(31,23),23);deepGate.rotation.y=.18;scene.add(deepGate);
    block(deepGate,0,.22,0,12,.44,9,materials.rock);
    block(deepGate,0,.56,0,9.4,.34,6.8,materials.ruinDark);
    block(deepGate,0,.88,0,6.4,.3,4.2,materials.rockLight);
    block(deepGate,0,1.2,0,3.6,.34,2.8,materials.ruinDark);
    for(let i=0;i<6;i++){
      const width=1.8-i*.16;
      block(deepGate,0,1.7+i*.82,0,width,.76,width*.72,i%2?materials.rock:materials.ruinDark);
    }
    block(deepGate,0,6.75,0,2.2,.45,1.65,materials.rockLight);
    block(deepGate,0,7.25,.05,1.15,.7,.75,materials.relicGlow);
    for(const side of [-1,1]){
      const slab=block(deepGate,side*3.8,1.75,1.1,1.15,3.5,3.4,materials.ruinDark);slab.rotation.z=side*.09;
      block(deepGate,side*3.8,3.7,1.1,1.5,.42,3.7,materials.rockLight);
      block(deepGate,side*2.9,.42,-2.5,1.25,.76,1.1,materials.relicGlow);
    }
    [[20,36],[45,18],[55,40],[67,27],[82,30]].forEach(([x,z],cluster)=>{
      const shardGroup=new THREE.Group();shardGroup.position.set(x,floorHeight(x,z),z);shardGroup.rotation.y=cluster*.71;shardGroup.userData.staticProp=true;scene.add(shardGroup);
      for(let i=0;i<3;i++){
        const shard=block(shardGroup,(i-1)*.42,.32+i*.18,(i%2)*.28,.24+i*.06,.65+i*.34,.24,materials.relicGlow);
        shard.rotation.z=(i-1)*.16;
      }
    });
    // Fallen pillars make the lowest basin readable without filling it with props.
    for(let i=0;i<4;i++){
      const px=51+i*5,pz=25+(i%2)*7;
      const pillar=new THREE.Group();pillar.position.set(px,floorHeight(px,pz),pz);scene.add(pillar);
      block(pillar,0,.3,0,2.6,.6,2.6,materials.ruinDark);
      for(let j=0;j<3;j++)block(pillar,.2,j*.95+1.1,0,1.35,.88,1.4,materials.ruin);
      if(i%2)block(pillar,2,.8,2,1.3,1.3,4.4,materials.ruinDark);
    }

    // Simple squared cave frames expose the reserved rooms in the cliff faces.
    // Their interiors are already empty voxel volumes and can later host lessons.
    function addCaveFrame(x,y,z,rotation=0){
      const mouth=new THREE.Group();mouth.position.set(x,y,z);mouth.rotation.y=rotation;scene.add(mouth);
      for(const side of [-1,1])block(mouth,side*3,3.3,0,1.15,6.6,1.4,materials.rockLight);
      block(mouth,0,6.3,0,7.1,1.1,1.5,materials.rock);
      block(mouth,-3.8,.55,0,1.3,1.1,1.7,materials.rock);
      block(mouth,3.8,.55,0,1.3,1.1,1.7,materials.rock);
    }
    addCaveFrame(70,DIVE_LEVELS.shallow,131,Math.PI/2);
    addCaveFrame(24,DIVE_LEVELS.shallow,132,Math.PI/2);
    addCaveFrame(60,DIVE_LEVELS.shallow,147,0);
    addCaveFrame(40,DIVE_LEVELS.shallow,102,0);
    addCaveFrame(69,DIVE_LEVELS.shallow,122,-Math.PI/2);
    addCaveFrame(44,DIVE_LEVELS.middle,84,Math.PI/2);
    addCaveFrame(93,DIVE_LEVELS.middle,80,-Math.PI/2);
    addCaveFrame(44,DIVE_LEVELS.middle,76,0);
    addCaveFrame(55,DIVE_LEVELS.middle,58,0);
    addCaveFrame(72,DIVE_LEVELS.middle,105,0);
    addCaveFrame(74,DIVE_LEVELS.deep,29,Math.PI/2);
    addCaveFrame(17,DIVE_LEVELS.deep,22,Math.PI/2);
    addCaveFrame(33,DIVE_LEVELS.deep,16,0);
    addCaveFrame(75,DIVE_LEVELS.deep,36,-Math.PI/2);
    addCaveFrame(60,DIVE_LEVELS.deep,12,0);

    // Every lesson uses the same restrained tablet language. Subject-specific
    // teaching stays in 2D panels so the cave remains a world, not a worksheet.
    const stationMaterials={
      amber:new THREE.MeshStandardMaterial({color:'#e2ba77',emissive:'#936028',emissiveIntensity:.56,roughness:.7}),
      cyan:new THREE.MeshStandardMaterial({color:'#76d9e9',emissive:'#237c9b',emissiveIntensity:.68,roughness:.55}),
      pale:new THREE.MeshStandardMaterial({color:'#a8d8e8',emissive:'#3f7c9d',emissiveIntensity:.5,roughness:.6}),
      locked:new THREE.MeshBasicMaterial({color:'#e7a764',transparent:true,opacity:.82,depthWrite:false}),
      open:new THREE.MeshBasicMaterial({color:'#65d8df',transparent:true,opacity:.66,depthWrite:false}),
    };
    const S=(x,z,title,focusOff=2.2,shell=false,kind='ring')=>({x,y:DIVE_LEVELS.shallow+4,z,radius:10,title,focusY:DIVE_LEVELS.shallow+focusOff,kind,...(shell?{shell:true}:{})});
    const M=(x,z,title,focusOff=2.3,shell=false,kind='ring')=>({x,y:DIVE_LEVELS.middle+4,z,radius:10,title,focusY:DIVE_LEVELS.middle+focusOff,kind,...(shell?{shell:true}:{})});
    const D=(x,z,title,focusOff=2.6,shell=false,kind='ring')=>({x,y:DIVE_LEVELS.deep+4,z,radius:10,title,focusY:DIVE_LEVELS.deep+focusOff,kind,...(shell?{shell:true}:{})});
    const interactionSites=[
      {id:'bubble',...S(40,116,'排序鱼群',2.15,false,'fish'),radius:11},
      {id:'selection',...M(50,84,'选择鱼群',2.2,false,'fish'),radius:11},
      {id:'kmap',...M(31,84,'II 卡诺图',2.3,false,'grid')},
      {id:'deep-final',...D(88,29,'III 最终检验',2.7,true,'final')},
      // Each topic gets its own object language: fish school, stone ring,
      // memory cells, branching coral, shell, beads, tree or glowing graph.
      {id:'operators-shallow',...S(16,132,'运算符优先级 · I',2.2,false,'ring')},
      {id:'memory-shallow',...S(84,132,'变量与内存 · I',2.2,true,'memory')},
      {id:'control-shallow',...S(59,150,'控制流 · I',2.2,true,'branch')},
      {id:'functions-shallow',...S(34,98,'函数 · I',2.2,true,'shell')},
      {id:'linear-shallow',...S(46,98,'线性结构 · I',2.2,true,'queue')},
      {id:'sort-shallow',...S(70,118,'简单查找 · I',2.2,true,'fish')},
      {id:'recursion-shallow',...S(78,122,'递归 · I',2.2,true,'spiral')},
      {id:'operators-middle',...M(38,72,'运算符优先级 · II',2.3,false,'ring')},
      {id:'memory-middle',...M(97,80,'变量与内存 · II',2.3,true,'memory')},
      {id:'control-middle',...M(68,108,'控制流 · II',2.3,true,'branch')},
      {id:'sort-middle',...M(78,112,'排序与查找 · II',2.3,true,'fish')},
      {id:'tree-middle',...M(49,54,'树 · II',2.3,true,'tree')},
      {id:'graph-middle',...M(57,56,'图 · II',2.3,true,'graph')},
      {id:'string-middle',...M(42,66,'字符串 · II',2.3,true,'beads')},
      {id:'operators-deep',...D(11,22,'运算符优先级 · III',2.6,true,'ring')},
      {id:'memory-deep',...D(62,9,'变量与内存 · III',2.6,true,'memory')},
      {id:'graph-deep',...D(80,40,'图 · III',2.6,true,'graph')},
      {id:'gateMiddle',x:68,y:DIVE_LEVELS.shallow+4,z:98,radius:8,title:'第一下潜闸门'},
      {id:'gateDeep',x:36,y:DIVE_LEVELS.middle+4,z:46,radius:8,title:'第二下潜闸门'},
    ];
    const stationSprites=[];
    function stationLabel(text,accent,x,y,z){
      const tile=document.createElement('canvas');tile.width=512;tile.height=128;
      const ctx=tile.getContext('2d');ctx.fillStyle='rgba(5,30,44,.88)';ctx.fillRect(4,20,504,86);
      ctx.strokeStyle=accent;ctx.lineWidth=5;ctx.strokeRect(5,21,502,84);
      ctx.fillStyle=accent;ctx.fillRect(20,42,12,40);
      ctx.fillStyle='#e5faff';ctx.font='bold 38px Microsoft YaHei, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,270,64);
      const texture=new THREE.CanvasTexture(tile);texture.minFilter=texture.magFilter=THREE.NearestFilter;
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));
      sprite.position.set(x,y,z);sprite.scale.set(5.8,1.45,1);scene.add(sprite);stationSprites.push(sprite);return sprite;
    }
    const entryFishes=[];
    function addTopicEntry(id,kind,x,z,label,tint='amber'){
      const base=floorHeight(x,z),glow=stationMaterials[tint],group=new THREE.Group();
      group.position.set(x,base,z);group.scale.setScalar(1.7);scene.add(group);
      const stone=materials.ruinDark,lightStone=materials.ruin;
      if(kind==='fish'){
        for(let i=0;i<11;i++){
          const a=i/11*Math.PI*2,fish=new THREE.Group();
          fish.position.set(Math.cos(a)*3,1.2+Math.sin(a*2)*.4,Math.sin(a)*3);
          fish.scale.setScalar(.9);fish.rotation.y=-a+.5;
          block(fish,0,0,0,.9,.35,.3,i%2?materials.fishShoal:materials.fishCoral);
          block(fish,.48,-.02,0,.22,.24,.26,i%2?materials.finShoal:materials.finCoral);
          block(fish,-.52,0,0,.18,.45,.09,i%2?materials.finShoal:materials.finCoral);
          block(fish,.34,.07,.16,.075,.075,.03,materials.eye);
          block(fish,.34,.07,-.16,.075,.075,.03,materials.eye);
          group.add(fish);
          entryFishes.push({mesh:fish,base:fish.position.clone(),phase:i*.9,rate:.35});
        }
      }else if(kind==='ring'){
        for(let i=0;i<8;i++){const a=i/8*Math.PI*2;const b=block(group,Math.cos(a)*1.5,.5,Math.sin(a)*1.5,.55,.9,.55,i%2?stone:lightStone);b.rotation.y=-a;}
        block(group,0,1.1,0,.9,.35,.9,glow);
      }else if(kind==='memory'){
        block(group,0,.4,0,2.2,.6,1.6,stone);
        block(group,-.45,.85,0,.7,.5,.7,lightStone);
        block(group,.25,1.15,0,.55,.4,.55,glow);
        block(group,.65,.8,.15,.5,.35,.5,lightStone);
      }else if(kind==='branch'){
        block(group,0,.5,0,.6,1,.6,stone);
        const l=block(group,-.7,1.15,0,.45,1.4,.45,lightStone);l.rotation.z=.5;
        const r=block(group,.7,1.15,0,.45,1.4,.45,lightStone);r.rotation.z=-.5;
      }else if(kind==='shell'){
        block(group,0,.18,0,2.2,.34,2.2,stone);
        for(let i=0;i<18;i++){
          const t=i/17,a=t*Math.PI*3.2,r=.3+t*1.85;
          const s=block(group,Math.cos(a)*r,.55+t*2.1,Math.sin(a)*r,.64-t*.28,.44-t*.13,.64-t*.28,i%2?lightStone:stone);
          s.rotation.y=-a;
        }
        block(group,.1,3.0,0,.52,.5,.52,glow);
      }else if(kind==='queue'){
        block(group,0,.2,0,4.4,.32,.95,stone);
        for(let i=0;i<4;i++){
          const x=-1.55+i*.98;
          block(group,x,.72,0,.62,.92,.62,i%2?lightStone:stone);
          block(group,x,1.3,0,.34,.28,.34,i%2?glow:lightStone);
        }
        block(group,2.0,.22,0,.26,.26,.26,glow);
      }else if(kind==='beads'){
        for(let i=0;i<6;i++)block(group,-1.4+i*.55,.6+Math.sin(i*.7)*.18,0,.32,.32,.32,i%2?glow:lightStone);
      }else if(kind==='spiral'){
        for(let i=0;i<3;i++){const r=1.3-i*.35;for(let j=0;j<6;j++){const a=j/6*Math.PI*2+i*.4;block(group,Math.cos(a)*r,.35+i*.28,Math.sin(a)*r,.3,.3,.3,i%2?glow:lightStone);}}
      }else if(kind==='tree'){
        block(group,0,.6,0,.5,1.2,.5,stone);
        for(let i=0;i<4;i++){const a=i/4*Math.PI*2;const b=block(group,Math.cos(a)*.55,1.45,Math.sin(a)*.55,.35,1.1,.35,lightStone);b.rotation.z=Math.cos(a)*.45;b.rotation.x=Math.sin(a)*.45;}
      }else if(kind==='graph'){
        const nodes=[[-1.1,.7,-.3],[0,1.2,.2],[1.1,.7,-.4],[.1,.5,1],[-.6,.9,.9]];
        nodes.forEach((n,i)=>block(group,n[0],n[1],n[2],.36,.36,.36,i%2?glow:lightStone));
        for(let i=1;i<nodes.length;i++){const a=nodes[i-1],b=nodes[i],dx=b[0]-a[0],dz=b[2]-a[2];const seg=block(group,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,.12,Math.hypot(dx,dz)*1.05,.12,glow);seg.rotation.y=Math.atan2(dx,dz);}
      }else if(kind==='grid'){
        for(let i=0;i<4;i++)for(let j=0;j<4;j++)block(group,-1+i*.66,.45,-1+j*.66,.55,.16,.55,(i+j)%2?lightStone:stone);
      }else if(kind==='final'){
        for(let i=0;i<9;i++){const a=i*.55;block(group,Math.cos(a)*i*.16,.4+i*.09,Math.sin(a)*i*.16,.5-i*.03,.24,.5-i*.03,i%2?glow:lightStone);}
        block(group,0,1.6,0,.8,.3,.8,glow);
      }
      const accent=tint==='amber'?'#eac68b':tint==='cyan'?'#9ceaf4':'#c8d8ea';
      const sign=stationLabel(label,accent,x,base+4.4,z);sign.userData.site=id;
      const light=new THREE.PointLight(tint==='amber'?'#e8ba68':tint==='cyan'?'#6be3ec':'#a8d8e8',.95,12,2);
      light.position.set(x,base+2,z+.7);scene.add(light);
    }
    for(const site of interactionSites){
      if(site.id==='gateMiddle'||site.id==='gateDeep')continue;
      const tint=site.y>DIVE_LEVELS.middle+10?'amber':site.y>DIVE_LEVELS.deep+10?'cyan':'pale';
      addTopicEntry(site.id,site.kind,site.x,site.z,site.title,tint);
    }
    // Learning happens in the 2D hologram panels. The 3D world only provides
    // navigation, atmosphere and a consistent tablet entry point.
    const bubbleChallenge=new BubbleSortChallenge();
    const selectionChallenge=new SelectionSortChallenge();
    // Fixed walk of 3+4*5: the student pushes every token and reduces the
    // stacks; the one real decision is at "*", which outranks the "+" on top.
    const exprChallenge=new ExpressionStackChallenge();
    // Middle lesson: manual shunting-yard. Stage 1 (3*4+5) adds the pop rule,
    // stage 2 ((3+4)*5) adds parentheses; the code lab takes over afterwards.
    const syChallenge=new ShuntingYardChallenge();
    function addGate(id,x,y,z){
      const gate=new THREE.Group();gate.position.set(x,y,z);scene.add(gate);
      const locked=new THREE.Group(),opened=new THREE.Group();gate.add(locked,opened);
      for(const side of [-1,1]){
        block(gate,side*5.4,.7,0,.7,1.6,1.1,materials.ruinDark);
        block(gate,0,.7,side*5.4,1.1,1.6,.7,materials.ruinDark);
        block(opened,side*4.5,.12,0,.3,.2,7.5,stationMaterials.open);
        block(opened,0,.12,side*4.5,7.5,.2,.3,stationMaterials.open);
        block(locked,side*5.4,2.65,0,.2,3.6,.2,stationMaterials.locked);
        block(opened,side*5.4,2.65,0,.2,3.6,.2,stationMaterials.open);
      }
      for(let i=-2;i<=2;i++)block(locked,i*1.7,.15,0,.24,.3,8.7,stationMaterials.locked);
      for(let i=-2;i<=2;i++)block(locked,0,.15,i*1.7,8.7,.3,.24,stationMaterials.locked);
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,px=Math.cos(angle)*5.25,pz=Math.sin(angle)*5.25;
        block(gate,px,.16,pz,.72,.22,.72,materials.ruinDark);
        block(opened,px,.33,pz,.36,.12,.36,stationMaterials.open);
        block(locked,px,.33,pz,.36,.12,.36,stationMaterials.locked);
      }
      const light=new THREE.PointLight('#e7ae6d',.8,13,2);light.position.set(x,y+2,z);scene.add(light);
      return {locked,opened,light};
    }
    const gateVisuals={middle:addGate('gateMiddle',BLUE_HOLE.x,DIVE_LEVELS.shallow+1.6,BLUE_HOLE.z),deep:addGate('gateDeep',DEEP_HOLE.x,DIVE_LEVELS.middle+1.6,DEEP_HOLE.z)};
    function addRouteBeads(points,material){
      points.forEach(([x,z])=>{const floor=getCaveFloorAt(x,z);if(floor!==null)block(scene,x,floor+.09,z,.46,.14,.46,material);});
    }
    addRouteBeads([[57,131],[62,131],[67,131],[73,132],[78,132]],stationMaterials.amber);
    addRouteBeads([[62,84],[57,84],[52,84],[48,84],[40,84],[35,84]],stationMaterials.cyan);
    addRouteBeads([[62,29],[67,29],[72,29],[78,29],[83,29]],stationMaterials.pale);

    // Block-built stalagmites and stalactites make the chambers feel carved
    // without consuming the open centres reserved for teaching content.
    function addRockSpire(x,z,height,hanging=false,phase=0){
      const anchor=hanging?getCaveCeilingAt(x,z):floorHeight(x,z);
      if(anchor===null)return;
      const spire=new THREE.Group();spire.position.set(x,anchor,z);spire.rotation.y=phase;spire.userData.staticProp=true;scene.add(spire);
      const segments=Math.max(3,Math.round(height/1.1)),step=height/segments;
      for(let i=0;i<segments;i++){
        const t=(i+.5)/segments;
        const width=THREE.MathUtils.lerp(1.35,.28,t)*(1+(i%2)*.08);
        const y=(i+.5)*step*(hanging?-1:1);
        const piece=block(spire,Math.sin(i*1.7+phase)*.16,y,Math.cos(i*1.3+phase)*.13,width,step*1.08,width*.82,i%3?materials.rock:materials.rockLight);
        piece.rotation.y=i*.43;
      }
    }
    [
      [29,118,4.6],[58,128,3.8],[22,136,3.4],
      [62,65,4.8],[87,90,4.2],[52,83,3.6],
      [32,39,5.2],[54,20,4.6],[67,31,3.8],
    ].forEach(([x,z,h],i)=>addRockSpire(x,z,h,false,i*.37));
    [
      [31,130,5.5],[50,119,4.1],[20,135,3.8],
      [69,73,5.0],[86,78,4.2],[58,88,4.6],
      [38,23,5.8],[53,38,4.5],[28,36,4.1],
    ].forEach(([x,z,h],i)=>addRockSpire(x,z,h,true,i*.29));

    // Rough arches frame the transition corridors and make their entrances
    // visible from inside each hall without revealing the destination beyond.
    function addNaturalArch(x,z,width,height,rotation=0){
      const arch=new THREE.Group();arch.position.set(x,floorHeight(x,z),z);arch.rotation.y=rotation;arch.userData.staticProp=true;scene.add(arch);
      for(const side of [-1,1]){
        block(arch,side*width*.5,height*.28,0,1.25,height*.56,1.6,materials.rock);
        block(arch,side*width*.44,height*.68,.05,1.55,height*.38,1.75,materials.rockLight);
      }
      for(let i=-2;i<=2;i++){
        const cap=block(arch,i*width*.18,height,0,width*.2,1.2,1.75,i%2?materials.rock:materials.rockLight);
        cap.rotation.z=i*.035;
      }
    }
    addNaturalArch(49,109,8,6.4,0);
    addNaturalArch(60,61,7.5,5.8,.18);
    addNaturalArch(42,51,7.5,5.5,0);

    // Thin dark strips form shallow floor fractures; they do not affect player
    // collision, but break up the large deep-room floor plane.
    function addFissure(points){
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];
        const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,y=floorHeight(x,z)+.035;
        const seam=block(scene,x,y,z,.28,.07,Math.hypot(dx,dz),materials.ruinDark);
        seam.rotation.y=Math.atan2(dx,dz);
      }
    }
    addFissure([[31,31],[36,29],[40,33],[46,31],[51,35]]);
    addFissure([[65,78],[70,76],[75,79],[80,77]]);

    const plants=[];
    [...REEF_MAP.kelp,...extraKelp].forEach(([x,z,h],index)=>{
      const plant=new THREE.Group();plant.position.set(x,floorHeight(x,z),z);plant.rotation.y=index*1.7;scene.add(plant);
      const count=Math.floor(h/.6);
      for(let i=0;i<count;i++){
        const stepX=(i%3===0?.15:0)+(i>count/2?.2:0);
        block(plant,stepX,i*.6+.3,0,.19,.67,.21,materials.kelp);
        if(i>0){
          const sign=i%2===0?1:-1;
          const leaf=block(plant,sign*.32+stepX,i*.6+.35,0,.63,.35,.36,i%3?materials.kelp:materials.kelpLight);
          leaf.rotation.z=sign*.26;
          block(plant,sign*.57+stepX,i*.6+.58,0,.28,.38,.32,materials.kelpLight);
        }
      }
      if(index<REEF_MAP.kelp.length)plants.push({mesh:plant,phase:index*.7});
      else plant.userData.staticProp=true;
    });
    [...REEF_MAP.coral,...extraCoral].forEach(([x,z,s],index)=>{
      const coral=new THREE.Group();coral.position.set(x,floorHeight(x,z),z);coral.rotation.y=index*.8;scene.add(coral);
      coral.userData.staticProp=true;
      const mat=index%2?materials.coralDark:materials.coral;
      block(coral,0,s*.55,0,.3,s*1.1,.35,mat);
      [[-.55,.7,.1],[.5,.95,0],[.3,.55,.6],[-.15,.55,-.55]].forEach(([dx,dy,dz],i)=>{
        block(coral,dx*s*.55,dy*s,dz*s*.55,Math.abs(dx)*s+.22,.25,Math.abs(dz)*s+.25,mat);
        block(coral,dx*s,(dy+.28)*s,dz*s,.25,s*.65,.26,mat);
        block(coral,(dx+(dx>0?.13:-.13))*s,(dy+.63)*s,dz*s,.47,.22,.28,mat);
      });
    });

    // Sparse edge details leave the centres open for future teaching objects.
    [[40,128,22,16],[72,80,21,16],[43,30,23,15]].forEach(([cx,cz,rx,rz],area)=>{
      for(let i=0;i<18;i++){
        const angle=i*Math.PI*2/18+area*.43;
        const x=cx+Math.cos(angle)*rx,z=cz+Math.sin(angle)*rz,y=floorHeight(x,z);
        if(i%3===0){
          const grass=new THREE.Group();grass.position.set(x,y,z);scene.add(grass);
          for(let j=0;j<3;j++){
            const blade=block(grass,(j-1)*.23,.34+j*.13,0,.11,.65+j*.26,.14,materials.kelpLight);
            blade.rotation.z=(j-1)*-.23;
          }
        }else block(scene,x,y+.10,z,.20+(i%4)*.13,.2,.24+(i%3)*.1,i%2?materials.rockLight:materials.rock);
      }
    });
    [[33,136],[77,87],[47,22]].forEach(([x,z])=>{
      const star=new THREE.Group();star.position.set(x,floorHeight(x,z)+.08,z);star.rotation.y=.5;scene.add(star);
      for(let i=0;i<5;i++){
        const arm=block(star,Math.cos(i*Math.PI*.4)*.22,0,Math.sin(i*Math.PI*.4)*.22,.6,.12,.18,materials.coralDark);
        arm.rotation.y=-i*Math.PI*.4;
      }
    });
    const fishes=[];
    function addFish(x,y,z,size,body,fin,motion){
      const {rate=.23,rateY=.8,ampX=1.2,ampY=.16,yaw=-.55}=motion||{};
      const fish=new THREE.Group();fish.position.set(x,y,z);fish.scale.setScalar(size);fish.rotation.y=yaw;scene.add(fish);
      block(fish,0,0,0,1.2,.48,.42,body);
      block(fish,.65,-.03,0,.28,.31,.32,body);
      block(fish,-.75,0,0,.24,.73,.11,fin);
      block(fish,-.5,0,0,.25,.23,.19,fin);
      block(fish,-.1,.34,0,.4,.23,.08,fin);
      block(fish,.44,.08,.218,.09,.09,.025,materials.eye);
      block(fish,.44,.08,-.218,.09,.09,.025,materials.eye);
      fishes.push({mesh:fish,base:fish.position.clone(),phase:fishes.length*.9,rate,rateY,ampX,ampY,yaw});
    }
    // The authored bay fish keep their original look and motion exactly.
    REEF_MAP.fish.forEach(([x,y,z,s])=>addFish(x,y,z,s,materials.fish,materials.fin));
    // A small shoal gives the shallow chamber scale; later rooms stay restrained.
    const shoalFish=[
      [21,65,128,.95],[29,68,138,.7],[41,66,139,.85],[53,64,132,.75],
      [57,69,119,1],[38,71,116,.65],[26,63,120,.9],[48,67,126,.6],
    ];
    shoalFish.forEach(([x,y,z,s],i)=>addFish(x,y,z,s,i%2?materials.fishShoal:materials.fishCoral,i%2?materials.finShoal:materials.finCoral));
    // The middle cave keeps a small teal species; the bottom layer gains two
    // separate pale-blue shoals so its landmarks do not all share one colour.
    const middleGlowFish=[
      [58,42,80,1.05],[69,45,90,.85],[84,39,85,1.2],[89,43,72,.9],
    ];
    middleGlowFish.forEach(([x,y,z,s])=>addFish(x,y,z,s,materials.glowFish,materials.glowFin,{rate:.1,rateY:.35,ampX:.7,ampY:.25}));
    const paleBlueFish=[
      [28,15,29,.78],[34,17,25,.62],[40,14,34,.86],[47,18,28,.68],[53,15,35,.74],[59,13,29,.58],[31,17,19,.64],
      [83,13,27,.62],[87,15,31,.78],[91,13,28,.56],[89,17,25,.66],
    ];
    paleBlueFish.forEach(([x,y,z,s],i)=>addFish(x,y,z,s,materials.glowBlueFish,materials.glowBlueFin,{rate:.075,rateY:.28,ampX:.55+(i%3)*.12,ampY:.18+(i%2)*.07,yaw:i%2?-.42:.58}));

    // Two restrained pools of cool light imply that the fish emit light without
    // flattening the darkness of the whole bottom chamber.
    const deepFishLights=[];
    [[41,15,29,.62,16],[88,14,29,.48,12]].forEach(([x,y,z,intensity,distance],i)=>{
      const light=new THREE.PointLight('#8defff',intensity,distance,2);light.position.set(x,y,z);light.userData.phase=i*2.4;scene.add(light);deepFishLights.push(light);
    });

    // Batch repeated cubes per prop/material, so the detailed kelp does not
    // require a separate draw call for every leaf. Parent animation is kept.
    function batchBlocks(parent){
      if(parent.userData.noBatch)return;
      parent.children.filter(child=>child.isGroup).forEach(batchBlocks);
      const buckets=new Map();
      parent.children.filter(child=>child.geometry===cube).forEach(mesh=>{
        if(!buckets.has(mesh.material))buckets.set(mesh.material,[]);
        buckets.get(mesh.material).push(mesh);
      });
      buckets.forEach((meshes,material)=>{
        const batch=new THREE.InstancedMesh(cube,material,meshes.length);
        meshes.forEach((mesh,index)=>{mesh.updateMatrix();batch.setMatrixAt(index,mesh.matrix);parent.remove(mesh);});
        batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingSphere();parent.add(batch);
      });
    }
    scene.updateMatrixWorld(true);
    const obstacles=[];
    const solidMaterials=new Set([materials.rock,materials.rockLight,materials.ruin,materials.ruinDark]);
    scene.traverse(mesh=>{
      if(mesh.geometry===cube&&solidMaterials.has(mesh.material)&&mesh.scale.x*mesh.scale.y*mesh.scale.z>.4){
        obstacles.push(new THREE.Box3().setFromObject(mesh));
      }
    });
    for(const prop of [...scene.children])if(prop.userData.staticProp){
      for(const mesh of [...prop.children])scene.attach(mesh);
      scene.remove(prop);
    }
    batchBlocks(scene);
    const navigator=new ReefNavigator({
      sample:world.getVoxel.bind(world),bounds:EXPEDITION,spawn:EXPEDITION.spawn,obstacles,
      gateHeights:{middle:DIVE_LEVELS.shallow+1.35,deep:DIVE_LEVELS.middle+1.35},
      gateRules:{
        middle:{x:BLUE_HOLE.x,z:BLUE_HOLE.z,radius:BLUE_HOLE.radius,landingY:DIVE_LEVELS.middle+4},
        deep:{x:DEEP_HOLE.x,z:DEEP_HOLE.z,radius:DEEP_HOLE.radius,landingY:DIVE_LEVELS.deep+4},
      },
    });
    const worldObjectiveDistance=document.querySelector('#world-objective-distance');
    const worldObjectiveArrow=document.querySelector('#world-objective-arrow');
    const worldInteraction=document.querySelector('#world-interaction');
    const worldInteractionLabel=document.querySelector('#world-interaction-label');
    const puzzleHud=document.querySelector('#puzzle-hud');
    const puzzleHudStage=document.querySelector('#puzzle-hud-stage');
    const puzzleHudTitle=document.querySelector('#puzzle-hud-title');
    const puzzleHudInstruction=document.querySelector('#puzzle-hud-instruction');
    const puzzleHudState=document.querySelector('#puzzle-hud-state');
    const puzzleHudFeedback=document.querySelector('#puzzle-hud-feedback');
    const bubbleBoard=document.querySelector('#bubble-board');
    const exprBoard=document.querySelector('#expr-board');
    const exprTokens=document.querySelector('#expr-tokens');
    const exprOperands=document.querySelector('#expr-operands');
    const exprOperators=document.querySelector('#expr-operators');
    const exprPush=document.querySelector('#expr-push');
    const exprReduce=document.querySelector('#expr-reduce');
    const exprDone=document.querySelector('#expr-done');
    const syBoard=document.querySelector('#sy-board');
    const syTokens=document.querySelector('#sy-tokens');
    const syOutput=document.querySelector('#sy-output');
    const syStack=document.querySelector('#sy-stack');
    const syNum=document.querySelector('#sy-num');
    const syPush=document.querySelector('#sy-push');
    const syPop=document.querySelector('#sy-pop');
    const syNext=document.querySelector('#sy-next');
    const syToCode=document.querySelector('#sy-to-code');
    const deepPreview=document.querySelector('#deep-preview');
    let activePuzzle=null;
    function refreshPuzzleView(){
      const pair=bubbleChallenge.pair;
      if(!activePuzzle)return;
      puzzleHud.hidden=false;
      bubbleBoard.hidden=activePuzzle!=='bubble'&&activePuzzle!=='selection';
      exprBoard.hidden=activePuzzle!=='operators';
      syBoard.hidden=activePuzzle!=='shunting';
      deepPreview.hidden=activePuzzle!=='deep';
      if(activePuzzle!=='bubble'&&activePuzzle!=='selection'&&activePuzzle!=='operators'&&activePuzzle!=='shunting')document.querySelector('#puzzle-hud-actions').hidden=true;
      if(activePuzzle==='bubble'){
        const stageIndex=bubbleChallenge.stageIndex;
        const stageCount=bubbleChallenge.stages.length;
        const stageClear=bubbleChallenge.done;
        const exhausted=bubbleChallenge.exhausted;
        const dense=bubbleChallenge.values.length>4;
        const actions=document.querySelector('#puzzle-hud-actions');
        const nextButton=document.querySelector('#bubble-next');
        const codeButton=document.querySelector('#bubble-to-code');
        puzzleHudStage.textContent=`SHOAL / PIXEL BUBBLE SORT · STAGE ${stageIndex+1} / ${stageCount}`;
        puzzleHudTitle.textContent=stageClear?(stageIndex<stageCount-1?'第一组完成':'鱼群已排好'):exhausted?'交换额度已用尽':'小鱼冒泡排序';
        puzzleHudInstruction.textContent=stageIndex===0
          ?'依次点击发光的相邻小鱼。如果左边体型更大，它们就会交换位置；每一轮都会把最大的鱼送到队尾。先手动排 6 条，熟悉规则。'
          :'鱼群扩大到 10 条，交换额度只有 20 次。额度用尽后，鱼群会接入程序，让你用循环接管这 10 条鱼。';
        puzzleHudState.textContent=stageClear
          ?`顺序 ${bubbleChallenge.values.join(' < ')} · 比较 ${bubbleChallenge.comparisons} 次 · 交换 ${bubbleChallenge.swaps} 次`
          :exhausted
            ?`已交换 ${bubbleChallenge.swaps} / ${bubbleChallenge.swapLimit} 次 · 还没排好：${bubbleChallenge.values.join(' · ')}`
            :`第 ${bubbleChallenge.pass+1} 轮 · 比较第 ${pair[0]+1} / ${pair[1]+1} 条 · ${bubbleChallenge.swapLimit===Infinity?'交换不限':`剩余交换 ${bubbleChallenge.swapsLeft} 次`} · 当前 ${bubbleChallenge.values.join(' · ')}`;
        const showNext=stageClear&&stageIndex<stageCount-1;
        const showCode=exhausted||(stageClear&&stageIndex===stageCount-1);
        actions.hidden=!(showNext||showCode);
        nextButton.hidden=!showNext;
        codeButton.hidden=!showCode;
        bubbleBoard.classList.toggle('is-dense',dense);
        bubbleBoard.style.setProperty('--fish-count',bubbleChallenge.values.length);
        bubbleBoard.replaceChildren(...bubbleChallenge.values.map((value,slot)=>{
          const button=document.createElement('button');button.type='button';button.className='pixel-fish';button.dataset.fishValue=String(value);button.disabled=stageClear||exhausted;
          if(pair?.includes(slot))button.classList.add('is-pair');
          if(bubbleChallenge.selected===slot)button.classList.add('is-selected');
          const body=document.createElement('span');body.className='pixel-fish__body';
          body.style.setProperty('--fish-w',`${dense?16+value*4:28+value*9}px`);
          body.style.setProperty('--fish-h',`${dense?8+value*2.2:14+value*5}px`);
          const label=document.createElement('em');label.textContent=dense?String(value):`SIZE ${value}`;button.append(body,label);return button;
        }));
      }else if(activePuzzle==='selection'){
        const values=selectionChallenge.values;
        const round=Math.min(selectionChallenge.rounds+1,selectionChallenge.goal);
        const actions=document.querySelector('#puzzle-hud-actions');
        const nextButton=document.querySelector('#bubble-next');
        const codeButton=document.querySelector('#bubble-to-code');
        puzzleHudStage.textContent=`SHOAL / PIXEL SELECTION SORT · MANUAL ${round} / ${selectionChallenge.goal}`;
        puzzleHudTitle.textContent=selectionChallenge.manualDone?'手动找最小完成':'选择鱼群';
        puzzleHudInstruction.textContent=selectionChallenge.manualDone
          ?'前 3 条已经排好。剩下的鱼交给程序：如果鱼群有 100 条鱼呢？扫描和交换应该由循环来做。'
          :'在剩下的鱼里点击最小的那条。点对后，它会换到未排序区的最前面；点错不扣次数。';
        puzzleHudState.textContent=selectionChallenge.manualDone
          ?`已排好 ${selectionChallenge.boundary} 条 · 剩余 ${selectionChallenge.remaining} 条 · ${values.join(' · ')}`
          :`第 ${round} 轮 / ${selectionChallenge.goal} · 已排好 ${selectionChallenge.boundary} 条 · 剩余 ${selectionChallenge.remaining} 条 · ${values.join(' · ')}`;
        actions.hidden=!selectionChallenge.manualDone;
        nextButton.hidden=true;
        codeButton.hidden=!selectionChallenge.manualDone;
        bubbleBoard.classList.add('is-dense');
        bubbleBoard.style.setProperty('--fish-count',values.length);
        bubbleBoard.replaceChildren(...values.map((value,slot)=>{
          const button=document.createElement('button');button.type='button';button.className='pixel-fish';button.dataset.fishValue=String(value);button.disabled=selectionChallenge.manualDone;
          if(slot<selectionChallenge.boundary)button.classList.add('is-sorted');
          const body=document.createElement('span');body.className='pixel-fish__body';
          body.style.setProperty('--fish-w',`${16+value*4}px`);
          body.style.setProperty('--fish-h',`${8+value*2.2}px`);
          const label=document.createElement('em');label.textContent=String(value);button.append(body,label);return button;
        }));
      }else if(activePuzzle==='operators'){
        const ch=exprChallenge;
        const done=ch.done;
        const actions=document.querySelector('#puzzle-hud-actions');
        const nextButton=document.querySelector('#bubble-next');
        const codeButton=document.querySelector('#bubble-to-code');
        puzzleHudStage.textContent='SHOAL / EXPRESSION STACKS · 3 + 4 × 5';
        puzzleHudTitle.textContent=done?`a = ${ch.value}`:'运算符优先级 · 双栈';
        puzzleHudInstruction.textContent=done
          ?'× 优先级比 + 高：先算 4×5=20，再算 3+20=23。双栈求值完成。'
          :'读一个、压一个：数字入数栈，符号入符栈。读到 × 时判断优先级——它比栈顶的 + 高，先入符栈。';
        puzzleHudState.textContent=done
          ?`数栈 [${ch.value}] · 符栈 空 · 3 + 4 × 5 = ${ch.value}`
          :`数栈 [${ch.operands.join(' · ')}] · 符栈 [${ch.operators.join(' · ')}] · 下一个 ${ch.next?String(ch.next.value):'— 已读完 —'}`;
        exprTokens.replaceChildren(...ch.tokens.map((token,index)=>{
          const chip=document.createElement('span');
          chip.className=`expr-token expr-token--${token.kind}`;
          chip.textContent=token.kind==='operator'&&token.value==='*'?'×':String(token.value);
          if(index<ch.index)chip.classList.add('is-read');
          if(index===ch.index&&!done)chip.classList.add('is-next');
          if(done)chip.classList.add('is-done');
          return chip;
        }));
        exprOperands.replaceChildren(...ch.operands.map((value,index)=>{
          const item=document.createElement('li');item.textContent=value;
          if(index===ch.operands.length-1)item.classList.add('is-top');
          return item;
        }));
        exprOperators.replaceChildren(...ch.operators.map((value,index)=>{
          const item=document.createElement('li');item.className='expr-op';
          item.textContent=value==='*'?'×':value;
          if(index===ch.operators.length-1)item.classList.add('is-top');
          return item;
        }));
        exprPush.disabled=done;exprReduce.disabled=done;
        actions.hidden=!done;nextButton.hidden=true;codeButton.hidden=true;exprDone.hidden=!done;
      }else if(activePuzzle==='shunting'){
        const ch=syChallenge;
        const done=ch.done;
        const stageIndex=ch.stageIndex;
        const actions=document.querySelector('#puzzle-hud-actions');
        const nextButton=document.querySelector('#bubble-next');
        const codeButton=document.querySelector('#bubble-to-code');
        const exprDoneButton=document.querySelector('#expr-done');
        const showOp=(op)=>op==='*'?'×':op;
        const tokenText=(token)=>token.kind==='num'?String(token.value):token.kind==='lp'?'(':token.kind==='rp'?')':showOp(token.value);
        puzzleHudStage.textContent=`MID SEA / SHUNTING-YARD · 手动 ${stageIndex+1} / 2`;
        puzzleHudTitle.textContent=done
          ?(stageIndex===0?'后缀已生成':'后缀已生成 · 已求值')
          :stageIndex===0?'中缀转后缀 · 优先级':'中缀转后缀 · 括号';
        puzzleHudInstruction.textContent=done
          ?(stageIndex===0?'没有优先级规则时，后缀是 3 4 5 + ×，会算出 27。加上「栈顶优先级 ≥ 新符号就弹出」后才是 3 4 × 5 + = 17。点「进入第二组」学习括号。'
            :'右括号把栈顶弹到输出，直到左括号配对丢弃。括号改变了顺序：(3+4)×5 = 35。点「接入程序」，用 C++ 写完整算法。')
          :stageIndex===0?'读一个、处理一个：数字进输出队列；读到符号先看栈顶——栈顶优先级 ≥ 新符号，就先弹出栈顶再压入。'
          :'括号不走输出队列：左括号压入符栈；右括号反复弹出栈顶到输出，直到栈顶是左括号，再把它配对丢弃。';
        if(done){
          const {result,trail}=ch.evalTrail();
          const postfix=ch.output.map(tokenText).join(' ');
          puzzleHudState.textContent=`后缀 ${postfix} · ${trail.map(step=>step.replace(' * ',' × ')).join(' · ')} · 答案 ${result}`;
        }else{
          const queueText=ch.output.map(tokenText).join(' · ');
          const stackText=ch.operators.map(showOp).join(' · ');
          puzzleHudState.textContent=`输出 [${queueText}] · 符栈 [${stackText}] · 下一个 ${ch.next?tokenText(ch.next):'— 已读完 —'}`;
        }
        syTokens.replaceChildren(...ch.tokens.map((token,index)=>{
          const chip=document.createElement('span');
          chip.className=`expr-token expr-token--${token.kind==='num'?'operand':token.kind==='lp'||token.kind==='rp'?'paren':'operator'}`;
          chip.textContent=tokenText(token);
          if(index<ch.index)chip.classList.add('is-read');
          if(index===ch.index&&!done)chip.classList.add('is-next');
          if(done)chip.classList.add('is-done');
          return chip;
        }));
        syOutput.replaceChildren(...ch.output.map((token,index)=>{
          const item=document.createElement('li');item.textContent=tokenText(token);
          if(token.kind==='op')item.classList.add('is-op');
          if(index===ch.output.length-1&&!done)item.classList.add('is-top');
          return item;
        }));
        syStack.replaceChildren(...ch.operators.map((value,index)=>{
          const item=document.createElement('li');item.textContent=showOp(value);
          if(value==='(')item.classList.add('is-paren');
          if(index===ch.operators.length-1)item.classList.add('is-top');
          return item;
        }));
        syNum.disabled=done;syPush.disabled=done;syPop.disabled=done;
        actions.hidden=!done;
        nextButton.hidden=true;codeButton.hidden=true;exprDoneButton.hidden=true;
        syNext.hidden=!(done&&stageIndex===0);
        syToCode.hidden=!(done&&stageIndex===1);
      }else{
        puzzleHudStage.textContent='DEEP SEA / ADVANCED ALGORITHMS';
        puzzleHudTitle.textContent='深海高阶算法区';
        puzzleHudInstruction.textContent='这里用于后续的分治、图搜索与动态规划关卡。本版先完成空间和课程入口预留。';
        puzzleHudState.textContent='探索状态 · 已定位课程区域 / 正式关卡尚未接入';
        puzzleHudFeedback.textContent='可以关闭投影，继续观察深海遗迹。';
      }
    }
    function openCodeLab(){
      if(!['bubble','selection','shunting'].includes(activePuzzle))return;
      const algorithm=activePuzzle;
      activePuzzle=null;clearKeys();puzzleHud.hidden=true;
      window.AbyssCodeLab?.open(algorithm);
    }
    function closePuzzle(){
      if(window.AbyssCodeLab?.isOpen()){window.AbyssCodeLab.close();return;}
      activePuzzle=null;document.body.classList.remove('puzzle-active');puzzleHud.hidden=true;puzzleHudFeedback.textContent='';releaseTabletFocus();refreshPuzzleView();canvas.focus({preventScroll:true});updateFocus();
    }
    window.addEventListener('abyss:codelab-close',()=>closePuzzle());
    function startPuzzle(id){
      activePuzzle=id;
      clearKeys();
      document.body.classList.add('puzzle-active');
      // The expression walk is one short pass: every entry starts it fresh.
      if(id==='operators')exprChallenge.reset();
      if(id==='shunting')syChallenge.reset();
      // The manual fish trial keeps its stage for the session: leaving the
      // tablet after exhausting the quota must not send the student back to
      // the six-fish warm-up. A page refresh still starts over.
      puzzleHudFeedback.textContent=id==='bubble'
        ?(bubbleChallenge.exhausted?'交换额度已用尽。点“接入程序”，让循环接管这 10 条鱼。'
          :bubbleChallenge.done&&bubbleChallenge.stageIndex<bubbleChallenge.stages.length-1?'第一组完成，点“进入第二组”。'
          :bubbleChallenge.stageIndex===0?'第一组 6 条鱼：先点发光的左鱼，再点它右边的小鱼。'
          :'第二组 10 条鱼：交换额度 20 次。先点发光的左鱼，再点右边的小鱼。')
        :id==='selection'?(selectionChallenge.manualDone?'手动找最小已完成。点“接入程序”，把扫描和交换交给循环。'
          :selectionChallenge.boundary>0?'继续在剩下的鱼里找最小的。'
          :'选择排序先手动找最小：在剩下的鱼里点击最小的那条。')
        :id==='operators'?'读一个、压一个：数字入数栈、符号入符栈；读到 × 时判断优先级。'
        :id==='shunting'?'数字入队、符号入栈：读 3 × 4 + 5，读到 + 时先看栈顶。'
        :'III 最终检验当前为规划中：Dijkstra + 字符串哈希。';
      refreshPuzzleView();updateWorldInteraction();canvas.focus({preventScroll:true});
    }
    bubbleBoard.addEventListener('click',event=>{
      const button=event.target.closest('[data-fish-value]');
      if(button)handlePuzzlePick({type:activePuzzle,value:Number(button.dataset.fishValue)});
    });
    document.querySelector('#puzzle-exit').addEventListener('click',closePuzzle);
    document.querySelector('#bubble-next').addEventListener('click',()=>{
      if(activePuzzle!=='bubble')return;
      bubbleChallenge.loadStage(bubbleChallenge.stageIndex+1);
      puzzleHudFeedback.textContent='第二组开始：10 条鱼，交换额度 20 次。';
      refreshPuzzleView();updateMinimap();
    });
    document.querySelector('#bubble-to-code').addEventListener('click',openCodeLab);
    exprPush.addEventListener('click',()=>handleExprAction('push'));
    exprReduce.addEventListener('click',()=>handleExprAction('reduce'));
    exprDone.addEventListener('click',()=>{if(activePuzzle==='operators')closePuzzle();});
    syNum.addEventListener('click',()=>handleSyAction('num'));
    syPush.addEventListener('click',()=>handleSyAction('push'));
    syPop.addEventListener('click',()=>handleSyAction('pop'));
    syNext.addEventListener('click',()=>{
      if(activePuzzle!=='shunting')return;
      syChallenge.loadStage(1);
      puzzleHudFeedback.textContent='第二组开始：(3+4)×5。左括号压入符栈，右括号把栈顶弹到输出。';
      refreshPuzzleView();updateMinimap();
    });
    syToCode.addEventListener('click',openCodeLab);
    let guideTarget='bubble',nearSite=null;
    let unlocks={middle:true,deep:true};
    function activeWaypoint(p){
      if(guideTarget==='kmap'&&p.y>DIVE_LEVELS.middle+10)return interactionSites.find(site=>site.id==='gateMiddle');
      if(guideTarget==='deep-final'&&p.y>DIVE_LEVELS.middle+10)return interactionSites.find(site=>site.id==='gateMiddle');
      if(guideTarget==='deep-final'&&p.y>DIVE_LEVELS.deep+10)return interactionSites.find(site=>site.id==='gateDeep');
      return interactionSites.find(site=>site.id===guideTarget)||interactionSites[0];
    }
    function updateGateVisuals(){
      for(const level of ['middle','deep']){
        const visual=gateVisuals[level],open=unlocks[level];
        visual.locked.visible=!open;visual.opened.visible=open;
        visual.light.color.set(open?'#67e1dc':'#e7ae6d');visual.light.intensity=open?.8:1.15;
      }
    }
    updateGateVisuals();
    window.addEventListener('abyss:progress',event=>{
      unlocks={middle:!!event.detail.middle,deep:!!event.detail.deep};
      navigator.setUnlocks(unlocks);updateGateVisuals();
      guideTarget=event.detail.objective||'bubble';
      updateMinimap();updateWorldInteraction();
    });
    window.AbyssWorld={guideTo(id){
      guideTarget=id;
      updateWorldInteraction();
    }};
    const view=createReefCameraRig(THREE,{
      sample:(x,y,z)=>x<EXPEDITION.minX||x>=EXPEDITION.maxX||z<EXPEDITION.minZ||z>=EXPEDITION.maxZ||y<0||world.getVoxel(x,y,z),
      obstacles,
    });
    const camera=view.camera;
    let tabletFocus=null;
    function beginTabletFocus(site,openPanel){
      if(!site||tabletFocus||activePuzzle)return;
      clearKeys();
      const target=new THREE.Vector3(site.x,site.focusY||site.y-2,site.z);
      const approach=new THREE.Vector3(navigator.position.x-site.x,0,navigator.position.z-site.z);
      if(approach.lengthSq()<.5)approach.set(Math.sin(view.yaw),0,Math.cos(view.yaw));
      approach.normalize();
      const end=target.clone().addScaledVector(approach,5.4);end.y=target.y+1.05;
      const focusCamera=camera.clone();focusCamera.position.copy(end);focusCamera.lookAt(target);
      tabletFocus={phase:'in',started:performance.now(),startPosition:camera.position.clone(),startQuaternion:camera.quaternion.clone(),endPosition:end,endQuaternion:focusCamera.quaternion.clone(),target,openPanel};
      document.body.classList.add('tablet-cinematic');
      updateWorldInteraction();
    }
    function releaseTabletFocus(){
      if(!tabletFocus)return;
      tabletFocus.phase='out';tabletFocus.started=performance.now();
      tabletFocus.returnPosition=camera.position.clone();tabletFocus.returnQuaternion=camera.quaternion.clone();
    }
    function updateTabletCamera(now){
      if(!tabletFocus)return;
      const ease=value=>value<.5?4*value*value*value:1-Math.pow(-2*value+2,3)/2;
      if(tabletFocus.phase==='in'){
        const t=Math.min(1,(now-tabletFocus.started)/920),e=ease(t);
        camera.position.lerpVectors(tabletFocus.startPosition,tabletFocus.endPosition,e);
        camera.quaternion.copy(tabletFocus.startQuaternion).slerp(tabletFocus.endQuaternion,e);
        if(t===1){
          tabletFocus.phase='hold';
          const open=tabletFocus.openPanel;tabletFocus.openPanel=null;open?.();
        }
      }else if(tabletFocus.phase==='hold'){
        camera.position.copy(tabletFocus.endPosition);camera.quaternion.copy(tabletFocus.endQuaternion);
      }else{
        const playerPosition=camera.position.clone(),playerQuaternion=camera.quaternion.clone();
        const t=Math.min(1,(now-tabletFocus.started)/700),e=ease(t);
        camera.position.lerpVectors(tabletFocus.returnPosition,playerPosition,e);
        camera.quaternion.copy(tabletFocus.returnQuaternion).slerp(playerQuaternion,e);
        if(t===1){tabletFocus=null;document.body.classList.remove('tablet-cinematic');updateFocus();}
      }
    }
    window.addEventListener('abyss:tablet-close',releaseTabletFocus);
    const diver=new THREE.Group();scene.add(diver);
    // 配色对齐 2D 像素潜水员：橙色潜水服、青色潜水镜、深蓝灰脚蹼
    const suit=new THREE.MeshStandardMaterial({color:'#f2a13c',roughness:.9});
    const suitShade=new THREE.MeshStandardMaterial({color:'#d98a25',roughness:.9});
    const gearDark=new THREE.MeshStandardMaterial({color:'#3a4a5c',roughness:.8});
    const skin=new THREE.MeshStandardMaterial({color:'#f2c396',roughness:.85});
    const headband=new THREE.MeshStandardMaterial({color:'#2b3a4a',roughness:.9});
    const goggleFrame=new THREE.MeshStandardMaterial({color:'#f5b041',roughness:.5});
    const goggleLens=new THREE.MeshStandardMaterial({color:'#7fe8ff',roughness:.15,metalness:.1});
    const tank=new THREE.MeshStandardMaterial({color:'#8d9dad',roughness:.8});
    block(diver,0,0,0,.58,.7,.4,suit);
    block(diver,0,-.28,0,.60,.12,.42,gearDark);      // 胯部深色带
    block(diver,0,-.05,0,.59,.04,.41,suitShade);     // 腰间细线
    block(diver,0,.57,0,.48,.43,.46,skin);           // 头（肤色）
    block(diver,0,.74,0,.50,.09,.48,headband);       // 头带
    block(diver,0,.57,.245,.43,.24,.045,goggleFrame); // 潜水镜框
    block(diver,0,.57,.28,.35,.18,.02,goggleLens);    // 潜水镜片
    block(diver,0,.41,.27,.22,.07,.10,gearDark);      // 呼吸器
    block(diver,0,.08,-.33,.34,.58,.23,tank);
    // 肩部/胯部枢轴：走动式摆臂摆腿，方块肢体不会被从中间拧转
    const armPivots={},legPivots={};
    for(const side of [-1,1]){
      const arm=new THREE.Group();arm.position.set(side*.39,.30,.08);
      const leg=new THREE.Group();leg.position.set(side*.17,-.33,0);
      diver.add(arm,leg);
      armPivots[side]=arm;legPivots[side]=leg;
      block(arm,0,-.31,0,.17,.62,.18,suit);
      block(arm,0,-.65,0,.17,.08,.18,skin);   // 手
      block(leg,0,-.19,0,.2,.38,.22,suit);
      block(leg,0,-.42,.14,.24,.10,.50,gearDark); // 脚蹼
    }
    const heldTrident=new THREE.Group();heldTrident.position.set(-.08,-.45,.08);armPivots[-1].add(heldTrident);
    const tridentMetal=new THREE.MeshStandardMaterial({color:'#61a9a0',roughness:.4,metalness:.4});
    block(heldTrident,0,.12,0,.045,1.4,.05,tridentMetal);
    block(heldTrident,0,.82,0,.38,.065,.06,tridentMetal);
    for(const x of [-.16,0,.16])block(heldTrident,x,.98,0,.045,x===0?.36:.25,.055,tridentMetal);
    const diverMaterials=[suit,suitShade,gearDark,skin,headband,goggleFrame,goggleLens,tank,tridentMetal];
    let swimPhase=0,swimBob=0;
    function animateDiver(dt){
      const moving=navigator.moving;
      swimPhase+=dt*(moving?8.5:2.4);
      const swing=moving?.58:.10,arc=Math.sin(swimPhase);
      armPivots[-1].rotation.x=arc*swing;
      armPivots[1].rotation.x=-arc*swing;
      legPivots[-1].rotation.x=-arc*swing*.9;
      legPivots[1].rotation.x=arc*swing*.9;
      swimBob=moving?Math.sin(swimPhase*2)*.015:Math.sin(swimPhase)*.008;
    }

    function makeCausticMaterial(strength){
      return new THREE.ShaderMaterial({
        transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
        uniforms:{time:{value:0},strength:{value:strength}},
        vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader:`uniform float time; uniform float strength; varying vec2 vUv;
        void main(){vec2 p=vUv*75.0;float a=sin(p.x+sin(p.y*1.26+time*.12));float b=sin(p.y+cos(p.x*1.1-time*.1));
        float light=pow(1.0-abs(a*b),22.0);float fade=smoothstep(0.0,.18,vUv.x)*smoothstep(1.0,.78,vUv.x)*smoothstep(0.0,.18,vUv.y)*smoothstep(1.0,.78,vUv.y);
        gl_FragColor=vec4(.88,.93,.90,light*.23*fade*strength);}`
      });
    }
    // Existing caustic materials are only resized to the new chamber floors;
    // visual treatment will be handled after the cave volumes are approved.
    const causticMaterial=makeCausticMaterial(.35);
    const caustics=new THREE.Mesh(new THREE.CircleGeometry(28,64),causticMaterial);
    caustics.rotation.x=-Math.PI/2;caustics.position.set(43,DIVE_LEVELS.deep+.015,30);scene.add(caustics);
    const middleCausticMaterial=makeCausticMaterial(.62);
    const middleCaustics=new THREE.Mesh(new THREE.CircleGeometry(26,64),middleCausticMaterial);
    middleCaustics.rotation.x=-Math.PI/2;middleCaustics.position.set(MID_SHELF.x,DIVE_LEVELS.middle+.015,MID_SHELF.z);scene.add(middleCaustics);
    const shelfCausticMaterial=makeCausticMaterial(1);
    const shelfCaustics=new THREE.Mesh(new THREE.CircleGeometry(27,64),shelfCausticMaterial);
    shelfCaustics.rotation.x=-Math.PI/2;shelfCaustics.position.set(SHALLOW_SHELF.x,SHALLOW_SHELF.height+.015,SHALLOW_SHELF.z);scene.add(shelfCaustics);
    const causticSheets=[causticMaterial,middleCausticMaterial,shelfCausticMaterial];

    const rayMaterial=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:{surfaceLight:{value:1}},
      vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:'varying vec2 vUv; uniform float surfaceLight; void main(){float edge=pow(sin(vUv.x*3.14159),1.5);float fall=sin(vUv.y*3.14159);gl_FragColor=vec4(.80,.85,.84,edge*fall*.13*surfaceLight);}'
    });
    const lightRays = new THREE.Group();scene.add(lightRays);
    // Keep only a few placeholder beams for judging chamber scale.
    [ [29,136,4.6,DIVE_LEVELS.shallow],[43,128,3.2,DIVE_LEVELS.shallow],
      [66,82,3.4,DIVE_LEVELS.middle],[80,75,3,DIVE_LEVELS.middle],
      [39,29,3,DIVE_LEVELS.deep]
    ].forEach(([x,z,width,base])=>{
      const top=Math.min(EXPEDITION.height-2,base+18);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([x-width,base,z+9,x+width,base,z+9,x-13-width*.23,top,z-6,x-13+width*.23,top,z-6],3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,1,2,2,1,3]);
      lightRays.add(new THREE.Mesh(g,rayMaterial));
    });
    const dustPositions=new Float32Array(650*3);
    for(let i=0;i<650;i++){dustPositions[i*3]=4+i*37%104;dustPositions[i*3+1]=8+i*13%68;dustPositions[i*3+2]=4+i*23%152;}
    const dustGeometry=new THREE.BufferGeometry();dustGeometry.setAttribute('position',new THREE.BufferAttribute(dustPositions,3));
    const dust=new THREE.Points(dustGeometry,new THREE.PointsMaterial({color:'#e4e9e5',size:.10,transparent:true,opacity:.48,depthWrite:false}));scene.add(dust);
    const bubbleTile=document.createElement('canvas');bubbleTile.width=bubbleTile.height=32;
    const bc=bubbleTile.getContext('2d');bc.strokeStyle='rgba(229,239,235,.8)';bc.lineWidth=1.2;bc.beginPath();bc.arc(16,16,10,0,Math.PI*2);bc.stroke();bc.fillStyle='rgba(244,249,247,.8)';bc.fillRect(11,9,3,3);
    const bubbleMap=new THREE.CanvasTexture(bubbleTile);
    const bubbleMat=new THREE.SpriteMaterial({map:bubbleMap,transparent:true,opacity:.5,depthWrite:false});
    const bubbles=[];
    for(let i=0;i<22;i++){
      const bubble=new THREE.Sprite(bubbleMat);const x=BLUE_HOLE.x-2+(i%3)*2,z=BLUE_HOLE.z-2+(i%4)*1.3;
      bubble.position.set(x,DIVE_LEVELS.middle+1+(i*3.3)%22,z);bubble.scale.setScalar(.15+(i%4)*.07);scene.add(bubble);bubbles.push({mesh:bubble,x,z,phase:i*3.3,base:DIVE_LEVELS.middle+1,span:22});
    }
    // The deeper shaft gets a second, subtler trail leading to the bottom layer.
    for(let i=0;i<16;i++){
      const bubble=new THREE.Sprite(bubbleMat);const x=DEEP_HOLE.x-2+(i%4)*1.3,z=DEEP_HOLE.z-1.5+(i%3)*1.5;
      bubble.position.set(x,DIVE_LEVELS.deep+1+(i*2.7)%24,z);bubble.scale.setScalar(.13+(i%3)*.06);scene.add(bubble);bubbles.push({mesh:bubble,x,z,phase:i*2.7,base:DIVE_LEVELS.deep+1,span:24});
    }
    // Deep bioluminescent plankton. Opacity is driven by player depth in
    // setDepthAtmosphere, so the trench lights up only once you are down in it.
    const glowPositions=new Float32Array(420*3);
    for(let i=0;i<420;i++){
      if(i%2){
        const angle=i*2.3999,radius=1+((i*29)%70)/10;
        const hole=i%4===1?BLUE_HOLE:DEEP_HOLE;
        glowPositions[i*3]=hole.x+Math.cos(angle)*radius;
        glowPositions[i*3+1]=DIVE_LEVELS.deep+1+((i*53)%480)/10;
        glowPositions[i*3+2]=hole.z+Math.sin(angle)*radius;
      }else{
        glowPositions[i*3]=4+(i*61)%88;
        glowPositions[i*3+1]=DIVE_LEVELS.deep+1+((i*41)%240)/10;
        glowPositions[i*3+2]=4+(i*97)%88;
      }
    }
    const glowGeometry=new THREE.BufferGeometry();
    glowGeometry.setAttribute('position',new THREE.BufferAttribute(glowPositions,3));
    // An untextured PointsMaterial draws hard squares, which read as drifting
    // debris; the soft radial falloff is what makes them look alive.
    const glowTile=document.createElement('canvas');glowTile.width=glowTile.height=32;
    const glowContext=glowTile.getContext('2d');
    const glowFalloff=glowContext.createRadialGradient(16,16,0,16,16,16);
    glowFalloff.addColorStop(0,'rgba(255,255,255,1)');
    glowFalloff.addColorStop(.35,'rgba(255,255,255,.5)');
    glowFalloff.addColorStop(1,'rgba(255,255,255,0)');
    glowContext.fillStyle=glowFalloff;glowContext.fillRect(0,0,32,32);
    const glowMaterial=new THREE.PointsMaterial({map:new THREE.CanvasTexture(glowTile),color:'#4ee6c8',size:.34,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
    scene.add(new THREE.Points(glowGeometry,glowMaterial));

    const keys=new Set(),tapKeys=new Set();
    const movementCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyC','ShiftLeft','ShiftRight']);
    const startSwim=document.querySelector('#start-swim');
    function updateViewUI(){
      document.querySelector('#crosshair').hidden=!view.showHands;
      canvas.dataset.viewMode=view.mode;
      const toggle=document.querySelector('#view-toggle');
      if(toggle){
        toggle.dataset.mode=view.mode;
        toggle.setAttribute('aria-pressed',String(view.mode==='first'));
        toggle.setAttribute('aria-label',view.mode==='first'?'切换到第三人称':'切换到第一人称');
        toggle.title=view.mode==='first'?'切换到第三人称':'切换到第一人称';
      }
    }
    function switchView(mode){
      clearKeys();endDrag();view.setMode(mode);followPlayer(0);updateViewUI();canvas.focus({preventScroll:true});
    }
    function clearKeys(){keys.clear();tapKeys.clear();navigator.moving=false;}
    function canControl(){return !activePuzzle&&!tabletFocus&&document.activeElement===canvas&&!document.hidden&&document.querySelector('#settings-menu').hidden;}
    function updateFocus(){
      const active=canControl();
      startSwim.setAttribute('aria-label',active?'正在漫游':'开始漫游');
      startSwim.title=active?'正在漫游':'开始漫游';
      document.querySelector('.hud-nav').classList.toggle('is-swimming',active);
      if(!active)clearKeys();
      updateWorldInteraction();
    }
    function updateWorldInteraction(){
      const p=navigator.position;
      const destination=activeWaypoint(p);
      const dx=destination.x-p.x,dz=destination.z-p.z,dy=destination.y-p.y;
      const distance=Math.hypot(dx,dy,dz);
      const angle=Math.atan2(Math.sin(Math.atan2(dx,dz)-view.yaw),Math.cos(Math.atan2(dx,dz)-view.yaw));
      worldObjectiveArrow.style.transform=`rotate(${angle}rad)`;
      worldObjectiveDistance.textContent=navigator.activeDescent?'正在通过下潜竖井…':distance<destination.radius?`${destination.title} · 按 E 互动`:'展开小地图 · 跟随青色航线与脉冲标记';
      const modalOpen=['#course-map','#lesson-modal'].some(selector=>!document.querySelector(selector).hidden);
      nearSite=modalOpen?null:interactionSites.filter(site=>Math.hypot(site.x-p.x,site.y-p.y,site.z-p.z)<site.radius).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)-Math.hypot(b.x-p.x,b.y-p.y,b.z-p.z))[0]||null;
      worldInteraction.hidden=!nearSite||!!navigator.activeDescent||!!activePuzzle||!!tabletFocus;
      if(!nearSite)return;
      worldInteractionLabel.textContent=nearSite.shell?'查看规划（未开放）':
        nearSite.id==='bubble'?'投影小鱼排序':
        nearSite.id==='selection'?'投影选择排序':
        nearSite.id==='operators-shallow'?'投影双栈运算':
        nearSite.id==='operators-middle'?'投影中缀转后缀':
        nearSite.id==='kmap'?'读取卡诺图':
        nearSite.id==='deep-final'?'查看III 最终检验':
        nearSite.id==='gateMiddle'?'启动下潜 · 中层':'启动下潜 · 深海';
    }
    function interactSite(site){
      if(activePuzzle){closePuzzle();return;}
      if(!site||tabletFocus)return;
      if(site.shell){window.AbyssCourse?.notify(`${site.title} 已列入课程航图，当前为规划中，尚未开放。`);return;}
      if(site.id==='bubble'||site.id==='selection'||site.id==='operators-shallow'||site.id==='operators-middle')beginTabletFocus(site,()=>startPuzzle(site.id==='operators-shallow'?'operators':site.id==='operators-middle'?'shunting':site.id));
      else if(site.id==='kmap')beginTabletFocus(site,()=>window.AbyssCourse?.openKmap());
      else if(site.id==='deep-final')beginTabletFocus(site,()=>startPuzzle('deep'));
      else if(site.id==='gateMiddle'){
        if(!unlocks.middle)window.AbyssCourse?.notify('闸门已开放，靠近竖井按 E 可直接下潜。');
        else if(navigator.beginDescent('middle'))window.AbyssCourse?.notify('下潜已启动。潜水员将沿竖井进入中层海域。');
      }else if(!unlocks.deep)window.AbyssCourse?.notify('闸门已开放，靠近竖井按 E 可直接下潜。');
      else if(navigator.beginDescent('deep'))window.AbyssCourse?.notify('下潜已启动。潜水员将沿竖井进入深海。');
      if(document.querySelector('#lesson-modal').hidden)canvas.focus({preventScroll:true});
    }
    function handlePuzzlePick(action){
      if(!action||action.type!==activePuzzle)return;
      if(action.type==='bubble'){
        const slot=bubbleChallenge.values.indexOf(action.value);
        const result=bubbleChallenge.choose(slot);
        if(result.kind==='wrong-first')puzzleHudFeedback.textContent='请先点击当前发光的左鱼，再比较它右边的小鱼。';
        else if(result.kind==='wrong-second')puzzleHudFeedback.textContent='冒泡排序只比较相邻的一对；请点击右侧发光的小鱼。';
        else if(result.kind==='selected')puzzleHudFeedback.textContent='左鱼已选中，现在点击紧邻的右鱼。';
        else if(result.kind==='cancelled')puzzleHudFeedback.textContent='已取消选择，可以重新点击左鱼。';
        else if(result.kind==='budget'||result.kind==='exhausted'){
          puzzleHudFeedback.textContent='交换额度已经用尽。点“接入程序”，让循环接管这 10 条鱼。';
        }
        else if(result.kind==='compared'){
          const parts=[`${result.left} 与 ${result.right}：${result.swapped?'左鱼更大，交换位置':'顺序正确，不交换'}`];
          if(result.roundComplete)parts.push('本轮结束，队尾已固定');
          if(result.done&&bubbleChallenge.stageIndex<bubbleChallenge.stages.length-1)parts.push('第一组完成，可以进入第二组');
          if(result.budgetOut)parts.push('交换额度用尽：10 条鱼最多需要 45 次交换，人工无法完成');
          puzzleHudFeedback.textContent=parts.join(' · ');
        }
      }else if(action.type==='selection'){
        const slot=selectionChallenge.values.indexOf(action.value);
        const result=selectionChallenge.pick(slot);
        if(result.kind==='wrong')puzzleHudFeedback.textContent=`${result.value} 不是剩下鱼里最小的，再找找。`;
        else if(result.kind==='correct'){
          const parts=[`找到最小的 ${result.value}，换到第 ${result.boundary} 位`];
          if(result.done)parts.push('3 轮完成，可以接入程序');
          puzzleHudFeedback.textContent=parts.join(' · ');
        }else if(result.kind==='done'){
          puzzleHudFeedback.textContent='手动部分已完成，点“接入程序”继续。';
        }
      }
      refreshPuzzleView();
    }
    function handleExprAction(kind){
      if(activePuzzle!=='operators')return;
      const ch=exprChallenge;
      const showOp=(op)=>op==='*'?'×':op;
      const result=kind==='push'?ch.push():ch.reduce();
      if(result.kind==='operand')puzzleHudFeedback.textContent=`数字 ${result.value} 入数栈。`;
      else if(result.kind==='operator')puzzleHudFeedback.textContent=result.top
        ?`${showOp(result.value)} 优先级比栈顶 ${showOp(result.top)} 高：${showOp(result.value)} 入符栈，读完后先算它。`
        :`符号 ${showOp(result.value)} 入符栈（符栈原来是空的）。`;
      else if(result.kind==='need-reduce')puzzleHudFeedback.textContent=`栈顶 ${showOp(result.top)} 优先级不低于 ${showOp(result.operator)}：先「弹出运算」算掉 ${showOp(result.top)}。`;
      else if(result.kind==='end')puzzleHudFeedback.textContent='表达式读完了：连续「弹出运算」，先算 × 再算 +。';
      else if(result.kind==='too-early')puzzleHudFeedback.textContent=`${showOp(result.operator)} 优先级比栈顶 ${showOp(result.top)} 高：现在算 ${showOp(result.top)} 会得到 7×5=35，是错的。先「压入」${showOp(result.operator)}。`;
      else if(result.kind==='operand-waiting')puzzleHudFeedback.textContent=`数字 ${result.operand} 还没入栈：先「压入」它。`;
      else if(result.kind==='no-operator')puzzleHudFeedback.textContent='符栈是空的：没有可运算的符号，先「压入」下一个。';
      else if(result.kind==='reduce')puzzleHudFeedback.textContent=`${result.left} ${showOp(result.operator)} ${result.right} = ${result.result}，结果压回数栈。`;
      else if(result.kind==='done')puzzleHudFeedback.textContent='双栈求值已完成。';
      // The walk ends by itself once everything is read and reduced: no extra
      // button. Store the result and record the lesson completion.
      if(!ch.done&&ch.finished){
        const stored=ch.store();
        const trail=ch.steps.filter(step=>step.kind==='reduce').map(step=>`${step.left} ${showOp(step.operator)} ${step.right} = ${step.result}`).join('，');
        window.AbyssCourse?.completePuzzle('operators');
        puzzleHudFeedback.textContent=`表达式读完：${trail}。a = ${stored.value}。× 先算、+ 后算。`;
      }
      refreshPuzzleView();
    }
    function handleSyAction(kind){
      if(activePuzzle!=='shunting')return;
      const ch=syChallenge;
      const showOp=(op)=>op==='*'?'×':op;
      const result=kind==='num'?ch.number():kind==='push'?ch.pushOperator():ch.pop();
      if(result.kind==='number')puzzleHudFeedback.textContent=`数字 ${result.value} 进输出队列。`;
      else if(result.kind==='not-number')puzzleHudFeedback.textContent=result.token.kind==='op'
        ?`下一个是符号 ${showOp(result.token.value)}：符号不走输出队列，用「压入符号」。`
        :result.token.kind==='lp'?'下一个是左括号：用「压入符号」。':'下一个是右括号：先「弹出栈顶」处理括号。';
      else if(result.kind==='number-first')puzzleHudFeedback.textContent=`下一个是数字 ${result.value}：先「数字入队」。`;
      else if(result.kind==='paren-first')puzzleHudFeedback.textContent='右括号不进符栈：连点「弹出栈顶」，直到左括号配对。';
      else if(result.kind==='lp')puzzleHudFeedback.textContent='左括号入符栈。';
      else if(result.kind==='need-pop')puzzleHudFeedback.textContent=`栈顶 ${showOp(result.top)} 优先级 ≥ ${showOp(result.operator)}：先「弹出栈顶」到输出，再压入 ${showOp(result.operator)}。`;
      else if(result.kind==='operator')puzzleHudFeedback.textContent=ch.operators.length>1
        ?`符号 ${showOp(result.value)} 入符栈（栈顶优先级更低，先读后算）。`
        :`符号 ${showOp(result.value)} 入符栈（符栈原来是空的）。`;
      else if(result.kind==='empty')puzzleHudFeedback.textContent='符栈是空的：没有可弹出的符号。';
      else if(result.kind==='pair')puzzleHudFeedback.textContent='右括号与栈顶左括号配对：两个括号一起丢弃。';
      else if(result.kind==='paren-stuck')puzzleHudFeedback.textContent='左括号不能弹出到输出：先处理完括号里的内容。';
      else if(result.kind==='operand-waiting')puzzleHudFeedback.textContent=`数字 ${result.value} 还没入队：先「数字入队」。`;
      else if(result.kind==='operand-missing')puzzleHudFeedback.textContent='接下来是括号表达式：栈顶符号的右操作数还没出来，还不能弹。';
      else if(result.kind==='too-early')puzzleHudFeedback.textContent=`${showOp(result.operator)} 优先级更高：栈顶 ${showOp(result.top)} 要等它算完，现在弹出顺序会错。`;
      else if(result.kind==='popped')puzzleHudFeedback.textContent=`${showOp(result.value)} 出栈，进入输出队列。`;
      else if(result.kind==='end')puzzleHudFeedback.textContent='中缀已读完：连点「弹出栈顶」，把符栈清空。';
      else if(result.kind==='done')puzzleHudFeedback.textContent='转换已完成。';
      // The conversion ends by itself once everything is read and the stack is
      // empty: the postfix sits in the output queue and is evaluated for the
      // display only. The real completion happens in the code lab.
      if(!ch.done&&ch.finished){
        ch.done=true;
        const {result:value,trail}=ch.evalTrail();
        const postfix=ch.output.map(token=>token.kind==='num'?String(token.value):showOp(token.value)).join(' ');
        const trailText=trail.map(step=>step.replace(' * ',' × ')).join('，');
        puzzleHudFeedback.textContent=`后缀 ${postfix}：${trailText}，答案 ${value}。${ch.stageIndex===0?'点「进入第二组」试试括号。':'点「接入程序」用 C++ 写完整算法。'}`;
      }
      refreshPuzzleView();
    }
    worldInteraction.addEventListener('click',()=>interactSite(nearSite));
    startSwim.addEventListener('click',()=>canvas.focus({preventScroll:true}));
    document.querySelector('#view-toggle').addEventListener('click',()=>switchView(view.mode==='first'?'third':'first'));
    document.querySelector('#return-reef').addEventListener('click',()=>{
      navigator.cancelDescent();Object.assign(navigator.position,EXPEDITION.spawn);clearKeys();reset();canvas.focus({preventScroll:true});
    });
    document.addEventListener('focusin',updateFocus);
    window.addEventListener('blur',()=>{clearKeys();updateFocus();});
    document.addEventListener('visibilitychange',clearKeys);
    const mini=document.querySelector('#reef-minimap'),miniContext=mini.getContext('2d');
    const mapScaleX=mini.width/(EXPEDITION.maxX-EXPEDITION.minX);
    const mapScaleZ=mini.height/(EXPEDITION.maxZ-EXPEDITION.minZ);
    // The minimap is a radar, not a terrain map: one warm silhouette on a dark
    // disc. The active depth layer is bright; the other two recede.
    const mapLayers={
      shallow:{bright:'#dcc698',dim:'#3b4a43'},
      middle:{bright:'#c9b98c',dim:'#33423b'},
      deep:{bright:'#b3b18f',dim:'#2b3933'},
    };
    function mapLayerAt(y){return y>44?'shallow':y>18?'middle':'deep';}
    function tunnelDepthAt(x,z){
      for(const tunnel of CAVE_TUNNELS){
        for(let i=1;i<tunnel.points.length;i++){
          const a=tunnel.points[i-1],b=tunnel.points[i];
          const dx=b[0]-a[0],dz=b[2]-a[2],length2=dx*dx+dz*dz;
          const t=length2?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/length2)):0;
          if(Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t)<=tunnel.radius)return a[1]+(b[1]-a[1])*t;
        }
      }
      return null;
    }
    function buildMapBase(active){
      const base=document.createElement('canvas');base.width=base.height=192;
      const ctx=base.getContext('2d');
      for(let z=EXPEDITION.minZ;z<EXPEDITION.maxZ;z++)for(let x=EXPEDITION.minX;x<EXPEDITION.maxX;x++){
        const floor=getCaveFloorAt(x,z);
        const tunnel=floor===null?tunnelDepthAt(x,z):null;
        if(floor===null&&tunnel===null)continue;
        const layer=mapLayerAt(floor===null?tunnel:floor);
        const palette=mapLayers[layer];
        ctx.fillStyle=layer===active?palette.bright:palette.dim;
        ctx.fillRect((x-EXPEDITION.minX)*mapScaleX,(z-EXPEDITION.minZ)*mapScaleZ,mapScaleX+.3,mapScaleZ+.3);
      }
      return base;
    }
    const miniBases={shallow:buildMapBase('shallow'),middle:buildMapBase('middle'),deep:buildMapBase('deep')};
    function updateMinimap(){
      const p=navigator.position;
      miniContext.clearRect(0,0,mini.width,mini.height);
      miniContext.drawImage(miniBases[mapLayerAt(p.y)],0,0);
      miniContext.fillStyle='rgba(236,217,168,.55)';
      [[23,134],[82,86],[31,23]].forEach(([x,z])=>miniContext.fillRect((x-EXPEDITION.minX)*mapScaleX-1.5,(z-EXPEDITION.minZ)*mapScaleZ-1.5,4,4));
      interactionSites.forEach(site=>{
        miniContext.fillStyle=['bubble','selection','operators-shallow','operators-middle'].includes(site.id)?'#e9c076':
          site.id==='kmap'&&!unlocks.middle||site.id==='deep-final'&&!unlocks.deep?'#7a8a83':
          site.id==='gateMiddle'?(unlocks.middle?'#d8b36a':'#b98d5f'):
          site.id==='gateDeep'?(unlocks.deep?'#d8b36a':'#b98d5f'):'#d8b36a';
        const x=(site.x-EXPEDITION.minX)*mapScaleX,z=(site.z-EXPEDITION.minZ)*mapScaleZ;
        miniContext.fillRect(x-2,z-2,4,4);
      });
      const waypoint=activeWaypoint(p);
      const waypointX=(waypoint.x-EXPEDITION.minX)*mapScaleX,waypointZ=(waypoint.z-EXPEDITION.minZ)*mapScaleZ;
      const pulse=5+(Math.sin(performance.now()*.006)+1)*2;
      miniContext.strokeStyle='#ecd9a8';miniContext.lineWidth=1.5;miniContext.strokeRect(waypointX-pulse/2,waypointZ-pulse/2,pulse,pulse);
      miniContext.save();miniContext.translate((p.x-EXPEDITION.minX)*mapScaleX,(p.z-EXPEDITION.minZ)*mapScaleZ);miniContext.rotate(-navigator.heading);
      miniContext.fillStyle='#f0e4c6';miniContext.strokeStyle='#102227';miniContext.lineWidth=1.5;
      miniContext.beginPath();miniContext.moveTo(0,5.5);miniContext.lineTo(-3.8,-3.8);miniContext.lineTo(3.8,-3.8);miniContext.closePath();miniContext.fill();miniContext.stroke();miniContext.restore();
    }
    // Depth drives the whole atmosphere: bright and open near the surface, dark
    // and tight at the trench floor. Distance fog alone cannot express this, and
    // without the ray fade the god rays spear straight down the blue hole.
    const SURFACE_TINT=new THREE.Color('#4d9bd1');
    const TRENCH_TINT=new THREE.Color('#08192b');
    function setDepthAtmosphere(y){
      const depth=THREE.MathUtils.clamp((DIVE_LEVELS.shallow+5-y)/(DIVE_LEVELS.shallow-DIVE_LEVELS.deep+4),0,1);
      scene.background.copy(SURFACE_TINT).lerp(TRENCH_TINT,depth);
      waterFog.color.copy(scene.background);
      waterFog.near=THREE.MathUtils.lerp(65,18,depth);
      waterFog.far=THREE.MathUtils.lerp(180,64,depth);
      ambient.intensity=THREE.MathUtils.lerp(1.5,.32,depth);
      sun.intensity=THREE.MathUtils.lerp(2.2,.35,depth);
      const surfaceLight=1-THREE.MathUtils.smoothstep(depth,.15,.85);
      rayMaterial.uniforms.surfaceLight.value=surfaceLight;
      lightRays.visible=surfaceLight>.02;
      glowMaterial.opacity=Math.max(0,depth*1.35-.3);
    }
    function followPlayer(dt){
      const p=navigator.position;
      navigator.heading=view.yaw;
      animateDiver(dt);
      diver.position.set(p.x,p.y+swimBob,p.z);diver.rotation.y=navigator.heading;
      view.update(p,dt);
      diver.visible=view.showBody;
      // Fade the body only when a wall leaves very little room for the camera.
      // This never enables the first-person hand overlay in third person.
      const opacity=THREE.MathUtils.clamp((view.distance-.35)/1.1,0,1);
      for(const material of diverMaterials){
        material.transparent=opacity<1;material.opacity=opacity;
      }
      setDepthAtmosphere(p.y);
      sun.position.set(p.x-25,EXPEDITION.height-4,p.z-16);sun.target.position.set(p.x,p.y-8,p.z);
    }
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      view.resize(w,h);renderer.setSize(w,h,false);hands.resize(w,h);
    }
    function zoom(value){
      view.setZoom(value);updateViewUI();
    }
    function reset(){view.reset(navigator.heading);followPlayer(0);updateViewUI();updateMinimap();}
    canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(view.zoom*(e.deltaY>0?.94:1.06));},{passive:false});
    let drag=null;
    const pickRay=new THREE.Raycaster();
    canvas.addEventListener('pointerdown',e=>{if(e.button!==0||tabletFocus||activePuzzle)return;canvas.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');});
    canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;view.rotate(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;});
    function endDrag(){drag=null;canvas.classList.remove('dragging');}
    canvas.addEventListener('pointerup',e=>{
      if(drag&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5){
        const rect=canvas.getBoundingClientRect();
        pickRay.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
        const hit=pickRay.intersectObjects(stationSprites)[0];
        if(hit&&nearSite?.id===hit.object.userData.site)interactSite(nearSite);
      }
      endDrag();
    });canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
    document.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(activePuzzle){
        if(e.key==='Escape'){e.preventDefault();clearKeys();closePuzzle();}
        return;
      }
      if(!canControl())return;
      if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interactSite(nearSite);return;}
      if(movementCodes.has(e.code)){e.preventDefault();keys.add(e.code);if(!e.repeat)tapKeys.add(e.code);}
      if(e.key.toLowerCase()==='r')reset();
      if(e.code==='KeyV'&&!e.repeat){e.preventDefault();switchView(view.mode==='first'?'third':'first');}
      if(e.key==='Escape'){
        clearKeys();
        if(activePuzzle)closePuzzle();else{canvas.blur();updateFocus();}
      }
      if(e.key==='+'||e.key==='=')zoom(view.zoom+.1);if(e.key==='-')zoom(view.zoom-.1);
    });
    document.addEventListener('keyup',e=>keys.delete(e.code));
    let paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.addEventListener('resize',resize);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();showError(new Error('WebGL context lost'));});
    resize();followPlayer(0);updateMinimap();updateFocus();updateViewUI();
    // Teacher/demo shortcut: ?lab=manual opens the bubble tablet without
    // swimming to it. ?lab=bubble opens the programming terminal directly
    // (handled in code-lab.js).
    if(new URLSearchParams(location.search).get('lab')==='manual'){
      setTimeout(()=>{document.body.classList.add('puzzle-active');startPuzzle('bubble');},650);
    }
    if(new URLSearchParams(location.search).get('lab')==='manual-selection'){
      setTimeout(()=>{document.body.classList.add('puzzle-active');startPuzzle('selection');},650);
    }
    if(new URLSearchParams(location.search).get('lab')==='manual-operators'){
      setTimeout(()=>{document.body.classList.add('puzzle-active');startPuzzle('operators');},650);
    }
    if(new URLSearchParams(location.search).get('lab')==='manual-shunting'){
      setTimeout(()=>{document.body.classList.add('puzzle-active');startPuzzle('shunting');},650);
    }
    function draw(){
      renderer.autoClear=true;
      renderer.render(scene,camera);
      // Hands exist only in first person; the complete diver exists only in third.
      if(view.showHands&&!tabletFocus){
        renderer.autoClear=false;
        renderer.clearDepth();
        renderer.render(hands.scene,hands.camera);
      }
      renderer.autoClear=true;
    }
    let previous=0,time=0,navTime=0;
    function render(now){
      const delta=Math.min((now-previous)/1000,.05);previous=now;
      if(navigator.activeDescent&&!document.hidden){
        const arrived=navigator.updateDescent(delta);
        if(arrived)window.AbyssCourse?.notify(arrived==='middle'?'已抵达中层海域。沿小地图航线寻找卡诺图入口。':'已抵达深海。高阶算法入口与遗迹等待探索。');
      }else if(canControl()){
        const frameKeys=new Set([...keys,...tapKeys]);tapKeys.clear();
        navigator.update(frameKeys,delta,view.yaw);
      }else navigator.moving=false;
      followPlayer(delta);
      updateTabletCamera(now);
      navTime+=delta;if(navTime>.1){updateMinimap();updateWorldInteraction();navTime=0;}
      if(!paused&&!document.hidden){
        time+=delta;
        plants.forEach(p=>{p.mesh.rotation.z=Math.sin(time*.65+p.phase)*.035;p.mesh.rotation.x=Math.cos(time*.5+p.phase)*.018;});
        fishes.forEach(f=>{f.mesh.position.x=f.base.x+Math.sin(time*f.rate+f.phase)*f.ampX;f.mesh.position.y=f.base.y+Math.sin(time*f.rateY+f.phase)*f.ampY;f.mesh.rotation.y=f.yaw+Math.cos(time*f.rate+f.phase)*.12;});
        entryFishes.forEach(f=>{f.mesh.position.x=f.base.x+Math.cos(time*f.rate+f.phase)*.35;f.mesh.position.z=f.base.z+Math.sin(time*f.rate+f.phase)*.35;f.mesh.position.y=f.base.y+Math.sin(time*f.rate*1.7+f.phase)*.12;f.mesh.rotation.y=-time*f.rate+f.phase;});
        deepFishLights.forEach((light,index)=>{light.intensity=(index?.48:.62)*(.88+Math.sin(time*.7+light.userData.phase)*.12);});
        bubbles.forEach(b=>{b.mesh.position.y=b.base+(time*.38+b.phase)%b.span;b.mesh.position.x=b.x+Math.sin(time*.6+b.phase)*.25;});
        dust.position.y=Math.sin(time*.1)*.35;dust.position.x=Math.sin(time*.08)*.3;
        causticSheets.forEach(m=>{m.uniforms.time.value=time;});
      }
      draw();requestAnimationFrame(render);
    }
    draw();
    loading.classList.add('loaded');
    setTimeout(()=>{loading.hidden=true;loading.style.display='none';},700);
    requestAnimationFrame(render);
  }catch(error){showError(error);}
})();
