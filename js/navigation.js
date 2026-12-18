/* Small swimming controller. It has no combat, resource use, or save state. */
class ReefNavigator {
  constructor({sample,bounds,spawn,obstacles=[],gateHeights={},gateRules={}}){
    this.sample=sample;this.bounds=bounds;this.spawn={...spawn};
    this.position={...spawn};this.obstacles=obstacles;
    this.radius=.48;this.halfHeight=.85;this.heading=Math.PI;
    this.gateHeights=gateHeights;this.gateRules=gateRules;
    this.unlocks={middle:false,deep:false};this.activeDescent=null;
    this.moving=false;
  }
  setUnlocks(unlocks){
    this.unlocks={middle:!!unlocks.middle,deep:!!unlocks.deep};
    if(this.activeDescent&&!this.unlocks[this.activeDescent])this.activeDescent=null;
  }
  cancelDescent(){this.activeDescent=null;}
  beginDescent(level){
    const gate=this.gateRules[level],height=this.gateHeights[level],p=this.position;
    if(!gate||!this.unlocks[level]||this.activeDescent)return false;
    if(p.y<height||p.y>height+7||Math.hypot(p.x-gate.x,p.z-gate.z)>gate.radius+2)return false;
    this.activeDescent=level;
    return true;
  }
  updateDescent(dt){
    if(!this.activeDescent)return null;
    const level=this.activeDescent,gate=this.gateRules[level],p=this.position;
    const dx=gate.x-p.x,dz=gate.z-p.z,distance=Math.hypot(dx,dz);
    const step=Math.min(dt,.05)*4.8;
    const horizontal=Math.min(distance,step);
    // E initiates a guided drop. Steer to the shaft centre before lowering so
    // players cannot snag on its rim or use C to bypass this transition.
    this.move(distance?dx/distance*horizontal:0,distance<gate.radius-1.6?-step:0,distance?dz/distance*horizontal:0);
    if(p.y<=gate.landingY){this.activeDescent=null;return level;}
    return null;
  }
  canOccupy(x,y,z){
    const r=this.radius,h=this.halfHeight,b=this.bounds,eps=.0001;
    // A completed lesson only unlocks the gate. Crossing each depth boundary
    // additionally requires an E-initiated descent at that shaft.
    for(const level of ['middle','deep']){
      const height=this.gateHeights[level];
      if(this.position.y>=height&&y<height){
        const gate=this.gateRules[level];
        if(this.activeDescent!==level||!this.unlocks[level]||!gate||Math.hypot(x-gate.x,z-gate.z)>gate.radius-1)return false;
      }
    }
    if(x-r<b.minX+1||x+r>b.maxX-1||z-r<b.minZ+1||z+r>b.maxZ-1||y-h<1||y+h>b.height-1)return false;
    for(let iz=Math.floor(z-r);iz<=Math.floor(z+r-eps);iz++)
      for(let ix=Math.floor(x-r);ix<=Math.floor(x+r-eps);ix++)
        for(let iy=Math.floor(y-h);iy<=Math.floor(y+h-eps);iy++)
          if(this.sample(ix,iy,iz))return false;
    return !this.obstacles.some(box=>x+r>box.min.x&&x-r<box.max.x&&y+h>box.min.y&&y-h<box.max.y&&z+r>box.min.z&&z-r<box.max.z);
  }
  move(dx,dy,dz){
    const p=this.position,start={...p};
    // Substeps prevent crossing a one-block wall even after a slow frame.
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.18));
    for(let i=0;i<steps;i++){
      if(this.canOccupy(p.x+dx/steps,p.y,p.z))p.x+=dx/steps;
      if(this.canOccupy(p.x,p.y,p.z+dz/steps))p.z+=dz/steps;
      if(this.canOccupy(p.x,p.y+dy/steps,p.z))p.y+=dy/steps;
    }
    this.moving=Math.hypot(p.x-start.x,p.y-start.y,p.z-start.z)>.001;
    if(Math.hypot(p.x-start.x,p.z-start.z)>.001)this.heading=Math.atan2(p.x-start.x,p.z-start.z);
    return this.moving;
  }
  update(keys,dt,viewYaw=Math.PI){
    const axis=(positive,negative)=>Number(positive.some(k=>keys.has(k)))-Number(negative.some(k=>keys.has(k)));
    const side=axis(['KeyD','ArrowRight'],['KeyA','ArrowLeft']);
    const forward=axis(['KeyW','ArrowUp'],['KeyS','ArrowDown']);
    const up=axis(['Space'],['KeyC']);
    const length=Math.hypot(side,forward,up)||1;
    const speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?8:4.8)*Math.min(dt,.05)/length;
    const moved=this.move((Math.sin(viewYaw)*forward-Math.cos(viewYaw)*side)*speed,up*speed,(Math.cos(viewYaw)*forward+Math.sin(viewYaw)*side)*speed);
    this.heading=viewYaw;
    return moved;
  }
}
