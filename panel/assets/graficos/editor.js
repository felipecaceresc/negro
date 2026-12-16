/* Editor de gráficos — Negro. Basado en la maqueta v7; guarda en el servidor (graficos-api.php). */
{
const ROOT=document.getElementById('gen'),PID=+ROOT.dataset.proyecto,GID0=+ROOT.dataset.grafico,CSRF=document.querySelector('meta[name=csrf]').content;
const TAB=Math.random().toString(36).slice(2,12);
const CSSMM=3.7795;
const mk=(code,name,type,series,rows,o={})=>{const g={id:null,code,name,type,series,rows,opts:Object.assign(defOpts(),o),sheet:null,px:null,py:null,review:false};if(o.dec==null)g.opts.dec=maxDec(g);return g};
const roles=(c,o={})=>Object.assign({cat:{f:1,pt:7.5,w:400,tr:0,cs:'none',color:c},val:{f:1,pt:7.5,w:700,tr:0,cs:'none',color:c},axis:{f:1,pt:6.5,w:400,tr:0,cs:'none',color:'#77777a'},leg:{f:1,pt:7,w:400,tr:0,cs:'none',color:c},big:{f:1,pt:14,w:700,tr:0,cs:'none',color:c},tit:{f:1,pt:9.5,w:700,tr:0,cs:'none',color:c},sub:{f:1,pt:7.5,w:400,tr:0,cs:'none',color:c},nota:{f:1,pt:6,w:400,tr:0,cs:'none',color:'#77777a'}},o);
const lines=(guide='#333333')=>({data:{w:1.7,dash:'solid',dl:3,dg:2,cap:'round'},guide:{w:.35,color:guide,dash:'solid',dl:2,dg:1.5,cap:'butt',shape:'elbow',end:'dot',endSize:1.6},grid:{w:.25,color:'#d6d6d0',dash:'solid',dl:1,dg:1,cap:'butt'},base:{w:.5,color:'#1d1d1b',dash:'solid',dl:2,dg:1,cap:'butt'}});
const BLANK=()=>({font:'Helvetica',font2:'Helvetica',font3:'',fallback:'Arial, sans-serif',fills:[F('solid','#333333'),F('solid','#777777'),F('solid','#aaaaaa'),F('hatch','#333333')],roles:roles('#1d1d1b'),lines:lines('#333333'),track:'#e7e8eb'});
const TYPES=[['columnas','Columnas','M2 14V6h3v8M7 14V2h3v12M12 14V8h3v6'],['columnas apiladas','Columnas apiladas','M2 14V4h4v10M8 14V2h4v12M14 14V7h3v7'],['barras','Barras','M1 2h12v3H1M1 6h16v3H1M1 10h8v3H1'],['barras apiladas','Barras apiladas','M1 2h9v3H1M1 6h15v3H1M1 10h11v3H1'],['lineas','Líneas','M1 12L6 6l4 3 7-7'],['areas','Áreas','M1 14V10l5-5 4 3 7-6v12z'],['torta','Torta y dona','M9 1a6.5 6.5 0 1 0 6.5 6.5H9z']];
let CL=null,PR=null,OTROS=[],YO='';
let selSlice=null,sub='chart',sel={g:0},zoom='fit',ret='chart';
const C=()=>CL,P=()=>PR,cur=()=>PR.charts[sel.g],sty=()=>PR.style;
const pname=p=>p.nombre;
const fname=g=>`${PR.prefijo}_${g.code}`;
const nextCode=(p,k=0)=>'G'+String((d3.max(p.charts,g=>+((String(g.code).match(/\d+/)||[0])[0]))||0)+1+k).padStart(2,'0');
const order=p=>p.charts.map((g,i)=>i).sort((a,b)=>String(p.charts[a].code).localeCompare(String(p.charts[b].code),'es',{numeric:true}));
const show=x=>typeof x==='number'?String(x).replace('.',','):String(x??'');
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const UNITS={mm:[1,'mm',1],cm:[10,'cm',2],pt:[25.4/72,'pt',1],pc:[25.4/6,'pc',2],in:[25.4,'in',3]};
// Unidad: preferencia de cada persona (en su navegador); el proyecto solo define la unidad por defecto
const uPropia=()=>{try{return localStorage.getItem('gen-unidad')}catch(e){return null}};
const U=()=>UNITS[uPropia()||PR.unit||'mm']||UNITS.mm,toU=mm=>+(mm/U()[0]).toFixed(U()[2]),fromU=v=>v*U()[0];
const hasFont=f=>fuenteInstalada(f);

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
// Pulso de actividad del panel (assets/actividad.js): proyecto y gráfico abierto (el que tiene el bloqueo)
window.actividadDetalle=()=>({proyecto:PID,grafico:lockedId||null});
setInterval(async()=>{try{const r=await api('estado',undefined,'&id='+PID);if(!r.ok)return;let ch=false;PR.charts.forEach(g=>{if(g.id===lockedId)return;const b=r.bloqueos[g.id],nb=b?b.por:null;if(nb!==(g.lockedBy||null)){g.lockedBy=nb;g.lockedMin=b?b.min:null;ch=true}});if(ch)nav()}catch(e){}},30000);
const prepChart=g=>{g.opts=normMedidas(Object.assign(defOpts(),g.opts||{}));{const o=g.opts;[['valRot','val'],['catRot','cat']].forEach(([k,r])=>{if(o[k]){o.roles=o.roles&&!Array.isArray(o.roles)?o.roles:{};o.roles[r]=Object.assign({},o.roles[r],{rot:(360+ +o[k])%360})}delete o[k]})}if(Array.isArray(g.opts.pos))g.opts.pos={};if(Array.isArray(g.opts.slices))g.opts.slices={};if(Array.isArray(g.opts.fillMap))g.opts.fillMap={};if(Array.isArray(g.opts.lines))g.opts.lines={};if(Array.isArray(g.opts.ptSer))g.opts.ptSer={};if(g.opts.dec==null)g.opts.dec=maxDec(g);return g};

/* ---------- mesa de trabajo ---------- */
const fitScale=(W,H)=>{const m=$('mesa');return Math.max(.1,Math.min(1.5,(m.clientWidth-100)/W,(m.clientHeight-100)/H))};
function drawChart(){
 const g=cur();if(!g)return;const W=g.opts.w*PX,H=g.opts.h*PX,svg=d3.select('#chart');
 const s=zoom==='fit'?fitScale(W,H):zoom*CSSMM/PX;
 svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W*s).attr('height',H*s);
 normEscala(g);
 const w=render(svg,g,sty(),W,H,true,selSlice,foco);
 // Marca de selección (no se exporta): se dibuja junto al elemento, en su mismo sistema de coordenadas
 if(selTxt){const n=svg.select(`[data-t="${CSS.escape(selTxt)}"]`).node();if(n){const b=n.getBBox(),p=1.2;d3.select(n.parentNode).append('rect').attr('class','ui-only').attr('x',b.x-p).attr('y',b.y-p).attr('width',b.width+2*p).attr('height',b.height+2*p).attr('fill','none').attr('stroke','#2f6fde').attr('stroke-width',.8).attr('stroke-dasharray','2 1.5').attr('pointer-events','none').attr('transform',n.getAttribute('transform'))}}
 if(selLine){const n=svg.select(`[data-l="${CSS.escape(selLine)}"]`).node();if(n){const c=n.cloneNode(false);c.removeAttribute('data-l');c.setAttribute('stroke','#2f6fde');c.setAttribute('stroke-opacity','.35');c.setAttribute('stroke-width',4);c.setAttribute('pointer-events','none');c.style.cursor='';n.before(c)}}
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
$('chart').addEventListener('pointerdown',e=>{const t=e.target.closest('[data-drag]'),tt=e.target.closest('[data-t]'),ll=e.target.closest('[data-l]');
 if(!t){
  if(tt||ll){selTxt=tt?tt.dataset.t:null;selLine=tt?null:ll.dataset.l;selSlice=null;foco=focoDe(tt||ll);local();drawChart();return}
  const sl=e.target.closest('[data-slice]'),nv=sl?sl.getAttribute('data-slice'):null;
  if(nv!==selSlice||selTxt||selLine){selSlice=nv;selTxt=selLine=null;foco=nv;local();drawChart()}return}
 e.preventDefault();snap();const o=cur().opts,k=t.getAttribute('data-drag');o.pos=o.pos||{};const init=k.startsWith('p:')?{x:+t.dataset.ax,y:+t.dataset.ay}:{x:o.pos[k]?.x||0,y:o.pos[k]?.y||0};drag={k,p0:svgPt(e),init,tt:tt?tt.dataset.t:null,foco:k.startsWith('p:')?k.slice(2):foco,moved:false};try{$('chart').setPointerCapture(e.pointerId)}catch(_){}});
$('chart').addEventListener('pointermove',e=>{if(!drag)return;const p=svgPt(e);if(!drag.moved&&Math.hypot(p.x-drag.p0.x,p.y-drag.p0.y)<1.5)return;drag.moved=true;cur().opts.pos[drag.k]={x:drag.init.x+p.x-drag.p0.x,y:drag.init.y+p.y-drag.p0.y};drawChart()});
const endDrag=()=>{if(drag){const d=drag;drag=null;if(!d.moved&&d.tt){selTxt=d.tt;selLine=selSlice=null;foco=d.foco;local();drawChart();return}if(d.moved)touch();local()}};$('chart').addEventListener('pointerup',endDrag);$('chart').addEventListener('pointercancel',endDrag);

/* ---------- barra de herramientas ---------- */
const decOpts=g=>{const m=isPie(g)&&g.opts.pct?2:maxDec(g);return d3.range(0,m+1).map(n=>[n,n===m&&m>0&&!(isPie(g)&&g.opts.pct)?`${n} (como en los datos)`:String(n)])};
const conLeyenda=g=>isPie(g)?g.opts.pieLabels!=='out':g.series.length>1&&g.opts.legend;
const legDef=g=>({legPos:isPie(g)?'r':'tl',legDir:isPie(g)?'col':'row',legSw:'l',legAlign:'start'});
// Inspector (barra derecha): Formato (Tamaño · tipo de gráfico · Valores y rótulos), Rellenos, Tipografía y Líneas.
// Todo lo que se cambia aquí es omisión local de este gráfico sobre el estilo del proyecto.
const FORMATO=[
 ['Tamaño',[['w','Ancho','dim',[10,400,1]],['h','Alto','dim',[10,400,1]],['lock','Bloquear proporción','check'],['margin','Margen interno','dim',[0,30,.5],null,1]]],
 ['@tipo',[['dona','Dona (con anillo)','check',null,isPie],['med','Medidas','med',null,g=>!!MED_TIPO[g.type]&&(!isPie(g)||g.opts.dona)],['track','Pista de fondo','check',null,g=>isBar(g)&&!stk(g)],['ptShape','Forma de los puntos','select',[['circle','Círculo'],['square','Cuadrado'],['triangle','Triángulo'],['mix','Distinta en cada serie'],['none','Sin punto']],g=>g.type==='lineas'],['pieRot','Rotación','range',[0,360,1,'°',0,360],isPie],['pieLabels','Rótulos','select',[['side','Leyenda lateral'],['out','Exteriores con línea guía']],isPie],['pieLayout','Disposición del rótulo','select',[['cv','Categoría arriba, valor abajo'],['vc','Valor arriba, categoría abajo'],['c_v','Categoría y valor en una línea'],['v_c','Valor y categoría en una línea'],['c','Solo categoría'],['v','Solo valor']],g=>isPie(g)&&g.opts.pieLabels==='out'],['pieSep','Separador','text',null,g=>isPie(g)&&g.opts.pieLabels==='out'&&['c_v','v_c'].includes(g.opts.pieLayout),1],['pieGuides','Líneas guía','check',null,g=>isPie(g)&&g.opts.pieLabels==='out'],['axis','Eje de valores','check',null,g=>!isPie(g)],['grid','Líneas de grilla','check',null,g=>!isPie(g)],['round','Redondeo','range',[0,1,.01,'%',0,1],g=>isBar(g)&&!stk(g),1],['roundMode','Esquinas redondeadas','select',[['all','Todas'],['end','Solo el extremo']],g=>isBar(g)&&!stk(g),1],['colorBy','Color por','select',[['series','Serie'],['cat','Categoría']],g=>g.series.length===1&&isBar(g),1],['padAng','Separación entre porciones','range',[0,10,.1,'°',0,45],isPie,1],['ticks','Divisiones del eje','select',[[3,'3'],[4,'4'],[5,'5'],[6,'6'],[8,'8'],[10,'10']],g=>!isPie(g)&&(g.opts.axis||g.opts.grid),1],['gridFront','Grilla','select',[['false','Detrás de las marcas'],['true','Delante de las marcas']],g=>!isPie(g)&&g.opts.grid,1],['gradMode','Degradados','select',[['mark','Ajustados a cada marca'],['chart','Continuos en el gráfico']],null,1]]],
 ['Valores y rótulos',[['values','Mostrar valores','check'],['valSeries','Valor de cada serie','check',null,g=>isBar(g)&&stk(g)&&g.opts.values],['segPos','Ubicación','select',[['auto','Dentro si cabe'],['out','Afuera con guía']],g=>isBar(g)&&stk(g)&&g.opts.values&&g.opts.valSeries],['valTot','Total de la barra','check',null,g=>isBar(g)&&stk(g)&&g.opts.values&&g.opts.valSeries],['valLine','Valores de','select',g=>[['all','Todas las series'],...g.series.map((x,i)=>[i,x])],g=>g.type==='lineas'&&g.series.length>1&&g.opts.values],['dec','Decimales','select',decOpts],['valPos','Posición de valores','select',[['end','Al final de la barra'],['col','En columna alineada']],isH,1],['pct','Valores en porcentaje','check',null,isPie,1],['center','Total al centro','check',null,g=>isPie(g)&&g.opts.dona,1],['prefix','Prefijo','text',null,null,1],['suffix','Sufijo','text',null,null,1]]],
 ['Leyenda',[['legend','Mostrar leyenda','check',null,g=>g.series.length>1&&!isPie(g)],['legPos','Posición','grid9',null,conLeyenda],['legDir','Orden','select',[['col','En columna'],['row','En fila']],conLeyenda],['legSw','Muestra de color','select',[['l','A la izquierda del texto'],['r','A la derecha del texto'],['t','Arriba del texto'],['b','Abajo del texto']],conLeyenda],['legAlign','Alineación','seg',[['start','Izquierda'],['middle','Centro'],['end','Derecha']],conLeyenda]]],
 // Textos del gráfico: se exportan con él y usan los roles Título, Bajada y Nota al pie del estilo del proyecto
 ['Título y notas',[['tit','Mostrar título','check'],['titulo','Título','area',null,g=>g.opts.tit],['bajada','Bajada','area'],['titAlign','Alineación','seg',[['start','Izquierda'],['middle','Centro'],['end','Derecha']],g=>g.opts.tit||!!String(g.opts.bajada||'').trim()],['nota','Nota al pie','area'],['notaAlign','Alineación de la nota','seg',[['start','Izquierda'],['middle','Centro'],['end','Derecha']],g=>!!String(g.opts.nota||'').trim()]]]
];
// Contenido y forma del gráfico (no son ajustes): «Restablecer valores por defecto» no los cambia ni marcan «local».
// «dona» decide si una torta lleva anillo; sus medidas sí son ajustes (o.med).
const TEXTO_KEYS=['titulo','bajada','nota','dona'];
// Formato: solo Tamaño. «Gráfico de …»: ajustes del tipo, Leyenda y Valores y rótulos
const esFmt=b=>b[0]==='Tamaño';
const FMT_KEYS=FORMATO.filter(esFmt).flatMap(([,it])=>it.map(i=>i[0])).filter(k=>!['w','h','lock'].includes(k));
const TIPO_KEYS=FORMATO.filter(b=>!esFmt(b)).flatMap(([,it])=>it.map(i=>i[0])).filter(k=>k!=='dec'&&!TEXTO_KEYS.includes(k)).concat(['ptSer']);
let foco=null; // porción a la que pertenece lo seleccionado (muestra el punto de origen de su guía)
const SECC=['Formato','Tipo','Rellenos','Tipografía','Líneas']; // «Tipo» se titula «Gráfico de …» según el tipo
const openM={},openG={};          // secciones plegadas por defecto
let selTxt=null,selLine=null,rolT='cat',lineT=null;
const TR=[['cat','Categorías'],['val','Valores'],['axis','Ejes'],['leg','Leyenda'],['big','Cifra central'],['tit','Título'],['sub','Bajada'],['nota','Nota al pie']];
const focoDe=el=>{const dk=el.closest('[data-drag]');if(dk&&dk.dataset.drag.startsWith('p:'))return dk.dataset.drag.slice(2);const l=el.dataset.l||'';return l.startsWith('guide:')?l.slice(6):null};
const verSec=t=>requestAnimationFrame(()=>{const d=document.querySelector(`#local details[data-g="${t}"]`);if(d)d.scrollIntoView({block:'start',behavior:'smooth'})});
const nombreTipo=g=>(TYPES.find(t=>t[0]===g.type)||[,'Gráfico'])[1];
const tituloTipo=g=>{const n=nombreTipo(g);return'Gráfico de '+n.charAt(0).toLowerCase()+n.slice(1)};
// Abre o cierra un <details> con una animación breve de altura (secciones del estilo y del inspector)
function plegar(d,onFin){
 if(d.classList.contains('anim'))return;
 const sm=d.querySelector(':scope>summary');
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){d.open=!d.open;onFin&&onFin(d.open);return}
 const h0=d.offsetHeight,hs=sm.getBoundingClientRect().bottom-d.getBoundingClientRect().top;
 d.classList.add('anim');
 if(d.open){const a=d.animate({height:[h0+'px',hs+'px']},{duration:200,easing:'ease-in-out'});a.onfinish=()=>{d.open=false;d.classList.remove('anim');onFin&&onFin(false)}}
 else{d.open=true;const h1=d.offsetHeight;const a=d.animate({height:[hs+'px',h1+'px']},{duration:200,easing:'ease-in-out'});a.onfinish=()=>{d.classList.remove('anim');onFin&&onFin(true)}}
}
// Solo el título y la flecha abren o cierran
function zonasPlegado(d,onFin){d.querySelector(':scope>summary').addEventListener('click',e=>{e.preventDefault();if(e.target.closest('.tit,h3,.flecha'))plegar(d,onFin)})}
const dv=(v,u)=>u==='%'?Math.round(v*1000)/10:Math.round(v*100)/100;
const FT=[['solid','Plano'],['grad','Degradado'],['hatch','Achurado'],['cross','Trama cruzada'],['dots','Puntos']];
const LF=[['w','Grosor','num',[.1,6,.05,'pt']],['color','Color','color',null,null,['guide','grid','base']],['dash','Tipo','sel',[['solid','Continua'],['dash','Discontinua'],['dot','Punteada']]],['dl','Largo del trazo','num',[.5,10,.25,'pt'],l=>l.dash==='dash'],['dg','Espacio','num',[.5,10,.25,'pt'],l=>l.dash!=='solid'],['cap','Extremos','sel',[['butt','Rectos'],['round','Redondeados']],l=>l.dash!=='dot'],['shape','Forma','sel',[['straight','Recta'],['elbow','Con codo'],['curve','Curva']],null,['guide']],['end','Remate inicial','sel',[['dot','Punto'],['arrow','Flecha'],['none','Ninguno']],null,['guide']],['endSize','Tamaño del remate inicial','num',[.5,5,.1,'pt'],l=>l.end!=='none',['guide']],['end2','Remate final','sel',[['none','Ninguno'],['dot','Punto'],['arrow','Flecha']],null,['guide']],['endSize2','Tamaño del remate final','num',[.5,5,.1,'pt'],l=>(l.end2||'none')!=='none',['guide']]];
const LT=[['guide','Líneas guía',g=>(isPie(g)&&g.opts.pieLabels==='out'&&(g.opts.pieGuides!==false||Object.values(g.opts.slices||{}).some(x=>x.guia)))||(isBar(g)&&stk(g)&&g.opts.values&&g.opts.valSeries)],['grid','Grilla',g=>!isPie(g)&&g.opts.grid],['base','Línea base',g=>!isPie(g)]];
function lineEditor(el,base,ov,t,local,onCh,rotRst,desl){
 const l=Object.assign({},base,ov);
 el.innerHTML=LF.filter(f=>(!f[5]||f[5].includes(t))&&(!f[4]||f[4](l))).map(([k,lb,ty,a])=>{const m=local&&ov[k]!=null?'<span class="loc">local</span>':'';
  if(desl&&k==='w')return`<div class="ctl"><label>${lb}${m}</label><span class="nu"><input type="number" data-k="w" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${l.w}">${a[3]}</span><input type="range" data-wr min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${l.w}"></div>`;
  return`<label class="ctl"><span>${lb}${m}</span>${ty==='num'?`<span class="nu"><input type="number" data-k="${k}" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${l[k]}">${a[3]}</span>`:ty==='color'?`<input type="color" data-k="${k}" value="${l[k]}">`:`<select data-k="${k}">${a.map(([v,tx])=>`<option value="${v}"${l[k]===v?' selected':''}>${tx}</option>`).join('')}</select>`}</label>`}).join('')+(local&&Object.keys(ov).length?`<button class="btn-rst" data-rst>${rotRst||'Restablecer'}</button>`:'');
 el.querySelectorAll('[data-k]').forEach(c=>{c.oninput=c.onchange=()=>{const k=c.dataset.k;ov[k]=c.type==='number'?+c.value:c.value;onCh(c.tagName==='SELECT'||(local&&Object.keys(ov).length===1))}});
 const wr=el.querySelector('[data-wr]');if(wr){const wn=el.querySelector('input[data-k=w]');wr.onpointerdown=snap;wr.oninput=()=>{ov.w=+wr.value;wn.value=wr.value;onCh(false)};wr.onchange=()=>onCh(true);wn.oninput=wn.onchange=()=>{if(wn.value===''||isNaN(+wn.value))return;ov.w=+wn.value;wr.value=wn.value;onCh(false)};wn.onblur=()=>onCh(true)}
 const r=el.querySelector('[data-rst]');if(r)r.onclick=()=>{Object.keys(ov).forEach(k=>delete ov[k]);onCh(true)};
}
const lhU=()=>{try{return localStorage.getItem('gen-lhu')||'%'}catch(e){return'%'}};
function ensureDatalist(){if(!$('variantesComunes'))document.body.insertAdjacentHTML('beforeend',`<datalist id="variantesComunes">${['Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'].map(n=>`<option value="${n}">`).join('')}</datalist>`)}
/* Rellenos: Relleno 1, 2, 3… (del estilo; elegir otro no es omisión) o Personalizado (omisión local) */
function rellenosSec(g){
 const st=sty(),o=g.opts,ks=keysOf(g),n=st.fills.length;o.fillMap=o.fillMap||{};
 const loc=Object.values(o.fillMap).some(v=>v.fill);
 return`<p class="note">Por ${byCat(g)?'categoría':'serie'}.</p>`+ks.map((k,i)=>{const v=o.fillMap[k],sel=v?(v.ref!=null?v.ref:'custom'):i%n;
  return`<div class="lf" data-i="${i}"><svg></svg><span>${esc(k)}${v&&v.fill?'<span class="loc">local</span>':''}</span><select data-f="${i}">${st.fills.map((_,j)=>`<option value="${j}"${sel===j?' selected':''}>Relleno ${j+1}</option>`).join('')}<option value="custom"${sel==='custom'?' selected':''}>Personalizado</option></select>
  ${sel==='custom'?`<div class="cx fed-local" data-fl="${i}"></div>`:''}</div>`}).join('')+
 (Object.keys(o.fillMap).length?`<button class="btn-rst" id="rstF">Restablecer valores por defecto</button>`:'');
}
function bindRellenos(g){
 const st=sty(),o=g.opts,ks=keysOf(g),eff=effFills(g,st),n=st.fills.length;
 $('local').querySelectorAll('.lf').forEach(row=>{const i=+row.dataset.i,k=ks[i];swatch(row.querySelector('svg'),eff[i],'lf'+i);
  row.querySelector('[data-f]').onchange=e=>{snap();const v=e.target.value;if(v==='custom')o.fillMap[k]={fill:capasDe(JSON.parse(JSON.stringify(eff[i])))};else if(+v===i%n)delete o.fillMap[k];else o.fillMap[k]={ref:+v};local();drawChart()};
  const fl=row.querySelector('[data-fl]');if(fl){const f=o.fillMap[k].fill;editorRelleno(fl,f,'l'+i,re=>{touch();drawChart();if(re)local();else swatch(row.querySelector('svg'),f,'lf'+i)})}});
 const rf=$('rstF');if(rf)rf.onclick=()=>{snap();o.fillMap={};local();drawChart()};
}
/* Tipografía: por rol en este gráfico (o.roles) y por texto suelto (o.txt[clave], al hacer clic en el texto) */
function tipoEditor(el,base,ov,onCh,conLh,rotRst){
 const st=sty(),r=Object.assign({},base,ov),fam=familiaRol(st,r),L=k=>ov[k]!=null?`<span class="loc">local</span><button class="rf" data-rf="${k}" title="Volver al valor del estilo (${esc(String(k==='pt'?base.pt+' pt':k==='w'?(base.wn||PESOS[base.w]||base.w):base[k]??''))})">↺</button>`:'',v=variantesDe(fam),vs=tieneVersalitas(fam);
 const fams=[[1,'Principal',st.font],[2,'Secundaria',st.font2],[3,'Terciaria',st.font3]].filter(([n,,f])=>n===1||(f||'').trim());
 ensureDatalist();
 el.innerHTML=`<label class="ctl"><span>Familia${L('f')}</span><select data-tk="f">${fams.map(([n,l,f])=>`<option value="${n}"${(+r.f||1)===n?' selected':''}>${l} · ${esc(f)}</option>`).join('')}</select></label>
 <label class="ctl"><span>Tamaño${L('pt')}</span><span class="nu"><input type="number" data-tk="pt" min="3" max="80" step=".5" value="${r.pt}">pt</span></label>
 <label class="ctl"><span>Peso${L('w')}</span>${v?`<select data-tk="w">${v.map(x=>`<option value="${x.peso}"${+r.w===x.peso?' selected':''}>${esc(x.nombre)}</option>`).join('')}</select>`:`<input data-tk="wn" list="variantesComunes" value="${esc(r.wn||PESOS[r.w]||'Regular')}" style="width:96px">`}</label>
 <label class="ctl"><span>Interletraje${L('tr')}</span><span class="nu"><input type="number" data-tk="tr" min="-50" max="400" step="10" value="${r.tr||0}"></span></label>
 <label class="ctl"><span>Caja${L('cs')}</span><select data-tk="cs"><option value="none"${r.cs==='none'?' selected':''}>Normal</option><option value="upper"${r.cs==='upper'?' selected':''}>Mayúsculas</option>${vs===false?'':`<option value="sc"${r.cs==='sc'?' selected':''}>Versalitas</option>`}</select></label>
 <label class="ctl"><span>Color${L('color')}</span><input type="color" data-tk="color" value="${r.color}"></label>
 <div class="ctl"><label>Rotación${L('rot')}</label><span class="nu"><input type="number" data-tk="rot" min="0" max="360" step="1" value="${+r.rot||0}">°</span><input type="range" data-tk="rot" min="0" max="360" step="1" value="${+r.rot||0}"></div>`+
 (conLh?(()=>{const f=r.lh??cur().opts.pieGap??1.2,pt=+r.pt||8,u=lhU();return`<div class="ctl"><label>Interlineado${L('lh')}</label><span class="nu"><input type="number" data-tk="lhn" step="any" value="${u==='pt'?+(f*pt).toFixed(2):Math.round(f*100)}"><select data-tk="lhu" class="usel"><option value="%"${u==='%'?' selected':''}>%</option><option value="pt"${u==='pt'?' selected':''}>pt</option></select></span><input type="range" data-tk="lhr" min="${u==='pt'?(pt*.6).toFixed(1):60}" max="${u==='pt'?(pt*3).toFixed(1):300}" step="${u==='pt'?.1:1}" value="${u==='pt'?+(f*pt).toFixed(2):Math.round(f*100)}"></div>`})():'')+
 (Object.keys(ov).length?`<button class="btn-rst" data-trst>${rotRst||'Restablecer'}</button>`:'');
 el.querySelectorAll('[data-tk]').forEach(c=>{const k=c.dataset.tk;
  if(k==='wn'){c.onfocus=snap;c.oninput=()=>{ov.wn=c.value.trim();ov.w=pesoDeEstilo(ov.wn||'Regular');onCh(false)};c.onchange=()=>onCh(true);return}
  c.onfocus=snap;c.oninput=()=>{if(k==='lhu'){try{localStorage.setItem('gen-lhu',c.value)}catch(_){}onCh(true);return}if(k==='lhn'||k==='lhr'){const pt=+Object.assign({},base,ov).pt||8,v=+c.value;if(!(v>0))return;ov.lh=lhU()==='pt'?v/pt:v/100;const otro=el.querySelector(`[data-tk="${k==='lhn'?'lhr':'lhn'}"]`);if(otro)otro.value=c.value;onCh(false);return}ov[k]=['f','pt','w','tr','rot'].includes(k)?+c.value:c.value;if(k==='rot')el.querySelectorAll('[data-tk=rot]').forEach(x=>{if(x!==c)x.value=c.value});if(k==='w')ov.wn=c.options[c.selectedIndex].text;onCh(false)};c.onchange=()=>onCh(true)});
 const b=el.querySelector('[data-trst]');if(b)b.onclick=()=>{snap();Object.keys(ov).forEach(k=>delete ov[k]);onCh(true)};
 el.querySelectorAll('[data-rf]').forEach(b=>b.onclick=e=>{e.preventDefault();snap();const k=b.dataset.rf;delete ov[k];if(k==='w')delete ov.wn;onCh(true)});
}
const txtNombre=k=>{const t=document.querySelector(`#chart [data-t="${CSS.escape(k)}"]`);return t?t.textContent:k.replace(/^[a-z]+:/,'')};
function tipografiaSec(g){
 const o=g.opts,st=sty(),loc=Object.keys(o.roles||{}).some(k=>Object.keys(o.roles[k]).length)||Object.keys(o.txt||{}).length;
 const ptDe=k=>{const v=Object.assign({},st.roles[k],(o.roles||{})[k]||{}).pt;return String(+(+v).toFixed(2)).replace('.',',')};
 return`<p class="note">Haz clic en un texto del gráfico para ajustarlo solo a él.</p>
 <div class="ctl"><label for="escR">Escala del texto</label><span class="nu"><input type="number" id="escN" step="any" value="${Math.round((o.escala||1)*100)}">%</span><input type="range" id="escR" min=".4" max="2.5" step=".05" value="${o.escala||1}"></div>
 <div class="grupo"><label class="ctl grupo-cab">Rol<select id="rolT">${TR.map(([k,l])=>`<option value="${k}"${k===rolT?' selected':''}>${l} · ${ptDe(k)} pt${Object.keys((o.roles||{})[k]||{}).length?' · local':''}</option>`).join('')}</select></label><div id="rolEd"></div></div>`+
 (loc?`<button class="btn-rst" id="rstT">Restablecer valores por defecto</button>`:'');
}
// La escala cambia los tamaños en puntos de todos los roles (y textos sueltos) del gráfico: lo que se ve es lo que queda
function aplicarEscala(g,nueva){
 const o=g.opts,st=sty(),f=nueva/(o.escala||1),r1=v=>Math.round(v*10)/10;o.roles=o.roles||{};o.txt=o.txt||{};
 TR.forEach(([k])=>{const ov=o.roles[k]=o.roles[k]||{},cur=ov.pt??st.roles[k].pt,np=r1(cur*f);if(Math.abs(np-st.roles[k].pt)<.05)delete ov.pt;else ov.pt=np});
 Object.values(o.txt).forEach(t=>{if(t.pt!=null)t.pt=r1(t.pt*f)});
 o.escala=Math.abs(nueva-1)<.001?1:nueva;
}
// Gráficos antiguos: la escala era un multiplicador oculto (o.ts); se convierte a tamaños en puntos
function normEscala(g){const o=g.opts;if(o.ts&&o.ts!==1){const t=o.ts;o.ts=1;o.escala=1;aplicarEscala(g,t)}}
function bindTipografia(g){
 const o=g.opts,st=sty();o.roles=o.roles||{};o.txt=o.txt||{};
 if(Array.isArray(o.roles))o.roles={};if(Array.isArray(o.txt))o.txt={};
 o.roles[rolT]=o.roles[rolT]||{};
 const re=f=>{touch();drawChart();if(f)local()};
 const dosLineas=isPie(g)&&o.pieLabels==='out'&&['cv','vc'].includes(o.pieLayout||'cv');
 tipoEditor($('rolEd'),st.roles[rolT],o.roles[rolT],re,dosLineas&&['cat','val'].includes(rolT),'Restablecer rol');
 $('rolT').onchange=e=>{rolT=e.target.value;local()};
 const esc2=v=>{aplicarEscala(g,v);touch();drawChart()};
 $('escR').onpointerdown=snap;$('escR').oninput=()=>{esc2(+$('escR').value);$('escN').value=Math.round(+$('escR').value*100)};$('escR').onchange=()=>local();
 $('escN').onfocus=snap;$('escN').onchange=()=>{const v=+$('escN').value/100;if(v>=.2&&v<=5){esc2(v)}local()};
 const r=$('rstT');if(r)r.onclick=()=>{snap();o.roles={};o.txt={};o.escala=1;local();drawChart()};
}
// Lo local de cada sección: el trazo de las líneas de datos es parte del gráfico (Formato); Líneas, solo grilla, base y guías
const trazoLoc=o=>Object.keys((o.lines||{}).data||{}).length||Object.keys(o.lineEl||{}).some(k=>k.startsWith('data:'));
const lineasLoc=o=>Object.keys(o.lines||{}).some(k=>k!=='data'&&Object.keys(o.lines[k]||{}).length)||Object.keys(o.lineEl||{}).some(k=>!k.startsWith('data:'));
/* Líneas: por tipo en este gráfico (o.lines) y por línea suelta (o.lineEl[clave], al hacer clic en ella) */
function lineasSec(g){
 const o=g.opts,lts=LT.filter(x=>x[2](g));if(!lts.find(x=>x[0]===lineT))lineT=lts[0]?.[0]||null;
 const loc=lineasLoc(o);
 if(!lts.length)return'<p class="note">Este gráfico no tiene líneas que ajustar.</p>';
 return(lts.some(x=>x[0]==='guide')?'<p class="note">Haz clic en una línea del gráfico para ajustarla solo a ella.</p>':'')+
 `<div class="grupo"><label class="ctl grupo-cab">Tipo de línea<select id="lineT">${lts.map(([k,l])=>`<option value="${k}"${k===lineT?' selected':''}>${l}${Object.keys((o.lines||{})[k]||{}).length?' · local':''}</option>`).join('')}</select></label><div id="lineEd"></div></div>`+
 (loc?`<button class="btn-rst" id="rstL">Restablecer valores por defecto</button>`:'');
}
function bindLineas(g){
 const o=g.opts,st=sty();o.lines=o.lines||{};o.lineEl=o.lineEl||{};if(Array.isArray(o.lineEl))o.lineEl={};
 const re=f=>{touch();drawChart();if(f)local()};
 if(lineT&&$('lineEd')){$('lineT').onchange=e=>{lineT=e.target.value;local()};o.lines[lineT]=o.lines[lineT]||{};lineEditor($('lineEd'),st.lines[lineT],o.lines[lineT],lineT,true,re,'Restablecer tipo de línea')}
 const r=$('rstL');if(r)r.onclick=()=>{snap();Object.keys(o.lines).forEach(k=>{if(k!=='data')delete o.lines[k]});Object.keys(o.lineEl).forEach(k=>{if(!k.startsWith('data:'))delete o.lineEl[k]});local();drawChart()};
}
function sliceUI(g){
 const o=g.opts,SL=o.slices||{},u=U()[1],hl=Object.keys(SL).filter(k=>SL[k].ex||SL[k].gr);
 if(selSlice==null||!g.rows.some(r=>String(r[0])===selSlice))return`<p class="note">Haz clic en una porción del gráfico para destacarla: separarla del centro o hacer crecer su radio.</p>`+(hl.length?`<p class="note">Destacadas: ${hl.map(esc).join(', ')}. <button class="btn-rst" id="slAll">Restablecer todas las porciones</button></p>`:'');
 const s=SL[selSlice]||{},oth=hl.filter(k=>k!==selSlice);
 return`<p style="margin:0 0 6px;font-weight:600">${esc(selSlice)}${s.ex||s.gr?'<span class="loc">local</span>':''}</p>
 <div class="ctl"><label>Separación del centro</label><span class="nu"><input type="number" data-sn="ex" step="any" min="0" value="${toU(s.ex||0)}">${u}</span><input type="range" data-sr="ex" min="0" max="15" step=".1" value="${s.ex||0}"></div>
 <div class="ctl"><label>Crecimiento del radio</label><span class="nu"><input type="number" data-sn="gr" step="any" min="0" max="100" value="${Math.round((s.gr||0)*100)}">%</span><input type="range" data-sr="gr" min="0" max=".6" step=".01" value="${s.gr||0}"></div>
 <div class="btns" style="margin-top:6px"><button class="btn-rst" id="slRst">Restablecer valores por defecto</button><button class="link" id="slNone" style="font-size:12px">Deseleccionar</button></div>`+(oth.length?`<p class="note">También destacadas: ${oth.map(esc).join(', ')}.</p>`:'');
}
function bindSlices(g,Lc){
 const o=g.opts;o.slices=o.slices||{};const S=()=>o.slices[selSlice]||(o.slices[selSlice]={});
 Lc.querySelectorAll('[data-sr]').forEach(r=>{r.onpointerdown=snap;r.oninput=()=>{const k=r.dataset.sr,v=+r.value;S()[k]=v;Lc.querySelector(`[data-sn="${k}"]`).value=k==='gr'?Math.round(v*100):toU(v);touch();drawChart()};r.onchange=()=>local()});
 Lc.querySelectorAll('[data-sn]').forEach(n=>{n.onfocus=snap;n.oninput=()=>{const k=n.dataset.sn;let v=+n.value;if(n.value===''||isNaN(v))return;v=k==='gr'?Math.min(1,Math.max(0,v/100)):Math.min(50,Math.max(0,fromU(v)));S()[k]=v;Lc.querySelector(`[data-sr="${k}"]`).value=v;touch();drawChart()};n.onchange=()=>local()});
 if($('slRst'))$('slRst').onclick=()=>{snap();delete o.slices[selSlice];local();drawChart()};
 if(Lc.querySelector('[data-sr]'))Lc.querySelectorAll('[data-sr],[data-sn]').forEach(x=>{const f=x.onchange;x.onchange=()=>{f&&f();panel()}});
 if($('slNone'))$('slNone').onclick=()=>deseleccionar();
 if($('slAll'))$('slAll').onclick=()=>{snap();o.slices={};local();drawChart()};
}
/* Panel flotante: ajustes del elemento seleccionado (texto, línea o porción). Se cierra con su botón, Escape o un clic en vacío. */
function deseleccionar(){selTxt=selLine=selSlice=foco=null;local();drawChart()}
function panel(){
 const g=cur(),o=g.opts,st=sty(),P=$('flota');
 if(!g||sub!=='chart'||!(selTxt||selLine||(selSlice!=null&&isPie(g)))){P.hidden=true;return}
 const re=f=>{touch();drawChart();if(f)local()},b=$('flB');
 const ins=$('local').getBoundingClientRect();if(!flPos){P.style.top=(ins.top+56)+'px';P.style.left=Math.max(8,ins.left-292)+'px'}
 let h='',bind=()=>{};
 const posBtn=(k,txt)=>o.pos&&o.pos[k]?`<button class="btn-rst" data-pr="${esc(k)}">${txt}</button>`:'';
 // Forma del punto de una serie (gráfico de líneas) y línea guía de un rótulo de torta
 const ptSel=ser=>g.type==='lineas'?`<label class="ctl">Forma del punto<select data-pt="${esc(ser)}">${[['','Como en el gráfico'],['circle','Círculo'],['square','Cuadrado'],['triangle','Triángulo'],['none','Sin punto']].map(([v,t])=>`<option value="${v}"${((o.ptSer||{})[ser]||'')===v?' selected':''}>${t}</option>`).join('')}</select></label>`:'';
 const guiaChk=cat=>isPie(g)&&o.pieLabels==='out'?`<label class="ctl">Línea guía<input type="checkbox" data-guia="${esc(cat)}"${(((o.slices||{})[cat]||{}).guia??(o.pieGuides!==false))?' checked':''}></label>`:'';
 if(selTxt){
  const t=document.querySelector(`#chart [data-t="${CSS.escape(selTxt)}"]`),rol=t?t.dataset.rol:'cat',dk=t&&t.closest('[data-drag]')?t.closest('[data-drag]').dataset.drag:null;
  $('flT').textContent=`Texto «${t?t.textContent:selTxt.replace(/^[a-z]+:/,'')}»`;
  h=`<p class="note">${esc((TR.find(x=>x[0]===rol)||[,''])[1])}. Los cambios valen solo para este texto.</p><div id="txEd"></div>`+(dk&&dk.startsWith('p:')?guiaChk(dk.slice(2)):'')+(dk?posBtn(dk,'Restablecer posición automática'):'');
  bind=()=>{o.txt=o.txt||{};o.txt[selTxt]=o.txt[selTxt]||{};tipoEditor($('txEd'),Object.assign({},st.roles[rol],(o.roles||{})[rol]||{}),o.txt[selTxt],re,!!(dk&&dk.startsWith('p:'))&&['cv','vc'].includes(o.pieLayout||'cv'),'Restablecer valores por defecto')};
 }else if(selLine){
  const t=selLine.split(':')[0],nom=selLine.replace(/^[a-z]+:/,'');
  $('flT').textContent=t==='data'?`Línea de la serie «${nom}»`:`Guía de «${nom}»`;
  h=`<p class="note">Los cambios valen solo para esta línea.</p><div id="lnEd"></div>`+(t==='data'?ptSel(nom):'')+(t==='guide'?posBtn('o:'+nom,'Restablecer origen de la guía')+posBtn('v:'+nom,'Restablecer vértice de la guía'):'');
  bind=()=>{o.lineEl=o.lineEl||{};o.lineEl[selLine]=o.lineEl[selLine]||{};lineEditor($('lnEd'),Object.assign({},st.lines[t],(o.lines||{})[t]||{}),o.lineEl[selLine],t==='data'?'guide':t,true,re,'Restablecer valores por defecto',t==='data')};
 }else{
  $('flT').textContent=`Porción «${selSlice}»`;
  h=sliceUI(g)+guiaChk(selSlice)+(o.pieLabels==='out'?posBtn('o:'+selSlice,'Restablecer origen de la guía')+posBtn('v:'+selSlice,'Restablecer vértice de la guía')+posBtn('p:'+selSlice,'Restablecer posición del rótulo'):'');
  bind=()=>bindSlices(g,b);
 }
 b.innerHTML=h;P.hidden=false;bind();
 b.querySelectorAll('[data-pr]').forEach(x=>x.onclick=()=>{snap();delete o.pos[x.dataset.pr];touch();drawChart();local()});
 b.querySelectorAll('[data-pt]').forEach(x=>x.onchange=()=>{snap();o.ptSer=o.ptSer||{};if(x.value)o.ptSer[x.dataset.pt]=x.value;else delete o.ptSer[x.dataset.pt];touch();drawChart();local()});
 b.querySelectorAll('[data-guia]').forEach(x=>x.onchange=()=>{snap();o.slices=o.slices||{};const c=x.dataset.guia,sl=o.slices[c]||(o.slices[c]={});if(x.checked===(o.pieGuides!==false))delete sl.guia;else sl.guia=x.checked;if(!Object.keys(sl).length)delete o.slices[c];touch();drawChart();local()});
}
$('flX').onclick=deseleccionar;
$('uSel').onchange=e=>{try{localStorage.setItem('gen-unidad',e.target.value)}catch(_){}if(sub==='page')page();else if(sub==='style')styleView();else{local();drawChart();panel()}};
const uSelSync=()=>{$('uSel').value=uPropia()||PR.unit||'mm'};
// El panel se mueve arrastrando su encabezado; conserva la posición mientras el editor está abierto
let flPos=null;
document.querySelector('#flota .fl-cab').addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;e.preventDefault();const P=$('flota'),r=P.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top,c=e.currentTarget;try{c.setPointerCapture(e.pointerId)}catch(_){}
 c.onpointermove=ev=>{const x=Math.min(innerWidth-60,Math.max(0,ev.clientX-dx)),y=Math.min(innerHeight-40,Math.max(0,ev.clientY-dy));P.style.left=x+'px';P.style.top=y+'px';flPos=true};
 c.onpointerup=()=>{c.onpointermove=c.onpointerup=null}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('flota').hidden&&$('modal').hidden&&!document.querySelector('.csel')){deseleccionar()}});
