const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('wildkin')||'{}'));
  const ready=()=>page.waitForFunction(()=>!document.querySelector('#status').textContent.includes('Loading'));
  const tap=async(x,y)=>{const b=await page.locator('#c').boundingBox();const k=Math.min(b.width/480,b.height/330);await page.touchscreen.tap(b.x+b.width/2+(x-y)*25*k,b.y+b.height/2+(65+(x+y)*13-150)*k)};
  const waitState=async(x,y)=>page.waitForFunction(([x,y])=>{const s=JSON.parse(localStorage.getItem('wildkin')||'{}');return s.x===x&&s.y===y},[x,y]);
  const capture=async(path)=>{await page.waitForTimeout(150);await page.screenshot({path})};
  await page.goto('http://localhost:8000');await ready();
  for(const name of ['avatar','wolf','plant','pine','sofa'])assert.equal(await page.evaluate(async name=>{const im=new Image();im.src='assets/'+name+'.svg';try{await im.decode();return im.naturalWidth>0}catch{return false}},name),true,'Artwork '+name);
  assert.equal(await page.evaluate(()=>typeof WildkinArt.plaza),'function');console.log('PASS artwork and renderer loading');
  await capture('hub.png');
  await page.click('#zone');assert.equal((await state()).zone,1);await capture('woodland.png');
  await tap(6,5);await waitState(6,5);assert.equal((await state()).egg,true);
  await page.click('#home');assert.equal((await state()).zone,0);await page.click('#hatch');assert.equal((await state()).hatched,true);assert.equal((await state()).egg,false);console.log('PASS touch movement, egg discovery and hatching');
  await page.click('#build');assert.equal(await page.locator('#panel button').count(),4);
  await page.getByRole('button',{name:'place',exact:true}).click();await tap(5,5);assert.deepEqual((await state()).chairs,[[5,5,0]]);await capture('furniture.png');
  await page.getByRole('button',{name:'rotate',exact:true}).click();await tap(5,5);assert.equal((await state()).chairs[0][2],1);
  await page.getByRole('button',{name:'move',exact:true}).click();await tap(5,5);await tap(6,5);assert.deepEqual((await state()).chairs,[[6,5,1]]);
  await page.click('#inventory');await page.getByRole('button',{name:'Workshop chair · 1 placed'}).click();assert.match(await page.locator('#panel').innerText(),/Handcrafted seating/);
  await page.click('#build');await page.getByRole('button',{name:'remove',exact:true}).click();await tap(6,5);assert.deepEqual((await state()).chairs,[]);console.log('PASS furniture place, rotate, move, inspect, remove');
  await page.click('#inventory');assert.equal(await page.locator('#panel').isVisible(),true);await page.click('#plus');await page.click('#reset');await page.reload();await ready();assert.equal((await state()).zone,0);
  await page.click('#plaza');assert.equal((await state()).zone,2);await waitState(4,6);
  await tap(4,5);await waitState(4,5);await tap(4,4);await page.waitForTimeout(400);assert.deepEqual([(await state()).x,(await state()).y],[4,5],'Fountain is blocked');
  await tap(2,0);await page.waitForTimeout(450);assert.deepEqual([(await state()).x,(await state()).y],[4,5],'Buildings are blocked');await capture('plaza.png');console.log('PASS plaza touch navigation and collisions');
  await page.click('#wardrobe');const portrait=()=>page.locator('#panel .preview canvas').evaluate(e=>e.toDataURL());const before=await portrait();
  await page.selectOption('#edit-coat','3');await page.selectOption('#edit-hairStyle','2');await page.selectOption('#edit-cut','1');
  assert.notEqual(await portrait(),before,'Wardrobe must visibly change avatar');assert.equal((await state()).profile.coat,3);await page.locator('#panel').evaluate(e=>e.scrollTop=0);await capture('wardrobe.png');
  await page.getByRole('button',{name:'Done',exact:true}).click();
  await page.click('#profile');await page.fill('#edit-name','Test Resident');await page.locator('#edit-name').press('Tab');assert.equal((await state()).profile.name,'Test Resident');
  await page.click('#property');await page.fill('#edit-property','Copper Loft');await page.locator('#edit-property').press('Tab');await page.getByRole('button',{name:'Visit property'}).click();assert.equal((await state()).zone,0);assert.equal(await page.locator('#location').innerText(),'Copper Loft');
  await page.click('#inventory');await page.getByRole('button',{name:'Founders Token · Commemorative'}).click();assert.match(await page.locator('#panel').innerText(),/Local prototype/);await capture('item-inspection.png');
  await page.reload();await ready();assert.equal((await state()).profile.coat,3);assert.equal((await state()).profile.hairStyle,2);assert.equal((await state()).profile.cut,1);assert.equal((await state()).profile.name,'Test Resident');assert.equal((await state()).profile.property,'Copper Loft');assert.equal((await state()).hatched,true);console.log('PASS wardrobe appearance, identity, property, collection and reload persistence');
  await page.setViewportSize({width:320,height:640});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('#plaza').isVisible(),true);assert.equal(await page.locator('nav button').evaluateAll(buttons=>buttons.every(b=>b.scrollWidth<=b.clientWidth)),true,'No clipped nav labels');await capture('compact-mobile.png');assert.deepEqual(errors,[]);console.log('PASS compact mobile layout and no page errors');
  const desktop=await browser.newPage({viewport:{width:1280,height:800}});const desktopErrors=[];desktop.on('pageerror',e=>desktopErrors.push(e.message));await desktop.goto('http://localhost:8000');await desktop.waitForFunction(()=>!document.querySelector('#status').textContent.includes('Loading'));
  // Import a 0.5/0.6-era save without Stage 1 fields.
  await desktop.evaluate(()=>localStorage.setItem('wildkin',JSON.stringify({zone:0,x:4,y:4,egg:true,hatched:false,chairs:[[5,5,1]],unrelatedLegacyField:'preserve'})));await desktop.reload();
  let migrated=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('wildkin')));assert.deepEqual(migrated.chairs,[[5,5,1]]);assert.equal(migrated.egg,true);assert.equal(migrated.unrelatedLegacyField,'preserve');assert.equal(migrated.profile.name,'Traveller');assert.deepEqual(migrated.collection,['founder-token']);await desktop.screenshot({path:'desktop-hub.png'});
  await desktop.click('#plaza');await desktop.waitForTimeout(200);await desktop.screenshot({path:'desktop-plaza.png'});assert.deepEqual(desktopErrors,[]);console.log('PASS desktop rendering and backwards-compatible legacy save');
  console.log('Browser regression suite passed (7 groups)');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
