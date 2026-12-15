/* Dibujo de gráficos (D3), compartido por el editor y la biblioteca. Requiere d3. */
const PX=4,PT=PX*.3528;
let UID=0;
const defOpts=()=>({values:true,valPos:'end',legend:true,dec:0,prefix:'',suffix:'',w:160,h:100,lock:false,margin:0,ts:1,bw:.72,sgap:.08,round:0,roundMode:'all',track:false,colorBy:'series',gradMode:'mark',dot:2.5,inner:0,padAng:0,slices:{},pieLabels:'side',pct:true,center:true,axis:true,grid:true,ticks:5,gridFront:false,pos:{},fillMap:{},lines:{},pieLayout:'cv',pieSep:' ',pieGap:1.2,pieRot:0});
function maxDec(g){let m=0;g.rows.forEach(r=>r.slice(1).forEach(x=>{const s=typeof x==='number'?String(x):String(x??'').trim(),i=s.includes(',')?s.indexOf(','):s.indexOf('.');if(i>=0&&!/e/i.test(s))m=Math.max(m,s.length-i-1)}));return Math.min(m,4)}
const F=(type,c1,c2='#ffffff',o={})=>Object.assign({type,c1,c2,angle:type==='hatch'||type==='cross'?45:0,sp:2.5,lw:.5,bg:true},o);
const L=d3.formatLocale({decimal:',',thousands:'.',grouping:[3],currency:['$','']});
const fmt=(v,d)=>L.format(`,.${d}f`)(v);
const num=x=>{if(typeof x==='number')return x;const s=String(x??'').trim();return(s.includes(',')?+s.replace(/\./g,'').replace(',','.'):+s)||0};
const isPie=g=>g.type==='torta',isBar=g=>/columnas|barras/.test(g.type),isH=g=>g.type.startsWith('barras'),stk=g=>/apiladas/.test(g.type)||g.type==='areas';
/* ---------- rellenos y líneas efectivas ---------- */
/* ---------- rellenos por capas ----------
   Formato: {layers:[capa,…]} de abajo hacia arriba. Capa: {type:'solid'|'grad'|'hatch'|'cross'|'dots', opacity (0–1), hidden,
   solid: color · grad: stops [{o:0–1,c}], kind 'linear'|'radial', angle · trama: color o stops (trama degradada), angle, sp, lw (pt)}.
   El formato antiguo plano {type,c1,c2,angle,sp,lw,bg} se convierte con capasDe(). */
const TRAMAS=['hatch','cross','dots'];
// Familia según el rol: 1 principal, 2 secundaria, 3 terciaria (si está vacía, usa la principal)
function familiaRol(st,r){return(r.f==3?st.font3:r.f==2?st.font2:st.font)||st.font||'Helvetica'}
function capasDe(f){
 if(!f)return{layers:[{type:'solid',color:'#999999'}]};
 if(Array.isArray(f.layers))return f;
 if(f.type==='solid')return{layers:[{type:'solid',color:f.c1}]};
 if(f.type==='grad')return{layers:[{type:'grad',kind:'linear',angle:f.angle||0,stops:[{o:0,c:f.c1},{o:1,c:f.c2}]}]};
 const L=[];if(f.bg!==false)L.push({type:'solid',color:f.c2||'#ffffff'});
 L.push({type:f.type,color:f.c1,angle:f.angle??45,sp:f.sp??2.5,lw:f.lw??.5});return{layers:L};
}
// Convierte en el mismo objeto un relleno plano al formato de capas
function aCapas(f){if(Array.isArray(f.layers))return f;const n=capasDe(f);Object.keys(f).forEach(k=>delete f[k]);f.layers=n.layers;return f}
// Capa «principal» (la que define el color de la muestra): la primera que no es fondo plano
const capaPrincipal=f=>{const L=capasDe(f).layers;return L.find(l=>l.type!=='solid')||L[L.length-1]};
function colorDe(f){const l=capaPrincipal(f);return l.stops&&l.stops.length?l.stops[0].c:l.color||'#999999'}
function fijarColor(f,c){aCapas(f);const l=capaPrincipal(f);if(l.stops&&l.stops.length)l.stops[0].c=c;else l.color=c}

