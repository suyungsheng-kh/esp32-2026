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
  const light = new T.DirectionalLight(0xfff9ea,2.15);
  light.position.set(-15,28,12);
  scene.add(light,new T.HemisphereLight(0xf4faff,0x9cb4ce,1.95));
  const grid = new T.GridHelper(180,180,0xaac0d1,0xaac0d1);
  grid.material.transparent = true;
  grid.material.opacity = .28;
  grid.position.y = -.03;
  scene.add(grid);
  const V = (x,y,z)=>new T.Vector3(x,y,z);
  const dark='#182535', silver='#beccd5', gold='#f0b74a', white='#f1f7ff', black='#111924';
  const boxGeo = new T.BoxGeometry(), discGeo = new T.CylinderGeometry(1,1,1,32);
  const plane = new T.PlaneGeometry(), materials = new Map();
  const shared=new Set();
  function paint(color) {
    if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({
      color,roughness:color===silver ? .36 : .64,metalness:[silver,gold].includes(color) ? .35 : .06
    }));
    shared.add(materials.get(color));
    return materials.get(color);
  }
  function mesh(parent,geo,mat,x,y,z,w=1,h=1,d=1) {
    const m = new T.Mesh(geo,typeof mat==='string'?paint(mat):mat);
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
  function pcb(parent,w,d,color) {
    decal(parent,.16,.01,.25,w*1.28,d*1.32,(ctx,a,b)=>{
      ctx.shadowColor='#0b213f66';ctx.shadowBlur=13;ctx.fillStyle='#33557766';
      ctx.fillRect(.11*a,.13*b,.78*a,.74*b);
    },256,256);
    box(parent,0,.22,0,w,.26,d,color);
    for(const x of [-1,1]) for(const z of [-1,1]){
      disc(parent,x*(w/2-.38),.37,z*(d/2-.38),.19,.04,gold);
      disc(parent,x*(w/2-.38),.4,z*(d/2-.38),.115,.04,black);
    }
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
      parent.add(group);
    }
  }
  const board = new T.Group(), cables = new T.Group();
  scene.add(board,cables);
  const pins=new Map(), modules=new Map();
  function post(parent,x,z,id,color,mod=null,disabled=false) {
    const key=mod?mod.instanceId+':'+id:id;
    box(parent,x,.57,z,.75,.44,.75,disabled?'#354352':color);
    if(disabled) {box(parent,x,.8,z,.28,.03,.28,dark);return}
    box(parent,x,1,z,.225,.55,.225,gold);
    box(parent,x,1.28,z,.19,.035,.19,'#fff4b6');
    pins.set(key,{key,id,color,parent,local:V(x,1.28,z),moduleId:mod?.instanceId,
      name:mod?mod.name+' · '+id:id.replace('I2C_1_','I²C · ').replace('_',' · ')});
  }
  pcb(board,15.6,21.2,'#153446');
  for (const side of [-1,1]) for(let i=0;i<13;i++){
    const z=i*1.02-7.62;
    box(board,side*3.06,.359,z,1.07,.014,.056,'#2f6070');
    disc(board,side*3.05,.365,z,.089,.019,'#739296');
  }
  label(board,'ESP32  /  SENSOR SHIELD',0,.37,-9.83,9,.68,'#ffcf61');
  const pinColors={G:'#283240',V:'#db3944',S:'#087dc4'};
  for (const [rows,side] of [[left,-1],[right,1]]) {
    for(const [col,letter] of ['G','V','S'].entries()){
      label(board,letter,side*(3.65+col*1.04),.38,-8.78,.86,.78);
    }
    rows.forEach((p,i)=>{
      const z=i*1.02-7.62;
      label(board,p.label,6.87*side,.38,z,1.32,.75,p.disabled?'#859ba8':white);
      for(const [col,letter] of ['G','V','S'].entries()){
        if(letter!=='S' && p.type!=='io')continue;
        post(board,side*(3.65+col*1.04),z,p.id+'_'+letter,p.color||pinColors[letter],null,p.disabled);
      }
    });
  }
  label(board,'I2C',4.92,.38,6.03,2.2,.67,'#ffce68');
  ['22','21','V','G'].forEach((p,i)=>{
    const x=3.44+i*1.04;
    post(board,x,7.35,'I2C_1_'+p,pinColors[p]||pinColors.S);
    label(board,p,x,.38,8.5,.99,.65);
  });
  // Daughterboard, radio can, antenna traces, boot switches and USB connector.
  box(board,0,.7,0,5.35,.64,17.5,black);
  box(board,0,1.06,0,5.56,.21,17.5,'#24323c');
  for(const side of [-1,1])for(let i=0;i<15;i++){
    disc(board,side*2.51,1.19,i*1.05-7.47,.19,.08,gold);
    box(board,side*2.51,1.26,i*1.05-7.47,.18,.15,.18,silver);
  }
  box(board,0,1.23,-5.08,4.28,.14,7.68,'#133935');
  for(let i=0;i<7;i++){
    box(board,-1.8+i*.58,1.32,-7.86,.1,.05,1.16,gold);
    if(i<6)box(board,-1.51+i*.58,1.32,-7.86+(i%2?-.56:.56),.61,.05,.1,gold);
  }
  box(board,0,1.55,-4,4.15,.55,5.32,silver);
  label(board,'ESP32',0,1.84,-4.6,3.33,1.05,'#435164');
  label(board,'WROOM-32',0,1.84,-3.7,3.45,.61,'#445365');
  label(board,'Wi-Fi  +  BT',0,1.84,-2.35,3.24,.43,'#445365');
  for(let i=0;i<6;i++)for(const side of [-1,1]){
    box(board,side*1.13,1.24,1.27+i*.36,.62,.15,.17,silver);
    box(board,side*1.13,1.33,1.27+i*.36,.3,.08,.18,black);
  }
  box(board,0,1.37,2.16,1.66,.33,2.14,black);
  label(board,'USB',0,1.55,2.16,1.27,.51);
  for(const side of [-1,1]){
    box(board,side*1.69,1.32,6.37,.94,.32,1.12,silver);
    disc(board,side*1.69,1.63,6.37,.33,.36,black);
    label(board,side<0?'EN':'BOOT',side*1.69,1.18,5.28,1.23,.5);
  }
  box(board,0,1.55,7.89,1.98,.8,2.21,silver);
  box(board,0,1.55,9.01,1.62,.45,.04,black);
  box(board,0,1.55,9.04,1.38,.08,.04,silver);
  for(let i=0;i<3;i++)box(board,-4.75,.66,8.54+i*.3,2.55,.55,.22,black);
  disc(board,-6.55,.63,8.87,.34,.54,silver);
  disc(board,-6.55,.92,8.87,.27,.06,dark);
  label(board,'GND   VCC   SIG',0,.38,9.77,5.8,.54);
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
    pcb(group,8,5.22,side>0?'#086c64':'#15529a');
    tag.textContent=mod.name;
    mod.pins.forEach((p,i)=>{
      const z=(i-(mod.pins.length-1)/2)*1.1;
      post(group,-3.25*side,z,p.id,p.color,mod);
      label(group,p.id,-2.1*side,.38,z,1.26,.57);
    });
    const part=new T.Group();
    group.add(part);part.position.x=side*.97;
    const block=(w,h,d,c,y=.35+h/2)=>box(part,0,y,0,w,h,d,c);
    const cap=(r,h,c,y=.35+h/2)=>disc(part,0,y,0,r,h,c);
    const lamp=(x,z,c)=>disc(part,x,.54,z,.22,.29,new T.MeshStandardMaterial({color:c}));
    if(id.startsWith('led_')){
      cap(1.19,.32,dark);
      const mat=new T.MeshStandardMaterial({color:ink,roughness:.25});
      cap(.94,1.3,mat,1.27);
      mesh(part,new T.SphereGeometry(.94,24,14),mat,0,1.88,0);
      for(let i=-1;i<=1;i++)box(part,i*.46,.48,1.69,.31,.23,.54,i?'#c3a77a':silver);
      record.sync=s=>{
        mat.color.set(s?.active?s.color||ink:ink);
        mat.emissive.copy(mat.color);
        mat.emissiveIntensity=s?.active?(s.opacity??1)*1.2:0;
      };
    }else if(id.startsWith('btn_')){
      block(3.25,.52,3.25,silver);
      for(let i of [-1,1])for(let j of [-1,1])disc(part,i*1.28,.91,j*1.28,.18,.13,dark);
      cap(1.34,.42,black,1);
      const key=cap(1.07,.98,ink,1.59);
      record.sync=(_,v)=>key.position.y=v?1.19:1.59;
    }else if(id==='buzzer'){
      cap(1.63,1.84,black);cap(1.43,.12,'#29333b',2.2);cap(.39,.14,'#03060a',2.22);
      label(part,'+',.85,2.28,0,.62,.63);
      const dot=lamp(-1.63,-1.63,'#dc4134');
      record.sync=s=>dot.material.emissive.set(s?.active?'#ff5716':'#000');
    }else if(id==='ws2812'){
      const ring=new T.Group();part.add(ring);
      mesh(ring,new T.TorusGeometry(1.57,.47,10,40),paint(dark),0,.79,0).rotation.x=Math.PI/2;
      const pixels=Array.from({length:12},(_,i)=>{
        const a=i*Math.PI/6;
        return box(ring,1.57*Math.cos(a),1.18,1.57*Math.sin(a),.57,.26,.57,
          new T.MeshStandardMaterial({color:new T.Color().setHSL(i/12,.89,.63)}));
      });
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
    }else if(id==='servo'||id==='potentiometer'){
      const motor=id==='servo';
      block(3.16,1.35,3.27,'#137cd5');cap(1.19,.43,silver,1.85);
      cap(motor ? .48:1.06,.51,motor?white:black,2.26);
      const axis=new T.Group();part.add(axis);
      box(axis,0,2.59,motor?-.76:-.64,motor ? .53:.18,.2,motor?2.7:.78,white);
      if(motor)for(let i=0;i<3;i++)disc(axis,0,2.705,-1-i*.4,.1,.04,dark);
      record.sync=(s,v)=>axis.rotation.y=-(motor?s?.angle||0:v*270/4095-135)*Math.PI/180;
    }else if(id==='lcd1602_i2c'){
      block(5.04,.48,3.24,black);
      const draw=decal(part,0,.61+.24,0,4.7,2.75,()=>{},512,230);
      let previous;
      record.sync=s=>{
        const lines=s?[s.line1,s.line2]:['NO POWER',''];
        if(previous===lines.join())return;
        previous=lines.join();
        draw((ctx,w,h)=>{
          ctx.fillStyle=s?'#abe676':'#72886e';ctx.fillRect(0,0,w,h);
          ctx.fillStyle='#173916';ctx.font='bold 50px monospace';
          lines.forEach((txt,i)=>ctx.fillText(txt,13,87+88*i,w-26));
        });
      };
    }else if(id==='ultrasonic'){
      for(const x of [-1.16,1.16]){
        disc(part,x,1.33,0,1.05,1.96,silver);
        disc(part,x,2.33,0,.86,.07,dark);
        for(let i=-3;i<=3;i++)box(part,x+i*.21,2.38,0,.04,.03,Math.sqrt(.64-i*i*.044)*2,'#718692');
      }
    }else if(id==='dht'){
      block(3.14,1.27,3.63,'#3baee8');
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
        box(part,i*.52,1.63,j*.61,.3,.05,.47,'#135d87');
    }else if(id==='relay'){
      block(3.75,1.79,2.86,'#1489d0');
      label(part,'RELAY',0,2.16,0,2.9,.86);
      for(let i=-1;i<=1;i++){
        box(part,i,1,1.86,.96,1.21,.82,'#299368');
        disc(part,i,1.65,1.86,.27,.11,silver);
        box(part,i,1.72,1.86,.43,.04,.07,dark);
      }
      const dot=lamp(0,-1.91,'#df3920');
      record.sync=s=>dot.material.emissive.set(s?.active?'#fc5c13':'#000');
    }else if(id==='photoresistor'){
      cap(1.6,.75,'#9c5e36');cap(1.47,.08,'#efb47c',1.14);
      for(let i=-2;i<=2;i++){
        box(part,0,1.19,i*.43,2.01,.04,.12,'#793c2a');
        if(i!==2)box(part,i%2?-.96:.96,1.19,i*.43+.22,.12,.04,.48,'#793c2a');
      }
    }else if(id==='soil'){
      for(const z of [-.76,.76]){
        box(part,.26,.56,z,4.12,.28,.86,silver);
        box(part,.2,.72,z,3.3,.08,.4,'#174638');
      }
      box(part,-1.68,.88,0,.8,.7,2.79,black);
    }else if(id==='water_temp'){
      cap(.51,3.46,silver,1.23).rotation.z=Math.PI/2;
      disc(part,-1.68,1.23,0,.53,1,black).rotation.z=Math.PI/2;
      label(part,'TEMP',0,.38,1.53,2,.68);
    }
    batch(group);
    return record;
  }
  const tip=element('bench-tip'),hover=element('bench-target'),chosen=element('bench-target chosen');
  tip.hidden=hover.hidden=chosen.hidden=true;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const guide=document.createElementNS(svg.namespaceURI,'line');
  guide.setAttribute('stroke-width','3');guide.setAttribute('stroke-dasharray','7 4');
  svg.append(guide);host.append(canvas,svg);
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

  function route(){
    release(cables);
    for(const c of props.connections){
      const m=pins.get(c.moduleId+':'+c.modulePin),end=pins.get(c.shieldPin);
      if(!m||!end)continue;
      const a=world(m),b=world(end);
      const jacket=paint(c.color);
      for(const p of [a,b]){
        box(cables,p.x,1.56,p.z,.56,1.46,.56,black);
        box(cables,p.x,2.27,p.z,.49,.26,.49,jacket);
        p.y=2.37;
      }
      const lane=props.modules.find(mod=>mod.instanceId===c.moduleId).pins.findIndex(pin=>pin.id===c.modulePin);
      const rise=clamp(a.distanceTo(b)*.18,1.9,6)+lane*.6;
      const curve=new T.CubicBezierCurve3(a,a.clone().add(V(0,rise,0)),b.clone().add(V(0,rise,0)),b);
      const wire=mesh(cables,new T.TubeGeometry(curve,40,.116,9,false),jacket,0,0,0);
      wire.userData.wire=c;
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
    for(const {group,tag,mod} of modules.values()){
      const pos=project(group.position);
      const bottom=Math.max(...[-4,4].flatMap(x=>[-2.65,2.65].map(z=>project(group.position.clone().add(V(x,0,z))).y)));
      tag.hidden=scale<10||pos.x<0||pos.x>width;
      place(tag,{x:pos.x,y:bottom+1});
      tag.classList.toggle('selected',props.current?.instanceId===mod.instanceId);
    }
  }
  function fit(reset=false) {
    width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);
    if(canvas.width!==Math.floor(width*renderer.getPixelRatio())||canvas.height!==Math.floor(height*renderer.getPixelRatio()))
      renderer.setSize(width,height,false);
    let x=8,z=10.8;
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
  function adjust(action){
    hideTip();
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
          const [x,z]=props.positions[mod.instanceId]||[side*(14+Math.floor(i/3)*9.6),((i%3)-(count-1)/2)*7.9];
          group.position.set(x,0,z);
        });
      }
    }
    if(layout||props.connections!==prev?.connections)route();
    let changed=layout||prev?.active!==props.active||prev?.current!==props.current||prev?.connections!==props.connections;
    for(const [id,item] of modules){
      const s=props.simulate[id],v=props.interactions[id]??item.mod.sensor?.default;
      const key=JSON.stringify([s,v]);
      if(key!==item.last){
        item.sync?.(s,v);item.last=key;changed=true;
      }
    }
    if(!props.active&&!drag?.pin)guide.setAttribute('stroke','none');
    if(layout)fit(true);else if(changed)render();
  }
  function hit(p){
    let closest=null,dist=clamp(scale*.49,6,20);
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
  function hideTip(){tip.hidden=hover.hidden=true;canvas.style.cursor='grab'}
  function showTip(p,target){
    const {pin,wire,item}=target;
    hover.hidden=!pin;
    if(pin)place(hover,pin.point);
    const message=pin?.name || (wire?'拆線 · '+wire.modulePin+' → '+wire.shieldPin:
      item?item.mod.name+' · 點選或拖曳移動':'');
    tip.hidden=!message;
    canvas.style.cursor=pin||wire?'pointer':item?'move':'grab';
    if(message){
      tip.textContent=message;
      place(tip,{x:clamp(p.x+12,4,width-tip.offsetWidth-4),y:p.y>50?p.y-45:p.y+19});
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
    const target=e.button||e.shiftKey?{pan:true}:hit(p);
    drag={...target,p,last:p,origin:cast(p)};
    if(target.item){
      const {mod,group}=target.item;
      props.select(mod.instanceId);
      drag.start=group.position.clone();
      if(mod.validate(props.connections.filter(c=>c.moduleId===mod.instanceId)).success &&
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
        Math.abs(group.position.x-v.x)<8.15 && Math.abs(group.position.z-v.z)<5.4);
      if(!overlaps&&(Math.abs(v.x)>12.1||Math.abs(v.z)>13.6)){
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
        else if(drag.wire)props.removeWire(drag.wire.id);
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
  return {update,camera:adjust,dispose(){
    dead=true;resize.disconnect();
    for(const [name,fn] of Object.entries(listeners))canvas.removeEventListener(name,fn);
    release(scene,true);
    for(const geo of [boxGeo,discGeo,plane])geo.dispose();
    for(const mat of materials.values())mat.dispose();
    renderer.dispose();renderer.forceContextLoss();
    canvas.remove();
  }};
};
