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
    const context = await browser.newContext({viewport:{width:1440,height:900},hasTouch:true});
    const page = await context.newPage();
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
    const canvas=page.locator('.bench-host > canvas');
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
    const step=text=>page.locator('.lesson-step strong').filter({hasText:text}).waitFor();
    const demo=page.locator('.wire-demo');
    await click('逐步教學');
    await step('IO → IO13 S');
    await click('暫停');
    await page.waitForFunction(()=>document.querySelector('.wire-demo').getAnimations({subtree:true}).filter(a=>!a.animationName && a.playState==='paused').length===2);
    await click('重播');
    await page.waitForFunction(()=>document.querySelector('.wire-demo').getAnimations({subtree:true}).filter(a=>!a.animationName && a.playState==='running').length===2);
    await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('.wire-demo path:last-child')).strokeDashoffset)<-10);
    await click('俯視');
    for(const [index,key] of ['buzzer_c0:IO','IO13_S'].entries()){
      const rect=await demo.locator('circle').nth(index).boundingBox();
      const [x,y]=await pin(key);
      assert(Math.hypot(rect.x+rect.width/2-x,rect.y+rect.height/2-y)<1);
    }
    await connect('buzzer_c0:IO','IO13_G',true);
    await count(2);
    await page.locator('.lesson .warning').waitFor();
    assert.match(await page.locator('.lesson').innerText(),/IO13 G.*IO13 S/);
    await connect('IO13_S','buzzer_c0:IO');
    await count(3);
    await page.locator('.lesson.complete').waitFor();await success();
    await demo.waitFor({state:'hidden'});
    await click('2D 平面');
    await page.waitForFunction(()=>document.querySelectorAll('#workspace-container svg g').length===3);
    await page.locator('#workspace-container svg g').first().dispatchEvent('click');
    await click('3D 立體');await wait3D();await step('GND → IO13 G');
    await connect('buzzer_c0:GND','GND_L_S');
    await page.locator('.lesson.complete').waitFor();await success();
    await click('3. 停車場閘門');
    await step('GND → I²C G');
    await page.waitForTimeout(900);
    await page.screenshot({path:snap('lesson-gate')});
    for(const [p,target] of [['GND','G'],['VCC','V'],['SDA','21'],['SCL','22']]){
      await step(p+' → I²C '+target);
      await connect('lcd1602_i2c_c0:'+p,'I2C_1_'+target,true);
    }
    await step('GND → IO19 G');
    assert.equal(await page.locator('.bench-info select').inputValue(),'ultrasonic_c1');
    await connect('ultrasonic_c1:GND','IO23_G');
    await step('VCC → IO19 V');
    await click('結束教學');await count(5);
    await click('2. 蜂鳴器發聲');
    await connect('buzzer_c0:GND','IO13_V');
    await click('檢查接線邏輯');
    assert.match(await page.locator('.bench-notices').innerText(),/GND 誤接 IO13 V.*VCC 未接.*IO 未接/);
    await click('逐步教學');
    await step('GND → IO13 G');
    await connect('buzzer_c0:GND','IO13_G');
    await step('VCC → IO13 V');await count(1);
    await click('結束教學');
    console.log('PASS tutorial: pause/replay, projected targets, rejected wire, resume, alternative pins, I²C, auto-check');
    // V2 lab: preview never changes the student's circuit or unlocks a challenge.
    await click('2. 蜂鳴器發聲');
    const power=page.locator('.lab-power');
    const powerIs=async on=>assert.equal(await power.getAttribute('aria-pressed'),String(on));
    await connect('buzzer_c0:GND','IO13_G');
    await count(1);
    await click('完整示範');
    await step('GND → IO13 G');
    await click('暫停');
    await powerIs(false);
    assert(await power.isDisabled());
    await click('繼續');
    await step('VCC → IO13 V');
    await step('IO → IO13 S');
    await page.getByText(/示範完畢/).waitFor();
    assert.equal(await page.getByText(/完美完成/).count(),0);
    await click('獨立練習');await count(1);
    await page.mouse.move(...await pin('IO13_V'));
    await page.locator('.pin-lens').waitFor();
    await page.screenshot({path:snap('pin-lens')});
    await click('放大鏡');
    await page.locator('.pin-lens').waitFor({state:'hidden'});
    await click('放大鏡');
    await connect('buzzer_c0:VCC','IO13_V');
    await connect('buzzer_c0:IO','IO13_S');
    await power.click();await powerIs(true);await success();
    const trace=page.getByLabel('追蹤線路');
    await trace.selectOption({index:1});
    await page.locator('.wire-label').first().waitFor();
    assert.match((await page.locator('.wire-label').allTextContents()).join(' '),/GND.*IO13.*G/);
    await page.screenshot({path:snap('wire-trace')});
    await click('拔除此線');await count(2);await powerIs(false);
    await power.click();await powerIs(false);
    await page.locator('.blocked').waitFor();
    await click('故障排除');
    const faults=page.locator('.fault-list button');
    assert.equal(await faults.count(),7);
    for(let i=0;i<7;i++){
      await faults.nth(i).click();
      await power.click();await powerIs(false);
      const notices=await page.locator('.bench-notices').innerText();
      assert.match(notices,/未通電/);
      if(i===2)assert.match(notices,/禁止通電/);
      if(i===5)assert.match(notices,/重複接線/);
      if(i===6){
        assert((notices.match(/未接|誤接/g)||[]).length>=3);
        await page.screenshot({path:snap('fault-boss')});
      }
      await click('重設故障');
      await click('逐步教學');
      // Use the same controls as a student with the bottom pin picker.
      for(let k=0;k<12 && await page.locator('.lesson-step strong').count();k++){
        const [source,target]= (await page.locator('.lesson-step strong').innerText()).split(' → ');
        const [row,port]=target.split(' ');
        const b=page.locator('.bench-pins .suggested');
        assert((await b.innerText()).startsWith(source));
        await b.click();
        await page.locator('.pin-picker select').selectOption(row==='I²C'?'I2C_1':row);
        await page.locator('.pin-picker').getByRole('button',{name:port,exact:true}).click();
      }
      await page.locator('.lesson.complete').waitFor();
      await powerIs(false);
      assert.equal(await page.getByText(/完美完成/).count(),0);
      await power.click();await powerIs(true);await success();
      await power.click();await powerIs(false);
    }
    const passport=await page.context().newPage();
    await passport.route('http://127.0.0.1:8194/debug-passport.html',r=>r.fulfill({path:path.join(root,'debug-passport.html')}));
    await passport.goto(new URL('debug-passport.html',url).href,{waitUntil:'domcontentloaded'});
    assert.equal(await passport.locator('#repair-count').innerText(),'7 / 7');
    assert.equal(await passport.locator('#passport-steps input:checked').count(),0);
    await passport.close();
    await click('關卡挑戰');
    console.log('PASS V2 preview isolation, lens, trace, unplug, power, 7 repair cases and passport');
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
    await click('逐步教學');
    await page.locator('.lesson.warning').filter({hasText:'請選取並移除'}).waitFor();
    await click('結束教學');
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
    await click('逐步教學');
    await step('VCC → IO13 V');
    await page.waitForTimeout(900);
    await page.screenshot({path:snap('mobile-lesson')});
    await page.locator('.bench-pins button.suggested').tap();
    await page.locator('.pin-picker button').nth(1).tap();
    await page.locator('.lesson.complete').waitFor();await success();
    await click('重置所有連線');
    await step('GND → IO13 G');
    await click('結束教學');
    await page.locator('.bench-pins button').first().tap();
    await page.locator('.pin-picker button').first().tap();
    await page.locator('.bench-pins button').nth(1).tap();
    await page.locator('.pin-picker button').nth(1).tap();
    await count(2);
    assert(await canvas.evaluate(c=>c.width>0&&c.getBoundingClientRect().right<=innerWidth));
    await page.evaluate(()=>document.querySelector('.bench-host > canvas').dispatchEvent(new Event('webglcontextlost')));
    await page.getByText(/無法啟動 3D/).waitFor();
    await page.waitForFunction(()=>document.querySelectorAll('#workspace-container svg g').length===2);
    assert.deepEqual(errors,[]);
    console.log('PASS 18 modules, mobile touch, fallback to 2D');
  } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
