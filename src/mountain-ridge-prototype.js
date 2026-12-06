import * as THREE from 'three';

/**
 * Faceted mountain silhouette built from hand-authored angular ridge points.
 * Each segment is split into flat triangles; no sine-wave or smoothed profile.
 */
export function createMountainRidgeGeometry({
  xMin = -27,
  xMax = 27,
  z = -13,
  baseY = -0.28,
  ridgePoints = [],
  snow = true,
  lightSide = 'right'
} = {}) {
  if (!(xMax > xMin)) throw new RangeError('ridge width must be positive');
  if (!Array.isArray(ridgePoints) || ridgePoints.length < 3) {
    throw new RangeError('ridgePoints must contain at least three angular points');
  }
  for (const point of ridgePoints) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.height)
      || point.x < 0 || point.x > 1 || point.height < 0) {
      throw new RangeError('ridge points must use normalized x and non-negative height');
    }
  }
  for (let i = 1; i < ridgePoints.length; i++) {
    if (ridgePoints[i].x <= ridgePoints[i - 1].x) {
      throw new RangeError('ridge points must be sorted by x');
    }
  }

  const positions = [];
  const colors = [];
  const baseColor = new THREE.Color(0x10263a);
  const shadowColor = new THREE.Color(0x0a1b2b);
  const lightColor = new THREE.Color(0x38536a);
  const snowColor = new THREE.Color(0xb8ceda);

  const pushTriangle = (a, b, c, color) => {
    for (const point of [a, b, c]) {
      positions.push(point[0], point[1], point[2]);
      colors.push(color.r, color.g, color.b);
    }
  };
  const pointAt = (a, b, t) => [
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t) - 0.012
  ];

  const ridge = ridgePoints.map(point => [
    THREE.MathUtils.lerp(xMin, xMax, point.x),
    baseY + point.height,
    z
  ]);

  for (let i = 0; i < ridge.length - 1; i++) {
    const a = ridge[i];
    const b = ridge[i + 1];
    const bottomA = [a[0], baseY, z];
    const bottomB = [b[0], baseY, z];
    const slope = b[1] - a[1];
    const rightLit = lightSide === 'right' ? slope < 0 : slope > 0;
    const face = rightLit ? lightColor : shadowColor;
    const alternate = rightLit ? baseColor : shadowColor;
    const middle = [(a[0] + b[0]) / 2, baseY, z];
    pushTriangle(a, b, middle, face);
    pushTriangle(a, middle, bottomA, alternate);
    pushTriangle(b, bottomB, middle, face);
  }

  if (snow) {
    for (let i = 1; i < ridge.length - 1; i++) {
      const peak = ridge[i];
      if (peak[1] < baseY + 2.7) continue;
      const left = pointAt(ridge[i - 1], peak, 0.24);
      const right = pointAt(peak, ridge[i + 1], 0.24);
      const capMid = pointAt(left, right, 0.52);
      pushTriangle(left, peak, capMid, snowColor);
      pushTriangle(peak, right, capMid, snowColor.clone().multiplyScalar(0.82));
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createMountainRidgeMaterial({ opacity = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    side: THREE.DoubleSide,
    flatShading: true
  });
}

/** A low-cost vertical vertex-alpha fog veil; one mesh per ridge layer. */
export function createMountainBaseFog({ width = 64, height = 5, z = -12, y = -1.2, color = 0x8aaec5 } = {}) {
  const geometry = new THREE.BufferGeometry();
  const x = width / 2;
  const yTop = y + height;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -x, y, z, x, y, z, -x, yTop, z, x, yTop, z
  ], 3));
  const c = new THREE.Color(color);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([
    c.r, c.g, c.b, 0.34,
    c.r, c.g, c.b, 0.34,
    c.r, c.g, c.b, 0.0,
    c.r, c.g, c.b, 0.0
  ], 4));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.NormalBlending
  });
  return { geometry, material };
}
