'use strict';
const $=id=>document.getElementById(id),v=$('video'),limit=Lab.clamp;
let source,url,zone,report,observed,selecting='',drag,ready=false,busy=false,abort=false,loop=false;
let angle=.49,zoom=1,orbit,selected=0,settling=0,token=0;
const fmt=n=>Number(n).toFixed(2),delay=ms=>new Promise(r=>setTimeout(r,ms));
function status(s,bad=false){$('status').textContent=s;$('status').className=bad?'warn':''}
function settings(){return {side:+$('side').value,diameter:+$('diam').value,face:+$('initial').value}}
function enable(){
 for(const id of ['open','camera','start','end','diam','side','initial','trials','reset'])$(id).disabled=busy;
 for(const id of ['play','box','markStart','markEnd','read','seek','run'])$(id).disabled=busy||!ready;
 for(const id of ['exportBtn','trial','replay'])$(id).disabled=!report||busy;
 $('cancel').hidden=!busy;$('run').hidden=busy;
}
function mode(s){
 selecting=s;drag=null;
 $('mode').hidden=!s;$('mode').textContent=s==='cup'?'Drag around the cup rim':'Drag around the top dots';
 $('box').classList.toggle('on',s==='cup');$('read').classList.toggle('on',s==='face');
 $('overlay').style.cursor=s?'crosshair':'default';overlay();
}
function stop(){loop=false;settling=0;v.pause()}
function clearReport(){
 report=null;observed=null;selected=0;settling=0;loop=false;
 $('trial').options.length=0;$('trial').add(new Option('—'));$('quality').textContent='';$('faceLabel').textContent='—';
 enable();summary();render();
}
function reset(){
 stop();zone=null;mode('');$('initial').value='0';$('start').value=0;$('end').value=ready?fmt(Math.min(v.duration,5)):5;
 if(ready)v.currentTime=0;clearReport();
 status(ready?'Pause just before shaking. Choose Mark cup and draw across the full rim.':'Open a recording, then draw a box around the cup just before the shake.');
}
$('reset').onclick=reset;
$('guide').onclick=()=>$('help').showModal();
$('open').onclick=$('drop').onclick=()=>$('file').click();
$('file').onchange=e=>{if(e.target.files.length)load(e.target.files[0]);e.target.value=''};
document.ondragover=e=>e.preventDefault();
document.ondrop=e=>{e.preventDefault();if(!busy&&e.dataTransfer.files[0])load(e.dataTransfer.files[0])};
function load(file){
 stop();token++;ready=false;source=file;zone=null;mode('');clearReport();
 if(url)URL.revokeObjectURL(url);
 $('drop').hidden=true;$('fileLabel').textContent=file.name;$('size').textContent='LOADING';
 status('Opening recording…');url=URL.createObjectURL(file);v.src=url;v.load();
}
function problem(message){
 ready=false;enable();$('drop').hidden=false;$('size').textContent='UNAVAILABLE';status(message,true);
}
v.onerror=()=>problem('This file could not be decoded. Try an H.264 MP4 or VP9 WebM.');
v.onloadeddata=async()=>{
 const current=token;
 if(!Number.isFinite(v.duration)){
  v.currentTime=1e8;
  for(let i=0;i<100&&!Number.isFinite(v.duration);i++)await delay(30);
 }
 if(current!==token)return;
 if(!v.videoWidth||!Number.isFinite(v.duration)||v.duration>90.2||v.duration<.3)return problem('Use a video between 0.3 and 90 seconds.');
 ready=true;$('seek').max=v.duration;$('size').textContent=v.videoWidth+' × '+v.videoHeight;
 reset();mode('cup');
};
function bounds(){
 const w=$('stage').clientWidth,h=$('stage').clientHeight,scale=Math.min(w/v.videoWidth,h/v.videoHeight);
 const width=v.videoWidth*scale,height=v.videoHeight*scale;
 return {x:(w-width)/2,y:(h-height)/2,w:width,h:height};
}
function point(e){
 const r=$('overlay').getBoundingClientRect(),b=bounds();
 return [limit((e.clientX-r.left-b.x)/b.w,0,1),limit((e.clientY-r.top-b.y)/b.h,0,1)];
}
function rect([a,b],[x,y]){return {x:Math.min(a,x),y:Math.min(b,y),w:Math.abs(a-x),h:Math.abs(b-y)}}
function overlay(){
 const [c]=canvas2d($('overlay'));if(!ready)return;
 const b=bounds(),t=v.currentTime-(+$('start').value);
 let box=zone;
 if(report&&zone&&t>=0&&t<=report.duration+.02){
  const p=report.points[Math.round(limit(t/report.duration,0,1)*(report.points.length-1))];
  box={...zone,x:p.x/report.width-zone.w/2,y:p.y/report.height-zone.h/2};
 }else if(Math.abs(t)>.05)box=null;
 if(drag)box=rect(drag.a,drag.b);
 if(!box)return;
 const x=b.x+b.w*box.x,y=b.y+b.h*box.y,w=b.w*box.w,h=b.h*box.h;
 c.strokeStyle='#122e2a';c.lineWidth=3;c.strokeRect(x,y,w,h);
 c.strokeStyle='#7fffd4';c.lineWidth=1.6;c.strokeRect(x,y,w,h);
 c.fillStyle='#7fffd4';c.fillRect(x+w/2-2,y+h/2-2,4,4);
}
$('box').onclick=()=>{stop();mode('cup')};
$('read').onclick=()=>{stop();mode(selecting==='face'?'':'face')};
$('overlay').onpointerdown=e=>{
 if(!ready||busy||!selecting)return;stop();e.currentTarget.setPointerCapture(e.pointerId);
 drag={a:point(e),b:point(e)};overlay();
};
$('overlay').onpointermove=e=>{if(drag){drag.b=point(e);overlay()}};
$('overlay').onpointercancel=()=>{drag=null;overlay()};
$('overlay').onpointerup=e=>{
 if(!drag)return;
 const b=rect(drag.a,point(e)),op=selecting;drag=null;
 if(b.w*v.videoWidth<12||b.h*v.videoHeight<10){status('Drag a larger box inside the video.',true);overlay();return}
 mode('');
 if(op==='face')return countFace(b);
 if(b.w<.05||b.h<.035){mode('cup');status('The cup is too small to track. Film closer or mark a larger area.',true);return}
 zone=b;$('start').value=v.currentTime.toFixed(3);
 if(+$('end').value<v.currentTime+.3)$('end').value=fmt(Math.min(v.duration,v.currentTime+4));
 clearReport();status('Cup marked. Scrub to just before the reveal, set the end and run analysis.');
};
function countFace(b){
 const cv=$('crop'),c=cv.getContext('2d');cv.width=Math.max(1,Math.round(v.videoWidth*b.w));cv.height=Math.max(1,Math.round(v.videoHeight*b.h));
 cv.style.width='230px';
 c.drawImage(v,b.x*v.videoWidth,b.y*v.videoHeight,b.w*v.videoWidth,b.h*v.videoHeight,0,0,cv.width,cv.height);
 const dots=Lab.pips(c.getImageData(0,0,cv.width,cv.height));
 for(const d of dots){c.beginPath();c.arc(d.x*cv.width,d.y*cv.height,Math.min(cv.height,cv.width)*.14,0,Math.PI*2);c.lineWidth=Math.max(1,cv.width/100);c.strokeStyle='#00f1ae';c.stroke()}
 const n=dots.length;
 $('suggest').textContent=n+' candidate dots. Check the circles and correct the count if needed.';
 $('actual').value=n>=1&&n<=6?n:'';$('confirm').showModal();
 $('accept').onclick=()=>{
  if(!$('actual').value)return;
  const face=+$('actual').value;
  $('confirm').close();$('faceLabel').textContent='Face '+face;
  if(report&&v.currentTime>=report.end-.01){
   observed={t:v.currentTime,face,detected:n};summary();
  }else if(!report&&v.currentTime<=+$('start').value+.01){
   $('initial').value=face;status('Starting face saved. Mark the cup at the start of the shake.');
  }else status('To log a result, run the analysis and read the face after the selected end.',true);
 };
}
$('retry').onclick=()=>{$('confirm').close();mode('face')};
for(const id of ['start','end','side','diam','initial','trials'])$(id).onchange=()=>{
 stop();if(id==='start'){zone=null;v.currentTime=limit(+$('start').value,0,v.duration||0);mode('cup')}
 clearReport();status(zone?'Settings changed. Run analysis to update the results.':'Mark the cup at the start of the shake.');
};
$('markStart').onclick=()=>{stop();$('start').value=v.currentTime.toFixed(3);$('start').onchange()};
$('markEnd').onclick=()=>{stop();$('end').value=v.currentTime.toFixed(3);$('end').onchange()};
function seek(t){stop();if(ready&&!busy)v.currentTime=limit(t,0,v.duration)}
$('seek').oninput=()=>seek(+$('seek').value);
$('speed').onchange=()=>v.playbackRate=+$('speed').value;
$('play').onclick=()=>{
 if(!v.paused||loop)return stop();
 settling=0;
 mode('');loop=false;v.playbackRate=+$('speed').value;v.play().catch(e=>status(e.message,true));
};
$('replay').onclick=()=>{
 stop();mode('');v.currentTime=report.start;loop=true;v.playbackRate=+$('speed').value;v.play().catch(e=>status(e.message,true));
};
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||/INPUT|BUTTON|SELECT/.test(e.target.tagName)||busy||!ready)return;
 if(e.key==='Escape')mode('');
 if(e.code==='Space'){e.preventDefault();$('play').click()}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(v.currentTime+(e.key==='ArrowLeft'?-1:1)/30)}
});
function frameAt(t){
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{cleanup();reject(Error('Video seek timed out. Try a shorter MP4.'))},8000);
  function cleanup(){clearTimeout(timeout);v.removeEventListener('seeked',done)}
  function done(){cleanup();resolve()}
  if(!v.seeking&&Math.abs(v.currentTime-t)<.00001)return done();
  v.addEventListener('seeked',done);v.currentTime=t;
 });
}
async function audio(start,end){
 if(source.size>128*1024*1024)return null;
 try{
  const ctx=new OfflineAudioContext(1,1,24000),buf=await ctx.decodeAudioData(await source.arrayBuffer());
  if(!buf.length)return null;
  return Lab.sound(buf.getChannelData(0),buf.sampleRate,start,end);
 }catch{return null}
}
function check(){if(abort)throw Error('Analysis cancelled. Your selection is still available.')}
$('cancel').onclick=()=>{abort=true;status('Stopping…')};
$('run').onclick=async()=>{
 stop();mode('');
 const start=+$('start').value,end=Math.min(v.duration,+$('end').value),duration=end-start;
 const config=settings(),trials=+$('trials').value;
 if(!zone){mode('cup');return status('Draw a box around the cup rim at the start of the shake.',true)}
 if(start<0||duration<.299||duration>15.001||+$('end').value>v.duration+.01)return status('Select 0.3–15 seconds within the recording.',true);
 if(config.diameter<35||config.diameter>180||config.side<8||config.side>35||config.diameter<config.side*2.2)
  return status('Use a 35–180 mm cup at least 2.2 times the width of an 8–35 mm die.',true);
 abort=false;busy=true;clearReport();
 try{
  const cv=document.createElement('canvas'),c=cv.getContext('2d',{willReadFrequently:true});
  const ratio=Math.min(1,420/Math.max(v.videoWidth,v.videoHeight));
  const width=cv.width=Math.round(v.videoWidth*ratio),height=cv.height=Math.round(v.videoHeight*ratio);
  const b={x:zone.x*width,y:zone.y*height,w:zone.w*width,h:zone.h*height};
  if(b.w<14||b.h<8)throw Error('The marked patch is too small. Select more of the cup.');
  const n=Math.max(2,Math.round(duration*30)),points=[];
  let match;const soundPromise=audio(start,end);
  for(let i=0;i<=n;i++){
   check();const t=i*duration/n;
   status('Tracking the cup · '+i+' / '+n);await frameAt(Math.min(v.duration-.001,start+t));
   c.drawImage(v,0,0,width,height);
   const rgba=c.getImageData(0,0,width,height).data,gray=new Uint8Array(width*height);
   for(let j=0;j<gray.length;j++)gray[j]=(rgba[4*j]*2+rgba[4*j+1]*5+rgba[4*j+2])/8;
   if(!match)match=Lab.tracker(gray,width,height,b);
   points.push({t,...match(gray)});
  }
  const track=Lab.path(points,config.diameter/1000/b.w);
  const runs=[],counts=Array(7).fill(0);
  for(let i=0;i<trials;i++){
   if(i%4===0){status('Simulating · '+i+' / '+trials);await delay(0);check()}
   const seed=45283+31337*i;
   const run=Lab.simulate(track,config,seed,true);
   counts[run.face]++;runs.push({...run,seed});
  }
  const sound=await soundPromise;check();
  report={start,end,duration,width,height,points,track,config,counts,runs,sound};
  $('trial').options.length=0;runs.forEach((r,i)=>$('trial').add(new Option(String(i+1).padStart(2,'0'),i)));
  const poor=points.filter(p=>p.error>27).length;
  $('quality').textContent=poor+' / '+points.length+' high-error samples · '+(sound?sound.hits.length+' audio peaks':'Audio unavailable');
  status(poor>points.length*.18?'Tracking is uncertain. Review the box in replay before interpreting the results.':'Ready. Check the replay, then scrub to the reveal and select Read face.',poor>points.length*.18);
  summary();v.currentTime=start;
 }catch(e){status(e.message,true)}
 finally{busy=false;enable();render()}
};
function summary(){
 const counts=report?.counts||Array(7).fill(0),n=report?.runs.length||0,best=Math.max(...counts.slice(1));
 $('sampleSize').textContent=n?n+' RUNS · '+counts[0]+' UNSETTLED':'NO TRIALS';
 $('bins').textContent='';
 for(let i=1;i<=6;i++){
  const bin=document.createElement('div'),pct=n?counts[i]*100/n:0;
  bin.className='bin'+(best&&counts[i]===best?' best':'');
  const dots=pipPattern[i].map(([x,y])=>'<circle cx="'+(12+6*x)+'" cy="'+(12+6*y)+'" r="2.1" fill="#203e39"/>').join('');
  bin.innerHTML='<span><svg width="25" height="25" viewBox="0 0 24 24"><rect x="1" y="1" width="22" height="22" rx="5" fill="white" stroke="#bdcac3"/>'+dots+'</svg><b>'+(n?pct.toFixed(1)+'%':'—')+'</b></span><div><em style="width:'+pct+'%"></em></div>';
  bin.title='Face '+i+' · '+counts[i]+' runs';$('bins').append(bin);
 }
 $('verdict').textContent=(observed?'Observed face '+observed.face+' at '+fmt(observed.t)+' s. '+counts[observed.face]+' of '+n+' trials ended on this face. ':'')+'These frequencies describe the model. A hidden die’s actual face cannot be read through the cup.';
}
function graph(t){
 const [c,w,h]=canvas2d($('graph')),l=w<510?96:139,right=w-19,span=right-l;
 const d=report?report.duration+1.25:Math.max(.01,ready?v.duration:5),pos=s=>l+span*s/d;
 c.font='11px Segoe UI, sans-serif';c.fillStyle='#65726e';
 const ticks=w<550?4:8;
 for(let j=0;j<=ticks;j++){
  const x=pos(j*d/ticks);c.fillRect(x,11,.18,88);c.textAlign='center';c.fillText((j*d/ticks).toFixed(1)+'s',x,118);
 }
 c.textAlign='left';
 if(report){c.fillStyle='#f6f4ee';c.fillRect(pos(report.duration),8,right-pos(report.duration),91)}
 const colors=['#168574','#835bb9','#d97832'];
 ['Audio','Audio peaks','Sim contacts'].forEach((label,j)=>{
  const y=23+j*32;c.fillStyle='#e2e8e3';c.fillRect(l,y,span,1);
  c.fillStyle=colors[j];c.fillRect(16,y-3,5,6);c.fillStyle='#556660';c.fillText(label,27,y+4);
 });
 if(report){
  if(report.sound){
   const {wave,hits}=report.sound,peak=Math.max(.0001,...wave);
   c.fillStyle=colors[0];wave.forEach((a,j)=>c.fillRect(pos(j*.005),23-13*a/peak,Math.max(1,span*.005/d),26*a/peak));
   c.fillStyle=colors[1];hits.forEach(e=>c.fillRect(pos(e.t),55-12*e.strength,1.5,24*e.strength));
  }else c.fillText('No decodable audio',l+8,19);
  c.fillStyle=colors[2];report.runs[selected].contacts.forEach(e=>c.fillRect(pos(e.t),76,1.5,22));
 }else if(ready){
  c.fillStyle='#197c6312';c.fillRect(pos(+$('start').value),8,pos(+$('end').value)-pos(+$('start').value),91);
 }
 c.fillStyle='#1a3c36';c.fillRect(pos(limit(t,0,d)),6,1.6,95);
 $('graph').onclick=e=>{
  if(!ready||busy)return;
  const at=limit((e.offsetX-l)*d/span,0,d);
  seek((report?.start||0)+Math.min(at,report?.duration||d));
  if(report&&at>report.duration)settling=at-report.duration;
  render();
 };
}
function render(){
 const s=report?.config||settings(),r=report?.runs[selected],t=(v.currentTime||0)-(report?.start||0)+settling;
 const p=drawScene($('sim'),{...s,side:limit(s.side,8,35),diameter:limit(s.diameter,35,180)},r,t,angle,zoom);
 $('stats').textContent=r?fmt(p.speed)+' m/s   ·   '+fmt(p.omega)+' rad/s':'Ø '+s.diameter+' mm   ·   '+s.side+' mm die';
 $('simLabel').textContent=r?'SIM · 360 Hz':'SETUP · 360 Hz';
 $('outcome').textContent=r?(r.face?'Final face '+r.face:'Unsettled')+' · '+r.contacts.length+' contacts':'Waiting for motion';
 $('clock').textContent=fmt(v.currentTime||0)+' / '+fmt(ready?v.duration:0)+' s';
 $('play').textContent=v.paused&&!loop?'▶':'Ⅱ';
 $('seek').value=v.currentTime||0;overlay();graph(t);
}
let lastTime=0;
function tick(now){
 if(!busy&&ready&&(!v.paused||loop)){
  if(loop&&report&&(v.currentTime>=report.end-.005||v.ended)){
   if(!v.paused){v.pause();v.currentTime=report.end}
   settling=Math.min(1.25,settling+(now-lastTime)*v.playbackRate/1000);
   if(settling>=1.25)loop=false;
  }
  render();
 }
 lastTime=now;requestAnimationFrame(tick);
}
for(const event of ['seeked','pause','play','ended'])v.addEventListener(event,()=>{if(!busy)render()});
$('trial').onchange=()=>{selected=+$('trial').value;render()};
$('sim').onpointerdown=e=>{orbit=[e.clientX,angle];e.target.setPointerCapture(e.pointerId)};
$('sim').onpointermove=e=>{if(orbit){angle=orbit[1]+(e.clientX-orbit[0])*.012;render()}};
$('sim').onlostpointercapture=()=>orbit=null;
$('plus').onclick=()=>{zoom=Math.min(2.6,zoom*1.2);render()};
$('minus').onclick=()=>{zoom=Math.max(.45,zoom/1.2);render()};
$('exportBtn').onclick=()=>$('save').showModal();
function download(name,content,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);$('save').close();
}
$('json').onclick=()=>{
 const {runs,...data}=report;
 const result={version:1,units:'m, s, rad except dimensions in mm, points in tracking pixels, box normalized',box:zone,...data,observed,
  runs:runs.map(({seed,face,contacts})=>({seed,face,contacts})),selectedTrial:selected+1,trajectory:runs[selected].history};
 download('DiceTwin-report.json',JSON.stringify(result,(k,v)=>typeof v==='number'?+v.toFixed(7):v),'application/json');
};
$('csv').onclick=()=>{
 const rows=['seconds,die_x_m,die_y_m,die_z_m,cup_x_m,cup_y_m,qw,qx,qy,qz,speed_m_s,omega_rad_s'];
 for(const p of report.runs[selected].history)rows.push([p.t,p.x,p.y,p.z,p.cx,p.cy,...p.q,p.speed,p.omega].join(','));
 download('DiceTwin-trial-'+(selected+1)+'.csv',rows.join('\r\n'),'text/csv');
};
let stream,recorder,timer,discard;
function closeStream(){
 clearInterval(timer);stream?.getTracks().forEach(t=>t.stop());$('live').srcObject=null;stream=null;
}
$('camera').onclick=async()=>{
 if(!navigator.mediaDevices||!window.MediaRecorder)return status('Camera unavailable. Import a recording instead.',true);
 try{
  $('camera').disabled=true;stream=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
  $('live').srcObject=stream;$('capture').textContent='Record';$('elapsed').textContent='Ready to record up to 90 seconds.';
  $('rec').showModal();
 }catch{closeStream();status('Allow camera and microphone access, or import an existing clip.',true)}
 finally{$('camera').disabled=busy}
};
$('capture').onclick=()=>{
 if(recorder?.state==='recording'){recorder.stop();clearInterval(timer);return}
 try{
  const chunks=[];discard=false;recorder=new MediaRecorder(stream);
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  recorder.onstop=()=>{
   const type=recorder.mimeType;closeStream();$('rec').close();
   if(discard||!chunks.length)return;
   load(new File(chunks,'Camera.'+(type.includes('mp4')?'mp4':'webm'),{type}));
  };
  recorder.start();$('capture').textContent='Finish recording';
  const start=performance.now();timer=setInterval(()=>{
   const seconds=(performance.now()-start)/1000;$('elapsed').textContent=seconds.toFixed(1)+' s';
   if(seconds>=89.5&&recorder.state==='recording')$('capture').click();
  },100);
 }catch{closeStream();$('rec').close();status('Recording failed. Try importing a video.',true)}
};
$('closeCam').onclick=$('rec').oncancel=()=>{discard=true;if(recorder?.state==='recording')recorder.stop();closeStream();$('rec').close()};
window.addEventListener('pagehide',closeStream);
window.addEventListener('resize',render);
reset();requestAnimationFrame(tick);