let PILAS={},NPILA=0;
function painter(defs,uid,fills){
 const cache={};
 const grad=(id,stops,kind,angle,dir,box)=>{
  const ss=[...stops].sort((x,y)=>x.o-y.o);let gr;
  if(kind==='radial'){gr=defs.append('radialGradient').attr('id',id);
   if(box){const cx=(box.x1+box.x2)/2,cy=(box.y1+box.y2)/2,r=Math.max(Math.abs(box.x2-box.x1),Math.abs(box.y2-box.y1))/2||1;gr.attr('gradientUnits','userSpaceOnUse').attr('cx',cx).attr('cy',cy).attr('r',r)}
   else gr.attr('cx',.5).attr('cy',.5).attr('r',.5)}
  else{const a=((dir==='v'?-90:0)+(angle||0))*Math.PI/180,dx=Math.cos(a)/2,dy=Math.sin(a)/2;gr=defs.append('linearGradient').attr('id',id);
   if(box){const cx=(box.x1+box.x2)/2,cy=(box.y1+box.y2)/2,Lg=Math.max(Math.abs(box.x2-box.x1),Math.abs(box.y2-box.y1))||1;gr.attr('gradientUnits','userSpaceOnUse').attr('x1',cx-dx*Lg).attr('y1',cy-dy*Lg).attr('x2',cx+dx*Lg).attr('y2',cy+dy*Lg)}
   else gr.attr('x1',.5-dx).attr('y1',.5-dy).attr('x2',.5+dx).attr('y2',.5+dy)}
  ss.forEach(st=>gr.append('stop').attr('offset',Math.max(0,Math.min(1,st.o))).attr('stop-color',st.c));
  return`url(#${id})`;
 };
 const trama=(id,l,tinta)=>{const sp=(l.sp??2.5)*PT,lw=(l.lw??.5)*PT,p=defs.append('pattern').attr('id',id).attr('patternUnits','userSpaceOnUse').attr('width',sp).attr('height',sp).attr('patternTransform',`rotate(${l.angle??45})`);
  if(l.type==='dots')p.append('circle').attr('cx',sp/2).attr('cy',sp/2).attr('r',lw).attr('fill',tinta);
  else{p.append('rect').attr('width',lw).attr('height',sp).attr('fill',tinta);if(l.type==='cross')p.append('rect').attr('width',sp).attr('height',lw).attr('fill',tinta)}
  return`url(#${id})`};
 const capa=(l,id,dir,box)=>{
  const op=l.opacity??1;
  if(l.type==='solid')return{fill:l.color,op};
  if(l.type==='grad')return{fill:grad(id,l.stops&&l.stops.length?l.stops:[{o:0,c:'#999999'},{o:1,c:'#ffffff'}],l.kind,l.angle,dir,box),op};
  if(l.stops&&l.stops.length>1){ // trama con color degradado: degradado recortado por una máscara con la trama
   const pat=trama(id+'p',l,'#ffffff'),m=defs.append('mask').attr('id',id+'m').attr('maskUnits','userSpaceOnUse').attr('x',-1e5).attr('y',-1e5).attr('width',2e5).attr('height',2e5);
   m.append('rect').attr('x',-1e5).attr('y',-1e5).attr('width',2e5).attr('height',2e5).attr('fill',pat);
   return{fill:grad(id+'g',l.stops,l.kind,l.gangle||0,dir,box),mask:`url(#${id}m)`,op};
  }
  return{fill:trama(id,l,l.color||'#333333'),op};
 };
 return(i,dir='h',box=null)=>{
  const f=capasDe(fills[((i%fills.length)+fills.length)%fills.length]);
  const key=`${i}${dir}${box?'c'+[box.x1,box.y1,box.x2,box.y2].join(','):''}`;if(cache[key])return cache[key];
  const L=f.layers.filter(l=>!l.hidden).map((l,k)=>capa(l,`${uid}f${i}${dir}${box?'c':''}_${k}`,dir,box));
  if(!L.length)return cache[key]='none';
  if(L.length===1&&!L[0].mask&&L[0].op===1)return cache[key]=L[0].fill;
  const id='pila'+(++NPILA);PILAS[id]=L;return cache[key]=`url(#${id})`;
 };
}
// Las marcas con varias capas se dibujan repetidas, una copia por capa, en el mismo lugar
function expandirCapas(raiz){
 const r=raiz.node?raiz.node():raiz;
 r.querySelectorAll('[fill^="url(#pila"],[stroke^="url(#pila"]').forEach(el=>{
  const sf=el.getAttribute('stroke');if(sf&&sf.startsWith('url(#pila')){const L=PILAS[sf.slice(5,-1)];if(L)el.setAttribute('stroke',L[L.length-1].fill)}
  const ff=el.getAttribute('fill');if(!ff||!ff.startsWith('url(#pila'))return;const L=PILAS[ff.slice(5,-1)];if(!L)return;
  const pon=(n,c)=>{n.setAttribute('fill',c.fill);if(c.mask)n.setAttribute('mask',c.mask);else n.removeAttribute('mask');if(c.op!==1)n.setAttribute('fill-opacity',c.op);else n.removeAttribute('fill-opacity')};
  let ant=el;L.slice(1).forEach(c=>{const n=el.cloneNode(false);['data-slice','data-drag','id'].forEach(a=>n.removeAttribute(a));n.style.pointerEvents='none';pon(n,c);ant.after(n);ant=n});
  pon(el,L[0]);
 });
}
const byCat=g=>isPie(g)||(g.series.length===1&&g.opts.colorBy==='cat'&&isBar(g));
const keysOf=g=>byCat(g)?g.rows.map(r=>String(r[0])):g.series.map(String);
const effFills=(g,st)=>keysOf(g).map((k,i)=>{const v=(g.opts.fillMap||{})[k];if(!v)return st.fills[i%st.fills.length];if(v.ref!=null)return st.fills[v.ref%st.fills.length]||st.fills[0];return v.fill});
const effLine=(g,st,t)=>Object.assign({},st.lines[t],(g.opts.lines||{})[t]||{});
const stroke=(sel,l,color)=>{sel.attr('stroke',color??l.color).attr('stroke-width',l.w*PT).attr('fill','none');if(l.dash==='dash')sel.attr('stroke-dasharray',`${l.dl*PT} ${l.dg*PT}`).attr('stroke-linecap',l.cap);else if(l.dash==='dot')sel.attr('stroke-dasharray',`0.01 ${(l.dg+l.w)*PT}`).attr('stroke-linecap','round');else sel.attr('stroke-linecap',l.cap);return sel};