// Medidas del gráfico: valor del estilo del proyecto (st.medidas, sección «Medidas») con omisión local en o.med.
// Cada medida cambiada localmente lleva ↺ para volver al valor del estilo.
function medHtml(g){const E=medEstilo(g,sty()),L=g.opts.med||{},M=Object.assign({},E,L),u=U()[1],k=MED_TIPO[g.type];
 const rst=x=>x in L?`<button type="button" class="med-rst" data-mr="${x}" title="Volver al valor del estilo del proyecto">↺</button>`:'';
 const num=(x,l,un,lo,hi,stp)=>{const v=M[x];return `<div class="ctl"><label>${l}${rst(x)}</label><span class="nu"><input type="number" data-mk="${x}" data-mu="${un}" step="any" value="${un==='%'?dv(v,'%'):un==='mm'?toU(v):v}">${un==='mm'?u:un}</span><input type="range" data-mk="${x}" data-mu="${un}" data-raw="1" min="${lo}" max="${hi}" step="${stp}" value="${v}"></div>`};
 const modo=(l,ops)=>`<div class="ctl"><span>${l}${rst('modo')}</span><span class="seg seg-txt">${ops.map(([v,t])=>`<button type="button" data-mm="${v}" class="${M.modo===v?'on':''}">${t}</button>`).join('')}</span></div>`;
 if(k==='lineas')return num('dot','Tamaño de punto','pt',0,12,.25);
 if(k==='dona')return modo('Anillo',[['auto','Proporcional'],['fijo','Grosor fijo']])+(M.modo==='fijo'?num('grosor','Grosor del anillo','mm',.5,60,.1):num('inner','Radio interior','%',.05,.95,.01));
 const grp=!stk(g)&&g.series.length>1;
 return modo('Ancho de barra',[['auto','Automático'],['fijo','Fijo']])+(M.modo==='fijo'?num('ancho','Ancho','mm',.5,40,.1)+(grp?num('sep','Separación entre series','mm',0,20,.1):''):num('bw','Ancho','%',.05,1,.01)+(grp?num('sgap','Separación entre series','%',0,.9,.01):''));
}
function local(){
 const g=cur(),o=g.opts,u=U()[1];
 // Limpia omisiones vacías (para que la marca «local» refleje cambios reales)
 ['roles','lines'].forEach(k=>{if(o[k]&&!Array.isArray(o[k]))Object.keys(o[k]).forEach(x=>{if(!Object.keys(o[k][x]||{}).length)delete o[k][x]})});
 ['txt','lineEl'].forEach(k=>{if(o[k]&&!Array.isArray(o[k]))Object.keys(o[k]).forEach(x=>{if(!Object.keys(o[k][x]||{}).length)delete o[k][x]})});
 const ctl=([k,l,type,a])=>type==='dim'?`<div class="ctl"><label for="c_${k}">${l}</label><span class="nu"><input type="number" id="n_${k}" data-n="${k}" step="any" value="${toU(o[k])}">${u}</span><input type="range" id="c_${k}" data-k="${k}" data-u="mm" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${o[k]}"></div>`
  :type==='range'?`<div class="ctl"><label for="c_${k}">${l}</label><span class="nu"><input type="number" id="r_${k}" data-r="${k}" data-u="${a[3]}" data-lo="${a[4]??a[0]}" data-hi="${a[5]??a[1]}" step="any" value="${dv(o[k],a[3])}">${a[3]}</span><input type="range" id="c_${k}" data-k="${k}" data-u="${a[3]}" min="${a[0]}" max="${a[1]}" step="${a[2]}" value="${o[k]}"></div>`
  :type==='check'?`<label class="ctl">${l}<input type="checkbox" data-k="${k}"${o[k]?' checked':''}></label>`
  :type==='select'?`<label class="ctl">${l}<select data-k="${k}">${(typeof a==='function'?a(g):a).map(([v,t])=>`<option value="${v}"${String(o[k]??legDef(g)[k])===String(v)?' selected':''}>${t}</option>`).join('')}</select></label>`
  :type==='grid9'?`<div class="ctl"><span>${l}</span><span class="g9">${['tl','t','tr','l','','r','bl','b','br'].map(p=>p?`<button type="button" data-gk="${k}" data-gv="${p}" class="${(o[k]||legDef(g)[k])===p?'on':''}" title="${{tl:'Arriba a la izquierda',t:'Arriba',tr:'Arriba a la derecha',l:'Izquierda',r:'Derecha',bl:'Abajo a la izquierda',b:'Abajo',br:'Abajo a la derecha'}[p]}"></button>`:'<i></i>').join('')}</span></div>`
  :type==='seg'?`<div class="ctl"><span>${l}</span><span class="seg">${a.map(([v,t])=>`<button type="button" data-gk="${k}" data-gv="${v}" class="${(o[k]||legDef(g)[k])===v?'on':''}" title="${t}">${{start:'<svg viewBox="0 0 14 12" width="14"><path d="M1 2h12M1 6h8M1 10h10" stroke="currentColor" stroke-width="1.4"/></svg>',middle:'<svg viewBox="0 0 14 12" width="14"><path d="M1 2h12M3 6h8M2 10h10" stroke="currentColor" stroke-width="1.4"/></svg>',end:'<svg viewBox="0 0 14 12" width="14"><path d="M1 2h12M5 6h8M3 10h10" stroke="currentColor" stroke-width="1.4"/></svg>'}[v]||t}</button>`).join('')}</span></div>`
  :type==='med'?medHtml(g)
  :type==='area'?`<label class="ctl ctl-area">${l}<textarea data-k="${k}" rows="2"${k==='titulo'?` placeholder="${esc(g.name||'')}"`:''}>${esc(o[k]??'')}</textarea></label>`
  :`<label class="ctl">${l}<input type="text" data-k="${k}" value="${esc(o[k])}" style="width:100px"></label>`;
 const BLOQUES=['leg','tit','nota'],npos=Object.keys(o.pos||{}).filter(k=>!BLOQUES.includes(k)).length,D=defOpts();
 const bloque=(title,items)=>{const t=title==='@tipo'?nombreTipo(g):title,vis=items.filter(i=>!i[4]||i[4](g)),ess=vis.filter(i=>!i[5]),adv=vis.filter(i=>i[5]);if(!vis.length)return'';
  return(title==='@tipo'?'':`<div class="h5 blk">${esc(t)}</div>`)+ess.map(ctl).join('')+(title==='@tipo'&&g.type==='lineas'?`<div class="grupo"><div class="grupo-cab">Trazo de las líneas${Object.keys((o.lines||{}).data||{}).length?'<span class="loc">local</span>':''}</div><div id="trazoEd"></div><p class="note">Haz clic en una línea del gráfico para ajustarla solo a ella. El color de cada línea es el de su serie, en Rellenos.</p></div>`:'')+(adv.length?`<details class="more" data-mo="${title}"${openM[title]?' open':''}><summary>${openM[title]?'Menos':'Más'} opciones</summary>${adv.map(ctl).join('')}</details>`:'')+
   (title==='@tipo'&&isPie(g)?`<div class="h5">Porciones</div>${(()=>{const SL=o.slices||{},hl=Object.keys(SL).filter(k=>SL[k].ex||SL[k].gr);return`<p class="note">Haz clic en una porción del gráfico para destacarla.</p>`+(hl.length?`<p class="note">Destacadas: ${hl.map(esc).join(', ')}. <button class="btn-rst" id="slAll">Restablecer todas las porciones</button></p>`:'')})()}`:'')+
   (title==='Leyenda'&&o.pos&&o.pos.leg?`<button class="btn-rst" id="rstLeg">Restablecer posición de la leyenda</button>`:'')+
   (title==='Título y notas'?`<p class="note">El título y la nota se arrastran directo sobre el gráfico. Su tipografía está en los roles Título, Bajada y Nota al pie.</p>`+(o.pos&&o.pos.tit?`<button class="btn-rst" data-rp="tit">Restablecer posición del título</button>`:'')+(o.pos&&o.pos.nota?`<button class="btn-rst" data-rp="nota">Restablecer posición de la nota</button>`:''):'')+
   (title==='Valores y rótulos'?`<p class="note" style="margin-top:8px">Los rótulos se arrastran directo sobre el gráfico${npos?`; ${npos} con posición manual. <button class="btn-rst" id="rstPos">Restablecer posición de todos los rótulos</button>`:'.'}</p>`:'')};
 const fmtLoc=FMT_KEYS.some(k=>JSON.stringify(o[k])!==JSON.stringify(D[k]));
 const tipoLoc=TIPO_KEYS.some(k=>JSON.stringify(o[k])!==JSON.stringify(D[k]))||(g.type==='lineas'&&trazoLoc(o));
 const cuerpo={
  'Formato':FORMATO.filter(esFmt).map(([t,it])=>bloque(t,it)).join('')+(fmtLoc?`<button class="btn-rst" id="rstFmt">Restablecer valores por defecto</button>`:''),
  'Tipo':FORMATO.filter(b=>!esFmt(b)).map(([t,it])=>bloque(t,it)).join('')+(tipoLoc?`<button class="btn-rst" id="rstTipo">Restablecer valores por defecto</button>`:''),
  'Rellenos':rellenosSec(g),'Tipografía':tipografiaSec(g),'Líneas':lineasSec(g)};
 const marca={'Formato':fmtLoc,'Tipo':tipoLoc,'Rellenos':Object.values(o.fillMap||{}).some(v=>v.fill),'Tipografía':Object.keys(o.roles||{}).length||Object.keys(o.txt||{}).length,'Líneas':lineasLoc(o)};
 $('local').innerHTML=(g.review?`<div class="revbox"><span><b>Por revisar.</b> Importado con tipo por defecto.</span><button class="btn sm" id="okRev">Listo</button></div>`:'')+
  SECC.map(t=>`<details data-g="${t}"${openG[t]?' open':''}><summary><span class="tit">${t==='Tipo'?esc(tituloTipo(g)):t}${marca[t]?'<span class="loc">local</span>':''}</span><span class="flecha" aria-hidden="true"></span></summary><div class="body">${cuerpo[t]}</div></details>`).join('')+
  `<div class="pie-insp"><button class="btn-rst" id="resetL">Restablecer ajustes de este gráfico</button><button class="btn sm" id="goStyle">Editar estilo del proyecto</button><p class="note">Aplica para todos los gráficos del proyecto.</p></div>`;
 // En el inspector se abre y cierra con toda la franja del encabezado
 $('local').querySelectorAll('details[data-g]').forEach(d=>d.querySelector(':scope>summary').addEventListener('click',e=>{e.preventDefault();plegar(d,ab=>openG[d.dataset.g]=ab)}));
 $('local').querySelectorAll('details[data-mo]').forEach(d=>d.ontoggle=()=>{openM[d.dataset.mo]=d.open;d.querySelector(':scope>summary').textContent=(d.open?'Menos':'Más')+' opciones'});
 const lockAdj=(k,v)=>{if(o.lock&&(k==='w'||k==='h')){const r=o.h/o.w;if(k==='w'){o.w=v;o.h=Math.round(Math.min(1000,Math.max(5,v*r))*10)/10}else{o.h=v;o.w=Math.round(Math.min(1000,Math.max(5,v/r))*10)/10}}else o[k]=v;['w','h','margin'].forEach(x=>{if($('n_'+x)&&document.activeElement!==$('n_'+x))$('n_'+x).value=toU(o[x]);if($('c_'+x))$('c_'+x).value=o[x]})};
 $('local').querySelectorAll('details[data-g="Formato"] .body, details[data-g="Tipo"] .body, details[data-g="Tipografía"] .body').forEach(b=>{
  b.querySelectorAll('input[type=range][data-k]').forEach(r=>{r.onpointerdown=snap;r.oninput=()=>{const k=r.dataset.k,v=+r.value;if(r.dataset.u==='mm')lockAdj(k,v);else{o[k]=v;$('r_'+k).value=dv(v,r.dataset.u)}touch();drawChart()};if(r.dataset.k==='inner')r.onchange=()=>local()});
  b.querySelectorAll('input[data-r]').forEach(n=>{n.onfocus=snap;n.oninput=()=>{let v=+n.value;if(n.value===''||isNaN(v))return;if(n.dataset.u==='%')v/=100;v=Math.min(+n.dataset.hi,Math.max(+n.dataset.lo,v));o[n.dataset.r]=v;$('c_'+n.dataset.r).value=v;touch();drawChart()};n.onchange=()=>local()});
  b.querySelectorAll('input[data-n]').forEach(n=>{n.onfocus=snap;n.oninput=()=>{const v=fromU(+n.value);if(!(v>0)&&n.dataset.n!=='margin')return;lockAdj(n.dataset.n,v);touch();drawChart()}});
  b.querySelectorAll('input[type=checkbox][data-k]').forEach(c=>c.onchange=()=>{snap();o[c.dataset.k]=c.checked;if(c.dataset.k==='pct')o.dec=o.pct?Math.min(o.dec,2):Math.min(o.dec,maxDec(g));if(c.dataset.k!=='lock'){local();drawChart()}});
  b.querySelectorAll('select[data-k]').forEach(s=>s.onchange=()=>{snap();const k=s.dataset.k;let v=s.value;if(['dec','ticks'].includes(k))v=+v;if(k==='gridFront')v=v==='true';o[k]=v;local();drawChart()});
  b.querySelectorAll('input[type=text][data-k]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{o[i.dataset.k]=i.value;touch();drawChart()}});
  // Textos del gráfico: al salir del campo se actualiza el inspector (aparece o desaparece la alineación)
  b.querySelectorAll('textarea[data-k]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{o[i.dataset.k]=i.value;touch();drawChart()};i.onchange=()=>local()})});
 bindRellenos(g);bindTipografia(g);bindLineas(g);
 if($('trazoEd')){o.lines=o.lines||{};o.lines.data=o.lines.data||{};lineEditor($('trazoEd'),sty().lines.data,o.lines.data,'data',true,f=>{touch();drawChart();if(f)local()},'Restablecer trazo',true)}
 if($('slAll'))$('slAll').onclick=()=>{snap();o.slices={};local();drawChart()};
 panel();
 if($('rstFmt'))$('rstFmt').onclick=()=>{snap();FMT_KEYS.forEach(k=>o[k]=JSON.parse(JSON.stringify(D[k])));local();drawChart()};
 if($('rstTipo'))$('rstTipo').onclick=()=>{snap();TIPO_KEYS.forEach(k=>o[k]=JSON.parse(JSON.stringify(D[k])));if(o.lines)delete o.lines.data;if(o.lineEl)Object.keys(o.lineEl).forEach(k=>{if(k.startsWith('data:'))delete o.lineEl[k]});local();drawChart()};
 if($('rstPos'))$('rstPos').onclick=()=>{snap();Object.keys(o.pos||{}).forEach(k=>{if(!BLOQUES.includes(k))delete o.pos[k]});touch();local();drawChart()};
 // Medidas: igual al estilo = sin omisión
 const medSet=(x,v)=>{o.med=o.med&&!Array.isArray(o.med)?o.med:{};const E=medEstilo(g,sty());if(typeof v==='number'?Math.abs(v-E[x])<1e-9:v===E[x])delete o.med[x];else o.med[x]=v};
 $('local').querySelectorAll('[data-mk]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{const x=i.dataset.mk,un=i.dataset.mu;let v=+i.value;if(!isFinite(v)||v<0)return;if(!i.dataset.raw)v=un==='%'?v/100:un==='mm'?fromU(v):v;medSet(x,v);
  $('local').querySelectorAll(`[data-mk="${x}"]`).forEach(j=>{if(j!==i)j.value=j.dataset.raw?v:(un==='%'?dv(v,'%'):un==='mm'?toU(v):v)});touch();drawChart()};i.onchange=()=>local()});
 $('local').querySelectorAll('[data-mm]').forEach(b=>b.onclick=()=>{snap();medSet('modo',b.dataset.mm);touch();local();drawChart()});
 $('local').querySelectorAll('[data-mr]').forEach(b=>b.onclick=e=>{e.preventDefault();snap();delete o.med[b.dataset.mr];touch();local();drawChart()});
 $('local').querySelectorAll('[data-gk]').forEach(b=>b.onclick=()=>{snap();o[b.dataset.gk]=b.dataset.gv;if(b.dataset.gk==='legPos'&&o.pos)delete o.pos.leg;local();drawChart()});
 if($('rstLeg'))$('rstLeg').onclick=()=>{snap();delete o.pos.leg;local();drawChart()};
 $('local').querySelectorAll('[data-rp]').forEach(b=>b.onclick=()=>{snap();delete o.pos[b.dataset.rp];touch();local();drawChart()});
 $('goStyle').onclick=()=>go('style');
 $('resetL').onclick=()=>{snap();g.opts=Object.assign(defOpts(),{w:o.w,h:o.h,dec:maxDec(g)});selTxt=selLine=selSlice=foco=null;local();drawChart()};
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
 $('tbl').innerHTML=`<thead><tr><th></th><th><input value="Etiqueta" disabled></th>${g.series.map((s,i)=>`<th data-ci="${i}"><div class="thw"><span class="hd" data-ch="${i}" title="Arrastra para reordenar la serie"><svg viewBox="0 0 14 8" width="14" height="8"><g fill="currentColor"><circle cx="2" cy="2" r="1.2"/><circle cx="7" cy="2" r="1.2"/><circle cx="12" cy="2" r="1.2"/><circle cx="2" cy="6" r="1.2"/><circle cx="7" cy="6" r="1.2"/><circle cx="12" cy="6" r="1.2"/></g></svg></span>${g.series.length>1?`<button class="xs" data-dels="${i}" title="Eliminar serie">×</button>`:''}</div><input data-s="${i}" value="${esc(s)}"></th>`).join('')}<th></th></tr></thead><tbody>${g.rows.map((r,ri)=>`<tr><td class="hd" data-rh="${ri}" title="Arrastra para reordenar">⋮⋮</td><td><input data-r="${ri}" data-c="0" value="${esc(r[0]??'')}"></td>${g.series.map((_,i)=>`<td class="n"><input inputmode="decimal" data-r="${ri}" data-c="${i+1}" value="${esc(show(r[i+1]))}"></td>`).join('')}<td class="act"><button data-del="${ri}" title="Borrar fila">×</button></td></tr>`).join('')}</tbody>`;
 $('tbl').querySelectorAll('input[data-r]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{g.rows[+i.dataset.r][+i.dataset.c]=i.value;touch();drawChart()};i.onchange=()=>{local();table()}});
 $('tbl').querySelectorAll('input[data-s]').forEach(i=>{i.onfocus=snap;i.oninput=()=>{const old=g.series[+i.dataset.s];g.series[+i.dataset.s]=i.value;const fm=g.opts.fillMap;if(fm&&fm[old]){fm[i.value]=fm[old];delete fm[old]}touch();drawChart()}});
 $('tbl').querySelectorAll('[data-dels]').forEach(b=>b.onclick=()=>{const i=+b.dataset.dels,n=g.series[i];if(!confirm(`¿Eliminar la serie «${n}» y todos sus datos? Se puede deshacer.`))return;snap();g.series.splice(i,1);g.rows.forEach(r=>r.splice(i+1,1));if(g.opts.fillMap&&!g.series.includes(n))delete g.opts.fillMap[n];if(g.opts.lineEl)delete g.opts.lineEl['data:'+n];g.opts.dec=Math.min(g.opts.dec,maxDec(g));table();local();drawChart()});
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
function swatch(svgEl,f,uid){const s=d3.select(svgEl).attr('viewBox','0 0 64 26').attr('preserveAspectRatio','none');s.selectAll('*').remove();const p=painter(s.append('defs'),uid,[f]);s.append('rect').attr('width',64).attr('height',26).attr('fill',p(0,'h'));expandirCapas(s)}

/* ---------- editor de rellenos (modo simple + capas en «Más opciones») ---------- */
const TIPO_NOM={solid:'Plano',grad:'Degradado',hatch:'Achurado',cross:'Trama cruzada',dots:'Puntos'};
// Modo simple: un tipo y hasta dos colores. Devuelve null si el relleno tiene capas que no caben en ese modo.
function simple(f){const L=capasDe(f).layers;if(L.some(l=>l.hidden||(l.opacity??1)!==1))return null;
 if(L.length===1){const l=L[0];if(l.type==='solid')return{t:'solid',c1:l.color};if(l.type==='grad'&&l.stops.length===2&&l.kind!=='radial')return{t:'grad',c1:l.stops[0].c,c2:l.stops[1].c,angle:l.angle||0};if(TRAMAS.includes(l.type)&&!l.stops)return{t:l.type,c1:l.color,c2:null,angle:l.angle??45,sp:l.sp??2.5,lw:l.lw??.5}}
 if(L.length===2&&L[0].type==='solid'&&TRAMAS.includes(L[1].type)&&!L[1].stops){const l=L[1];return{t:l.type,c1:l.color,c2:L[0].color,angle:l.angle??45,sp:l.sp??2.5,lw:l.lw??.5}}
 return null}
function desdeSimple(f,x){aCapas(f);
 if(x.t==='solid')f.layers=[{type:'solid',color:x.c1}];
 else if(x.t==='grad')f.layers=[{type:'grad',kind:'linear',angle:x.angle||0,stops:[{o:0,c:x.c1},{o:1,c:x.c2||'#cccccc'}]}];
 else{f.layers=[];if(x.c2)f.layers.push({type:'solid',color:x.c2});f.layers.push({type:x.t,color:x.c1,angle:x.angle??45,sp:x.sp??2.5,lw:x.lw??.5})}}
const abiertoCapas={};
const ICO_AV='<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2 4h10M2 10h10"/><circle cx="5" cy="4" r="1.6" fill="var(--bg,#fff)"/><circle cx="9" cy="10" r="1.6" fill="var(--bg,#fff)"/></svg>';
function editorRelleno(el,f,clave,onCh,boton){
 aCapas(f);
 const x=simple(f),opt=(v,l,on)=>`<option value="${v}"${on?' selected':''}>${l}</option>`;
 const rango=(k,lab,mn,mx,st,v)=>`<label class="mini">${lab} <input type="range" data-${k} min="${mn}" max="${mx}" step="${st}" value="${v}"></label>`;
 let h='';
 if(x){h+=`<div class="rs"><select data-st>${Object.entries(TIPO_NOM).map(([v,l])=>opt(v,l,x.t===v)).join('')}</select>
  <input type="color" data-sc1 value="${x.c1}" title="${x.t==='grad'?'Color inicial':'Color'}">
  ${x.t==='grad'?`<input type="color" data-sc2 value="${x.c2}" title="Color final">`:''}
  ${TRAMAS.includes(x.t)?`<label class="mini"><input type="checkbox" data-sbg${x.c2?' checked':''}>Fondo</label>${x.c2?`<input type="color" data-sc2 value="${x.c2}" title="Fondo">`:''}`:''}
  ${x.t!=='solid'?rango('sang','Ángulo',-180,180,5,x.angle):''}${TRAMAS.includes(x.t)?rango('ssp','Paso',1,8,.1,x.sp)+rango('slw','Grosor',.15,3,.05,x.lw):''}</div>`}
 else h+=`<div class="rs"><span class="note" style="margin:0">Relleno de ${f.layers.length} capa${f.layers.length===1?'':'s'}</span></div>`;
 // Capas, de arriba hacia abajo como en el panel Apariencia
 const capas=f.layers.map((l,i)=>({l,i})).reverse().map(({l,i})=>{
  const grad=l.type==='grad'||(TRAMAS.includes(l.type)&&l.stops);
  const paradas=grad?`<div class="paradas">${(l.stops||[]).map((st,j)=>`<span class="parada"><input type="color" data-pc="${i},${j}" value="${st.c}"><input type="number" data-po="${i},${j}" min="0" max="100" step="1" value="${Math.round(st.o*100)}">%${l.stops.length>2?`<button data-px="${i},${j}" title="Quitar parada">×</button>`:''}</span>`).join('')}<button class="link" data-pa="${i}" style="font-size:12px">+ Parada</button></div>`:'';
  return`<div class="capa${l.hidden?' oculta':''}"><div class="capa-l"><input type="checkbox" data-cv="${i}"${l.hidden?'':' checked'} title="Visible">
   <select data-ct="${i}">${Object.entries(TIPO_NOM).map(([v,lb])=>opt(v,lb,l.type===v)).join('')}</select>
   ${l.type==='solid'?`<input type="color" data-cc="${i}" value="${l.color}">`:''}
   ${TRAMAS.includes(l.type)?`<select data-cm="${i}">${opt('plano','Color plano',!l.stops)}${opt('grad','Color degradado',!!l.stops)}</select>${l.stops?'':`<input type="color" data-cc="${i}" value="${l.color||'#333333'}">`}`:''}
   ${l.type==='grad'?`<select data-ck="${i}">${opt('linear','Lineal',l.kind!=='radial')}${opt('radial','Radial',l.kind==='radial')}</select>`:''}
   <span class="fx"><button data-cu="${i}" title="Subir">↑</button><button data-cd="${i}" title="Bajar">↓</button>${f.layers.length>1?`<button data-cx="${i}" title="Quitar capa">×</button>`:''}</span></div>
   ${paradas}<div class="capa-r">${(l.type==='grad'&&l.kind!=='radial')?`<label class="mini">Ángulo <input type="range" data-ca="${i}" min="-180" max="180" step="5" value="${l.angle||0}"></label>`:''}
   ${TRAMAS.includes(l.type)?`<label class="mini">Ángulo <input type="range" data-ca="${i}" min="-180" max="180" step="5" value="${l.angle??45}"></label><label class="mini">Paso <input type="range" data-cp="${i}" min="1" max="8" step=".1" value="${l.sp??2.5}"></label><label class="mini">Grosor <input type="range" data-cg="${i}" min=".15" max="3" step=".05" value="${l.lw??.5}"></label>`:''}
   <label class="mini">Opacidad <input type="range" data-co="${i}" min="0" max="1" step=".05" value="${l.opacity??1}"></label></div></div>`}).join('');
 const abierto=abiertoCapas[clave]??!x;
 if(boton){h+=`<div class="capas av"${abierto?'':' hidden'}><p class="av-t">Opciones avanzadas · capas de arriba hacia abajo</p>${capas}<button class="btn sm" data-cn>+ Capa</button></div>`;
  boton.innerHTML=ICO_AV;boton.title='Opciones avanzadas: capas y degradados';boton.classList.toggle('on',abierto);
  boton.onclick=()=>{const d=el.querySelector('.capas.av'),n=d.hidden;d.hidden=!n;abiertoCapas[clave]=n;boton.classList.toggle('on',n)}}
 else h+=`<details class="capas"${abierto?' open':''}><summary>Opciones avanzadas: capas y degradados</summary>${capas}<button class="btn sm" data-cn>+ Capa</button></details>`;
 el.innerHTML=h;
 if(!boton)el.querySelector('details.capas').ontoggle=e=>abiertoCapas[clave]=e.target.open;
 const re=()=>onCh(true),vivo=()=>onCh(false),q=(a,fn)=>el.querySelectorAll(`[${a}]`).forEach(fn),ij=v=>v.split(',').map(Number);
 if(x){
  const rd=()=>({t:el.querySelector('[data-st]').value,c1:el.querySelector('[data-sc1]').value,c2:el.querySelector('[data-sc2]')?.value||null,angle:+(el.querySelector('[data-sang]')?.value??x.angle??0),sp:+(el.querySelector('[data-ssp]')?.value??2.5),lw:+(el.querySelector('[data-slw]')?.value??.5)});
  el.querySelector('[data-st]').onchange=e=>{const n=rd();n.t=e.target.value;if(n.t==='grad'&&!n.c2)n.c2='#cccccc';if(TRAMAS.includes(n.t)){n.angle=45;if(x.t==='solid'||x.t==='grad')n.c2='#ffffff'}desdeSimple(f,n);re()};
  ['sc1','sc2','sang','ssp','slw'].forEach(k=>q('data-'+k,i=>{i.oninput=()=>{desdeSimple(f,rd());vivo()};i.onchange=re}));
  q('data-sbg',c=>c.onchange=()=>{const n=rd();n.c2=c.checked?'#ffffff':null;desdeSimple(f,n);re()});
 }
 const L=f.layers;
 q('data-cv',c=>c.onchange=()=>{L[+c.dataset.cv].hidden=!c.checked;re()});
 q('data-ct',c=>c.onchange=()=>{const i=+c.dataset.ct,l=L[i],col=l.color||(l.stops&&l.stops[0].c)||'#333333',t=c.value;
  L[i]=t==='solid'?{type:'solid',color:col,opacity:l.opacity}:t==='grad'?{type:'grad',kind:'linear',angle:0,stops:[{o:0,c:col},{o:1,c:'#ffffff'}],opacity:l.opacity}:{type:t,color:col,angle:45,sp:2.5,lw:.5,opacity:l.opacity};re()});
 q('data-cc',c=>{c.oninput=()=>{L[+c.dataset.cc].color=c.value;vivo()};c.onchange=re});
 q('data-cm',c=>c.onchange=()=>{const l=L[+c.dataset.cm];if(c.value==='grad')l.stops=[{o:0,c:l.color||'#333333'},{o:1,c:'#cccccc'}];else{l.color=l.stops?l.stops[0].c:l.color;delete l.stops}re()});
 q('data-ck',c=>c.onchange=()=>{L[+c.dataset.ck].kind=c.value;re()});
 const num=(a,k)=>q(a,c=>{c.oninput=()=>{L[+c.getAttribute(a)][k]=+c.value;vivo()};c.onchange=re});
 num('data-ca','angle');num('data-cp','sp');num('data-cg','lw');num('data-co','opacity');
 q('data-pc',c=>{c.oninput=()=>{const[i,j]=ij(c.dataset.pc);L[i].stops[j].c=c.value;vivo()};c.onchange=re});
 q('data-po',c=>{c.oninput=()=>{const[i,j]=ij(c.dataset.po);L[i].stops[j].o=Math.max(0,Math.min(100,+c.value))/100;vivo()};c.onchange=re});
 q('data-px',b=>b.onclick=()=>{const[i,j]=ij(b.dataset.px);L[i].stops.splice(j,1);re()});
 q('data-pa',b=>b.onclick=()=>{const l=L[+b.dataset.pa],ss=[...l.stops].sort((a,c)=>a.o-c.o);let k=0,g=0;ss.forEach((st,j)=>{if(j&&st.o-ss[j-1].o>g){g=st.o-ss[j-1].o;k=j}});const o=k?(ss[k].o+ss[k-1].o)/2:.5;l.stops.push({o,c:k?ss[k-1].c:'#888888'});re()});
 const mover=(i,d)=>{const j=i+d;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];re()};
 q('data-cu',b=>b.onclick=()=>mover(+b.dataset.cu,1));q('data-cd',b=>b.onclick=()=>mover(+b.dataset.cd,-1));
 q('data-cx',b=>b.onclick=()=>{L.splice(+b.dataset.cx,1);re()});
 el.querySelector('[data-cn]').onclick=()=>{L.push({type:'dots',color:'#ffffff',angle:45,sp:2,lw:.4,opacity:.6});abiertoCapas[clave]=true;re()};
}
function fillsUI(){
 const s=sty();
 $('fills').innerHTML=s.fills.map((f,i)=>`<div class="fill" data-i="${i}"><span class="n">${i+1}</span><svg class="fsw"></svg><div class="fed"></div>
  <span class="fx"><button data-av></button><button data-u title="Subir">↑</button><button data-d title="Bajar">↓</button>${s.fills.length>1?'<button data-x title="Quitar">×</button>':''}</span></div>`).join('');
 $('fills').querySelectorAll('.fill').forEach(row=>{const i=+row.dataset.i,f=s.fills[i];swatch(row.querySelector('.fsw'),f,'sw'+i);
  editorRelleno(row.querySelector('.fed'),f,'p'+i,re=>{touchP();if(re)fillsUI();else swatch(row.querySelector('.fsw'),f,'sw'+i)},row.querySelector('[data-av]'));
  const mv=b=>{if(b<0||b>=s.fills.length)return;[s.fills[i],s.fills[b]]=[s.fills[b],s.fills[i]];fillsUI();touchP()};
  row.querySelector('[data-u]').onclick=()=>mv(i-1);row.querySelector('[data-d]').onclick=()=>mv(i+1);
  const x=row.querySelector('[data-x]');if(x)x.onclick=()=>{s.fills.splice(i,1);fillsUI();touchP()}});
}
$('addFill').onclick=()=>{sty().fills.push(capasDe(F('solid','#999999')));fillsUI();touchP()};
const PESOS={100:'Thin',200:'ExtraLight',300:'Light',400:'Regular',500:'Medium',600:'SemiBold',700:'Bold',800:'ExtraBold',900:'Black'};
// Familias del estilo: solo las que tienen nombre (la secundaria y la terciaria son opcionales)
const famOpts=(s,r)=>[[1,'Principal',s.font],[2,'Secundaria',s.font2],[3,'Terciaria',s.font3]].filter(([n,,f])=>n===1||(f||'').trim()).map(([n,l,f])=>`<option value="${n}"${(r.f||1)==n?' selected':''}>${l} · ${esc(f||'—')}</option>`).join('');
// Pesos: los que existen en la familia si se conocen (Adobe Fonts, o fuentes del equipo en Chrome/Edge); si no, los nueve
// Peso: si se conocen las variantes de la familia (Adobe Fonts, o fuentes del equipo en Chrome/Edge), lista con sus nombres;
// si no (Firefox, Safari), campo para escribir el nombre de la variante como aparece en InDesign. El número queda por dentro.
const NOMBRES_VAR=['Thin','ExtraLight','Light','Regular','Medium','SemiBold','Bold','ExtraBold','Black'];
const pesoCampo=(fam,r)=>{const v=variantesDe(fam);
 if(v)return`<select data-k="w">${v.map(x=>`<option value="${x.peso}"${+r.w===x.peso?' selected':''}>${esc(x.nombre)}</option>`).join('')}</select>`;
 return`<input data-k="wn" list="variantesComunes" value="${esc(r.wn||PESOS[r.w]||'Regular')}" placeholder="Regular" style="width:96px">`};
const ROLES=[['cat','Categorías'],['val','Valores'],['axis','Ejes'],['leg','Leyenda'],['big','Cifra central'],['tit','Título'],['sub','Bajada'],['nota','Nota al pie']];
function rolesUI(){
 const s=sty();
 // Si el peso guardado no existe en la familia, se ajusta al más cercano que exista
 let aj=false;Object.values(s.roles).forEach(r=>{const fam=familiaRol(s,r),v=variantesDe(fam);if(r.cs==='sc'&&tieneVersalitas(fam)===false){r.cs='none';aj=true}if(v&&!v.some(x=>x.peso===+r.w)){r.w=pesoReal(fam,r.w);aj=true}if(v){const x=v.find(x=>x.peso===+r.w);if(x)r.wn=x.nombre}});if(aj)touchP();
 if(!$('variantesComunes'))document.body.insertAdjacentHTML('beforeend',`<datalist id="variantesComunes">${NOMBRES_VAR.map(n=>`<option value="${n}">`).join('')}</datalist>`);
 $('roles').innerHTML=`<thead><tr><th>Rol</th><th>Familia</th><th>pt</th><th>Peso</th><th>Interletraje</th><th>Caja</th><th>Color</th></tr></thead><tbody>${ROLES.map(([k,l])=>{const r=s.roles[k];return`<tr data-r="${k}"><td>${l}</td><td><select data-k="f">${famOpts(s,r)}</select></td><td><input type="number" data-k="pt" min="4" max="40" step=".5" value="${r.pt}"></td><td>${pesoCampo(familiaRol(s,r),r)}</td><td><input type="number" data-k="tr" min="-50" max="400" step="10" value="${r.tr}"></td><td><select data-k="cs"><option value="none"${r.cs==='none'?' selected':''}>Normal</option><option value="upper"${r.cs==='upper'?' selected':''}>Mayúsculas</option>${tieneVersalitas(familiaRol(s,r))===false?'':`<option value="sc"${r.cs==='sc'?' selected':''}>Versalitas</option>`}</select></td><td><input type="color" data-k="color" value="${r.color}"></td></tr>`}).join('')}</tbody>`;
 $('roles').querySelectorAll('tr[data-r]').forEach(tr=>{const r=s.roles[tr.dataset.r];tr.querySelectorAll('[data-k]').forEach(c=>{const k=c.dataset.k;if(k==='wn'){c.oninput=()=>{r.wn=c.value.trim();r.w=pesoDeEstilo(r.wn||'Regular');touchP()};return}
  c.oninput=c.onchange=()=>{r[k]=['pt','tr','f','w'].includes(k)?+c.value:c.value;if(k==='w')r.wn=c.options[c.selectedIndex].text;touchP();if(k==='f')rolesUI()}})});
}
const fmsg=f=>fuenteAdobe(f)?`<span class="ok">Adobe Fonts (proyecto web)</span>`:hasFont(f)?`<span class="ok">Instalada en este computador</span>`:`<span class="warn">No instalada: se ve con fuente de reemplazo</span>`;
function styleView(){
 const s=sty();$('unit').value=PR.unit||'mm';$('sFont').value=s.font;$('sFont2').value=s.font2;$('fm1').innerHTML=fmsg(s.font);$('fm2').innerHTML=s.font2?fmsg(s.font2):'';$('sFont3').value=s.font3||'';$('fm3').innerHTML=s.font3?fmsg(s.font3):'';$('trackC').value=s.track;
 fillsUI();rolesUI();medidasUI();
 $('lines').innerHTML=LT.map(([k,l])=>`<div><p>${l}</p><div data-le="${k}"></div></div>`).join('');
 const le=k=>lineEditor($('lines').querySelector(`[data-le="${k}"]`),{},s.lines[k],k,false,re=>{touchP();if(re)le(k)});LT.forEach(([k])=>le(k));
 $('sFrom').innerHTML=OTROS.length?OTROS.map(x=>`<option value="${x.id}">Copiar estilo de ${esc(x.nombre.toLowerCase())}</option>`).join(''):'<option value="">Sin otros proyectos</option>';
 $('sCopy').disabled=!OTROS.length;
}
$('unit').onchange=e=>{PR.unit=e.target.value;touchP();uSelSync();medidasUI()};
// Estilo del proyecto › Medidas: por tipo de gráfico, Automático (proporción) o Fijo (medida real, igual en todo el proyecto)
const MED_FILAS=[['col','Columnas',1],['colAp','Columnas apiladas',0],['bar','Barras',1],['barAp','Barras apiladas',0]];
function medidasUI(){const st=sty();if(!st.medidas||Array.isArray(st.medidas))st.medidas={};const u=U()[1],E=k=>Object.assign({},MED_DEF[k],st.medidas[k]||{});
 const inp=(k,x,v,un)=>`<span class="nu"><input type="number" step="any" data-sk="${k}" data-sx="${x}" data-su="${un}" value="${un==='%'?dv(v,'%'):un==='mm'?toU(v):v}">${un==='mm'?u:un}</span>`;
 const modoSel=(k,ops)=>`<select data-sk="${k}" data-sx="modo" aria-label="Modo">${ops.map(([v,t])=>`<option value="${v}"${E(k).modo===v?' selected':''}>${t}</option>`).join('')}</select>`;
 let h=MED_FILAS.map(([k,l,sep])=>{const e=E(k),f=e.modo==='fijo';return `<tr><th>${l}</th><td>${modoSel(k,[['auto','Automático'],['fijo','Fijo']])}</td><td><label>Ancho ${f?inp(k,'ancho',e.ancho,'mm'):inp(k,'bw',e.bw,'%')}</label></td><td>${sep?`<label>Separación entre series ${f?inp(k,'sep',e.sep,'mm'):inp(k,'sgap',e.sgap,'%')}</label>`:''}</td></tr>`}).join('');
 const d=E('dona');h+=`<tr><th>Dona</th><td>${modoSel('dona',[['auto','Proporcional'],['fijo','Grosor fijo']])}</td><td><label>${d.modo==='fijo'?'Grosor del anillo '+inp('dona','grosor',d.grosor,'mm'):'Radio interior '+inp('dona','inner',d.inner,'%')}</label></td><td></td></tr>`;
 h+=`<tr><th>Líneas</th><td></td><td><label>Tamaño de punto ${inp('lineas','dot',E('lineas').dot,'pt')}</label></td><td></td></tr>`;
 $('medidas').innerHTML=`<table class="medidas">${h}</table>`;
 $('medidas').querySelectorAll('[data-sk]').forEach(i=>{const k=i.dataset.sk,x=i.dataset.sx;
  if(i.tagName==='SELECT')i.onchange=()=>{st.medidas[k]=Object.assign({},st.medidas[k],{modo:i.value});touchP();medidasUI()};
  else i.oninput=()=>{let v=+i.value;if(!isFinite(v)||v<0)return;const un=i.dataset.su;v=un==='%'?Math.min(.99,v/100):un==='mm'?fromU(v):v;st.medidas[k]=Object.assign({},st.medidas[k],{[x]:v});touchP()}});
}
$('trackC').oninput=e=>{sty().track=e.target.value;touchP()};
// Familia vacía: los roles que la usaban pasan a la principal
const setFam=(k,n,el,msg)=>{const s=sty(),v=el.value.trim();s[k]=n===1?el.value:v;$(msg).innerHTML=v?fmsg(v):'';if(n>1&&!v)Object.values(s.roles).forEach(r=>{if(r.f==n)r.f=1});rolesUI();touchP()};
$('sFont').oninput=e=>setFam('font',1,e.target,'fm1');
$('sFont2').oninput=e=>setFam('font2',2,e.target,'fm2');
$('sFont3').oninput=e=>setFam('font3',3,e.target,'fm3');
// Chrome/Edge: si ya hay permiso para las fuentes del equipo, se cargan sus variantes
document.addEventListener('fuentes-equipo',()=>{if(PR&&sub==='style'&&!$('roles').contains(document.activeElement))rolesUI()});
// Selector de color propio y paleta del proyecto (color.js)
window.COLOR_PALETA=()=>{const st=sty();if(!Array.isArray(st.paleta))st.paleta=[];return st.paleta};
window.COLOR_CAMBIO=()=>touchP();
// Cambiar una muestra de la paleta cambia ese color en el estilo y en los ajustes locales de todos los gráficos
window.COLOR_REEMPLAZAR=(viejo,nuevo)=>{const re=new RegExp('"'+viejo.replace('#','#?')+'"','gi'),cambia=o=>JSON.parse(JSON.stringify(o).replace(re,'"'+nuevo+'"'));
 const pal=sty().paleta;PR.style=cambia(PR.style);PR.style.paleta=pal;touchP();
 PR.charts.forEach(g=>{const s0=JSON.stringify(g.opts),s1=JSON.stringify(cambia(g.opts));if(s0!==s1){g.opts=JSON.parse(s1);if(g.id)dirty.add(g)}});schedule();
 if(sub==='style')styleView();else if(sub==='page')page();else{local();drawChart()}};
usarSelectorColor($('gen'));
fuentesEquipoSiHayPermiso().then(ok=>{if(ok&&PR){if(sub==='style')rolesUI();else if(sub==='chart'&&PR.charts.length)drawChart()}});
$('sCopy').onclick=async()=>{const id=$('sFrom').value;if(!id)return;const o=OTROS.find(x=>String(x.id)===id);
 modal(`<h3>Copiar estilo</h3><p>El estilo de este proyecto se reemplazará por el de ${esc(o.nombre.toLowerCase())}. Los ajustes locales de cada gráfico se mantienen.</p><div class="dfoot"><button class="btn" data-close>Cancelar</button><button class="btn pri" id="scOk">Copiar</button></div>`);
 $('scOk').onclick=async()=>{const r=await api('otro',undefined,'&id='+id);close();if(!r.ok||!r.style){saveState('err','Ese proyecto tiene el estilo en blanco.');return}PR.style=r.style;styleView();touchP()}};
$('stBack').onclick=()=>go(ret);
// Secciones del estilo: se abren y cierran solo desde el título o la flecha, con una animación breve
document.querySelectorAll('#styleview details.sec').forEach(d=>zonasPlegado(d));
// Nota de tipografías según lo que permite el navegador
function notaFuentes(){const n=$('fontNote');if(!n)return;
 if(window.queryLocalFonts){n.hidden=!!_fuentesEquipo;n.textContent='Haz clic en un campo de familia y permite el acceso a las fuentes para ver todas las de tu equipo y sus variantes.'}
 else{n.hidden=false;n.textContent='Este navegador no muestra todas las fuentes instaladas en tu equipo ni sus variantes. Escribe los nombres tal como aparecen en InDesign.'}}
notaFuentes();document.addEventListener('fuentes-equipo',notaFuentes);
if(window.selectorFuente){selectorFuente($('sFont'));selectorFuente($('sFont2'));selectorFuente($('sFont3'))}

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
 $('nav').innerHTML=`<h3>${esc(CL.nombre)}</h3><div class="pmeta">${esc(pname(p))} · <span class="mono">${esc(p.prefijo)}</span></div>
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
 sel.g=i;selSlice=selTxt=selLine=foco=null;history.replaceState(null,'',`?id=${PID}&g=${g.id}`);go('chart');
 if(window.actividadPulso)window.actividadPulso();
}
$('tChart').onclick=()=>{const g=cur();if(g&&g.id!==lockedId)openChart(sel.g);else go('chart')};$('tPage').onclick=()=>go('page');
function go(v){
 if(v!=='style')ret=v;sub=v;if(v!=='chart')$('flota').hidden=true;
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
// Las fuentes web (Adobe Fonts) llegan después del primer dibujo: se redibuja al terminar de cargar
if(document.fonts)document.fonts.addEventListener('loadingdone',()=>{if(!PR)return;if(sub==='chart'&&PR.charts.length)drawChart();else if(sub==='page')page()});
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
async function pngOf(g,dpi,bg){
 const w=Math.round(g.opts.w/25.4*dpi),h=Math.round(g.opts.h/25.4*dpi),st=sty();
 await Promise.all([st.font,st.font2,st.font3].map(cargarAdobe));
 const svg=await incrustarAdobe(svgOf(g,{bg,px:[w,h]}));
 return new Promise((ok,ko)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(img,0,0,w,h);c.toBlob(b=>b?ok(b):ko(new Error('PNG')),'image/png')};img.onerror=()=>ko(new Error('PNG'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)}
// Devuelve null si salió bien, o el texto del problema
async function exportOne(g,f,dpi,transparent,cont=false){
 const st=sty();await Promise.all([st.font,st.font2,st.font3].map(cargarAdobe));
 if(f==='svg'){let svg=svgOf(g,{bg:!transparent});if(cont){const r=await svgConContornos(svg);if(r.faltan.length)return faltanTxt(r.faltan);svg=r.svg}download(new Blob([svg],{type:'image/svg+xml'}),fname(g)+'.svg')}
 else if(f==='png')download(await pngOf(g,dpi,!transparent),fname(g)+'.png');
 else if(f==='pdf'){const r=await pdfDeSvg(svgOf(g,{bg:!transparent}),g.opts.w,g.opts.h);if(r.faltan)return faltanTxt(r.faltan);download(r.blob,fname(g)+'.pdf')}
 return null;
}
const faltanTxt=l=>`No se pudo leer el archivo de ${l.map(x=>'«'+x+'»').join(', ')}.`;
// Familias que usa el estilo y si se pueden convertir a contornos en este navegador
const famUsadas=()=>{const st=sty();return[...new Set(Object.values(st.roles).map(r=>familiaRol(st,r)))]};
function estadoContornos(){
 const r=famUsadas().map(f=>[f,contornoPosible(f)]),no=r.filter(x=>x[1]!=='si');
 if(!no.length)return{ok:true};
 if(no.some(x=>x[1]==='navegador'))return{ok:false,msg:'Este navegador no permite convertir a contornos las fuentes de tu equipo. Sí funciona con las fuentes de Adobe Fonts, o en Chrome o Edge.'};
 if(no.some(x=>x[1]==='permiso'))return{ok:false,permiso:true,msg:'Para convertir a contornos las fuentes de tu equipo, el navegador necesita acceso a ellas.'};
 return{ok:false,msg:`${no.map(x=>'«'+x[0]+'»').join(', ')} no está en este equipo.`};
}
$('expOne').onclick=()=>{
 const g=cur(),u=U()[1];
 const body=()=>{const f=$('xF').value,dpi=+$('xD').value;return`<div class="kv"><span>Archivo</span><span class="mono">${esc(fname(g))}.${f}</span><span>Tamaño</span><span>${toU(g.opts.w)} × ${toU(g.opts.h)} ${u}${f==='png'?` · ${Math.round(g.opts.w/25.4*dpi)} × ${Math.round(g.opts.h/25.4*dpi)} px`:''}</span>${g.review?'<span>Atención</span><span style="color:var(--warn)">Este gráfico sigue por revisar</span>':''}</div>`};
 modal(`<h3>Exportar ${esc(g.code)}</h3>
 <div class="fonts"><label class="field">Formato <select id="xF"><option value="svg">SVG</option><option value="png">PNG</option><option value="pdf">PDF (tintas planas)</option></select></label><label class="field">Resolución (solo PNG) <select id="xD"><option>150</option><option selected>300</option><option>600</option></select></label></div>
 <label class="ctl" style="font-size:13px">Fondo transparente <input type="checkbox" id="xT" checked></label>
 <label class="ctl" style="font-size:13px" id="xOl">Convertir textos a contornos <input type="checkbox" id="xO"></label>
 <p class="note" id="xONote"></p>
 <p class="note" id="xFNote"></p>
 <div id="xInfo"></div><p class="note" id="xMsg"></p>
 <div class="dfoot"><button class="btn" data-close>Cerrar</button><button class="btn" id="xCopy">Copiar SVG</button><button class="btn pri" id="xGo">Exportar</button></div>`);
 const upd=()=>{$('xInfo').innerHTML=body();const f=$('xF').value,ec=estadoContornos(),pdf=f==='pdf',png=f==='png';
  $('xOl').hidden=png;$('xO').disabled=!ec.ok||pdf;if(pdf)$('xO').checked=true;if(!ec.ok)$('xO').checked=false;
  $('xONote').innerHTML=png?'':!ec.ok?esc(ec.msg)+(ec.permiso?' <button class="link" id="xPerm">Permitir acceso a las fuentes</button>':''):pdf?'El PDF lleva siempre los textos en contornos.':'';
  $('xFNote').textContent=pdf?'Los colores marcados como tinta plana en la paleta del proyecto salen con su nombre: InDesign los asocia a la muestra del mismo nombre. El resto sale en CMYK.':f==='svg'?'El SVG se exporta en milímetros, a la misma escala que el resto del proyecto, con colores RGB.':'';
  $('xGo').disabled=pdf&&!ec.ok;
  const pb=$('xPerm');if(pb)pb.onclick=async()=>{try{await fuentesDelSistema();document.dispatchEvent(new Event('fuentes-equipo'))}catch(e){_permisoNegado=true}upd()}};
 upd();$('xF').onchange=upd;$('xD').onchange=upd;
 $('xGo').onclick=async()=>{$('xMsg').textContent='Generando…';$('xGo').disabled=true;try{const e=await exportOne(g,$('xF').value,+$('xD').value,$('xT').checked,$('xO').checked);$('xMsg').textContent=e||'Descargado.'}catch(e){console.error(e);$('xMsg').textContent='No se pudo generar el archivo.'}$('xGo').disabled=false};
 $('xCopy').onclick=async()=>{try{await navigator.clipboard.writeText(svgOf(g,{bg:!$('xT').checked}));$('xMsg').textContent='SVG copiado. Se pega directo en Illustrator o InDesign.'}catch(e){$('xMsg').textContent='El navegador no permitió copiar desde aquí.'}};
};
function batch(){
 const p=PR,s=new Set(p.charts.filter(g=>!g.review));
 const cnt=()=>{$('bGo').textContent=`Exportar ${s.size} archivo${s.size===1?'':'s'}`;$('bGo').disabled=!s.size};
 const list=()=>{const f=$('bF').value.replace('svgc','svg');$('bl').innerHTML=order(p).map(i=>{const g=p.charts[i];return`<label><input type="checkbox" data-i="${i}"${s.has(g)?' checked':''}><span class="mono" style="color:var(--ink);grid-column:auto">${esc(g.code)}</span><span>${esc(g.name)}${g.review?' <small style="color:var(--warn)">por revisar</small>':''}</span><span class="mono">${esc(fname(g))}.${f}</span></label>`}).join('');
  $('bl').querySelectorAll('input').forEach(c=>c.onchange=()=>{const g=p.charts[+c.dataset.i];c.checked?s.add(g):s.delete(g);cnt()});cnt()};
 modal(`<h3>Exportar en lote</h3><div class="btns"><label class="field" style="grid-auto-flow:column;align-items:center;gap:8px">Formato <select id="bF"><option value="svg">SVG</option><option value="svgc">SVG con textos en contornos</option><option value="png">PNG 300 ppp</option><option value="pdf">PDF (tintas planas)</option></select></label><button class="btn sm" id="bAll">Todos</button><button class="btn sm" id="bNone">Ninguno</button></div>
 <div class="xl" id="bl" style="margin-top:10px"></div><p class="note" id="bMsg">Los gráficos por revisar quedan sin marcar. Cada gráfico se descarga como un archivo; el navegador puede pedir permiso para descargar varios.</p>
 <div class="dfoot"><button class="btn" data-close>Cerrar</button><button class="btn pri" id="bGo"></button></div>`);
 list();$('bF').onchange=list;$('bAll').onclick=()=>{p.charts.forEach(g=>s.add(g));list()};$('bNone').onclick=()=>{s.clear();list()};
 $('bGo').onclick=async()=>{const v=$('bF').value,f=v.replace('svgc','svg'),cont=v==='svgc'||v==='pdf',arr=order(p).map(i=>p.charts[i]).filter(g=>s.has(g));
  if(cont){const ec=estadoContornos();if(!ec.ok){$('bMsg').textContent=ec.msg;return}}
  $('bGo').disabled=true;let ok=0,err='';for(const g of arr){try{const e=await exportOne(g,f,300,true,cont);if(e)err=e;else ok++}catch(e){err='No se pudo generar algún archivo.'}await new Promise(r=>setTimeout(r,350))}
  $('bMsg').textContent=`${ok} archivo${ok===1?'':'s'} descargado${ok===1?'':'s'}.`+(err?' '+err:'');$('bGo').disabled=false};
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
 completarRoles(PR.style); // proyectos anteriores a título, bajada y nota al pie
 uSelSync();
 PR.style.fills=(PR.style.fills||[]).map(capasDe);
 saveState('ok','Guardado');
 if(ROOT.dataset.nuevo==='1'){history.replaceState(null,'',`?id=${PID}`);setTimeout(newChart,0)}
 if(!PR.charts.length){go('chart');return}
 let i=PR.charts.findIndex(g=>g.id===GID0);
 if(i<0||PR.charts[i].lockedBy)i=order(PR).find(k=>!PR.charts[k].lockedBy)??-1;
 if(i<0){sel.g=order(PR)[0];go('page');return}
 await openChart(i);
})();
}
