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
  // Stage 2 deterministic local economy, real mobile interactions.
  const eco=async()=> (await state()).economy;
  assert.equal((await eco()).balances.resident,305);assert.equal((await eco()).xp,175);
  await page.click('#market');assert.equal(await page.locator('#c').isVisible(),false);await capture('stage2-market.png');await page.click('#close-economy');assert.equal(await page.locator('#c').isVisible(),true);await page.click('#market');await page.click('#shop-sable-figurine');
  assert.match(await page.locator('#panel').innerText(),/24 remaining/);
  const beforePurchase=(await eco()).balances.resident;await page.click('#buy-item');
  assert.equal((await eco()).balances.resident,beforePurchase-90+10);assert.equal((await eco()).items['sable-figurine:2'].owner,'resident');assert.equal((await eco()).issued['sable-figurine'],2);
  await page.click('#inventory');await page.click('#item-sable-figurine-2');assert.match(await page.locator('#panel').innerText(),/Serial #2/);await capture('stage2-numbered-item.png');
  await page.click('#display-item');assert.equal((await eco()).display,'sable-figurine:2');await page.click('#property');await page.getByRole('button',{name:'Visit property'}).click();await capture('stage2-loft-display.png');console.log('PASS market acquisition, numbered ownership, provenance and home display');
  async function makeOffer(){
    await page.click('#market');await page.click('#market-trade');await page.selectOption('#trade-partner','mara');await page.selectOption('#trade-give-item','sable-figurine:2');await page.selectOption('#trade-take-item','dusk-egg:1');await page.fill('#trade-give-coins','10');await page.click('#create-trade');
  }
  await makeOffer();assert.equal((await eco()).offer.status,'draft');await page.click('#review-trade');assert.equal((await eco()).offer.status,'reviewed');assert.equal((await eco()).items['sable-figurine:2'].owner,'resident');await capture('stage2-trade-review.png');
  await page.click('#journey');await capture('stage2-journey.png');let claimBefore=(await eco()).balances.resident;await page.click('#daily-gift');assert.equal((await eco()).balances.resident,claimBefore+25);assert.equal(await page.locator('#daily-gift').isDisabled(),true);
  await page.click('#market');await page.click('#market-trade');assert.match(await page.locator('#panel').innerText(),/Offer expired/);assert.equal(await page.locator('#confirm-trade').count(),0);await page.click('#cancel-trade');assert.equal((await eco()).offer.status,'cancelled');console.log('PASS daily reward, stale offer invalidation and cancellation');
  await makeOffer();await page.click('#review-trade');const beforeTrade=(await eco()).balances.resident;await page.click('#confirm-trade');assert.equal((await eco()).offer.status,'completed');assert.equal((await eco()).items['sable-figurine:2'].owner,'mara');assert.equal((await eco()).items['dusk-egg:1'].owner,'resident');assert.equal((await eco()).balances.resident,beforeTrade-10+15);assert.equal((await eco()).display,null);assert.equal(await page.locator('#confirm-trade').count(),0);console.log('PASS exact reviewed offer, exchange, display removal and repeat-confirm protection');
  await page.click('#market-auction');const beforeBid=(await eco()).balances.resident;await page.fill('#auction-bid','80');await page.click('#place-bid');assert.equal((await eco()).balances.resident,beforeBid-80);assert.equal((await eco()).balances.escrow,80);await capture('stage2-auction.png');
  await page.click('#refund-bid');assert.equal((await eco()).balances.resident,beforeBid);assert.equal((await eco()).balances.escrow,0);await page.fill('#auction-bid','80');await page.click('#place-bid');await page.click('#settle-auction');assert.equal((await eco()).auction.status,'sold');assert.equal((await eco()).items['guild-seal:1'].owner,'resident');assert.equal((await eco()).balances.escrow,0);assert.equal((await eco()).balances.resident,beforeBid-80+15);
  await page.click('#market-ledger');assert.match(await page.locator('#panel').innerText(),/Auction won and ownership transferred/);await capture('stage2-ledger.png');console.log('PASS escrow bid, cancellation refund, auction settlement and transaction receipts');
  const snapshot=JSON.stringify(await eco());await page.reload();await ready();assert.equal(JSON.stringify(await eco()),snapshot);assert.equal((await state()).hatched,true);assert.equal((await state()).profile.name,'Test Resident');assert.equal(await page.evaluate(()=>WildkinEconomy.assertState(JSON.parse(localStorage.getItem('wildkin')).economy)),true);console.log('PASS full economy persistence and ledger reconciliation');
  await page.setViewportSize({width:320,height:640});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(await page.locator('#plaza').isVisible(),true);assert.equal(await page.locator('nav button,#identity button').evaluateAll(buttons=>buttons.every(b=>b.scrollWidth<=b.clientWidth)),true,'No clipped nav labels');await capture('compact-mobile.png');await page.click('#market');await capture('stage2-compact-market.png');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);console.log('PASS compact mobile layout and no page errors');
  // Browser write failures and a separately updated snapshot must never partially complete a purchase.
  await page.click('#market');await page.click('#shop-copper-lamp');const savedBeforeFailure=JSON.stringify(await eco());
  await page.evaluate(()=>{window._originalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('Simulated storage quota failure')}});
  await page.click('#buy-item');assert.match(await page.locator('#panel .eco-message').innerText(),/No changes made/);assert.equal(JSON.stringify(await eco()),savedBeforeFailure);
  await page.evaluate(()=>{Storage.prototype.setItem=window._originalSetItem;delete window._originalSetItem});
  await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('wildkin'));s.economy=WildkinEconomy.transact(s.economy,{type:'buy',def:'copper-lamp'});localStorage.setItem('wildkin',JSON.stringify(s))});
  const otherTabSave=JSON.stringify(await eco());await page.click('#buy-item');assert.match(await page.locator('#panel .eco-message').innerText(),/Save changed/);assert.equal(JSON.stringify(await eco()),otherTabSave);
  await page.click('#home');assert.equal(await page.locator('#panel').isVisible(),false);assert.equal(await page.locator('#c').isVisible(),true);console.log('PASS failed storage writes, stale saved snapshot and return to same zone');
  const desktop=await browser.newPage({viewport:{width:1280,height:800}});const desktopErrors=[];desktop.on('pageerror',e=>desktopErrors.push(e.message));await desktop.goto('http://localhost:8000');await desktop.waitForFunction(()=>!document.querySelector('#status').textContent.includes('Loading'));
  // Import a 0.5/0.6-era save without Stage 1 fields.
  await desktop.evaluate(()=>localStorage.setItem('wildkin',JSON.stringify({zone:0,x:4,y:4,egg:true,hatched:false,chairs:[[5,5,1]],unrelatedLegacyField:'preserve'})));await desktop.reload();
  let migrated=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('wildkin')));assert.deepEqual(migrated.chairs,[[5,5,1]]);assert.equal(migrated.egg,true);assert.equal(migrated.unrelatedLegacyField,'preserve');assert.equal(migrated.profile.name,'Traveller');assert.deepEqual(migrated.collection,['founder-token']);await desktop.screenshot({path:'desktop-hub.png'});
  await desktop.click('#plaza');await desktop.waitForTimeout(200);await desktop.screenshot({path:'desktop-plaza.png'});assert.deepEqual(desktopErrors,[]);console.log('PASS desktop rendering and backwards-compatible legacy save');
  // Legacy Stage 1 save with achieved activities gets a one-time migration, enough for a unique item.
  await desktop.evaluate(()=>localStorage.setItem('wildkin',JSON.stringify({zone:2,x:4,y:6,egg:false,hatched:true,chairs:[[5,5,1]],profile:{name:'Legacy Resident',coat:3},collection:['founder-token'],unrelatedLegacyField:'preserve'})));await desktop.reload();
  assert.equal(await desktop.evaluate(()=>JSON.parse(localStorage.getItem('wildkin')).economy.balances.resident),305);
  await desktop.click('#market');await desktop.click('#shop-nocturne-relic');await desktop.click('#buy-item');
  assert.equal(await desktop.locator('#buy-item').innerText(),'Sold out');assert.equal(await desktop.locator('#buy-item').isDisabled(),true);let limited=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('wildkin')));assert.equal(limited.economy.items['nocturne-relic:1'].owner,'resident');assert.equal(limited.economy.issued['nocturne-relic'],1);assert.equal(limited.unrelatedLegacyField,'preserve');await desktop.screenshot({path:'stage2-sold-out.png'});
  await desktop.reload();assert.equal(await desktop.evaluate(()=>JSON.parse(localStorage.getItem('wildkin')).economy.issued['nocturne-relic']),1);
  assert.deepEqual(desktopErrors,[]);console.log('PASS unique edition sold-out enforcement and legacy save migration without duplicate issuance');
  console.log('Browser regression suite passed (14 groups)');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