function render(root0,g,st,W0,H0,inter=false,selSlice=null,foco=null){const w=renderBase(root0,g,st,W0,H0,inter,selSlice,foco);esquinasExtremo(root0);rotarTextos(root0);expandirCapas(root0);return w}
// Redondeo solo en el extremo de la barra (lejos de la línea de base): el rectángulo pasa a trazado
function esquinasExtremo(root0){d3.select(root0.node?root0.node():root0).selectAll('rect').each(function(){const m=this.__rr;if(!m)return;
 const x=+this.getAttribute('x'),y=+this.getAttribute('y'),w=+this.getAttribute('width'),h=+this.getAttribute('height'),L=m.lado,vert=L==='t'||L==='b';
 const r=Math.max(0,Math.min(m.f*(vert?w:h)/2,vert?h:w,vert?w/2:h/2));
 const tl=L==='t'||L==='l'?r:0,tr=L==='t'||L==='r'?r:0,br=L==='b'||L==='r'?r:0,bl=L==='b'||L==='l'?r:0,a=q=>q?`A${q},${q} 0 0 1 `:'';
 const d=`M${x+tl},${y}H${x+w-tr}${tr?a(tr)+(x+w)+','+(y+tr):''}V${y+h-br}${br?a(br)+(x+w-br)+','+(y+h):''}H${x+bl}${bl?a(bl)+x+','+(y+h-bl):''}V${y+tl}${tl?a(tl)+(x+tl)+','+y:''}Z`;
 const p=document.createElementNS('http://www.w3.org/2000/svg','path');for(const at of this.attributes)if(!['x','y','width','height','rx','ry'].includes(at.name))p.setAttribute(at.name,at.value);p.setAttribute('d',d);this.replaceWith(p)})}
