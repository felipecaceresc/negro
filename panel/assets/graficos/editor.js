/* Editor de gráficos — Negro. Basado en la maqueta v7; guarda en el servidor (graficos-api.php). */
{
const ROOT=document.getElementById('gen'),PID=+ROOT.dataset.proyecto,GID0=+ROOT.dataset.grafico,CSRF=document.querySelector('meta[name=csrf]').content;
const TAB=Math.random().toString(36).slice(2,12);
const PX=4,PT=PX*.3528,CSSMM=3.7795;
const defOpts=()=>({values:true,valPos:'end',legend:true,dec:0,prefix:'',suffix:'',w:160,h:100,lock:false,margin:0,ts:1,bw:.72,sgap:.08,round:0,track:false,colorBy:'series',gradMode:'mark',dot:2.5,inner:0,padAng:0,slices:{},pieLabels:'side',pct:true,center:true,axis:true,grid:true,ticks:5,gridFront:false,pos:{},fillMap:{},lines:{}});
function maxDec(g){let m=0;g.rows.forEach(r=>r.slice(1).forEach(x=>{const s=typeof x==='number'?String(x):String(x??'').trim(),i=s.includes(',')?s.indexOf(','):s.indexOf('.');if(i>=0&&!/e/i.test(s))m=Math.max(m,s.length-i-1)}));return Math.min(m,4)}
const mk=(code,name,type,series,rows,o={})=>{const g={id:null,code,name,type,series,rows,opts:Object.assign(defOpts(),o),sheet:null,px:null,py:null,review:false};if(o.dec==null)g.opts.dec=maxDec(g);return g};
const F=(type,c1,c2='#ffffff',o={})=>Object.assign({type,c1,c2,angle:type==='hatch'||type==='cross'?45:0,sp:2.5,lw:.5,bg:true},o);
const roles=(c,o={})=>Object.assign({cat:{f:1,pt:7.5,w:400,tr:0,cs:'none',color:c},val:{f:1,pt:7.5,w:600,tr:0,cs:'none',color:c},axis:{f:1,pt:6.5,w:400,tr:0,cs:'none',color:'#77777a'},leg:{f:1,pt:7,w:400,tr:0,cs:'none',color:c},big:{f:1,pt:14,w:600,tr:0,cs:'none',color:c}},o);
const lines=(guide='#333333')=>({data:{w:1.7,dash:'solid',dl:3,dg:2,cap:'round'},guide:{w:.35,color:guide,dash:'solid',dl:2,dg:1.5,cap:'butt',shape:'elbow',end:'dot',endSize:1.6},grid:{w:.25,color:'#d6d6d0',dash:'solid',dl:1,dg:1,cap:'butt'},base:{w:.5,color:'#1d1d1b',dash:'solid',dl:2,dg:1,cap:'butt'}});
const BLANK=()=>({font:'Helvetica',font2:'Helvetica',fallback:'Arial, sans-serif',fills:[F('solid','#333333'),F('solid','#777777'),F('solid','#aaaaaa'),F('hatch','#333333')],roles:roles('#1d1d1b'),lines:lines('#333333'),track:'#e7e8eb'});
const TYPES=[['columnas','Columnas','M2 14V6h3v8M7 14V2h3v12M12 14V8h3v6'],['columnas apiladas','Columnas apiladas','M2 14V4h4v10M8 14V2h4v12M14 14V7h3v7'],['barras','Barras','M1 2h12v3H1M1 6h16v3H1M1 10h8v3H1'],['barras apiladas','Barras apiladas','M1 2h9v3H1M1 6h15v3H1M1 10h11v3H1'],['lineas','Líneas','M1 12L6 6l4 3 7-7'],['areas','Áreas','M1 14V10l5-5 4 3 7-6v12z'],['torta','Torta y dona','M9 1a6.5 6.5 0 1 0 6.5 6.5H9z']];
let CL=null,PR=null,OTROS=[],YO='';
let selSlice=null,sub='chart',sel={g:0},UID=0,zoom='fit',ret='chart';
const C=()=>CL,P=()=>PR,cur=()=>PR.charts[sel.g],sty=()=>PR.style;
const pname=p=>(p.kind==='m'?'Memoria ':'Reporte ')+p.year;
const fname=g=>`${CL.slug}_${PR.kind}${PR.year}_${g.code}`;
const nextCode=(p,k=0)=>'G'+String((d3.max(p.charts,g=>+((String(g.code).match(/\d+/)||[0])[0]))||0)+1+k).padStart(2,'0');
const order=p=>p.charts.map((g,i)=>i).sort((a,b)=>String(p.charts[a].code).localeCompare(String(p.charts[b].code),'es',{numeric:true}));
const L=d3.formatLocale({decimal:',',thousands:'.',grouping:[3],currency:['$','']});
const fmt=(v,d)=>L.format(`,.${d}f`)(v);
const num=x=>{if(typeof x==='number')return x;const s=String(x??'').trim();return(s.includes(',')?+s.replace(/\./g,'').replace(',','.'):+s)||0};
const show=x=>typeof x==='number'?String(x).replace('.',','):String(x??'');
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const isPie=g=>g.type==='torta',isBar=g=>/columnas|barras/.test(g.type),isH=g=>g.type.startsWith('barras'),stk=g=>/apiladas/.test(g.type)||g.type==='areas';
const UNITS={mm:[1,'mm',1],cm:[10,'cm',2],pt:[25.4/72,'pt',1],pc:[25.4/6,'pc',2],in:[25.4,'in',3]};
const U=()=>UNITS[PR.unit||'mm'],toU=mm=>+(mm/U()[0]).toFixed(U()[2]),fromU=v=>v*U()[0];
function hasFont(f){try{const c=document.createElement('canvas').getContext('2d'),t='mmmmmmmmwwlli1WQ@';return['monospace','serif'].some(b=>{c.font=`72px ${b}`;const w=c.measureText(t).width;c.font=`72px '${f}', ${b}`;return c.measureText(t).width!==w})}catch(e){return true}}

/* ---------- servidor ---------- */
async function api(accion,datos,q=''){
 const opt=datos===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-CSRF':CSRF},body:JSON.stringify(datos)};
 const r=await fetch(`graficos-api.php?accion=${accion}${q}`,Object.assign({credentials:'same-origin'},opt));
 let j;try{j=await r.json()}catch(e){throw new Error('Respuesta no válida del servidor.')}
 if(r.status===401){saveState('err','La sesión expiró: vuelve a entrar al panel');throw new Error(j.error)}
 return Object.assign({status:r.status},j);
}
const dirty=new Set(),posDirty=new Set();let projDirty=false,flushT=null,flushing=false,offline=false;
function saveState(k,t){const s=$('save');s.className=k==='ok'?'':k;s.textContent=t}
function schedule(){saveState('busy','Guardando…');clearTimeout(flushT);flushT=setTimeout(flush,700)}
function touch(){const g=cur();if(g&&g.id)dirty.add(g);schedule()}
function touchP(){projDirty=true;schedule()}
function touchPos(g){if(g&&g.id)posDirty.add(g);schedule()}
const chartBody=g=>({tab:TAB,id:g.id,code:g.code,name:g.name,type:g.type,series:g.series,rows:g.rows,opts:g.opts,sheet:g.sheet,px:g.px,py:g.py,review:g.review});
async function flush(){
 if(flushing){schedule();return}flushing=true;let err=null;
 try{
  for(const g of [...dirty]){const r=await api('guardar_grafico',chartBody(g));if(r.ok)dirty.delete(g);else{err=r.error;dirty.delete(g)}}
  if(posDirty.size){const items=[...posDirty].map(g=>({id:g.id,sheet:g.sheet,px:g.px,py:g.py}));const r=await api('posiciones',{proyecto:PID,items});if(r.ok)posDirty.clear();else err=r.error}
  if(projDirty){projDirty=false;const r=await api('guardar_proyecto',{proyecto:PID,style:PR.style,layout:PR.layout,unit:PR.unit});if(!r.ok){projDirty=true;err=r.error}}
  offline=false;
  if(err)saveState('err',err);else saveState('ok','Guardado');
 }catch(e){offline=true;saveState('err','Sin conexión: cambios pendientes');clearTimeout(flushT);flushT=setTimeout(flush,5000)}
 flushing=false;
}
const pending=()=>dirty.size||posDirty.size||projDirty||offline;
window.addEventListener('beforeunload',e=>{if(pending()){e.preventDefault();e.returnValue=''}});
let lockedId=null;
async function lock(g){
 if(lockedId&&lockedId!==g.id)release();
 const r=await api('bloquear',{id:g.id,tab:TAB});
 if(r.ok){lockedId=g.id;g.lockedBy=null;return true}
 g.lockedBy=r.lockedBy;g.lockedMin=r.lockedMin;return false;
}
function release(keep){if(!lockedId)return;const id=lockedId;lockedId=null;fetch('graficos-api.php?accion=liberar',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json','X-CSRF':CSRF},body:JSON.stringify({id,tab:TAB})}).catch(()=>{})}
window.addEventListener('pagehide',()=>{if(pending())flush();release()});
setInterval(()=>{if(lockedId&&!document.hidden)api('bloquear',{id:lockedId,tab:TAB}).catch(()=>{})},60000);
setInterval(async()=>{try{const r=await api('estado',undefined,'&id='+PID);if(!r.ok)return;let ch=false;PR.charts.forEach(g=>{if(g.id===lockedId)return;const b=r.bloqueos[g.id],nb=b?b.por:null;if(nb!==(g.lockedBy||null)){g.lockedBy=nb;g.lockedMin=b?b.min:null;ch=true}});if(ch)nav()}catch(e){}},30000);
const prepChart=g=>{g.opts=Object.assign(defOpts(),g.opts||{});if(Array.isArray(g.opts.pos))g.opts.pos={};if(Array.isArray(g.opts.slices))g.opts.slices={};if(Array.isArray(g.opts.fillMap))g.opts.fillMap={};if(Array.isArray(g.opts.lines))g.opts.lines={};if(g.opts.dec==null)g.opts.dec=maxDec(g);return g};

/* ---------- rellenos y líneas efectivas ---------- */
function painter(defs,uid,fills){
 const cache={};
 return(i,dir='h',box=null)=>{
  const f=fills[((i%fills.length)+fills.length)%fills.length]||F('solid','#999999');
  if(f.type==='solid')return f.c1;
  const id=`${uid}f${i}${dir}${box?'c':''}`;if(cache[id])return cache[id];
  if(f.type==='grad'){const a=((dir==='v'?-90:0)+f.angle)*Math.PI/180,dx=Math.cos(a)/2,dy=Math.sin(a)/2,gr=defs.append('linearGradient').attr('id',id);
   if(box){const cx=(box.x1+box.x2)/2,cy=(box.y1+box.y2)/2,Lg=Math.max(Math.abs(box.x2-box.x1),Math.abs(box.y2-box.y1))||1;gr.attr('gradientUnits','userSpaceOnUse').attr('x1',cx-dx*Lg).attr('y1',cy-dy*Lg).attr('x2',cx+dx*Lg).attr('y2',cy+dy*Lg)}
   else gr.attr('x1',.5-dx).attr('y1',.5-dy).attr('x2',.5+dx).attr('y2',.5+dy);
   gr.append('stop').attr('offset',0).attr('stop-color',f.c1);gr.append('stop').attr('offset',1).attr('stop-color',f.c2)}
  else{const sp=f.sp*PT,lw=f.lw*PT,p=defs.append('pattern').attr('id',id).attr('patternUnits','userSpaceOnUse').attr('width',sp).attr('height',sp).attr('patternTransform',`rotate(${f.angle})`);
   if(f.bg)p.append('rect').attr('width',sp).attr('height',sp).attr('fill',f.c2);
   if(f.type==='dots')p.append('circle').attr('cx',sp/2).attr('cy',sp/2).attr('r',lw).attr('fill',f.c1);
   else{p.append('rect').attr('width',lw).attr('height',sp).attr('fill',f.c1);if(f.type==='cross')p.append('rect').attr('width',sp).attr('height',lw).attr('fill',f.c1)}}
  return cache[id]=`url(#${id})`};
}
const byCat=g=>isPie(g)||(g.series.length===1&&g.opts.colorBy==='cat'&&isBar(g));
const keysOf=g=>byCat(g)?g.rows.map(r=>String(r[0])):g.series.map(String);
const effFills=(g,st)=>keysOf(g).map((k,i)=>{const v=(g.opts.fillMap||{})[k];if(!v)return st.fills[i%st.fills.length];if(v.ref!=null)return st.fills[v.ref%st.fills.length]||st.fills[0];return v.fill});
const effLine=(g,st,t)=>Object.assign({},st.lines[t],(g.opts.lines||{})[t]||{});
const stroke=(sel,l,color)=>{sel.attr('stroke',color??l.color).attr('stroke-width',l.w*PT).attr('fill','none');if(l.dash==='dash')sel.attr('stroke-dasharray',`${l.dl*PT} ${l.dg*PT}`).attr('stroke-linecap',l.cap);else if(l.dash==='dot')sel.attr('stroke-dasharray',`0.01 ${(l.dg+l.w)*PT}`).attr('stroke-linecap','round');else sel.attr('stroke-linecap',l.cap);return sel};

function render(root0,g,st,W0,H0,inter=false){
 root0.selectAll('*').remove();
 const warn=[],uid='u'+(UID++),o=g.opts,t=g.type,S=g.series,mg=o.margin*PX,W=W0-2*mg,H=H0-2*mg;
 const defs=root0.append('defs'),paint=painter(defs,uid,effFills(g,st));
 const root=root0.append('g').attr('transform',`translate(${mg},${mg})`);
 const R=g.rows.filter(r=>String(r[0]??'').trim()!==''),val=(r,i)=>num(r[i+1]);
 const RL=k=>st.roles[k],fz=k=>RL(k).pt*PT*o.ts,LN=k=>effLine(g,st,k),pos=o.pos||{};
 const txt=(sel,k,s)=>{const r=RL(k),f=fz(k),e=sel.append('text').attr('font-family',`'${r.f===2?st.font2:st.font}', ${st.fallback}`).attr('font-size',f).attr('font-weight',r.w).attr('fill',r.color);if(r.tr)e.attr('letter-spacing',(r.tr/1000*f).toFixed(2));if(r.cs==='sc')e.style('font-variant-caps','all-small-caps');e.text(r.cs==='upper'?String(s).toUpperCase():String(s));return e};
 const vtxt=(sel,key,s,x,y,an='start')=>{const p=pos[key],e=txt(sel,'val',s).attr('x',x+(p?.x||0)).attr('y',y+(p?.y||0)).attr('text-anchor',an);if(inter)e.attr('data-drag',key).style('cursor','move');return e};
 const tw=(k,s)=>{const r=RL(k),f=fz(k);s=String(s);return s.length*(f*(r.cs==='upper'?.66:r.cs==='sc'?.5:.55)+r.tr/1000*f)};
 const fv=v=>o.prefix+fmt(v,o.dec)+o.suffix;
 const fi=(k,c)=>byCat(g)?c:k;
 const pie=isPie(g),multi=S.length>1&&!pie;
 let top=0;
 if(multi&&o.legend){const f=fz('leg');let x=0,y=0;S.forEach((s,i)=>{const w=f*1.5+tw('leg',s)+f*1.6;if(x+w>W&&x>0){x=0;y+=f*1.8}const l=root.append('g').attr('transform',`translate(${x},${y})`);l.append('rect').attr('width',f*.95).attr('height',f*.95).attr('fill',paint(i,'h'));txt(l,'leg',s).attr('x',f*1.4).attr('y',f*.9);x+=w});top=y+f*2.4}
 if(pie){
  const d=R.map(r=>({l:String(r[0]),v:Math.max(0,val(r,0))})),tot=d3.sum(d,x=>x.v)||1,out=o.pieLabels==='out';
  const lab=x=>o.pct?fmt(x.v/tot*100,o.dec)+' %':fv(x.v);
  const lwMax=d3.max(d,x=>Math.max(tw('cat',x.l),tw('val',lab(x))))||0;
  const SL=o.slices||{},sx=x=>SL[x.l]||{},maxGr=d3.max(d,x=>sx(x).gr||0)||0,maxEx=(d3.max(d,x=>sx(x).ex||0)||0)*PX;
  const rA=out?Math.max(16,Math.min(H/2-fz('cat')*2.4,(W-2*lwMax)/2-fz('cat')*2.8)):Math.max(16,Math.min(H/2-4,W*.3));
  const r=Math.max(10,(rA-maxEx)/(1+maxGr)),RE=r*(1+maxGr)+maxEx;
  const cx=out?W/2:RE+4,cy=H/2,gg=root.append('g').attr('transform',`translate(${cx},${cy})`);
  const arcs=d3.pie().sort(null).padAngle(o.padAng*Math.PI/180).value(x=>x.v)(d);
  const ri=r*(o.inner||0);
  arcs.forEach((a,i)=>{const s=sx(d[i]),m=(a.startAngle+a.endAngle)/2,ex=(s.ex||0)*PX;a.ro=r*(1+(s.gr||0));a.dx=Math.sin(m)*ex;a.dy=-Math.cos(m)*ex;
   const pth=gg.append('path').attr('d',d3.arc().innerRadius(ri).outerRadius(a.ro)(a)).attr('transform',`translate(${a.dx},${a.dy})`).attr('fill',paint(i,'h',o.gradMode==='chart'?{x1:-r,y1:0,x2:r,y2:0}:null));
   if(inter){pth.attr('data-slice',d[i].l).style('cursor','pointer');if(selSlice===d[i].l)gg.append('path').attr('class','ui-only').attr('d',d3.arc().innerRadius(ri).outerRadius(a.ro)(a)).attr('transform',`translate(${a.dx},${a.dy})`).attr('fill','none').attr('stroke','#2f6fde').attr('stroke-width',2.5).attr('stroke-dasharray','6 4').style('pointer-events','none')}});
  if(ri>0&&o.center&&o.inner>.4)txt(gg,'big',fv(d3.sum(d,x=>x.v))).attr('text-anchor','middle').attr('y',fz('big')*.35);
  if(out){
   const G=LN('guide'),lh=fz('cat')+fz('val')*(o.values?1.25:0)+fz('cat')*.7;
   const it=arcs.map((a,i)=>{const m=(a.startAngle+a.endAngle)/2;const rm=(a.ro+ri)/2;return{px:Math.sin(m)*rm+a.dx,py:-Math.cos(m)*rm+a.dy,oy:-Math.cos(m)*(RE+fz('cat')*1.2),right:Math.sin(m)>=-1e-6,x:d[i]}});
   [true,false].forEach(side=>{const s=it.filter(x=>x.right===side).sort((a,b)=>a.oy-b.oy);let prev=-1e9;s.forEach(x=>{x.ly=Math.max(x.oy,prev+lh);prev=x.ly});const over=prev-(H/2-lh+fz('cat'));if(over>0)s.forEach(x=>x.ly-=over)});
   it.forEach(x=>{const key='p:'+x.x.l,man=pos[key],ax=man?man.x:(x.right?1:-1)*(RE+fz('cat')*2.4),ay=man?man.y:x.ly,sg=ax>=0?1:-1,gl=gg.append('g');
    const cxp=man?ax-sg*fz('cat')*1.6:sg*(RE+fz('cat')*1.2);
    let path;if(G.shape==='straight')path=`M${x.px},${x.py}L${ax},${ay}`;else if(G.shape==='curve')path=`M${x.px},${x.py}Q${cxp},${ay} ${ax},${ay}`;else path=`M${x.px},${x.py}L${cxp},${ay}L${ax},${ay}`;
    stroke(gl.append('path').attr('d',path),G);
    const es=G.endSize*PT;
    if(G.end==='dot')gl.append('circle').attr('cx',x.px).attr('cy',x.py).attr('r',es/2).attr('fill',G.color);
    if(G.end==='arrow'){const nx=G.shape==='straight'?ax:cxp,ny=ay,an=Math.atan2(x.py-ny,x.px-nx),p=da=>`${x.px-Math.cos(an+da)*es*1.6},${x.py-Math.sin(an+da)*es*1.6}`;gl.append('polygon').attr('points',`${x.px},${x.py} ${p(.45)} ${p(-.45)}`).attr('fill',G.color)}
    const an=sg>0?'start':'end',tx=ax+sg*3,tg=gl.append('g');
    txt(tg,'cat',x.x.l).attr('x',tx).attr('y',ay+fz('cat')*.35).attr('text-anchor',an);
    if(o.values)txt(tg,'val',lab(x.x)).attr('x',tx).attr('y',ay+fz('cat')*.35+fz('val')*1.2).attr('text-anchor',an);
    if(inter)tg.attr('data-drag',key).attr('data-ax',ax).attr('data-ay',ay).style('cursor','move');
    if(man&&Math.hypot(ax-x.px,ay-x.py)>RE*1.9)warn.push(`El rótulo «${x.x.l}» quedó lejos de su porción.`)});
  }else{
   const lh=Math.min(Math.max(fz('cat'),fz('val'))*1.9,(H-8)/Math.max(1,d.length)),lx=cx+RE+fz('cat')*2,y0=cy-(d.length*lh)/2,f=fz('cat');
   d.forEach((x,i)=>{const gl=root.append('g').attr('transform',`translate(${lx},${y0+i*lh})`);gl.append('rect').attr('width',f).attr('height',f).attr('y',lh/2-f*.6).attr('fill',paint(i,'h'));txt(gl,'cat',x.l).attr('x',f*1.6).attr('y',lh/2+f*.3);if(o.values)txt(gl,'val',lab(x)).attr('x',W-lx).attr('y',lh/2+f*.3).attr('text-anchor','end')});
  }
  return warn;
 }
 const horiz=isH(g),stacked=stk(g),labels=R.map(r=>String(r[0])),keys=S.map((_,i)=>i);
 const stack=d3.stack().keys(keys).value((r,k)=>val(r,k))(R);
 const all=stacked?R.map(r=>d3.sum(keys,k=>val(r,k))):R.flatMap(r=>keys.map(k=>val(r,k)));
 const lo=Math.min(0,d3.min(all)??0),hi=Math.max(0,d3.max(all)??1)||1,lin=d3.scaleLinear().domain([lo,hi]),ticks=o.axis||o.grid?lin.nice(o.ticks||5).ticks(o.ticks||5):[];
 const pad=1-o.bw,rr=sl=>{const q=(o.round||0)*Math.min(+sl.attr('width'),+sl.attr('height'))/2;return sl.attr('rx',q).attr('ry',q)},vw=o.values?(d3.max(all,v=>tw('val',fv(v)))||0):0;
 const fa=fz('axis'),GR=LN('grid'),BS=LN('base'),gline=(x1,y1,x2,y2,l)=>stroke(root.append('line').attr('x1',x1).attr('x2',x2).attr('y1',y1).attr('y2',y2),l);
 const gridG=root.append('g'),gl2=(x1,y1,x2,y2)=>stroke(gridG.append('line').attr('x1',x1).attr('x2',x2).attr('y1',y1).attr('y2',y2),GR),fin=()=>{if(o.gridFront)gridG.raise();return warn};
 if(horiz){
  const ml=(d3.max(labels,s=>tw('cat',s))||0)+fz('cat')*1.2,gap=fz('val')*.8,m={t:top,r:o.values?vw+gap*1.5:4,b:o.axis?fa*1.8:0};
  const y0=d3.scaleBand(labels,[m.t,H-m.b]).padding(pad),x=lin.range([ml,W-m.r]),xe=x(lin.domain()[1]),box=o.gradMode==='chart'?{x1:x(lo),y1:0,x2:xe,y2:0}:null;
  if(o.grid)ticks.forEach(v=>gl2(x(v),m.t,x(v),H-m.b));
  if(o.axis)ticks.forEach(v=>txt(root,'axis',fmt(v,0)).attr('x',x(v)).attr('y',H-2).attr('text-anchor','middle'));
  labels.forEach(l=>txt(root,'cat',l).attr('x',ml-fz('cat')*.8).attr('y',y0(l)+y0.bandwidth()/2+fz('cat')*.35).attr('text-anchor','end'));
  if(o.track)labels.forEach(l=>root.append('rect').attr('x',x(lo)).attr('width',xe-x(lo)).attr('y',y0(l)).attr('height',y0.bandwidth()).call(rr).attr('fill',st.track));
  const vx=end=>o.valPos==='col'?W-m.r+gap:end+gap;
  if(stacked){stack.forEach((s,k)=>s.forEach((d,i)=>root.append('rect').attr('x',x(d[0])).attr('width',Math.max(0,x(d[1])-x(d[0]))).attr('y',y0(labels[i])).attr('height',y0.bandwidth()).attr('fill',paint(k,'h',box)).attr('stroke','#fff').attr('stroke-width',.6)));if(o.values)R.forEach((r,i)=>vtxt(root,`v:${labels[i]}|t`,fv(all[i]),vx(x(all[i])),y0(labels[i])+y0.bandwidth()/2+fz('val')*.35))}
  else{const y1=d3.scaleBand(keys,[0,y0.bandwidth()]).padding(S.length>1?o.sgap:0);R.forEach((r,i)=>keys.forEach(k=>{const v=val(r,k);root.append('rect').attr('x',x(Math.min(0,v))).attr('width',Math.max(.01,Math.abs(x(v)-x(0)))).attr('y',y0(labels[i])+y1(k)).attr('height',y1.bandwidth()).call(rr).attr('fill',paint(fi(k,i),'h',box));if(o.values)vtxt(root,`v:${labels[i]}|${k}`,fv(v),vx(x(Math.max(0,v))),y0(labels[i])+y1(k)+y1.bandwidth()/2+fz('val')*.35)}))}
  if(lo<0||!o.track)gline(x(0),m.t,x(0),H-m.b,BS);
  return fin();
 }
 const ml=o.axis?(d3.max(ticks,v=>tw('axis',fmt(v,0)))||0)+fa*.9:4,m={t:top+(o.values?fz('val')*1.6:fz('val')*.6),r:t==='lineas'||t==='areas'?fz('cat')*1.5:4,b:fz('cat')*1.9};
 const y=lin.range([H-m.b,m.t]),ymax=y(lin.domain()[1]);
 if(o.grid)ticks.forEach(v=>gl2(ml,y(v),W-m.r,y(v)));
 if(o.axis)ticks.forEach(v=>txt(root,'axis',fmt(v,0)).attr('x',ml-fa*.6).attr('y',y(v)+fa*.35).attr('text-anchor','end'));
 if(t==='lineas'||t==='areas'){
  const x=d3.scalePoint(labels,[ml+fz('cat')*1.5,W-m.r-fz('cat')]),box={x1:ml,y1:0,x2:W-m.r,y2:0},vbox={x1:0,y1:y(lo),x2:0,y2:ymax};
  labels.forEach(l=>txt(root,'cat',l).attr('x',x(l)).attr('y',H-2).attr('text-anchor','middle'));
  gline(ml,y(0),W-m.r,y(0),BS);
  if(t==='areas'){stack.forEach((s,k)=>root.append('path').attr('d',d3.area().x((_,i)=>x(labels[i])).y0(d=>y(d[0])).y1(d=>y(d[1]))(s)).attr('fill',paint(k,'v',o.gradMode==='chart'?vbox:null)).attr('stroke','#fff').attr('stroke-width',.8));if(o.values)R.forEach((r,i)=>vtxt(root,`v:${labels[i]}|t`,fv(all[i]),x(labels[i]),y(all[i])-fz('val')*.5,'middle'))}
  else{const DL=LN('data');keys.forEach(k=>{stroke(root.append('path').attr('d',d3.line().x(r=>x(String(r[0]))).y(r=>y(val(r,k)))(R)),DL,paint(k,'h',box)).attr('stroke-linejoin','round');
   R.forEach(r=>{const px=x(String(r[0])),py=y(val(r,k));if(o.dot>0)root.append('circle').attr('cx',px).attr('cy',py).attr('r',o.dot*PT/2).attr('fill',paint(k,'h',box));if(o.values&&k===0)vtxt(root,`v:${r[0]}|0`,fv(val(r,k)),px,py-fz('val')*.8,'middle')})})}
  return fin();
 }
 const x0=d3.scaleBand(labels,[ml+4,W-m.r]).padding(pad),box=o.gradMode==='chart'?{x1:0,y1:y(lo),x2:0,y2:ymax}:null;
 labels.forEach(l=>txt(root,'cat',l).attr('x',x0(l)+x0.bandwidth()/2).attr('y',H-2).attr('text-anchor','middle'));
 if(o.track)labels.forEach(l=>root.append('rect').attr('x',x0(l)).attr('width',x0.bandwidth()).attr('y',ymax).attr('height',y(lo)-ymax).call(rr).attr('fill',st.track));
 if(stacked){stack.forEach((s,k)=>s.forEach((d,i)=>root.append('rect').attr('x',x0(labels[i])).attr('width',x0.bandwidth()).attr('y',y(d[1])).attr('height',Math.max(0,y(d[0])-y(d[1]))).attr('fill',paint(k,'v',box)).attr('stroke','#fff').attr('stroke-width',.6)));if(o.values)R.forEach((r,i)=>vtxt(root,`v:${labels[i]}|t`,fv(all[i]),x0(labels[i])+x0.bandwidth()/2,y(all[i])-fz('val')*.5,'middle'))}
 else{const x1=d3.scaleBand(keys,[0,x0.bandwidth()]).padding(S.length>1?o.sgap:0);R.forEach((r,i)=>keys.forEach(k=>{const v=val(r,k);root.append('rect').attr('x',x0(labels[i])+x1(k)).attr('width',x1.bandwidth()).attr('y',y(Math.max(0,v))).attr('height',Math.max(.01,Math.abs(y(v)-y(0)))).call(rr).attr('fill',paint(fi(k,i),'v',box));if(o.values)vtxt(root,`v:${labels[i]}|${k}`,fv(v),x0(labels[i])+x1(k)+x1.bandwidth()/2,y(Math.max(0,v))-fz('val')*.5,'middle')}))}
 gline(ml,y(0),W-m.r,y(0),BS);
 return fin();
}

/* ---------- mesa de trabajo ---------- */
const fitScale=(W,H)=>{const m=$('mesa');return Math.max(.1,Math.min(1.5,(m.clientWidth-100)/W,(m.clientHeight-100)/H))};
function drawChart(){
 const g=cur();if(!g)return;const W=g.opts.w*PX,H=g.opts.h*PX,svg=d3.select('#chart');
 const s=zoom==='fit'?fitScale(W,H):zoom*CSSMM/PX;
 svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W*s).attr('height',H*s);
 const w=render(svg,g,sty(),W,H,true);
 $('zPct').textContent=Math.round(s/(CSSMM/PX)*100)+' %';
 const u=U()[1];$('cwT').textContent=`${toU(g.opts.w)} ${u}`;$('chT').textContent=`${toU(g.opts.h)} ${u}`;
 $('mstat').hidden=!w.length;$('mstat').textContent=w.join(' ');
}
const curScale=()=>zoom==='fit'?fitScale(cur().opts.w*PX,cur().opts.h*PX)/(CSSMM/PX):zoom;
const setZoom=z=>{zoom=z==='fit'?'fit':Math.max(.25,Math.min(4,z));drawChart()};
$('zIn').onclick=()=>setZoom(curScale()*1.25);$('zOut').onclick=()=>setZoom(curScale()/1.25);$('zFit').onclick=()=>setZoom('fit');$('z100').onclick=()=>setZoom(1);
$('mesa').addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();setZoom(curScale()*(e.deltaY<0?1.1:1/1.1))},{passive:false});
let drag=null;
const svgPt=e=>{const s=$('chart'),p=s.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(s.getScreenCTM().inverse())};
$('chart').addEventListener('pointerdown',e=>{const t=e.target.closest('[data-drag]');if(!t){const sl=e.target.closest('[data-slice]'),nv=sl?sl.getAttribute('data-slice'):null;if(nv!==selSlice){selSlice=nv;if(nv!=null)openG['Porciones']=true;local();drawChart()}return}e.preventDefault();snap();const o=cur().opts,k=t.getAttribute('data-drag');o.pos=o.pos||{};const init=k.startsWith('p:')?{x:+t.dataset.ax,y:+t.dataset.ay}:{x:o.pos[k]?.x||0,y:o.pos[k]?.y||0};drag={k,p0:svgPt(e),init};try{$('chart').setPointerCapture(e.pointerId)}catch(_){}});
$('chart').addEventListener('pointermove',e=>{if(!drag)return;const p=svgPt(e);cur().opts.pos[drag.k]={x:drag.init.x+p.x-drag.p0.x,y:drag.init.y+p.y-drag.p0.y};drawChart()});
const endDrag=()=>{if(drag){drag=null;touch();local()}};$('chart').addEventListener('pointerup',endDrag);$('chart').addEventListener('pointercancel',endDrag);

