import test from 'node:test';
import assert from 'node:assert/strict';
import { createMountainRidgeGeometry, createMountainRidgeMaterial } from '../src/mountain-ridge-prototype.js';

const peaks = [
  { at: 0.15, width: 0.10, height: 4.2 },
  { at: 0.42, width: 0.12, height: 5.1 },
  { at: 0.72, width: 0.11, height: 4.6 }
];

test('prototype creates a continuous indexed ridge with aligned attributes', () => {
  const geometry = createMountainRidgeGeometry({ segments: 32, rows: 3, peaks });
  const vertexCount = geometry.attributes.position.count;
  assert.equal(vertexCount, 33 * 3);
  for (const attribute of Object.values(geometry.attributes)) {
    assert.equal(attribute.count, vertexCount);
  }
  assert.equal(geometry.index.count, 32 * 2 * 6);
  assert.equal(geometry.attributes.normal.count, vertexCount);
  geometry.dispose();
});

test('prototype produces finite positions, colors and normals', () => {
  const geometry = createMountainRidgeGeometry({ segments: 24, rows: 4, peaks });
  for (const name of ['position', 'color', 'normal', 'uv']) {
    const values = geometry.attributes[name].array;
    assert.ok([...values].every(Number.isFinite), `${name} contains a non-finite value`);
  }
  geometry.dispose();
});

test('prototype material uses vertex colors and opaque rendering', () => {
  const material = createMountainRidgeMaterial();
  assert.equal(material.vertexColors, true);
  assert.equal(material.transparent, false);
  assert.equal(material.side, 2);
  material.dispose();
});

test('rejects invalid topology settings', () => {
  assert.throws(() => createMountainRidgeGeometry({ segments: 1 }), /segments/);
  assert.throws(() => createMountainRidgeGeometry({ rows: 1 }), /rows/);
  assert.throws(() => createMountainRidgeGeometry({ xMin: 2, xMax: 1 }), /width/);
});
