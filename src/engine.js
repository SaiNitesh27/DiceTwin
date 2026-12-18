'use strict';
// SI units, right-handed coordinates, Z up. Quaternions are [w,x,y,z].
const Lab=(()=>{
const {abs,min,max,sqrt,hypot,sin,cos,PI}=Math;
const clamp=(x,a,b)=>max(a,min(b,x));
function mul([a,b,c,d],[e,f,g,h]){
 return [a*e-b*f-c*g-d*h,a*f+b*e+c*h-d*g,a*g-b*h+c*e+d*f,a*h+b*g-c*f+d*e];
}
function spin([w,a,b,c],[x,y,z]){
 const i=2*(b*z-c*y),j=2*(c*x-a*z),k=2*(a*y-b*x);
 return [x+w*i+b*k-c*j,y+w*j+c*i-a*k,z+w*k+a*j-b*i];
}
const normals=[null,[0,0,1],[0,-1,0],[1,0,0],[-1,0,0],[0,1,0],[0,0,-1]];
function top(q){
 let face=0,up=-1;
 for(let i=1;i<=6;i++){const z=spin(q,normals[i])[2];if(z>up){up=z;face=i}}
 return {face,up};
}
function initial(f,angle){
 const [x,y,z]=normals[f],k=sqrt(0.5);
 return mul([cos(angle/2),0,0,sin(angle/2)],z===1?[1,0,0,0]:z===-1?[0,1,0,0]:[k,y*k,-x*k,0]);
}
// A sparse patch matcher. The reference never adapts, to limit cumulative drift.
function tracker(frame,W,H,box){
 const {x,y,w,h}=box;
 let px=Math.round(x+w/2),py=Math.round(y+h/2),dx=0,dy=0;
 const sample=[],ref=[];
 for(let j=-6;j<=6;j++)for(let i=-8;i<=8;i++){
  const off=Math.round(j*h/14)*W+Math.round(i*w/18);
  sample.push(off);ref.push(frame[py*W+px+off]);
 }
 const sx=Math.ceil(w*.45),sy=Math.ceil(h*.43);
 const step=max(2,Math.round(w/30)),range=min(W*.35,max(12,w*.62));
 return function match(pixels){
  let bx=px,by=py,best=Infinity,err=0;
  function scan(cx,cy,r,s){
   for(let yy=max(sy,cy-r);yy<=min(H-sy-1,cy+r);yy+=s)
    for(let xx=max(sx,cx-r);xx<=min(W-sx-1,cx+r);xx+=s){
     const id=yy*W+xx;
     let cost=0;
     for(let k=0;k<sample.length;k++)cost+=min(70,abs(pixels[id+sample[k]]-ref[k]));
     const raw=cost/sample.length;
     cost=raw+2.2*hypot(xx-px-dx*.25,yy-py-dy*.25)/range;
     if(cost<best){best=cost;bx=xx;by=yy;err=raw}
    }
  }
  scan(px,py,Math.ceil(range),step);scan(bx,by,step,1);
  dx=bx-px;dy=by-py;px=bx;py=by;
  return {x:px,y:py,error:err};
 };
}
// Dark or saturated red pips on light dice, in a tightly selected face.
function pips({data,width:w,height:h}){
 const n=w*h,mask=new Uint8Array(n),hist=new Uint32Array(256),L=new Uint8Array(n);
 for(let i=0;i<n;i++){
  const j=4*i;L[i]=(data[j]+2*data[j+1]+data[j+2])/4;hist[L[i]]++;
 }
 let bg=0,total=0;
 while(bg<255&&(total+=hist[bg])<n*.72)bg++;
 for(let i=0;i<n;i++)mask[i]=+(L[i]<bg*.68);
 const dots=[],stack=[];
 for(let i=0;i<n;i++)if(mask[i]){
  mask[i]=0;stack.push(i);
  let area=0,x=0,y=0,l=w,r=0,t=h,b=0;
  while(stack.length){
   const j=stack.pop(),u=j%w,v=Math.floor(j/w);
   area++;x+=u;y+=v;l=min(l,u);r=max(r,u);t=min(t,v);b=max(b,v);
   for(const k of [j-w,j+w,u?j-1:-1,u<w-1?j+1:-1])if(mask[k]){mask[k]=0;stack.push(k)}
  }
  const ratio=(r-l+1)/(b-t+1);
  if(area>n*.005&&area<n*.18&&ratio>.32&&ratio<3.2&&area/((r-l+1)*(b-t+1))>.36&&l>0&&r<w-1&&t>0&&b<h-1)
   dots.push({x:x/area/w,y:y/area/h});
 }
 return dots;
}
// Transient candidates from short-hop first differences. No model labels.
function sound(samples,rate,start,end){
 const hop=Math.round(rate*.005),wave=[],energy=[],hits=[];
 for(let i=Math.floor(start*rate);i<min(end*rate,samples.length);i+=hop){
  let a=0,e=0;
  for(let j=i;j<min(samples.length,i+hop,Math.floor(end*rate));j++){
   a=max(a,abs(samples[j]));e+=(samples[j]-(samples[j-1]||0))**2;
  }
  wave.push(a);energy.push(sqrt(e/hop));
 }
 const peak=Math.max(0,...energy);
 for(let i=1;i<energy.length-1;i++){
  const e=energy[i];
  if(e<.0001||e<peak*.055||e<energy[i-1]||e<=energy[i+1])continue;
  const prev=energy.slice(max(i-10,0),i);
  if(e<1.55*prev.reduce((s,v)=>s+v,0)/prev.length)continue;
  const hit={t:i*hop/rate,strength:e/peak},last=hits[hits.length-1];
  if(last&&hit.t-last.t<.028){if(hit.strength>last.strength)hits[hits.length-1]=hit}
  else hits.push(hit);
 }
 return {wave,hits};
}
// Smooth measured displacements and interpolate the moving wall at each substep.
function path(points,scale){
 const filtered=points.map((p,i)=>{
  const a=points[i-1]||p,b=points[i+1]||p;
  return {t:p.t,x:(a.x+4*p.x+b.x)/6,y:(a.y+4*p.y+b.y)/6};
 });
 return filtered.map(p=>({t:p.t,x:(p.x-filtered[0].x)*scale,y:(filtered[0].y-p.y)*scale}));
}
function random(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
const Hz=360;
function simulate(path,settings,seed,save=false){
 const rng=random(seed),dt=1/Hz,side=settings.side/1000,d=side/2;
 const radius=settings.diameter/2000,invI=6/(side*side);
 const restitution=.24+rng()*.31,mu=.21+.23*rng(),gain=.90+.2*rng();
 const startFace=settings.face||Math.floor(rng()*6)+1;
 let q=initial(startFace,rng()*PI*2),x=(rng()-.5)*d,y=(rng()-.5)*d,z=d;
 let vx=0,vy=0,vz=0,wx=0,wy=0,wz=0,cx=0,cy=0,ux=0,uy=0,index=1;
 const corners=[],history=[],contacts=[];
 for(let i=0;i<8;i++)corners.push([i&1?d:-d,i&2?d:-d,i&4?d:-d]);
 let strongest=0;
 // Sequential impulses for each penetrating corner including rotational inertia.
 function resolve(rx,ry,rz,nx,ny,nz,depth,wall){
  const corr=.23*max(0,depth-.000008);
  x+=nx*corr;y+=ny*corr;z+=nz*corr;
  const a=vx+wy*rz-wz*ry-(wall?ux:0),b=vy+wz*rx-wx*rz-(wall?uy:0),c=vz+wx*ry-wy*rx;
  const vn=a*nx+b*ny+c*nz;
  if(vn>=0)return;
  strongest=max(strongest,-vn);
  const rn=rx*nx+ry*ny+rz*nz;
  const impulse=-(1+(vn<-.22?restitution:0))*vn/(1+invI*(3*d*d-rn*rn));
  const tx=a-vn*nx,ty=b-vn*ny,tz=c-vn*nz;
  const friction=min(.27,mu*impulse/(sqrt(tx*tx+ty*ty+tz*tz)+1e-9));
  const jx=impulse*nx-friction*tx,jy=impulse*ny-friction*ty,jz=impulse*nz-friction*tz;
  vx+=jx;vy+=jy;vz+=jz;
  wx+=(ry*jz-rz*jy)*invI;wy+=(rz*jx-rx*jz)*invI;wz+=(rx*jy-ry*jx)*invI;
 }
 const N=Math.ceil((path[path.length-1].t+1.25)*Hz);
 for(let s=0;s<=N;s++){
  const t=s*dt;
  while(index<path.length-1&&path[index].t<t)index++;
  const p=path[index-1],b=path[index],u=clamp((t-p.t)/(b.t-p.t),0,1);
  const targetX=(p.x+(b.x-p.x)*u)*gain,targetY=(p.y+(b.y-p.y)*u)*gain;
  // Bound wall speed during tracking glitches so the cube cannot skip the wall.
  const rate=min(1,2.6*dt/(hypot(targetX-cx,targetY-cy)+1e-12));
  ux=(targetX-cx)*rate/dt;uy=(targetY-cy)*rate/dt;cx+=ux*dt;cy+=uy*dt;
  vz-=9.81*dt;x+=vx*dt;y+=vy*dt;z+=vz*dt;
  const rot=mul([1,wx*dt/2,wy*dt/2,wz*dt/2],q),mag=hypot(...rot);
  q=rot.map(v=>v/mag);
  strongest=0;
  for(let k=0;k<8;k++){
   const [rx,ry,rz]=spin(q,corners[(k+s)%8]);
   const dx=x+rx-cx,dy=y+ry-cy,dist=sqrt(dx*dx+dy*dy);
   if(dist>radius)resolve(rx,ry,rz,-dx/dist,-dy/dist,0,dist-radius,true);
   if(z+rz<0)resolve(rx,ry,rz,0,0,1,-z-rz,false);
   if(z+rz>radius*2)resolve(rx,ry,rz,0,0,-1,z+rz-radius*2,false);
  }
  const damp=z<1.23*d?.987:.998;
  wx*=damp;wy*=damp;wz*=damp;
  if(save){
   if(strongest>.24&&(!contacts.length||t-contacts[contacts.length-1].t>.022))contacts.push({t,strength:strongest});
   if(s%6===0||s===N)history.push({t,x,y,z,cx,cy,q,speed:hypot(vx,vy,vz),omega:hypot(wx,wy,wz)});
  }
 }
 const end=top(q);
 return {face:end.up>.97&&hypot(vx,vy,vz)<.09&&hypot(wx,wy,wz)<8?end.face:0,history,contacts};
}
return {simulate,initial,top,spin,normals,tracker,path,pips,sound,clamp,Hz};
})();
if(typeof module!=='undefined')module.exports=Lab;
