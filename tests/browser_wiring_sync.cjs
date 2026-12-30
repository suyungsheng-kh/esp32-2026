// Start tests/preview_server.py first, with its disposable SQLite database.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const site='http://127.0.0.1:8765';
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',args:['--enable-unsafe-swiftshader']});
  try{
    const ctx=await browser.newContext({viewport:{width:1366,height:860}});
    assert((await ctx.request.post(site+'/_test/reset')).ok());
    const errors=[];
    ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)));
    const page=await ctx.newPage();
    page.setDefaultTimeout(15000);
    const click=name=>page.getByRole('button',{name,exact:true}).click();
    const wire=async port=>{
      await page.locator('.bench-pins button.suggested').click();
      await page.locator('.pin-picker select').selectOption('IO13');
      await page.locator('.pin-picker').getByRole('button',{name:port,exact:true}).click();
    };
    const endpoint=site+'/api/student/wiring';
    let sent=[],fail=true;
    await page.route(endpoint,r=>{
      sent.push(r.request().postDataJSON());
      return fail?r.abort():r.continue();
    });
    await page.goto(site+'/circuit.html#teacher',{timeout:40000});
    await page.getByLabel('班級',{exact:true}).fill('801');
    await page.getByLabel('指定難度').selectOption('guided');
    const link=await page.getByLabel('派題連結').inputValue();
    assert(link.includes('class=801'));
    await page.goto(link,{timeout:40000});
    await page.locator('.bench-host > canvas').waitFor();
    await wire('V');
    await page.locator('.lesson .warning').waitFor();
    await wire('G');await wire('V');await wire('S');
    await page.locator('.wiring-note').filter({hasText:'請套用代號'}).waitFor();
    assert.equal(sent.length,0);
    await click('學習紀錄');
    await page.getByLabel('學生代號').fill('801-05');
    await click('套用代號');
    await page.getByText(/後端暫時無法接收/).waitFor();
    fail=false;
    await page.reload({timeout:40000});
    await page.locator('.wiring-note').filter({hasText:'已同步'}).waitFor();
    assert.equal(sent[0].id,sent[1].id);
    assert.equal(sent[0].errors,1);
    assert((await ctx.request.post(endpoint,{data:sent[0]})).ok());
    await page.locator('.bench-host > canvas').waitFor();
    await wire('G');await wire('V');await wire('S');
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('esp32-wiring-v24')).history.length===2 &&
      !localStorage.getItem('esp32-wiring-v24-outbox'));
    assert.equal(sent.length,3);
    assert((await ctx.request.post(endpoint,{data:{...sent[0],id:'b'.repeat(32),student:'<img>',classroom:'802'}})).ok());
    const teacher=await ctx.newPage();
    await teacher.goto(site+'/teacher.html');
    await teacher.fill('#adminToken','preview-teacher-password');
    await teacher.getByRole('button',{name:'登入',exact:true}).click();
    await teacher.locator('#wireSummary').filter({hasText:'2 人通關 · 3 次完成'}).waitFor();
    assert.equal(await teacher.locator('#wireTable img').count(),0);
    await teacher.selectOption('#wireClass','801');
    assert.equal(await teacher.locator('#wireTable tbody tr').count(),2);
    await teacher.fill('#wireStudent','wrong');
    assert.equal(await teacher.locator('#wireTable tbody tr').count(),0);
    await teacher.getByRole('button',{name:'登出',exact:true}).click();
    assert.equal(await teacher.locator('#wireTable').textContent(),'');
    assert.equal(await teacher.locator('#wireClass option').count(),1);
    // Run the page's actual lesson definitions, not a second set of test answers.
    const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../circuit.html'),'utf8');
    const fixtures=require('node:vm').runInNewContext(source.slice(source.indexOf('const WIRE_SETS'),source.indexOf('function lead('))+
      `[...CHALLENGES.flatMap(d=>d.levels),...FAULTS].map(l=>({
        task:l.id,wires:l.setup().flatMap((m,i)=>m.steps.map(s=>[m.id+'_c'+i,s.pin,s.allowed[0]]))
      }))`);
    assert.equal(fixtures.length,17);
    for(const fixture of fixtures){
      const data={...sent[0],...fixture,id:require('node:crypto').randomBytes(16).toString('hex')};
      const response=await ctx.request.post(endpoint,{data});
      assert.equal(response.status(),200,fixture.task);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS class assignment, anonymous hold, automatic upload, offline retry, dedup, classes, filters, logout');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
