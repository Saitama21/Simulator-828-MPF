const assert=require('node:assert/strict'),B=require('../ballmill.js');
let s=B.createStock(260,50,0,0);const j=Math.floor(20/s.dz),z=-(j+.5)*s.dz;
B.sample(s,[125,0,z,0],5);assert.ok(Math.abs(s.outer[j*s.na]-125)<1e-5);assert.equal(s.outer[j*s.na+s.na/2],130);
assert.ok(s.outer[j*s.na+1]>125);assert.equal(s.outer[j*s.na+Math.floor(s.na/4)],130);
const before=B.measure(s);B.sample(s,[135,0,z,0],5);assert.deepEqual(B.measure(s),before);
s=B.createStock(260,50,0,0);B.sweep(s,[125,0,-10,0],[125,0,-30,90],5);assert.ok(B.measure(s).removed>0);assert.ok(s.outer[Math.floor(29/s.dz)*s.na+Math.round(s.na*.75)]<130);
let blank=B.createStock(260,50,0,0);B.cut(blank,{kind:'rapid',path:[[125,0,-10,0],[125,0,-30,0]]},{width:10});assert.equal(B.measure(blank).changed,0);
assert.equal(B.profile('G0 X260'),null);
console.log('Ball-end envelope tests PASS');
