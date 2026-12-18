/* One active perspective camera; first-person hands and third-person body
 * are mutually exclusive. Camera collision is independent of player collision. */
function createReefCameraRig(THREE,{sample,obstacles=[]}){
  const camera=new THREE.PerspectiveCamera(62,1,.08,240);
  const pitches={first:-.06,third:-.48};
  const zooms={first:1,third:1};
  let mode='third',yaw=Math.PI,currentDistance=8;
  const eye=new THREE.Vector3(),direction=new THREE.Vector3();
  function clearAt(x,y,z){
    const radius=.2;
    for(let ix=Math.floor(x-radius);ix<=Math.floor(x+radius);ix++)
      for(let iy=Math.floor(y-radius);iy<=Math.floor(y+radius);iy++)
        for(let iz=Math.floor(z-radius);iz<=Math.floor(z+radius);iz++)if(sample(ix,iy,iz))return false;
    return !obstacles.some(box=>x+radius>box.min.x&&x-radius<box.max.x&&y+radius>box.min.y&&y-radius<box.max.y&&z+radius>box.min.z&&z-radius<box.max.z);
  }
  function updateLens(){
    camera.fov=mode==='first'?72/zooms.first:62;
    camera.zoom=1;camera.updateProjectionMatrix();
  }
  function setMode(next){
    if(next!=='first'&&next!=='third')return;
    mode=next;currentDistance=0;updateLens();
  }
  function rotate(dx,dy){
    yaw-=dx*.004;
    pitches[mode]=THREE.MathUtils.clamp(pitches[mode]-dy*.004,mode==='first'?-1.4:-1.1,mode==='first'?1.4:.4);
  }
  function setZoom(value){zooms[mode]=THREE.MathUtils.clamp(value,.8,1.5);updateLens();}
  function reset(heading=yaw){yaw=heading;pitches[mode]=mode==='first'?-.06:-.48;setZoom(1);currentDistance=0;}
  function resize(width,height){camera.aspect=width/height;camera.updateProjectionMatrix();}
  function update(position,dt=0){
    const pitch=pitches[mode];
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    eye.set(position.x,position.y+.58,position.z);
    if(mode==='first'){
      camera.position.copy(eye);camera.lookAt(eye.clone().add(direction));
      return;
    }
    const wanted=8/zooms.third;
    let safe=wanted;
    for(let distance=0;distance<=wanted;distance+=.12){
      const p=eye.clone().addScaledVector(direction,-distance);
      if(!clearAt(p.x,p.y,p.z)){safe=Math.max(0,distance-.18);break;}
    }
    currentDistance=dt&&safe>currentDistance?THREE.MathUtils.lerp(currentDistance,safe,1-Math.exp(-dt*8)):safe;
    camera.position.copy(eye).addScaledVector(direction,-currentDistance);
    camera.lookAt(eye);
  }
  return {
    camera,setMode,rotate,setZoom,reset,resize,update,clearAt,
    get mode(){return mode;},get yaw(){return yaw;},get zoom(){return zooms[mode];},
    get showHands(){return mode==='first';},get showBody(){return mode==='third';},
    get distance(){return mode==='first'?0:currentDistance;},
  };
}
