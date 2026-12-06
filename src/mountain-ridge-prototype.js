import * as THREE from 'three';

/** Angular, low-poly mountain silhouette with explicit flat-color facets. */
export function createMountainRidgeGeometry({
  xMin = -27, xMax = 27, z = -13, baseY = -0.28,
  ridgePoints = [], snow = true
} = {}) {
  if (!(xMax > xMin)) throw new RangeError('ridge width must be positive');
  if (!Array.isArray(ridgePoints) || ridgePoints.length < 3) throw new RangeError('ridgePoints must contain at least three points');
  for (const p of ridgePoints) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.height) || p.x < 0 || p.x > 1 || p.height < 0) {
      throw new RangeError('ridge points must use normalized x and non-negative height');
    }
  }
  for (let i = 1; i < ridgePoints.length; i++) {
    if (ridgePoints[i].x <= ridgePoints[i - 1].x) throw new RangeError('ridge points must be sorted by x');
  }

  const positions = [], colors = [];
  const color = hex => new THREE.Color(hex);
  const rearLight = color(0x7188a3);
  const rearShade = color(0x3d526e);
  const frontLight = color(0x405777);
  const frontShade = color(0x1b2b45);
  const snowLight = color(0xd5e3eb);
  const snowShade = color(0x9fb7ca);

  const pushTriangle = (a, b, c, tint) => {
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], p[2]);
      colors.push(tint.r, tint.g, tint.b);
    }
  };
  const ridge = ridgePoints.map(p => [
    THREE.MathUtils.lerp(xMin, xMax, p.x), baseY + p.height, z
  ]);

  for (let i = 0; i < ridge.length - 1; i++) {
    const a = ridge[i], b = ridge[i + 1];
    const bottomA = [a[0], baseY, z], bottomB = [b[0], baseY, z];
    const center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z - 0.008];
    const leftBottom = [(a[0] + b[0]) / 2, baseY, z - 0.008];
    const leftTint = z < -25 ? rearLight : frontLight;
    const rightTint = z < -25 ? rearShade : frontShade;
    // Two broad, crisp facets: left-facing plane catches moonlight; right stays in shade.
    pushTriangle(a, center, bottomA, leftTint);
    pushTriangle(center, b, bottomB, rightTint);
    // A narrow angular shoulder plane prevents the face reading as a single flat cutout.
    if (i % 2 === 0) {
      const shoulder = z < -25 ? rearShade : color(0x2a3b5c);
      pushTriangle(center, leftBottom, bottomB, shoulder);
    }
  }

  if (snow) {
    for (let i = 1; i < ridge.length - 1; i++) {
      const p = ridge[i], prev = ridge[i - 1], next = ridge[i + 1];
      if (p[1] <= prev[1] || p[1] <= next[1] || p[1] < baseY + 2.6) continue;
      const left = [THREE.MathUtils.lerp(p[0], prev[0], 0.23), THREE.MathUtils.lerp(p[1], prev[1], 0.23), z - 0.025];
      const right = [THREE.MathUtils.lerp(p[0], next[0], 0.23), THREE.MathUtils.lerp(p[1], next[1], 0.23), z - 0.025];
      const notch = [p[0] + (next[0] - prev[0]) * 0.035, p[1] - 0.28, z - 0.03];
      pushTriangle(left, p, notch, snowLight);
      pushTriangle(p, right, notch, snowShade);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Basic material keeps the authored low-poly colors stable under renderer lighting. */
export function createMountainRidgeMaterial({ opacity = 1 } = {}) {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff, vertexColors: true,
    transparent: opacity < 1, opacity,
    depthWrite: opacity >= 1,
    side: THREE.DoubleSide
  });
}

/** Single inexpensive vertical alpha veil to blend the mountain foot into the night. */
export function createMountainBaseFog({ width = 64, height = 5, z = -12, y = -1.2, color = 0x7898b4, opacity = 0.36 } = {}) {
  const geometry = new THREE.BufferGeometry(), half = width / 2;
  const c = new THREE.Color(color);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -half,y,z, half,y,z, -half,y+height,z, half,y+height,z
  ],3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([
    c.r,c.g,c.b,opacity, c.r,c.g,c.b,opacity,
    c.r,c.g,c.b,0, c.r,c.g,c.b,0
  ],4));
  geometry.setIndex([0,1,2,1,3,2]);
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false,
    side:THREE.DoubleSide, blending:THREE.NormalBlending
  });
  return {geometry,material};
}
