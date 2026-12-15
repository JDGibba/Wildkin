'use strict';
const http=require('node:http'),path=require('node:path'),fs=require('node:fs/promises');
const {openWorld,WorldError,SESSION_MS}=require('./world');
const ROOT=path.resolve(__dirname,'..'),COOKIE='wildkin_local_session',MAX_BODY=8192;
const STATIC=new Map([
 ['/','index.html'],['/index.html','index.html'],['/multiplayer/','multiplayer/index.html'],['/multiplayer/index.html','multiplayer/index.html'],
 ['/multiplayer/app.js','multiplayer/app.js'],['/multiplayer/app.css','multiplayer/app.css'],
 ...['avatar.svg','wolf.svg','plant.svg','pine.svg','sofa.svg','social-art.js','economy.js','economy-ui.js'].map(n=>['/assets/'+n,'assets/'+n])
]);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const fail=(code,msg)=>{throw new WorldError(code,msg)};
function fields(body,keys){if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(body,k)))fail(400,'Unexpected or missing request fields.');return body}
function cookie(req){const raw=req.headers.cookie||'';return raw.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||null}
function cookieHeader(token){return COOKIE+'='+(token||'')+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+Math.floor((token?SESSION_MS:0)/1000)}
function headers(res){res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Cross-Origin-Resource-Policy','same-origin')}
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
async function body(req){
 if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')fail(415,'Use application/json.');
 if(Number(req.headers['content-length']||0)>MAX_BODY)fail(413,'Request too large.');
 let bytes=0;const chunks=[];for await(const c of req){bytes+=c.length;if(bytes>MAX_BODY)fail(413,'Request too large.');chunks.push(c)}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{fail(400,'Malformed JSON.')}
}
function createLocalServer({filename=path.join(ROOT,'data','wildkin-local.sqlite'),clock=Date.now,logger=console}={}){
 const world=openWorld(filename,{clock}),attempts=new Map();
 const throttle=(key,max,ms)=>{const t=clock(),a=attempts.get(key);if(attempts.size>1500)for(const [k,v] of attempts)if(v.until<=t)attempts.delete(k);if(attempts.size>2500)fail(429,'Too many local requests. Wait a minute.');if(!a||a.until<=t){attempts.set(key,{n:1,until:t+ms});return}if(a.n>=max)fail(429,'Too many local requests. Wait a minute.');a.n++};
 const server=http.createServer(async(req,res)=>{
  headers(res);try{
   const port=server.address()?.port,host=req.headers.host||'';
   if(!['127.0.0.1:'+port,'localhost:'+port,'[::1]:'+port].includes(host))fail(403,'Local loopback host required.');
   if(req.headers.origin&&req.headers.origin!=='http://'+host)fail(403,'Cross-origin requests are not allowed.');
   if(req.headers['sec-fetch-site']==='cross-site')fail(403,'Cross-site requests are not allowed.');
   const url=new URL(req.url,'http://'+host),p=url.pathname,method=req.method;
   if(!p.startsWith('/api/')){
    if(method!=='GET'&&method!=='HEAD')fail(405,'Method not allowed.');
    if(p==='/multiplayer'){res.writeHead(302,{Location:'/multiplayer/'});return res.end()}
    const file=STATIC.get(p);if(!file)fail(404,'Not found.');
    const data=await fs.readFile(path.join(ROOT,file)),extension=path.extname(file);
    if(file==='multiplayer/index.html')res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if(file==='index.html')res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    res.writeHead(200,{'Content-Type':MIME[extension],'Content-Length':data.length});return res.end(method==='HEAD'?undefined:data);
   }
   if(!['GET','POST'].includes(method))fail(405,'Method not allowed.');
   // Loopback lab only; rate limit auth attempts by source and requested username.
   const b=method==='POST'?await body(req):null;
   const ip=req.socket.remoteAddress||'local';
   if(p==='/api/v1/register'||p==='/api/v1/login'){
    if(method!=='POST')fail(405,'Use POST.');
    fields(b,['username','password']);throttle('auth-ip:'+ip,40,60000);throttle('auth-name:'+String(b.username).toLowerCase().slice(0,40),6,60000);
    const result=p.endsWith('/register')?world.register(b.username,b.password):world.login(b.username,b.password);
    res.setHeader('Set-Cookie',cookieHeader(result.token));return send(res,p.endsWith('/register')?201:200,{player:result.player});
   }
   const t=cookie(req),player=world.auth(t);throttle('api:'+player,240,60000);
   let result,status=200;
   if(method==='GET'){
    if(p==='/api/v1/me')result=world.me(player);
    else if(p==='/api/v1/world')result=world.world(player);
    else if(p==='/api/v1/catalog')result=world.catalog();
    else if(p==='/api/v1/trades')result=world.tradeList(player);
    else if(p==='/api/v1/blocks')result=world.blocks(player);
    else if(/^\/api\/v1\/players\/\d+$/.test(p))result=world.profile(player,Number(p.split('/').at(-1)));
    else if(p==='/api/v1/history')result=world.history(player,url.searchParams.get('item'));
    else fail(404,'Unknown local API route.');
   }else{
    if(p==='/api/v1/logout'){fields(b,[]);world.logout(t);res.setHeader('Set-Cookie',cookieHeader(null));result={ok:true}}
    else if(p==='/api/v1/profile')result=world.setProfile(player,fields(b,['style','shareInventory','showcase']));
    else if(p==='/api/v1/purchase'){result=world.purchase(player,fields(b,['def','requestId']));status=result.duplicate?200:201}
    else if(p==='/api/v1/daily'){fields(b,[]);result=world.daily(player)}
    else if(p==='/api/v1/move'){fields(b,['x','y']);result=world.movePlayer(player,b.x,b.y)}
    else if(p==='/api/v1/chat'){fields(b,['message']);result=world.chat(player,b.message);status=201}
    else if(p==='/api/v1/block'){fields(b,['playerId','blocked']);result=world.block(player,b.playerId,b.blocked)}
    else if(p==='/api/v1/report'){fields(b,['messageId','reason']);throttle('report:'+player,10,60000);result=world.report(player,b.messageId,b.reason)}
    else if(p==='/api/v1/trades'){result=world.makeTrade(player,fields(b,['partnerId','giveItem','takeItem','giveCredits','takeCredits']));status=201}
    else {
     const match=p.match(/^\/api\/v1\/trades\/([a-f0-9]{32})\/(review|confirm|cancel)$/);
     if(!match)fail(404,'Unknown local API route.');
     const [,key,action]=match;
     if(action==='cancel'){fields(b,[]);result=world.cancelTrade(player,key)}
     else{fields(b,['digest']);result=(action==='review'?world.reviewTrade:world.confirmTrade)(player,key,b.digest)}
    }
   }
   return send(res,status,result);
  }catch(err){if(res.writableEnded||res.destroyed)return;if(err instanceof WorldError)return send(res,err.status,{error:err.message});logger.error('Local Wildkin request failed:',err.code||err.name);return send(res,500,{error:'Local world could not complete the request. No partial transaction should have committed.'})}
 });
 server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=1500;
 function listen(port=8080){return new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve('http://127.0.0.1:'+server.address().port)})})}
 async function close(){if(server.listening){await new Promise(r=>{server.close(r);server.closeIdleConnections?.()})}world.close()}
 return {server,world,listen,close};
}
if(require.main===module){
 const local=createLocalServer({filename:process.env.WILDKIN_DB||path.join(ROOT,'data','wildkin-local.sqlite')});const port=Number(process.env.WILDKIN_PORT||8080);
 local.listen(port).then(url=>console.log('Wildkin multiplayer lab (loopback only): '+url+'/multiplayer/')).catch(err=>{console.error('Local lab failed to start:',err.message);process.exitCode=1});
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,async()=>{await local.close();process.exit(0)});
}
module.exports={createLocalServer};
