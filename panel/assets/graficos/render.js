/* Dibujo de gráficos (D3), compartido por el editor y la biblioteca. Requiere d3. */
const PX=4,PT=PX*.3528;
let UID=0;
const defOpts=()=>({values:true,valPos:'end',legend:true,dec:0,prefix:'',suffix:'',w:160,h:100,lock:false,margin:0,ts:1,bw:.72,sgap:.08,round:0,track:false,colorBy:'series',gradMode:'mark',dot:2.5,inner:0,padAng:0,slices:{},pieLabels:'side',pct:true,center:true,axis:true,grid:true,ticks:5,gridFront:false,pos:{},fillMap:{},lines:{}});
function maxDec(g){let m=0;g.rows.forEach(r=>r.slice(1).forEach(x=>{const s=typeof x==='number'?String(x):String(x??'').trim(),i=s.includes(',')?s.indexOf(','):s.indexOf('.');if(i>=0&&!/e/i.test(s))m=Math.max(m,s.length-i-1)}));return Math.min(m,4)}
const F=(type,c1,c2='#ffffff',o={})=>Object.assign({type,c1,c2,angle:type==='hatch'||type==='cross'?45:0,sp:2.5,lw:.5,bg:true},o);
const L=d3.formatLocale({decimal:',',thousands:'.',grouping:[3],currency:['$','']});
const fmt=(v,d)=>L.format(`,.${d}f`)(v);
const num=x=>{if(typeof x==='number')return x;const s=String(x??'').trim();return(s.includes(',')?+s.replace(/\./g,'').replace(',','.'):+s)||0};
const isPie=g=>g.type==='torta',isBar=g=>/columnas|barras/.test(g.type),isH=g=>g.type.startsWith('barras'),stk=g=>/apiladas/.test(g.type)||g.type==='areas';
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

function render(root0,g,st,W0,H0,inter=false,selSlice=null){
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


// Estilo en blanco (misma estructura que BLANK en editor.js)
function estiloBase(){
 const rol=(pt,w,color)=>({f:1,pt,w,tr:0,cs:'none',color});
 return {font:'Helvetica',font2:'Helvetica',fallback:'Arial, sans-serif',
  fills:[F('solid','#333333'),F('solid','#777777'),F('solid','#aaaaaa'),F('hatch','#333333')],
  roles:{cat:rol(7.5,400,'#1d1d1b'),val:rol(7.5,600,'#1d1d1b'),axis:rol(6.5,400,'#77777a'),leg:rol(7,400,'#1d1d1b'),big:rol(14,600,'#1d1d1b')},
  lines:{data:{w:1.7,dash:'solid',dl:3,dg:2,cap:'round'},guide:{w:.35,color:'#333333',dash:'solid',dl:2,dg:1.5,cap:'butt',shape:'elbow',end:'dot',endSize:1.6},
   grid:{w:.25,color:'#d6d6d0',dash:'solid',dl:1,dg:1,cap:'butt'},base:{w:.5,color:'#1d1d1b',dash:'solid',dl:2,dg:1,cap:'butt'}},
  track:'#e7e8eb'};
}
// Dibuja un gráfico guardado (tal como lo entrega graficos-api.php) dentro de un elemento, ajustado a su tamaño
function dibujarGrafico(el,g0,estilo){
 const g=JSON.parse(JSON.stringify(g0));g.opts=Object.assign(defOpts(),Array.isArray(g.opts)?{}:g.opts);
 ['pos','slices','fillMap','lines'].forEach(k=>{if(Array.isArray(g.opts[k]))g.opts[k]={}});
 const W=g.opts.w*PX,H=g.opts.h*PX;el.innerHTML='';
 render(d3.select(el).append('svg').attr('viewBox',`0 0 ${W} ${H}`).attr('preserveAspectRatio','xMidYMid meet'),g,estilo||estiloBase(),W,H);
}
