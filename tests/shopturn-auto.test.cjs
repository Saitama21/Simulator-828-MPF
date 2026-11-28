const assert=require('node:assert/strict'),P=require('../shopturn.js'),A=require('../shopturn-auto.js'),G=require('../shopdrill-geometry.js');
const fixture="F_HEAD(80216063,80,2,,-290,2,2,22,0,-30,-250,1,1500,,71,1,35551,,-100,0,20,6,6,27.5,100,100,1,0.5,,,,,,,,,,,,,,,,,,,,,,,0);*RO*\nF_DR(1,0,0,\"12\",\"\",1,0.3,3,700,1,100001,15.5,91,0.6,1,8);*RO*\n_E_P003: F_PS_ROW(1,0,0,1,0,30,90,29,90,0,90,90,-8,8,0,,-7,1);*RO*\nF_DR(1,0,0,\"12\",\"\",1,0.3,3,700,1,100001,15.5,91,0.6,1,8);*RO*\n_E_P004: F_PS_ROW(1,0,0,1,20,30,90,29,90,0,90,90,-8,8,0,,-7,1);*RO*\nF_END(0,1,0);*RO*\nM30 ;#SM;*RO*\n";

const profile=A.decode(P.parse(fixture));assert.ok(profile);assert.equal(profile.count,16);assert.equal(profile.stock.length,292);assert.equal(profile.stock.diameter,80);assert.deepEqual(profile.tools,['12']);assert.equal(profile.rows[0].yoff,29);assert.equal(profile.rows[1].b,20);assert.equal(profile.rows[0].da,-8);
const blank=G.blank(profile.stock);assert.equal(blank.holes.length,0);assert.equal(G.material(blank,[25,29,0],0),true);
const model=G.build(profile.stock,profile.rows.map(r=>({...r,diameter:4})));assert.equal(model.holes.length,16);assert.deepEqual(model.holes[0].o,[30,29,0]);assert.deepEqual(model.holes[7].o,[30,29,-56]);assert.equal(G.material(model,[25,29,0],0),true);assert.equal(G.material(model,[25,29,0],1),false);assert.equal(G.material(model,[10,29,0],1),true);assert.equal(G.material(model,[25,29,-8],1),true);
assert.equal(A.decode(P.parse(fixture.replace('100001','100000'))),null);
assert.equal(A.decode(P.parse(fixture.replace('M30','G0 X20 Z3\nM30'))),null);
assert.equal(A.decode(P.parse(fixture.replace('F_END','F_ROUGH(1)\nF_END'))),null);
assert.equal(A.decode(P.parse(fixture.replace('0,30,90,29','0,30,90,99'))),null);
assert.equal(A.decode(P.parse(fixture.replace('F_HEAD(80216063','F_HEAD(999'))),null);
console.log('V8.1 profile, rejection and geometry tests PASS');
