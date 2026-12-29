// Geometry only. The course owns pin identities, connections, validation and simulation.
window.createWiringBench = async function (host, left, right, onFailure) {
  const T = await import('https://cdn.jsdelivr.net/npm/three@0.174.0/build/three.module.js');
  if (!host.isConnected) return;
  const renderer = new T.WebGLRenderer({alpha:true, antialias:true});
  const canvas = renderer.domElement;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','立體擴充板，方向鍵旋轉，加減鍵縮放，Esc 取消接線');
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.1,350);
  const light = new T.DirectionalLight(0xfffaf1,1.82);
  light.position.set(-15,28,12);
  scene.add(light,new T.HemisphereLight(0xf4faff,0x9cb4ce,.86));
  // A softbox reflection map makes the metal rims, solder and plastic caps readable at any angle.
  const studio=document.createElement('canvas');
  studio.width=512;studio.height=256;
  const lighting=studio.getContext('2d');
  const gradient=lighting.createLinearGradient(0,0,0,256);
  for(const [at,c] of [[0,'#a5b2c5'],[.48,'#566371'],[.51,'#252731'],[1,'#c5c4c2']])gradient.addColorStop(at,c);
  lighting.fillStyle=gradient;lighting.fillRect(0,0,512,256);
  for(const x of [25,160,310,405]){
    lighting.fillStyle='#fff';lighting.fillRect(x,25,x===160?95:34,95);
    lighting.fillRect(x+3,154,16,43);
  }
  const environment=new T.CanvasTexture(studio);
  environment.mapping=T.EquirectangularReflectionMapping;
  environment.colorSpace=T.SRGBColorSpace;
  scene.environment=environment;
  scene.environmentIntensity=.89;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  light.castShadow=true;
  const shadowSize=Math.min(renderer.capabilities.maxTextureSize,innerWidth<800?1024:2048);
  light.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(light.shadow.camera,{left:-26,right:26,top:24,bottom:-24,near:1,far:100});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.026;
  light.shadow.bias=-.00025;
  const floor=new T.Mesh(new T.PlaneGeometry(165,165),new T.ShadowMaterial({opacity:.21}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.015;floor.receiveShadow=true;
  renderer.shadowMap.autoUpdate=false;
  scene.add(floor);
  const keyLight=new T.DirectionalLight(0xc3dcff,.86);
  keyLight.position.set(9,7,-11);scene.add(keyLight);

  const grid = new T.GridHelper(180,180,0xaac0d1,0xaac0d1);
  grid.material.transparent = true;
  grid.material.opacity = .28;
  grid.position.y = -.03;
  scene.add(grid);
  const V = (x,y,z)=>new T.Vector3(x,y,z);
  const dark='#182535', silver='#e2e6e8', gold='#f0b74a', white='#f1f7ff', black='#111924';
  const boxGeo = new T.BoxGeometry(), discGeo = new T.CylinderGeometry(1,1,1,32);
  const plane = new T.PlaneGeometry(), materials = new Map();
  const shared=new Set();
  function paint(color) {
    if (!materials.has(color)) {
      const metal=color===silver||color===gold;
      const plastic=[black,dark,'#16191d','#191c21'].includes(color);
      const profile=metal ? {metalness:.86,roughness:color===gold ? .26:.34,envMapIntensity:1.24}
        : plastic ? {metalness:.04,roughness:.68} : {metalness:.12,roughness:.44};
      materials.set(color,new T.MeshStandardMaterial({color,...profile}));
    }
    shared.add(materials.get(color));
    return materials.get(color);
  }
  function mesh(parent,geo,mat,x,y,z,w=1,h=1,d=1) {
    const m = new T.Mesh(geo,typeof mat==='string'?paint(mat):mat);
    m.castShadow=m.receiveShadow=geo!==plane;
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    parent.add(m);
    return m;
  }
  const box=(parent,x,y,z,w,h,d,color)=>mesh(parent,boxGeo,color,x,y,z,w,h,d);
  const disc=(parent,x,y,z,r,h,color)=>mesh(parent,discGeo,color,x,y,z,r,h,r);
  function decal(parent,x,y,z,w,d,draw,width=256,height=96) {
    const c=document.createElement('canvas');
    c.width=width; c.height=height;
    const ctx=c.getContext('2d');
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
    const m=mesh(parent,plane,mat,x,y,z,w,d);
    m.rotation.x=-Math.PI/2;
    const redraw=fn=>{ctx.clearRect(0,0,width,height);fn(ctx,width,height);map.needsUpdate=true};
    redraw(draw);
    return redraw;
  }
  function label(parent,txt,x,y,z,w,h,color=white) {
    decal(parent,x,y,z,w,h,(ctx,a,b)=>{
      ctx.font='bold '+Math.round(b*.82)+'px monospace';
      ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(txt,a/2,b*.53,a);
    },Math.round(72*w/h),72);
  }
  // Rounded moulded cases and board outlines. Holes are cut through the laminate.
  function slab(parent,x,y,z,w,h,d,r,color,holes=[],bevel=.035){
    const shape=new T.Shape();
    const a=w/2,b=d/2;
    r=Math.min(a,b,r);
    shape.moveTo(-a+r,-b);
    shape.lineTo(a-r,-b);shape.quadraticCurveTo(a,-b,a,-b+r);
    shape.lineTo(a,b-r);shape.quadraticCurveTo(a,b,a-r,b);
    shape.lineTo(-a+r,b);shape.quadraticCurveTo(-a,b,-a,b-r);
    shape.lineTo(-a,-b+r);shape.quadraticCurveTo(-a,-b,-a+r,-b);
    for(const [cx,cz,radius] of holes){
      const cut=new T.Path();
      cut.absarc(cx,-cz,radius,0,Math.PI*2,true);
      shape.holes.push(cut);
    }
    const geo=new T.ExtrudeGeometry(shape,{depth:h-2*bevel,curveSegments:8,
      bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    geo.rotateX(-Math.PI/2);
    return mesh(parent,geo,color,x,y-h/2+bevel,z);
  }
  function rim(parent,x,y,z,r,t,color){
    const m=mesh(parent,new T.TorusGeometry(r,t,8,40),color,x,y,z);
    m.rotation.x=-Math.PI/2;
    return m;
  }
  function hose(parent,points,r,color){
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    return mesh(parent,new T.TubeGeometry(path,32,r,8),color,0,0,0);
  }
  function smd(parent,x,z,along=false,y=.35,color='#242428'){
    const w=along ? .29:.68,d=along ? .68:.29;
    box(parent,x,y+.07,z,w,.14,d,silver);
    box(parent,x,y+.10,z,w*(along?1:.58),.15,d*(along ? .58:1),color);
  }
  function pcb(parent,w,d,color,holes,x=0,z=0){
    decal(parent,x+.08,.012,z+.1,w*1.26,d*1.28,(ctx,a,b)=>{
      ctx.shadowColor='#0c192e88';ctx.shadowBlur=11;ctx.fillStyle='#17273c68';
      ctx.fillRect(.105*a,.11*b,.79*a,.78*b);
    },256,256);
    slab(parent,x,.235,z,w,.23,d,.22,color,holes,.021);
    for(const [dx,dz,r] of holes)rim(parent,x+dx,.353,z+dz,r+.048,.051,silver);
    // Exposed annular pads, plated vias and fine solder-mask traces.
    for(const side of [-1,1]){
      const edge=z+side*(d/2-.29);
      for(let k=0;k<3;k++){
        const vx=x+side*(w*.20-k*.23);
        disc(parent,vx,.36,edge,.084,.023,'#bd9759');
        disc(parent,vx,.376,edge,.041,.016,'#302c26');
        box(parent,vx,.355,edge-side*.38,.042,.008,.7,'#5c655a');
        box(parent,vx-side*.18,.355,edge-side*.9,.043,.008,.52,'#5c655a').rotation.y=.785;
      }
    }
  }
  const corners=(x,z,r)=>[-1,1].flatMap(i=>[-1,1].map(j=>[i*x,j*z,r]));
  function screw(parent,x,y,z,r){
    disc(parent,x,y,z,r,.1,silver);
    for(const angle of [.55,2.12])box(parent,x,y+.052,z,1.46*r,.016,.22*r,black).rotation.y=angle;
  }
  function socket(parent,x,y,z,w,d){
    slab(parent,x,y,z,w,.75,d,.13,silver);
    const face=z+d/2;
    box(parent,x,y,face+.04,w-.22,.49,.03,'#10141a');
    box(parent,x,y+.05,face+.065,w*.64,.1,.04,'#97999b');
    for(const i of [-1,1])box(parent,x+i*w*.26,y+.38,z+.08,.23,.016,.27,dark);
    for(let i=-2;i<=2;i++)box(parent,x+i*.22,y-.28,z-d/2-.14,.106,.09,.27,gold);
  }
  // Reuse one draw call for repeated static parts such as the gold header posts.
  function batch(parent) {
    const sets=new Map();
    for (const part of [...parent.children]) {
      if (!part.isMesh || part.material.map || part.userData.live) continue;
      const key=part.geometry.id+'-'+part.material.id;
      if (!sets.has(key)) sets.set(key,[]);
      sets.get(key).push(part);
    }
    for(const parts of sets.values()) if(parts.length>2) {
      const group=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
      parts.forEach((m,i)=>{m.updateMatrix();group.setMatrixAt(i,m.matrix);parent.remove(m)});
      group.castShadow=group.receiveShadow=true;
      parent.add(group);
    }
  }
  const board = new T.Group(), cables = new T.Group();
  scene.add(board,cables);
  const pins=new Map(), modules=new Map();
  function post(parent,x,z,id,color,mod=null,disabled=false) {
    const key=mod?mod.instanceId+':'+id:id;
    const base=disabled?'#303138':mod?'#191c21':'#15181b';
    box(parent,x,.6,z,.83,.51,.83,base);
    if(disabled){box(parent,x,.86,z,.35,.02,.35,'#111419');return}
    box(parent,x,.868,z,.51,.04,.51,color);
    box(parent,x,1.21,z,.205,.77,.205,gold);
    disc(parent,x,.908,z,.219,.052,'#b78b49');
    disc(parent,x,.937,z,.168,.025,silver);
    box(parent,x,1.625,z,.16,.06,.16,'#fff0bc');
    pins.set(key,{key,id,color,parent,local:V(x,1.64,z),moduleId:mod?.instanceId,
      name:mod?mod.name+' · '+id:id.replace('I2C_1_','I²C · ').replace('_',' · ')});
  }
  // 30-pin DevKit V1 carrier. Only the course connectors are interactive.
  pcb(board,17.4,22.2,'#181a1c',[[-5,-10.37,.46],[5,-10.37,.46],[-8,7.48,.43],[8,7.48,.43]]);
  const rowZ=i=>i*.934-8.31;
  for (const side of [-1,1]) for(let i=0;i<15;i++){
    const z=rowZ(i);
    box(board,side*4.38,.36,z,1.45,.012,.048,'#41413f');
    disc(board,side*4.38,.371,z,.07,.019,'#ad8858');
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*(3.1+i*.18);
      box(board,x,.361,6.62,.045,.01,1.25+i*.18,'#4b4840');
      box(board,x+side*.33,.362,7.56+i*.09,.045,.01,.96,'#4b4840').rotation.y=side*.78;
      disc(board,x+side*.66,.371,7.91+i*.09,.052,.025,'#b18f5c');
    }
  }
  const pinColors={G:'#1e2229',V:'#ba3433',S:'#10659a'};
  for(const [rows,side] of [[left,-1],[right,1]]){
    const count=side===1?13:15;
    for(const x of [4.45,7.29])box(board,side*x,.363,rowZ((count-1)/2),.035,.014,count*.934,white);
    for(const z of [-8.85,rowZ(count-1)+.48])box(board,side*5.87,.363,z,2.85,.014,.035,white);
    for(const [col,letter] of ['G','V','S'].entries()){
      const x=side*(4.93+col*.935);
      box(board,x,.37,-9.64,.87,.03,.8,pinColors[letter]);
      label(board,letter,x,.4,-9.64,.82,.78);
    }
    rows.forEach((p,i)=>{
      const z=rowZ(i);
      label(board,p.label,7.93*side,.38,z,1.13,.76,p.disabled?'#859ba8':white);
      for(const [col,letter] of ['G','V','S'].entries()){
        if(letter!=='S'&&p.type!=='io')continue;
        post(board,side*(4.93+col*.935),z,p.id+'_'+letter,p.color||pinColors[letter],null,p.disabled);
      }
    });
  }
  label(board,'I²C',4.63,.38,6.64,1.23,.56);
  ['22','21','V','G'].forEach((p,i)=>{
    const x=4.91+i*.92;
    post(board,x,4.87,'I2C_1_'+p,pinColors[p]||pinColors.S);
    label(board,p,x,.38,5.82,.88,.63);
  });
  // Stacked black sockets, through-hole solder fillets and castellated radio module.
  for(const side of [-1,1]){
    box(board,3.62*side,.71,-1.65,.79,.78,14.13,black);
    for(let i=0;i<15;i++){
      const z=rowZ(i);
      disc(board,side*3.6,1.33,z,.234,.058,gold);
      disc(board,side*3.6,1.38,z,.188,.092,silver);
      box(board,side*3.6,1.47,z,.155,.16,.155,'#a7abac');
    }
  }
  slab(board,0,1.18,-1.81,8.02,.26,15.64,.34,'#182126',corners(3.48,7.31,.265),.018);
  box(board,0,1.43,-6.02,5.74,.22,7.51,'#213830');
  for(let i=0;i<9;i++){
    box(board,-2.45+i*.58,1.555,-8.84,.104,.05,1.22,gold);
    if(i<8)box(board,-2.16+i*.58,1.555,-8.84+(i%2?-.57:.57),.61,.05,.104,gold);
  }
  for(const side of [-1,1])for(let i=0;i<12;i++){
    box(board,side*2.87,1.47,-7.54+i*.45,.4,.125,.18,silver);
  }
  slab(board,0,1.785,-5.08,5.3,.55,5.38,.2,silver,[],.09);
  decal(board,0,2.067,-5.08,5.18,5.26,(ctx,w,h)=>{
    const brushed=ctx.createLinearGradient(0,0,w,h);
    for(const [stop,c] of [[0,'#67727a45'],[.35,'#ffffff70'],[.7,'#59647324'],[1,'#eff6ff48']])brushed.addColorStop(stop,c);
    ctx.fillStyle=brushed;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#fff2';
    for(let y=0;y<h;y+=3)ctx.fillRect(0,y,w,1);
  },384,384);
  const etch='#38424b';
  label(board,'ESPRESSIF',0,2.075,-6.85,3.21,.48,etch);
  label(board,'ESP-WROOM-32',0,2.075,-5.88,4.53,.68,etch);
  label(board,'WiFi  •  BT  •  BLE',0,2.075,-5.19,3.71,.4,etch);
  label(board,'2.4 GHz',.95,2.075,-3.95,2.05,.46,etch);
  // Decorative dot matrix on the shield, no serial number.
  decal(board,-1.3,2.075,-3.77,1.31,1.31,ctx=>{
    ctx.fillStyle=etch;
    for(let i=0;i<15;i++)for(let j=0;j<15;j++)
      if((i*17+j*7+i*j)%11<5)ctx.fillRect(i*6,j*6,6,6);
  },90,90);
  for(let i=-3;i<=3;i++)for(const side of [-1,1]){
    box(board,side*1.04,1.41,.88+i*.23,.41,.14,.098,silver);
    box(board,i*.23,1.41,.88+side*1.04,.098,.14,.41,silver);
  }
  slab(board,0,1.526,.88,1.82,.33,1.82,.06,'#202127');
  label(board,'CP2102',0,1.71,.88,1.49,.36,'#aeb3b3');
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)smd(board,side*(i%2===0?1.9:2.67),-1.4+i*.87,false,1.33,i%2===0?'#b69465':black);
    box(board,side*2.47,1.56,4.18,1.18,.44,1.15,silver);
    disc(board,side*2.47,1.87,4.18,.39,.32,'#18191d');
    label(board,side<0?'EN':'BOOT',side*2.47,1.35,3.12,1.34,.49);
    for(const z of [3.88,4.5])for(const dx of [-.65,.65])box(board,side*2.47+dx,1.39,z,.31,.12,.2,silver);
  }
  smd(board,-.66,-1.4,false,1.33,'#ff4436');
  smd(board,.66,-1.4,false,1.33,'#3589e7');
  socket(board,0,1.71,5.18,2.56,1.98);
  // Power input hardware at the USB end of the carrier.
  for(const x of [-2.36,2.36]){
    box(board,x,.47,7.41,1.94,.24,1.92,black);
    disc(board,x,1.37,7.41,.91,1.63,'#4c545a');
    disc(board,x,2.19,7.41,.88,.08,silver);
    rim(board,x,2.23,7.41,.83,.045,silver);
    label(board,'47',x,2.24,7.17,.89,.54,black);
    label(board,'35V',x,2.24,7.72,1.12,.51,black);
  }
  box(board,-1.21,.53,9.18,1.68,.31,1.76,silver);
  box(board,-1.21,.79,9.37,1.76,.54,1.24,black);
  label(board,'1117',-1.21,1.07,9.3,1.27,.46,'#b7bdc8');
  for(let i=-1;i<=1;i++)box(board,-1.21+i*.62,.52,10.31,.23,.34,.75,silver);
  for(const x of [-.57,.57])smd(board,x,7.57,true,.36);
  socket(board,-5.03,.81,10.18,2.79,2.32);
  socket(board,2.23,.82,10.29,2.41,2.1);
  for(const x of [-5.99,-5.08,-4.17])box(board,x,.72,7.84,.87,.72,.86,black);
  box(board,-5.99,1.28,7.84,.21,.89,.21,gold);
  slab(board,-4.63,1.52,7.84,1.68,1.21,.85,.11,'#ffbe12');
  box(board,-4.63,2.132,7.84,1.02,.03,.29,dark);
  label(board,'5V  V  3V3',-5.06,.38,6.67,3.34,.59);
  label(board,'PWR',-7.58,.38,9.18,1.37,.52);
  smd(board,-7.58,10.07,true,.35,'#702d23');
  const powerLamp=box(board,-7.58,.537,10.07,.23,.1,.34,
    new T.MeshStandardMaterial({color:'#722b1b',emissive:'#ff4e1c',emissiveIntensity:0}));
  powerLamp.userData.live=true;
  box(board,6.26,1.35,9.34,2.85,2.05,3.64,'#16181e');
  disc(board,6.26,1.76,10.39,1.43,3.04,'#191d21').rotation.x=Math.PI/2;
  disc(board,6.26,1.76,11.94,1.07,.08,'#07080c').rotation.x=Math.PI/2;
  disc(board,6.26,1.76,12,.34,.12,silver).rotation.x=Math.PI/2;
  label(board,'DC IN',6.26,.38,6.78,2.1,.61);
  batch(board);
  function element(cls) {
    const el=document.createElement('div');
    el.className=cls;host.append(el);return el;
  }
  const colors={y:'#ffb600',r:'#f13b3d',g:'#1cb56d'};
  function makeModule(mod,side) {
    const group=new T.Group(), tag=element('bench-tag');
    scene.add(group);
    const id=mod.id, ink=colors[id.slice(-1)]||'#dee6f5';
    const record={group,mod,tag,side};
    modules.set(mod.instanceId,record);
    const bare=['servo','soil','water_temp','ws2812'].includes(id);
    const display=id==='lcd1602_i2c',sonar=id==='ultrasonic';
    const wide=display||sonar;
    const width=wide?9.1:7.5,depth=display?4.48:sonar?4.84:mod.pins.length===4?5.2:4.78;
    const subtitle={dht:'DHT11',buzzer:'BUZZER',photoresistor:'LIGHT',potentiometer:'ROTARY',
      relay:'RELAY',led_rgb:'RGB'}[id] || (id.startsWith('led_')?'LED':'BUTTON');
    if(!bare){
      const holes=wide?corners(width/2-.32,depth/2-.32,.18):corners(2.27,depth/2-.42,.255);
      pcb(group,width,depth,display?'#007566':sonar?'#0753a2':'#161a20',holes);
      if(!wide){
        label(group,subtitle,side*.31,.39,-depth/2+.39,2.89,.47,'#ffda69');
        for(const i of [-1,1]){
          smd(group,-side*1.12,i*.62,true,.35,i<0?'#bda373':'#272a2f');
          disc(group,-side*.96,.37,i*1.5,.083,.04,gold);
        }
        for(let i=0;i<3;i++)box(group,-side*.85,.368,1.63+i*.14,1.22,.016,.035,'#504a31');
      }
    }
    tag.textContent=mod.name;
    const headerX=-side*(wide?3.94:3.22);
    if(bare)box(group,headerX,.27,0,1.03,.47,3.38,'#161a20');
    mod.pins.forEach((p,i)=>{
      const z=(i-(mod.pins.length-1)/2)*(wide? .91:1.04);
      post(group,headerX,z,p.id,p.color,mod);
      if(!bare)label(group,p.id,headerX+side*(wide ? .88:1.04),.39,z,wide ? .78:1.07,.54,wide?white:'#ffde71');
      if(!bare) {
        const via=headerX+side*1.73;
        disc(group,via,.361,z,.096,.019,gold);
        disc(group,via,.376,z,.052,.015,black);
        box(group,via+side*.27,.357,z,.56,.01,.048,'#796747');
      }
      else label(group,p.id,headerX,.9,z+.31,.79,.26);
    });
    const part=new T.Group();
    group.add(part);part.position.x=side*(wide ? .92:1.14);
    const block=(w,h,d,c,y=.35+h/2)=>box(part,0,y,0,w,h,d,c);
    const cap=(r,h,c,y=.35+h/2)=>disc(part,0,y,0,r,h,c);
    const lamp=(x,z,c)=>disc(part,x,.54,z,.16,.26,new T.MeshStandardMaterial({color:c}));
    function harness(end,colors){
      colors.forEach((color,i)=>{
        const dz=i-1;
        hose(group,[[headerX,.41,dz*1.04],[headerX+side*.58,.36,dz*.97],
          [headerX+side*1.2,.32,.77+dz*.49],[end[0]-side*.57,end[1],end[2]+dz*.23],
          [end[0],end[1],end[2]+dz*.23]],.108,color);
      });
    }
    if(id.startsWith('led_')){
      cap(1.02,.19,'#e5d698');
      // Lead frame and die visible through the tinted epoxy lens.
      box(part,.26,1.54,0,.48,.27,.38,silver);
      disc(part,.26,1.7,0,.14,.05,'#ffe4a1');
      hose(part,[[-.31,1.46,0],[-.22,1.92,0],[.08,1.9,0],[.26,1.75,0]],.023,gold);
      for(let i of [-1,1])box(part,i*.31,1.05,0,.17,1.23,.2,silver);
      const mat=new T.MeshPhysicalMaterial({color:ink,roughness:.19,clearcoat:1,
        transparent:true,opacity:.86});
      cap(.98,.24,mat,.76);
      cap(.83,1.18,mat,1.42);
      mesh(part,new T.SphereGeometry(.83,32,12,0,Math.PI*2,0,Math.PI/2),mat,0,2.01,0);
      for(let i=-1;i<=1;i++)smd(part,i*.64,1.44,true);
      record.sync=s=>{
        mat.color.set(s?.active?s.color||ink:ink);
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity=s?.active?(s.opacity??1)*1.45:0;
      };
    }else if(id.startsWith('btn_')){
      slab(part,0,.76,0,3.12,.81,3.12,.19,black);
      slab(part,0,1.19,0,3.06,.14,3.06,.21,silver);
      for(const i of [-1,1])for(const j of [-1,1]){
        disc(part,i*1.19,1.3,j*1.19,.16,.13,dark);
        box(part,i*1.62,.45,j*.91,.42,.19,.27,silver);
      }
      cap(1.31,.36,black,1.39);
      const key=new T.Group();part.add(key);
      disc(key,0,0,0,1.14,.83,ink);
      rim(key,0,.37,0,1.04,.1,ink);
      disc(key,0,.42,0,1.05,.08,ink);
      record.sync=(_,v)=>key.position.y=v?1.59:1.93;
    }else if(id==='buzzer'){
      cap(1.68,1.94,'#101115');
      rim(part,0,2.29,0,1.56,.09,'#27292c');
      cap(1.5,.12,'#232427',2.3);cap(.39,.035,'#010205',2.37);
      rim(part,0,2.38,0,.41,.05,'#121416');
      label(part,'+',.93,2.39,0,.59,.64,'#c1c2c2');
      const dot=lamp(1.67,-1.4,'#dc4134');
      record.sync=s=>dot.material.emissive.set(s?.active?'#ff5716':'#000');
    }else if(id==='ws2812'){
      const ring=new T.Group();part.add(ring);
      mesh(ring,new T.RingGeometry(1.52,2.66,56),paint('#15191c'),0,.38,0).rotation.x=-Math.PI/2;
      rim(ring,0,.27,0,2.59,.113,black);
      rim(ring,0,.27,0,1.57,.113,black);
      harness([.78,.43,0],['#17191a','#ce2e1e','#eab221']);
      const pixels=Array.from({length:12},(_,i)=>{
        const a=i*Math.PI/6;
        const x=2.08*Math.cos(a),z=2.08*Math.sin(a);
        box(ring,x,.52,z,.79,.28,.79,white).rotation.y=-a;
        const pixel=disc(ring,x,.67,z,.303,.044,
          new T.MeshStandardMaterial({color:new T.Color().setHSL(i/12,.89,.63)}));
        for(let j of [-1,1])box(ring,x+j*.14,.703,z,.09,.025,.15,gold);
        return pixel;
      });
      batch(ring);
      record.sync=s=>{
        const target=-(s?.angle||0)*Math.PI/180;
        if(record.last!==undefined && target!==ring.rotation.y && target && !matchMedia('(prefers-reduced-motion: reduce)').matches){
          const start=performance.now(),initial=ring.rotation.y;
          cancelAnimationFrame(record.animation);
          const spin=now=>{
            if(dead||!group.parent)return;
            const t=clamp((now-start)/3000,0,1);
            ring.rotation.y=initial+(target-initial)*(1-(1-t)**3);
            render();
            if(t<1)record.animation=requestAnimationFrame(spin);
          };
          record.animation=requestAnimationFrame(spin);
        }else{cancelAnimationFrame(record.animation);ring.rotation.y=target}
        pixels.forEach(p=>p.material.emissive.copy(p.material.color).multiplyScalar(s?.active ? .88:0));
      };
    }else if(id==='servo'){
      // SG90-style translucent body, mounting ears, harness and moving horn.
      const blue='#1243af',edge='#10348a';
      const plastic=new T.MeshPhysicalMaterial({color:'#1249cc',clearcoat:.82,
        roughness:.19,transparent:true,opacity:.8,depthWrite:false});
      part.position.x=-1.22;
      slab(part,0,1.99,0,4.16,3.84,2.59,.15,plastic);
      disc(part,-.87,1.78,0,1.06,3.05,'#59677d');
      box(part,.98,1.6,0,1.66,2.8,2.24,edge);
      for(const y of [.27,3.21,3.84])slab(part,0,y,0,4.23,.25,2.63,.09,blue);
      for(const i of [-1,1]){
        slab(part,i*2.43,3.07,0,.97,.32,2.54,.11,blue,[[i*.07,0,.215]]);
      for(const x of [-1.81,1.81])for(const z of [-1.04,1.04])screw(part,x,3.99,z,.137);
        for(const j of [-1,1])disc(part,i*1.89,1.94,j*1.13,.145,3.68,edge);
      }
      box(part,0,1.66,1.334,3.41,1.78,.038,'#1f1f27');
      box(part,0,1.66,1.37,3.08,.94,.045,'#efbd32');
      const badge=new T.Group();part.add(badge);
      badge.rotation.x=Math.PI/2;badge.position.set(0,1.66,1.405);
      label(badge,'MICRO SERVO',0,0,0,2.92,.61,black);
      disc(part,-.83,4.18,0,1.21,.53,blue);
      disc(part,.36,4.12,0,.62,.41,blue);
      const axis=new T.Group();part.add(axis);axis.position.set(-.83,4.66,0);
      disc(axis,0,0,0,.52,.53,white);
      const holes=[-1,1].flatMap(i=>Array.from({length:5},(_,j)=>[0,i*(.78+j*.36),.088]));
      slab(axis,0,.29,0,.61,.2,5.05,.3,white,holes,.018);
      screw(axis,0,.46,0,.247);
      harness([.89,.69,0],['#753c21','#d5361c','#ff851a']);
      record.sync=s=>axis.rotation.y=-(s?.angle||0)*Math.PI/180;
    }else if(id==='potentiometer'){
      block(2.88,.7,2.66,'#0d5896');cap(1.28,.34,silver,1.18);
      cap(1.16,1.11,black,1.87);
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12;
        disc(part,1.16*Math.cos(a),1.9,1.16*Math.sin(a),.061,1.04,'#323742');
      }
      cap(1.08,.18,'#38404a',2.47);
      const axis=new T.Group();part.add(axis);
      box(axis,0,2.57,-.61,.144,.053,.88,white);
      record.sync=(_,v)=>axis.rotation.y=-(v*270/4095-135)*Math.PI/180;
    }else if(id==='lcd1602_i2c'){
      slab(part,0,.71,0,6.76,.71,3.41,.14,black);
      slab(part,0,1.08,0,6.38,.14,2.89,.09,'#333e48');
      for(const i of [-1,1])for(const j of [-1,1])box(part,i*2.53,.71,j*1.76,.47,.53,.11,black);
      const draw=decal(part,0,1.163,0,6.12,2.48,()=>{},640,220);
      let previous;
      record.sync=s=>{
        const lines=s?[s.line1,s.line2]:['',''];
        if(previous===lines.join())return;
        previous=lines.join();
        draw((ctx,w,h)=>{
          const backlight=ctx.createLinearGradient(0,0,0,h);
          backlight.addColorStop(0,s?'#0f2da7':'#071936');
          backlight.addColorStop(.6,s?'#194ccf':'#12264a');
          backlight.addColorStop(1,s?'#103698':'#081d3c');
          ctx.fillStyle=backlight;ctx.fillRect(0,0,w,h);
          for(let row=0;row<2;row++)for(let col=0;col<16;col++){
            const x=9+39*col,y=18+row*97;
            ctx.fillStyle='#07132c33';ctx.fillRect(x,y,36,87);
            ctx.font='bold 61px monospace';ctx.fillStyle='#ecffff';
            ctx.fillText(lines[row][col]||' ',x,y+64,36);
          }
        });
      };
    }else if(id==='ultrasonic'){
      for(const x of [-2.02,2.02]){
        disc(part,x,.53,0,1.45,.32,dark);
        disc(part,x,1.64,0,1.42,2.15,silver);
        rim(part,x,2.73,0,1.29,.14,silver);
        disc(part,x,2.74,0,1.17,.08,black);
        decal(part,x,2.805,0,2.31,2.31,(ctx,w,h)=>{
          ctx.beginPath();ctx.arc(w/2,h/2,126,0,Math.PI*2);ctx.clip();
          const cone=ctx.createRadialGradient(128,132,10,128,128,124);
          for(const [k,c] of [[0,'#15202c'],[.53,x<0?'#b6c7d7':'#455365'],[.83,'#45566e'],[1,'#101113']])cone.addColorStop(k,c);
          ctx.fillStyle=cone;ctx.fillRect(0,0,w,h);ctx.translate(128,128);ctx.rotate(.16);
          ctx.fillStyle='#10141de8';
          for(let i=-168;i<=168;i+=12){ctx.fillRect(i,-176,3,352);ctx.fillRect(-176,i,352,3)}
        },256,256);
      }
      slab(part,0,.54,-1.64,1.76,.36,.62,.29,silver);
      label(part,'HC-SR04',0,.375,-.9,1.68,.42);
      for(let i=-1;i<=1;i++)smd(part,0,i*.43+.1);
      for(let i=-1.5;i<2;i++)disc(part,i*.57,.416,1.89,.16,.13,silver);
    }else if(id==='dht'){
      slab(part,0,.991,0,3.32,1.29,3.42,.156,'#119fd8');
      for(const side of [-1,1])for(let i=-3;i<=3;i++)
        box(part,i*.375,1.05,side*1.716,.166,.69,.027,'#087bae');
      slab(part,0,1.65,0,2.93,.06,3.02,.105,'#086594',[],.014);
      for(let i=-2;i<=2;i++)box(part,i*.5,1.73,0,.138,.135,3.07,'#27b6ee');
      for(let i=-2;i<=2;i++)box(part,0,1.728,i*.52,3.04,.13,.148,'#27b6ee');
      for(let i=-1;i<=1;i++)box(part,-1.86,.65,i*.88,.41,.23,.15,silver);
    }else if(id==='relay'){
      slab(part,0,1.69,-.62,3.71,2.66,2.79,.11,'#116dbe');
      label(part,'SRD-05VDC',0,3.04,-1.17,3.03,.5);
      label(part,'RELAY',0,3.04,-.39,2.26,.54);
      for(let i=-1;i<=1;i++){
        const x=i*1.12;
        box(part,x,1.14,1.61,1.09,1.58,1.38,'#158974');
        disc(part,x,1.94,1.61,.424,.04,dark);
        screw(part,x,1.95,1.61,.36);
        box(part,x,1.03,2.31,.73,.68,.043,black);
        box(part,x,1.02,2.34,.55,.39,.028,'#947646');
        box(part,x,1.06,2.36,.43,.19,.022,'#303236');
      }
      const dot=lamp(-2.04,-1.53,'#df3920');
      record.sync=s=>dot.material.emissive.set(s?.active?'#fc5c13':'#000');
    }else if(id==='photoresistor'){
      for(const x of [-.6,.6])disc(part,x,.84,0,.081,.99,silver);
      cap(1.29,.35,'#9c5e36',1.46);cap(1.21,.08,'#efb47c',1.66);
      for(let i=-2;i<=2;i++){
        box(part,0,1.713,i*.37,1.68,.04,.093,'#793c2a');
        if(i!==2)box(part,i%2?-.8:.8,1.713,i*.37+.18,.09,.04,.41,'#793c2a');
      }
    }else if(id==='soil'){
      slab(group,-1.61,.24,0,2.35,.22,3.42,.16,'#173a67');
      smd(group,-1.75,.71);smd(group,-1.75,-.71);
      label(group,'SOIL',-1.58,.37,0,1.23,.47);
      for(const z of [-.88,.88]){
        slab(group,1.71,.24,z,4.72,.19,1.03,.42,'#15345e');
        slab(group,1.76,.347,z,4.49,.047,.84,.37,silver,[],.01);
        for(let i=0;i<11;i++)box(group,i*.35,.377,z,.06,.024,.64,'#7e92a3');
      }
    }else if(id==='water_temp'){
      harness([-.35,.45,0],['#1e2225','#cf2923','#ecb51c']);
      disc(group,-.2,.5,0,.47,1.57,black).rotation.z=Math.PI/2;
      disc(group,2.16,.5,0,.499,3.52,silver).rotation.z=Math.PI/2;
      for(const x of [.54,.67,3.76])disc(group,x,.5,0,.504,.045,'#929fa7').rotation.z=Math.PI/2;
      mesh(group,new T.SphereGeometry(.49,20,12),paint(silver),3.9,.5,0);
      for(let i=0;i<4;i++)disc(group,-.74+i*.25,.5,0,.5,.102,'#34373c').rotation.z=Math.PI/2;
    }
    batch(part);
    batch(group);
    return record;
  }
  const tip=element('bench-tip'),hover=element('bench-target'),chosen=element('bench-target chosen');
  tip.hidden=hover.hidden=chosen.hidden=true;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const guide=document.createElementNS(svg.namespaceURI,'line');
  guide.setAttribute('stroke-width','3');guide.setAttribute('stroke-dasharray','7 4');
  svg.append(guide);host.append(canvas,svg);
  // Project the lesson from the same 3D pins used for hit testing.
  const demo=document.createElementNS(svg.namespaceURI,'g');
  demo.setAttribute('class','wire-demo');
  demo.setAttribute('aria-hidden','true');
  svg.prepend(demo);
  function marker(tag,attrs){
    const el=document.createElementNS(svg.namespaceURI,tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    demo.append(el);
    return el;
  }
  const rail=marker('path',{fill:'none',stroke:'#fff','stroke-width':6});
  const track=marker('path',{fill:'none',stroke:'#145ca5','stroke-width':2,'stroke-dasharray':'5 5'});
  const trail=marker('path',{fill:'none',stroke:'#0086ec','stroke-width':4,pathLength:100,'stroke-dasharray':'100 100'});
  const ends=['#0764c1','#008066'].map(stroke=>marker('circle',{r:10,fill:'#ffffff44',stroke,'stroke-width':3}));
  const head=marker('path',{fill:'none',stroke:'#ffb518','stroke-width':10,'stroke-linecap':'round',pathLength:100,'stroke-dasharray':'0 200'});
  let motion=[];
  function drawLesson(){
    const step=props?.step;
    const start=step && pins.get(step.mod.instanceId+':'+step.pin);
    const end=step && pins.get(step.target);
    demo.style.display=start && end ? '' : 'none';
    if(!start || !end)return;
    const a=world(start),b=world(end);
    const lift=V(0,clamp(a.distanceTo(b)*.4,3,8),0);
    const curve=new T.CubicBezierCurve3(a,a.clone().add(lift),b.clone().add(lift),b);
    const path=curve.getPoints(36).map((v,i)=>{
      const p=project(v);
      return (i?'L':'M')+p.x+' '+p.y;
    }).join(' ');
    for(const el of [rail,track,trail,head])el.setAttribute('d',path);
    [start,end].forEach((pin,i)=>{
      ends[i].setAttribute('cx',pin.point.x);
      ends[i].setAttribute('cy',pin.point.y);
    });
  }
  // Let the two plug bodies follow the projected path, without inserting practice wires.
  const plugs = new T.Group();
  scene.add(plugs);
  const plugA=new T.Group(), plugB=new T.Group();
  plugs.add(plugA,plugB);
  for (const group of [plugA,plugB]) {
    connector(group,V(0,0,0),paint('#168be3'));
    group.children.forEach(m=>m.castShadow=false);
  }
  const sampleWire=mesh(plugs,new T.BufferGeometry(),paint('#168be3'),0,0,0);
  sampleWire.castShadow=false;
  plugs.visible=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0, lastTime=0;
  function showPlugs(t){
    const {step}=props;
    const a=world(pins.get(step.mod.instanceId+':'+step.pin));
    const b=world(pins.get(step.target));
    const f=clamp((t-.18)/.56,0,1);
    plugA.position.set(a.x,3*(1-clamp(t/.18,0,1)),a.z);
    plugB.position.copy(a).lerp(b,f);
    plugB.position.y=3*(1-clamp((t-.74)/.16,0,1))+Math.sin(f*Math.PI)*1.6;
    plugs.visible=true;
    plugB.visible=t>.18;
    sampleWire.visible=plugB.visible;
    if(sampleWire.visible){
      const start=plugA.position.clone().add(V(0,2.91,0));
      const end=plugB.position.clone().add(V(0,2.91,0));
      const rise=V(0,clamp(start.distanceTo(end)*.32,1.4,6),0);
      const curve=new T.CubicBezierCurve3(start,start.clone().add(rise),end.clone().add(rise),end);
      sampleWire.geometry.dispose();
      sampleWire.geometry=new T.TubeGeometry(curve,24,.113,7,false);
    }
  }
  function animateLesson(now) {
    if(dead || !props.step || props.paused || !motion.length)return;
    const t=Math.min(1,(motion[0].currentTime||0)/3200);
    if(t>=1){
      plugs.visible=false;
      if(props.watching)props.advance();
      else {
        trail.style.visibility=head.style.visibility='hidden';
        render();
      }
      return;
    }
    if(now-lastTime>40 && !reduced.matches){
      lastTime=now;
      showPlugs(t);
      render();
    }
    frame=requestAnimationFrame(animateLesson);
  }
  function replay(){
    cancelAnimationFrame(frame);
    for(const animation of motion)animation.cancel();
    motion=[];
    plugs.visible=false;
    trail.style.visibility=head.style.visibility='visible';
    hideTip();
    if(!props.step){demo.style.display='none';fit(true);return}
    if(props.focusOn)framePair(props.step.mod.instanceId,props.step.pin,props.step.target);
    else render();
    const step=props.step;
    sampleWire.material=paint(step.mod.pins.find(p=>p.id===step.pin).color);
    for(const plug of [plugA,plugB])plug.children[3].material=sampleWire.material;
    if(props.paused)return;
    const timing={duration:3200,fill:'forwards'};
    const offsets=[0,.18,.74,1];
    motion=[trail.animate({strokeDashoffset:[100,100,0,0],offset:offsets},timing),
      head.animate({strokeDashoffset:[0,0,-100,-100],offset:offsets},timing)];
    frame=requestAnimationFrame(animateLesson);
  }
  const ray=new T.Raycaster(), focus=V(0,0,0), planeY=new T.Plane(V(0,1,0),0);
  let width=0,height=0,scale=1,yaw=-.20,tilt=.53,zoom=1,props,drag,dead=false;
  const touches=new Map();
  let pinch;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function project(v) {
    const ndc=v.clone().project(camera);
    return {x:(ndc.x+1)*width/2,y:(1-ndc.y)*height/2};
  }
  function cast(p) {
    ray.setFromCamera({x:p.x*2/width-1,y:1-p.y*2/height},camera);
    return ray.ray.intersectPlane(planeY,new T.Vector3());
  }
  const world=pin=>pin.local.clone().add(pin.parent.position);
  function release(group,all=false){
    group.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry && ![boxGeo,discGeo,plane].includes(o.geometry))o.geometry.dispose();
      if(o.material && (all||!shared.has(o.material))){
        o.material.map?.dispose();o.material.dispose();
      }
    });
    group.clear();
  }

  function connector(parent,p,jacket){
    box(parent,p.x,1.78,p.z,.62,1.85,.62,'#16191d');
    box(parent,p.x,2.45,p.z,.65,.28,.65,'#30343a');
    box(parent,p.x,1.68,p.z+.316,.28,.35,.033,'#a5a190');
    disc(parent,p.x,2.77,p.z,.174,.39,jacket);
  }
  // Detached groups are visual only. The actual circuit is disconnected immediately.
  const lifting=new Map();
  function liftCable(id){
    const group=cables.children.find(g=>g.name===id);
    if(!group || reduced.matches)return;
    scene.add(group);
    group.traverse(m=>m.castShadow=false);
    const start=performance.now();
    function lift(now){
      if(dead)return;
      const t=clamp((now-start)/430,0,1);
      group.position.y=t*3.5;
      if(t<1) lifting.set(group,requestAnimationFrame(lift));
      else {scene.remove(group);release(group);lifting.delete(group)}
      render();
    }
    lifting.set(group,requestAnimationFrame(lift));
  }
  function route(){
    renderer.shadowMap.needsUpdate=true;
    release(cables);
    for(const c of props.connections){
      const m=pins.get(c.moduleId+':'+c.modulePin),end=pins.get(c.shieldPin);
      if(!m||!end)continue;
      const group=new T.Group();
      group.name=c.id;cables.add(group);
      const a=world(m),b=world(end);
      const jacket=paint(c.color);
      for(const p of [a,b]){
        connector(group,p,jacket);
        p.y=2.91;
      }
      const lane=props.modules.find(mod=>mod.instanceId===c.moduleId).pins.findIndex(pin=>pin.id===c.modulePin);
      const rise=clamp(a.distanceTo(b)*.18,1.9,6)+lane*.6;
      const bend=(lane-1)*.52;
      const curve=new T.CatmullRomCurve3([a,a.clone().add(V(0,.6,0)),
        a.clone().lerp(b,.24).add(V(0,rise*.66,bend)),
        a.clone().lerp(b,.69).add(V(0,rise*.78,bend)),
        b.clone().add(V(0,.62,0)),b]);
      const highlighted=props.trace===c.id;
      const wire=mesh(group,new T.TubeGeometry(curve,40,highlighted ? .155:.116,9,false),jacket,0,0,0);
      wire.userData.wire=c;
      const fade=props.trace ? !highlighted : !!props.step;
      if(fade || highlighted) for(const part of group.children){
        part.material=part.material.clone();
        if(fade){
          part.material.transparent=true;part.material.opacity=.25;
          part.material.depthWrite=false;part.castShadow=false;
        }else part.material.emissive.set('#0063a9');
      }
    }
  }
  function place(el,point) {
    el.style.left=point.x+'px';el.style.top=point.y+'px';
  }
  const same=(a,b)=>a&&b&&a.id===b.id&&a.moduleId==b.moduleId;
  function render(){
    if(!width||!height||dead)return;
    const radius=100;
    camera.position.copy(focus).add(V(Math.sin(yaw)*Math.sin(tilt),Math.cos(tilt),Math.cos(yaw)*Math.sin(tilt)).multiplyScalar(radius));
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    renderer.render(scene,camera);
    chosen.hidden=true;
    for(const pin of pins.values()){
      pin.point=project(world(pin));
      if(same(pin,props?.active)){chosen.hidden=false;place(chosen,pin.point)}
    }
    drawLesson();
    traceLabels();
    for(const {group,tag,mod} of modules.values()){
      const pos=project(group.position);
      const bottom=Math.max(...[-4,4].flatMap(x=>[-2.65,2.65].map(z=>project(group.position.clone().add(V(x,0,z))).y)));
      tag.hidden=scale<14||pos.x<0||pos.x>width||bottom>height-29;
      place(tag,{x:pos.x,y:bottom+1});
      tag.classList.toggle('selected',props.current?.instanceId===mod.instanceId);
    }
  }
  function fit(reset=false) {
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
    if(canvas.width!==Math.floor(width*renderer.getPixelRatio())||canvas.height!==Math.floor(height*renderer.getPixelRatio()))
      renderer.setSize(width,height,false);
    let x=9,z=12;
    for(const {group} of modules.values()){
      x=Math.max(x,Math.abs(group.position.x)+4.4);
      z=Math.max(z,Math.abs(group.position.z)+4.45);
    }
    if(reset){focus.set(0,0,0);zoom=1}
    const a=Math.abs(Math.cos(yaw)),b=Math.abs(Math.sin(yaw));
    scale=zoom*Math.min(width/(2*(x*a+z*b)+1.6),height/(2*(z*a+x*b)*Math.cos(tilt)+4));
    camera.right=width/(2*scale);camera.left=-camera.right;
    camera.top=height/(2*scale);camera.bottom=-camera.top;
    camera.updateProjectionMatrix();render();
  }
  // Frame both endpoints, including headroom for the moving plugs.
  function framePair(id,pin,target){
    const a=world(pins.get(id+':'+pin)),b=world(pins.get(target));
    zoom=1;
    yaw=-.13;
    tilt=.57;
    focus.copy(a).lerp(b,.5);
    focus.y=3;
    fit();
    const from=project(a),to=project(b);
    zoom=clamp(Math.min(width/(Math.abs(from.x-to.x)+scale*10),
      height/(Math.abs(from.y-to.y)+scale*11)),.6,6);
    fit();
  }
  const magnifier=element('pin-lens');
  const glass=document.createElement('canvas');
  glass.width=glass.height=220;
  magnifier.append(glass);
  magnifier.hidden=true;
  // Copy immediately after rendering, before WebGL discards the back buffer.
  function magnify(pin){
    magnifier.hidden=!props.lens || !pin;
    if(magnifier.hidden)return;
    const {x,y}=pin.point;
    const ctx=glass.getContext('2d');
    const px=renderer.getPixelRatio(),size=clamp(scale*3.7,34,65)*px;
    renderer.render(scene,camera);
    ctx.fillStyle='#f0f6fb';ctx.fillRect(0,0,220,220);
    ctx.drawImage(canvas,x*px-size/2,y*px-size/2,size,size,0,0,220,220);
    ctx.beginPath();ctx.arc(110,110,20,0,Math.PI*2);
    ctx.strokeStyle='#fff';ctx.lineWidth=9;ctx.stroke();
    ctx.strokeStyle='#006ae2';ctx.lineWidth=5;ctx.stroke();
    place(magnifier,{x:clamp(x>width/2?x-138:x+28,4,width-116),y:clamp(y-116,4,height-116)});
  }
  const markers=[element('wire-label'),element('wire-label')];
  function traceLabels(){
    const c=props.connections.find(w=>w.id===props.trace);
    for(const label of markers)label.hidden=!c;
    if(!c)return;
    const from=pins.get(c.moduleId+':'+c.modulePin),to=pins.get(c.shieldPin);
    [from,to].forEach((pin,i)=>{
      const label=markers[i],p=pin.point;
      label.textContent=pin.name;
      place(label,{x:clamp(p.x-label.offsetWidth/2,2,width-label.offsetWidth-2),
        y:clamp(i?p.y+14:p.y-43,2,height-30)});
    });
  }
  function adjust(action){
    hideTip();
    if(action==='detail'){
      const part=modules.get(props.current?.instanceId);
      yaw=-.29;tilt=.68;zoom=1;
      focus.copy(part?part.group.position:V(0,0,0));
      focus.y=part?1.45:.84;
      fit();
      const span=part?11:26;
      zoom=clamp(Math.min(width,height)/(span*scale),.5,9);
      fit();
      return;
    }
    if(action==='in'||action==='out')zoom=clamp(zoom*(action==='in'?1.28:1/1.28),.5,9);
    if(action==='top'){yaw=0;tilt=.0001}
    if(action==='iso'||action==='reset'){yaw=-.20;tilt=.53}
    fit(action==='reset');
  }
  function update(next){
    const prev=props;props=next;
    const layout=prev?.modules!==props.modules;
    if(layout){
      hideTip();
      for(const [id,item] of modules)if(!props.modules.includes(item.mod)){
        for(const p of item.mod.pins)pins.delete(id+':'+p.id);
        cancelAnimationFrame(item.animation);
        scene.remove(item.group);release(item.group);item.tag.remove();modules.delete(id);
      }
      for(const side of [-1,1]){
        const list=props.modules.filter(m=>(m.type==='input'||m.id==='lcd1602_i2c'?1:-1)===side);
        list.forEach((mod,i)=>{
          const {group}=modules.get(mod.instanceId)||makeModule(mod,side);
          const count=Math.min(3,list.length-Math.floor(i/3)*3);
          const [x,z]=props.positions[mod.instanceId]||[side*(15.3+Math.floor(i/3)*10.1),((i%3)-(count-1)/2)*7.9];
          group.position.set(x,0,z);
        });
      }
    }
    const tracking=prev?.trace!==props.trace;
    const newStep=prev?.step!==props.step;
    const needsRoute=layout || props.connections!==prev?.connections || tracking || newStep;
    if(prev?.trace && !layout && !props.watching && !props.connections.some(c=>c.id===prev.trace))liftCable(prev.trace);
    if(prev?.powered!==props.powered){
      powerLamp.material.emissiveIntensity=props.powered?2.4:0;
      powerLamp.material.color.set(props.powered?'#ff703a':'#722b1b');
    }
    if(needsRoute)route();
    let changed=prev?.powered!==props.powered || needsRoute || prev?.active!==props.active || prev?.current!==props.current;
    for(const [id,item] of modules){
      const s=props.simulate[id],v=props.interactions[id]??item.mod.sensor?.default;
      const key=JSON.stringify([s,v]);
      if(key!==item.last){
        item.sync?.(s,v);item.last=key;changed=true;
      }
    }
    if(!props.active&&!drag?.pin)guide.setAttribute('stroke','none');
    if(changed)renderer.shadowMap.needsUpdate=true;
    host.classList.toggle('still',props.paused);
    if(!props.lens)magnifier.hidden=true;
    if(layout)fit(true);else if(changed)render();
    if(newStep || prev?.round!==props.round || (prev?.focusOn!==props.focusOn && props.step))replay();
    else if(prev?.paused!==props.paused && props.step){
      cancelAnimationFrame(frame);
      if(!motion.length && !props.paused)replay();
      else {
        for(const anim of motion)props.paused?anim.pause():anim.play();
        if(!props.paused)frame=requestAnimationFrame(animateLesson);
      }
    }
    if(tracking && props.focusOn && (!newStep || props.trace)){
      const c=props.connections.find(w=>w.id===props.trace);
      if(c)framePair(c.moduleId,c.modulePin,c.shieldPin);
      else if(props.step)framePair(props.step.mod.instanceId,props.step.pin,props.step.target);
      else fit(true);
    }
  }
  function hit(p){
    const snap=drag?.pin || props.active;
    let closest=null,dist=snap?clamp(scale*.72,12,28):clamp(scale*.49,6,20);
    for(const pin of pins.values()){
      const d=Math.hypot(p.x-pin.point.x,p.y-pin.point.y);
      if(d<dist){closest=pin;dist=d}
    }
    if(closest)return {pin:closest};
    cast(p);
    const wire=ray.intersectObject(cables,true).find(hit=>hit.object.userData.wire);
    if(wire)return {wire:wire.object.userData.wire};
    for(const item of modules.values()){
      if(ray.intersectObject(item.group,true).length)return {item};
    }
    return {};
  }
  function hideTip(){magnifier.hidden=tip.hidden=hover.hidden=true;canvas.style.cursor='grab'}
  function showTip(p,target){
    const {pin,wire,item}=target;
    hover.hidden=!pin;
    magnify(pin);
    if(pin)place(hover,pin.point);
    const message=pin?.name || (wire?'追蹤 · '+wire.modulePin+' → '+wire.shieldPin:
      item?item.mod.name+' · 點選或拖曳移動':'');
    tip.hidden=!message;
    canvas.style.cursor=pin||wire?'pointer':item?'move':'grab';
    if(message){
      tip.textContent=message;
      const withLens=!magnifier.hidden;
      const y=withLens ? (p.y<height-58?p.y+18:p.y-46) : (p.y>50?p.y-45:p.y+19);
      const x=withLens ? p.x-tip.offsetWidth/2 : p.x+12;
      place(tip,{x:clamp(x,4,width-tip.offsetWidth-4),y});
    }
    const start=drag?.pin||props.active;
    const origin=start&&pins.get(start.moduleId?start.moduleId+':'+start.id:start.id);
    if(origin){
      guide.setAttribute('stroke',start.color);
      for(const axis of ['x','y']){
        guide.setAttribute(axis+'1',origin.point[axis]);
        guide.setAttribute(axis+'2',(pin?.point||p)[axis]);
      }
    }
  }
  const point=e=>{
    // A check result or the mobile pin picker may have resized the canvas this frame.
    if(width!==host.clientWidth||height!==host.clientHeight)fit();
    const rect=canvas.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  function distance(){
    const [a,b]=touches.values();
    return {d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  function finishPress(){
    if(drag?.press)props.interact(drag.item.mod.instanceId,false);
  }
  function down(e){
    if(e.button>2)return;
    canvas.setPointerCapture(e.pointerId);
    const p=point(e);
    touches.set(e.pointerId,p);
    if(touches.size>1){
      finishPress();drag=null;pinch=distance();hideTip();guide.setAttribute('stroke','none');return;
    }
    const target=e.button||e.shiftKey||props.watching?{pan:true}:hit(p);
    drag={...target,p,last:p,origin:cast(p)};
    if(target.item){
      const {mod,group}=target.item;
      props.select(mod.instanceId);
      drag.start=group.position.clone();
      if(props.powered && mod.validate(props.connections.filter(c=>c.moduleId===mod.instanceId)).success &&
          (mod.id.startsWith('btn_')||mod.id==='buzzer')){
        drag.press=true;props.interact(mod.instanceId,true);
      }
    }
    showTip(p,target);
  }
  function pan(a,b){focus.add(cast(a).sub(cast(b)));render()}
  function move(e){
    const p=point(e);
    if(touches.has(e.pointerId))touches.set(e.pointerId,p);
    if(touches.size>=2){
      const next=distance();
      pan(pinch,next);zoom=clamp(zoom*next.d/pinch.d,.5,9);pinch=next;fit();return;
    }
    if(!drag){showTip(p,hit(p));return}
    if(Math.hypot(p.x-drag.p.x,p.y-drag.p.y)>4)drag.moved=true;
    if(!drag.moved)return;
    hideTip();
    if(drag.pin)showTip(p,hit(p));
    else if(drag.item){
      const v=cast(p).sub(drag.origin).add(drag.start);
      const overlaps=[...modules.values()].some(({group})=>group!==drag.item.group &&
        Math.abs(group.position.x-v.x)<9.4 && Math.abs(group.position.z-v.z)<5.6);
      if(!overlaps&&(Math.abs(v.x)>13.6||Math.abs(v.z)>14.9)){
        drag.item.group.position.set(v.x,0,v.z);
        route();render();
      }
    }else if(drag.pan)pan(drag.last,p);
    else {
      yaw-=(p.x-drag.last.x)*.009;
      tilt=clamp(tilt-(p.y-drag.last.y)*.007,.0001,1.27);
      render();
    }
    drag.last=p;
  }
  function clickPin(pin){
    if(pin.moduleId)props.select(pin.moduleId);
    props.pinClick(pin.moduleId?'module':'shield',pin.id,pin.color,pin.moduleId);
  }
  function up(e){
    touches.delete(e.pointerId);
    if(!drag)return;
    finishPress();hideTip();guide.setAttribute('stroke','none');
    const p=point(e);
    if(drag.item && drag.moved){
      const {x,z}=drag.item.group.position;
      props.move(drag.item.mod.instanceId,x,z);
    }else if(e.type==='pointerup'){
      if(drag.pin && drag.moved){
        const dest=hit(p).pin;
        if(dest && !!dest.moduleId!==!!drag.pin.moduleId){
          const mod=dest.moduleId?dest:drag.pin;
          props.select(mod.moduleId);
          props.connect(mod,dest.moduleId?drag.pin:dest);
        }
      }else if(!drag.moved){
        if(drag.pin)clickPin(drag.pin);
        else if(drag.wire)props.track(drag.wire);
        else if(drag.item?.mod.id==='ws2812'){
          const m=drag.item.mod;
          if(props.simulate[m.instanceId])props.interact(m.instanceId,true,'ws2812_trigger');
        }else if(!drag.item)props.cancel();
      }
    }
    drag=null;
  }
  function wheel(e){
    e.preventDefault();hideTip();
    const p=point(e),before=cast(p);
    zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.5,9);
    fit();focus.add(before.sub(cast(p)));render();
  }
  function keyboard(e){
    if(e.key==='Escape')props.cancel();
    else if(e.key==='+'||e.key==='=')adjust('in');
    else if(e.key==='-')adjust('out');
    else if(e.key.startsWith('Arrow')){
      e.preventDefault();
      yaw+=e.key==='ArrowRight' ? .15 : e.key==='ArrowLeft' ? -.15 : 0;
      tilt=clamp(tilt+(e.key==='ArrowUp' ? -.1 : e.key==='ArrowDown' ? .1 : 0),.0001,1.27);
      render();
    }
  }
  const listeners={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,
    lostpointercapture:e=>{if(touches.has(e.pointerId))up(e)},
    pointerleave:()=>{hideTip();guide.setAttribute('stroke','none')},
    wheel,keydown:keyboard,contextmenu:e=>e.preventDefault(),webglcontextlost:onFailure};
  for(const [name,fn] of Object.entries(listeners))canvas.addEventListener(name,fn,{passive:false});
  const resize=new ResizeObserver(()=>fit());
  resize.observe(host);
  // Render the same live meshes with a separate camera, leaving the student's view intact.
  function capture(){
    renderer.render(scene,camera);
    return canvas;
  }
  function portrait(id){
    const subject=modules.get(id)?.group||board;
    const hidden=scene.children.filter(o=>o!==subject && o.visible && !o.isLight && o!==floor);
    const lens=camera.clone();
    const span=subject===board?26:12;
    const unit=span/Math.min(width,height);
    lens.left=-width*unit/2;lens.right=-lens.left;lens.top=height*unit/2;lens.bottom=-lens.top;
    lens.updateProjectionMatrix();
    const target=subject.position.clone().add(V(0,1.2,0));
    lens.position.copy(target).add(V(-13,84,46));lens.lookAt(target);
    try{
      hidden.forEach(o=>o.visible=false);
      renderer.shadowMap.needsUpdate=true;renderer.render(scene,lens);
      const pic=document.createElement('canvas');
      const size=Math.min(canvas.width,canvas.height);
      pic.width=pic.height=Math.min(size,850);
      pic.getContext('2d').drawImage(canvas,(canvas.width-size)/2,(canvas.height-size)/2,size,size,0,0,pic.width,pic.height);
      return pic.toDataURL();
    }finally{
      hidden.forEach(o=>o.visible=true);
      renderer.shadowMap.needsUpdate=true;render();
    }
  }
  return {update,camera:adjust,replay,capture,portrait,dispose(){
    for(const anim of motion)anim.cancel();
    cancelAnimationFrame(frame);
    for(const handle of lifting.values())cancelAnimationFrame(handle);
    lifting.clear();
    dead=true;resize.disconnect();
    for(const [name,fn] of Object.entries(listeners))canvas.removeEventListener(name,fn);
    release(scene,true);
    for(const geo of [boxGeo,discGeo,plane])geo.dispose();
    for(const mat of materials.values())mat.dispose();
    environment.dispose();light.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();
    canvas.remove();
  }};
};
