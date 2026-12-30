// Browser-only lab tools. No account, server, or grading credentials required.
window.wiringLab = (() => {
'use strict';
// Reference photos load only in the comparison dialog, never in the WebGL canvas or exports.
const kit='https://docs.keyestudio.com/projects/KS0399-KS0400-KS0401/en/latest/';
const kitPart=(file,note)=>[kit+'_images/'+file,kit+'KS0399%2C0400%2C0401.html','Keyestudio',note];
const ada=(photo,note)=>['https://www.adafruit.com/images/480x360/'+photo+'.jpg','https://www.adafruit.com/product/'+photo.split('-')[0],'Adafruit',note];
const photos={
  board:['https://probots.co.in/pub/media/catalog/product/cache/d8ddd0f9b0cd008b57085cd218b48832/e/s/esp-32_wroom_devkitc_30pin_gpio_expansion_board_type-c_usb.jpg',
    'https://probots.co.in/esp-32-wroom-devkitc-30pin-gpio-expansion-board-type-c-usb.html','Probots','找兩側的三排針和電源插座。這是同類 30 針底板，可能未安裝 ESP32。'],
  led:kitPart('10f591a3ff7a1e43a770bc0d3d371fd8.png','觀察圓頂燈珠與限流電阻。照片為同類白光版，課程用紅、黃、綠三色。'),
  led_rgb:kitPart('64fe3bde2ba37234a515b52f2676b78a.jpeg','看四個接點與燈珠。課程中的 G 是綠色通道，GND 才是接地。'),
  btn:kitPart('a8707354e54ea51bb92584f791ae79e5.png','找按鍵金屬框及按帽，顏色依套件而異。'),
  buzzer:kitPart('1bd2e3afebf5a0d3712fe42092b0a1b4.png','找黑色圓筒、出音孔與極性標記。照片為被動式蜂鳴器。'),
  photoresistor:kitPart('8eed60793fd64a7c0b9a9b2a2fc1ef67.png','找感光面上的蛇形紋路。'),
  dht:kitPart('e164737761b08de30da9358b47511d62.png','辨認 DHT11 的藍色通風格柵和三腳底板。'),
  potentiometer:kitPart('7a7fffa705c4a50e87455e6d378eb837.png','觀察旋軸、指示線與底座，注意不同版本的腳位順序。'),
  ultrasonic:kitPart('c170155a5fb03abdc10866e25e3670b2.jpeg','辨認兩個金屬探頭，分清 Trig 和 Echo。'),
  relay:kitPart('e0b4485cfd4ccebd974d81f19239dde3.png','分辨螺絲端子和控制端排針。照片僅供辨識繼電器。'),
  ws2812:ada('1643-00','數一數環上的 12 顆燈珠，找資料輸入方向。'),
  servo:ada('169-06','照片為同類 SG92R，對照搖臂、固定耳及三芯線。'),
  water_temp:ada('381-01','觀察防水金屬探頭與尾端的包覆層。'),
  lcd1602_i2c:['https://docs.keyestudio.com/projects/KS0061A/en/latest/_images/image-20260113102301043.png',
    'https://docs.keyestudio.com/projects/KS0061A/en/latest/docs/KS0061A.html','Keyestudio','辨認雙列顯示區，實物的 I²C 小板可能裝在背面。'],
  soil:['https://docs.keyestudio.com/projects/KS0576/en/latest/_images/KS00491.png',
    'https://docs.keyestudio.com/projects/KS0576/en/latest/docs/2.KidsBlock/KidsBlock.html#soil-moisture-sensor','Keyestudio','對照兩支叉形電極和上方的訊號處理區。']
};

const key='esp32-wiring-v24';
const difficulties={guided:'基礎 · 逐步引導',solo:'進階 · 獨立接線',expert:'挑戰 · 隨機線色'};
function photo(id) {
  return photos[id] || photos[id.split('_')[0]];
}
function read(){
  try {
    const data=JSON.parse(localStorage.getItem(key));
    if(data && Array.isArray(data.history))return data;
  }catch{}
  return {history:[]};
}
function save(data){
  try { localStorage.setItem(key,JSON.stringify(data));return true } catch {return false}
}
const blank=()=>({seconds:0,errors:0,hints:0,checks:0,assisted:false,finished:false});
const rate=row=>Math.round(100*row.correct/row.total);
const duration=s=>Math.floor(s/60)+' 分 '+(s%60)+' 秒';
function grade(modules,wires){
  let correct=0,total=0;
  for(const mod of modules)for(const step of mod.steps){
    total++;
    const lead=wires.find(c=>c.moduleId===mod.instanceId && c.modulePin===step.pin);
    if(lead && step.allowed.includes(lead.shieldPin) && wires.filter(c=>c.shieldPin===lead.shieldPin).length===1)correct++;
  }
  return {correct,total};
}
function download(name,blob){
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function exportReport(rows){
  download('ESP32-接線成績.json',new Blob([JSON.stringify({format:'esp32-lab/1',rows},null,2)],{type:'application/json'}));
}
function csv(rows){
  const table=[['學生代號','關卡','指定難度','驗收','接對','總線數','正確率 %','秒數','錯誤','提示','驗收次數','使用輔助','日期']];
  for(const r of rows)table.push([r.student,r.title,difficulties[r.level]||'自選',r.pass?'通過':'未通過',r.correct,r.total,rate(r),r.seconds,r.errors,r.hints,r.checks,r.assisted?'是':'否',r.date]);
  const cell=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  download('ESP32-接線成績.csv',new Blob(['\ufeff',table.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
}
function parseReport(text,levels){
  const file=JSON.parse(text);
  if(file?.format!=='esp32-lab/1'|| !Array.isArray(file.rows)||!file.rows.length||file.rows.length>100)throw Error('檔案格式錯誤');
  return file.rows.map(r=>{
    const task=levels.find(l=>l.id===r.task);
    if(!task || typeof r.student!=='string'||!r.student.trim()||r.student.length>40||
       typeof r.pass!=='boolean'||typeof r.assisted!=='boolean'||typeof r.date!=='string'||
       !Number.isFinite(Date.parse(r.date))||!['',...Object.keys(difficulties)].includes(r.level)||
       ![r.seconds,r.errors,r.hints,r.checks,r.total,r.correct].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1e8)||
       r.total!==task.setup().reduce((n,m)=>n+m.steps.length,0)||r.correct>r.total||
       (r.pass && (r.correct!==r.total||!r.checks))) throw Error('成績欄位不符');
    return {...r,title:task.title,date:new Date(r.date).toISOString()};
  });
}

// Only draw our own WebGL render and pin labels. External photos cannot taint the export.
function snapshot(title,modules,wires,view,student){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const pic=view?.capture(), h=pic?Math.min(840,Math.round(1280*pic.height/pic.width)):0;
  const lines=modules.flatMap(m=>m.pins.map(p=>({mod:m.name,p,w:wires.find(w=>w.moduleId===m.instanceId&&w.modulePin===p.id)})));
  canvas.width=1280;canvas.height=h+154+Math.ceil(lines.length/2)*54;
  ctx.fillStyle='#eff5fa';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#102e49';ctx.font='bold 30px sans-serif';ctx.fillText('ESP32  /  '+title,40,50);
  ctx.font='20px sans-serif';ctx.fillText(student+'   ·   '+new Date().toLocaleString('zh-TW')+'   ·   模擬接線紀錄',40,86);
  if(pic){
    const width=h*pic.width/pic.height;
    ctx.drawImage(pic,(1280-width)/2,103,width,h);
  }
  lines.forEach(({mod,p,w},i)=>{
    const x=32+(i%2)*616,y=h+118+Math.floor(i/2)*54;
    ctx.fillStyle='#ffffff';ctx.fillRect(x,y,598,48);
    ctx.fillStyle='#1a354d';ctx.fillText(mod,x+14,y+32,253);ctx.fillText(p.id,x+276,y+32);
    ctx.fillStyle='#51647b';ctx.fillRect(x+350,y+20,62,7);
    ctx.fillStyle=w?.color||'#d9dee7';ctx.fillRect(x+350,y+21,62,5);
    ctx.fillStyle=w?'#005b99':'#a33';ctx.fillText(w?w.shieldPin.replace('I2C_1_','I²C ').replace('_',' '):'未接',x+428,y+32);
  });
  canvas.toBlob(blob=>{if(blob)download('ESP32-接線成果.png',blob)});
}
// Keep the outbox separate from the 100-row local report. A change of backend
// must never silently transfer a previous teacher's class to a different URL.
const server=(window.XMLGRADER_SETTINGS?.serverUrl||'').trim().replace(/\/+$/,'');
const outbox=key+'-outbox';
function createSync(update){
  let pending=[],busy=false,issue='',volatile=false,last='',controller;
  try{
    const data=JSON.parse(localStorage.getItem(outbox));
    if(Array.isArray(data))pending=data;
  }catch{}
  function status(){
    const here=pending.filter(p=>p.server===server);
    update({count:pending.length,other:pending.length-here.length,
      unnamed:here.filter(p=>!p.data.student).length,busy,issue,volatile,last});
  }
  function persist(){
    try{
      if(pending.length)localStorage.setItem(outbox,JSON.stringify(pending));
      else localStorage.removeItem(outbox);
      volatile=false;
    }catch{volatile=true}
    status();
  }
  async function flush(){
    if(busy||!server)return;
    const batch=pending.filter(p=>p.server===server && p.data.student);
    if(!batch.length)return;
    busy=true;issue='';status();
    for(const item of batch){
      if(!pending.includes(item))break;
      controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),25000);
      try{
        const res=await fetch(server+'/api/student/wiring',{
          method:'POST',signal:controller.signal,redirect:'error',
          headers:{'Content-Type':'application/json','ngrok-skip-browser-warning':'true'},
          body:JSON.stringify(item.data)
        });
        if(res.status===400 || res.status===413){issue='資料未通過驗證，請通知老師。';continue}
        if(!res.ok)throw Error();
        const reply=await res.json();
        if(!reply.ok || reply.id!==item.data.id)throw Error();
        if(!pending.includes(item))break;
        pending=pending.filter(p=>p!==item);
        last=item.data.task;
        persist();
      }catch{
        if(pending.includes(item))issue='後端暫時無法接收，將自動重試。';
        break;
      }finally{clearTimeout(timer)}
    }
    busy=false;status();
  }
  return {
    flush,
    start(){
      status();flush();
      window.addEventListener('online',flush);
      const timer=setInterval(flush,30000);
      return ()=>{clearInterval(timer);window.removeEventListener('online',flush);controller?.abort()};
    },
    enqueue(row,classroom,wires){
      const {task,level,seconds,errors,hints,checks,assisted}=row;
      const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      pending.push({server,data:{id,student:row.student==='未署名'?'':row.student,classroom,task,level,
        seconds,errors,hints,checks,assisted,wires:wires.map(c=>[c.moduleId,c.modulePin,c.shieldPin])}});
      persist();flush();
    },
    identify(code){
      for(const p of pending)if(p.server===server && !p.data.student)p.data.student=code;
      persist();flush();
    },
    clear(){
      controller?.abort();pending=[];last='';issue='';persist();
    }
  };
}
return {server,createSync,key,photo,read,save,blank,grade,rate,duration,download,exportReport,parseReport,csv,snapshot,difficulties};
})();
