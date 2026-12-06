import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectGeometry } from '../src/scene-validation.js';

function attribute(values, itemSize) {
  return { array: values, count: values.length / itemSize };
}

function geometry({ position, color, index } = {}) {
  const attributes = { position: attribute(position ?? [0, 0, 0, 1, 0, 0, 0, 1, 0], 3) };
  if (color) attributes.color = attribute(color, 3);
  return {
    attributes,
    index: index ? { count: index.length, getX: (i) => index[i] } : null
  };
}

test('accepts matching vertex attributes and valid indices', () => {
  const result = inspectGeometry(geometry({
    color: [1, 1, 1, 1, 1, 1, 1, 1, 1],
    index: [0, 1, 2]
  }));
  assert.deepEqual(result, { valid: true, errors: [] });
});

test('rejects a vertex color attribute shorter than position', () => {
  const result = inspectGeometry(geometry({ color: [1, 1, 1] }));
  assert.equal(result.valid, false);
  assert.match(result.errors[0], /attribute "color" has 1 vertices; expected 3/);
});

test('rejects indices outside the vertex range', () => {
  const result = inspectGeometry(geometry({ index: [0, 1, 3] }));
  assert.equal(result.valid, false);
  assert.match(result.errors[0], /outside vertex range/);
});

test('rejects non-finite position values', () => {
  const result = inspectGeometry(geometry({ position: [0, 0, 0, 1, 0, 0, NaN, 1, 0] }));
  assert.equal(result.valid, false);
  assert.match(result.errors[0], /not finite/);
});
