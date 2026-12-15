/* Original Wildkin municipal art: slate, weathered limestone, copper and botanical courtyards.
   Entire scene is composed in the existing world coordinates, so click targets remain real tiles. */
window.WildkinArt = (() => {
  const blockedPlaza = [[1,0],[2,0],[3,0],[5,0],[6,0],[7,0],[0,1],[0,2],[0,3],[0,5],[0,6],[0,7],[1,1],[7,1],[1,7],[7,7],[4,4]];
  const stone = ['#858c85','#8d9086','#929287','#80877e','#a09b8c'];
  const rnd = (x,y,n=0) => ((x*137+y*61+n*47+173)%101+101)%101;
  function plaza({g,iso,poly,rect,tile,prism,paint,s,pet,actor,customActor,residents,drawResident}) {
    const diamond=(a,b,w,h,col)=>poly([[a,b-h],[a+w,b],[a,b+h],[a-w,b]],col);
    const line=(a,b,c,d,color,w=1)=>{g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
    const ellipse=(a,b,rx,ry,col)=>{g.fillStyle=col;g.beginPath();g.ellipse(a,b,rx,ry,0,0,Math.PI*2);g.fill()};
    const face=(a,b,u,v,w,h,col)=>poly([[a,b],[a+u*w,b+v*w],[a+u*w,b+v*w+h],[a,b+h]],col);
    // Thick masonry edge, split stone caps and moss seams
    for(let i=0;i<9;i++){
      const [a,b]=iso(i,8),[u,v]=iso(8,i);
      face(a-25,b,1,.52,25,15,'#465750');face(u,v+13,1,-.52,25,15,'#344641');
      face(a-25,b+2,1,.52,25,2,'#a09d85');face(u,v+15,1,-.52,25,2,'#777f73');
      line(a-13,b+7,a-13,b+20,'#303f3b');line(u+12,v+7,u+12,v+21,'#253b38');
    }
    for(let x=0;x<9;x++)for(let y=0;y<9;y++){
      const [a,b]=iso(x,y);tile(x,y,'#394b47');
      // Four individually shaded limestone paving blocks per tile.
      for(let i=0;i<2;i++)for(let j=0;j<2;j++){
        const p=a+(i-j)*12.5,q=b+(i+j-1)*6.5;
        diamond(p,q,11.6,5.9,stone[rnd(x,y,i*3+j)%stone.length]);
        line(p-10,q,p,q+5,'#707c73',.7);line(p-10,q,p,q-5,'#b0ac99',.7);
        rect(p+(rnd(x,y,i+j)%8)-4,q-1,2,1,'#666f67');
      }
      if(x===4||y===4){line(a-20,b,a,b-10,'#b5a58b',1);line(a,b+10,a+20,b,'#686d64',1)}
    }
    // Compass mosaic and unobtrusive ground lighting.
    const [fa,fb]=iso(4,4);
    diamond(fa,fb,45,23,'#405e5b');diamond(fa,fb,41,21,'#b6a78a');diamond(fa,fb,36,18,'#607e78');
    for(let i=0;i<8;i++){let t=i*Math.PI/4;rect(fa+Math.cos(t)*38-1,fb+Math.sin(t)*19-1,2,2,'#dfc08a')}
    function facade(x,y,orientation,length,type){
      let [a,b]=iso(x,y),dir=orientation===0?1:-1;
      const wall=type===0?'#7d7c6c':'#8b8175',shade=type===0?'#4e6663':'#575d59';
      // Each block occupies exactly the row behind its sidewalk. Roof, parapet and dark window recesses.
      let u=dir*25,v=13, startX=a-dir*25,startY=b, w=length;
      const p=(t,hh=0)=>[startX+u*t,startY+v*t-hh];
      let A=p(0,78),B=p(w,78),C=[B[0]+dir*25,B[1]-13],D=[A[0]+dir*25,A[1]-13];
      poly([A,B,C,D],'#374b4b');poly([D,C,[C[0],C[1]+78],[D[0],D[1]+78]],shade);
      let F=p(0,0),G=p(w,0);
      poly([A,B,G,F],wall);poly([A,D,[D[0],D[1]+78],F],shade);
      // Cut stone courses and narrow copper cornice.
      for(let h=8;h<=72;h+=8)line(...p(0,h),...p(w,h),'#5b665f',.75);
      for(let k=0;k<w;k++)for(let r=0;r<8;r++){
        let t=k+(r%2)*.5;if(t<w-.1){const [q,z]=p(t,8+r*8);line(q,z,q,z+7,'#616e65',.7)}
      }
      for(const h of [4,35,69,76]){const [q,z]=p(0,h);face(q,z,dir,13/25,w*25,2,h===69?'#bfac86':'#a8a28c')}
      // Deep inset glazing with lintels, warm mullions, and reflected streaks
      for(let i=0;i<w;i++){
        for(let floor=0;floor<2;floor++){
          const t=i+.12,h=floor?59:30,[q,z]=p(t,h);
          face(q,z,dir,13/25,19,23,'#3c4946');
          face(q+dir*2,z+3,dir,13/25,15,18,floor?'#38585c':'#8e8061');
          face(q+dir*4,z+5,dir,13/25,5,15,floor?'#719494':'#d6b674');
          face(q+dir*10,z+9,dir,13/25,2,17,'#b3a487');
          face(q+dir*1,z+12,dir,13/25,17,2,'#a8a38b');
          face(q-dir,z-3,dir,13/25,21,3,'#c2b396');
        }
      }
      // Slate roof seams and vents
      for(let i=0;i<w;i++){let [q,z]=p(i,78);line(q,z,q+dir*25,z-13,'#6f7d75')}
      line(...A,...B,'#baa480',2);line(...D,...C,'#263f3d',2);
      const [q,z]=p(w*.5,78);prism(q+dir*12,z-7,9,4,5,'#83928a','#526661','#384d4a');
    }
    // Two independent rear façades make the plaza read as a civic square instead of a room.
    facade(1,0,0,3,0);facade(5,0,0,3,1);
    facade(0,1,1,3,1);facade(0,5,1,3,0);
    function planter(x,y){
      const [a,b]=iso(x,y);ellipse(a+3,b+3,25,10,'#50625a');prism(a,b-5,21,11,10,'#b3a68d','#6e796d','#4b635b');
      diamond(a,b-15,19,9,'#344d3c');
      const w=54,h=71;paint('pine',a-w/2,b-h-5,w,h,(x+y)%2===0);
      // Fragrant foliage and amber flowers under the trunk
      for(let i=0;i<13;i++){let q=rnd(x,y,i)%31-15,z=rnd(y,x,i)%10-5;rect(a+q,b-14+z,3,2,i%3?'#66856b':'#d1b477')}
    }
    function fountain(){
      ellipse(fa+3,fb+6,34,15,'#4a645e');ellipse(fa,fb+1,32,16,'#5e7370');
      ellipse(fa,fb-5,32,15,'#c2b79d');ellipse(fa,fb-5,28,12,'#536e69');
      ellipse(fa,fb-6,25,10,'#3e8584');ellipse(fa-2,fb-7,20,8,'#58a49e');
      for(let i=0;i<7;i++){let t=i*Math.PI/4;rect(fa+Math.cos(t)*29,fb-5+Math.sin(t)*13,3,1,'#e0d2b1')}
      prism(fa,fb-18,9,4,12,'#c4b99d','#858f80','#606f68');
      ellipse(fa,fb-26,14,6,'#cfbda0');ellipse(fa,fb-27,11,4,'#569b96');
      rect(fa-2,fb-40,4,15,'#aeb7a4');rect(fa,fb-41,2,4,'#e1edce');
      const tm=Date.now()/550;
      for(let i=0;i<5;i++){let t=(tm+i/5)%1,xx=fa+(i-2)*5*t,yy=fb-40+20*t*t;rect(xx,yy,1,2,'#d6e9df');}
    }
    function light(x,y){
      const [a,b]=iso(x,y);ellipse(a,b,7,3,'#53645a');rect(a-1,b-37,2,36,'#3c4642');
      rect(a-4,b-41,8,8,'#384d49');rect(a-3,b-40,6,6,'#eac689');rect(a,b-40,1,6,'#a88e63');rect(a-5,b-42,10,2,'#40544c');
    }
    const objects=blockedPlaza.filter(([x,y])=>[[1,1],[7,1],[1,7],[7,7]].some(([a,b])=>a===x&&b===y)).map(([x,y])=>[x,y,()=>planter(x,y)]);
    objects.push([4,4,fountain]);if(Array.isArray(residents)&&typeof drawResident==='function'){for(const resident of residents)objects.push([resident.x,resident.y,()=>drawResident(resident)])}else objects.push([s.x,s.y,()=>customActor(s.x,s.y)],[pet[0],pet[1],()=>actor(...pet,true)]);
    for(const [x,y] of [[2,2],[6,6],[2,6],[6,2]]){ // Floor-mounted small low profile waymarkers, traversable
      const [a,b]=iso(x,y);diamond(a,b,7,4,'#556c62');diamond(a,b,5,3,'#b4a17e');
    }
    for(const [x,y] of [[0,4],[4,0],[8,4],[4,8]])objects.push([x,y,()=>light(x,y)]);
    objects.sort((a,b)=>a[0]+a[1]-b[0]-b[1]).forEach(o=>o[2]());
  }
  function homeFloor({iso,poly,rect,tile}) {
    // Quartered smoked oak blocks: subtle individual grain, not the former checkerboard pattern.
    const woods=['#9a795b','#a38464','#947456','#a68a69','#886b52'];
    for(let x=0;x<9;x++)for(let y=0;y<9;y++){
      const [a,b]=iso(x,y);tile(x,y,'#655344');
      for(let i=0;i<3;i++){
        let d=i*8.333;
        // each strip goes from the back-left edge to the front-left/right edge
        const A=[a-25+d,b-d*.52],B=[a-25+d+8.15,b-(d+8.15)*.52];
        const C=[B[0]+25,B[1]+13],D=[A[0]+25,A[1]+13];
        poly([A,B,C,D],woods[rnd(x,y,i)%woods.length]);
        let q=3+rnd(x,y,i+8)%12;rect(A[0]+q,A[1]+q*.52,3,1,'#b79874');
      }
      poly([[a-24,b],[a,b+12],[a+24,b],[a,b+11]],'#594d40');
    }
  }
  function homeWalls({g,iso,poly,rect}) {
    const floorH=56;
    // Plaster set in a walnut frame, brick accent wall opposite the industrial glazing.
    const panel=(a,b,dir,w,h,col)=>poly([[a,b],[a+dir*w,b+w*.52],[a+dir*w,b+w*.52-h],[a,b-h]],col);
    const stroke=(a,b,c,d,col,w=1)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
    for(let i=0;i<9;i++){
      let [a,b]=iso(0,i);panel(a,b-13,-1,25,floorH,'#7d8175');
      panel(a,b-13,-1,25,10,'#485954');
      panel(a,b-13-11,-1,25,3,'#ae9a7c');
      panel(a,b-13-floorH+3,-1,25,3,'#b2b39b');
      for(let row=0;row<5;row++){
        const h=14+row*8;stroke(a,b-13-h,a-25,b-h,'#6b756c',.7);
        let t=row%2?8:16;stroke(a-t,b-13+t*.52-h,a-t,b-13+t*.52-h-7,'#68746a',.7);
      }
      const [u,v]=iso(i,0);panel(u,v-13,1,25,floorH,'#414e4d');
      panel(u,v-13,1,25,10,'#2c3937');panel(u,v-23,1,25,2,'#ac9673');
      panel(u,v-13-floorH+3,1,25,3,'#888f80');
      if(i>=2&&i<=7){
        panel(u+2,v-15,1,21,37,'#1e3239');panel(u+4,v-18,1,17,31,'#70938f');
        panel(u+4,v-33,1,17,15,'#819f9c');
        panel(u+4,v-20,1,17,12,'#4b777c');
        panel(u+4,v-31,1,17,2,'#b9c1ad');
        panel(u+12,v-14,1,2,35,'#344947');
        panel(u,v-13,1,25,2,'#b5a188');
        // Skyline visible behind glass: silhouetted neighbouring rooftop.
        poly([[u+5,v-27],[u+10,v-24],[u+10,v-28],[u+18,v-24],[u+20,v-21],[u+20,v-16],[u+5,v-24]],'#557a7b');
      }
    }
    // A wall-hung framed botanical print and long brass shelf on the brick wall.
    for(const [i,type] of [[2,0],[4,1],[6,0]]){
      let [a,b]=iso(0,i);panel(a-3,b-29,-1,19,29,'#433d35');panel(a-5,b-31,-1,15,25,'#ccb99a');panel(a-7,b-33,-1,11,21,'#455e54');
      if(type===0){stroke(a-10,b-35,a-13,b-48,'#a6b38c');rect(a-14,b-42,3,3,'#b9c090');rect(a-9,b-46,3,2,'#8eaa88')}
      else {panel(a-8,b-39,-1,9,8,'#b7a77e');panel(a-8,b-48,-1,9,2,'#c2b38a')}
    }
    // Timber entrance with glazed transom; decorative, not a new traversal route.
    let [a,b]=iso(8,0);panel(a+1,b-13,1,23,48,'#263836');panel(a+4,b-13,1,17,44,'#866b50');panel(a+7,b-17,1,11,12,'#a48a6b');panel(a+7,b-34,1,11,17,'#577779');rect(a+16,b-23,2,3,'#d9b881');
  }
  function woodlandBackdrop({g,iso,paint,poly,rect}){
    // Distant trees are outside the playable grid. The grid stays exactly nine by nine.
    for(let i=0;i<12;i++){
      let a=55+i*50,b=34+(i*31%38);g.save();g.globalAlpha=.18+(i%3)*.035;paint('pine',a-29,b-85,58,90,i%2);g.restore();
    }
    // Low fog lights only the horizon, preserving legibility of world objects.
    let fog=g.createRadialGradient(320,80,15,320,80,260);fog.addColorStop(0,'rgba(169,189,133,.12)');fog.addColorStop(1,'rgba(169,189,133,0)');g.fillStyle=fog;g.fillRect(20,-130,600,300);
  }
  function woodlandDetails({iso,poly,rect,g}){
    for(let x=0;x<9;x++)for(let y=0;y<9;y++){
      let [a,b]=iso(x,y),n=rnd(x,y);
      // Fallen needles, tiny ferns and weathered stone fragments.
      if(n%4===0){poly([[a-12,b+1],[a-7,b-4],[a-1,b-2],[a+1,b+3],[a-8,b+5]],'#475b49');poly([[a-11,b+1],[a-7,b-4],[a-1,b-2],[a-5,b+1]],'#8b9278')}
      if(n%3===0){for(let j=0;j<5;j++){let q=a-11+j*3,z=b-2+(j%2)*3;rect(q,z-2,1,4,'#324b37');rect(q-2,z-2,2,1,'#93a575');rect(q+1,z-3,2,1,'#728f60')}}
      if(n%5===0){rect(a+6,b-3,3,2,'#bc9f6c');rect(a+9,b-1,2,2,'#c8b287');rect(a+5,b+1,2,1,'#b2a174')}
    }
  }
  return {plaza,blockedPlaza,homeWalls,homeFloor,woodlandBackdrop,woodlandDetails};
})();
