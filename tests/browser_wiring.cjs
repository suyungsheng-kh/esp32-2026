// Run with Node + Playwright. Load the local course files and the normal public CDNs.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const artifacts = path.join(__dirname, '.artifacts');
fs.mkdirSync(artifacts, {recursive:true});
const snap = name => path.join(artifacts, name+'.png');
(async()=>{
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
    const errors=[];
    page.on('pageerror', e=>{errors.push(e.message);console.error(e.message)});
    page.setDefaultTimeout(9000);
    const url='http://127.0.0.1:8194/circuit.html';
    await page.route('http://127.0.0.1:8194/*',r=>{
      const filename=path.basename(new URL(r.request().url()).pathname);
      const file=path.join(root,filename);
      if(filename==='wiring-3d.js'){
        // Only expose projected coordinates in this local test. All actions use UI events.
        const src=fs.readFileSync(file,'utf8').replace('const pins=new Map(), modules=new Map();',
          'const pins=new Map(), modules=new Map();window.pinLocations=pins;');
        return r.fulfill({contentType:'application/javascript',body:src});
      }
      return r.fulfill({path:file});
    });
    await page.goto(url,{timeout:40000});
    const click=t=>page.getByText(t,{exact:true}).filter({visible:true}).first().click();
    const canvas=page.locator('.bench-host canvas');
    const wait3D=async()=>{
      await canvas.waitFor();
      await page.waitForFunction(()=>window.pinLocations?.get('IO13_S')?.point);
    };
    const pin=async id=>{
      const p=await page.evaluate(async id=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        return window.pinLocations.get(id)?.point;
      },id);
      assert(p,id);
      const rect=await canvas.boundingBox();
      return [p.x+rect.x,p.y+rect.y];
    };
    const connect=async(a,b,drag=false)=>{
      const first=await pin(a);
      if(drag){
        await page.mouse.move(...first);
        await page.mouse.down();
        await page.mouse.move(...await pin(b),{steps:4});
        await page.mouse.up();
      }else{
        await page.mouse.click(...first);
        await page.mouse.click(...await pin(b));
      }
    };
    const count=async n=>page.waitForFunction(n=>document.querySelector('.bench-status b')?.textContent.startsWith(n+' /'),n);
    const success=async()=>{
      await page.locator('.bench-notices').waitFor();
      assert.match(await page.locator('.bench-notices').innerText(),/完美完成/);
    };
    await click('關卡挑戰');
    await click('2. 蜂鳴器發聲');
    await page.locator('#pin-module-buzzer_c0-IO').click();
    await page.locator('#pin-shield-IO13_S').click();
    await click('3D 立體');await wait3D();await count(1);
    await connect('buzzer_c0:GND','IO13_G',true);
    await count(2);
    await click('檢查接線邏輯');
    await page.getByText('檢查結果').waitFor();
    await page.locator('.bench-notices button').click();
    await connect('IO13_V','buzzer_c0:VCC');
    await count(3);
    await click('檢查接線邏輯');await success();
    await click('2D 平面');await success();
    await page.waitForFunction(()=>document.querySelectorAll('#workspace-container svg g').length===3);
    await page.locator('#workspace-container svg g').first().dispatchEvent('click');
    await click('3D 立體');await wait3D();await count(2);
    console.log('PASS cross-view wiring, feedback, challenge, removal');
    const allLevels=await page.locator('aside button.text-left').allTextContents();
    assert.equal(allLevels.length,10);
    const signalRows={btn_g:33,led_g:16,btn_y:34,led_y:17,btn_r:35,led_r:18,buzzer:13,potentiometer:32,
      photoresistor:33,led_rgb:25,ultrasonic:19,servo:32,ws2812:4,dht:33,soil:34,water_temp:13,relay:14};
    const special={R:'IO25_S',G:'IO26_S',B:'IO27_S',Trig:'IO19_S',Echo:'IO23_S'};
    const lcd={SDA:'I2C_1_21',SCL:'I2C_1_22',GND:'I2C_1_G',VCC:'I2C_1_V'};
    for(const title of allLevels){
      await click(title.trim());
      await page.waitForFunction(()=>document.querySelectorAll('.bench-tag').length>0);
      assert.equal(await page.locator('.bench-tag').count(),await page.locator('.bench-info option').count());
      if(title.includes('停車場'))continue;
      const keys=await page.evaluate(()=>[...window.pinLocations.keys()].filter(k=>k.includes(':')));
      let n=0;
      for(const k of keys){
        const [instance,p]=k.split(':');
        const id=instance.replace(/_c\d+$/,'');
        const target=id==='lcd1602_i2c'?lcd[p]:special[p]||'IO'+signalRows[id]+'_'+({VCC:'V',GND:'G'}[p]||'S');
        await connect(k,target,true);
        await count(++n);
      }
      await click('檢查接線邏輯');await success();
      console.log(title.trim(),n,'wires OK');
    }
    await click('3. 停車場閘門');
    await click('俯視');
    const gate={
      lcd1602_i2c_c0:{SCL:'I2C_1_22',SDA:'I2C_1_21',GND:'I2C_1_G',VCC:'I2C_1_V'},
      ultrasonic_c1:{VCC:'IO19_V',GND:'IO19_G',Trig:'IO19_S',Echo:'IO23_S'},
      servo_c2:{VCC:'IO32_V',GND:'IO32_G',SIG:'IO32_S'}
    };
    let total=0;
    for(const [id,connections] of Object.entries(gate)){
      for(const [key,target] of Object.entries(connections)){
        await connect(id+':'+key,target);
        await count(++total);
      }
    }
    await click('檢查接線邏輯');await success();
    await page.locator('.bench-info select').selectOption('ultrasonic_c1');
    await page.locator('.bench-panel input').fill('5');
    await page.locator('.bench-info select').selectOption('servo_c2');
    await page.getByText('90°').waitFor();
    await click('立體');
    await page.waitForTimeout(400);
    await page.screenshot({path:snap('gate-wired')});
    await click('特寫');
    await page.screenshot({path:snap('servo-detail')});
    await click('全景');
    await count(11);
    await click('2D 平面');await success();
    await page.getByText('Gate: OPEN').waitFor();
    await click('3D 立體');await wait3D();await count(11);await success();
    await page.getByText('90°').waitFor();
    console.log('PASS all ten level layouts, parking gate, LCD, sensor and servo');
    await click('自由沙盒');
    const list=page.locator('aside button.text-left');
    assert.equal(await list.count(),18);
    for(const button of await list.all())await button.click();
    await page.waitForFunction(()=>document.querySelectorAll('.bench-tag').length===18);
    await page.screenshot({path:snap('all-modules')});
    await click('清空工作區');
    await click('特寫');
    await page.screenshot({path:snap('shield-detail')});
    await click('全景');
    await page.setViewportSize({width:390,height:844});
    await click('模組與關卡');
    await click('關卡挑戰');await click('2. 蜂鳴器發聲');
    await click('俯視');
    await page.waitForTimeout(350);
    await page.touchscreen.tap(...await pin('buzzer_c0:IO'));
    await page.touchscreen.tap(...await pin('IO13_S'));
    await count(1);
    await page.locator('.bench-pins button').first().tap();
    await page.locator('.pin-picker select').selectOption('IO13');
    await page.locator('.pin-picker button').first().tap();
    await count(2);
    await page.screenshot({path:snap('mobile-3d')});
    assert(await canvas.evaluate(c=>c.width>0&&c.getBoundingClientRect().right<=innerWidth));
    await page.evaluate(()=>document.querySelector('.bench-host canvas').dispatchEvent(new Event('webglcontextlost')));
    await page.getByText(/無法啟動 3D/).waitFor();
    await page.waitForFunction(()=>document.querySelectorAll('#workspace-container svg g').length===2);
    assert.deepEqual(errors,[]);
    console.log('PASS 18 modules, mobile touch, fallback to 2D');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
