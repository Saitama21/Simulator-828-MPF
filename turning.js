'use strict';
function parseTurning(src){
  if(typeof src!=="string"||src.length>8000000)throw Error("Файл слишком большой.");
  const points=[],tools=new Set(),notes=new Set(["X в диаметрах","G54 и коррекции инструмента не моделируются"]);
  let x=null,z=null,motion=null,feed=null,feedMode=94,rpm=null,spindle=0,tool="Без T",ended=false,skipped=0;
  const number="[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)";
  const token=new RegExp('T\\s*=\\s*"([^"]+)"|([XZFS])\\s*('+number+')|([GMDT])\\s*(\\d+)|DIAMON\\b','iy');
  const lines=src.replace(/^\uFEFF/,"").split(/\r\n|\n|\r/);
  function fail(i,msg){throw Error("Строка "+(i+1)+": "+msg)}
  for(let i=0;i<lines.length;i++){
    let s=lines[i].split(";")[0].trim().replace(/^N\d+\s*/i,"");
    if(!s||/^\([^()]*\)$/.test(s)||/^%_N_[A-Z0-9_]+_MPF$/i.test(s))continue;
    if(ended)fail(i,"команды после завершения программы");
    if(/^(M30|M02|M2)$/i.test(s)){ended=true;continue}
    let k=0,changed=false,seen=new Set(),gMotion=null,oldFeedMode=feedMode,hasF=false;
    while(k<s.length){
      if(/\s/.test(s[k])){k++;continue}
      token.lastIndex=k;const t=token.exec(s);if(!t)fail(i,"неподдерживаемая команда: "+s.slice(k,k+60));
      k=token.lastIndex;
      if(t[1]!==undefined){tool=t[1];continue}
      if(t[2]){const a=t[2].toUpperCase(),b=Number(t[3]);if(!Number.isFinite(b)||Math.abs(b)>1e6||seen.has(a))fail(i,"неверный адрес "+a);seen.add(a);
        if(a==="X"){if(b<0)fail(i,"отрицательный X пока не поддерживается");x=b;changed=true}
        else if(a==="Z"){z=b;changed=true}
        else if(a==="F"){if(b<=0)fail(i,"F должен быть положительным");feed=b;hasF=true}
        else {if(b<=0)fail(i,"S должен быть положительным");rpm=b}continue}
      if(t[4]){const a=t[4].toUpperCase(),n=Number(t[5]);
        if(a==="T"){tool="T"+n;continue}
        if(a==="D"){notes.add("D: коррекция не моделируется");continue}
        if(a==="M"){if(n===3||n===4)spindle=n===3?1:-1;else if(n===5)spindle=0;else if(![6,8,9].includes(n))fail(i,"M"+n+" не поддерживается");continue}
        if(n===0||n===1){if(gMotion!==null)fail(i,"два режима движения");gMotion=n;motion=n}
        else if(n===94||n===95)feedMode=n;
        else if(![18,40,54,90,97,71].includes(n))fail(i,"G"+n+" не поддерживается в токарном просмотре");
      }
    }
    if(oldFeedMode!==feedMode&&!hasF)feed=null;
    if(changed){if(motion===null)fail(i,"не задан G0/G1");if(motion===1&&(!feed||(feedMode===95&&!rpm)))fail(i,"для G1 нужен F, для G95 также S (G97)");if(x===null||z===null){skipped++;continue}if(points.length>=150000)fail(i,"лимит 150 000 кадров");
      points.push({x,z,motion,feed:feed||0,feedMode,rpm:rpm||0,spindle,tool,line:i+1});if(motion===1)tools.add(tool);}
  }
  if(points.length<2||!tools.size)throw Error("Нужны минимум два полных кадра и G1.");
  if(skipped)notes.add("Неполных начальных кадров пропущено: "+skipped);
  return {points,tools:[...tools],notes:[...notes]};
}
function createStock(diameter,bore,z0,z1){
  if(![diameter,bore,z0,z1].every(Number.isFinite)||diameter<=0||diameter>5000||bore<0||bore>=diameter||z1<=z0||z1-z0>10000)throw Error("Проверь Ø, отверстие и границы Z.");
  const n=Math.min(2400,Math.max(100,Math.ceil((z1-z0)/.15)));
  return {z0,z1,n,outer:new Float64Array(n+1).fill(diameter/2),inner:new Float64Array(n+1).fill(bore/2),initial:diameter/2,initialBore:bore/2};
}
function cutSegment(s,a,b,kind,fraction=1,width=0){
  if(b.motion!==1||!["od","id"].includes(kind)||fraction<=0)return;
  const z=a.z+(b.z-a.z)*fraction,x=a.x+(b.x-a.x)*fraction,dz=z-a.z,cell=(s.z1-s.z0)/s.n,half=Math.max(0,width)/2+cell/2;
  if(Math.max(a.z,z)+half<s.z0||Math.min(a.z,z)-half>s.z1)return;
  const lo=Math.max(0,Math.ceil((Math.min(a.z,z)-half-s.z0)/cell)),hi=Math.min(s.n,Math.floor((Math.max(a.z,z)+half-s.z0)/cell));
  for(let i=lo;i<=hi;i++){const zz=s.z0+i*cell;let t0=0,t1=1;
    if(Math.abs(dz)<1e-10){if(Math.abs(zz-a.z)>half+1e-9)continue}
    else {const p=(zz-half-a.z)/dz,q=(zz+half-a.z)/dz;t0=Math.max(0,Math.min(p,q));t1=Math.min(1,Math.max(p,q));if(t0>t1)continue}
    const r0=(a.x+(x-a.x)*t0)/2,r1=(a.x+(x-a.x)*t1)/2;
    if(kind==="od")s.outer[i]=Math.max(s.inner[i],Math.min(s.outer[i],r0,r1));
    else s.inner[i]=Math.min(s.outer[i],Math.max(s.inner[i],r0,r1));
  }
}
function makeTimeline(points){
  const t=new Float64Array(points.length);for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],length=Math.hypot((b.x-a.x)/2,b.z-a.z),f=b.motion===0?6000:b.feedMode===95?b.feed*b.rpm:b.feed;t[i]=t[i-1]+Math.max(.001,length/Math.max(f,.0001)*60)}return t;
}
const DEMO="; Учебная визуализация, не для станка\nG90 G18 G54 G97 G95\nT1\nS800 M3\nG0 X42 Z0\nG1 X0 F0.2\nG0 X42 Z2\nG0 X36\nG1 Z-30 F0.2\nG0 X42\nG0 Z2\nG0 X32\nG1 Z-20 F0.15\nG0 X42\nG0 Z5\nT2\nS600 M3\nG0 X14 Z2\nG0 X14 Z0\nG1 X18 F0.08\nG1 Z-22\nG0 X14\nG0 Z5\nT3\nS500 M3\nG0 X42 Z-34\nG1 X30 F0.08\nG0 X42\nG0 Z-38\nG1 X0 F0.06\nG0 X42\nM5\nM30";

