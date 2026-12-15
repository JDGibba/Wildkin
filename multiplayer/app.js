'use strict';
(()=>{
const $=id=>document.getElementById(id),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
let sessionGeneration=0;const inFlight=new WeakSet();let me=null,world={players:[],messages:[]},trades=[],catalog=[],view='plaza',partner=null,residentId=null,reportId=null,poll=null,noticeTimer=null,polling=false,walkGeneration=0,reportSignature='',tradeSignature='',peopleSignature='',marketSignature='',purchasePending=new Map();
const API='/api/v1', status=(text,error=false)=>{$('auth-status').textContent=text;$('auth-status').className=error?'error':''};
function notify(text,error=false){const n=$('notice');n.textContent=text;n.className=error?'error':'';n.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.hidden=true,4500)}
async function api(route,body){
 const response=await fetch(API+route,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 let value;try{value=await response.json()}catch{const err=Error('Local multiplayer server unavailable. Start the isolated Node server first.');err.status=response.status;throw err}
 if(!response.ok){const err=Error(value.error||'Request failed.');err.status=response.status;throw err}return value;
}
const button=(parent,label,fn,id)=>{const b=make('button','',label);if(id)b.id=id;b.type='button';b.onclick=fn;parent.append(b);return b};
const option=(value,label)=>{const o=make('option','',label);o.value=value;return o};
function select(el,options,prefer=el.value){el.replaceChildren(...options.map(([v,l])=>option(v,l)));if(options.some(([v])=>String(v)===String(prefer)))el.value=String(prefer)}
function icon(def){const c=make('canvas','item-icon');c.width=c.height=48;c.getContext('2d').drawImage(WildkinEconomyUI.art(def),0,0);return c}
const nameItem=i=>i?i.name+' #'+i.serial:'No collectible', money=n=>n+' cr';
function itemCard(parent,item,subtitle,actionLabel,action,actionId){const card=make('div','item-card'),detail=make('div','item-info');detail.append(make('strong','',item.name),make('span','rarity rarity-'+item.rarity.toLowerCase(),item.rarity),make('small','',subtitle));card.append(icon(item.def),detail);if(actionLabel)button(card,actionLabel,action,actionId);parent.append(card);return card}
function run(fn,success){return async event=>{if(event?.preventDefault)event.preventDefault();const b=event?.currentTarget;if(b&&inFlight.has(b))return;if(b)inFlight.add(b);const disable=b?.tagName==='BUTTON';if(disable)b.disabled=true;try{await fn();if(success)notify(success)}catch(err){if(err.status===401){signOutLocal('Session ended. Sign in again.');return}notify(err.message,true)}finally{if(b)inFlight.delete(b);if(disable&&b.isConnected)b.disabled=b.id==='daily-gift'?!!me?.dailyClaimed:false}}}
function stopPoll(){clearInterval(poll);poll=null;walkGeneration++}
function signOutLocal(message=''){sessionGeneration++;stopPoll();me=null;world={players:[],messages:[]};trades=[];partner=null;residentId=null;reportId=null;reportSignature=tradeSignature=peopleSignature=marketSignature='';purchasePending.clear();$('game').hidden=true;$('game-nav').hidden=true;$('auth-screen').hidden=false;$('logout').hidden=true;$('account-label').hidden=true;$('wallet').hidden=true;$('password').value='';status(message)}
function updateHead(){if(!me)return;$('account-label').textContent=me.player.username;$('wallet').textContent=money(me.player.balance);for(const id of ['market-balance','trade-balance','inventory-balance'])$(id).textContent=money(me.player.balance)}
async function signIn(register){
 const form=$('auth-form');if(!form.reportValidity())return;
 $('login').disabled=$('register').disabled=true;status(register?'Creating local resident…':'Signing in…');
 try{await api(register?'/register':'/login',{username:$('username').value.trim(),password:$('password').value});$('password').value='';await enter()}catch(e){status(e.message,true)}finally{$('login').disabled=$('register').disabled=false}
}
$('auth-form').addEventListener('submit',e=>{e.preventDefault();signIn(false)});$('register').onclick=()=>signIn(true);
$('logout').onclick=run(async()=>{await api('/logout',{});signOutLocal('Signed out. Your shared-world progress is saved.')});
async function enter(){
 sessionGeneration++;me=await api('/me');$('auth-screen').hidden=true;$('game').hidden=false;$('game-nav').hidden=false;$('logout').hidden=false;$('account-label').hidden=false;$('wallet').hidden=false;updateHead();show('plaza');await refresh(true);stopPoll();poll=setInterval(()=>refresh(false),2200)
}
async function refresh(force=false){
 if(!me)return;if(polling){if(force){while(polling&&me)await new Promise(r=>setTimeout(r,30));if(me)return refresh(false)}return}polling=true;const generation=sessionGeneration;try{
  const [m,w,t]=await Promise.all([api('/me'),api('/world'),api('/trades')]);if(!me||generation!==sessionGeneration)return;
  const changed=JSON.stringify(m)!==JSON.stringify(me);me=m;world=w;trades=t;updateHead();$('connection').textContent='Local world';renderPeople(force);
  if(view==='chat')renderChat(force);
  if(view==='trade'){renderTradeList(force);updatePartnerOptions();if(changed)updateGive()}
  if(view==='inventory'&&(force||changed))renderInventory();
  if(view==='market'&&(force||changed)){catalog=await api('/catalog');renderMarket(true)}
 }catch(err){if(err.status===401)signOutLocal('Session ended. Sign in again.');else $('connection').textContent='Reconnecting…'}finally{polling=false}
}
function show(v){
 if(!me)return;view=v;walkGeneration++;for(const p of document.querySelectorAll('#game .pane'))p.hidden=p.id!==v+'-pane';for(const b of document.querySelectorAll('#game-nav button'))b.classList.toggle('active',b.dataset.view===v);
 if(v==='plaza')renderPeople(true);if(v==='chat')renderChat(true);
 if(v==='market')loadMarket();
 if(v==='trade'){updatePartnerOptions();updateGive();renderTradeList(true)}
 if(v==='inventory')renderInventory();
 if(v==='profile')loadProfile();
}
for(const b of document.querySelectorAll('#game-nav button'))b.onclick=()=>show(b.dataset.view);
$('refresh-world').onclick=run(()=>refresh(true));$('resident-back').onclick=()=>show('plaza');
function renderPeople(force){
 const sig=JSON.stringify(world.players.map(p=>[p.id,p.username]));if(!force&&sig===peopleSignature)return;peopleSignature=sig;
 $('presence-count').textContent=world.players.length+' online resident'+(world.players.length===1?'':'s');const root=$('residents');root.replaceChildren();
 for(const r of world.players){const b=button(root,r.username,()=>r.id===me.player.id?show('profile'):viewResident(r.id),'resident-'+r.id);b.className='resident-chip';b.append(make('small','',r.id===me.player.id?'You':'Online'))}
}
async function viewResident(target){
 try{const p=await api('/players/'+target);residentId=p.id;show('resident');$('resident-name').textContent=p.username;const root=$('resident-profile');root.replaceChildren();root.append(make('p','muted',p.online?'Online in Central Plaza':'Offline'),make('h2','','Showcase'));
 if(p.showcase)itemCard(root,p.showcase,nameItem(p.showcase));else root.append(make('p','muted','No public showcase.'));
 root.append(make('h2','','Tradeable collection'));if(!p.shareInventory)root.append(make('p','muted','Private inventory.'));else if(!p.inventory.length)root.append(make('p','muted','Nothing tradeable.'));
 else for(const i of p.inventory)itemCard(root,i,nameItem(i));
 button(root,'Compose trade',async()=>{show('trade');$('trade-partner').value=String(target);await loadPartner()});
 button(root,'Block resident',run(async()=>{await api('/block',{playerId:target,blocked:true});partner=null;await refresh(true);show('plaza')},'Resident blocked.'),'block-resident');
 }catch(err){notify(err.message,true)}
}
function renderChat(force){
 const sig=JSON.stringify(world.messages);if(!force&&sig===reportSignature)return;reportSignature=sig;const root=$('messages');root.replaceChildren();
 if(!world.messages.length)root.append(make('p','muted','No messages yet. Say hello.'));
 for(const m of world.messages){const el=make('article','message');el.dataset.messageId=m.id;el.append(make('strong','',m.username+(m.playerId===me.player.id?' · you':'')));
  if(m.playerId!==me.player.id){const b=button(el,'Report',()=>{reportId=m.id;$('report-label').textContent='Report message by '+m.username;$('report-form').hidden=false},'report-'+m.id);b.className='report'}
  el.append(make('p','',m.message));root.append(el)
 }root.scrollTop=root.scrollHeight
}
$('chat-form').onsubmit=run(async()=>{const i=$('chat-message');await api('/chat',{message:i.value});i.value='';await refresh(true)},'Message sent.');
$('cancel-report').onclick=()=>{$('report-form').hidden=true;reportId=null};
$('report-form').onsubmit=run(async()=>{if(!reportId)return;const r=await api('/report',{messageId:reportId,reason:$('report-reason').value});$('report-form').hidden=true;reportId=null;notify(r.recorded?'Report recorded in local queue.':'Report was already recorded.')});
async function loadMarket(){try{catalog=await api('/catalog');if(view==='market')renderMarket(true)}catch(e){notify(e.message,true)}}
function renderMarket(force){
 if(!me)return;const sig=JSON.stringify([catalog,me.player.balance]);if(!force&&sig===marketSignature)return;marketSignature=sig;const root=$('market-list');root.replaceChildren();
 for(const d of catalog.filter(d=>d.issuance==='shop')){const sold=d.remaining===0,subtitle=(d.cap===null?'Open edition · '+d.issued+' issued':d.issued+'/'+d.cap+' issued · '+d.remaining+' remaining')+' · '+money(d.price);
 const card=itemCard(root,d,subtitle,sold?'Sold out':'Buy · '+money(d.price),run(async()=>{const key=purchasePending.get(d.def)||crypto.randomUUID();purchasePending.set(d.def,key);try{const r=await api('/purchase',{def:d.def,requestId:key});purchasePending.delete(d.def);await refresh(true);await loadMarket();notify('Acquired '+nameItem(r.item)+(r.duplicate?' (existing receipt)':''))}catch(e){if(e.status&&e.status<500)purchasePending.delete(d.def);throw e}}),'buy-'+d.def);
 card.querySelector('button').disabled=sold||me.player.balance<d.price;if(sold)card.classList.add('sold');
 }
}
function renderInventory(){
 const r=$('inventory-list');r.replaceChildren();for(const i of me.inventory)itemCard(r,i,'Serial #'+i.serial+(i.cap!==null?' of '+i.cap:' · open edition')+(i.tradeable?' · tradeable':' · bound'),'History',run(async()=>{const h=await api('/history?item='+encodeURIComponent(i.id));const p=$('provenance');p.hidden=false;p.replaceChildren(make('h2','',nameItem(i)+' · Provenance'));for(const row of h)p.append(make('p','muted',row.event+' · '+row.owner+' · '+new Date(row.createdAt).toISOString().slice(0,10)));p.scrollIntoView({block:'nearest'})}),'history-'+i.def+'-'+i.serial);
 const l=$('ledger-list');l.replaceChildren();for(const tx of me.ledger){const row=make('div','row'),detail=make('div');detail.append(make('strong','',tx.event),make('small','',tx.reference));row.append(detail,make('strong',tx.delta>0?'success':'', (tx.delta>0?'+':'')+tx.delta+' cr'));l.append(row)}
}
function loadProfile(){
 $('profile-name').textContent=me.player.username;$('profile-style').value=String(me.player.style);$('share-inventory').checked=me.player.shareInventory;
 select($('showcase'),[['','Nothing displayed'],...me.inventory.map(i=>[i.id,nameItem(i)])],me.player.showcase||'');$('daily-gift').disabled=me.dailyClaimed;$('daily-gift').textContent=me.dailyClaimed?'Today’s gift claimed':'Claim 25 cr';loadBlocks();
}
async function loadBlocks(){try{const list=await api('/blocks');if(view!=='profile')return;const root=$('blocks-list');root.replaceChildren();if(!list.length)root.append(make('p','muted','No blocked residents.'));for(const p of list){const row=make('div','row');row.append(make('strong','',p.username));button(row,'Unblock',run(async()=>{await api('/block',{playerId:p.id,blocked:false});await loadBlocks();await refresh(true)},'Resident unblocked.'),'unblock-'+p.id);root.append(row)}}catch(e){notify(e.message,true)}}
$('profile-form').onsubmit=run(async()=>{await api('/profile',{style:Number($('profile-style').value),shareInventory:$('share-inventory').checked,showcase:$('showcase').value||null});await refresh(true);loadProfile()},'Profile saved.');
$('daily-gift').onclick=run(async()=>{await api('/daily',{});await refresh(true);loadProfile()},'Daily gift claimed.');
function updatePartnerOptions(){const el=$('trade-partner');select(el,[['','Choose an online resident'],...world.players.filter(r=>r.id!==me.player.id).map(r=>[r.id,r.username])]);if(partner&&String(partner.id)!==el.value){partner=null;renderPartner()}}
function updateGive(){select($('give-item'),[['','None'],...me.inventory.filter(i=>i.tradeable).map(i=>[i.id,nameItem(i)])])}
function renderPartner(){const t=$('take-item');select(t,[['','None'],...(partner?.inventory||[]).map(i=>[i.id,nameItem(i)])]);$('partner-info').textContent=partner?partner.username+(partner.shareInventory?' · tradeable collection visible':' · private inventory, credits-only request available'):''}
async function loadPartner(){const id=$('trade-partner').value;if(!id){partner=null;renderPartner();throw Error('Choose an online resident.')}partner=await api('/players/'+id);renderPartner()}
$('load-partner').onclick=run(loadPartner);$('trade-partner').onchange=()=>{partner=null;renderPartner()};
const whole=i=>{if(!/^\d+$/.test(i.value))throw Error('Use whole non-negative credits.');return Number(i.value)};
$('trade-form').onsubmit=run(async()=>{if(!partner||String(partner.id)!==$('trade-partner').value)await loadPartner();await api('/trades',{partnerId:partner.id,giveItem:$('give-item').value||null,takeItem:$('take-item').value||null,giveCredits:whole($('give-credits')),takeCredits:whole($('take-credits'))});$('give-item').value='';$('take-item').value='';$('give-credits').value=$('take-credits').value='0';$('trade-compose').open=false;await refresh(true)},'Offer sent. Nothing transferred yet.');
function tradeSide(label,item,credits){const s=make('div','trade-side');s.append(make('strong','',label));if(item)s.append(icon(item.def));s.append(make('p','',nameItem(item)),make('strong','',money(credits)));return s}
function renderTradeList(force){
 const sig=JSON.stringify(trades);if(!force&&sig===tradeSignature)return;tradeSignature=sig;const root=$('trade-list');root.replaceChildren();
 if(!trades.length)root.append(make('p','muted','No trade offers yet.'));
 for(const t of trades){const card=make('article','trade-card');card.dataset.tradeId=t.id;const h=make('div','section-head');h.append(make('h3','',t.proposerName+' ⇄ '+t.recipientName),make('span','trade-status',t.expired?'Expired':t.status));card.append(h);const g=make('div','trade-columns');g.append(tradeSide(t.proposer===me.player.id?'You give':t.proposerName+' gives',t.giveItem,t.giveCredits),tradeSide(t.recipient===me.player.id?'You give':t.recipientName+' gives',t.takeItem,t.takeCredits));card.append(g);
  if(t.status==='completed')card.append(make('p','success','Settled. Ownership and credits changed in one server transaction.'));
  if(t.expired)card.append(make('p','muted','Expired. Cancel and create a fresh offer.'));
  if(['offered','reviewed'].includes(t.status)){const actions=make('div','actions');if(!t.expired&&t.status==='offered'&&t.recipient===me.player.id)button(actions,'Review and accept exact terms',run(async()=>{await api('/trades/'+t.id+'/review',{digest:t.digest});await refresh(true)},'Accepted. Waiting for proposer.'),'review-'+t.id);
   if(!t.expired&&t.status==='reviewed'&&t.proposer===me.player.id)button(actions,'Confirm exact exchange',run(async()=>{await api('/trades/'+t.id+'/confirm',{digest:t.digest});await refresh(true)},'Trade settled.'),'confirm-'+t.id);
   if(t.status==='reviewed'&&t.recipient===me.player.id)card.append(make('p','muted','Waiting for proposer’s final confirmation.'));
   if(t.status==='offered'&&t.proposer===me.player.id)card.append(make('p','muted','Waiting for other resident to review.'));
   button(actions,'Cancel offer',run(async()=>{await api('/trades/'+t.id+'/cancel',{});await refresh(true)},'Cancelled. Nothing transferred.'),'cancel-'+t.id);card.append(actions)
  }root.append(card)
 }
}
// Shared original plaza art. All players' positions come from the server.
const c=$('world-canvas'),g=c.getContext('2d'),artImages={};for(const n of ['avatar','pine','plant']){const im=new Image();im.src='../assets/'+n+'.svg';artImages[n]=im}
const iso=(x,y)=>[320+(x-y)*25,65+(x+y)*13],poly=(pts,col)=>{g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()},rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h)};
function tile(x,y,col){const [a,b]=iso(x,y);poly([[a,b-13],[a+25,b],[a,b+13],[a-25,b]],col)}
function prism(a,b,w,d,h,top,left,right){poly([[a-w,b-d],[a,b-2*d],[a+w,b-d],[a,b]],top);poly([[a-w,b-d],[a,b],[a,b+h],[a-w,b-d+h]],left);poly([[a,b],[a+w,b-d],[a+w,b-d+h],[a,b+h]],right)}
function paint(n,x,y,w,h,flip=false){const im=artImages[n];if(!im?.complete||!im.naturalWidth)return false;g.save();g.imageSmoothingEnabled=false;if(flip){g.translate(x+w,y);g.scale(-1,1);g.drawImage(im,0,0,w,h)}else g.drawImage(im,x,y,w,h);g.restore();return true}
const shades=['#466b65','#853e48','#b49a66','#34445c','#303338','#d0c9b5'],avatars=new Map();
function avatar(style){const im=artImages.avatar;if(!im.complete||!im.naturalWidth)return null;if(avatars.has(style))return avatars.get(style);const v=document.createElement('canvas');v.width=im.naturalWidth;v.height=im.naturalHeight;const q=v.getContext('2d');q.drawImage(im,0,0);const d=q.getImageData(0,0,v.width,v.height),base=parseInt((shades[style]||shades[0]).slice(1),16);for(let i=0;i<d.data.length;i+=4){const r=d.data[i],gg=d.data[i+1],b=d.data[i+2];let f=r===88&&gg===116&&b===106?1.1:r===53&&gg===75&&b===72?.67:r===139&&gg===156&&b===135?1.48:null;if(f!==null){d.data[i]=Math.min(255,(base>>16)*f);d.data[i+1]=Math.min(255,((base>>8)&255)*f);d.data[i+2]=Math.min(255,(base&255)*f)}}q.putImageData(d,0,0);avatars.set(style,v);return v}
function drawResident(r){let[a,b]=iso(r.x,r.y);const same=world.players.filter(p=>p.x===r.x&&p.y===r.y);if(same.length>1)a+=(same.findIndex(p=>p.id===r.id)-(same.length-1)/2)*14;g.fillStyle='#263b35';g.beginPath();g.ellipse(a,b,11,4,0,0,Math.PI*2);g.fill();if(r.id===me?.player.id){g.strokeStyle='#e8c78b';g.lineWidth=1;g.stroke()}const im=avatar(r.style);g.imageSmoothingEnabled=false;if(im)g.drawImage(im,a-19,b-49,38,50);g.font='bold 10px system-ui';g.textAlign='center';const width=g.measureText(r.username).width+8;rect(a-width/2,b-62,width,13,'#15292d');g.fillStyle=r.id===me?.player.id?'#ebc98c':'#eff1dd';g.fillText(r.username,a,b-52);g.textAlign='start'}
let frameScale=1,frameX=0,frameY=0;
function draw(){requestAnimationFrame(draw);if(!me||view!=='plaza'||!c.clientWidth||!c.clientHeight)return;const d=Math.min(2,devicePixelRatio||1),w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(c.width!==w||c.height!==h){c.width=w;c.height=h}g.setTransform(1,0,0,1,0,0);const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#284842');bg.addColorStop(1,'#101e23');g.fillStyle=bg;g.fillRect(0,0,w,h);frameScale=Math.min(w/480,h/350);frameX=w/2-320*frameScale;frameY=h/2-150*frameScale;g.setTransform(frameScale,0,0,frameScale,frameX,frameY);WildkinArt.plaza({g,iso,poly,rect,tile,prism,paint,residents:world.players,drawResident})}
requestAnimationFrame(draw);
const forbidden=new Set(WildkinArt.blockedPlaza.map(t=>t.join(',')));
function pathTo(from,to){const queue=[[from,[]]],seen=new Set([from.join(',')]);while(queue.length){const [[x,y],steps]=queue.shift();if(x===to[0]&&y===to[1])return steps;for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){const key=a+','+b;if(a>=0&&a<=8&&b>=0&&b<=8&&!forbidden.has(key)&&!seen.has(key)){seen.add(key);queue.push([[a,b],[...steps,[a,b]]])}}}return []}
c.addEventListener('pointerup',async e=>{if(!me||view!=='plaza')return;const bounds=c.getBoundingClientRect(),a=((e.clientX-bounds.left)*c.width/bounds.width-frameX)/frameScale-320,b=((e.clientY-bounds.top)*c.height/bounds.height-frameY)/frameScale-65,x=Math.round((a/25+b/13)/2),y=Math.round((b/13-a/25)/2);
 if(x<0||x>8||y<0||y>8||forbidden.has(x+','+y))return;const gen=++walkGeneration;const steps=pathTo([me.player.x,me.player.y],[x,y]);for(const [nx,ny] of steps){if(gen!==walkGeneration||!me)return;try{const p=await api('/move',{x:nx,y:ny});if(!me)return;me.player={...me.player,...p};world.players=world.players.map(r=>r.id===p.id?p:r);await new Promise(r=>setTimeout(r,175))}catch(err){notify(err.message,true);await refresh(true);return}}await refresh(true)});
(async()=>{try{await enter()}catch(e){if(e.status!==401)status(e.message,true);else status('Ready for a local resident account.')}})();
})();
