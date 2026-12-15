'use strict';
/* Isolated local multiplayer authority. All monetary writes in synchronous SQLite transactions. */
const {DatabaseSync}=require('node:sqlite');
const {randomBytes,scryptSync,timingSafeEqual,createHash}=require('node:crypto');
const {readFileSync,mkdirSync,chmodSync}=require('node:fs');
const path=require('node:path');
const {CATALOG:LOCAL}=require('../assets/economy.js');
const CATALOG=Object.freeze(Object.fromEntries([
 ...Object.entries(LOCAL).filter(([,d])=>d.issuance==='shop').map(([k,d])=>[k,Object.freeze({...d})]),
 ['resident-permit',Object.freeze({name:'Resident Permit',rarity:'Commemorative',kind:'Medallion',cap:null,price:0,issuance:'registration',tradeable:false,description:'Account-bound permit for this multiplayer world.'})]
]));
const BLOCKED=new Set([[1,0],[2,0],[3,0],[5,0],[6,0],[7,0],[0,1],[0,2],[0,3],[0,5],[0,6],[0,7],[1,1],[7,1],[1,7],[7,7],[4,4]].map(p=>p.join(',')));
const MAX=1000000000, SESSION_MS=12*60*60*1000, OFFER_MS=15*60*1000, PRESENCE_MS=15000;
const hash=s=>createHash('sha256').update(s).digest('hex');
class WorldError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,msg)=>{throw new WorldError(status,msg)}, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k), whole=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX;
const id=n=>Number.isSafeInteger(n)&&n>0;
const token=()=>randomBytes(32).toString('hex');
const publicPlayer=p=>({id:p.id,username:p.username,x:p.x,y:p.y,style:p.style,shareInventory:!!p.share_inventory,showcase:p.showcase});
function openWorld(filename,{clock=Date.now}={}){
 if(filename!==':memory:')mkdirSync(path.dirname(path.resolve(filename)),{recursive:true,mode:0o700});
 const db=new DatabaseSync(filename);if(filename!==':memory:')chmodSync(filename,0o600);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
 const version=db.prepare('PRAGMA user_version').get().user_version;
 if(version!==0&&version!==1||version===0&&db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().n>0){db.close();throw Error('Unsupported or non-Wildkin local database; refusing to overwrite.')}
 db.exec(readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
 const now=()=>clock(),get=(q,...args)=>db.prepare(q).get(...args),all=(q,...args)=>db.prepare(q).all(...args),run=(q,...args)=>db.prepare(q).run(...args);
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(err){db.exec('ROLLBACK');throw err}};
 const user=p=>{if(!id(p))fail(400,'Invalid player id.');const u=get('SELECT * FROM players WHERE id=?',p);if(!u)fail(404,'Resident not found.');return u};
 const blocked=(a,b)=>!!get('SELECT 1 FROM blocks WHERE (blocker=? AND blocked=?) OR (blocker=? AND blocked=?)',a,b,b,a);
 const updateBalance=(p,delta,event,reference)=>{
  const u=user(p),next=u.balance+delta;if(!Number.isSafeInteger(delta)||!whole(next))fail(409,'Insufficient available credits or invalid balance.');
  if(!delta)return;
  const r=run('UPDATE players SET balance=?,balance_version=balance_version+1 WHERE id=? AND balance_version=?',next,p,u.balance_version);if(r.changes!==1)fail(409,'Balance changed. Try again.');
  run('INSERT INTO ledger(player_id,delta,balance_after,event,reference,created_at) VALUES(?,?,?,?,?,?)',p,delta,next,event,reference,now());
 };
 const item=(key)=>{if(typeof key!=='string'||key.length>80)fail(400,'Invalid collectible id.');const i=get('SELECT * FROM items WHERE id=?',key);if(!i)fail(404,'Collectible not found.');return i};
 const publicItem=i=>({id:i.id,def:i.def,serial:i.serial,owner:i.owner,version:i.version,createdAt:i.created_at,name:CATALOG[i.def].name,rarity:CATALOG[i.def].rarity,tradeable:CATALOG[i.def].tradeable,cap:CATALOG[i.def].cap});
 function mint(def,owner,event){
  if(!own(CATALOG,def))fail(400,'Unknown collectible.');
  const d=CATALOG[def],count=get('SELECT count FROM issued WHERE def=?',def)?.count||0,serial=count+1;
  if(d.cap!==null&&serial>d.cap)fail(409,'This edition has sold out.');
  if(!whole(serial)||serial<1)fail(409,'Edition counter exhausted.');
  run('INSERT INTO issued(def,count) VALUES(?,?) ON CONFLICT(def) DO UPDATE SET count=excluded.count',def,serial);
  const key=def+':'+serial;run('INSERT INTO items(id,def,serial,owner,created_at) VALUES(?,?,?,?,?)',key,def,serial,owner,now());
  run('INSERT INTO item_history(item_id,to_owner,event,created_at) VALUES(?,?,?,?)',key,owner,event,now());return publicItem(item(key));
 }
 const inventory=p=>all('SELECT * FROM items WHERE owner=? ORDER BY created_at,id',p).map(publicItem);
 const sessionKey=t=>typeof t==='string'&&/^[0-9a-f]{64}$/.test(t)?hash(t):null;
 function createSession(p){
  const t=token();run('DELETE FROM sessions WHERE player_id=? OR expires_at<=?',p,now());run('INSERT INTO sessions(hash,player_id,expires_at,last_seen) VALUES(?,?,?,?)',hash(t),p,now()+SESSION_MS,now());return t;
 }
 function credentials(username,password){
  if(typeof username!=='string'||!/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(username))fail(400,'Use a 3–20 character username: letters, numbers or underscores.');
  if(typeof password!=='string'||password.length<12||password.length>128||Buffer.byteLength(password)>512)fail(400,'Use a new local password of 12–128 characters.');
 }
 function register(username,password){
  credentials(username,password);const salt=randomBytes(16),digest=scryptSync(password,salt,64);
  return tx(()=>{if(get('SELECT id FROM players WHERE username=?',username))fail(409,'Username is unavailable.');if(get('SELECT COUNT(*) AS n FROM players').n>=100)fail(409,'Local lab resident limit reached.');
   const occupied=new Set(all('SELECT x,y FROM players').map(u=>u.x+','+u.y));const spawn=[[4,6],[5,6],[3,6],[4,5],[6,5],[2,5],[5,5],[3,5],[4,7],[5,7]].find(q=>!occupied.has(q.join(',')))||[4,6];const p=Number(run('INSERT INTO players(username,salt,password_hash,created_at,x,y) VALUES(?,?,?,?,?,?)',username,salt,digest,now(),...spawn).lastInsertRowid);
   updateBalance(p,120,'Opening grant','registration');mint('resident-permit',p,'Registration');return {token:createSession(p),player:publicPlayer(user(p))};
  });
 }
 function login(username,password){
  credentials(username,password);const p=get('SELECT * FROM players WHERE username=?',username);
  const digest=scryptSync(password,p?Buffer.from(p.salt):Buffer.alloc(16),64);
  if(!p||!timingSafeEqual(digest,Buffer.from(p.password_hash)))fail(401,'Invalid username or password.');
  return tx(()=>({token:createSession(p.id),player:publicPlayer(user(p.id))}));
 }
 function auth(t){
  const key=sessionKey(t);if(!key)fail(401,'Sign in to the local multiplayer world.');
  const s=get('SELECT * FROM sessions WHERE hash=? AND expires_at>?',key,now());if(!s)fail(401,'Session expired or signed out.');
  if(s.last_seen<now()-1000)run('UPDATE sessions SET last_seen=? WHERE hash=?',now(),key);
  return s.player_id;
 }
 function logout(t){const key=sessionKey(t);if(key)run('DELETE FROM sessions WHERE hash=?',key)}
 function me(p){
  const u=user(p);return {player:{...publicPlayer(u),balance:u.balance},inventory:inventory(p),ledger:all('SELECT id,delta,balance_after AS balanceAfter,event,reference,created_at AS createdAt FROM ledger WHERE player_id=? ORDER BY id DESC LIMIT 50',p),dailyClaimed:!!get('SELECT 1 FROM daily_claims WHERE player_id=? AND day>=?',p,new Date(now()).toISOString().slice(0,10))};
 }
 function profile(p,target=p){
  const u=user(target);if(target!==p&&blocked(p,target))fail(403,'Interaction unavailable.');
  const show=u.showcase?get('SELECT * FROM items WHERE id=? AND owner=?',u.showcase,target):null;
  return {...publicPlayer(u),showcase:show?publicItem(show):null,inventory:target===p||u.share_inventory?inventory(target).filter(i=>target===p||i.tradeable):[],online:!!get('SELECT 1 FROM sessions WHERE player_id=? AND expires_at>? AND last_seen>=?',target,now(),now()-PRESENCE_MS)};
 }
 function setProfile(p,{style,shareInventory,showcase}){
  if(!Number.isInteger(style)||style<0||style>5||typeof shareInventory!=='boolean'||!(showcase===null||typeof showcase==='string'))fail(400,'Invalid profile settings.');
  return tx(()=>{if(showcase!==null&&item(showcase).owner!==p)fail(403,'You can only showcase your own collectible.');
   run('UPDATE players SET style=?,share_inventory=?,showcase=? WHERE id=?',style,shareInventory?1:0,showcase,p);return profile(p);});
 }
 function catalog(){return Object.entries(CATALOG).map(([def,d])=>{const count=get('SELECT count FROM issued WHERE def=?',def)?.count||0;return {def,...d,issued:count,remaining:d.cap===null?null:d.cap-count}})}
 function purchase(p,{def,requestId}){
  if(typeof def!=='string'||!own(CATALOG,def)||CATALOG[def].issuance!=='shop')fail(400,'Not sold in the shared market.');
  if(typeof requestId!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(requestId))fail(400,'A valid purchase request id is required.');
  return tx(()=>{const prior=get('SELECT * FROM purchase_receipts WHERE player_id=? AND request_id=?',p,requestId);if(prior){if(prior.def!==def)fail(409,'Purchase request id already used for another collectible.');return {item:{...publicItem(item(prior.item_id)),owner:p,version:0},duplicate:true}}
   const d=CATALOG[def],n=get('SELECT count FROM issued WHERE def=?',def)?.count||0;if(d.cap!==null&&n>=d.cap)fail(409,'This edition has sold out.');
   updateBalance(p,-d.price,'Market purchase',requestId);const acquired=mint(def,p,'Market purchase');run('INSERT INTO purchase_receipts(player_id,request_id,def,item_id) VALUES(?,?,?,?)',p,requestId,def,acquired.id);return {item:acquired,duplicate:false};
  });
 }
 function daily(p){
  const day=new Date(now()).toISOString().slice(0,10);return tx(()=>{
   if(get('SELECT 1 FROM daily_claims WHERE player_id=? AND day>=?',p,day))fail(409,'Daily gift already claimed.');
   run('INSERT INTO daily_claims(player_id,day) VALUES(?,?)',p,day);updateBalance(p,25,'Daily gift',day);return {balance:user(p).balance,day};
  });
 }
 function history(p,key){
  const i=item(key);if(i.owner!==p)fail(403,'Only the current owner can view private provenance.');
  return all('SELECT h.event,h.trade_id AS tradeId,h.created_at AS createdAt,p.username AS owner FROM item_history h JOIN players p ON p.id=h.to_owner WHERE h.item_id=? ORDER BY h.id DESC LIMIT 50',key);
 }
 function world(p){
  const players=all('SELECT p.* FROM players p JOIN sessions s ON s.player_id=p.id WHERE s.expires_at>? AND s.last_seen>=? ORDER BY p.id',now(),now()-PRESENCE_MS).filter(u=>u.id===p||!blocked(p,u.id)).map(publicPlayer);
  const messages=all('SELECT m.id,m.player_id AS playerId,p.username,m.message,m.created_at AS createdAt FROM messages m JOIN players p ON p.id=m.player_id ORDER BY m.id DESC LIMIT 100').filter(m=>m.playerId===p||!blocked(p,m.playerId)).reverse();
  return {players,messages,serverTime:now()};
 }
 function movePlayer(p,x,y){
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>8||y<0||y>8||BLOCKED.has(x+','+y))fail(400,'That tile is not walkable.');
  return tx(()=>{const u=user(p);if(x===u.x&&y===u.y)return publicPlayer(u);if(Math.abs(x-u.x)+Math.abs(y-u.y)!==1)fail(409,'Move one adjacent tile at a time.');if(now()-u.last_move<120)fail(429,'Movement too fast.');
   run('UPDATE players SET x=?,y=?,last_move=? WHERE id=?',x,y,now(),p);return publicPlayer(user(p));
  });
 }
 function chat(p,message){
  if(typeof message!=='string')fail(400,'Message must be text.');message=message.trim();
  if(!message||[...message].length>180||/[\u0000-\u001f\u007f]/u.test(message))fail(400,'Enter a plain-text message of 1–180 characters.');
  return tx(()=>{const u=user(p);if(now()-u.last_chat<1000)fail(429,'Wait before sending another message.');
   run('UPDATE players SET last_chat=? WHERE id=?',now(),p);const m=Number(run('INSERT INTO messages(player_id,message,created_at) VALUES(?,?,?)',p,message,now()).lastInsertRowid);
   return {id:m,playerId:p,username:u.username,message,createdAt:now()};
  });
 }
 function block(p,target,on){
  if(typeof on!=='boolean'||p===target)fail(400,'Choose another resident.');user(target);
  return tx(()=>{if(on)run('INSERT OR IGNORE INTO blocks(blocker,blocked) VALUES(?,?)',p,target);else run('DELETE FROM blocks WHERE blocker=? AND blocked=?',p,target);return {blocked:on,playerId:target}});
 }
 function blocks(p){return all('SELECT p.id,p.username FROM blocks b JOIN players p ON p.id=b.blocked WHERE b.blocker=? ORDER BY p.username',p)}
 function report(p,messageId,reason){
  if(!id(messageId)||!['harassment','spam','unsafe','other'].includes(reason))fail(400,'Invalid report.');
  return tx(()=>{const m=get('SELECT * FROM messages WHERE id=?',messageId);if(!m||m.player_id===p)fail(400,'Choose another resident’s message.');
   const r=run('INSERT OR IGNORE INTO reports(reporter,message_id,reason,created_at) VALUES(?,?,?,?)',p,messageId,reason,now());return {recorded:r.changes===1};
  });
 }
 function tradeTerms(p,c){
  const {partnerId,giveItem,takeItem,giveCredits,takeCredits}=c;
  if(!id(partnerId)||partnerId===p||!whole(giveCredits)||!whole(takeCredits)||(giveCredits>0&&takeCredits>0)||!(giveItem===null||typeof giveItem==='string')||!(takeItem===null||typeof takeItem==='string'))fail(400,'Invalid trade terms. Use whole credits on only one side.');
  if((!giveItem&&!giveCredits)||(!takeItem&&!takeCredits)||(giveItem&&giveItem===takeItem))fail(400,'Both sides must offer something distinct.');
  return {partnerId,giveItem,takeItem,giveCredits,takeCredits};
 }
 function checkItem(key,owner,version=null){if(!key)return null;const i=item(key);if(i.owner!==owner||!CATALOG[i.def].tradeable||(version!==null&&i.version!==version))fail(409,'Collectible ownership or version changed, or it is account-bound.');return i}
 const tradeRow=key=>{if(typeof key!=='string'||!/^[0-9a-f]{32}$/.test(key))fail(404,'Trade not found.');const t=get('SELECT * FROM trades WHERE id=?',key);if(!t)fail(404,'Trade not found.');return t};
 function offerItem(key,owner,version){if(!key)return null;const i=publicItem(item(key));return {...i,owner,version}}
 function tradeView(t){return {id:t.id,proposer:t.proposer,recipient:t.recipient,proposerName:user(t.proposer).username,recipientName:user(t.recipient).username,giveItem:offerItem(t.give_item,t.proposer,t.give_version),takeItem:offerItem(t.take_item,t.recipient,t.take_version),giveCredits:t.give_credits,takeCredits:t.take_credits,digest:t.digest,status:t.status,expired:t.expires_at<=now()&&['offered','reviewed'].includes(t.status),createdAt:t.created_at,expiresAt:t.expires_at,reviewedAt:t.reviewed_at,completedAt:t.completed_at}}
 function makeTrade(p,c){
  const t=tradeTerms(p,c);
  return tx(()=>{const a=user(p),b=user(t.partnerId);if(blocked(a.id,b.id))fail(403,'Interaction unavailable.');if(t.takeItem&&!b.share_inventory)fail(403,'That resident has not made tradeable inventory visible.');
   for(const u of [a.id,b.id])if(get("SELECT COUNT(*) AS n FROM trades WHERE (proposer=? OR recipient=?) AND status IN('offered','reviewed') AND expires_at>?",u,u,now()).n>=5)fail(409,'Too many open offers.');
   const give=checkItem(t.giveItem,a.id),take=checkItem(t.takeItem,b.id);if(a.balance<t.giveCredits||b.balance<t.takeCredits)fail(409,'Insufficient available credits.');
   const key=randomBytes(16).toString('hex'),digest=hash(JSON.stringify([key,a.id,b.id,t.giveItem,t.takeItem,t.giveCredits,t.takeCredits,give?.version??null,take?.version??null,a.balance_version,b.balance_version]));
   run('INSERT INTO trades(id,proposer,recipient,give_item,take_item,give_credits,take_credits,give_version,take_version,proposer_balance_version,recipient_balance_version,digest,status,created_at,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',key,a.id,b.id,t.giveItem,t.takeItem,t.giveCredits,t.takeCredits,give?.version??null,take?.version??null,a.balance_version,b.balance_version,digest,'offered',now(),now()+OFFER_MS);
   return tradeView(tradeRow(key));
  });
 }
 function tradeList(p){return all('SELECT * FROM trades WHERE proposer=? OR recipient=? ORDER BY created_at DESC,rowid DESC LIMIT 50',p,p).map(tradeView)}
 function freshTrade(t,digest,expected){
  if(t.status!==expected)fail(409,'Trade already changed, confirmed or closed.');if(t.expires_at<=now())fail(409,'Trade expired. Create a new offer.');
  if(typeof digest!=='string'||digest!==t.digest)fail(409,'Review the original exact offer terms.');
  const a=user(t.proposer),b=user(t.recipient);if(blocked(a.id,b.id))fail(403,'Interaction unavailable.');
  if(a.balance_version!==t.proposer_balance_version||b.balance_version!==t.recipient_balance_version)fail(409,'Credits changed since the offer. Cancel and create a new offer.');
  if(a.balance<t.give_credits||b.balance<t.take_credits)fail(409,'Insufficient available credits.');
  checkItem(t.give_item,a.id,t.give_version);checkItem(t.take_item,b.id,t.take_version);
 }
 function transfer(key,from,to,version,tradeId){
  if(!key)return;const r=run('UPDATE items SET owner=?,version=version+1 WHERE id=? AND owner=? AND version=?',to,key,from,version);if(r.changes!==1)fail(409,'Collectible changed before settlement.');
  run('UPDATE players SET showcase=NULL WHERE id=? AND showcase=?',from,key);
  run('INSERT INTO item_history(item_id,from_owner,to_owner,event,trade_id,created_at) VALUES(?,?,?,?,?,?)',key,from,to,'Confirmed trade',tradeId,now());
 }
 function reviewTrade(p,key,digest){
  return tx(()=>{const t=tradeRow(key);if(p!==t.recipient)fail(403,'Only the invited resident can review this offer.');freshTrade(t,digest,'offered');run("UPDATE trades SET status='reviewed',reviewed_at=? WHERE id=?",now(),key);return tradeView(tradeRow(key))});
 }
 function confirmTrade(p,key,digest){
  return tx(()=>{const t=tradeRow(key);if(p!==t.proposer)fail(403,'Only the proposing resident can give final confirmation.');freshTrade(t,digest,'reviewed');
   const delta=t.take_credits-t.give_credits;updateBalance(t.proposer,delta,'Player trade',key);updateBalance(t.recipient,-delta,'Player trade',key);
   transfer(t.give_item,t.proposer,t.recipient,t.give_version,key);transfer(t.take_item,t.recipient,t.proposer,t.take_version,key);
   const r=run("UPDATE trades SET status='completed',completed_at=? WHERE id=? AND status='reviewed'",now(),key);if(r.changes!==1)fail(409,'Already settled.');return tradeView(tradeRow(key));
  });
 }
 function cancelTrade(p,key){return tx(()=>{const t=tradeRow(key);if(p!==t.proposer&&p!==t.recipient)fail(403,'Not a participant.');if(!['offered','reviewed'].includes(t.status))fail(409,'Trade is closed.');run("UPDATE trades SET status='cancelled' WHERE id=?",key);return tradeView(tradeRow(key))})}
 function audit(){
  const balances=all('SELECT p.id,p.balance,COALESCE(SUM(l.delta),0) AS ledger FROM players p LEFT JOIN ledger l ON p.id=l.player_id GROUP BY p.id');
  const supply=all('SELECT i.def,i.count,COUNT(t.id) AS actual,COALESCE(MAX(t.serial),0) AS maximum FROM issued i LEFT JOIN items t ON i.def=t.def GROUP BY i.def');
  const orphan=all('SELECT t.id FROM items t LEFT JOIN issued i ON t.def=i.def WHERE i.def IS NULL OR t.serial>i.count');
  return {ok:balances.every(b=>b.balance===b.ledger)&&supply.every(s=>own(CATALOG,s.def)&&s.count===s.actual&&s.count===s.maximum&&(CATALOG[s.def].cap===null||s.count<=CATALOG[s.def].cap))&&!orphan.length,balances,supply};
 }
 return {db,close:()=>db.close(),register,login,auth,logout,me,profile,setProfile,catalog,purchase,daily,history,world,movePlayer,chat,block,blocks,report,makeTrade,tradeList,reviewTrade,confirmTrade,cancelTrade,audit};
}
module.exports={openWorld,WorldError,CATALOG,BLOCKED,SESSION_MS,OFFER_MS,PRESENCE_MS};
