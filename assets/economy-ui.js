/* Original collectible icons and Stage 2 interface. All market actions call the pure reducer. */
(function(root){
'use strict';
const E=root.WildkinEconomy,cache=new Map();
function art(def){
 if(cache.has(def))return cache.get(def);
 const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');
 const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const p=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
 const oval=(x,y,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()};
 oval(24,39,18,5,'#14282a');
 switch(def){
 case 'copper-lamp':
  p([[12,35],[24,29],[36,35],[24,41]],'#503e30');p([[12,32],[24,26],[36,32],[24,38]],'#aa8051');
  r(13,15,23,16,'#614832');r(15,16,18,14,'#e3ad62');r(17,18,5,10,'#fae1a1');r(26,18,4,12,'#bf7540');
  r(13,13,23,3,'#b08a55');r(14,15,3,17,'#5b4933');r(33,15,3,17,'#684c36');
  p([[10,13],[24,5],[39,13],[24,19]],'#8c6942');p([[10,13],[24,5],[24,16]],'#d4ae70');r(23,2,3,5,'#d1ab6e');r(13,32,22,3,'#d2a167');break;
 case 'fern-vase':
  oval(24,32,13,8,'#365b55');p([[17,12],[31,12],[35,23],[37,31],[31,36],[17,36],[11,31],[13,23]],'#416f67');
  p([[17,13],[23,14],[22,34],[16,33],[13,29]],'#83a69a');p([[30,13],[34,25],[35,31],[30,35],[27,32]],'#2c4d4a');
  oval(24,10,9,3,'#a5b9a0');oval(24,9,7,2,'#2b4943');r(17,23,15,2,'#b6a879');r(15,27,18,2,'#8f9f83');break;
 case 'sable-figurine':
  p([[8,35],[23,28],[39,35],[24,42]],'#374047');p([[8,32],[23,25],[39,32],[24,39]],'#8c8473');
  p([[10,22],[15,19],[22,21],[29,16],[34,9],[37,6],[38,14],[42,19],[38,23],[32,22],[29,31],[25,32],[23,25],[18,25],[15,31],[11,30],[14,23]],'#2a3439');
  p([[15,19],[22,21],[29,16],[34,9],[35,16],[31,21],[24,24],[18,23]],'#71848a');r(35,16,2,2,'#dbc68f');r(19,32,10,2,'#c6b587');break;
 case 'astral-clock':
  p([[10,35],[24,29],[39,35],[24,42]],'#705937');p([[10,33],[24,27],[39,33],[24,39]],'#d0aa69');r(22,20,4,12,'#b99560');
  g.strokeStyle='#b89c67';g.lineWidth=3;g.beginPath();g.ellipse(24,18,15,9,-.55,0,Math.PI*2);g.stroke();g.strokeStyle='#719a97';g.lineWidth=2;g.beginPath();g.ellipse(24,16,7,15,.65,0,Math.PI*2);g.stroke();
  oval(24,17,5,5,'#d8b477');oval(22,15,2,2,'#f1dfb4');oval(35,8,3,3,'#a2beba');oval(12,23,3,3,'#dabf7c');break;
 case 'nocturne-relic':
  p([[10,34],[24,28],[38,34],[24,41]],'#655139');p([[12,31],[24,25],[36,31],[24,37]],'#bf9c5f');
  p([[24,3],[35,17],[29,33],[24,35],[15,28],[12,16]],'#292c42');p([[24,3],[24,35],[12,16]],'#546173');p([[24,6],[22,19],[17,16]],'#99b4c0');p([[24,3],[35,17],[24,21]],'#765b86');p([[24,32],[35,17],[29,33]],'#161e32');r(31,11,2,2,'#e5c771');r(11,12,2,2,'#e5c771');break;
 case 'dusk-egg':
  p([[24,4],[31,9],[36,17],[39,28],[34,35],[24,39],[14,35],[10,27],[13,18],[18,9]],'#344c60');
  p([[24,4],[24,37],[14,35],[10,27],[13,18],[18,9]],'#829da5');
  p([[22,7],[17,15],[15,24],[22,19],[26,11]],'#c0d0c7');r(29,19,4,3,'#c4ab70');r(21,26,3,3,'#d2b87c');r(14,21,2,2,'#e2d5a7');r(31,29,2,2,'#aa9d79');break;
 default:
  oval(24,24,17,17,'#634c37');oval(24,21,17,17,'#b28a50');oval(24,21,14,14,'#6c563e');oval(24,21,11,11,def==='guild-seal'?'#52706d':'#a4824f');
  p([[24,9],[27,18],[36,21],[27,24],[24,33],[21,24],[12,21],[21,18]],'#e4c381');r(23,15,2,12,'#f1d8a3');break;
 }
 cache.set(def,c);return c;
}
function install(api){
 const {panel,openPanel,line,action,getState,act,getError}=api;
 const state=()=>getState(), e=()=>state().economy;
 const $=(sel)=>document.querySelector(sel);
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const button=(parent,label,fn,id)=>{const b=make('button','eco-button',label);if(id)b.id=id;b.onclick=fn;parent.append(b);return b};
 const msg=(text,error=false)=>{panel.querySelector('.eco-message')?.remove();const el=make('p','eco-message'+(error?' error':''),text);el.setAttribute('role',error?'alert':'status');panel.prepend(el);panel.scrollTop=0};
 const run=(command,render,success)=>{try{act(command);render();if(success)msg(success)}catch(err){msg(err.message||'Action failed. No changes made.',true)}};
 const heading=(title,screen=true)=>{openPanel(title);panel.classList.add('economy-panel');if(screen){panel.classList.add('economy-screen');const header=make('div','eco-head');header.append(panel.querySelector('h3'));button(header,'Close',()=>panel.hidden=true,'close-economy');panel.prepend(header)}if(getError()){line('Economy unavailable: '+getError());line('Your existing save has not been reset.');return false}line('Local simulation · earned credits only · no real players or money');return true};
 const tabs=(selected)=>{const el=make('div','eco-tabs');for(const [key,label,fn] of [['store','Store',shop],['trade','Trade',trade],['auction','Auction',auction],['ledger','Ledger',ledger]]){const b=button(el,label,fn,'market-'+key);b.classList.toggle('active',key===selected)}panel.append(el)};
 const balance=()=>{const div=make('div','eco-balance');div.append(make('span','','Available credits'),make('strong','',''+e().balances.resident+' cr'));if(e().balances.escrow)div.append(make('small','','Reserved at auction: '+e().balances.escrow));panel.append(div)};
 const rarity=(d)=>make('span','eco-rarity rarity-'+d.rarity.toLowerCase(),d.rarity);
 const image=(def)=>{const c=make('canvas','eco-icon');c.width=c.height=48;c.setAttribute('aria-label',E.CATALOG[def].name);c.getContext('2d').drawImage(art(def),0,0);return c};
 const card=(def,subtitle,click,label,id)=>{const d=E.CATALOG[def],el=make('div','eco-card'),body=make('div','eco-card-text');body.append(make('strong','',d.name),rarity(d),make('small','',subtitle));el.append(image(def),body);if(click)button(el,label,click,id);panel.append(el);return el};
 const supply=(def)=>{const d=E.CATALOG[def],n=e().issued[def]||0;return d.cap===null?'Open edition · '+n+' issued':n+' / '+d.cap+' issued in this simulation'};
 const titleFor=(id)=>id?E.CATALOG[e().items[id]?.def]?.name+' #'+e().items[id]?.serial:'None';
 function shop(){
  if(!heading('Central Exchange'))return;tabs('store');balance();line('Fixed-price collectibles. Numbered stock is shared only within this local simulation.');
  for(const [def,d] of Object.entries(E.CATALOG))if(d.issuance==='shop'){
   const left=E.available(e(),def),b=card(def,supply(def)+' · '+d.price+' cr',()=>shopDetail(def),'Inspect','shop-'+def);
   if(left===0)b.classList.add('sold-out');
  }
 }
 function shopDetail(def){
  if(!heading(E.CATALOG[def].name))return;const d=E.CATALOG[def],left=E.available(e(),def);card(def,supply(def)+' · '+d.kind);line(d.description);line(left===null?'Open edition. No fixed supply cap.':left+' remaining · guaranteed numbered edition; no reissues in this simulation.');line('Price: '+d.price+' earned credits.');
  balance();const b=button(panel,left===0?'Sold out':'Acquire for '+d.price+' cr',()=>run({type:'buy',def},shopDetail.bind(null,def),'Purchased. A new serial is in your collection.'),'buy-item');b.disabled=left===0||e().balances.resident<d.price;action('Back to store',shop);
 }
 function collection(){
  if(!heading('Collection',false))return;balance();line('Furniture: '+state().chairs.length+' placed chairs · Eggs: '+Number(state().egg));
  for(const it of E.inventory(e())){
   const d=E.CATALOG[it.def];
   // Preserve accessible Stage 1 label for the migrated founder token.
   const cardEl=card(it.def,'Serial #'+it.serial+' · '+(e().display===it.id?'On display':d.kind),()=>inspect(it.id),d.name+' · '+d.rarity,'item-'+it.def+'-'+it.serial);
   cardEl.querySelector('button').classList.add('collection-inspect');
  }
  api.legacyItems();action('Done',()=>panel.hidden=true);
 }
 function inspect(id){
  const it=e().items[id];if(!it||it.owner!==E.PLAYER){collection();msg('That collectible is no longer owned.',true);return}
  const d=E.CATALOG[it.def];if(!heading(d.name,false))return;card(it.def,'Serial #'+it.serial+' · '+d.kind);line(d.description);line('Owner: '+state().profile.name);line('Local prototype · '+supply(it.def));line(d.tradeable?'Tradeable · catalogue reference '+d.price+' cr':'Account-bound keepsake');
  if(e().display===id)button(panel,'Remove from home display',()=>run({type:'display',id:null},()=>inspect(id),'Display cleared.'),'display-item');
  else button(panel,'Display at home',()=>run({type:'display',id},()=>inspect(id),'Collectible is now displayed at your loft.'),'display-item');
  panel.append(make('h4','','Provenance'));
  for(const event of it.history.slice().reverse().slice(0,8))line(event.event+' · '+(event.owner===E.PLAYER?'You':E.MERCHANTS[event.owner]||event.owner)+' · '+event.at.slice(0,10));
  action('Back to collection',collection);
 }
 function selectRow(label,id,options,parent=panel){const l=make('label','eco-field',label);const s=make('select');s.id=id;for(const [v,t] of options){const o=make('option','',t);o.value=v;s.append(o)}l.append(s);parent.append(l);return s}
 function creditsRow(label,id,parent=panel){const l=make('label','eco-field',label),n=make('input');n.id=id;n.type='number';n.inputMode='numeric';n.min='0';n.step='1';n.value='0';l.append(n);parent.append(l);return n}
 function whole(input){if(!/^\d+$/.test(input.value))throw Error('Enter whole non-negative credits.');return Number(input.value)}
 function summary(t){
  const grid=make('div','trade-summary');for(const [label,item,coins] of [['You give',t.giveItem,t.giveCoins],['You receive',t.takeItem,t.takeCoins]]){
   const side=make('div','trade-side');side.append(make('strong','',label));if(item){side.append(image(e().items[item].def),make('span','',titleFor(item)))}else side.append(make('span','','No collectible'));side.append(make('b','',coins+' cr'),make('small','','Catalogue reference: '+(E.value(e(),item)+coins)+' cr'));grid.append(side)
  }panel.append(grid);
 }
 function trade(){
  if(!heading('Simulated trade desk'))return;tabs('trade');balance();const o=e().offer;
  if(o&&['draft','reviewed'].includes(o.status)){
   line('Merchant: '+E.MERCHANTS[o.terms.partner]+' (simulated)');summary(o.terms);
   const stale=o.expectedRev!==e().rev;
   line(stale?'Offer expired after an economy change. Cancel and create a new offer.':o.status==='draft'?'Review this fixed offer with the simulated merchant.':'The merchant accepted these exact terms. Review both sides and confirm to complete the atomic transfer.');
   if(o.status==='draft'&&!stale)button(panel,'Request merchant review',()=>run({type:'review',id:o.id,fingerprint:o.fingerprint},trade,'Merchant accepted.'),'review-trade');
   if(o.status==='reviewed'&&!stale){
    const t=o.terms;line('Final confirmation: '+titleFor(t.giveItem)+' + '+t.giveCoins+' cr → '+titleFor(t.takeItem)+' + '+t.takeCoins+' cr.');
    if(E.value(e(),t.giveItem)+t.giveCoins>E.value(e(),t.takeItem)+t.takeCoins)line('Note: your side exceeds the disclosed reference value. Confirm only if you intend to overpay.');
    button(panel,'Confirm exact exchange',()=>run({type:'confirm',id:o.id,fingerprint:o.fingerprint},trade,'Trade complete. Credits and ownership transferred together.'),'confirm-trade');
   }
   button(panel,'Cancel offer',()=>run({type:'cancel',id:o.id},trade,'Offer cancelled. Nothing transferred.'),'cancel-trade');return;
  }
  if(o?.status==='completed')line('Last offer completed. See the ledger for its receipt.');
  line('Choose a merchant, then select the exact serials and credits on both sides. Merchants accept offers at or above disclosed catalogue reference value.');
  const partner=selectRow('Simulated merchant','trade-partner',Object.entries(E.MERCHANTS));
  const give=selectRow('Your collectible','trade-give-item',[['','None'],...E.eligible(e()).map(i=>[i.id,titleFor(i.id)+' · '+E.value(e(),i.id)+' cr'])]);
  const take=selectRow('Merchant collectible','trade-take-item',[]);
  const fill=()=>{take.replaceChildren();for(const [v,t] of [['','None'],...E.eligible(e(),partner.value).map(i=>[i.id,titleFor(i.id)+' · '+E.value(e(),i.id)+' cr'])]){const option=make('option','',t);option.value=v;take.append(option)}};
  fill();partner.onchange=fill;
  const giveCoins=creditsRow('Credits you give','trade-give-coins'),takeCoins=creditsRow('Credits you receive','trade-take-coins');
  button(panel,'Create fixed offer',()=>{try{run({type:'offer',partner:partner.value,giveItem:give.value,takeItem:take.value,giveCoins:whole(giveCoins),takeCoins:whole(takeCoins)},trade,'Offer created. Nothing transferred yet.')}catch(err){msg(err.message,true)}},'create-trade');
 }
 function auction(){
  if(!heading('Simulated guild auction'))return;tabs('auction');balance();const a=e().auction,it=e().items[a.item];card(it.def,'Serial #'+it.serial+' · '+supply(it.def));line('Seller: '+E.MERCHANTS[a.seller]+' (simulated).');line('Public reserve: '+a.reserve+' cr · opening bid: '+a.minBid+' cr.');
  if(a.status!=='open'){line(a.status==='sold'?'Auction closed · you won this collectible.':'Auction closed · reserve not met; all reserved credits returned.');return}
  line('This is a single deterministic practice auction. Close the round yourself. Credits are held separately until settlement; no real money, chance or wagering.');line('Your reserved bid: '+a.bid+' cr');
  const n=creditsRow('Bid total','auction-bid');n.value=String(a.bid?Math.max(a.bid+10,a.reserve):a.reserve);
  button(panel,'Reserve bid',()=>{try{run({type:'bid',amount:whole(n)},auction,'Bid reserved. It cannot be spent elsewhere.')}catch(err){msg(err.message,true)}},'place-bid');
  if(a.bid){button(panel,'Cancel and refund bid',()=>run({type:'cancelBid'},auction,'Reserved credits returned.'),'refund-bid');button(panel,'Close simulated round',()=>run({type:'settle'},auction,'Round settled. See the ownership and ledger details.'),'settle-auction')}
 }
 function ledger(){
  if(!heading('Transaction ledger'))return;tabs('ledger');balance();line('Every local balance change is reconciled against this ledger. Latest first.');
  for(const tx of e().ledger.slice().reverse().slice(0,30)){const row=make('div','eco-ledger-row');const amount=tx.delta.resident||0;row.append(make('strong','',tx.note),make('span',amount>0?'credit-positive':'',amount>0?'+'+amount+' cr':amount<0?amount+' cr':'—'),make('small','',tx.id+' · '+tx.type+' · '+tx.at.slice(0,10)+(tx.items.length?' · '+tx.items.join(', '):'')));panel.append(row)}
 }
 function journey(){
  if(!heading('Resident journey'))return;const l=E.level(e()),bar=make('progress','eco-progress');bar.max=l.next===null?1:l.next-l.base;bar.value=l.next===null?1:l.xp-l.base;panel.append(make('h4','','Level '+l.number+' · '+l.title),bar);line(l.xp+' XP'+(l.next===null?' · highest current rank':' · next rank at '+l.next+' XP'));balance();
  const claimed=e().daily&&E.day(Date.now())<=e().daily;const b=button(panel,claimed?'Today’s gift claimed':'Claim optional daily gift · 25 cr',()=>run({type:'daily'},journey,'Daily gift claimed.'),'daily-gift');b.disabled=!!claimed;line('No streaks or penalties for missing a day. Resets at 00:00 UTC.');
  panel.append(make('h4','','Discover and progress'));
  for(const [key,m] of Object.entries(E.MILESTONES)){const row=make('div','eco-milestone');row.append(make('strong','',m.label),make('small','',e().claims[key]?'Completed':m.coins+' cr · '+m.xp+' XP'));panel.append(row)}
  action('Done',()=>panel.hidden=true);
 }
 $('#market').onclick=shop;$('#journey').onclick=journey;
 return {collection,inspect,shop,trade,auction,journey,ledger};
}
root.WildkinEconomyUI=Object.freeze({art,install});
})(window);