/* ---------- barra de herramientas ---------- */
const decOpts=g=>{const m=isPie(g)&&g.opts.pct?2:maxDec(g);return d3.range(0,m+1).map(n=>[n,n===m&&m>0&&!(isPie(g)&&g.opts.pct)?`${n} (como en los datos)`:String(n)])};
const CT=[
 ['Formato',null,[['w','Ancho','dim',[10,400,1]],['h','Alto','dim',[10,400,1]],['lock','Bloquear proporción','check'],['margin','Margen interno','dim',[0,30,.5],null,1],['ts','Escala del texto','range',[.4,2.5,.05,'%',.2,5],null,1]]],
 ['Marcas',null,[['bw','Ancho de barra','range',[.05,1,.01,'%',.01,1],isBar],['track','Pista de fondo','check',null,g=>isBar(g)&&!stk(g)],['dot','Tamaño de punto','range',[0,12,.25,'pt',0,40],g=>g.type==='lineas'],['inner','Radio interior','range',[0,.99,.01,'%',0,.99],isPie],['sgap','Separación entre series','range',[0,.9,.01,'%',0,.95],g=>isBar(g)&&g.series.length>1&&!stk(g),1],['round','Extremo redondeado','range',[0,1,.01,'%',0,1],g=>isBar(g)&&!stk(g),1],['colorBy','Color por','select',[['series','Serie'],['cat','Categoría']],g=>g.series.length===1&&isBar(g),1],['padAng','Separación entre porciones','range',[0,10,.1,'°',0,45],isPie,1],['gradMode','Degradados','select',[['mark','Ajustados a cada marca'],['chart','Continuos en el gráfico']],null,1]]],
 ['Rótulos',null,[['values','Mostrar valores','check'],['pieLabels','Rótulos de porciones','select',[['side','Leyenda lateral'],['out','Exteriores con línea guía']],isPie],['dec','Decimales','select',decOpts],['valPos','Posición de valores','select',[['end','Al final de la barra'],['col','En columna alineada']],isH,1],['pct','Valores en porcentaje','check',null,isPie,1],['center','Total al centro','check',null,g=>isPie(g)&&g.opts.inner>.4,1],['legend','Leyenda de series','check',null,g=>g.series.length>1&&!isPie(g),1],['prefix','Prefijo','text',null,null,1],['suffix','Sufijo','text',null,null,1]]],
 ['Porciones',isPie,'slices'],
 ['Ejes y grilla',g=>!isPie(g),[['axis','Eje de valores','check'],['grid','Líneas de grilla','check'],['ticks','Divisiones','select',[[3,'3'],[4,'4'],[5,'5'],[6,'6'],[8,'8'],[10,'10']],g=>g.opts.axis||g.opts.grid,1],['gridFront','Grilla','select',[['false','Detrás de las marcas'],['true','Delante de las marcas']],g=>g.opts.grid,1]]],
 ['Estilo local',null,null]
];
const openM={};
const openG={'Formato':true,'Marcas':true,'Porciones':true,'Rótulos':false,'Ejes y grilla':false,'Estilo local':false};
const dv=(v,u)=>u==='%'?Math.round(v*1000)/10:Math.round(v*100)/100;
const FT=[['solid','Plano'],['grad','Degradado'],['hatch','Achurado'],['cross','Trama cruzada'],['dots','Puntos']];
const LF=[['w','Grosor','num',[.1,6,.05,'pt']],['color','Color','color',null,null,['guide','grid','base']],['dash','Tipo','sel',[['solid','Continua'],['dash','Discontinua'],['dot','Punteada']]],['dl','Largo del trazo','num',[.5,10,.25,'pt'],l=>l.dash==='dash'],['dg','Espacio','num',[.5,10,.25,'pt'],l=>l.dash!=='solid'],['cap','Extremos','sel',[['butt','Rectos'],['round','Redondeados']],l=>l.dash!=='dot'],['shape','Forma','sel',[['straight','Recta'],['elbow','Con codo'],['curve','Curva']],null,['guide']],['end','Remate','sel',[['dot','Punto'],['arrow','Flecha'],['none','Ninguno']],null,['guide']],['endSize','Tamaño del remate','num',[.5,5,.1,'pt'],l=>l.end!=='none',['guide']]];
const LT=[['data','Líneas de datos',g=>g.type==='lineas'],['guide','Líneas guía',g=>isPie(g)&&g.opts.pieLabels==='out'],['grid','Grilla',g=>!isPie(g)&&g.opts.grid],['base','Línea base',g=>!isPie(g)]];
function lineEditor(el,base,ov,t,local,onCh){
 const l=Object.assign({},base,ov);
 el.innerHTML=LF.filter(f=>(!f[5]||f[5].includes(t))&&(!f[4]||f[4](l))).map(([k,lb,ty,a])=>{const m=local&&ov[k]!=null?'<span class="loc">local</span>':'';
  return`<label class="ctl"><span>${lb}${m}</span>${ty==='num'?`<span class="nu"><input type="number" data-k="${k}" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${l[k]}">${a[3]}</span>`:ty==='color'?`<input type="color" data-k="${k}" value="${l[k]}">`:`<select data-k="${k}">${a.map(([v,tx])=>`<option value="${v}"${l[k]===v?' selected':''}>${tx}</option>`).join('')}</select>`}</label>`}).join('')+(local&&Object.keys(ov).length?`<button class="link" data-rst style="font-size:12px">Volver al estilo del proyecto</button>`:'');
 el.querySelectorAll('[data-k]').forEach(c=>{c.oninput=c.onchange=()=>{const k=c.dataset.k;ov[k]=c.type==='number'?+c.value:c.value;onCh(c.tagName==='SELECT'||(local&&Object.keys(ov).length===1))}});
 const r=el.querySelector('[data-rst]');if(r)r.onclick=()=>{Object.keys(ov).forEach(k=>delete ov[k]);onCh(true)};
}
let lineT=null;
function localStyle(g){
 const st=sty(),o=g.opts,ks=keysOf(g);o.fillMap=o.fillMap||{};o.lines=o.lines||{};
 const lts=LT.filter(x=>x[2](g)&&(x[0]==='data'||x[0]==='guide'));if(!lts.find(x=>x[0]===lineT))lineT=lts[0]?.[0]||null;
 return`<div class="h5">Rellenos por ${byCat(g)?'categoría':'serie'}${Object.keys(o.fillMap).length?'<button class="link" id="rstF" style="font-size:11px">Restablecer</button>':''}</div>`+ks.map((k,i)=>{const v=o.fillMap[k],s2=v?(v.ref!=null?'r'+v.ref:'custom'):'auto';
  return`<div class="lf" data-i="${i}"><svg></svg><span>${esc(k)}${v?'<span class="loc">local</span>':''}</span><select data-f="${i}"><option value="auto"${s2==='auto'?' selected':''}>Proyecto (${i%st.fills.length+1})</option>${st.fills.map((_,j)=>`<option value="r${j}"${s2==='r'+j?' selected':''}>Relleno ${j+1}</option>`).join('')}<option value="custom"${s2==='custom'?' selected':''}>Personalizado</option></select>
  ${s2==='custom'?`<div class="cx"><select data-cf="type">${FT.map(([a,b])=>`<option value="${a}"${v.fill.type===a?' selected':''}>${b}</option>`).join('')}</select><input type="color" data-cf="c1" value="${v.fill.c1}">${v.fill.type!=='solid'?`<input type="color" data-cf="c2" value="${v.fill.c2}"><input type="range" data-cf="angle" min="-180" max="180" step="5" value="${v.fill.angle}" style="width:70px;accent-color:var(--ink)" title="Ángulo">`:''}</div>`:''}</div>`}).join('')+
 (lts.length?`<div class="h5">Líneas</div><label class="ctl">Aplicar a<select id="lineT">${lts.map(([k,l])=>`<option value="${k}"${k===lineT?' selected':''}>${l}${Object.keys(o.lines[k]||{}).length?' · local':''}</option>`).join('')}</select></label><div id="lineEd"></div>`:'');
}
function bindLocalStyle(g){
 const st=sty(),o=g.opts,ks=keysOf(g),eff=effFills(g,st);
 $('local').querySelectorAll('.lf').forEach(row=>{const i=+row.dataset.i,k=ks[i];swatch(row.querySelector('svg'),eff[i],'lf'+i);
  row.querySelector('[data-f]').onchange=e=>{snap();const v=e.target.value;if(v==='auto')delete o.fillMap[k];else if(v==='custom')o.fillMap[k]={fill:JSON.parse(JSON.stringify(eff[i]))};else o.fillMap[k]={ref:+v.slice(1)};local();drawChart()};
  row.querySelectorAll('[data-cf]').forEach(c=>{const f=o.fillMap[k].fill,h=()=>{f[c.dataset.cf]=c.type==='range'?+c.value:c.value;if(c.dataset.cf==='type'){if(/hatch|cross/.test(f.type))f.angle=45;local()}else swatch(row.querySelector('svg'),f,'lf'+i);drawChart();touch()};c.oninput=h;c.onchange=h})});
 const rf=$('rstF');if(rf)rf.onclick=()=>{snap();o.fillMap={};local();drawChart()};
 if(lineT){$('lineT').onchange=e=>{lineT=e.target.value;local()};o.lines[lineT]=o.lines[lineT]||{};lineEditor($('lineEd'),st.lines[lineT],o.lines[lineT],lineT,true,re=>{touch();drawChart();if(re)local()})}
}
function sliceUI(g){
 const o=g.opts,SL=o.slices||{},u=U()[1],hl=Object.keys(SL).filter(k=>SL[k].ex||SL[k].gr);
 if(selSlice==null||!g.rows.some(r=>String(r[0])===selSlice))return`<p class="note">Haz clic en una porción del gráfico para destacarla: separarla del centro o hacer crecer su radio.</p>`+(hl.length?`<p class="note">Destacadas: ${hl.map(esc).join(', ')}. <button class="link" id="slAll" style="font-size:12px">Restablecer todas</button></p>`:'');
 const s=SL[selSlice]||{},oth=hl.filter(k=>k!==selSlice);
 return`<p style="margin:0 0 6px;font-weight:600">${esc(selSlice)}${s.ex||s.gr?'<span class="loc">local</span>':''}</p>
 <div class="ctl"><label>Separación del centro</label><span class="nu"><input type="number" data-sn="ex" step="any" min="0" value="${toU(s.ex||0)}">${u}</span><input type="range" data-sr="ex" min="0" max="15" step=".1" value="${s.ex||0}"></div>
 <div class="ctl"><label>Crecimiento del radio</label><span class="nu"><input type="number" data-sn="gr" step="any" min="0" max="100" value="${Math.round((s.gr||0)*100)}">%</span><input type="range" data-sr="gr" min="0" max=".6" step=".01" value="${s.gr||0}"></div>
 <div class="btns" style="margin-top:6px"><button class="btn sm" id="slRst">Restablecer porción</button><button class="link" id="slNone" style="font-size:12px">Deseleccionar</button></div>`+(oth.length?`<p class="note">También destacadas: ${oth.map(esc).join(', ')}.</p>`:'');
}
function bindSlices(g){
 const o=g.opts;o.slices=o.slices||{};const S=()=>o.slices[selSlice]||(o.slices[selSlice]={}),Lc=$('local');
 Lc.querySelectorAll('[data-sr]').forEach(r=>{r.onpointerdown=snap;r.oninput=()=>{const k=r.dataset.sr,v=+r.value;S()[k]=v;Lc.querySelector(`[data-sn="${k}"]`).value=k==='gr'?Math.round(v*100):toU(v);touch();drawChart()};r.onchange=()=>local()});
 Lc.querySelectorAll('[data-sn]').forEach(n=>{n.onfocus=snap;n.oninput=()=>{const k=n.dataset.sn;let v=+n.value;if(n.value===''||isNaN(v))return;v=k==='gr'?Math.min(1,Math.max(0,v/100)):Math.min(50,Math.max(0,fromU(v)));S()[k]=v;Lc.querySelector(`[data-sr="${k}"]`).value=v;touch();drawChart()};n.onchange=()=>local()});
 if($('slRst'))$('slRst').onclick=()=>{snap();delete o.slices[selSlice];local();drawChart()};
 if($('slNone'))$('slNone').onclick=()=>{selSlice=null;local();drawChart()};
 if($('slAll'))$('slAll').onclick=()=>{snap();o.slices={};local();drawChart()};
}
function local(){
 const g=cur(),o=g.opts,u=U()[1];
 const ctl=([k,l,type,a])=>type==='dim'?`<div class="ctl"><label for="c_${k}">${l}</label><span class="nu"><input type="number" id="n_${k}" data-n="${k}" step="any" value="${toU(o[k])}">${u}</span><input type="range" id="c_${k}" data-k="${k}" data-u="mm" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${o[k]}"></div>`
  :type==='range'?`<div class="ctl"><label for="c_${k}">${l}</label><span class="nu"><input type="number" id="r_${k}" data-r="${k}" data-u="${a[3]}" data-lo="${a[4]??a[0]}" data-hi="${a[5]??a[1]}" step="any" value="${dv(o[k],a[3])}">${a[3]}</span><input type="range" id="c_${k}" data-k="${k}" data-u="${a[3]}" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${o[k]}"></div>`
  :type==='check'?`<label class="ctl">${l}<input type="checkbox" data-k="${k}"${o[k]?' checked':''}></label>`
  :type==='select'?`<label class="ctl">${l}<select data-k="${k}">${(typeof a==='function'?a(g):a).map(([v,t])=>`<option value="${v}"${String(o[k])===String(v)?' selected':''}>${t}</option>`).join('')}</select></label>`
  :`<label class="ctl">${l}<input type="text" data-k="${k}" value="${esc(o[k])}" style="width:100px"></label>`;
 const npos=Object.keys(o.pos||{}).length;
 const grp=(title,items)=>{if(!items)return localStyle(g);if(items==='slices')return sliceUI(g);const vis=items.filter(i=>!i[4]||i[4](g)),ess=vis.filter(i=>!i[5]),adv=vis.filter(i=>i[5]);
  const extra=title==='Ejes y grilla'?`${o.grid?'<div class="h5">Línea de grilla</div><div id="gridEd"></div>':''}<div class="h5">Línea base</div><div id="baseEd"></div>`:'';
  return ess.map(ctl).join('')+(adv.length||extra?`<details class="more" data-mo="${title}"${openM[title]?' open':''}><summary>Más opciones</summary>${adv.map(ctl).join('')}${extra}</details>`:'')+
   (title==='Rótulos'?`<p class="note" style="margin-top:8px">Los rótulos se arrastran directo sobre el gráfico${npos?`; ${npos} con posición manual. <button class="link" id="rstPos" style="font-size:12px">Volver a la posición automática</button>`:'.'}</p>`:'')};
 $('local').innerHTML=(g.review?`<div class="revbox"><span><b>Por revisar.</b> Importado con tipo por defecto.</span><button class="btn sm" id="okRev">Listo</button></div>`:'')+
  CT.filter(([,w])=>!w||w(g)).map(([title,,items])=>`<details data-g="${title}"${openG[title]?' open':''}><summary>${title}</summary><div class="body">${grp(title,items)}</div></details>`).join('')+
  `<div style="padding:14px 0 0"><button class="link" id="goStyle">Editar estilo del proyecto →</button><p class="note">Los cambios ahí afectan a todos los gráficos del proyecto.</p><button class="btn sm" id="resetL">Restablecer ajustes de este gráfico</button></div>`;
 $('local').querySelectorAll('details[data-g]').forEach(d=>d.ontoggle=()=>openG[d.dataset.g]=d.open);
 $('local').querySelectorAll('details[data-mo]').forEach(d=>d.ontoggle=()=>openM[d.dataset.mo]=d.open);
 const lockAdj=(k,v)=>{if(o.lock&&(k==='w'||k==='h')){const r=o.h/o.w;if(k==='w'){o.w=v;o.h=Math.round(Math.min(1000,Math.max(5,v*r))*10)/10}else{o.h=v;o.w=Math.round(Math.min(1000,Math.max(5,v/r))*10)/10}}else o[k]=v;['w','h','margin'].forEach(x=>{if($('n_'+x)&&document.activeElement!==$('n_'+x))$('n_'+x).value=toU(o[x]);if($('c_'+x))$('c_'+x).value=o[x]})};
 $('local').querySelectorAll('details[data-g]:not([data-g="Estilo local"]) .body').forEach(b=>{
  b.querySelectorAll('input[type=range][data-k]').forEach(r=>{r.onpointerdown=snap;r.oninput=()=>{const k=r.dataset.k,v=+r.value;if(r.dataset.u==='mm')lockAdj(k,v);else{o[k]=v;$('r_'+k).value=dv(v,r.dataset.u)}touch();drawChart()};if(r.dataset.k==='inner')r.onchange=()=>local()});
  b.querySelectorAll('input[data-r]').forEach(n=>{n.onfocus=snap;n.oninput=()=>{let v=+n.value;if(n.value===''||isNaN(v))return;if(n.dataset.u==='%')v/=100;v=Math.min(+n.dataset.hi,Math.max(+n.dataset.lo,v));o[n.dataset.r]=v;$('c_'+n.dataset.r).value=v;touch();drawChart()};n.onchange=()=>local()});
  b.querySelectorAll('input[data-n]').forEach(n=>{n.onfocus=snap;n.oninput=()=>{const v=fromU(+n.value);if(!(v>0)&&n.dataset.n!=='margin')return;lockAdj(n.dataset.n,v);touch();drawChart()}});
  b.querySelectorAll('input[type=checkbox][data-k]').forEach(c=>c.onchange=()=>{snap();o[c.dataset.k]=c.checked;if(c.dataset.k==='pct')o.dec=o.pct?Math.min(o.dec,2):Math.min(o.dec,maxDec(g));if(c.dataset.k!=='lock'){local();drawChart()}});
  b.querySelectorAll('select[data-k]').forEach(s=>s.onchange=()=>{snap();const k=s.dataset.k;let v=s.value;if(k==='dec'||k==='ticks')v=+v;if(k==='gridFront')v=v==='true';o[k]=v;local();drawChart()});
  b.querySelectorAll('input[type=text][data-k]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{o[i.dataset.k]=i.value;touch();drawChart()}})});
 o.lines=o.lines||{};
 ['grid','base'].forEach(k=>{const el=$(k+'Ed');if(el){o.lines[k]=o.lines[k]||{};lineEditor(el,sty().lines[k],o.lines[k],k,true,re=>{touch();drawChart();if(re)local()})}});
 bindLocalStyle(g);
 if(isPie(g))bindSlices(g);
 if($('rstPos'))$('rstPos').onclick=()=>{snap();o.pos={};local();drawChart()};
 $('goStyle').onclick=()=>go('style');
 $('resetL').onclick=()=>{snap();g.opts=Object.assign(defOpts(),{w:o.w,h:o.h,dec:maxDec(g)});local();drawChart()};
 if($('okRev'))$('okRev').onclick=()=>{g.review=false;touch();local();nav()};
 urState();
}
function types(){
 const g=cur();
 $('types').innerHTML=TYPES.map(([k,l,d])=>`<button data-t="${k}" title="${l}" aria-label="${l}" class="${g.type===k?'on':''}"><svg viewBox="0 0 18 16"><path d="${d}" fill-rule="evenodd" ${k==='lineas'?'fill="none" stroke="currentColor" stroke-width="1.8"':'fill="currentColor"'}/></svg></button>`).join('');
 $('types').querySelectorAll('button').forEach(b=>b.onclick=()=>{snap();g.type=b.dataset.t;g.review=false;if(isPie(g)&&g.opts.pct)g.opts.dec=Math.min(g.opts.dec,2);types();local();nav();drawChart()});
}

/* ---------- panel de datos ---------- */
function table(){
 const g=cur(),md=maxDec(g);
 $('dataNote').textContent=`${g.code} · ${g.rows.length} filas, ${g.series.length} ${g.series.length===1?'serie':'series'}${md?` · hasta ${md} decimales`:''}`;
 $('tbl').innerHTML=`<thead><tr><th></th><th><input value="Etiqueta" disabled></th>${g.series.map((s,i)=>`<th data-ci="${i}"><div class="thw"><span class="hd" data-ch="${i}" title="Arrastra para reordenar la serie">⋮⋮</span><input data-s="${i}" value="${esc(s)}"></div></th>`).join('')}<th></th></tr></thead><tbody>${g.rows.map((r,ri)=>`<tr><td class="hd" data-rh="${ri}" title="Arrastra para reordenar">⋮⋮</td><td><input data-r="${ri}" data-c="0" value="${esc(r[0]??'')}"></td>${g.series.map((_,i)=>`<td class="n"><input inputmode="decimal" data-r="${ri}" data-c="${i+1}" value="${esc(show(r[i+1]))}"></td>`).join('')}<td class="act"><button data-del="${ri}" title="Borrar fila">×</button></td></tr>`).join('')}</tbody>`;
 $('tbl').querySelectorAll('input[data-r]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{g.rows[+i.dataset.r][+i.dataset.c]=i.value;touch();drawChart()};i.onchange=()=>{local();table()}});
 $('tbl').querySelectorAll('input[data-s]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{const old=g.series[+i.dataset.s];g.series[+i.dataset.s]=i.value;const fm=g.opts.fillMap;if(fm&&fm[old]){fm[i.value]=fm[old];delete fm[old]}touch();drawChart()}});
 $('tbl').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{snap();g.rows.splice(+b.dataset.del,1);table();local();drawChart()});
 const rows=[...$('tbl').tBodies[0].rows];
 $('tbl').querySelectorAll('[data-rh]').forEach(h=>h.onpointerdown=e=>{e.preventDefault();const from=+h.dataset.rh;let to=from;try{h.setPointerCapture(e.pointerId)}catch(_){}rows[from].classList.add('drag');
  h.onpointermove=ev=>{rows.forEach(r=>r.classList.remove('ot','ob'));to=rows.findIndex(r=>{const b=r.getBoundingClientRect();return ev.clientY<b.top+b.height/2});if(to<0){to=rows.length;rows[rows.length-1].classList.add('ob')}else rows[to].classList.add('ot')};
  h.onpointerup=()=>{h.onpointermove=h.onpointerup=null;const t=to>from?to-1:to;if(t!==from){snap();const[r]=g.rows.splice(from,1);g.rows.splice(t,0,r)}table();drawChart()}});
 const ths=[...$('tbl').querySelectorAll('th[data-ci]')];
 $('tbl').querySelectorAll('[data-ch]').forEach(h=>h.onpointerdown=e=>{e.preventDefault();const from=+h.dataset.ch;let to=from;try{h.setPointerCapture(e.pointerId)}catch(_){}
  h.onpointermove=ev=>{ths.forEach(t=>t.classList.remove('ol','or'));to=ths.findIndex(t=>{const b=t.getBoundingClientRect();return ev.clientX<b.left+b.width/2});if(to<0){to=ths.length;ths[ths.length-1].classList.add('or')}else ths[to].classList.add('ol')};
  h.onpointerup=()=>{h.onpointermove=h.onpointerup=null;const t=to>from?to-1:to;if(t!==from){snap();const mv=a=>{const[x]=a.splice(from,1);a.splice(t,0,x)};mv(g.series);g.rows.forEach(r=>{const v=r.slice(1);while(v.length<g.series.length)v.push('');mv(v);r.splice(1,r.length-1,...v)})}table();local();drawChart()}});
}
const HS=new WeakMap(),hs=()=>{const g=cur();if(!HS.has(g))HS.set(g,{u:[],r:[]});return HS.get(g)};
const snapOf=g=>JSON.stringify(Object.fromEntries(['type','series','rows','opts','sheet','px','py'].map(k=>[k,g[k]])));
const mark=()=>{if(sub==='page')touchPos(cur());else touch()};
function snap(){const g=cur();if(!g)return;const h=hs(),x=snapOf(g);if(h.u[h.u.length-1]!==x){h.u.push(x);if(h.u.length>100)h.u.shift();h.r=[]}mark();urState()}
function restore(x){Object.assign(cur(),JSON.parse(x));mark();if(sub==='page'){page();return}types();local();table();drawChart()}
function undo(){const h=hs(),x=h.u.pop();if(!x)return;const now=snapOf(cur());if(x===now){undo();return}h.r.push(now);restore(x);urState()}
function redo(){const h=hs(),x=h.r.pop();if(!x)return;h.u.push(snapOf(cur()));restore(x);urState()}
function urState(){const h=cur()?hs():null;['uUndo','dUndo'].forEach(i=>$(i).disabled=!h||!h.u.length);['uRedo','dRedo'].forEach(i=>$(i).disabled=!h||!h.r.length)}
['uUndo','dUndo'].forEach(i=>$(i).onclick=undo);['uRedo','dRedo'].forEach(i=>$(i).onclick=redo);
document.addEventListener('keydown',e=>{if(!(e.metaKey||e.ctrlKey)||sub==='style'||!$('modal').hidden||!cur())return;const t=e.target;if(t.matches&&t.matches('input[type=text],input[type=number],input:not([type]),textarea'))return;const k=e.key.toLowerCase();if(k==='z'&&!e.shiftKey){e.preventDefault();undo()}else if((k==='z'&&e.shiftKey)||k==='y'){e.preventDefault();redo()}});
$('addRow').onclick=()=>{snap();const g=cur();g.rows.push(['Nueva',...g.series.map(()=>0)]);table();drawChart()};
$('addSer').onclick=()=>{snap();const g=cur();g.series.push('Serie '+(g.series.length+1));g.rows.forEach(r=>{while(r.length<g.series.length+1)r.push(0)});table();local();drawChart()};
$('sortD').onclick=()=>{snap();cur().rows.sort((a,b)=>num(b[1])-num(a[1]));table();drawChart()};
const parseTSV=txt=>{const l=txt.trim().split(/\r?\n/).map(x=>x.split('\t'));if(l.length<2||l[0].length<2)return null;return{series:l[0].slice(1),rows:l.slice(1).filter(r=>r[0]).map(r=>[r[0],...l[0].slice(1).map((_,i)=>r[i+1]??'')])}};
const fromAoa=a=>{a=a.filter(r=>r&&r.some(x=>x!==null&&x!==''));if(a.length<2||a[0].length<2)return null;const series=a[0].slice(1).map(x=>String(x??''));return{series,rows:a.slice(1).filter(r=>r[0]!=null&&r[0]!=='').map(r=>[String(r[0]),...series.map((_,i)=>r[i+1]??'')])}};
const replaceData=d=>{snap();const g=cur();Object.assign(g,d);g.opts.dec=maxDec(g);table();local();drawChart()};
$('applyPaste').onclick=()=>{const d=parseTSV($('paste').value);if(!d){$('dataNote').textContent='Pega al menos una fila de encabezados y una de datos.';return}$('paste').value='';replaceData(d)};
$('oneFile').onchange=async e=>{const f=e.target.files[0];if(!f||!window.XLSX)return;const wb=XLSX.read(await f.arrayBuffer());const d=fromAoa(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,blankrows:false}));e.target.value='';if(!d){$('dataNote').textContent='El archivo no tiene una tabla reconocible.';return}replaceData(d)};
$('gCode').oninput=e=>{cur().code=e.target.value.trim()||cur().code;touch();nav()};
$('gName').oninput=e=>{cur().name=e.target.value;touch();nav()};
$('dTog').onclick=()=>{$('dock').classList.toggle('min');$('dTog').textContent=$('dock').classList.contains('min')?'▴':'▾';drawChart()};
$('rz').onpointerdown=e=>{e.preventDefault();const y0=e.clientY,h0=$('dock').offsetHeight;try{$('rz').setPointerCapture(e.pointerId)}catch(_){}$('dock').classList.remove('min');$('dTog').textContent='▾';
 $('rz').onpointermove=ev=>{const h=Math.max(90,Math.min(window.innerHeight*.7,h0+y0-ev.clientY));ROOT.style.setProperty('--dh',h+'px')};
 $('rz').onpointerup=()=>{$('rz').onpointermove=$('rz').onpointerup=null;drawChart()}};

/* ---------- estilo del proyecto ---------- */
function swatch(svgEl,f,uid){const s=d3.select(svgEl).attr('viewBox','0 0 64 26').attr('preserveAspectRatio','none');s.selectAll('*').remove();const p=painter(s.append('defs'),uid,[f]);s.append('rect').attr('width',64).attr('height',26).attr('fill',p(0,'h'))}
function fillsUI(){
 const s=sty();
 $('fills').innerHTML=s.fills.map((f,i)=>{const pat=f.type!=='solid'&&f.type!=='grad';return`<div class="fill" data-i="${i}"><span class="n">${i+1}</span><svg class="fsw"></svg>
  <select data-k="type">${FT.map(([v,l])=>`<option value="${v}"${f.type===v?' selected':''}>${l}</option>`).join('')}</select>
  <input type="color" data-k="c1" value="${f.c1}" title="${f.type==='grad'?'Color inicial':'Color'}">
  ${f.type!=='solid'?`<input type="color" data-k="c2" value="${f.c2}" title="${f.type==='grad'?'Color final':'Fondo'}">`:''}
  ${f.type!=='solid'?`<label class="mini">Ángulo <input type="range" data-k="angle" min="-180" max="180" step="5" value="${f.angle}"></label>`:''}
  ${pat?`<label class="mini">Paso <input type="range" data-k="sp" min="1" max="8" step=".1" value="${f.sp}"></label><label class="mini">Grosor <input type="range" data-k="lw" min=".15" max="3" step=".05" value="${f.lw}"></label><label class="mini"><input type="checkbox" data-k="bg"${f.bg?' checked':''}>Fondo</label>`:''}
  <span class="fx"><button data-u title="Subir">↑</button><button data-d title="Bajar">↓</button>${s.fills.length>1?'<button data-x title="Quitar">×</button>':''}</span></div>`}).join('');
 $('fills').querySelectorAll('.fill').forEach(row=>{const i=+row.dataset.i,f=s.fills[i];swatch(row.querySelector('.fsw'),f,'sw'+i);
  row.querySelectorAll('[data-k]').forEach(c=>{const k=c.dataset.k,upd=()=>{f[k]=c.type==='checkbox'?c.checked:c.type==='range'?+c.value:c.value;if(k==='type'){if(f.type==='grad'&&f.c2==='#ffffff')f.c2='#cccccc';if(/hatch|cross/.test(f.type)&&!f.angle)f.angle=45;fillsUI()}else swatch(row.querySelector('.fsw'),f,'sw'+i);touchP()};c.oninput=upd;c.onchange=upd});
  const mv=b=>{if(b<0||b>=s.fills.length)return;[s.fills[i],s.fills[b]]=[s.fills[b],s.fills[i]];fillsUI();touchP()};
  row.querySelector('[data-u]').onclick=()=>mv(i-1);row.querySelector('[data-d]').onclick=()=>mv(i+1);
  const x=row.querySelector('[data-x]');if(x)x.onclick=()=>{s.fills.splice(i,1);fillsUI();touchP()}});
}
$('addFill').onclick=()=>{sty().fills.push(F('solid','#999999'));fillsUI();touchP()};
const ROLES=[['cat','Categorías'],['val','Valores'],['axis','Ejes'],['leg','Leyenda'],['big','Cifra central']];
function rolesUI(){
 const s=sty();
 $('roles').innerHTML=`<thead><tr><th>Rol</th><th>Familia</th><th>pt</th><th>Peso</th><th>Interletraje</th><th>Caja</th><th>Color</th></tr></thead><tbody>${ROLES.map(([k,l])=>{const r=s.roles[k];return`<tr data-r="${k}"><td>${l}</td><td><select data-k="f"><option value="1"${r.f==1?' selected':''}>Principal</option><option value="2"${r.f==2?' selected':''}>Secundaria</option></select></td><td><input type="number" data-k="pt" min="4" max="40" step=".5" value="${r.pt}"></td><td><select data-k="w">${[300,400,500,600,700,800].map(w=>`<option${r.w==w?' selected':''}>${w}</option>`).join('')}</select></td><td><input type="number" data-k="tr" min="-50" max="400" step="10" value="${r.tr}"></td><td><select data-k="cs"><option value="none"${r.cs==='none'?' selected':''}>Normal</option><option value="upper"${r.cs==='upper'?' selected':''}>Mayúsculas</option><option value="sc"${r.cs==='sc'?' selected':''}>Versalitas</option></select></td><td><input type="color" data-k="color" value="${r.color}"></td></tr>`}).join('')}</tbody>`;
 $('roles').querySelectorAll('tr[data-r]').forEach(tr=>{const r=s.roles[tr.dataset.r];tr.querySelectorAll('[data-k]').forEach(c=>{const k=c.dataset.k;c.oninput=c.onchange=()=>{r[k]=['pt','tr','f','w'].includes(k)?+c.value:c.value;touchP()}})});
}
const fmsg=f=>hasFont(f)?`<span class="ok">Instalada en este computador</span>`:`<span class="warn">No instalada: se ve con fuente de reemplazo</span>`;
function styleView(){
 const s=sty();$('unit').value=PR.unit||'mm';$('sFont').value=s.font;$('sFont2').value=s.font2;$('fm1').innerHTML=fmsg(s.font);$('fm2').innerHTML=fmsg(s.font2);$('trackC').value=s.track;
 fillsUI();rolesUI();
 $('lines').innerHTML=LT.map(([k,l])=>`<div><p>${l}</p><div data-le="${k}"></div></div>`).join('');
 const le=k=>lineEditor($('lines').querySelector(`[data-le="${k}"]`),{},s.lines[k],k,false,re=>{touchP();if(re)le(k)});LT.forEach(([k])=>le(k));
 $('sFrom').innerHTML=OTROS.length?OTROS.map(x=>`<option value="${x.id}">Copiar estilo de ${esc(x.nombre.toLowerCase())}</option>`).join(''):'<option value="">Sin otros proyectos</option>';
 $('sCopy').disabled=!OTROS.length;
}
$('unit').onchange=e=>{PR.unit=e.target.value;touchP()};
$('trackC').oninput=e=>{sty().track=e.target.value;touchP()};
$('sFont').oninput=e=>{sty().font=e.target.value;$('fm1').innerHTML=fmsg(sty().font);touchP()};
$('sFont2').oninput=e=>{sty().font2=e.target.value;$('fm2').innerHTML=fmsg(sty().font2);touchP()};
$('sCopy').onclick=async()=>{const id=$('sFrom').value;if(!id)return;const o=OTROS.find(x=>String(x.id)===id);
 modal(`<h3>Copiar estilo</h3><p>El estilo de este proyecto se reemplazará por el de ${esc(o.nombre.toLowerCase())}. Los ajustes locales de cada gráfico se mantienen.</p><div class="dfoot"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="scOk">Copiar</button></div>`);
 $('scOk').onclick=async()=>{const r=await api('otro',undefined,'&id='+id);close();if(!r.ok||!r.style){saveState('err','Ese proyecto tiene el estilo en blanco.');return}PR.style=r.style;styleView();touchP()}};
$('stBack').onclick=()=>go(ret);

/* ---------- vista página ---------- */
let psel=null;const openP={'Página':true,'Gráfico seleccionado':true,'Hojas':true};let openPM=false;
const LAY=()=>PR.layout||(PR.layout={w:210,h:297,mt:15,mb:20,mi:20,me:15,cols:6,gut:5});
const colsOf=L=>{const cw=(L.w-L.mi-L.me-(L.cols-1)*L.gut)/L.cols;return d3.range(L.cols).map(i=>[L.mi+i*(cw+L.gut),L.mi+i*(cw+L.gut)+cw])};
function sheetsOf(p){const L=LAY();let mx=-1;p.charts.forEach(g=>{if(g.sheet!=null)mx=Math.max(mx,g.sheet)});order(p).forEach(i=>{const g=p.charts[i];if(g.sheet==null){g.sheet=++mx;g.px=L.mi;g.py=L.mt;touchPos(g)}});
 const used=[...new Set(p.charts.map(g=>g.sheet))].sort((a,b)=>a-b),mp=new Map(used.map((x,j)=>[x,j]));p.charts.forEach(g=>{const n=mp.get(g.sheet);if(n!==g.sheet){g.sheet=n;touchPos(g)}});return used.length}
const outside=(g,L)=>g.px<L.mi-.05||g.py<L.mt-.05||g.px+g.opts.w>L.w-L.me+.05||g.py+g.opts.h>L.h-L.mb+.05;
function page(){const p=PR;sheetsOf(p);if(psel==null||!p.charts[psel])psel=p.charts[sel.g]?sel.g:order(p)[0];drawSheets();pinsp()}
function drawSheets(){
 const p=PR,L=LAY(),st=sty(),cs=colsOf(L),n=p.charts.length?d3.max(p.charts,g=>g.sheet)+1:0;
 $('sheets').innerHTML=d3.range(n).map(s=>`<div class="sh" id="sh${s}"><p>Hoja ${s+1}</p><svg data-s="${s}" viewBox="0 0 ${L.w*PX} ${L.h*PX}"></svg></div>`).join('');
 $('sheets').querySelectorAll('svg').forEach(el=>{const s=+el.dataset.s,svg=d3.select(el),gd=svg.append('g');
  cs.forEach(([a,b])=>gd.append('rect').attr('x',a*PX).attr('y',L.mt*PX).attr('width',(b-a)*PX).attr('height',(L.h-L.mt-L.mb)*PX).attr('fill','#2f6fde').attr('opacity',.06));
  gd.append('rect').attr('x',L.mi*PX).attr('y',L.mt*PX).attr('width',(L.w-L.mi-L.me)*PX).attr('height',(L.h-L.mt-L.mb)*PX).attr('fill','none').attr('stroke','#2f6fde').attr('stroke-opacity',.45).attr('stroke-dasharray','6 4');
  order(p).filter(i=>p.charts[i].sheet===s).forEach(i=>{const g=p.charts[i],W=g.opts.w*PX,H=g.opts.h*PX,on=i===psel,bad=outside(g,L);
   const cg=svg.append('g').attr('class','pc').attr('data-i',i).attr('transform',`translate(${g.px*PX},${g.py*PX})`).style('cursor','move');
   render(cg.append('g'),g,st,W,H);
   cg.append('rect').attr('width',W).attr('height',H).attr('fill','transparent').attr('stroke',bad?'#b3261e':on?'#2f6fde':'#9aa3b5').attr('stroke-width',on?3:1.5).attr('stroke-dasharray',on?null:'6 5');
   cg.append('text').attr('y',-7).attr('font-family','ui-monospace, monospace').attr('font-size',14).attr('fill','#2f6fde').text(g.code)})});
 const xs=[L.mi,L.w-L.me,...cs.flat()],ys=[L.mt,L.h-L.mb];
 $('sheets').querySelectorAll('g.pc').forEach(cg=>{
  cg.ondblclick=()=>openChart(+cg.dataset.i);
  cg.onpointerdown=e=>{e.preventDefault();const svg=cg.ownerSVGElement,i=+cg.dataset.i,g=p.charts[i];psel=i;sel.g=i;snap();
   const pt=ev=>{const q=svg.createSVGPoint();q.x=ev.clientX;q.y=ev.clientY;return q.matrixTransform(svg.getScreenCTM().inverse())};
   const p0=pt(e),x0=g.px,y0=g.py;let moved=false;try{cg.setPointerCapture(e.pointerId)}catch(_){}
   const near=(v,size,cands)=>{let b=null;cands.forEach(c=>[[v,0],[v+size,size]].forEach(([ed,off])=>{const d=Math.abs(ed-c);if(d<2.5&&(!b||d<b.d))b={d,v:c-off}}));return b?b.v:v};
   cg.onpointermove=ev=>{const q=pt(ev);moved=true;g.px=Math.round(near(x0+(q.x-p0.x)/PX,g.opts.w,xs)*10)/10;g.py=Math.round(near(y0+(q.y-p0.y)/PX,g.opts.h,ys)*10)/10;cg.setAttribute('transform',`translate(${g.px*PX},${g.py*PX})`);if($('pX')){$('pX').value=toU(g.px);$('pY').value=toU(g.py)}};
   cg.onpointerup=()=>{cg.onpointermove=cg.onpointerup=null;if(moved)touchPos(g);page()}}});
}
function pinsp(){
 const p=PR,L=LAY(),u=U()[1],g=p.charts[psel],n=p.charts.length?d3.max(p.charts,x=>x.sheet)+1:0;
 const nf=(k,l)=>`<label class="ctl"><span>${l}</span><span class="nu"><input type="number" data-l="${k}" step="any" value="${toU(L[k])}">${u}</span></label>`;
 $('pinsp').innerHTML=`<details data-p="Página"${openP['Página']?' open':''}><summary>Página</summary><div class="body"><p class="note">Datos del documento de InDesign; iguales para todas las hojas.</p>
  ${nf('w','Ancho')}${nf('h','Alto')}<label class="ctl"><span>Columnas</span><input type="number" data-l="cols" min="1" max="24" step="1" value="${L.cols}" style="width:62px"></label>${nf('gut','Medianil')}
  <details class="more" id="pm"${openPM?' open':''}><summary>Márgenes</summary>${nf('mt','Superior')}${nf('mb','Inferior')}${nf('mi','Interior')}${nf('me','Exterior')}<p class="note">Las hojas se muestran como página derecha: el margen interior queda a la izquierda.</p></details></div></details>`+
 (g?`<details data-p="Gráfico seleccionado"${openP['Gráfico seleccionado']?' open':''}><summary>Gráfico seleccionado</summary><div class="body">
  <p style="margin:0 0 6px"><span class="mono" style="color:var(--mute)">${esc(g.code)}</span> ${esc(g.name)}</p>
  <label class="ctl"><span>Hoja</span><select id="pS">${d3.range(n).map(s=>`<option value="${s}"${g.sheet===s?' selected':''}>Hoja ${s+1}</option>`).join('')}<option value="new">Hoja nueva</option></select></label>
  <label class="ctl"><span>X</span><span class="nu"><input type="number" id="pX" step="any" value="${toU(g.px)}">${u}</span></label>
  <label class="ctl"><span>Y</span><span class="nu"><input type="number" id="pY" step="any" value="${toU(g.py)}">${u}</span></label>
  <p class="note">Tamaño real: ${toU(g.opts.w)} × ${toU(g.opts.h)} ${u}. Se arrastra sobre la hoja, con imán a columnas y márgenes.</p>
  ${outside(g,L)?'<p class="warn">Sobrepasa los márgenes de la hoja.</p>':''}
  <div class="btns" style="margin-top:6px"><button class="btn sm" id="pOpen">Editar gráfico</button></div></div></details>`:'')+
 `<details data-p="Hojas"${openP['Hojas']?' open':''}><summary>Hojas</summary><div class="body">${d3.range(n).map(s=>`<div class="zone"><button class="link" data-go="${s}" style="color:var(--ink)">Hoja ${s+1}</button><span class="mono" style="font-size:12px;color:var(--mute)">${order(p).filter(i=>p.charts[i].sheet===s).map(i=>esc(p.charts[i].code)).join(' · ')}</span></div>`).join('')}<p class="note">Por defecto cada gráfico va en su propia hoja. Para juntar gráficos, cambia la hoja del gráfico seleccionado.</p></div></details>`;
 $('pinsp').querySelectorAll('details[data-p]').forEach(d=>d.ontoggle=()=>openP[d.dataset.p]=d.open);$('pm').ontoggle=()=>openPM=$('pm').open;
 $('pinsp').querySelectorAll('[data-l]').forEach(i=>i.oninput=()=>{const k=i.dataset.l,v=+i.value;if(!(v>=0))return;L[k]=k==='cols'?Math.max(1,Math.round(v)):fromU(v);touchP();drawSheets()});
 if(g){['pX','pY'].forEach(id=>{$(id).onfocus=snap;$(id).oninput=()=>{const v=+$(id).value;if(isNaN(v))return;g[id==='pX'?'px':'py']=fromU(v);touchPos(g);drawSheets()}});
  $('pS').onchange=e=>{snap();const v=e.target.value;if(v==='new'){g.sheet=n;g.px=L.mi;g.py=L.mt}else{g.sheet=+v;const ot=p.charts.filter(x=>x!==g&&x.sheet===g.sheet);if(ot.length){g.px=L.mi;g.py=Math.round((d3.max(ot,x=>x.py+x.opts.h)+L.gut*2)*10)/10}}touchPos(g);page();const el=$('sh'+g.sheet);if(el&&el.scrollIntoView)el.scrollIntoView({block:'nearest'})};
  $('pOpen').onclick=()=>openChart(psel)}
 $('pinsp').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const el=$('sh'+b.dataset.go);if(el&&el.scrollIntoView)el.scrollIntoView({block:'start',behavior:'smooth'})});
 urState();
}

/* ---------- navegación ---------- */
function nav(){
 const p=PR;
 $('nav').innerHTML=`<h3>${esc(CL.nombre)}</h3><div class="pmeta">${esc(pname(p))} · <span class="mono">${esc(CL.slug)}_${p.kind}${p.year}</span></div>
 <div class="lst">${order(p).map(i=>{const g=p.charts[i];return`<div class="it"><button class="item${i===sel.g&&sub==='chart'?' on':''}${g.lockedBy?' lk':''}" data-g="${i}"><span class="mono">${esc(g.code)}</span><span>${esc(g.name||'Sin nombre')}</span>${g.review?'<span class="rev">Por revisar</span>':''}${g.lockedBy?`<span class="lkn">Editando: ${esc(g.lockedBy)}</span>`:''}</button>${g.lockedBy?'':`<span class="ia"><button data-dup="${i}" title="Duplicar">⧉</button><button data-rm="${i}" title="Eliminar">×</button></span>`}</div>`}).join('')}
 <button class="ghost newg" data-act="new">+ Nuevo gráfico</button></div>
 <div class="foot">${p.charts.length?'<button class="btn" data-act="batch">Exportar en lote</button>':''}<button class="btn" data-act="style">Estilo del proyecto</button></div>`;
 $('nav').querySelectorAll('.item').forEach(b=>b.onclick=()=>openChart(+b.dataset.g));
 $('nav').querySelectorAll('[data-dup]').forEach(b=>b.onclick=async()=>{const src=p.charts[+b.dataset.dup],g=prepChart(JSON.parse(JSON.stringify(chartBody(src))));g.id=null;g.code=nextCode(p);g.name+=' (copia)';g.sheet=null;g.px=g.py=null;await createCharts([g]);openChart(p.charts.length-1)});
 $('nav').querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const i=+b.dataset.rm,g=p.charts[i];modal(`<h3>Eliminar ${esc(g.code)}</h3><p>Se eliminará «${esc(g.name)}» de este proyecto. Queda guardado en el historial de versiones.</p><p class="note" id="rmMsg"></p><div class="dfoot"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="rmOk">Eliminar</button></div>`);
  $('rmOk').onclick=async()=>{const r=await api('eliminar_grafico',{id:g.id});if(!r.ok){$('rmMsg').textContent=r.error;return}dirty.delete(g);posDirty.delete(g);if(lockedId===g.id)lockedId=null;p.charts.splice(i,1);close();if(!p.charts.length){sel.g=0;go('chart');return}const j=order(p).find(k=>!p.charts[k].lockedBy);psel=null;if(j!=null)openChart(j);else go(sub==='page'?'page':'chart')}});
 bindActs($('nav'));
}
function bindActs(el){el.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>({new:newChart,style:()=>go('style'),batch:batch})[b.dataset.act]())}
bindActs($('emptyview'));
async function openChart(i){
 const g=PR.charts[i];if(!g)return;
 const ok=g.lockedBy?false:await lock(g).catch(()=>true);
 if(!ok){nav();modal(`<h3>No puedes abrir ${esc(g.code)}</h3><p>Lo está editando <b>${esc(g.lockedBy)}</b> desde hace ${g.lockedMin||1} minuto${(g.lockedMin||1)===1?'':'s'}. Podrás abrirlo cuando lo cierre, o cuando se libere tras unos minutos de inactividad.</p><div class="dfoot"><button class="btn pri" data-close>Entendido</button></div>`);return}
 sel.g=i;selSlice=null;history.replaceState(null,'',`?id=${PID}&g=${g.id}`);go('chart');
}
$('tChart').onclick=()=>{const g=cur();if(g&&g.id!==lockedId)openChart(sel.g);else go('chart')};$('tPage').onclick=()=>go('page');
function go(v){
 if(v!=='style')ret=v;sub=v;
 const isS=sub==='style',empty=!PR.charts.length&&!isS;
 $('tChart').classList.toggle('on',sub==='chart');$('tPage').classList.toggle('on',sub==='page');
 $('styleview').hidden=!isS;$('emptyview').hidden=!empty;$('chartview').hidden=isS||empty||sub!=='chart';$('pageview').hidden=isS||empty||sub!=='page';
 $('dock').hidden=isS||empty||sub!=='chart';$('idr').hidden=isS||empty||sub!=='chart';$('stTitle').hidden=!isS;$('sw').hidden=isS||empty;
 nav();
 if(isS){styleView();return}
 if(empty)return;
 if(sub==='page'){page();return}
 const g=cur();$('gCode').value=g.code;$('gName').value=g.name;types();local();table();drawChart();requestAnimationFrame(drawChart);
}
let rt;const ro=new ResizeObserver(()=>{clearTimeout(rt);rt=setTimeout(()=>{if(sub==='chart'&&PR&&PR.charts.length)drawChart()},60)});ro.observe($('mesa'));

