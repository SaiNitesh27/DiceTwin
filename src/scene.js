'use strict';
const pipPattern=[[],[[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],[[-1,-1],[1,1],[-1,1],[1,-1]],[[0,0],[-1,-1],[1,1],[-1,1],[1,-1]],[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
function canvas2d(el){
 const d=Math.min(devicePixelRatio||1,2),w=el.clientWidth,h=el.clientHeight;
 el.width=w*d;el.height=h*d;
 const c=el.getContext('2d');c.scale(d,d);
 return [c,w,h];
}
function drawScene(el,settings,run,time,angle,zoom){
 const [c,W,H]=canvas2d(el),R=settings.diameter/2000,D=settings.side/2000;
 const {sin,cos,PI}=Math,cs=cos(angle),sn=sin(angle),tilt=.61,vert=Math.sqrt(1-tilt*tilt);
 const i=run?Math.min(run.history.length-1,Math.max(0,Math.round(time*60))):0;
 const p=run?run.history[i]:{x:0,y:0,z:D,cx:0,cy:0,q:Lab.initial(settings.face||3,.2)};
 const scale=Math.min(H*.31,W*.35)/R*zoom;
 const view=[sn*vert,-cs*vert,tilt];
 function project(x,y,z){
  x-=p.cx;y-=p.cy;
  return [W/2+scale*(x*cs+y*sn),H*.58+scale*((x*sn-y*cs)*tilt-(z-.52*R)*vert)];
 }
 function line(arr,color,width=1,fill=null){
  c.beginPath();arr.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(color){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 }
 c.fillStyle='#eeefe9';c.fillRect(0,0,W,H);
 for(let k=-18;k<=18;k++){
  const x=(Math.round(p.cx/D/2)+k)*D*2,y=(Math.round(p.cy/D/2)+k)*D*2;
  line([project(x,p.cy-12*R,0),project(x,p.cy+12*R,0)],'#dee2db');
  line([project(p.cx-12*R,y,0),project(p.cx+12*R,y,0)],'#dee2db');
 }
 function ring(z,r,start=0,span=PI*2){
  return Array.from({length:81},(_,j)=>{const a=start+span*j/80-angle;return project(p.cx+r*cos(a),p.cy+r*sin(a),z)});
 }
 line(ring(0,R),'#6c9995',1.4,'#458e8010');
 const shadow=project(p.x,p.y,0);
 c.save();c.translate(...shadow);c.scale(1,tilt);
 const shade=c.createRadialGradient(0,0,0,0,0,D*scale*2.5);
 shade.addColorStop(0,'#1a302974');shade.addColorStop(1,'#253c3400');c.fillStyle=shade;c.fillRect(-W,-W,W*2,W*2);c.restore();
 for(let k=0;k<=6;k++)line(ring(k*R/3,R,0,PI),'#40726c50');
 for(let j=0;j<=16;j++){
  const a=PI*j/16-angle,x=p.cx+R*cos(a),y=p.cy+R*sin(a);
  line([project(x,y,0),project(x,y,2*R)],'#40726c38');
 }
 if(run){
  const trail=run.history.slice(Math.max(0,i-63),i+1);
  c.lineJoin='round';
  line(trail.map(s=>project(s.x,s.y,s.z)),'#dc7536',2.4);
  if(run.contacts.some(e=>time>=e.t&&time-e.t<.06)){
   c.beginPath();c.arc(...project(p.x,p.y,p.z),D*scale*2,0,PI*2);c.strokeStyle='#ea7330';c.lineWidth=2;c.stroke();
  }
 }
 const dot=(v,u)=>v.reduce((a,k,j)=>a+k*u[j],0);
 const cross=([a,b,d],[x,y,z])=>[b*z-d*y,d*x-a*z,a*y-b*x];
 for(let f=1;f<=6;f++){
  const n=Lab.spin(p.q,Lab.normals[f]);if(dot(view,n)<=0)continue;
  const u=Lab.spin(p.q,f===3||f===4?[0,1,0]:[1,0,0]),v=cross(n,u);
  const point=(a,b)=>project(...n.map((k,j)=>[p.x,p.y,p.z][j]+D*(k+a*u[j]+b*v[j])));
  const l=Math.round(218+35*dot(n,[-.4,-.24,.82]));
  c.lineJoin='round';
  line([point(-1,-1),point(-1,1),point(1,1),point(1,-1)],'#a8ada4',1,'rgb('+l+','+(l+2)+','+(l-3)+')');
  for(const [a,b] of pipPattern[f]){
   line(Array.from({length:21},(_,j)=>point(a*.54+.152*cos(j*PI/10),b*.54+.152*sin(j*PI/10))),null,0,f===1||f===4?'#c34a2e':'#1e3633');
  }
 }
 for(let k=1;k<6;k++)line(ring(k*R/3,R,PI,PI),'#40726c29');
 for(let j=0;j<=16;j++){
  const a=PI*j/16-angle,x=p.cx+R*cos(a),y=p.cy+R*sin(a);
  line([project(x,y,0),project(x,y,2*R)],'#40726c2d');
 }
 line(ring(2*R,R),'#578c86',1.2,'#81af9d0a');
 line(ring(0,R,PI,PI),'#417974',1.5);
 return p;
}
