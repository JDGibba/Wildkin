/* Wildkin Stage 2. Pure deterministic reducer, intentionally local simulation.
 * No network, purchases, real players, real value or secure server claims.
 * A failed command never mutates its input. All inventory and balance changes
 * in a successful command are contained in one new versioned snapshot.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WildkinEconomy=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const PLAYER='resident', MERCHANTS=Object.freeze({mara:'Mara Vale',rowan:'Rowan Ash'}), ACCOUNTS=['resident','mara','rowan','escrow'];
const CATALOG=Object.freeze({
 'founder-token':Object.freeze({name:'Founders Token',rarity:'Commemorative',kind:'Medallion',cap:1,price:0,issuance:'legacy',tradeable:false,description:'A keepsake for the first residents.'}),
 'copper-lamp':Object.freeze({name:'Copper Lantern',rarity:'Common',kind:'Furniture',cap:null,price:30,issuance:'shop',tradeable:true,description:'A warm copper lantern forged in the plaza workshop.'}),
 'fern-vase':Object.freeze({name:'Verdigris Vase',rarity:'Uncommon',kind:'Furniture',cap:null,price:55,issuance:'shop',tradeable:true,description:'A ceramic vessel with a weathered green glaze.'}),
 'sable-figurine':Object.freeze({name:'Sable Figurine',rarity:'Rare',kind:'Sculpture',cap:25,price:90,issuance:'shop',tradeable:true,description:'Numbered blackstone figurine of a woodland kin.'}),
 'astral-clock':Object.freeze({name:'Astral Orrery',rarity:'Epic',kind:'Sculpture',cap:5,price:160,issuance:'shop',tradeable:true,description:'A brass celestial mechanism from the old observatory.'}),
 'nocturne-relic':Object.freeze({name:'Nocturne Relic',rarity:'Unique',kind:'Relic',cap:1,price:280,issuance:'shop',tradeable:true,description:'A singular obsidian and gold relic. No reissue in this simulation.'}),
 'dusk-egg':Object.freeze({name:'Duskling Egg',rarity:'Rare',kind:'Creature collectible',cap:10,price:100,issuance:'merchant',tradeable:true,description:'A numbered unhatched specimen. Collectible only for now; does not replace your active companion.'}),
 'guild-seal':Object.freeze({name:'Guild Seal',rarity:'Rare',kind:'Medallion',cap:10,price:80,issuance:'auction',tradeable:true,description:'A numbered seal from the old merchant guild.'})
});
const MILESTONES=Object.freeze({
 plaza:{label:'Visit Central Plaza',coins:35,xp:30}, discovery:{label:'Discover a woodland egg',coins:40,xp:40},
 hatch:{label:'Hatch your companion',coins:65,xp:60}, decor:{label:'Place furniture at home',coins:25,xp:25},
 style:{label:'Personalise your wardrobe',coins:20,xp:20}, purchase:{label:'Acquire a market collectible',coins:10,xp:30},
 trade:{label:'Complete a confirmed trade',coins:15,xp:45}, auction:{label:'Win a simulated auction',coins:15,xp:45}
});
const LEVELS=[{xp:0,title:'New resident'},{xp:60,title:'Neighbour'},{xp:140,title:'Collector'},{xp:240,title:'Established resident'},{xp:380,title:'Guild member'},{xp:600,title:'Plaza patron'}];
const MAX=1000000000, fail=(m)=>{throw Error(m)}, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const money=(v)=>Number.isSafeInteger(v)&&v>=0&&v<=MAX, copy=o=>JSON.parse(JSON.stringify(o));
function when(now){if(!Number.isSafeInteger(now)||now<0||now>8640000000000000)fail('Invalid simulation time.');return new Date(now).toISOString()}
function day(now){return when(now).slice(0,10)}
function entry(e,type,note,delta={},items=[],now=0){e.ledger.push({id:'tx-'+(e.ledger.length+1),type,note,delta,items:[...items],at:when(now)})}
function change(e,account,delta){if(!ACCOUNTS.includes(account)||!Number.isSafeInteger(delta)||!money(e.balances[account]+delta))fail('Insufficient or invalid balance.');e.balances[account]+=delta}
function mint(e,def,owner,now,origin){
 if(!own(CATALOG,def)||!ACCOUNTS.includes(owner)||owner==='escrow')fail('Invalid collectible.');
 const d=CATALOG[def],next=(e.issued[def]||0)+1;
 if(d.cap!==null&&next>d.cap)fail('This edition has sold out.');
 if(!money(next)||next===0)fail('Invalid edition count.');
 const id=def+':'+next;if(own(e.items,id))fail('Duplicate serial.');
 e.issued[def]=next;e.items[id]={id,def,serial:next,owner,history:[{owner,event:origin,at:when(now)}]};return id;
}
function move(e,id,from,to,event,now){
 const it=e.items[id];if(!it||it.owner!==from||!CATALOG[it.def].tradeable)fail('Collectible ownership changed or item cannot be traded.');
 it.owner=to;it.history.push({owner:to,event,at:when(now)});if(e.display===id&&to!==PLAYER)e.display=null;
}
function earn(e,key,now){if(e.claims[key])return false;const m=MILESTONES[key];if(!m)fail('Unknown milestone.');change(e,PLAYER,m.coins);e.xp+=m.xp;e.claims[key]=when(now);entry(e,'milestone',m.label,{resident:m.coins},[],now);return true}
function initialize(legacy={},now=Date.now()){
 const e={version:1,rev:0,balances:{resident:120,mara:400,rowan:400,escrow:0},issued:{},items:{},claims:{},daily:null,xp:0,display:null,offer:null,auction:null,ledger:[]};
 entry(e,'opening','Local simulation starting balances',{resident:120,mara:400,rowan:400},[],now);
 if(Array.isArray(legacy.collection)&&legacy.collection.includes('founder-token')){const id=mint(e,'founder-token',PLAYER,now,'Legacy migration');entry(e,'mint','Migrated existing commemorative collectible',{},[id],now)}
 const seeded=[mint(e,'fern-vase','mara',now,'Merchant opening stock'),mint(e,'dusk-egg','mara',now,'Merchant opening stock'),mint(e,'sable-figurine','rowan',now,'Merchant opening stock'),mint(e,'astral-clock','rowan',now,'Merchant opening stock')];
 const auctionItem=mint(e,'guild-seal','rowan',now,'Auction opening stock');seeded.push(auctionItem);entry(e,'mint','Simulated merchant opening stock',{},seeded,now);
 e.auction={id:'guild-auction-1',item:auctionItem,seller:'rowan',minBid:40,reserve:80,bid:0,status:'open'};
 assertState(e);return e;
}
function assertState(e){
 if(!e||e.version!==1||!money(e.rev)||!money(e.xp)||!e.balances||!e.items||!e.issued||!e.claims||!Array.isArray(e.ledger))fail('Invalid economy snapshot; no changes made.');
 for(const a of ACCOUNTS)if(!money(e.balances[a]))fail('Invalid balance.');
 if(Object.keys(e.balances).some(k=>!ACCOUNTS.includes(k)))fail('Unknown account.');
 let counts={};const ledgerIds=new Set(),totals=Object.fromEntries(ACCOUNTS.map(a=>[a,0]));
 for(const [id,it] of Object.entries(e.items)){
  const d=CATALOG[it.def];if(!d||it.id!==id||id!==it.def+':'+it.serial||!money(it.serial)||it.serial<1||!ACCOUNTS.includes(it.owner)||it.owner==='escrow'||!Array.isArray(it.history)||!it.history.length||it.history.at(-1).owner!==it.owner)fail('Invalid collectible record.');
  if(!money(e.issued[it.def])||it.serial>e.issued[it.def]||(d.cap!==null&&it.serial>d.cap))fail('Invalid edition serial.');
  counts[it.def]=(counts[it.def]||0)+1;
 }
 for(const [def,n] of Object.entries(e.issued)){const d=CATALOG[def];if(!d||!money(n)||n!==counts[def]||(d.cap!==null&&n>d.cap))fail('Edition supply mismatch.')}
 for(const tx of e.ledger){if(!tx||typeof tx.id!=='string'||ledgerIds.has(tx.id)||!tx.delta||!Array.isArray(tx.items)||tx.items.some(id=>!own(e.items,id)))fail('Invalid ledger entry.');ledgerIds.add(tx.id);for(const [a,n] of Object.entries(tx.delta)){if(!ACCOUNTS.includes(a)||!Number.isSafeInteger(n))fail('Invalid ledger movement.');totals[a]+=n}}
 for(const a of ACCOUNTS)if(totals[a]!==e.balances[a])fail('Balance does not reconcile with ledger.');
 if(e.display!==null&&e.items[e.display]?.owner!==PLAYER)fail('Displayed collectible is not owned.');
 const a=e.auction;if(!a||!['open','sold','unsold'].includes(a.status)||!own(MERCHANTS,a.seller)||!e.items[a.item]||!money(a.minBid)||!money(a.reserve)||!money(a.bid)||a.reserve<a.minBid)fail('Invalid auction.');
 if(a.status==='open'&&e.items[a.item].owner!==a.seller)fail('Listed auction item unavailable.');
 if(e.balances.escrow!==(a.status==='open'?a.bid:0))fail('Auction escrow mismatch.');
 if(e.offer&&(!['draft','reviewed','completed','cancelled'].includes(e.offer.status)||typeof e.offer.id!=='string'||!e.offer.terms||!money(e.offer.expectedRev)))fail('Invalid offer.');
 return true;
}
const inventory=(e,owner=PLAYER)=>Object.values(e.items).filter(it=>it.owner===owner);
const listed=(e,id)=>e.auction.status==='open'&&e.auction.item===id;
const eligible=(e,owner)=>inventory(e,owner).filter(i=>CATALOG[i.def].tradeable&&!listed(e,i.id));
const available=(e,def)=>!own(CATALOG,def)?0:CATALOG[def].cap===null?null:CATALOG[def].cap-(e.issued[def]||0);
const value=(e,id)=>id?CATALOG[e.items[id]?.def]?.price||0:0;
function level(e){let i=0;while(i+1<LEVELS.length&&e.xp>=LEVELS[i+1].xp)i++;return {number:i+1,title:LEVELS[i].title,xp:e.xp,next:LEVELS[i+1]?.xp??null,base:LEVELS[i].xp}}
function terms(c){if(!own(MERCHANTS,c.partner))fail('Choose a simulated merchant.');const t={partner:c.partner,giveItem:c.giveItem||null,takeItem:c.takeItem||null,giveCoins:c.giveCoins,takeCoins:c.takeCoins};
 if(!money(t.giveCoins)||!money(t.takeCoins)||t.giveCoins>0&&t.takeCoins>0||t.giveItem!==null&&typeof t.giveItem!=='string'||t.takeItem!==null&&typeof t.takeItem!=='string')fail('Use valid whole credits on only one side.');
 if((!t.giveItem&&!t.giveCoins)||(!t.takeItem&&!t.takeCoins)||t.giveItem&&t.giveItem===t.takeItem)fail('Both sides must offer something distinct.');return t;
}
const fingerprint=t=>JSON.stringify([t.partner,t.giveItem,t.takeItem,t.giveCoins,t.takeCoins]);
function checkOffer(e,t){
 terms(t);
 for(const [id,owner] of [[t.giveItem,PLAYER],[t.takeItem,t.partner]])if(id&&(!e.items[id]||e.items[id].owner!==owner||!CATALOG[e.items[id].def].tradeable||listed(e,id)))fail('Ownership changed, item is bound or listed at auction.');
 if(e.balances.resident<t.giveCoins||e.balances[t.partner]<t.takeCoins)fail('Insufficient available credits.');
}
function offerFresh(e,c,status){
 const o=e.offer;if(!o||o.id!==c.id||o.status!==status)fail('Offer already closed or no longer available.');
 if(o.expectedRev!==e.rev||o.fingerprint!==fingerprint(o.terms)||c.fingerprint!==o.fingerprint)fail('Offer changed or expired. Cancel and create a new offer.');
 checkOffer(e,o.terms);return o;
}
function transact(snapshot,c,now=Date.now()){
 assertState(snapshot);when(now);if(!c||typeof c.type!=='string')fail('Invalid command.');
 const e=copy(snapshot),nextRev=e.rev+1;
 switch(c.type){
 case 'sync':{
  let changed=false;for(const key of ['plaza','discovery','hatch','decor','style'])if(c.facts?.[key]===true)changed=earn(e,key,now)||changed;
  if(!changed)return snapshot;break;
 }
 case 'daily':{
  const today=day(now);if(e.daily&&today<=e.daily)fail('Today’s optional gift has already been claimed.');e.daily=today;change(e,PLAYER,25);entry(e,'daily','Daily plaza gift · 25 earned credits',{resident:25},[],now);break;
 }
 case 'buy':{
  const d=CATALOG[c.def];if(!d||d.issuance!=='shop')fail('Not offered in the shop.');if(available(e,c.def)===0)fail('This edition has sold out.');
  change(e,PLAYER,-d.price);const id=mint(e,c.def,PLAYER,now,'Market purchase');entry(e,'purchase',d.name,{resident:-d.price},[id],now);earn(e,'purchase',now);break;
 }
 case 'display':{
  if(c.id!==null&&e.items[c.id]?.owner!==PLAYER)fail('You can only display a collectible you own.');
  if(e.display===c.id)return snapshot;e.display=c.id;entry(e,'display',c.id?'Displayed '+CATALOG[e.items[c.id].def].name:'Cleared display',{},c.id?[c.id]:[],now);break;
 }
 case 'offer':{
  if(e.offer&&['draft','reviewed'].includes(e.offer.status))fail('Cancel the existing offer first.');
  const t=terms(c);checkOffer(e,t);e.offer={id:'trade-'+nextRev,status:'draft',terms:t,fingerprint:fingerprint(t),expectedRev:nextRev};entry(e,'offer','Drafted an immutable simulated offer',{},[t.giveItem,t.takeItem].filter(Boolean),now);break;
 }
 case 'review':{
  const o=offerFresh(e,c,'draft'),t=o.terms;if(value(e,t.giveItem)+t.giveCoins<value(e,t.takeItem)+t.takeCoins)fail('Merchant declined: your side is below the disclosed catalogue reference value.');
  o.status='reviewed';o.expectedRev=nextRev;entry(e,'review',MERCHANTS[t.partner]+' accepted exact offer terms',{},[t.giveItem,t.takeItem].filter(Boolean),now);break;
 }
 case 'confirm':{
  const o=offerFresh(e,c,'reviewed'),t=o.terms,delta=t.takeCoins-t.giveCoins;
  change(e,PLAYER,delta);change(e,t.partner,-delta);
  if(t.giveItem)move(e,t.giveItem,PLAYER,t.partner,o.id,now);
  if(t.takeItem)move(e,t.takeItem,t.partner,PLAYER,o.id,now);
  o.status='completed';o.expectedRev=nextRev;entry(e,'trade','Confirmed exchange with '+MERCHANTS[t.partner],{resident:delta,[t.partner]:-delta},[t.giveItem,t.takeItem].filter(Boolean),now);earn(e,'trade',now);break;
 }
 case 'cancel':{
  if(!e.offer||e.offer.id!==c.id||!['draft','reviewed'].includes(e.offer.status))fail('No active offer to cancel.');e.offer.status='cancelled';e.offer.expectedRev=nextRev;entry(e,'cancel','Cancelled simulated offer',{},[],now);break;
 }
 case 'bid':{
  const a=e.auction;if(a.status!=='open'||!money(c.amount)||c.amount<a.minBid||c.amount<=a.bid)fail('Enter a valid higher bid for this open auction.');
  const amount=c.amount-a.bid;change(e,PLAYER,-amount);change(e,'escrow',amount);a.bid=c.amount;entry(e,'bid','Credits reserved in local auction escrow',{resident:-amount,escrow:amount},[a.item],now);break;
 }
 case 'cancelBid':{
  const a=e.auction;if(a.status!=='open'||!a.bid)fail('No reserved bid.');const n=a.bid;change(e,'escrow',-n);change(e,PLAYER,n);a.bid=0;entry(e,'refund','Cancelled bid; reserved credits returned',{resident:n,escrow:-n},[a.item],now);break;
 }
 case 'settle':{
  const a=e.auction;if(a.status!=='open'||!a.bid)fail('Place a bid before closing the simulated auction.');
  const n=a.bid;change(e,'escrow',-n);
  if(n>=a.reserve){change(e,a.seller,n);move(e,a.item,a.seller,PLAYER,a.id,now);a.status='sold';entry(e,'auction','Auction won and ownership transferred',{escrow:-n,[a.seller]:n},[a.item],now);earn(e,'auction',now)}
  else{change(e,PLAYER,n);a.status='unsold';entry(e,'refund','Reserve not met; auction closed with full refund',{resident:n,escrow:-n},[a.item],now)}break;
 }
 default:fail('Unknown economy action.');
 }
 e.rev=nextRev;assertState(e);return e;
}
return Object.freeze({CATALOG,MERCHANTS,MILESTONES,PLAYER,initialize,assertState,transact,inventory,eligible,available,value,level,fingerprint,day});
});