/* ---------- exportación ---------- */
const NS='http://www.w3.org/2000/svg';
function svgOf(g,{bg=false,px=null}={}){
 const W=g.opts.w*PX,H=g.opts.h*PX,el=document.createElementNS(NS,'svg');
 el.setAttribute('xmlns',NS);el.setAttribute('viewBox',`0 0 ${W} ${H}`);
 if(px){el.setAttribute('width',px[0]);el.setAttribute('height',px[1])}else{el.setAttribute('width',g.opts.w+'mm');el.setAttribute('height',g.opts.h+'mm')}
 const s=d3.select(el);render(s,g,sty(),W,H,false);
 if(bg)s.insert('rect',':first-child').attr('width',W).attr('height',H).attr('fill','#ffffff');
 return new XMLSerializer().serializeToString(el);
}
function pngOf(g,dpi,bg){
 const w=Math.round(g.opts.w/25.4*dpi),h=Math.round(g.opts.h/25.4*dpi);
 return new Promise((ok,ko)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(img,0,0,w,h);c.toBlob(b=>b?ok(b):ko(new Error('PNG')),'image/png')};img.onerror=()=>ko(new Error('PNG'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgOf(g,{bg,px:[w,h]}))});
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
async function exportOne(g,f,dpi,transparent){
 if(f==='svg')download(new Blob([svgOf(g,{bg:!transparent})],{type:'image/svg+xml'}),fname(g)+'.svg');
 else if(f==='png')download(await pngOf(g,dpi,!transparent),fname(g)+'.png');
}
$('expOne').onclick=()=>{
 const g=cur(),u=U()[1];
 const body=()=>{const f=$('xF').value,dpi=+$('xD').value;return`<div class="kv"><span>Archivo</span><span class="mono">${esc(fname(g))}.${f}</span><span>Tamaño</span><span>${toU(g.opts.w)} × ${toU(g.opts.h)} ${u}${f==='png'?` · ${Math.round(g.opts.w/25.4*dpi)} × ${Math.round(g.opts.h/25.4*dpi)} px`:''}</span>${g.review?'<span>Atención</span><span style="color:var(--warn)">Este gráfico sigue por revisar</span>':''}</div>`};
 modal(`<h3>Exportar ${esc(g.code)}</h3>
 <div class="fonts"><label class="field">Formato <select id="xF"><option value="svg">SVG</option><option value="png">PNG</option><option value="pdf" disabled>PDF (próxima etapa)</option></select></label><label class="field">Resolución (solo PNG) <select id="xD"><option>150</option><option selected>300</option><option>600</option></select></label></div>
 <label class="ctl" style="font-size:13px">Fondo transparente <input type="checkbox" id="xT" checked></label>
 <p class="note">El SVG se exporta en milímetros, a la misma escala que el resto del proyecto, para colocarlo directo en InDesign. La conversión de textos a contornos y el PDF llegan en la etapa de exportación.</p>
 <div id="xInfo"></div><p class="note" id="xMsg"></p>
 <div class="dfoot"><button class="btn" data-close>Cerrar</button><button class="btn" id="xCopy">Copiar SVG</button><button class="btn pri" id="xGo">Exportar</button></div>`);
 const upd=()=>$('xInfo').innerHTML=body();upd();$('xF').onchange=upd;$('xD').onchange=upd;
 $('xGo').onclick=async()=>{try{await exportOne(g,$('xF').value,+$('xD').value,$('xT').checked);$('xMsg').textContent='Descargado.'}catch(e){$('xMsg').textContent='No se pudo generar el archivo.'}};
 $('xCopy').onclick=async()=>{try{await navigator.clipboard.writeText(svgOf(g,{bg:!$('xT').checked}));$('xMsg').textContent='SVG copiado. Se pega directo en Illustrator o InDesign.'}catch(e){$('xMsg').textContent='El navegador no permitió copiar desde aquí.'}};
};
function batch(){
 const p=PR,s=new Set(p.charts.filter(g=>!g.review));
 const cnt=()=>{$('bGo').textContent=`Exportar ${s.size} archivo${s.size===1?'':'s'}`;$('bGo').disabled=!s.size};
 const list=()=>{const f=$('bF').value;$('bl').innerHTML=order(p).map(i=>{const g=p.charts[i];return`<label><input type="checkbox" data-i="${i}"${s.has(g)?' checked':''}><span class="mono" style="color:var(--ink);grid-column:auto">${esc(g.code)}</span><span>${esc(g.name)}${g.review?' <small style="color:var(--warn)">por revisar</small>':''}</span><span class="mono">${esc(fname(g))}.${f}</span></label>`}).join('');
  $('bl').querySelectorAll('input').forEach(c=>c.onchange=()=>{const g=p.charts[+c.dataset.i];c.checked?s.add(g):s.delete(g);cnt()});cnt()};
 modal(`<h3>Exportar en lote</h3><div class="btns"><label class="field" style="grid-auto-flow:column;align-items:center;gap:8px">Formato <select id="bF"><option value="svg">SVG</option><option value="png">PNG 300 ppp</option></select></label><button class="btn sm" id="bAll">Todos</button><button class="btn sm" id="bNone">Ninguno</button></div>
 <div class="xl" id="bl" style="margin-top:10px"></div><p class="note" id="bMsg">Los gráficos por revisar quedan sin marcar. Cada gráfico se descarga como un archivo; el navegador puede pedir permiso para descargar varios.</p>
 <div class="dfoot"><button class="btn" data-close>Cerrar</button><button class="btn pri" id="bGo"></button></div>`);
 list();$('bF').onchange=list;$('bAll').onclick=()=>{p.charts.forEach(g=>s.add(g));list()};$('bNone').onclick=()=>{s.clear();list()};
 $('bGo').onclick=async()=>{const f=$('bF').value,arr=order(p).map(i=>p.charts[i]).filter(g=>s.has(g));$('bGo').disabled=true;for(const g of arr){try{await exportOne(g,f,300,true)}catch(e){}await new Promise(r=>setTimeout(r,350))}$('bMsg').textContent=`${arr.length} archivo${arr.length===1?'':'s'} descargado${arr.length===1?'':'s'}.`;$('bGo').disabled=false};
}

