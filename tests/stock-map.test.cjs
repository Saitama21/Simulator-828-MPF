const assert=require('node:assert/strict'),B=require('../ballmill.js'),M=require('../stock-map.js'),I=require('../indexed-preview.js');
const p=(x,z,c)=>({x,y:0,z,c,tool:'T5',mode:'mill'}),event=(a,b,kind='cut')=>({a,b,path:[[a.x,a.y,a.z,a.c],[b.x,b.y,b.z,b.c]],kind,line:1,seconds:1});
const ev=[event(p(150,0,0),p(125,-10,0)),event(p(125,-10,0),p(125,-20,0)),event(p(125,-20,0),p(150,0,0),'rapid')];
const v=I.create(ev,12,30,260),s=B.createStock(260,50,0,0);
assert.equal(s.stats.removed,0);assert.equal(M.grid(s,s.nz,80,120).max,0);
for(let i=0;i<v.length;i++){const e=v.at(i),before=s.stats.removed;B.cut(s,e,{kind:'ball',width:10});assert.ok(s.stats.removed>=before);if(e.kind==='rapid')assert.equal(s.stats.removed,before);}
const ref=B.measure(s);assert.ok(Math.abs(ref.removed-s.stats.removed)<1e-5);assert.equal(ref.changed,s.stats.changed);assert.ok(Math.abs(ref.maxDepth-s.stats.maxDepth)<1e-5);
const grid=M.grid(s,s.nz,80,360);assert.ok(grid.max>4.9);for(let t=0;t<12;t++){let y=(360-t*30)%360;assert.ok(grid.d.slice(y*80,(y+1)*80).some(x=>x>4));}
const l=M.layout(s,50,500,300),c=M.cursor(p(125,-20,90),s,l);assert.ok(c.inView);assert.equal(c.angle,.75);assert.equal(M.cursor(p(125,20,90),s,l).inView,false);
let draws=0;const mock={canvas:{ownerDocument:{createElement(){return {getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}}}}}}},fillRect(){},fillText(){},drawImage(){draws++},beginPath(){},moveTo(){},lineTo(){},stroke(){}};M.render(mock,500,300,s,p(125,-20,90),50);M.render(mock,500,300,s,p(125,-20,120),50);assert.equal(draws,2);
assert.equal(M.label(s.stats,0,'rapid'),'Холостой / переход');assert.ok(M.label(s.stats,1,'cut').includes('Съём'));
console.log('V9.3 incremental measurement, twelve-sector map, cursor and render smoke PASS');
