import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMountainRidgeGeometry,
  createMountainRidgeMaterial,
  createMountainBaseFog
} from '../src/mountain-ridge-prototype.js';

const ridgePoints = [
  { x: 0, height: 1 }, { x: 0.18, height: 5 },
  { x: 0.31, height: 2 }, { x: 0.56, height: 7 },
  { x: 0.72, height: 2.5 }, { x: 0.9, height: 6 }, { x: 1, height: 1 }
];

test('creates a faceted angular silhouette with finite aligned attributes', () => {
  const geometry = createMountainRidgeGeometry({ ridgePoints });
  assert.equal(geometry.attributes.position.count, geometry.attributes.color.count);
  assert.equal(geometry.attributes.normal.count, geometry.attributes.position.count);
  assert.ok(geometry.attributes.position.count > ridgePoints.length * 3);
  for (const name of ['position', 'color', 'normal']) {
    assert.ok([...geometry.attributes[name].array].every(Number.isFinite), name + ' contains non-finite values');
  }
  assert.equal(geometry.index, null);
  geometry.dispose();
});

test('ridge silhouette is built from flat triangle faces and snow facets', () => {
  const geometry = createMountainRidgeGeometry({ ridgePoints, snow: true });
  assert.equal(geometry.attributes.position.count % 3, 0);
  const noSnow = createMountainRidgeGeometry({ ridgePoints, snow: false });
  assert.ok(geometry.attributes.position.count > noSnow.attributes.position.count);
  geometry.dispose(); noSnow.dispose();
});

test('material supports far-layer opacity and flat shading', () => {
  const material = createMountainRidgeMaterial({ opacity: 0.62 });
  assert.equal(material.transparent, true);
  assert.equal(material.depthWrite, false);
  assert.equal(material.opacity, 0.62);
  assert.equal(material.flatShading, true);
  material.dispose();
});

test('base fog uses a four-component vertex color gradient', () => {
  const fog = createMountainBaseFog();
  assert.equal(fog.geometry.attributes.color.itemSize, 4);
  assert.equal(fog.geometry.attributes.color.count, 4);
  assert.equal(fog.material.transparent, true);
  fog.geometry.dispose(); fog.material.dispose();
});

test('rejects malformed ridge point data', () => {
  assert.throws(() => createMountainRidgeGeometry({ ridgePoints: [] }), /ridgePoints/);
  assert.throws(() => createMountainRidgeGeometry({ ridgePoints: [{x:0,height:1},{x:0.8,height:2},{x:0.4,height:3}] }), /sorted/);
  assert.throws(() => createMountainRidgeGeometry({ ridgePoints: [{x:0,height:-1},{x:0.5,height:2},{x:1,height:1}] }), /normalized/);
});
