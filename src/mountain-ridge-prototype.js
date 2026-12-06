import * as THREE from 'three';

/**
 * Experimental continuous ridge geometry.
 * This module is intentionally isolated from main.js until browser visual review.
 */
export function createMountainRidgeGeometry({
  xMin = -27,
  xMax = 27,
  segments = 64,
  rows = 3,
  z = -13,
  depth = 5.2,
  baseY = -0.28,
  peaks = []
} = {}) {
  if (!Number.isInteger(segments) || segments < 2) throw new RangeError('segments must be an integer >= 2');
  if (!Number.isInteger(rows) || rows < 2) throw new RangeError('rows must be an integer >= 2');
  if (!(xMax > xMin) || !(depth > 0)) throw new RangeError('ridge width and depth must be positive');

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const x = THREE.MathUtils.lerp(xMin, xMax, u);
    let topY = baseY;
    for (const peak of peaks) {
      const distance = (u - peak.at) / peak.width;
      topY += peak.height * Math.exp(-distance * distance * 1.55);
    }
    topY += Math.sin(u * 53 + peaks.length) * 0.10
      + Math.sin(u * 19 + 1.7) * 0.16;

    for (let row = 0; row < rows; row++) {
      const t = row / (rows - 1);
      const y = THREE.MathUtils.lerp(topY, baseY - 0.25, t);
      const zOffset = t * depth + Math.sin(u * 17 + row) * 0.12 * t;
      positions.push(x, y, z + zOffset);
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let row = 0; row < rows - 1; row++) {
      const a = i * rows + row;
      const b = (i + 1) * rows + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const colors = [];
  const base = new THREE.Color(0x142a3b);
  const shoulder = new THREE.Color(0x354f64);
  const summit = new THREE.Color(0x829bab);
  for (let i = 0; i < positions.length / 3; i++) {
    const y = positions[i * 3 + 1];
    const u = i / rows;
    const xAlong = Math.floor(u) / segments;
    let topY = baseY;
    for (const peak of peaks) {
      const distance = (xAlong - peak.at) / peak.width;
      topY += peak.height * Math.exp(-distance * distance * 1.55);
    }
    topY += Math.sin(xAlong * 53 + peaks.length) * 0.10
      + Math.sin(xAlong * 19 + 1.7) * 0.16;
    const elevation = THREE.MathUtils.clamp((y - (baseY - 0.25)) / Math.max(0.001, topY - (baseY - 0.25)), 0, 1);
    const color = elevation > 0.76
      ? shoulder.clone().lerp(summit, THREE.MathUtils.smoothstep(elevation, 0.76, 1))
      : base.clone().lerp(shoulder, THREE.MathUtils.smoothstep(elevation, 0.02, 0.76));
    colors.push(color.r, color.g, color.b);
  }

  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createMountainRidgeMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: THREE.DoubleSide
  });
}