const $=id=>document.getElementById(id), canvas=$('view'),ctx=canvas.getContext('2d');
let model=null,stock=null,assignment=new Map(),widths=new Map(),timeline=null,pos=0,elapsed=0,running=false,previous=0,completed=0,source='',spinAngle=0,viewMode='section',lastRender=0;
function stop(){running=false;$('play').textContent='▶ Продолжить'}
function error(e){$('message').textContent=e.message||String(e);$('message').classList.add('warn')}
function message(s){$('message').textContent=s;$('message').classList.remove('warn')}
function stockParams(){return [Number($('od').value),Number($('id').value),Number($('z0').value),Number($('z1').value)]}
function reset(){stop();stock=createStock(...stockParams());pos=0;elapsed=0;completed=0;spinAngle=0;$('play').textContent='▶ Старт';draw()}
function rebuild(){try{reset()}catch(e){stock=null;error(e);draw()}}
function load(m,name,demo=false){
  stop();model=m;source=name;timeline=makeTimeline(m.points);assignment=new Map(m.tools.map(t=>[t,demo?(t==='T2'?'id':'od'):'none']));widths=new Map(m.tools.map(t=>[t,demo&&t==='T3'?3:0]));
  $('filename').textContent=name;$('tools').replaceChildren();
  for(const t of m.tools){const label=document.createElement('label');const caption=document.createElement('span');caption.textContent=t;const select=document.createElement('select');
    for(const [value,title] of [['none','Только траектория'],['od','Наружное точение'],['id','Расточка']]){const o=document.createElement('option');o.value=value;o.textContent=title;select.append(o)}
    select.value=assignment.get(t);select.onchange=()=>{assignment.set(t,select.value);rebuild()};const width=document.createElement('input');width.type='number';width.min='0';width.max='100';width.step='.1';width.value=widths.get(t);width.setAttribute('aria-label','Ширина режущей зоны '+t+', мм');width.onchange=()=>{const n=Number(width.value);if(!Number.isFinite(n)||n<0||n>100){width.value=widths.get(t);error(Error('Ширина от 0 до 100 мм'));return}widths.set(t,n);rebuild()};label.append(caption,select,width);$('tools').append(label)}
  if(demo){$('od').value=40;$('id').value=14;$('z0').value=-40;$('z1').value=0}
  else{let maxX=0,minZ=Infinity,maxZ=-Infinity;for(const p of m.points){if(p.motion!==1)continue;maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z)}
    $('od').value=Math.max(1,Math.ceil(maxX+2));$('id').value=0;$('z0').value=Math.floor(minZ);$('z1').value=Math.max(Math.ceil(maxZ),Math.floor(minZ)+1)}
  $('seek').max=m.points.length-1;message(m.points.length+' кадров · '+m.notes.join(' · ')+(demo?' · Учебный пример':' · Укажи фактическую заготовку и тип каждого инструмента. До назначения съём отключён.'));reset();
}
function locate(t){let l=0,h=timeline.length-1;if(t>=timeline[h])return h;while(h-l>1){let m=(l+h)>>1;if(timeline[m]<=t)l=m;else h=m}return l+(t-timeline[l])/(timeline[h]-timeline[l])}
function timeAt(p){let i=Math.floor(p),j=Math.min(i+1,timeline.length-1);return timeline[i]+(timeline[j]-timeline[i])*(p-i)}
function current(){let i=Math.floor(pos),j=Math.min(i+1,model.points.length-1),a=model.points[i],b=model.points[j],f=pos-i;return {...(f>0?b:a),x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f}}
function move(p){if(!stock||!model)return;let target=Math.max(0,Math.min(model.points.length-1,p)),end=Math.floor(target);if(end<completed){stock=createStock(...stockParams());completed=0}for(let i=completed+1;i<=end;i++){let b=model.points[i];cutSegment(stock,model.points[i-1],b,assignment.get(b.tool),1,widths.get(b.tool)||0)}completed=end;pos=target;draw()}
function snapshot(){const s={...stock,outer:stock.outer.slice(),inner:stock.inner.slice()},i=Math.floor(pos);if(i+1<model.points.length&&pos>i){let b=model.points[i+1];cutSegment(s,model.points[i],b,assignment.get(b.tool),pos-i,widths.get(b.tool)||0)}return s}
function poly(points,color,stroke){if(!points.length)return;ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function line(a,b,c,width=1){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()}
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);if(!stock||!model)return;
  const s=snapshot(),p=current(),margin=26,scale=Math.min((w-2*margin)/(s.z1-s.z0+Math.max(8,s.initial*.85)),(h-64)/Math.max(8,s.initial*2.65)),cx=w/2,cy=h*.55,zc=(s.z0+s.z1)/2;
  const pr=(z,r)=>[cx+(z-zc)*scale,cy-r*scale],zAt=i=>s.z0+i*(s.z1-s.z0)/s.n;
  ctx.setLineDash([5,5]);line([margin,cy],[w-margin,cy],'#597483');ctx.setLineDash([]);
  if(viewMode==='section'){
    for(const sign of [1,-1]){
      const outline=[];for(let i=0;i<=s.n;i++)outline.push(pr(zAt(i),sign*s.outer[i]));for(let i=s.n;i>=0;i--)outline.push(pr(zAt(i),sign*s.inner[i]));poly(outline,'#8499a7','#b3c7d0');
      for(let i=1;i<=s.n;i++){if(s.outer[i]<s.initial-1e-7||s.outer[i-1]<s.initial-1e-7)line(pr(zAt(i-1),sign*s.outer[i-1]),pr(zAt(i),sign*s.outer[i]),'#67e2d4',2);if(s.inner[i]>s.initialBore+1e-7||s.inner[i-1]>s.initialBore+1e-7)line(pr(zAt(i-1),sign*s.inner[i-1]),pr(zAt(i),sign*s.inner[i]),'#f0bb72',2)}
    }
  }else{
    const project=(z,r,a)=>[cx+(z-zc)*scale+r*Math.cos(a)*scale*.30,cy-r*Math.sin(a)*scale];
    const slices=Math.min(s.n,320),index=j=>Math.round(j*s.n/slices),bands=24;
    for(let k=0;k<bands;k++){const a=-Math.PI/2+k*Math.PI/bands,b=-Math.PI/2+(k+1)*Math.PI/bands,shade=Math.round(65+90*Math.max(0,Math.cos((a+b)/2)) +12*Math.sin((a+b)*3+spinAngle));for(let j=0;j<slices;j++){const i=index(j),n=index(j+1);if(s.outer[i]<=s.inner[i]+1e-8&&s.outer[n]<=s.inner[n]+1e-8)continue;const hit=s.outer[i]<s.initial-1e-7||s.outer[n]<s.initial-1e-7;poly([project(zAt(i),s.outer[i],a),project(zAt(n),s.outer[n],a),project(zAt(n),s.outer[n],b),project(zAt(i),s.outer[i],b)],hit?'rgb('+Math.round(shade*.65)+','+Math.min(255,shade+45)+','+Math.min(255,shade+40)+')':'rgb('+shade+','+(shade+12)+','+(shade+22)+')')}}
    for(let k=0;k<64;k++){const a=k*Math.PI/32,b=(k+1)*Math.PI/32,i=s.n;poly([project(s.z1,s.outer[i],a),project(s.z1,s.outer[i],b),project(s.z1,s.inner[i],b),project(s.z1,s.inner[i],a)],'#acbdc5','#91a4af')}
    const a=spinAngle;line(project(s.z1,s.inner[s.n],a),project(s.z1,s.outer[s.n],a),'#526674',2);
  }
  const tip=pr(p.z,p.x/2),kind=assignment.get(p.tool),shoulder=kind==='id'?[tip[0]+28,tip[1]]:[tip[0]+12,tip[1]-22];line(shoulder,tip,'#eec27a',6);poly([[tip[0],tip[1]],[tip[0]+8,tip[1]-6],[tip[0]+8,tip[1]+5]],'#f5c879');ctx.fillStyle='#eec27a';ctx.font='11px system-ui';ctx.fillText(p.tool,Math.min(w-65,Math.max(6,shoulder[0])),Math.max(16,shoulder[1]-8));
  $('x').textContent=p.x.toFixed(3);$('z').textContent=p.z.toFixed(3);$('tool').textContent=p.tool;$('frame').textContent=(Math.floor(pos)+1)+' / '+model.points.length;$('seek').value=Math.floor(pos);$('state').textContent=pos>=model.points.length-1?'Готово':(p.motion===0?'G0 · холостой ход':'G1 · '+(kind==='od'?'наружное точение':kind==='id'?'расточка':'траектория без съёма'));$('time').textContent=Math.floor(elapsed/60)+':'+String(Math.floor(elapsed%60)).padStart(2,'0')+' · расчётное';
}
function tick(t){if(running&&stock){const dt=Math.min(.12,Math.max(0,(t-previous)/1000)),end=timeline[timeline.length-1];elapsed=Math.min(end,elapsed+dt*Number($('speed').value));const p=current();if(p.spindle)spinAngle+=dt*p.spindle*Math.min(12,p.rpm*.015);if(t-lastRender>=45||elapsed>=end){move(locate(elapsed));lastRender=t}if(elapsed>=end){stop();$('play').textContent='▶ Повторить'}}previous=t;requestAnimationFrame(tick)}
$('open').onclick=()=>$('file').click();$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;try{if(!/\.(mpf|spf|nc|txt)$/i.test(f.name)||f.size>8000000)throw Error('Нужен MPF/SPF/NC/TXT до 8 МБ');load(parseTurning(await f.text()),f.name)}catch(e){error(e)}finally{$('file').value=''}};
$('demo').onclick=()=>load(parseTurning(DEMO),'Демо · Ø40 / Ø14',true);
$('play').onclick=()=>{if(!stock||!model)return;if(running){stop();return}if(pos>=model.points.length-1)reset();running=true;previous=performance.now();$('play').textContent='Ⅱ Пауза'};
$('reset').onclick=rebuild;$('finish').onclick=()=>{if(!stock)return;stop();elapsed=timeline[timeline.length-1];move(model.points.length-1);$('play').textContent='▶ Повторить'};
$('seek').oninput=()=>{if(!stock)return;stop();elapsed=timeAt(+$('seek').value);move(+$('seek').value)};
for(const id of ['od','id','z0','z1'])$(id).onchange=rebuild;
$('section').onclick=()=>{viewMode='section';$('section').classList.add('active');$('volume').classList.remove('active');draw()};$('volume').onclick=()=>{viewMode='volume';$('volume').classList.add('active');$('section').classList.remove('active');draw()};
window.addEventListener('resize',draw);load(parseTurning(DEMO),'Демо · Ø40 / Ø14',true);requestAnimationFrame(tick);
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(console.warn);