// Rotación tipográfica (rol o texto suelto, `rot` en grados): gira cada texto sobre su punto de anclaje ya ubicado
function rotarTextos(root0){d3.select(root0.node?root0.node():root0).selectAll('text').each(function(){const a=this.__rot;if(!a)return;this.setAttribute('transform',`rotate(${a},${this.getAttribute('x')||0},${this.getAttribute('y')||0})`)})}
function renderBase(root0,g,st,W0,H0,inter=false,selSlice=null,foco=null){
 root0.selectAll('*').remove();
 const warn=[],uid='u'+(UID++),o=g.opts,t=g.type,S=g.series,mg=o.margin*PX;let W=W0-2*mg,H=H0-2*mg;
 const defs=root0.append('defs'),paint=painter(defs,uid,effFills(g,st));
 let root=root0.append('g').attr('transform',`translate(${mg},${mg})`);
 const R=g.rows.filter(r=>String(r[0]??'').trim()!==''),val=(r,i)=>num(r[i+1]);
 // Tipografía: estilo del proyecto ‹ omisión del rol en este gráfico (o.roles) ‹ omisión de un texto suelto (o.txt[clave])
 const RL=k=>Object.assign({},st.roles[k],(o.roles||{})[k]||{}),fz=k=>RL(k).pt*PT*o.ts,LN=k=>effLine(g,st,k),pos=o.pos||{};
 // Líneas: tipo en el gráfico (o.lines) ‹ línea suelta (o.lineEl['data:Serie'] o ['guide:Categoría'])
 const LNe=(k,key)=>Object.assign({},LN(k),(o.lineEl||{})[key]||{}),hit=(sel,key)=>{if(inter){const n=sel.node(),c=n.cloneNode(false);c.removeAttribute('stroke-dasharray');c.setAttribute('stroke','transparent');c.setAttribute('stroke-width',8);c.setAttribute('class','ui-only');c.setAttribute('data-l',key);c.style.cursor='pointer';n.after(c)}return sel};
 // Ancho real de un texto (canvas); si no hay canvas, la estimación de tw
 const mw=(k,s)=>{try{const r=RL(k),f=fz(k),fam=familiaRol(st,r),c=(mw.c=mw.c||document.createElement('canvas').getContext('2d'));c.font=`${typeof pesoReal==='function'?pesoReal(fam,r.w):r.w} ${f}px '${fam}', ${st.fallback}`;s=r.cs==='upper'?String(s).toUpperCase():String(s);return c.measureText(s).width+(r.tr?r.tr/1000*f*s.length:0)}catch(e){return tw(k,s)}};
 const txt=(sel,k,s,key)=>{key=key||`${k}:${s}`;const r=Object.assign({},RL(k),(o.txt||{})[key]||{}),f=r.pt*PT*o.ts,fam=familiaRol(st,r),e=sel.append('text').attr('font-family',`'${fam}', ${st.fallback}`).attr('font-size',f).attr('font-weight',typeof pesoReal==='function'?pesoReal(fam,r.w):r.w).attr('fill',r.color).style('font-synthesis','none');if(r.tr)e.attr('letter-spacing',(r.tr/1000*f).toFixed(2));if(r.cs==='sc')e.style('font-variant-caps','all-small-caps');e.text(r.cs==='upper'?String(s).toUpperCase():String(s));const rt=((+r.rot||0)%360+360)%360;if(rt)e.node().__rot=rt>180?rt-360:rt;if(inter)e.attr('data-t',key).attr('data-rol',k);return e};
 const vtxt=(sel,key,s,x,y,an='start')=>{const p=pos[key],e=txt(sel,'val',s,key),a=(e.node().__rot||0)*Math.PI/180,sn=Math.sin(a);if(a&&an==='middle'&&!pie&&Math.abs(sn)>.05){x-=sn*fz('val')*.35;y+=Math.cos(a)*fz('val')*.35+fz('val')*.2;an=sn<0?'start':'end'}const X=x+(p?.x||0),Y=y+(p?.y||0);e.attr('x',X).attr('y',Y).attr('text-anchor',an);if(inter)e.attr('data-drag',key).style('cursor','move');return e};
 const tw=(k,s)=>{const r=RL(k),f=fz(k);s=String(s);return s.length*(f*(r.cs==='upper'?.66:r.cs==='sc'?.5:.55)+r.tr/1000*f)};
 const fv=v=>o.prefix+fmt(v,o.dec)+o.suffix;
 const fi=(k,c)=>byCat(g)?c:k;
 const pie=isPie(g),multi=S.length>1&&!pie;
 let top=0;
 // Leyenda (series o torta con leyenda lateral): bloque con muestra + texto (+ valor), posición en 9 zonas, fila o columna,
 // muestra a la izquierda/derecha/arriba/abajo del texto, alineación, y arrastre del bloque completo (pos.leg)
 const leyenda=(items,rol)=>{const f=fz(rol),sw=f*.95,gp=f*.5,dir=o.legDir||(pie?'col':'row'),sp=o.legSw||'l',al=o.legAlign||'start',vmax=d3.max(items,x=>x.v!=null?mw('val',x.v):0)||0;
  const tws=items.map(x=>mw(rol,x.t)),cw=(d3.max(tws)||0)+(vmax?gp*2+vmax:0),lado=sp==='l'||sp==='r';
  const ib=tws.map(w=>{const tw_=dir==='col'?cw:w+(vmax?gp*2+vmax:0);return lado?{w:sw+gp+tw_,h:Math.max(f*1.15,sw)}:{w:Math.max(sw,tw_),h:sw+gp+f}});
  const lg=root.append('g'),gx=f*1.6,gy=f*.55;let x=0,y=0,rowH=0,bw=0,bh=0;const lim=Math.max(W*.9,40);
  items.forEach((it,j)=>{const b=ib[j];if(dir==='row'&&x>0&&x+b.w>lim){x=0;y+=rowH+gy;rowH=0}
   const ig=lg.append('g').attr('transform',`translate(${x},${y})`),iw=dir==='col'?d3.max(ib,q=>q.w):b.w,tw0=iw-(lado?sw+gp:0);
   const sx=sp==='r'?iw-sw:!lado?(al==='middle'?(iw-sw)/2:al==='end'?iw-sw:0):0,sy=sp==='b'?f+gp:sp==='t'?0:(b.h-sw)/2;
   ig.append('rect').attr('x',sx).attr('y',sy).attr('width',sw).attr('height',sw).attr('fill',paint(it.i,'h'));
   const tx0=sp==='l'?sw+gp:0,ty=sp==='t'?sw+gp+f*.8:sp==='b'?f*.8:b.h/2+f*.35,an=al==='middle'?'middle':al==='end'?'end':'start';
   const ax=an==='start'?tx0:an==='middle'?tx0+(tw0-(vmax?gp*2+vmax:0))/2:tx0+tw0-(vmax?gp*2+vmax:0);
   txt(ig,rol,it.t).attr('x',ax).attr('y',ty).attr('text-anchor',an);
   if(it.v!=null)txt(ig,'val',it.v,'lv:'+it.t).attr('x',tx0+tw0).attr('y',ty).attr('text-anchor','end');
   if(dir==='col'){y+=b.h+gy;bw=Math.max(bw,iw);bh=y-gy}else{x+=b.w+gx;rowH=Math.max(rowH,b.h);bw=Math.max(bw,x-gx);bh=y+rowH}});
  return{lg,bw,bh}};
 // Ubica el bloque y reserva su espacio (achica el área del gráfico)
 const ubicar=(L,pdef)=>{const ps=o.legPos||pdef,sep=fz('leg')*1.2,v=ps[0]==='t'?'t':ps[0]==='b'?'b':'m',h=ps.includes('l')?'l':ps.includes('r')?'r':'c';
  let lx=h==='l'?0:h==='r'?W-L.bw:(W-L.bw)/2,ly=v==='t'?0:v==='b'?H-L.bh:(H-L.bh)/2;const pl=pos.leg||{x:0,y:0};
  L.lg.attr('transform',`translate(${lx+pl.x},${ly+pl.y})`);if(inter)L.lg.attr('data-drag','leg').style('cursor','move');
  let rl=0,rr=0,rt=0,rb=0;if(v==='t')rt=L.bh+sep;else if(v==='b')rb=L.bh+sep;else if(h==='l')rl=L.bw+sep;else if(h==='r')rr=L.bw+sep;
  if(rl||rr||rt||rb){root=root.append('g').attr('transform',`translate(${rl},${rt})`);W-=rl+rr;H-=rt+rb}};
 if(multi&&o.legend){const L=leyenda(S.map((s,i)=>({t:s,i})),'leg');ubicar(L,'tl')}
 if(pie){
  const d=R.map(r=>({l:String(r[0]),v:Math.max(0,val(r,0))})),tot=d3.sum(d,x=>x.v)||1,out=o.pieLabels==='out';
  const lab=x=>o.pct?fmt(x.v/tot*100,o.dec)+' %':fv(x.v);
  const lwMax=d3.max(d,x=>Math.max(tw('cat',x.l),tw('val',lab(x))))||0;
  const SL=o.slices||{},sx=x=>SL[x.l]||{},maxGr=d3.max(d,x=>sx(x).gr||0)||0,maxEx=(d3.max(d,x=>sx(x).ex||0)||0)*PX;
  if(!out){const L=leyenda(d.map((x,i)=>({t:x.l,i,v:o.values?lab(x):null})),'cat');ubicar(L,'r')}
  const rA=out?Math.max(16,Math.min(H/2-fz('cat')*2.4,(W-2*lwMax)/2-fz('cat')*2.8)):Math.max(16,Math.min(H/2-4,W/2-4));
  const r=Math.max(10,(rA-maxEx)/(1+maxGr)),RE=r*(1+maxGr)+maxEx;
  const cx=W/2,cy=H/2,gg=root.append('g').attr('transform',`translate(${cx},${cy})`);
  const a0=(+o.pieRot||0)*Math.PI/180,arcs=d3.pie().sort(null).startAngle(a0).endAngle(a0+2*Math.PI).padAngle(o.padAng*Math.PI/180).value(x=>x.v)(d);
  const ri=r*(o.inner||0);
  arcs.forEach((a,i)=>{const s=sx(d[i]),m=(a.startAngle+a.endAngle)/2,ex=(s.ex||0)*PX;a.ro=r*(1+(s.gr||0));a.dx=Math.sin(m)*ex;a.dy=-Math.cos(m)*ex;
   const pth=gg.append('path').attr('d',d3.arc().innerRadius(ri).outerRadius(a.ro)(a)).attr('transform',`translate(${a.dx},${a.dy})`).attr('fill',paint(i,'h',o.gradMode==='chart'?{x1:-r,y1:0,x2:r,y2:0}:null));
   if(inter){pth.attr('data-slice',d[i].l).style('cursor','pointer');if(selSlice===d[i].l)gg.append('path').attr('class','ui-only').attr('d',d3.arc().innerRadius(ri).outerRadius(a.ro)(a)).attr('transform',`translate(${a.dx},${a.dy})`).attr('fill','none').attr('stroke','#2f6fde').attr('stroke-width',2.5).attr('stroke-dasharray','6 4').style('pointer-events','none')}});
  if(ri>0&&o.center&&o.inner>.4){const cb=pos['c:big']||{x:0,y:0},e=txt(gg,'big',fv(d3.sum(d,x=>x.v))).attr('text-anchor','middle').attr('x',cb.x).attr('y',fz('big')*.35+cb.y);if(inter)e.attr('data-drag','c:big').style('cursor','move')}
  if(out){
   // Disposición del rótulo: cv/vc en dos líneas, c_v/v_c en una línea, c o v solos
   const lay=o.pieLayout||'cv',una=['c_v','v_c','c','v'].includes(lay)||!o.values,sep=o.pieSep??' ',gapDe=(k,txt0)=>{const r=Object.assign({},RL(k),(o.txt||{})[k+':'+txt0]||{});return r.lh??o.pieGap??1.2},gap=RL(lay==='vc'?'cat':'val').lh??o.pieGap??1.2;
   const lh=(una?Math.max(fz('cat'),o.values&&lay!=='c'?fz('val'):0):fz('cat')+fz('val')*gap)+fz('cat')*.7;
   const it=arcs.map((a,i)=>{const m=(a.startAngle+a.endAngle)/2;const rm=(a.ro+ri)/2;return{px:Math.sin(m)*rm+a.dx,py:-Math.cos(m)*rm+a.dy,oy:-Math.cos(m)*(RE+fz('cat')*1.2),right:Math.sin(m)>=-1e-6,x:d[i]}});
   [true,false].forEach(side=>{const s=it.filter(x=>x.right===side).sort((a,b)=>a.oy-b.oy);let prev=-1e9;s.forEach(x=>{x.ly=Math.max(x.oy,prev+lh);prev=x.ly});const over=prev-(H/2-lh+fz('cat'));if(over>0)s.forEach(x=>x.ly-=over)});
   it.forEach(x=>{const om=pos['o:'+x.x.l];if(om){x.px+=om.x;x.py+=om.y}const G=LNe('guide','guide:'+x.x.l),key='p:'+x.x.l,man=pos[key],ax=man?man.x:(x.right?1:-1)*(RE+fz('cat')*2.4),ay=man?man.y:x.ly,sg=ax>=0?1:-1,gl=gg.append('g');
    const cxp=man?ax-sg*fz('cat')*1.6:sg*(RE+fz('cat')*1.2);
    // Vértice (codo) o punto de control (curva): automático o desplazado a mano (pos['v:Categoría'])
    const vo=pos['v:'+x.x.l]||{x:0,y:0},vx=cxp+vo.x,vy=ay+vo.y;
    let path;if(G.shape==='straight')path=`M${x.px},${x.py}L${ax},${ay}`;else if(G.shape==='curve')path=`M${x.px},${x.py}Q${vx},${vy} ${ax},${ay}`;else path=`M${x.px},${x.py}L${vx},${vy}L${ax},${ay}`;
    hit(stroke(gl.append('path').attr('d',path),G),'guide:'+x.x.l);
    // Remates: inicial (en la porción) y final (junto al rótulo), cada uno con su tamaño
    const remate=(tipo,tam,X,Y,FX,FY)=>{const es=(tam||1.5)*PT;if(tipo==='dot')gl.append('circle').attr('cx',X).attr('cy',Y).attr('r',es/2).attr('fill',G.color);
     if(tipo==='arrow'){const a=Math.atan2(Y-FY,X-FX),p=da=>`${X-Math.cos(a+da)*es*1.6},${Y-Math.sin(a+da)*es*1.6}`;gl.append('polygon').attr('points',`${X},${Y} ${p(.45)} ${p(-.45)}`).attr('fill',G.color)}};
    const rec=G.shape==='straight';
    remate(G.end,G.endSize,x.px,x.py,rec?ax:vx,rec?ay:vy);
    remate(G.end2||'none',G.endSize2??G.endSize,ax,ay,rec?x.px:vx,rec?x.py:vy);
    if(inter&&foco===x.x.l&&!rec)gl.append('rect').attr('class','ui-only').attr('x',vx-2.6).attr('y',vy-2.6).attr('width',5.2).attr('height',5.2).attr('fill','#fff').attr('stroke','#2f6fde').attr('stroke-width',1.2).attr('data-drag','v:'+x.x.l).style('cursor','move');
    const an=sg>0?'start':'end',tx=ax+sg*3,tg=gl.append('g');
    const partes=(lay==='vc'||lay==='v_c'?[['val',lab(x.x)],['cat',x.x.l]]:[['cat',x.x.l],['val',lab(x.x)]]).filter(([k])=>k==='cat'?lay!=='v':o.values&&lay!=='c');
    if(partes.length){const y1=ay+fz(partes[0][0])*.35;
     if(partes.length===1)txt(tg,partes[0][0],partes[0][1]).attr('x',tx).attr('y',y1).attr('text-anchor',an);
     else if(lay==='c_v'||lay==='v_c'){const[[k1,s1],[k2,s2]]=partes,t1=s1+sep.replace(/\s+$/,''),esp=(sep.match(/\s+$/)||[''])[0].length*mw(k1,' ')||(sep?0:mw(k1,' ')),w1=mw(k1,t1),w2=mw(k2,s2);
      if(sg>0){txt(tg,k1,t1,k1+':'+s1).attr('x',tx).attr('y',y1).attr('text-anchor','start');txt(tg,k2,s2).attr('x',tx+w1+esp).attr('y',y1).attr('text-anchor','start')}
      else{txt(tg,k2,s2).attr('x',tx).attr('y',y1).attr('text-anchor','end');txt(tg,k1,t1,k1+':'+s1).attr('x',tx-w2-esp).attr('y',y1).attr('text-anchor','end')}}
     else{const[[k1,s1],[k2,s2]]=partes,r2=Object.assign({},RL(k2),(o.txt||{})[k2+':'+s2]||{});txt(tg,k1,s1).attr('x',tx).attr('y',y1).attr('text-anchor',an);txt(tg,k2,s2).attr('x',tx).attr('y',y1+r2.pt*PT*o.ts*gapDe(k2,s2)).attr('text-anchor',an)}}
    if(inter&&foco===x.x.l)gl.append('circle').attr('class','ui-only').attr('cx',x.px).attr('cy',x.py).attr('r',3).attr('fill','#fff').attr('stroke','#2f6fde').attr('stroke-width',1.2).attr('data-drag','o:'+x.x.l).style('cursor','move');
    if(inter)tg.attr('data-drag',key).attr('data-ax',ax).attr('data-ay',ay).style('cursor','move');
    if(man&&Math.hypot(ax-x.px,ay-x.py)>RE*1.9)warn.push(`El rótulo «${x.x.l}» quedó lejos de su porción.`)});
  }
  return warn;
 }
 const horiz=isH(g),stacked=stk(g),labels=R.map(r=>String(r[0])),keys=S.map((_,i)=>i);
 const stack=d3.stack().keys(keys).value((r,k)=>val(r,k))(R);
 const all=stacked?R.map(r=>d3.sum(keys,k=>val(r,k))):R.flatMap(r=>keys.map(k=>val(r,k)));
 const lo=Math.min(0,d3.min(all)??0),hi=Math.max(0,d3.max(all)??1)||1,lin=d3.scaleLinear().domain([lo,hi]),ticks=o.axis||o.grid?lin.nice(o.ticks||5).ticks(o.ticks||5):[];
 const pad=1-o.bw,rr=(sl,lado)=>{if(o.roundMode==='end'&&lado){const n=sl.node();n.__rr={lado,f:o.round||0};return sl}const q=(o.round||0)*Math.min(+sl.attr('width'),+sl.attr('height'))/2;return sl.attr('rx',q).attr('ry',q)},vw=o.values?(d3.max(all,v=>tw('val',fv(v)))||0):0;
 const fa=fz('axis'),GR=LN('grid'),BS=LN('base'),gline=(x1,y1,x2,y2,l)=>stroke(root.append('line').attr('x1',x1).attr('x2',x2).attr('y1',y1).attr('y2',y2),l);
 const gridG=root.append('g'),gl2=(x1,y1,x2,y2)=>stroke(gridG.append('line').attr('x1',x1).attr('x2',x2).attr('y1',y1).attr('y2',y2),GR),fin=()=>{if(o.gridFront)gridG.raise();return warn};
 if(horiz){
  const ml=(d3.max(labels,s=>tw('cat',s))||0)+fz('cat')*1.2,gap=fz('val')*.8,m={t:top,r:o.values?vw+gap*1.5:4,b:o.axis?fa*1.8:0};
  const y0=d3.scaleBand(labels,[m.t,H-m.b]).padding(pad),x=lin.range([ml,W-m.r]),xe=x(lin.domain()[1]),box=o.gradMode==='chart'?{x1:x(lo),y1:0,x2:xe,y2:0}:null;
  if(o.grid)ticks.forEach(v=>gl2(x(v),m.t,x(v),H-m.b));
  if(o.axis)ticks.forEach(v=>txt(root,'axis',fmt(v,0)).attr('x',x(v)).attr('y',H-2).attr('text-anchor','middle'));
  labels.forEach(l=>txt(root,'cat',l).attr('x',ml-fz('cat')*.8).attr('y',y0(l)+y0.bandwidth()/2+fz('cat')*.35).attr('text-anchor','end'));
  // Pista de fondo: una por barra (en barras agrupadas, una por serie)
  if(o.track&&stacked)labels.forEach(l=>root.append('rect').attr('x',x(lo)).attr('width',xe-x(lo)).attr('y',y0(l)).attr('height',y0.bandwidth()).call(rr).attr('fill',st.track));
  const vx=end=>o.valPos==='col'?W-m.r+gap:end+gap;
  if(stacked){stack.forEach((s,k)=>s.forEach((d,i)=>root.append('rect').attr('x',x(d[0])).attr('width',Math.max(0,x(d[1])-x(d[0]))).attr('y',y0(labels[i])).attr('height',y0.bandwidth()).attr('fill',paint(k,'h',box)).attr('stroke','#fff').attr('stroke-width',.6)));if(o.values)R.forEach((r,i)=>vtxt(root,`v:${labels[i]}|t`,fv(all[i]),vx(x(all[i])),y0(labels[i])+y0.bandwidth()/2+fz('val')*.35))}
  else{const y1=d3.scaleBand(keys,[0,y0.bandwidth()]).padding(S.length>1?o.sgap:0);if(o.track)labels.forEach(l=>keys.forEach(k=>root.append('rect').attr('x',x(lo)).attr('width',xe-x(lo)).attr('y',y0(l)+y1(k)).attr('height',y1.bandwidth()).call(rr,'r').attr('fill',st.track)));R.forEach((r,i)=>keys.forEach(k=>{const v=val(r,k);root.append('rect').attr('x',x(Math.min(0,v))).attr('width',Math.max(.01,Math.abs(x(v)-x(0)))).attr('y',y0(labels[i])+y1(k)).attr('height',y1.bandwidth()).call(rr,v<0?'l':'r').attr('fill',paint(fi(k,i),'h',box));if(o.values)vtxt(root,`v:${labels[i]}|${k}`,fv(v),vx(x(Math.max(0,v))),y0(labels[i])+y1(k)+y1.bandwidth()/2+fz('val')*.35)}))}
  if(lo<0||!o.track)gline(x(0),m.t,x(0),H-m.b,BS);
  return fin();
 }
 const rotDe=(k,key)=>{const r=((+Object.assign({},RL(k),(o.txt||{})[key]||{}).rot||0)%360+360)%360;return Math.abs(Math.sin(r*Math.PI/180))},cR=d3.max(labels,l=>rotDe('cat','cat:'+l))||0,vR=rotDe('val','val'),cw=d3.max(labels,l=>tw('cat',l)*rotDe('cat','cat:'+l))||0,vwm=o.values&&vR?(d3.max(all,v=>tw('val',fv(v)))||0)*vR:0;
 const ml=o.axis?(d3.max(ticks,v=>tw('axis',fmt(v,0)))||0)+fa*.9:4,m={t:top+(o.values?fz('val')*1.6+vwm:fz('val')*.6),r:t==='lineas'||t==='areas'?fz('cat')*1.5:4,b:cR>.05?cw+fz('cat')*1.4:fz('cat')*1.9};
 // Categorías: horizontales, o rotadas colgando desde el pie del eje
 const ctxt=(l,X)=>{const e=txt(root,'cat',l),a=(e.node().__rot||0)*Math.PI/180,sn=Math.sin(a);if(Math.abs(sn)<=.05)return e.attr('x',X).attr('y',H-2).attr('text-anchor','middle');const Y=H-m.b+fz('cat')*.9;return e.attr('x',X-sn*fz('cat')*.35).attr('y',Y+Math.cos(a)*fz('cat')*.35).attr('text-anchor',sn<0?'end':'start')};
 const y=lin.range([H-m.b,m.t]),ymax=y(lin.domain()[1]);
 if(o.grid)ticks.forEach(v=>gl2(ml,y(v),W-m.r,y(v)));
 if(o.axis)ticks.forEach(v=>txt(root,'axis',fmt(v,0)).attr('x',ml-fa*.6).attr('y',y(v)+fa*.35).attr('text-anchor','end'));
 if(t==='lineas'||t==='areas'){
  const x=d3.scalePoint(labels,[ml+fz('cat')*1.5,W-m.r-fz('cat')]),box={x1:ml,y1:0,x2:W-m.r,y2:0},vbox={x1:0,y1:y(lo),x2:0,y2:ymax};
  labels.forEach(l=>ctxt(l,x(l)));
  gline(ml,y(0),W-m.r,y(0),BS);
  if(t==='areas'){stack.forEach((s,k)=>root.append('path').attr('d',d3.area().x((_,i)=>x(labels[i])).y0(d=>y(d[0])).y1(d=>y(d[1]))(s)).attr('fill',paint(k,'v',o.gradMode==='chart'?vbox:null)).attr('stroke','#fff').attr('stroke-width',.8));if(o.values)R.forEach((r,i)=>vtxt(root,`v:${labels[i]}|t`,fv(all[i]),x(labels[i]),y(all[i])-fz('val')*.5,'middle'))}
  else{keys.forEach(k=>{const DL=LNe('data','data:'+S[k]);hit(stroke(root.append('path').attr('d',d3.line().x(r=>x(String(r[0]))).y(r=>y(val(r,k)))(R)),DL,DL.color&&(o.lineEl||{})['data:'+S[k]]?.color?DL.color:paint(k,'h',box)).attr('stroke-linejoin','round'),'data:'+S[k]);
   R.forEach(r=>{const px=x(String(r[0])),py=y(val(r,k));if(o.dot>0)root.append('circle').attr('cx',px).attr('cy',py).attr('r',o.dot*PT/2).attr('fill',paint(k,'h',box));if(o.values&&k===0)vtxt(root,`v:${r[0]}|0`,fv(val(r,k)),px,py-fz('val')*.8,'middle')})})}
  return fin();
 }
 const x0=d3.scaleBand(labels,[ml+4,W-m.r]).padding(pad),box=o.gradMode==='chart'?{x1:0,y1:y(lo),x2:0,y2:ymax}:null;
 labels.forEach(l=>ctxt(l,x0(l)+x0.bandwidth()/2));
 if(o.track&&stacked)labels.forEach(l=>root.append('rect').attr('x',x0(l)).attr('width',x0.bandwidth()).attr('y',ymax).attr('height',y(lo)-ymax).call(rr).attr('fill',st.track));
 if(stacked){stack.forEach((s,k)=>s.forEach((d,i)=>root.append('rect').attr('x',x0(labels[i])).attr('width',x0.bandwidth()).attr('y',y(d[1])).attr('height',Math.max(0,y(d[0])-y(d[1]))).attr('fill',paint(k,'v',box)).attr('stroke','#fff').attr('stroke-width',.6)));if(o.values)R.forEach((r,i)=>vtxt(root,`v:${labels[i]}|t`,fv(all[i]),x0(labels[i])+x0.bandwidth()/2,y(all[i])-fz('val')*.5,'middle'))}
 else{const x1=d3.scaleBand(keys,[0,x0.bandwidth()]).padding(S.length>1?o.sgap:0);if(o.track)labels.forEach(l=>keys.forEach(k=>root.append('rect').attr('x',x0(l)+x1(k)).attr('width',x1.bandwidth()).attr('y',ymax).attr('height',y(lo)-ymax).call(rr,'t').attr('fill',st.track)));R.forEach((r,i)=>keys.forEach(k=>{const v=val(r,k);root.append('rect').attr('x',x0(labels[i])+x1(k)).attr('width',x1.bandwidth()).attr('y',y(Math.max(0,v))).attr('height',Math.max(.01,Math.abs(y(v)-y(0)))).call(rr,v<0?'b':'t').attr('fill',paint(fi(k,i),'v',box));if(o.values)vtxt(root,`v:${labels[i]}|${k}`,fv(v),x0(labels[i])+x1(k)+x1.bandwidth()/2,y(Math.max(0,v))-fz('val')*.5,'middle')}))}
 gline(ml,y(0),W-m.r,y(0),BS);
 return fin();
}


// Estilo en blanco (misma estructura que BLANK en editor.js)
function estiloBase(){
 const rol=(pt,w,color)=>({f:1,pt,w,tr:0,cs:'none',color});
 return {font:'Helvetica',font2:'Helvetica',font3:'',fallback:'Arial, sans-serif',
  fills:[F('solid','#333333'),F('solid','#777777'),F('solid','#aaaaaa'),F('hatch','#333333')].map(capasDe),
  roles:{cat:rol(7.5,400,'#1d1d1b'),val:rol(7.5,700,'#1d1d1b'),axis:rol(6.5,400,'#77777a'),leg:rol(7,400,'#1d1d1b'),big:rol(14,700,'#1d1d1b')},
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
