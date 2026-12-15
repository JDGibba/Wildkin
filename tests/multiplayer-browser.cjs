const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {mkdtempSync,rmSync}=require('node:fs'),os=require('node:os'),path=require('node:path'),{createLocalServer}=require('../server/local-server');
(async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'wildkin-browser-'));let app,browser;
 try{
  app=createLocalServer({filename:path.join(dir,'browser.sqlite')});const url=await app.listen(0);browser=await chromium.launch();
  const ctxA=await browser.newContext({viewport:{width:390,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true}),ctxB=await browser.newContext({viewport:{width:1280,height:800}});
  const a=await ctxA.newPage(),b=await ctxB.newPage(),errors=[];
  for(const p of [a,b]){p.on('pageerror',err=>errors.push(err.message));p.on('console',m=>{if(m.type()==='error'&&/Content Security Policy|Refused to/.test(m.text()))errors.push(m.text())})}
  const get=(p,route)=>p.evaluate(async route=>{const r=await fetch('/api/v1'+route,{cache:'no-store'});return r.json()},route);
  const ready=async(p)=>{await p.locator('#game').waitFor({state:'visible'});await p.locator('#world-canvas').waitFor({state:'visible'})};
  const nav=(p,v)=>p.locator('#game-nav button[data-view="'+v+'"]').click();
  const capture=async(p,name)=>{await p.waitForTimeout(200);await p.screenshot({path:name})};
  async function waitFor(p,route,prop,value){await p.waitForFunction(async({route,prop,value})=>{const r=await fetch('/api/v1'+route);const data=await r.json();return prop.split('.').reduce((a,k)=>a?.[k],data)===value},{route,prop,value},{polling:150})}
  const PW='test-only-password-123';
  for(const [p,name] of [[a,'MiraVale'],[b,'RowanAsh']]){await p.goto(url+'/multiplayer/');await p.locator('#auth-form').waitFor();await p.fill('#username',name);await p.fill('#password',PW);await p.click('#register');await ready(p)}
  const soloSave=JSON.stringify({zone:0,x:4,y:4,egg:true,hatched:false,chairs:[[5,5,1]],profile:{name:'Solo Resident'},collection:['founder-token'],unrelatedLegacyField:'do not touch'});
  await a.evaluate(v=>localStorage.setItem('wildkin',v),soloSave);const am=await get(a,'/me'),bm=await get(b,'/me');assert.notEqual(am.player.id,bm.player.id);assert.equal(am.player.balance,120);assert.equal(bm.player.balance,120);
  await a.locator('#resident-'+bm.player.id).waitFor();await b.locator('#resident-'+am.player.id).waitFor();await capture(a,'stage3-mobile-plaza.png');await capture(b,'stage3-desktop-plaza.png');console.log('PASS independent browser accounts, authenticated shared presence and original plaza render');
  const box=await a.locator('#world-canvas').boundingBox(),k=Math.min(box.width/480,box.height/350);
  await a.touchscreen.tap(box.x+box.width/2+(4-5)*25*k,box.y+box.height/2+(65+(4+5)*13-150)*k);
  await waitFor(a,'/me','player.y',5);await b.waitForFunction(async id=>{const w=await (await fetch('/api/v1/world')).json();return w.players.find(p=>p.id===id)?.y===5},am.player.id,{polling:150});
  console.log('PASS touch-driven server movement visible to a second account');
  await nav(a,'chat');await nav(b,'chat');await a.fill('#chat-message','Hello from Mira <b>not markup</b>');await a.click('#send-chat');await b.getByText('Hello from Mira <b>not markup</b>',{exact:true}).waitFor();assert.equal(await b.locator('#messages b').count(),0);await capture(b,'stage3-chat.png');
  const message=(await get(b,'/world')).messages.at(-1);await b.click('#report-'+message.id);await b.selectOption('#report-reason','spam');await b.click('#submit-report');await b.getByText('Report recorded in local queue.',{exact:true}).waitFor();console.log('PASS two-way attributed chat, literal text and local report queue');
  await nav(b,'market');await b.locator('#buy-copper-lamp').waitFor();await b.click('#buy-copper-lamp');await waitFor(b,'/me','player.balance',90);
  const lamp=(await get(b,'/me')).inventory.find(i=>i.def==='copper-lamp');assert.equal(lamp.serial,1);await capture(b,'stage3-market.png');
  await nav(b,'profile');await b.check('#share-inventory');await b.selectOption('#profile-style','1');await b.selectOption('#showcase',lamp.id);await b.click('#save-profile');await waitFor(b,'/me','player.shareInventory',true);
  await nav(a,'plaza');await a.click('#resident-'+bm.player.id);await a.getByText('Showcase',{exact:true}).waitFor();assert.match(await a.locator('#resident-profile').innerText(),/Copper Lantern/);await capture(a,'stage3-resident-profile.png');console.log('PASS server-issued collectible, opt-in trade inventory and public showcase');
  await nav(a,'trade');await a.selectOption('#trade-partner',String(bm.player.id));await a.click('#load-partner');await a.locator('#take-item option[value="'+lamp.id+'"]').waitFor({state:'attached'});await a.selectOption('#take-item',lamp.id);await a.fill('#give-credits','30');await a.click('#create-offer');
  await a.waitForFunction(async()=>{const t=await(await fetch('/api/v1/trades')).json();return t[0]?.status==='offered'},null,{polling:150});const trade=(await get(a,'/trades'))[0];
  await nav(b,'trade');await b.locator('#review-'+trade.id).waitFor();await b.click('#review-'+trade.id);await waitFor(b,'/trades','0.status','reviewed');await a.locator('#confirm-'+trade.id).waitFor();await capture(a,'stage3-trade-review.png');await a.click('#confirm-'+trade.id);await waitFor(a,'/trades','0.status','completed');await waitFor(b,'/me','player.balance',120);
  const afterA=await get(a,'/me'),afterB=await get(b,'/me');assert.equal(afterA.player.balance,90);assert(afterA.inventory.some(i=>i.id===lamp.id));assert(!afterB.inventory.some(i=>i.id===lamp.id));assert.equal(afterB.player.showcase,null);await nav(a,'inventory');await a.locator('#inventory-list').getByText('Copper Lantern',{exact:true}).waitFor();await capture(a,'stage3-inventory.png');
  await a.click('#history-copper-lamp-1');await a.locator('#provenance').waitFor({state:'visible'});assert.match(await a.locator('#provenance').innerText(),/Confirmed trade/);assert.match(await a.locator('#ledger-list').innerText(),/Player trade/);console.log('PASS real two-account review-confirm exchange, balances, provenance and showcase clearing');
  await a.reload();await ready(a);assert.equal((await get(a,'/me')).inventory.find(i=>i.id===lamp.id).owner,am.player.id);assert.equal(await a.evaluate(()=>localStorage.getItem('wildkin')),soloSave);
  await a.click('#logout');await a.locator('#auth-form').waitFor();await a.fill('#username','MiraVale');await a.fill('#password',PW);await a.click('#login');await ready(a);assert.equal((await get(a,'/me')).player.balance,90);assert.equal(await a.evaluate(()=>localStorage.getItem('wildkin')),soloSave);console.log('PASS reconnect, sign-out/login, persistence and byte-identical solo save');
  await nav(a,'profile');await a.click('#daily-gift');await waitFor(a,'/me','player.balance',115);await a.waitForFunction(()=>document.querySelector('#daily-gift').disabled);await capture(a,'stage3-profile.png');
  await nav(b,'plaza');await b.locator('#resident-'+am.player.id).waitFor();await b.click('#resident-'+am.player.id);await b.click('#block-resident');await b.locator('#plaza-pane').waitFor({state:'visible'});await nav(b,'chat');await b.waitForFunction(()=>!document.querySelector('#messages').textContent.includes('Hello from Mira'));
  await nav(b,'profile');await b.locator('#unblock-'+am.player.id).waitFor();await b.click('#unblock-'+am.player.id);await b.locator('#unblock-'+am.player.id).waitFor({state:'detached'});await nav(b,'chat');await b.getByText('Hello from Mira <b>not markup</b>',{exact:true}).waitFor();console.log('PASS server-clock daily reward, block and unblock');
  await a.setViewportSize({width:320,height:640});await nav(a,'market');await a.locator('#market-list .item-card').first().waitFor();assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await a.locator('#game-nav button').evaluateAll(bs=>bs.every(b=>b.scrollWidth<=b.clientWidth)),true);await capture(a,'stage3-compact-market.png');assert.deepEqual(errors,[]);assert.equal(app.world.audit().ok,true);console.log('PASS compact mobile layout, no page errors, server ledger/supply reconciliation');
  console.log('Multiplayer browser suite passed (8 groups)');
 }finally{if(browser)await browser.close();if(app)await app.close();rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exit(1)});
