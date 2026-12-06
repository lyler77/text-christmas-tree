import test from 'node:test';
import assert from 'node:assert/strict';
import {createMountainRidgeGeometry,createMountainRidgeMaterial,createMountainBaseFog} from '../src/mountain-ridge-prototype.js';
const ridgePoints=[{x:0,height:1},{x:.18,height:5},{x:.31,height:2},{x:.56,height:7},{x:.72,height:2.5},{x:.9,height:6},{x:1,height:1}];

test('creates angular flat-shaded mountain faces with aligned finite attributes',()=>{
 const g=createMountainRidgeGeometry({ridgePoints});
 assert.equal(g.attributes.position.count,g.attributes.color.count);
 assert.equal(g.attributes.normal.count,g.attributes.position.count);
 assert.equal(g.attributes.position.count%3,0);
 for(const name of ['position','color','normal'])assert.ok([...g.attributes[name].array].every(Number.isFinite),name);
 assert.equal(g.index,null);g.dispose();
});
test('snow caps add separate light and shadow facets',()=>{
 const snow=createMountainRidgeGeometry({ridgePoints,snow:true});
 const bare=createMountainRidgeGeometry({ridgePoints,snow:false});
 assert.ok(snow.attributes.position.count>bare.attributes.position.count);
 assert.ok([...snow.attributes.color.array].some(v=>v>.7));
 snow.dispose();bare.dispose();
});
test('basic material preserves flat authored colors and rear opacity',()=>{
 const m=createMountainRidgeMaterial({opacity:.72});
 assert.equal(m.isMeshBasicMaterial,true);assert.equal(m.transparent,true);
 assert.equal(m.depthWrite,false);assert.equal(m.opacity,.72);m.dispose();
});
test('base fog uses vertex alpha fading upward',()=>{
 const f=createMountainBaseFog();
 assert.equal(f.geometry.attributes.color.itemSize,4);
 const a=f.geometry.attributes.color.array;
 assert.ok(a[3]>0);assert.equal(a[15],0);
 f.geometry.dispose();f.material.dispose();
});
test('rejects invalid ridge points',()=>{
 assert.throws(()=>createMountainRidgeGeometry({ridgePoints:[]}),/ridgePoints/);
 assert.throws(()=>createMountainRidgeGeometry({ridgePoints:[{x:0,height:1},{x:.8,height:2},{x:.4,height:3}]}),/sorted/);
 assert.throws(()=>createMountainRidgeGeometry({ridgePoints:[{x:0,height:-1},{x:.5,height:2},{x:1,height:1}]}),/normalized/);
});
