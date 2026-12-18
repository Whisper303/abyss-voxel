/* First-person-only hand overlay, rendered after the perspective world camera. */
function createHandsView(THREE) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50,1,.05,12);
  scene.add(new THREE.HemisphereLight('#fff5e8','#637277',2.2));
  const light = new THREE.DirectionalLight('#ffffff',2.1);
  light.position.set(-3,5,4); scene.add(light);
  const geometry = new THREE.BoxGeometry(1,1,1);
  const material = (color, metalness=0) => new THREE.MeshStandardMaterial({color,roughness:metalness?.4:.95,metalness});
  const skin = material('#c38d62'), skinLight = material('#dca77b'), skinShadow = material('#a86c48');
  const sleeve = material('#3d777d'), cuff = material('#d1b995');
  const shaft = material('#426c67',.32), metal = material('#61a9a0',.42), edge = material('#b0dbce',.4);
  function box(parent,x,y,z,w,h,d,mat){
    const mesh = new THREE.Mesh(geometry,mat);
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
  }
  function arm(side){
    const group = new THREE.Group();scene.add(group);
    // The sleeves are closest to the viewer. The fists and tool point away.
    group.rotation.set(-.16,side*.14,side*.25);
    box(group,0,-.43,.20,.32,.68,.34,sleeve);
    box(group,0,-.17,.08,.33,.10,.35,cuff);
    box(group,0,.015,0,.32,.29,.34,skin);
    box(group,0,.14,-.025,.31,.035,.29,skinLight);
    box(group,-side*.17,-.035,.045,.09,.17,.23,skinShadow);
    // Sparse pixel patches retain the simple cuboid Minecraft hand silhouette.
    box(group,-.10,.035,.173,.07,.095,.006,skinLight);
    box(group,.09,-.055,.173,.065,.07,.006,skinShadow);
    return group;
  }
  const left = arm(-1), right = arm(1);
  const trident = new THREE.Group();right.add(trident);
  trident.position.set(.01,0,-.06);
  // The shaft passes through the closed right fist, behind the visible knuckles.
  box(trident,0,.28,0,.055,1.13,.06,shaft);
  box(trident,0,.49,.005,.020,.48,.065,metal);
  box(trident,0,.77,0,.31,.065,.07,metal);
  box(trident,0,.895,0,.048,.28,.06,edge);
  for(const sign of [-1,1]){
    box(trident,sign*.155,.84,0,.055,.20,.07,metal);
    box(trident,sign*.155,.97,0,.037,.13,.05,edge);
    box(trident,sign*.105,.745,0,.065,.06,.065,shaft);
  }
  box(trident,0,1.055,0,.027,.05,.035,edge);
  box(trident,0,-.30,0,.085,.065,.085,metal);

  function resize(width,height){
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const distance=2.25;
    const halfHeight=Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*distance;
    const halfWidth=halfHeight*camera.aspect;
    // Leave room for the title and the initial editor, keeping the fork visible.
    left.position.set(-halfWidth*.35,-halfHeight*.84,-distance);
    right.position.set(halfWidth*.30,-halfHeight*.84,-distance);
    const scale=width<700?.68:1;
    left.scale.setScalar(scale);right.scale.setScalar(scale);
  }
  return {scene,camera,resize};
}