/* ---------- diálogos ---------- */
function modal(html){$('dlg').innerHTML=html;$('modal').hidden=false;$('dlg').querySelectorAll('[data-close]').forEach(c=>c.onclick=close)}
function close(){$('modal').hidden=true;$('dlg').innerHTML=''}
$('modal').onclick=e=>{if(e.target.id==='modal')close()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').hidden)close()});
async function createCharts(list){
 const r=await api('crear_graficos',{proyecto:PID,charts:list.map(chartBody)});
 if(!r.ok)throw new Error(r.error||'No se pudo crear.');
 list.forEach((g,k)=>{g.id=r.ids[k];prepChart(g);PR.charts.push(g)});saveState('ok','Guardado');
}
const otrosCache={};
async function chartsOf(pid){if(!otrosCache[pid]){const r=await api('otro',undefined,'&id='+pid);otrosCache[pid]=r.ok?r.charts:[]}return otrosCache[pid]}
async function newChart(){
 const p=PR,code=nextCode(p);let mode='blank';
 modal(`<h3>Nuevo gráfico <span class="mono" style="color:var(--mute);font-size:15px">${code}</span></h3>
 <div class="opts"><button data-m="blank" class="on"><b>En blanco</b><small>Tabla vacía, columnas</small></button><button data-m="dup"><b>Duplicar</b><small>De este proyecto o de uno anterior</small></button><button data-m="paste"><b>Desde Excel</b><small>Pegar un rango copiado</small></button><button data-m="bulk"><b>Importar varios</b><small>Todos los Excel del proyecto</small></button></div>
 <label class="field">Nombre descriptivo <input type="text" id="nName" placeholder="Por ejemplo: Dotación por género"></label>
 <div id="mDup" hidden style="margin-top:10px"><label class="field">Gráfico de origen <select id="nSrc"><option value="">Cargando…</option></select></label><p class="note">Se copian tipo, datos y ajustes locales; el estilo es el de este proyecto.</p></div>
 <div id="mPaste" hidden style="margin-top:10px"><textarea id="nPaste" placeholder="Selecciona las celdas en Excel, copia y pega aquí"></textarea></div>
 <p class="note" id="nErr"></p>
 <div class="dfoot"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="nOk">Crear ${code}</button></div>`);
 let srcs=null;
 const loadSrc=async()=>{if(srcs)return;srcs={};const groups=[{pid:PID,nombre:pname(p)+' (este proyecto)',charts:p.charts}];for(const o of OTROS)groups.push({pid:o.id,nombre:o.nombre,charts:await chartsOf(o.id)});
  $('nSrc').innerHTML=groups.filter(x=>x.charts.length).map(x=>`<optgroup label="${esc(x.nombre)}">${x.charts.map((g,i)=>{srcs[x.pid+','+i]=g;return`<option value="${x.pid},${i}">${esc(g.code)} · ${esc(g.name)}</option>`}).join('')}</optgroup>`).join('')||'<option value="">No hay gráficos para duplicar</option>'};
 $('dlg').querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.dataset.m==='bulk'){bulk();return}mode=b.dataset.m;$('dlg').querySelectorAll('[data-m]').forEach(x=>x.classList.toggle('on',x===b));$('mDup').hidden=mode!=='dup';$('mPaste').hidden=mode!=='paste';if(mode==='dup')loadSrc()});
 $('nOk').onclick=async()=>{let g;const nm=$('nName').value.trim();
  if(mode==='blank')g=mk(code,nm||'Sin nombre','columnas',['Serie 1'],[['A',0],['B',0],['C',0]]);
  if(mode==='dup'){const k=$('nSrc').value;if(!k||!srcs||!srcs[k])return;g=prepChart(JSON.parse(JSON.stringify(chartBody(srcs[k]))));g.id=null;g.code=code;g.name=nm||g.name;g.review=false;g.sheet=null;g.px=g.py=null}
  if(mode==='paste'){const d=parseTSV($('nPaste').value);if(!d){$('nErr').textContent='Pega al menos una fila de encabezados y una de datos.';return}g=mk(code,nm||'Sin nombre','columnas',d.series,d.rows)}
  $('nOk').disabled=true;try{await createCharts([g]);close();openChart(p.charts.length-1)}catch(e){$('nErr').textContent=e.message;$('nOk').disabled=false}};
}
let pend=[];
function bulk(){
 pend=[];
 modal(`<h3>Importar varios Excel</h3>
 <p class="note">Un archivo por gráfico, o un libro con varias hojas: cada hoja se convierte en un gráfico. Todos quedan como columnas y marcados <b>por revisar</b> hasta que les asignes el tipo.</p>
 <label class="drop" id="drop"><input type="file" id="bFiles" accept=".xlsx,.xls,.csv" multiple hidden>Arrastra aquí los archivos o <u>elígelos</u></label>
 <div id="pend" style="margin-top:12px"></div><p class="note" id="bErr"></p>
 <div class="dfoot"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="bOk" disabled>Crear gráficos</button></div>`);
 const dz=$('drop');
 dz.ondragover=e=>{e.preventDefault();dz.classList.add('over')};dz.ondragleave=()=>dz.classList.remove('over');
 dz.ondrop=e=>{e.preventDefault();dz.classList.remove('over');readFiles(e.dataTransfer.files)};
 $('bFiles').onchange=e=>readFiles(e.target.files);
 $('bOk').onclick=async()=>{const p=PR,list=[];pend.filter(x=>x.on&&x.d).forEach((x,k)=>list.push(Object.assign(mk(nextCode(p,k),x.name,'columnas',x.d.series,x.d.rows),{review:true})));if(!list.length)return;$('bOk').disabled=true;
  try{await createCharts(list);close();openChart(p.charts.length-list.length)}catch(e){$('bErr').textContent=e.message;$('bOk').disabled=false}};
}
async function readFiles(files){
 if(!window.XLSX){$('pend').innerHTML='<p class="warn">No se pudo cargar el lector de Excel.</p>';return}
 for(const f of files){try{const wb=XLSX.read(await f.arrayBuffer()),many=wb.SheetNames.length>1;
  wb.SheetNames.forEach(sn=>{const d=fromAoa(XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,blankrows:false}));pend.push({name:many?sn:f.name.replace(/\.[^.]+$/,''),src:many?`${f.name} · ${sn}`:f.name,on:!!d,d,err:d?'':'Sin tabla reconocible'})})}
  catch(e){pend.push({name:f.name,src:f.name,on:false,err:'No se pudo leer'})}}
 renderPend();
}
function renderPend(){
 const p=PR;let n=0;
 $('pend').innerHTML=pend.length?`<p style="font-weight:600;margin:0 0 4px">Vista previa: confirma, descarta o reordena</p>`+pend.map((x,i)=>{const code=x.on&&x.d?nextCode(p,n++):'—';return`<div class="pend"><input type="checkbox" data-on="${i}"${x.on?' checked':''}${x.d?'':' disabled'}><span class="mono" style="color:var(--mute)">${code}</span><input type="text" data-nm="${i}" value="${esc(x.name)}"><small>${x.d?`${x.d.rows.length} filas · ${x.d.series.length} ser.`:`<span style="color:var(--warn)">${x.err}</span>`}</small><span><button data-u="${i}" title="Subir">↑</button><button data-dw="${i}" title="Bajar">↓</button></span></div>`}).join('')+`<p class="note">${pend.filter(x=>x.d).length} tablas reconocidas en ${new Set(pend.map(x=>x.src.split(' · ')[0])).size} archivo(s).</p>`:'';
 $('bOk').disabled=!n;$('bOk').textContent=n?`Crear ${n} gráfico${n>1?'s':''}`:'Crear gráficos';
 $('pend').querySelectorAll('[data-on]').forEach(c=>c.onchange=()=>{pend[+c.dataset.on].on=c.checked;renderPend()});
 $('pend').querySelectorAll('[data-nm]').forEach(c=>c.oninput=()=>pend[+c.dataset.nm].name=c.value);
 const mv=(a,b)=>{if(b<0||b>=pend.length)return;[pend[a],pend[b]]=[pend[b],pend[a]];renderPend()};
 $('pend').querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>mv(+b.dataset.u,+b.dataset.u-1));
 $('pend').querySelectorAll('[data-dw]').forEach(b=>b.onclick=()=>mv(+b.dataset.dw,+b.dataset.dw+1));
}

/* ---------- inicio ---------- */
(async()=>{
 let r;try{r=await api('proyecto',undefined,'&id='+PID)}catch(e){saveState('err','No se pudo cargar el proyecto');return}
 if(!r.ok){saveState('err',r.error||'No se pudo cargar el proyecto');return}
 CL=r.cliente;YO=r.yo;OTROS=r.otros;
 PR=Object.assign(r.proyecto,{charts:r.charts.map(prepChart)});
 if(!PR.style){PR.style=BLANK()}
 saveState('ok','Guardado');
 if(!PR.charts.length){go('chart');return}
 let i=PR.charts.findIndex(g=>g.id===GID0);
 if(i<0||PR.charts[i].lockedBy)i=order(PR).find(k=>!PR.charts[k].lockedBy)??-1;
 if(i<0){sel.g=order(PR)[0];go('page');return}
 await openChart(i);
})();
}
