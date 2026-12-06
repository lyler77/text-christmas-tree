/**
 * Lightweight one-time validation for generated Three.js geometries.
 * This deliberately does not mutate geometry or interrupt rendering.
 */
export function inspectGeometry(geometry) {
  const errors = [];
  const position = geometry?.attributes?.position;
  if (!position) {
    return { valid: false, errors: ['missing position attribute'] };
  }

  const vertexCount = position.count;
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    if (attribute.count !== vertexCount) {
      errors.push(`attribute "${name}" has ${attribute.count} vertices; expected ${vertexCount}`);
    }
  }

  const index = geometry.index;
  if (index) {
    for (let i = 0; i < index.count; i++) {
      const vertexIndex = index.getX(i);
      if (!Number.isInteger(vertexIndex) || vertexIndex < 0 || vertexIndex >= vertexCount) {
        errors.push(`index[${i}] = ${vertexIndex} is outside vertex range 0..${vertexCount - 1}`);
        break;
      }
    }
  }

  for (let i = 0; i < position.array.length; i++) {
    if (!Number.isFinite(position.array[i])) {
      errors.push(`position[${i}] is not finite`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

export function inspectSceneGeometries(scene) {
  const issues = [];
  scene.traverse((object) => {
    if (!object.isMesh || !object.geometry) return;
    const result = inspectGeometry(object.geometry);
    if (!result.valid) {
      issues.push({ object: object.name || object.type || 'unnamed mesh', errors: result.errors });
    }
  });
  return issues;
}
