import * as THREE from 'three';
import { inspectSceneGeometries } from './scene-validation.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import './style.css';
import { treeApi, readEntryContext, buildTreeUrl, buildCredentialUrl } from './api.js';

const mount = document.querySelector('#scene');
const scene = new THREE.Scene();
// The illustrated winter landscape is rendered by CSS behind the transparent WebGL canvas.
scene.background = null;
scene.fog = null;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
camera.position.set(10.1, 7.25, 18.0);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
const renderPixelRatio = Math.min(devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(renderPixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
mount.appendChild(renderer.domElement);
// Render directly to preserve the transparent alpha channel for the CSS illustration behind the tree.
// Tree bulbs, star halos and emissive materials retain their own lightweight glow effects.

let controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.75, 0);
function configureControls(target) {
  controls.dispose();
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  // The camera remains fixed in yaw; pointer dragging rotates the tree, not the world.
  controls.enableRotate = false;
  controls.enablePan = false;
  // The reading view is intentionally much closer than the overview controls allow.
  controls.minDistance = selected ? 1.2 : 7;
  controls.maxDistance = 24;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minPolarAngle = Math.PI * 0.12;
  controls.update();
}
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enableRotate = false;
controls.enablePan = false;
controls.minDistance = 7;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minPolarAngle = Math.PI * 0.12;

scene.add(new THREE.HemisphereLight(0x34445f, 0x101a30, 0.52));
const moon = new THREE.DirectionalLight(0xc5d9f4, 2.85);
moon.position.set(-9, 14, 7);
moon.castShadow = true;
moon.shadow.mapSize.set(1024, 1024);
moon.shadow.camera.left = -13;
moon.shadow.camera.right = 13;
moon.shadow.camera.top = 13;
moon.shadow.camera.bottom = -13;
moon.shadow.camera.near = 0.5;
moon.shadow.camera.far = 38;
moon.shadow.bias = -0.00018;
moon.shadow.normalBias = 0.035;
moon.shadow.radius = 7;
moon.shadow.camera.updateProjectionMatrix();
scene.add(moon);
const warm = new THREE.PointLight(0xffc477, 64, 18, 2);
warm.position.set(4, 5, -3);
scene.add(warm);
const cabinKey = new THREE.DirectionalLight(0xffc16e, 2.25);
cabinKey.position.set(8, 7, 2);
cabinKey.target.position.set(0, 3.2, 0);
scene.add(cabinKey, cabinKey.target); // warm key from the cabin side
const fill = new THREE.PointLight(0x8fb9d9, 22, 20, 2);
fill.position.set(-5, 4, 4);
scene.add(fill);

const snowNoiseCanvas = document.createElement('canvas');
snowNoiseCanvas.width = snowNoiseCanvas.height = 256;
const snowNoiseCtx = snowNoiseCanvas.getContext('2d');
const snowNoiseImage = snowNoiseCtx.createImageData(256, 256);
for (let i = 0; i < snowNoiseImage.data.length; i += 4) {
  const grain = 112 + Math.floor(Math.random() * 92);
  snowNoiseImage.data[i] = grain;
  snowNoiseImage.data[i + 1] = grain;
  snowNoiseImage.data[i + 2] = grain + 8;
  snowNoiseImage.data[i + 3] = 255;
}
snowNoiseCtx.putImageData(snowNoiseImage, 0, 0);
const snowNoise = new THREE.CanvasTexture(snowNoiseCanvas);
snowNoise.wrapS = snowNoise.wrapT = THREE.RepeatWrapping;
snowNoise.repeat.set(14, 14);
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(40, 128),
  new THREE.MeshStandardMaterial({
    color: 0xcbd9e2, roughness: 0.86, metalness: 0.025,
    bumpMap: snowNoise, bumpScale: 0.028
  })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
ground.visible = false;
scene.add(ground);

// A broad, uneven snowdrift rises around the trunk and buries its cut base.
const rootSnowMat = new THREE.MeshStandardMaterial({
  color: 0xdce8ed, roughness: 0.9, metalness: 0.015,
  bumpMap: snowNoise, bumpScale: 0.022
});
const rootSnow = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), rootSnowMat);
rootSnow.scale.set(2.45, 0.48, 2.15);
rootSnow.position.set(0, 0.02, 0);
rootSnow.receiveShadow = true;
rootSnow.castShadow = true;
rootSnow.visible = false;
scene.add(rootSnow);
for (let i = 0; i < 16; i++) {
  const drift = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), rootSnowMat);
  const angle = i / 16 * Math.PI * 2;
  drift.scale.set(0.72 + (0.5 + 0.5 * Math.sin(i * 12.7)) * 0.8, 0.13 + (0.5 + 0.5 * Math.sin(i * 7.3)) * 0.12, 0.58 + (0.5 + 0.5 * Math.sin(i * 9.1)) * 0.65);
  drift.position.set(Math.cos(angle) * (2.0 + (0.5 + 0.5 * Math.sin(i * 5.9)) * 0.55), -0.045, Math.sin(angle) * (1.8 + (0.5 + 0.5 * Math.sin(i * 8.7)) * 0.45));
  drift.receiveShadow = true;
  drift.visible = false;
  scene.add(drift);
}

// A subtle contact-occlusion pool anchors the buried trunk without replacing its cast shadow.
const contactCanvas = document.createElement('canvas');
contactCanvas.width = contactCanvas.height = 256;
const contactCtx = contactCanvas.getContext('2d');
const contactGradient = contactCtx.createRadialGradient(128, 128, 5, 128, 128, 126);
contactGradient.addColorStop(0, 'rgba(10,17,42,0.82)');
contactGradient.addColorStop(0.28, 'rgba(20,29,58,0.58)');
contactGradient.addColorStop(0.62, 'rgba(34,45,78,0.24)');
contactGradient.addColorStop(1, 'rgba(36,45,88,0)');
contactCtx.fillStyle = contactGradient;
contactCtx.fillRect(0, 0, 256, 256);
const contactTexture = new THREE.CanvasTexture(contactCanvas);
const contactShadow = new THREE.Mesh(
  new THREE.PlaneGeometry(6.4, 5.4),
  new THREE.MeshBasicMaterial({ map: contactTexture, transparent: true, depthWrite: false, opacity: 0.72 })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.set(0, 0.016, 0.35);
contactShadow.visible = true;
scene.add(contactShadow);
function addGroundContactShadow(parent, x, z, width, depth, opacity = 0.48) {
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshBasicMaterial({ map: contactTexture, transparent: true, depthWrite: false, opacity }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(x, 0.012, z); shadow.renderOrder = 1; parent.add(shadow); return shadow;
}

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x68452f, roughness: 0.96 });
const trunk = new THREE.Mesh(
  new THREE.CylinderGeometry(0.17, 0.27, 7.35, 20),
  trunkMat
);
trunk.position.y = 3.42;
trunk.castShadow = true;
const treePivot = new THREE.Group();
treePivot.position.y = 3.1;
const treeGroup = new THREE.Group();
treeGroup.position.y = -3.1;
treePivot.add(treeGroup);
treePivot.scale.setScalar(0.76);
scene.add(treePivot);
treeGroup.add(trunk);

// Natural pine crown built from layered boughs and thousands of individual needles.
const branchMat = new THREE.MeshStandardMaterial({ color: 0x3e3328, roughness: 1 });
const needleMats = [
  new THREE.MeshStandardMaterial({ color: 0x0c2f24, roughness: 0.80, metalness: 0.02 }),
  new THREE.MeshStandardMaterial({ color: 0x16462f, roughness: 0.78, metalness: 0.02 }),
  new THREE.MeshStandardMaterial({ color: 0x23583b, roughness: 0.76, metalness: 0.02 })
];
const axisY = new THREE.Vector3(0, 1, 0);
const seeded = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const needleGeo = new THREE.ConeGeometry(0.024, 0.34, 5);
const needleMeshes = needleMats.map(mat => new THREE.InstancedMesh(needleGeo, mat, 150000));
const needleCounts = [0, 0, 0];
const needleDummy = new THREE.Object3D();
const branchTipAnchors = [];
const branchGeometries = [];
function putNeedle(slot, position, direction, length = 1) {
  needleDummy.position.copy(position);
  needleDummy.quaternion.setFromUnitVectors(axisY, direction.clone().normalize());
  needleDummy.scale.set(0.78 + length * 0.22, length, 0.78 + length * 0.22);
  needleDummy.updateMatrix();
  if (needleCounts[slot] < needleMeshes[slot].count) needleMeshes[slot].setMatrixAt(needleCounts[slot]++, needleDummy.matrix);
}
function addNeedleSpray(start, end, radial, tangent, seed, slot) {
  const axis = end.clone().sub(start);
  const length = axis.length();
  const along = axis.clone().normalize();
  const across = tangent.clone().add(radial.clone().multiplyScalar(0.34)).normalize();
  const down = new THREE.Vector3(0, -1, 0);
  const steps = Math.max(5, Math.floor(length / 0.047));
  for (let n = 0; n <= steps; n++) {
    const t = n / steps;
    const center = start.clone().lerp(end, t);
    const fullness = Math.sin(Math.PI * (0.10 + t * 0.82));
    const fan = [
      across.clone().add(down.clone().multiplyScalar(0.48)),
      across.clone().negate().add(down.clone().multiplyScalar(0.48)),
      radial.clone().add(down.clone().multiplyScalar(0.36)),
      radial.clone().negate().add(down.clone().multiplyScalar(0.36)),
      down.clone().add(along.clone().multiplyScalar(0.18)),
      new THREE.Vector3(0, 1, 0).add(radial.clone().multiplyScalar(0.42)),
      new THREE.Vector3(0, 1, 0).add(across.clone().multiplyScalar(0.72)),
      new THREE.Vector3(0, -0.18, 0).add(radial.clone().multiplyScalar(0.92)),
      across.clone().multiplyScalar(0.62).add(down.clone().multiplyScalar(0.82)),
      radial.clone().multiplyScalar(0.55).add(along.clone().multiplyScalar(0.48))
    ];
    for (let k = 0; k < fan.length; k++) {
      const d = fan[k].add(along.clone().multiplyScalar((seeded(seed + n * 9 + k) - 0.5) * 0.30)).normalize();
      const offset = d.clone().multiplyScalar(0.055 + fullness * 0.055);
      putNeedle((slot + k + n) % 3, center.clone().add(offset), d, 0.68 + seeded(seed + k * 17 + n) * 0.82);
    }
  }
}

// Layered spruce architecture: a slim continuous trunk, broad primary boughs,
// abundant secondary branches, then fine tertiary sprays carrying the needles.
for (let tier = 0; tier < 10; tier++) {
  const y = 1.42 + tier * 0.65;
  const tierProgress = tier / 9;
  const crownRadius = 2.82 * Math.pow(1 - tierProgress * 0.965, 0.80);
  const armCount = tier < 2 ? 14 : 13;
  for (let arm = 0; arm < armCount; arm++) {
    const seed = tier * 101 + arm * 23;
    const angle = arm / armCount * Math.PI * 2 + tier * 0.31 + (seeded(seed) - 0.5) * 0.16;
    const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const reach = crownRadius * (0.91 + seeded(seed + 2) * 0.16);
    const root = new THREE.Vector3(radial.x * 0.18, y, radial.z * 0.18);
    const mid = root.clone().add(radial.clone().multiplyScalar(reach * 0.56)).add(new THREE.Vector3(0, -reach * 0.025, 0));
    const tip = root.clone().add(radial.clone().multiplyScalar(reach)).add(new THREE.Vector3(0, -reach * (0.12 + seeded(seed + 4) * 0.12), 0));
    const mainCurve = new THREE.CatmullRomCurve3([root, mid, tip]);
    const mainRadius = Math.max(0.014, 0.052 - tier * 0.0038);
    branchGeometries.push(new THREE.TubeGeometry(mainCurve, 16, mainRadius, 6, false));

    // Secondary branches are clearly visible as separate offshoots from each primary bough.
    const secondaryCount = 10;
    for (let twig = 0; twig < secondaryCount; twig++) {
      const t = 0.16 + twig * 0.085;
      const anchor = mainCurve.getPoint(t);
      const side = twig % 2 ? 1 : -1;
      const twigLen = reach * (0.25 + (1 - t) * 0.12);
      const twigEnd = anchor.clone()
        .add(radial.clone().multiplyScalar(twigLen * 0.48))
        .add(tangent.clone().multiplyScalar(side * twigLen * (0.42 + seeded(seed + twig) * 0.12)))
        .add(new THREE.Vector3(0, -twigLen * (0.30 + t * 0.16), 0));
      const twigCurve = new THREE.CatmullRomCurve3([
        anchor,
        anchor.clone().lerp(twigEnd, 0.48).add(new THREE.Vector3(0, 0.025, 0)),
        twigEnd
      ]);
      branchGeometries.push(new THREE.TubeGeometry(twigCurve, 8, Math.max(0.008, 0.021 - tier * 0.0012), 5, false));
      addNeedleSpray(anchor, twigEnd, radial, tangent.clone().multiplyScalar(side), seed + twig * 13, (tier + arm + twig) % 3);

      // Fine tertiary branchlets grow from the secondary branch, rather than placing needles directly on the main bough.
      for (let sprig = 0; sprig < 3; sprig++) {
        const st = 0.34 + sprig * 0.25;
        const sprigRoot = twigCurve.getPoint(st);
        const sprigSide = sprig % 2 ? -1 : 1;
        const sprigLen = twigLen * (0.34 + seeded(seed + twig * 7 + sprig) * 0.10);
        const sprigEnd = sprigRoot.clone()
          .add(tangent.clone().multiplyScalar(sprigSide * sprigLen * 0.66))
          .add(radial.clone().multiplyScalar(sprigLen * 0.30))
          .add(new THREE.Vector3(0, -sprigLen * 0.34, 0));
        const sprigCurve = new THREE.CatmullRomCurve3([
          sprigRoot,
          sprigRoot.clone().lerp(sprigEnd, 0.52),
          sprigEnd
        ]);
        branchGeometries.push(new THREE.TubeGeometry(sprigCurve, 5, Math.max(0.006, 0.012 - tier * 0.0007), 4, false));
        addNeedleSpray(sprigRoot, sprigEnd, radial, tangent.clone().multiplyScalar(sprigSide), seed + 300 + twig * 17 + sprig, (tier + arm + sprig) % 3);
      }
      branchTipAnchors.push({ position: twigEnd.clone(), radial: radial.clone(), tier, arm, angle, kind: 'secondary' });
    }
    // Keep the primary bough's outer tip leafy, but do not carpet its full length with needles.
    branchTipAnchors.push({ position: tip.clone(), radial: radial.clone(), tier, arm, angle, kind: 'primary' });
  }
}
function crownRadiusAtY(y) {
  const progress = THREE.MathUtils.clamp((y - 1.42) / 5.85, 0, 1);
  return 0.18 + 2.82 * Math.pow(Math.max(0.001, 1 - progress * 0.965), 0.80);
}
function crownSurfaceNormal(y, radial) {
  const epsilon = 0.025;
  const slope = (crownRadiusAtY(y + epsilon) - crownRadiusAtY(y - epsilon)) / (epsilon * 2);
  return radial.clone().add(axisY.clone().multiplyScalar(-slope)).normalize();
}

const mergedBranchGeometry = mergeGeometries(branchGeometries, false);
branchGeometries.forEach(geometry => geometry.dispose());
const branchMesh = new THREE.Mesh(mergedBranchGeometry, branchMat);
branchMesh.castShadow = true;
branchMesh.receiveShadow = false;
treeGroup.add(branchMesh);
needleMeshes.forEach((mesh, i) => {
  mesh.count = needleCounts[i];
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  treeGroup.add(mesh);
});

const gold = new THREE.MeshStandardMaterial({ color: 0xe6bd73, metalness: 0.72, roughness: 0.24, emissive: 0x4a2b0b, emissiveIntensity: 0.24 });
const ruby = new THREE.MeshStandardMaterial({ color: 0xa83d38, metalness: 0.38, roughness: 0.22 });
const pearl = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, metalness: 0.25, roughness: 0.2 });
const baubleGeo = new THREE.SphereGeometry(0.105, 18, 14);
const ornamentMatrices = [[], [], []];
const ornamentDummy = new THREE.Object3D();
// Parametric cone-surface placement: evenly spaced rings, with density tapering upward.
const ornamentRings = [
  { tier: 0.8, count: 9 }, { tier: 1.8, count: 8 }, { tier: 2.8, count: 8 },
  { tier: 3.8, count: 7 }, { tier: 4.8, count: 7 }, { tier: 5.8, count: 6 },
  { tier: 6.8, count: 5 }, { tier: 7.8, count: 4 }, { tier: 8.7, count: 3 }
];
let ornamentIndex = 0;
for (const ring of ornamentRings) {
  const y = 1.42 + ring.tier * 0.65;
  const radius = crownRadiusAtY(y) + 0.16;
  const phase = ring.tier * 0.37;
  for (let j = 0; j < ring.count; j++) {
    const angle = phase + j / ring.count * Math.PI * 2;
    const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    ornamentDummy.position.set(radial.x * radius, y, radial.z * radius);
    ornamentDummy.rotation.set(0, 0, 0); ornamentDummy.scale.setScalar(1); ornamentDummy.updateMatrix();
    ornamentMatrices[ornamentIndex % 3].push(ornamentDummy.matrix.clone());
    ornamentIndex++;
  }
}
[gold, ruby, pearl].forEach((material, index) => {
  const matrices = ornamentMatrices[index];
  if (!matrices.length) return;
  const batch = new THREE.InstancedMesh(baubleGeo, material, matrices.length);
  matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
  batch.computeBoundingSphere(); treeGroup.add(batch);
});

// A continuous flexible wire spirals around the actual crown envelope.
// Its changing radius and gentle vertical sag keep it from reading as rigid crossbars.
const garlandPoints = [];
const garlandTurns = 6.4;
function garlandPosition(t, radialOffset = 0) {
  const y = 1.12 + t * 6.20;
  const crownRadius = crownRadiusAtY(y);
  const angle = t * Math.PI * 2 * garlandTurns + 0.35;
  // A little extra slack and two slow, offset waves break the rigid crossbar rhythm.
  const sag = 0.15 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 * garlandTurns))
    + 0.035 * Math.sin(t * Math.PI * 2 * 1.7 + 0.4);
  const radius = crownRadius + 0.25
    + 0.035 * Math.sin(t * Math.PI * 2 * 1.35 + 0.8) + radialOffset;
  return new THREE.Vector3(Math.cos(angle) * radius, y - sag, Math.sin(angle) * radius);
}
for (let i = 0; i <= 520; i++) garlandPoints.push(garlandPosition(i / 520));
const garlandCurve = new THREE.CatmullRomCurve3(garlandPoints, false, 'centripetal', 0.42);
const garland = new THREE.Mesh(
  new THREE.TubeGeometry(garlandCurve, 900, 0.017, 7, false),
  new THREE.MeshStandardMaterial({
    color: 0xd9b56e, emissive: 0x674018, emissiveIntensity: 0.38,
    metalness: 0.62, roughness: 0.31
  })
);
garland.castShadow = true;
treeGroup.add(garland);
const bulbGeo = new THREE.SphereGeometry(0.060, 12, 10);
const GLOW_EMISSIVE_BASE = 3.1;
const bulbMat = new THREE.MeshStandardMaterial({
  color: 0xffedc2, emissive: 0xffa52f, emissiveIntensity: GLOW_EMISSIVE_BASE,
  roughness: 0.22, metalness: 0.05
});
const glowCanvas = document.createElement('canvas');
glowCanvas.width = glowCanvas.height = 128;
const glowCtx = glowCanvas.getContext('2d');
const glowGradient = glowCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
glowGradient.addColorStop(0, 'rgba(255,220,145,0.72)');
glowGradient.addColorStop(0.20, 'rgba(255,190,95,0.30)');
glowGradient.addColorStop(1, 'rgba(255,170,70,0)');
glowCtx.fillStyle = glowGradient; glowCtx.fillRect(0, 0, 128, 128);
const glowTexture = new THREE.CanvasTexture(glowCanvas);
const glowMaterial = new THREE.SpriteMaterial({ map: glowTexture, color: 0xffd28a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.82 });
const bulbSprites = [];
const bulbGlowAnimations = [];
const tinyBulbGlowAnimations = [];
const garlandLights = [];
const garlandLightCycles = [];
const makeBreathCycle = () => ({ period: 2.8 + Math.random() * 3.6, phase: Math.random() * Math.PI * 2, strength: 0.72 + Math.random() * 0.28 });
const tinyBulbMatrices = [[], [], []];
const twinkleStarMatrices = [[], []];
const decorationDummy = new THREE.Object3D();
const tinyBulbGeo = new THREE.SphereGeometry(0.027, 8, 8);
const tinyBulbMaterials = [
  new THREE.MeshStandardMaterial({ color: 0xffe9b5, emissive: 0xffb84d, emissiveIntensity: GLOW_EMISSIVE_BASE, roughness: 0.2 }),
  new THREE.MeshStandardMaterial({ color: 0xd8eaff, emissive: 0x83bfff, emissiveIntensity: GLOW_EMISSIVE_BASE, roughness: 0.2 }),
  new THREE.MeshStandardMaterial({ color: 0xffd5dc, emissive: 0xff718d, emissiveIntensity: GLOW_EMISSIVE_BASE, roughness: 0.2 })
];
const miniStarGeo = new THREE.OctahedronGeometry(0.052, 0);
const largeBulbMatrices = [];
for (let i = 0; i < 110; i += 2) {
  const t = i / 110;
  const p = garlandPosition(t, 0.06);
  decorationDummy.position.copy(p); decorationDummy.rotation.set(0, 0, 0); decorationDummy.scale.setScalar(1); decorationDummy.updateMatrix();
  largeBulbMatrices.push(decorationDummy.matrix.clone());
  const halo = new THREE.Sprite(glowMaterial.clone());
  halo.position.copy(p); halo.scale.set(0.50, 0.50, 1);
  treeGroup.add(halo); bulbSprites.push(halo);
  bulbGlowAnimations.push({ sprite: halo, baseSize: 0.50, cycle: makeBreathCycle() });
  if (i % 16 === 0) {
    const point = new THREE.PointLight(0xffc477, 2.8, 3.6, 2);
    point.position.copy(p); treeGroup.add(point); garlandLights.push(point);
    garlandLightCycles.push(makeBreathCycle());
  }
}
const largeBulbBatch = new THREE.InstancedMesh(bulbGeo, bulbMat, largeBulbMatrices.length);
largeBulbMatrices.forEach((matrix, i) => largeBulbBatch.setMatrixAt(i, matrix));
largeBulbBatch.computeBoundingSphere(); treeGroup.add(largeBulbBatch);
// Fine twinkle lights and tiny star-shaped glints fill the gaps between the large bulbs.
for (let i = 0; i < 260; i++) {
  const t = (i + 0.35) / 260;
  const y = 1.58 + t * 5.65;
  const angle = t * Math.PI * 2 * 5.4 + (i % 2 ? 0.10 : -0.10);
  const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const p = radial.clone().multiplyScalar(crownRadiusAtY(y) + 0.23);
  p.y = y;
  const anchor = { radial };
  decorationDummy.position.copy(p); decorationDummy.rotation.set(0, 0, 0); decorationDummy.scale.setScalar(1); decorationDummy.updateMatrix();
  tinyBulbMatrices[i % tinyBulbMaterials.length].push(decorationDummy.matrix.clone());
  {
    const halo = new THREE.Sprite(glowMaterial.clone()); halo.position.copy(p); halo.scale.set(0.22, 0.22, 1);
    halo.material.color.set(i % 6 === 0 ? 0x9fcfff : (i % 3 === 0 ? 0xffa6b7 : 0xffd28a));
    treeGroup.add(halo); tinyBulbGlowAnimations.push({ sprite: halo, baseSize: 0.22, cycle: makeBreathCycle() });
  }
  if (i % 4 === 0) {
    decorationDummy.position.copy(p).add(anchor.radial.clone().multiplyScalar(0.035));
    decorationDummy.scale.set(1, 1.35, 0.7); decorationDummy.updateMatrix();
    twinkleStarMatrices[i % 8 === 0 ? 0 : 1].push(decorationDummy.matrix.clone());
  }
}
tinyBulbMaterials.forEach((material, index) => {
  const matrices = tinyBulbMatrices[index]; if (!matrices.length) return;
  const batch = new THREE.InstancedMesh(tinyBulbGeo, material, matrices.length);
  matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
  batch.computeBoundingSphere(); treeGroup.add(batch);
});
const starGlintMaterials = [
  new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.88 }),
  new THREE.MeshBasicMaterial({ color: 0xc8e4ff, transparent: true, opacity: 0.88 })
];
twinkleStarMatrices.forEach((matrices, index) => {
  if (!matrices.length) return;
  const batch = new THREE.InstancedMesh(miniStarGeo, starGlintMaterials[index], matrices.length);
  matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
  batch.computeBoundingSphere(); treeGroup.add(batch);
});

const leader = new THREE.Mesh(
  new THREE.ConeGeometry(0.24, 1.35, 9),
  new THREE.MeshStandardMaterial({ color: 0x1b5138, roughness: 0.88 })
);
leader.position.y = 7.49;
leader.renderOrder = 1;
treeGroup.add(leader);
// A compact cluster of fresh branchlets visually cradles the star at the crown tip.
const starSupport = new THREE.Group();
for (let i = 0; i < 5; i++) {
  const angle = i / 5 * Math.PI * 2;
  const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const start = new THREE.Vector3(radial.x * 0.08, 7.57, radial.z * 0.08);
  const end = new THREE.Vector3(radial.x * 0.40, 7.79 - (i % 2) * 0.05, radial.z * 0.40);
  const curve = new THREE.CatmullRomCurve3([start, start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.035, 0)), end]);
  const twig = new THREE.Mesh(new THREE.TubeGeometry(curve, 7, 0.012, 5, false), branchMat);
  twig.renderOrder = 2; starSupport.add(twig);
  for (let n = 0; n < 4; n++) {
    const point = curve.getPoint(0.25 + n * 0.17);
    const dir = radial.clone().add(new THREE.Vector3(0, 0.24 - n * 0.08, 0)).normalize();
    const needle = new THREE.Mesh(needleGeo, needleMats[(i + n) % 3]);
    needle.position.copy(point).add(dir.clone().multiplyScalar(0.045));
    needle.quaternion.setFromUnitVectors(axisY, dir);
    needle.scale.set(0.48, 0.62, 0.48);
    needle.renderOrder = 2; starSupport.add(needle);
  }
}
treeGroup.add(starSupport);
// A dimensional five-point heirloom star: beveled gold body, raised center and inset details.
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + i * Math.PI / 5;
  const radius = i % 2 === 0 ? 0.52 : 0.235;
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;
  if (i === 0) starShape.moveTo(x, y); else starShape.lineTo(x, y);
}
starShape.closePath();
const starGeometry = new THREE.ExtrudeGeometry(starShape, {
  depth: 0.16, bevelEnabled: true, bevelSegments: 3,
  steps: 1, bevelSize: 0.045, bevelThickness: 0.045, curveSegments: 8
});
starGeometry.center();
const star = new THREE.Group();
const starBody = new THREE.Mesh(starGeometry, new THREE.MeshStandardMaterial({
  color: 0xffd77e, emissive: 0xffc45e, emissiveIntensity: GLOW_EMISSIVE_BASE,
  metalness: 0.86, roughness: 0.16
}));
starBody.castShadow = true;
starBody.receiveShadow = true;
starBody.renderOrder = 9;
star.add(starBody);
const starCenter = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 16), new THREE.MeshStandardMaterial({
  color: 0xfff0c4, emissive: 0xffc75d, emissiveIntensity: GLOW_EMISSIVE_BASE,
  metalness: 0.55, roughness: 0.16
}));
starCenter.position.z = 0.115;
star.add(starCenter);
for (let i = 0; i < 5; i++) {
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({
    color: 0xffe5a5, metalness: 0.7, roughness: 0.2
  }));
  const angle = Math.PI / 2 + i * Math.PI * 2 / 5;
  bead.position.set(Math.cos(angle) * 0.34, Math.sin(angle) * 0.34, 0.11);
  star.add(bead);
}
star.position.set(0, 8.35, 0);
star.scale.setScalar(0.78);
star.rotation.y = Math.atan2(camera.position.x, camera.position.z);
treeGroup.add(star);
const starHalo = new THREE.Sprite(glowMaterial.clone());
starHalo.position.set(0, 8.35, 0.015);
starHalo.scale.set(1.28, 1.28, 1);
starHalo.material.opacity = 0.24;
starHalo.material.depthWrite = false;
starHalo.material.depthTest = false;
starHalo.renderOrder = 10;
treeGroup.add(starHalo);
const starLight = new THREE.PointLight(0xffd28a, 10.5, 4.8, 2);
starLight.position.set(0, 8.09, 0.08);
starLight.castShadow = false;
treeGroup.add(starLight);

// Two depth layers keep snowfall atmospheric without flattening the tree silhouette.
function createSnowLayer(count, spread, size, opacity, fallSpeed, drift) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { positions[i * 3] = (Math.random() - 0.5) * spread; positions[i * 3 + 1] = Math.random() * 18; positions[i * 3 + 2] = (Math.random() - 0.5) * spread; }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xf4f7f7, size, transparent: true, opacity, sizeAttenuation: true, depthWrite: false }));
  points.renderOrder = 2; scene.add(points); return { points, count, fallSpeed, drift, maxY: 18 };
}
const snowLayers = [createSnowLayer(820, 44, 0.026, 0.34, 0.0065, 0.0008), createSnowLayer(460, 20, 0.062, 0.68, 0.014, 0.0018)];

// A handful of deliberately soft, close-to-lens flakes create foreground depth.
// Sprite count stays low; the texture is generated once and reused.
const nearSnowCanvas = document.createElement('canvas');
nearSnowCanvas.width = nearSnowCanvas.height = 128;
const nearSnowCtx = nearSnowCanvas.getContext('2d');
nearSnowCtx.fillStyle = 'rgba(255,255,255,0.92)';
nearSnowCtx.shadowColor = 'rgba(220,239,255,0.9)';
nearSnowCtx.shadowBlur = 24;
nearSnowCtx.beginPath();
nearSnowCtx.arc(64, 64, 17, 0, Math.PI * 2);
nearSnowCtx.fill();
const nearSnowTexture = new THREE.CanvasTexture(nearSnowCanvas);
const nearSnowSprites = [];
for (let i = 0; i < 9; i++) {
  const material = new THREE.SpriteMaterial({ map: nearSnowTexture, transparent: true, opacity: 0.42 + (i % 3) * 0.08, depthTest: false, depthWrite: false });
  const flake = new THREE.Sprite(material);
  flake.position.set(-7.5 + (i * 1.91) % 15, 0.7 + (i * 1.37) % 7.2, 8.2 + (i % 3) * 0.55);
  const size = 0.42 + (i % 4) * 0.16;
  flake.scale.set(size, size, 1);
  flake.renderOrder = 30;
  scene.add(flake);
  nearSnowSprites.push({ flake, speed: 0.12 + (i % 4) * 0.035, drift: 0.08 + (i % 3) * 0.025, phase: i * 1.7 });
}

// A very soft amber pool suggests the tree lights reflecting on the snow.
const warmReflectionCanvas = document.createElement('canvas');
warmReflectionCanvas.width = warmReflectionCanvas.height = 256;
const warmReflectionCtx = warmReflectionCanvas.getContext('2d');
const warmReflectionGradient = warmReflectionCtx.createRadialGradient(128, 128, 4, 128, 128, 126);
warmReflectionGradient.addColorStop(0, 'rgba(255,190,105,0.28)');
warmReflectionGradient.addColorStop(0.34, 'rgba(255,177,91,0.13)');
warmReflectionGradient.addColorStop(1, 'rgba(255,177,91,0)');
warmReflectionCtx.fillStyle = warmReflectionGradient;
warmReflectionCtx.fillRect(0, 0, 256, 256);
const warmReflectionTexture = new THREE.CanvasTexture(warmReflectionCanvas);
const warmReflection = new THREE.Mesh(
  new THREE.PlaneGeometry(5.2, 4.1),
  new THREE.MeshBasicMaterial({ map: warmReflectionTexture, transparent: true, depthWrite: false, opacity: 0.7 })
);
warmReflection.rotation.x = -Math.PI / 2;
warmReflection.position.set(0, 0.022, 2.75);
warmReflection.renderOrder = 2;
scene.add(warmReflection);

// Distant warm windows hint at a settlement beyond the snowy clearing.
const hutGroup = new THREE.Group();
const hut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.8), new THREE.MeshStandardMaterial({ color: 0x4b3b32, roughness: 1 }));
hut.position.set(-7.5, 0.72, -5.5);
hutGroup.add(hut);
const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.15, 4), new THREE.MeshStandardMaterial({ color: 0x33424a, roughness: 0.9 }));
roof.position.set(-7.5, 2.02, -5.5);
roof.rotation.y = Math.PI / 4;
hutGroup.add(roof);
const windowMat = new THREE.MeshBasicMaterial({ color: 0xffc36f });
for (const x of [-8.05, -7.05]) {
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.38), windowMat);
  win.position.set(x, 0.92, -4.57);
  hutGroup.add(win);
}
scene.add(hutGroup);


const skyUniforms = {
  uTop: { value: new THREE.Color('#102234') },
  uHorizon: { value: new THREE.Color('#314b5b') },
  uBottom: { value: new THREE.Color('#182b38') },
  uStarTint: { value: new THREE.Color('#c9e1ef') },
  uTime: { value: 0 }
};
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(88, 48, 32), new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  depthTest: false,
  vertexShader: `
    varying vec3 vDirection;
    void main() {
      vDirection = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec3 vDirection;
    uniform vec3 uTop;
    uniform vec3 uHorizon;
    uniform vec3 uBottom;
    uniform vec3 uStarTint;
    uniform float uTime;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      float h = clamp(vDirection.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 sky = mix(uBottom, uHorizon, smoothstep(0.0, 0.48, h));
      sky = mix(sky, uTop, smoothstep(0.42, 1.0, h));

      vec2 uv = vec2(
        atan(vDirection.z, vDirection.x) * 0.1591549 + 0.5,
        asin(clamp(vDirection.y, -1.0, 1.0)) * 0.3183099 + 0.5
      );

      float starHash = hash21(floor(uv * vec2(430.0, 220.0)));
      float starHashCoarse = hash21(floor(uv * vec2(210.0, 108.0)));
      float stars = step(0.9974, starHash) * smoothstep(0.02, 0.42, vDirection.y);
      stars += step(0.9986, starHashCoarse) * smoothstep(0.08, 0.55, vDirection.y) * 1.35;
      float starBreath = 0.78 + 0.22 * sin(uTime * 1.15 + starHash * 6.28318);
      sky += uStarTint * stars * starBreath * 0.72;

      // Two broad, low-opacity aurora ribbons share one slow wave to keep shader cost small.
      float auroraWave = sin(uv.x * 5.0 + uTime * 0.055);
      float auroraCenterA = 0.735 + auroraWave * 0.018;
      float auroraCenterB = 0.645 + auroraWave * 0.028;
      float auroraA = 1.0 - smoothstep(0.012, 0.052, abs(uv.y - auroraCenterA));
      float auroraB = 1.0 - smoothstep(0.018, 0.070, abs(uv.y - auroraCenterB));
      float auroraFade = smoothstep(0.53, 0.66, uv.y) * (1.0 - smoothstep(0.90, 0.98, uv.y));
      sky += vec3(0.15, 0.48, 0.40) * auroraA * auroraFade * 0.14;
      sky += vec3(0.34, 0.16, 0.32) * auroraB * auroraFade * 0.085;

      gl_FragColor = vec4(sky, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
    }
  `
}));
skyDome.renderOrder = -100;
skyDome.frustumCulled = false;
scene.add(skyDome);

const distantScenery = new THREE.Group();
// Vertex colour gives each distant peak a dark blue foothill, a muted slate shoulder,
// and a cold snow-lit summit instead of a flat white paper-cutout cap.
const mountainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, vertexColors: true });
const snowCapMat = new THREE.MeshStandardMaterial({
  color: 0x91a8b8, emissive: 0x142838, emissiveIntensity: 0.12, roughness: 0.96
});
const mountainBaseColor = new THREE.Color(0x192f42);
const mountainShoulderColor = new THREE.Color(0x3b586d);
const mountainSnowColor = new THREE.Color(0x829eaf);
function applyMountainGradient(geometry, height) {
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const elevation = THREE.MathUtils.clamp(positions.getY(i) / height + 0.5, 0, 1);
    if (elevation < 0.68) {
      color.copy(mountainBaseColor).lerp(mountainShoulderColor, THREE.MathUtils.smoothstep(elevation, 0.04, 0.72));
    } else {
      color.copy(mountainShoulderColor).lerp(mountainSnowColor, THREE.MathUtils.smoothstep(elevation, 0.68, 1));
    }
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
for (let i = 0; i < 9; i++) {
  const x = -17 + i * 4.2, depth = -13 - (i % 3) * 1.8;
  const height = 4.4 + seeded(i + 800) * 3.6;
  const mountainGeometry = new THREE.ConeGeometry(3.4 + seeded(i + 820), height, 7, 5);
  applyMountainGradient(mountainGeometry, height);
  const peak = new THREE.Mesh(mountainGeometry, mountainMat);
  peak.position.set(x, height * 0.42 - 0.2, depth); peak.rotation.y = i * 0.7; distantScenery.add(peak);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35 + seeded(i + 830) * 0.6, height * 0.34, 7, 2), snowCapMat);
  cap.position.set(x, height * 0.80, depth + 0.05); cap.rotation.y = peak.rotation.y; distantScenery.add(cap);
}
// Eight layered fir silhouettes frame the main tree without crowding its outline.
// Instancing keeps trunks, foliage and snow accents to three draw calls.
const groveCanopyGeometry = new THREE.ConeGeometry(1, 1, 7);
const groveCanopyMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
const groveTrunkGeometry = new THREE.CylinderGeometry(0.10, 0.16, 1, 6);
const groveTrunkMaterial = branchMat;
const groveSnowGeometry = new THREE.SphereGeometry(1, 8, 5);
const groveSnowMaterial = new THREE.MeshStandardMaterial({ color: 0xdce8ed, roughness: 1 });
const groveLayout = [
  { x: -16.4, z: -13.8, h: 5.0, tone: 0x102b2a },
  { x: -13.0, z: -16.2, h: 4.2, tone: 0x173432 },
  { x: -9.4, z: -13.0, h: 5.6, tone: 0x1a3a36 },
  { x: -6.4, z: -17.2, h: 3.8, tone: 0x102d2c },
  { x: 7.0, z: -16.8, h: 4.3, tone: 0x173632 },
  { x: 10.0, z: -13.4, h: 5.4, tone: 0x1a3b37 },
  { x: 13.6, z: -16.0, h: 4.5, tone: 0x132f2d },
  { x: 17.0, z: -13.6, h: 5.2, tone: 0x193834 }
];
const groveCanopy = new THREE.InstancedMesh(groveCanopyGeometry, groveCanopyMaterial, groveLayout.length * 3);
const groveTrunks = new THREE.InstancedMesh(groveTrunkGeometry, groveTrunkMaterial, groveLayout.length);
const groveSnow = new THREE.InstancedMesh(groveSnowGeometry, groveSnowMaterial, groveLayout.length * 3);
const groveDummy = new THREE.Object3D();
const groveColor = new THREE.Color();
let canopyIndex = 0;
let snowIndex = 0;
groveLayout.forEach((tree, treeIndex) => {
  const scale = 0.86 + seeded(treeIndex + 950) * 0.28;
  const height = tree.h * scale;
  groveDummy.position.set(tree.x, height * 0.21, tree.z);
  groveDummy.rotation.set(0, treeIndex * 0.41, 0);
  groveDummy.scale.set(1, height * 0.42, 1);
  groveDummy.updateMatrix();
  groveTrunks.setMatrixAt(treeIndex, groveDummy.matrix);

  for (let tier = 0; tier < 3; tier++) {
    const tierRadius = height * (0.34 - tier * 0.075);
    const tierHeight = height * 0.52;
    const tierY = height * (0.30 + tier * 0.22);
    groveDummy.position.set(tree.x, tierY, tree.z);
    groveDummy.rotation.set(0, treeIndex * 0.37 + tier * 0.4, 0);
    groveDummy.scale.set(tierRadius, tierHeight, tierRadius);
    groveDummy.updateMatrix();
    groveCanopy.setMatrixAt(canopyIndex, groveDummy.matrix);
    groveColor.set(tree.tone).multiplyScalar(1 - tier * 0.055);
    groveCanopy.setColorAt(canopyIndex, groveColor);
    canopyIndex++;

    // A restrained flattened snow pillow sits on the camera-facing upper edge of each tier.
    groveDummy.position.set(tree.x, tierY + tierHeight * 0.34, tree.z + tierRadius * 0.16);
    groveDummy.rotation.set(-0.08, treeIndex * 0.37 + tier * 0.4, 0);
    groveDummy.scale.set(tierRadius * 0.62, 0.085 + tier * 0.008, tierRadius * 0.58);
    groveDummy.updateMatrix();
    groveSnow.setMatrixAt(snowIndex++, groveDummy.matrix);
  }
});
groveCanopy.instanceMatrix.needsUpdate = true;
groveTrunks.instanceMatrix.needsUpdate = true;
groveSnow.instanceMatrix.needsUpdate = true;
if (groveCanopy.instanceColor) groveCanopy.instanceColor.needsUpdate = true;
groveCanopy.castShadow = groveCanopy.receiveShadow = false;
groveTrunks.castShadow = groveTrunks.receiveShadow = false;
groveSnow.castShadow = groveSnow.receiveShadow = false;
distantScenery.add(groveTrunks, groveCanopy, groveSnow);
const farRidgeMat = new THREE.MeshStandardMaterial({ color: 0x1d3243, roughness: 1, flatShading: true });
for (let i = 0; i < 13; i++) {
  const x = -24 + i * 4.0, h = 3.0 + seeded(i + 1880) * 3.2;
  const peak = new THREE.Mesh(new THREE.ConeGeometry(3.2 + seeded(i + 1890), h, 6), farRidgeMat);
  peak.position.set(x, h * 0.38 - 0.35, -27 - (i % 3) * 1.4); peak.rotation.y = i * 0.51; distantScenery.add(peak);
}
scene.add(distantScenery);
distantScenery.position.z = -5.5;

const foregroundScenery = new THREE.Group();
const driftMat = new THREE.MeshStandardMaterial({ color: 0xe1e8e8, roughness: 1 });
for (let i = 0; i < 12; i++) {
  const drift = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), driftMat);
  drift.scale.set(1.3 + seeded(i + 1000) * 1.8, 0.18 + seeded(i + 1010) * 0.16, 0.8 + seeded(i + 1020));
  const a = i / 12 * Math.PI * 2;
  drift.position.set(Math.cos(a) * (6.2 + seeded(i + 1030)), -0.08, Math.sin(a) * (6.2 + seeded(i + 1040)));
  foregroundScenery.add(drift);
}
const lanternMat = new THREE.MeshStandardMaterial({ color: 0x382f29, metalness: 0.45, roughness: 0.5 });
const lanternGlass = new THREE.MeshBasicMaterial({ color: 0xffbd68 });
for (const [x,z] of [[-5.2,2.8],[5.4,2.2],[-6.4,-2.4],[6.8,-3.5]]) {
  const post = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.08,1.65,8), lanternMat); pole.position.y = 0.82; post.add(pole);
  const caseBox = new THREE.Mesh(new THREE.BoxGeometry(0.34,0.48,0.34), lanternMat); caseBox.position.y = 1.72; post.add(caseBox);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(0.23,0.34,0.23), lanternGlass); glow.position.y = 1.72; post.add(glow);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28,0.20,4), lanternMat); cap.position.y = 2.06; cap.rotation.y = Math.PI/4; post.add(cap);
  const light = new THREE.PointLight(0xffb65f, 7, 5, 2); light.position.y = 1.75; post.add(light);
  post.position.set(x,0,z); addGroundContactShadow(foregroundScenery, x, z, 1.15, 0.92, 0.34); foregroundScenery.add(post);
}
scene.add(foregroundScenery);
foregroundScenery.position.z = -1.8;
const pathPoints = [new THREE.Vector3(0,-0.055,15),new THREE.Vector3(-1.2,-0.05,12),new THREE.Vector3(-0.6,-0.05,9),new THREE.Vector3(0.5,-0.05,7)];
const path = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pathPoints),40,1.05,8,false),new THREE.MeshStandardMaterial({ color:0xb8c3c4,roughness:1 }));
scene.add(path);

const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.34,1.15,0.38), new THREE.MeshStandardMaterial({ color:0x51443e,roughness:1 }));
chimney.position.set(-6.75,2.42,-5.65); hutGroup.add(chimney);
const door = new THREE.Mesh(new THREE.PlaneGeometry(0.48,0.86), new THREE.MeshStandardMaterial({ color:0x2a2927,roughness:1 }));
door.position.set(-7.5,0.48,-4.575); hutGroup.add(door);
const porchLight = new THREE.PointLight(0xffb969,18,6,2); porchLight.position.set(-7.5,2.0,-4.3); hutGroup.add(porchLight);
const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(1.86,0.18,4),snowCapMat);
roofSnow.position.set(-7.5,2.63,-5.5); roofSnow.rotation.y=Math.PI/4; hutGroup.add(roofSnow);

const squareScenery = new THREE.Group();
const squareMat = new THREE.MeshStandardMaterial({ color:0x46515a,roughness:0.9 });
for (let i=0;i<8;i++) {
  const x=-12+i*3.4;
  const pillar=new THREE.Mesh(new THREE.CylinderGeometry(0.10,0.13,3.0,8),squareMat); pillar.position.set(x,1.5,-14.5); squareScenery.add(pillar);
  const orb=new THREE.Mesh(new THREE.SphereGeometry(0.22,12,10),new THREE.MeshBasicMaterial({color:i%2?0xffd18a:0xc4e5ff}));
  orb.position.set(x,3.12,-14.5); squareScenery.add(orb);
  const lamp=new THREE.PointLight(i%2?0xffc16d:0x9bcfff,8,5,2); lamp.position.copy(orb.position); squareScenery.add(lamp);
}
scene.add(squareScenery); squareScenery.visible=false;

// Theme-specific background layers stay well behind or to the sides of the hero tree.
const forestDetails = new THREE.Group();
for (let i = 0; i < 18; i++) {
  const x = -16 + i * 1.9;
  const y = 5.8 + seeded(i + 1500) * 2.8;
  const starGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.035 + seeded(i + 1510) * 0.025, 8, 8),
    new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffd28a : 0xb7d8ed })
  );
  starGlow.position.set(x, y, -18 - seeded(i + 1520) * 2);
  forestDetails.add(starGlow);
}
// Snow-night forest atmosphere: moon, layered aurora ribbons and a distant ridge of lights.
const forestMoon = new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 24), new THREE.MeshBasicMaterial({ color: 0xdce9ef }));
forestMoon.position.set(10.5, 10.8, -21);
forestDetails.add(forestMoon);
const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(1.48, 32, 24), new THREE.MeshBasicMaterial({
  color: 0x8db6c7, transparent: true, opacity: 0.10, side: THREE.BackSide
}));
moonHalo.position.copy(forestMoon.position);
forestDetails.add(moonHalo);
for (let band = 0; band < 3; band++) {
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    points.push(new THREE.Vector3(
      -17 + t * 34,
      8.2 + Math.sin(t * Math.PI * 2.2 + band * 0.85) * (0.55 + band * 0.12) + band * 0.62,
      -20 - band * 0.45
    ));
  }
  const aurora = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 90, 0.075 + band * 0.018, 8, false),
    new THREE.MeshBasicMaterial({
      color: [0x4e9b91, 0x5687a4, 0x8b79ad][band],
      transparent: true, opacity: 0.22 - band * 0.035,
      blending: THREE.AdditiveBlending
    })
  );
  forestDetails.add(aurora);
}
scene.add(forestDetails);

const cabinDetails = new THREE.Group();
for (let i = 0; i < 3; i++) {
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0x684a35, roughness: 1 }));
  stack.rotation.z = Math.PI / 2; stack.position.set(-10.2 + i * 0.25, 0.18 + i * 0.16, -7.2 - i * 0.18); cabinDetails.add(stack);
}
for (let i = 0; i < 9; i++) {
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffc46d : 0xffe6b0 }));
  bulb.position.set(-10 + i * 0.62, 3.7 + Math.sin(i / 8 * Math.PI) * 0.7, -8.2);
  cabinDetails.add(bulb);
}
const cabinString = new THREE.Mesh(new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(Array.from({length: 9}, (_, i) => new THREE.Vector3(-10 + i * 0.62, 3.9 + Math.sin(i / 8 * Math.PI) * 0.7, -8.2))),
  48, 0.018, 5, false
), new THREE.MeshStandardMaterial({ color: 0x8b6b45, roughness: 0.8 }));
cabinDetails.add(cabinString);
// A small alpine hamlet gives this theme a readable place, not just isolated props.
function addVillageHouse(x, z, scale, wallColor, roofColor) {
  const house = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.55, 1.75), new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.96 }));
  wall.position.y = 0.82; house.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.78, 1.25, 4), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.92 }));
  roof.position.y = 2.12; roof.rotation.y = Math.PI / 4; house.add(roof);
  const snowRoof = new THREE.Mesh(new THREE.ConeGeometry(1.82, 0.16, 4), new THREE.MeshStandardMaterial({ color: 0xe5e8e4, roughness: 1 }));
  snowRoof.position.y = 2.78; snowRoof.rotation.y = Math.PI / 4; house.add(snowRoof);
  for (const wx of [-0.58, 0.58]) {
    const window = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshBasicMaterial({ color: 0xffc36f }));
    window.position.set(wx, 0.98, 0.89); house.add(window);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.045), new THREE.MeshStandardMaterial({ color: 0x392c25, roughness: 0.8 }));
    frame.position.set(wx, 0.98, 0.87); house.add(frame);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.82), new THREE.MeshStandardMaterial({ color: 0x332820 }));
  door.position.set(0, 0.42, 0.89); house.add(door);
  const glow = new THREE.PointLight(0xffb969, 9, 5, 2); glow.position.set(0, 1.4, 1.1); house.add(glow);
  house.position.set(x, 0, z); house.scale.setScalar(scale); addGroundContactShadow(house, 0, 0, 2.7, 2.1, 0.42); cabinDetails.add(house);
}
addVillageHouse(-11.2, -12.5, 1.05, 0x654b3b, 0x3c3432);
addVillageHouse(10.8, -13.5, 0.88, 0x594337, 0x35434a);
addVillageHouse(-14.2, -17.2, 0.72, 0x66503e, 0x493c37);
for (const x of [-12.2, -9.8, 9.7, 12.0]) {
  const pine = new THREE.Group();
  for (let tier = 0; tier < 4; tier++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.85 - tier * 0.13, 1.5, 7), new THREE.MeshStandardMaterial({ color: tier % 2 ? 0x254a3d : 0x1b3b34, roughness: 1 }));
    cone.position.y = 0.9 + tier * 0.68; pine.add(cone);
  }
  pine.position.set(x, 0, -10.5 - (Math.abs(x) % 2));
  cabinDetails.add(pine);
}
scene.add(cabinDetails); cabinDetails.visible = false;

const marketScenery = new THREE.Group();
for (const x of [-10.5, 10.5]) {
  const stall = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 1.5), new THREE.MeshStandardMaterial({ color: 0x574239, roughness: 0.95 }));
  counter.position.y = 0.58; stall.add(counter);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.0, 4), new THREE.MeshStandardMaterial({ color: x < 0 ? 0x8e3d36 : 0x31584d, roughness: 0.9 }));
  canopy.position.y = 1.7; canopy.rotation.y = Math.PI / 4; stall.add(canopy);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.55), new THREE.MeshStandardMaterial({ color: 0xd4b77d, roughness: 0.8 }));
  awning.position.y = 1.15; stall.add(awning);
  stall.position.set(x, 0, -12.5); addGroundContactShadow(stall, 0, 0, 3.4, 2.2, 0.42); marketScenery.add(stall);
}
// A recognizable market entrance arch frames the distant square without crossing the tree silhouette.
const archMat = new THREE.MeshStandardMaterial({ color: 0x684b36, roughness: 0.82 });
const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.4, 0.34), archMat);
archLeft.position.set(-13.2, 2.7, -19); marketScenery.add(archLeft);
const archRight = archLeft.clone(); archRight.position.x = 13.2; marketScenery.add(archRight);
const archTop = new THREE.Mesh(new THREE.BoxGeometry(26.7, 0.34, 0.38), archMat);
archTop.position.set(0, 5.35, -19); marketScenery.add(archTop);
for (let i = 0; i < 23; i++) {
  const t = i / 22;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshBasicMaterial({
    color: i % 3 === 0 ? 0xffd17e : (i % 3 === 1 ? 0xffe8c1 : 0xc1dfff)
  }));
  bulb.position.set(-12.7 + t * 25.4, 5.12 - Math.sin(t * Math.PI) * 0.85, -18.72);
  marketScenery.add(bulb);
}
for (let i = 0; i < 6; i++) {
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.10, 8, 20), new THREE.MeshStandardMaterial({ color: 0x28543d, roughness: 0.9 }));
  wreath.position.set(-11 + i * 4.4, 3.8 + (i % 2) * 0.45, -18.7);
  wreath.rotation.y = Math.PI / 2; marketScenery.add(wreath);
  const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: 0xb84c3d, metalness: 0.25, roughness: 0.45 }));
  bow.position.set(wreath.position.x, wreath.position.y - 0.48, -18.65); marketScenery.add(bow);
}
scene.add(marketScenery); marketScenery.visible = false;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const envelopeItems = [];
let hoveredEnvelope = null;
const envelopeColors = [0x9f3e36, 0xc6a064, 0x315b50, 0x7c6688, 0xb7a17b];
function makeLetterTexture(titleText, bodyText) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4ead7'; ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#c9b99b'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, 464, 592);
  ctx.fillStyle = '#9b493e'; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(titleText, 256, 112);
  ctx.strokeStyle = '#c7ae83'; ctx.beginPath(); ctx.moveTo(90, 145); ctx.lineTo(422, 145); ctx.stroke();
  ctx.fillStyle = '#51483d'; ctx.font = '23px Georgia, serif'; ctx.textAlign = 'left';
  const chars = [...String(bodyText || '')];
  const displayBody = chars.slice(0, 96).join('') + (chars.length > 96 ? '…' : '');
  let line = '', y = 220;
  for (const ch of displayBody) {
    if (ctx.measureText(line + ch).width > 320) {
      ctx.fillText(line, 92, y);
      line = ch;
      y += 38;
    } else line += ch;
  }
  if (line && y <= 520) ctx.fillText(line, 92, y);
  ctx.fillStyle = '#a27b50'; ctx.font = 'italic 22px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('Merry Christmas', 256, 550);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}
function makeFold(points, material, z) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.position.z = z; mesh.material.side = THREE.DoubleSide; return mesh;
}
// Stable branch-slot mapping: the first five positions remain on the camera-facing
// shell; later slots are distributed around the remaining crown.
const viewDir = new THREE.Vector3(camera.position.x, 0, camera.position.z).normalize();
const viewAngle = Math.atan2(viewDir.z, viewDir.x);
const envelopeTierTargets = [1, 2.8, 4.6, 6.4, 8.5];
const envelopeAngleOffsets = [-0.68, -0.34, 0, 0.34, 0.68];
const envelopeAnchors = [];
const envelopeSurfaceOffsets = [];
const availableEnvelopeAnchors = branchTipAnchors.filter(anchor => anchor.kind === 'primary' && anchor.tier > 0);
const envelopeVisibilityRay = new THREE.Raycaster();
function envelopeAnchorVisible(anchor, scale, radialOffset) {
  const normal = crownSurfaceNormal(anchor.position.y, anchor.radial);
  const center = anchor.position.clone().add(normal.multiplyScalar(radialOffset));
  center.y -= 0.72 * scale;
  const faceDir = anchor.radial.dot(viewDir) > 0.45 ? viewDir : anchor.radial;
  const horizontal = new THREE.Vector3(faceDir.z, 0, -faceDir.x).normalize();
  treeGroup.updateMatrixWorld(true);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  let blocked = 0;
  // Nine samples approximate the visible paper face; at most two may be occluded.
  for (const y of [-0.25, 0, 0.25]) {
    for (const x of [-0.34, 0, 0.34]) {
      const localPoint = center.clone()
        .add(horizontal.clone().multiplyScalar(x * scale))
        .add(new THREE.Vector3(0, y * scale, 0));
      const worldPoint = treeGroup.localToWorld(localPoint);
      const ray = worldPoint.clone().sub(origin);
      const distance = ray.length();
      envelopeVisibilityRay.set(origin, ray.normalize());
      envelopeVisibilityRay.near = 0.05;
      envelopeVisibilityRay.far = Math.max(0.05, distance - 0.16);
      if (envelopeVisibilityRay.intersectObject(branchMesh, false).length) blocked++;
    }
  }
  return blocked <= 2;
}
function envelopeScaleForTier(tier) {
  return THREE.MathUtils.clamp(0.98 - (tier / 9) * 0.34, 0.62, 0.98);
}
const selectedEnvelopeAnchors = [];
for (let slot = 0; slot < 24; slot++) {
  const targetTier = slot < 5 ? envelopeTierTargets[slot] : 1 + ((slot * 5) % 9);
  const targetAngle = slot < 5
    ? viewAngle + envelopeAngleOffsets[slot]
    : viewAngle + ((slot - 4) / 19) * Math.PI * 2;
  const candidates = availableEnvelopeAnchors.map(anchor => {
    const delta = Math.atan2(Math.sin(anchor.angle - targetAngle), Math.cos(anchor.angle - targetAngle));
    const facing = anchor.radial.dot(viewDir);
    const scale = envelopeScaleForTier(anchor.tier);
    const normal = crownSurfaceNormal(anchor.position.y, anchor.radial);
    const surfacePoint = anchor.position.clone().add(normal.multiplyScalar(0.84 + (1 - scale) * 0.08));
    surfacePoint.y -= 0.72 * scale;
    const spacingPenalty = selectedEnvelopeAnchors.reduce((penalty, prior) => {
      const dy = Math.abs(prior.point.y - surfacePoint.y);
      const angular = Math.abs(Math.atan2(Math.sin(prior.anchor.angle - anchor.angle), Math.cos(prior.anchor.angle - anchor.angle)));
      return penalty + (dy < 0.8 && angular < 0.42 ? 4 : 0);
    }, 0);
    const score = (slot < 5
      ? Math.abs(anchor.tier - targetTier) * 1.15 + Math.abs(delta) * 2.4 + (1 - facing) * 2.2
      : Math.abs(anchor.tier - targetTier) * 0.72 + Math.abs(delta) * 0.9 + (1 - Math.abs(facing)) * 0.12)
      + spacingPenalty;
    return { anchor, score, facing, scale, point: surfacePoint, radialOffset: 0.84 + (1 - scale) * 0.08 };
  }).filter(entry => slot >= 5 || entry.facing > 0.45).sort((a, b) => a.score - b.score);
  let chosenEntry = null;
  const spacingAllows = entry => !selectedEnvelopeAnchors.some(prior => {
    const dy = Math.abs(prior.point.y - entry.point.y);
    const angular = Math.abs(Math.atan2(Math.sin(prior.anchor.angle - entry.anchor.angle), Math.cos(prior.anchor.angle - entry.anchor.angle)));
    return dy < 0.62 && angular < 0.30;
  });
  for (const offset of [0.84, 1.08, 1.34, 1.58]) {
    chosenEntry = candidates.find(entry => spacingAllows(entry) && (
      slot >= 5 || envelopeAnchorVisible(entry.anchor, entry.scale, offset)
    ));
    if (chosenEntry) { chosenEntry.radialOffset = offset; break; }
  }
  if (!chosenEntry) {
    chosenEntry = candidates.find(spacingAllows) || candidates[0];
    // Last-resort placement prioritizes an unobstructed front face over compact spacing.
    if (chosenEntry && slot < 5) chosenEntry.radialOffset = 1.58;
  }
  if (!chosenEntry) break;
  envelopeAnchors[slot] = chosenEntry.anchor;
  envelopeSurfaceOffsets[slot] = chosenEntry.radialOffset;
  selectedEnvelopeAnchors.push(chosenEntry);
  availableEnvelopeAnchors.splice(availableEnvelopeAnchors.indexOf(chosenEntry.anchor), 1);
}

const debugGroup = new THREE.Group(); debugGroup.visible = false; treeGroup.add(debugGroup);
if (new URLSearchParams(window.location.search).get('debug') === '1') {
 const markerGeometry = new THREE.SphereGeometry(0.075,10,8);
 for (let slot=0;slot<envelopeAnchors.length;slot++){const anchor=envelopeAnchors[slot];if(!anchor)continue;const marker=new THREE.Mesh(markerGeometry,new THREE.MeshBasicMaterial({color:slot<5?0xff6b5f:0x75c9ff}));marker.position.copy(anchor.position).add(crownSurfaceNormal(anchor.position.y,anchor.radial).multiplyScalar(envelopeSurfaceOffsets[slot]??1));marker.position.y-=0.72*envelopeScaleForTier(anchor.tier);debugGroup.add(marker);}
 const toggle=document.createElement('button');toggle.type='button';toggle.className='debug-toggle';toggle.textContent='显示测试标记';toggle.addEventListener('click',()=>{debugGroup.visible=!debugGroup.visible;toggle.textContent=debugGroup.visible?'隐藏测试标记':'显示测试标记';});document.querySelector('#app').append(toggle);
}

const envelopeStyleColors = {
  'classic-red': 0x9f3e36,
  champagne: 0xc6a064,
  pine: 0x315b50,
  plum: 0x7c6688,
  kraft: 0xb7a17b
};
function createEnvelope(data) {
  const slot = Number(data.branchSlot);
  const anchor = envelopeAnchors[slot];
  if (!anchor || envelopeItems.some(item => item.index === slot)) return null;

  // Keep the complete envelope outside the foliage shell, with its face normal
  // directed toward the camera for the initial front five.
  const scale = envelopeScaleForTier(anchor.tier);
  const faceDir = slot < 5 ? viewDir.clone() : anchor.radial.clone();
  const outward = crownSurfaceNormal(anchor.position.y, anchor.radial);
  const group = new THREE.Group();
  const surfaceOffset = envelopeSurfaceOffsets[slot] ?? (0.84 + (1 - scale) * 0.08);
  group.position.copy(anchor.position).add(outward.clone().multiplyScalar(surfaceOffset));
  group.position.y -= 0.72 * scale;
  group.scale.setScalar(scale);
  group.renderOrder = 5;
  const faceRotation = Math.atan2(faceDir.x, faceDir.z);
  group.rotation.y = faceRotation;

  // Convert the actual branch tip into envelope-local coordinates: the cord
  // begins at this point, making the branch the visible load-bearing support.
  const branchTie = anchor.position.clone().sub(group.position).divideScalar(scale);
  branchTie.applyAxisAngle(new THREE.Vector3(0, 1, 0), -faceRotation);
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xa52e35, roughness: 0.72, metalness: 0.015 });
  const cordPoints = [
    branchTie.clone(),
    branchTie.clone().lerp(new THREE.Vector3(0.02, 0.62, -0.58), 0.34).add(new THREE.Vector3(0.015, -0.012, 0.025)),
    new THREE.Vector3(0.018, 0.54, -0.34),
    new THREE.Vector3(-0.012, 0.43, -0.12),
    new THREE.Vector3(0, 0.365, 0.055)
  ];
  const cordCurve = new THREE.CatmullRomCurve3(cordPoints, false, 'centripetal', 0.45);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 42, 0.009, 7, false), cordMat);
  cord.castShadow = true;
  group.add(cord);

  // Small loop and knot wrap the red cord around the real branch tip.
  const loopPoints = [];
  for (let i = 0; i <= 24; i++) {
    const a = i / 24 * Math.PI * 2;
    loopPoints.push(new THREE.Vector3(
      branchTie.x + Math.cos(a) * 0.042,
      branchTie.y + Math.sin(a) * 0.027,
      branchTie.z + Math.sin(a) * 0.018
    ));
  }
  const branchLoop = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPoints), 36, 0.007, 6, false),
    cordMat
  );
  branchLoop.castShadow = true;
  group.add(branchLoop);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), cordMat);
  knot.position.copy(branchTie);
  knot.castShadow = true;
  group.add(knot);

  // Thin paper: crisp silhouette, restrained humidity buckling and a slight
  // pull at the top edge where the cord transfers the envelope's weight.
  const envelopeMat = new THREE.MeshPhysicalMaterial({
    color: envelopeStyleColors[data.envelopeStyle] || envelopeStyleColors['classic-red'],
    roughness: 0.82, metalness: 0, side: THREE.DoubleSide,
    emissive: 0x4c3014, emissiveIntensity: 0,
    sheen: 0.22, sheenRoughness: 0.82, clearcoat: 0.04
  });
  const paperGeometry = new THREE.PlaneGeometry(0.94, 0.70, 18, 14);
  const paperPositions = paperGeometry.attributes.position;
  for (let i = 0; i < paperPositions.count; i++) {
    const x = paperPositions.getX(i);
    const y = paperPositions.getY(i);
    const nx = x / 0.47;
    const ny = (0.35 - y) / 0.70;
    const edgeCurl = Math.pow(Math.abs(nx), 2.5) * 0.026;
    const bottomTurn = Math.max(0, ny) * (0.018 + 0.018 * Math.abs(nx));
    const humidityWave = Math.sin(nx * Math.PI * 2.1 + ny * 1.3) * 0.0045;
    const topTension = Math.max(0, (y - 0.25) / 0.10) * (1 - Math.abs(nx)) * 0.018;
    paperPositions.setZ(i, 0.012 + edgeCurl + bottomTurn + humidityWave + topTension);
    paperPositions.setY(i, y + topTension - bottomTurn * 0.18);
  }
  paperGeometry.computeVertexNormals();
  const paper = new THREE.Mesh(paperGeometry, envelopeMat);
  paper.castShadow = true;
  paper.receiveShadow = true;
  group.add(paper);

  // Fine perimeter edges provide a paper-thin side wall, not a cardboard slab.
  const edgeMat = new THREE.MeshStandardMaterial({
    color: envelopeStyleColors[data.envelopeStyle] || envelopeStyleColors['classic-red'],
    roughness: 0.9, side: THREE.DoubleSide
  });
  const edgeCurves = [
    [[-0.47,-0.34,0.004],[-0.24,-0.355,0.008],[0,-0.36,0.01],[0.24,-0.355,0.008],[0.47,-0.34,0.004]],
    [[-0.47,0.34,0.004],[-0.24,0.35,0.008],[0,0.355,0.01],[0.24,0.35,0.008],[0.47,0.34,0.004]]
  ];
  edgeCurves.forEach(points => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const edge = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.0045, 5, false), edgeMat);
    edge.castShadow = true;
    group.add(edge);
  });

  const makeFold = (points, material, z) => {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
    mesh.position.z = z;
    mesh.material.side = THREE.DoubleSide;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  group.add(
    makeFold([[-0.47,0.32],[0,0.015],[-0.47,-0.32]], envelopeMat, 0.026),
    makeFold([[0.47,0.32],[0,-0.015],[0.47,-0.32]], envelopeMat, 0.027),
    makeFold([[-0.47,-0.32],[0,-0.045],[0.47,-0.32]], envelopeMat, 0.031)
  );

  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.35, 0.038);
  flapPivot.add(makeFold([[-0.47,0],[0.47,0],[0,-0.34]], envelopeMat, 0));
  group.add(flapPivot);

  // The wooden pinch clip grips the top paper edge; the cord ends at its eyelet.
  const clip = new THREE.Group();
  clip.position.set(0, 0.355, 0.052);
  const clipWood = new THREE.MeshStandardMaterial({ color: 0x9b7048, roughness: 0.78 });
  const clipBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.052), clipWood);
  clipBody.castShadow = true;
  clip.add(clipBody);
  const clipJaw = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.012, 0.06), new THREE.MeshStandardMaterial({ color: 0xc49a68, roughness: 0.72 }));
  clipJaw.position.y = -0.027;
  clip.add(clipJaw);
  const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0045, 6, 14), new THREE.MeshStandardMaterial({ color: 0xc79a60, metalness: 0.42, roughness: 0.32 }));
  eyelet.position.set(0, 0.027, 0.025);
  clip.add(eyelet);
  group.add(clip);

  // Raised wax seal with rounded wax body, gloss and embossed relief.
  const waxMat = new THREE.MeshPhysicalMaterial({
    color: 0x8e2927, roughness: 0.3, metalness: 0.015,
    clearcoat: 0.62, clearcoatRoughness: 0.22
  });
  const seal = new THREE.Group();
  seal.position.set(0, 0.005, 0.068);
  const waxDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.079, 0.034, 28), waxMat);
  waxDisc.rotation.x = Math.PI / 2;
  waxDisc.castShadow = true;
  seal.add(waxDisc);
  const waxHighlight = new THREE.Mesh(new THREE.SphereGeometry(0.058, 20, 14), waxMat);
  waxHighlight.scale.set(1, 0.84, 0.34);
  waxHighlight.position.set(-0.018, 0.022, 0.022);
  waxHighlight.castShadow = true;
  seal.add(waxHighlight);
  const waxStamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 1), new THREE.MeshStandardMaterial({
    color: 0xc66a55, roughness: 0.28, metalness: 0.015
  }));
  waxStamp.position.z = 0.044;
  waxStamp.scale.set(0.72, 1.05, 0.36);
  waxStamp.castShadow = true;
  seal.add(waxStamp);
  group.add(seal);

  // Only a few fine needle tips touch the two upper paper corners.
  const foregroundTwigMat = new THREE.MeshStandardMaterial({ color: 0x493b2b, roughness: 1 });
  const addCornerNeedles = (side, seed) => {
    const points = side < 0
      ? [[-0.60,0.40,0.12],[-0.49,0.36,0.16],[-0.39,0.31,0.18]]
      : [[0.60,0.40,0.12],[0.49,0.36,0.16],[0.39,0.31,0.18]];
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const twig = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.006, 5, false), foregroundTwigMat);
    twig.castShadow = true;
    twig.userData.blocksEnvelopeHit = true;
    group.add(twig);
    for (let n = 0; n < 5; n++) {
      const t = 0.18 + n * 0.15;
      const center = curve.getPoint(t);
      const dir = new THREE.Vector3(side * 0.72, -0.36 + seeded(seed + n) * 0.16, 0.48).normalize();
      const needle = new THREE.Mesh(needleGeo, needleMats[(n + 1) % 3]);
      needle.position.copy(center).add(dir.clone().multiplyScalar(0.045));
      needle.quaternion.setFromUnitVectors(axisY, dir);
      needle.scale.set(0.34, 0.38 + seeded(seed + n) * 0.12, 0.34);
      needle.castShadow = true;
      needle.userData.blocksEnvelopeHit = true;
      group.add(needle);
    }
  };
  addCornerNeedles(-1, slot * 19 + 3);
  addCornerNeedles(1, slot * 23 + 7);

  const letterMat = new THREE.MeshStandardMaterial({
    map: makeLetterTexture(data.senderName || '一封祝福', data.content || '这封信还没有向你开放拆阅。'),
    roughness: 0.98, side: THREE.DoubleSide
  });
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 1.62, 4, 4), letterMat);
  letter.position.set(0, -0.18, 0.115);
  letter.visible = false;
  group.add(letter);

  // A slim backing sheet gives the silhouette a real reverse face.
  const backing = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.70, 12, 10), envelopeMat);
  backing.position.z = -0.012;
  backing.castShadow = true;
  backing.receiveShadow = true;
  group.add(backing);

  group.traverse(node => {
    if (node.isMesh) node.renderOrder = node.userData.blocksEnvelopeHit ? 6 : 5;
  });
  treeGroup.add(group);
  const item = { group, flapPivot, letter, seal, hoverMaterial: envelopeMat, index: slot, data, opened: false, openProgress: 0, baseScale: scale, hover: 0, clickPulse: 0 };
  envelopeItems.push(item);
  return item;
}
function setEnvelopeData(wishes = []) {
  for (const item of envelopeItems) treeGroup.remove(item.group);
  envelopeItems.length = 0;
  wishes.slice().sort((a, b) => Number(a.branchSlot) - Number(b.branchSlot)).forEach(createEnvelope);
}

let selected = null;
let isClosing = false;
let overviewCameraPosition = camera.position.clone();
let overviewCameraTarget = controls.target.clone();
let overviewTreeRotation = treePivot.rotation.y;
let overviewCameraVerticalShift = 0;
let treeRotationSpeed = 0.12;
const rotationControl = document.querySelector('#rotation-speed');
const rotationValue = document.querySelector('#rotation-value');
rotationControl.addEventListener('input', () => {
  treeRotationSpeed = Number(rotationControl.value);
  rotationValue.textContent = `${treeRotationSpeed.toFixed(2)}×`;
});
const panel = document.querySelector('#wish-panel');
const title = document.querySelector('#wish-title');
const message = document.querySelector('#wish-message');
const wishSender = document.querySelector('#wish-sender');
const backButton = document.querySelector('#back-button');
const intro = document.querySelector('#intro');

function selectEnvelope(item) {
  const data = item.data || {};
  if (!data.content) {
    showToast('这封信需要由有权限的人拆阅。');
    return;
  }
  selected = item;
  title.textContent = data.senderName || '一封祝福';
  message.textContent = data.content;
  wishSender.textContent = data.senderName ? '来自 ' + data.senderName : '';
  markWishRead(item);
  panel.hidden = false; backButton.hidden = true; intro.hidden = true;
  overviewCameraPosition.copy(camera.position);
  overviewCameraTarget.copy(controls.target);
  overviewTreeRotation = treePivot.rotation.y;
  overviewCameraVerticalShift = item.group.position.y - overviewCameraTarget.y;
  controls.enabled = false;
  isClosing = false;
  item.opened = true;
  item.letter.visible = true;

  // Rotate the tree until this envelope's fixed local front (+Z) faces the camera.
  // The envelope itself never billboards toward the camera; its orientation belongs to the tree.
  const cameraDirection = overviewCameraPosition.clone().sub(overviewCameraTarget);
  cameraDirection.y = 0;
  const cameraYaw = Math.atan2(cameraDirection.x, cameraDirection.z);
  const targetRotation = cameraYaw - item.group.rotation.y;
  const rotationDelta = Math.atan2(
    Math.sin(targetRotation - treePivot.rotation.y),
    Math.cos(targetRotation - treePivot.rotation.y)
  );
  // Keep the tree upright: pan the camera vertically so the selected envelope moves to screen center.
  // Move camera and target by the same amount to avoid introducing any tilt.
  const verticalPan = new THREE.Vector3(0, overviewCameraVerticalShift, 0);
  const targetPosition = overviewCameraTarget.clone().add(verticalPan).add(
    overviewCameraPosition.clone().sub(overviewCameraTarget).multiplyScalar(0.62)
  );
  const readingTarget = overviewCameraTarget.clone().add(verticalPan);
  animateScene(targetPosition, readingTarget, treePivot.rotation.y + rotationDelta, 1250);
}
function closeEnvelope() {
  if (!selected) return;
  selected.opened = false;
  selected.letter.visible = false;
  selected = null;
  panel.hidden = true; backButton.hidden = true; intro.hidden = false;
  // Reverse the same two movements together: zoom out and restore the original tree heading.
  isClosing = true;
  controls.enabled = false;
  const rotationDelta = Math.atan2(
    Math.sin(overviewTreeRotation - treePivot.rotation.y),
    Math.cos(overviewTreeRotation - treePivot.rotation.y)
  );
  animateScene(overviewCameraPosition.clone(), overviewCameraTarget.clone(), treePivot.rotation.y + rotationDelta, 1250);
}
backButton.addEventListener('click', closeEnvelope);
function hitEnvelope(event, item = null) {
  if (!envelopeItems.length) return [];
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  treeGroup.updateMatrixWorld(true);
  // Envelopes sit on the outer foliage shell. Raycast only their own meshes:
  // traversing the full tree here would test hundreds of thousands of needle instances
  // on every pointer move, even though those needles cannot cover the paper faces.
  const targets = item ? [item.group] : envelopeItems.map(entry => entry.group);
  const hits = raycaster.intersectObjects(targets, true);
  const nearest = hits.find(hit => hit.object.visible && hit.object.material?.visible !== false);
  if (!nearest || nearest.object.userData.blocksEnvelopeHit) return [];
  return [nearest];
}
let treeDrag = null;
const finishTreeDrag = (event) => {
  if (!treeDrag || (event && event.pointerId !== treeDrag.pointerId)) return;
  treeDrag = null;
  renderer.domElement.style.cursor = 'grab';
};
renderer.domElement.addEventListener('pointermove', (event) => {
  if (!treeDrag || event.pointerId !== treeDrag.pointerId) return;
  const deltaX = event.clientX - treeDrag.startX;
  if (Math.abs(deltaX) > 3) treeDrag.moved = true;
  if (treeDrag.moved) treePivot.rotation.y = treeDrag.startRotation + deltaX * 0.008;
});
renderer.domElement.addEventListener('pointerup', finishTreeDrag);
renderer.domElement.addEventListener('pointercancel', finishTreeDrag);
renderer.domElement.addEventListener('lostpointercapture', finishTreeDrag);
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (selected) {
    // Clicking anywhere outside the open envelope dismisses the letter and returns to the tree.
    if (!hitEnvelope(event, selected).length) closeEnvelope();
    return;
  }
  if (event.button !== 0) return;
  const hits = hitEnvelope(event);
  if (hits.length) {
    let node = hits[0].object;
    const item = envelopeItems.find(entry => {
      let current = node;
      while (current) { if (current === entry.group) return true; current = current.parent; }
      return false;
    });
    if (item) { item.clickPulse = 1; selectEnvelope(item); }
    return;
  }
  // Empty-space drags rotate only the tree; the camera and world backdrop stay put.
  treeDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startRotation: treePivot.rotation.y,
    moved: false
  };
  renderer.domElement.setPointerCapture?.(event.pointerId);
  renderer.domElement.style.cursor = 'grabbing';
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (treeDrag) return;
  if (selected) { hoveredEnvelope = null; renderer.domElement.style.cursor = 'default'; return; }
  const hits = hitEnvelope(event);
  if (hits.length) { let node=hits[0].object; hoveredEnvelope=envelopeItems.find(entry=>{let current=node;while(current){if(current===entry.group)return true;current=current.parent;}return false;})||null; }
  else hoveredEnvelope=null;
  renderer.domElement.style.cursor = hoveredEnvelope ? 'pointer' : 'grab';
});
renderer.domElement.addEventListener('pointerleave',()=>{hoveredEnvelope=null;if(!treeDrag)renderer.domElement.style.cursor='grab';});
// Any click outside the 3D canvas (including the reading panel) dismisses the letter.
document.addEventListener('pointerdown', (event) => {
  if (selected && event.target !== renderer.domElement) closeEnvelope();
});

let cameraTween = null;
function animateScene(position, target, treeRotation, duration) {
  cameraTween = {
    start: performance.now(),
    duration,
    from: camera.position.clone(),
    to: position,
    fromTarget: controls.target.clone(),
    toTarget: target,
    fromTreeRotation: treePivot.rotation.y,
    toTreeRotation: treeRotation
  };
}


const environmentButtons = [...document.querySelectorAll('.scene-button')];
function setEnvironment(name) {
  environmentButtons.forEach(button => button.classList.toggle('active', button.dataset.scene === name));
  // The illustrated landscape is the shared 2D backdrop for this first integration pass.
  // Keep all legacy procedural environment meshes hidden; the WebGL layer is reserved for the tree and snowfall.
  hutGroup.visible = false;
  skyDome.visible = false;
  distantScenery.visible = false;
  foregroundScenery.visible = false;
  path.visible = false;
  forestDetails.visible = false;
  cabinDetails.visible = false;
  marketScenery.visible = false;
  squareScenery.visible = false;
  ground.visible = false;
  rootSnow.visible = false;
  contactShadow.visible = false;
  warm.intensity = name === 'cabin' ? 72 : name === 'square' ? 58 : 52;
}

environmentButtons.forEach(button => button.addEventListener('click', () => setEnvironment(button.dataset.scene)));
setEnvironment('forest');

// Application state and real API integration.
const entryContext = readEntryContext();
const createPanel = document.querySelector('#create-panel');
const wishFormPanel = document.querySelector('#wish-form-panel');
const linksPanel = document.querySelector('#links-panel');
const managePanel = document.querySelector('#manage-panel');
const createForm = document.querySelector('#create-tree-form');
const wishForm = document.querySelector('#wish-form');
const createButton = document.querySelector('#create-tree-button');
const writeButton = document.querySelector('#write-wish-button');
const manageButton = document.querySelector('#manage-tree-button');
const treeModeSelect = document.querySelector('#tree-mode');
const recipientField = document.querySelector('#recipient-field');
const recipientInput = recipientField.querySelector('input');
const treeCaption = document.querySelector('#tree-caption');
const introTitle = document.querySelector('#intro-title');
const introCopy = document.querySelector('#intro-copy');
const manageSummary = document.querySelector('#manage-summary');
const manageWishes = document.querySelector('#manage-wishes');
const acceptingToggle = document.querySelector('#accepting-toggle');
const toast = document.querySelector('#toast');
let currentTree = null;
let currentWishes = [];
let createdManageUrl = '';

function showToast(messageText) {
  toast.textContent = messageText;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3200);
}
function showPanel(panel) {
  for (const candidate of [createPanel, wishFormPanel, linksPanel, managePanel]) {
    candidate.hidden = candidate !== panel;
  }
}
function closePanels() {
  for (const candidate of [createPanel, wishFormPanel, linksPanel, managePanel]) candidate.hidden = true;
}
function canReadWishes() {
  return Boolean(currentTree && entryContext.token && (
    entryContext.role === 'read' ||
    (entryContext.role === 'manage' && currentTree.mode === 'collect')
  ));
}
async function markWishRead(item) {
  if (!canReadWishes() || !item.data?.id || item.data.isRead) return;
  try {
    await treeApi.markRead(entryContext.publicId, item.data.id, entryContext.token);
    item.data.isRead = true;
    const row = manageWishes.querySelector('[data-wish-id="' + item.data.id + '"]');
    if (row) row.querySelector('.wish-status').textContent = '已拆阅';
  } catch (error) {
    showToast(error.message || '暂时无法更新拆阅状态');
  }
}
function renderManageWishes(wishes) {
  manageWishes.replaceChildren();
  if (!wishes.length) {
    const empty = document.createElement('p');
    empty.className = 'form-note';
    empty.textContent = '还没有收到祝福。';
    manageWishes.append(empty);
    return;
  }
  for (const wish of wishes) {
    const row = document.createElement('div');
    row.className = 'manage-wish';
    row.dataset.wishId = wish.id;
    const details = document.createElement('span');
    details.textContent = (wish.senderName || '一位朋友') + ' · ' + (wish.isRead ? '已拆阅' : '尚未拆阅');
    const status = document.createElement('small');
    status.className = 'wish-status';
    status.textContent = wish.isRead ? '已拆阅' : '未拆阅';
    details.append(document.createElement('br'), status);
    row.append(details);
    if (currentTree?.mode === 'collect') {
      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.textContent = '拆阅';
      openButton.addEventListener('click', () => {
        managePanel.hidden = true;
        const item = envelopeItems.find(entry => entry.data.id === wish.id);
        if (item) selectEnvelope(item);
      });
      row.append(openButton);
    }
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.textContent = '删除';
    deleteButton.addEventListener('click', async () => {
      if (!window.confirm('确定删除这封祝福吗？')) return;
      try {
        await treeApi.deleteWish(entryContext.publicId, wish.id, entryContext.token);
        await loadTree();
        showToast('这封信已删除');
      } catch (error) {
        showToast(error.message);
      }
    });
    row.append(deleteButton);
    manageWishes.append(row);
  }
}
async function loadTree() {
  if (!entryContext.publicId) return;
  try {
    const publicResult = await treeApi.getPublic(entryContext.publicId);
    currentTree = publicResult.tree;
    let wishes = currentTree.wishes || [];

    if (entryContext.role === 'manage' && entryContext.token) {
      try {
        const result = await treeApi.manage(entryContext.publicId, entryContext.token);
        currentTree = result.tree;
        wishes = result.wishes || [];
        if (currentTree.mode === 'collect') {
          const readable = await treeApi.read(entryContext.publicId, entryContext.token);
          wishes = readable.wishes || [];
        }
      } catch (error) {
        showToast(error.message || '管理链接无效或已失效');
        entryContext.role = 'public';
        entryContext.token = null;
      }
    } else if (entryContext.role === 'read' && entryContext.token) {
      try {
        const readable = await treeApi.read(entryContext.publicId, entryContext.token);
        wishes = readable.wishes || [];
      } catch (error) {
        showToast(error.message || '阅读链接无效或已失效');
        entryContext.role = 'public';
        entryContext.token = null;
      }
    }

    currentWishes = wishes;
    setEnvelopeData(wishes);
    setEnvironment(currentTree.theme || 'forest');
    treeCaption.textContent = currentTree.title;
    introTitle.textContent = currentTree.title;
    introCopy.textContent = currentTree.mode === 'gift'
      ? '这是一棵送给 ' + (currentTree.recipientName || '特别的人') + ' 的祝福树。'
      : '环绕这棵树，找到一封写给你的祝福。';
    createButton.hidden = true;
    writeButton.hidden = !currentTree.acceptingWishes;
    manageButton.hidden = !(entryContext.role === 'manage' && entryContext.token);
    if (entryContext.role === 'manage' && entryContext.token) {
      manageSummary.textContent = currentTree.title + ' · ' + wishes.length + ' 封祝福';
      acceptingToggle.checked = Boolean(currentTree.acceptingWishes);
      renderManageWishes(wishes);
      managePanel.hidden = false;
    } else {
      managePanel.hidden = true;
    }
  } catch (error) {
    showToast(error.message || '无法加载这棵树，请检查分享链接');
  }
}

createButton.addEventListener('click', () => showPanel(createPanel));
manageButton.addEventListener('click', () => { managePanel.hidden = false; });
writeButton.addEventListener('click', () => showPanel(wishFormPanel));
document.querySelectorAll('[data-close]').forEach(button => {
  button.addEventListener('click', () => {
    const panel = document.getElementById(button.dataset.close);
    if (panel) panel.hidden = true;
  });
});
treeModeSelect.addEventListener('change', () => {
  const isGift = treeModeSelect.value === 'gift';
  recipientField.hidden = !isGift;
  recipientInput.required = isGift;
});
createForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submitButton = createForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const form = new FormData(createForm);
    const result = await treeApi.create({
      title: String(form.get('title') || '').trim(),
      mode: String(form.get('mode')),
      recipientName: String(form.get('recipientName') || '').trim(),
      theme: String(form.get('theme'))
    });
    const tree = result.tree;
    const publicUrl = buildTreeUrl(tree.publicId);
    createdManageUrl = buildCredentialUrl(tree.publicId, 'manage', result.ownerToken);
    document.querySelector('#public-link').value = publicUrl;
    document.querySelector('#manage-link').value = createdManageUrl;
    const readerField = document.querySelector('#reader-link-field');
    if (tree.mode === 'gift') {
      readerField.hidden = false;
      document.querySelector('#reader-link').value = buildCredentialUrl(tree.publicId, 'read', result.readerToken);
    } else {
      readerField.hidden = true;
      document.querySelector('#reader-link').value = '';
    }
    createPanel.hidden = true;
    showPanel(linksPanel);
  } catch (error) {
    showToast(error.message || '创建失败，请稍后重试');
  } finally {
    submitButton.disabled = false;
  }
});
document.querySelectorAll('[data-copy]').forEach(button => {
  button.addEventListener('click', async () => {
    const input = document.getElementById(button.dataset.copy);
    try {
      await navigator.clipboard.writeText(input.value);
      showToast('链接已复制');
    } catch {
      input.focus();
      input.select();
      const copied = document.execCommand('copy');
      showToast(copied ? '链接已复制' : '请手动复制链接');
    }
  });
});
document.querySelector('#open-created-tree').addEventListener('click', () => {
  if (createdManageUrl) window.location.href = createdManageUrl;
});
wishForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!entryContext.publicId) return;
  const submitButton = wishForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  try {
    const form = new FormData(wishForm);
    await treeApi.createWish(entryContext.publicId, {
      senderName: String(form.get('senderName') || '').trim(),
      content: String(form.get('content') || '').trim(),
      envelopeStyle: String(form.get('envelopeStyle'))
    });
    wishForm.reset();
    wishFormPanel.hidden = true;
    await loadTree();
    showToast('祝福已挂到树上');
  } catch (error) {
    showToast(error.message || '提交失败，请稍后重试');
  } finally {
    submitButton.disabled = false;
  }
});
acceptingToggle.addEventListener('change', async () => {
  if (!entryContext.token || !currentTree) return;
  try {
    await treeApi.updateSettings(entryContext.publicId, entryContext.token, acceptingToggle.checked);
    currentTree.acceptingWishes = acceptingToggle.checked;
    writeButton.hidden = !currentTree.acceptingWishes;
    showToast(acceptingToggle.checked ? '已重新开放收信' : '已关闭收信');
  } catch (error) {
    acceptingToggle.checked = Boolean(currentTree.acceptingWishes);
    showToast(error.message);
  }
});
document.querySelector('#refresh-tree-button').addEventListener('click', loadTree);
if (entryContext.publicId) {
  createButton.hidden = true;
  loadTree();
} else {
  writeButton.hidden = true;
}


// Validate all static scene meshes once before the first frame. Diagnostics never
// interrupt rendering; they expose malformed custom geometry in the browser console.
const sceneGeometryIssues = inspectSceneGeometries(scene);
if (sceneGeometryIssues.length) {
  console.error('[Wishing Tree] scene geometry validation failed:', sceneGeometryIssues);
}

const clock = new THREE.Clock();
let animationFrameId = 0;
let pageVisible = !document.hidden;
let lastFrameTime = 0;
const targetFrameInterval = 1000 / 60;
function render(now = performance.now()) {
  if (!pageVisible) return;
  animationFrameId = requestAnimationFrame(render);
  if (now - lastFrameTime < targetFrameInterval) return;
  lastFrameTime = now;
  const elapsed = clock.getElapsedTime();
  skyUniforms.uTime.value = elapsed;
  nearSnowSprites.forEach(({flake, speed, drift, phase}) => {
    flake.position.y -= speed * Math.min(0.05, elapsed - (render.lastElapsed || 0));
    flake.position.x += Math.sin(elapsed * 0.42 + phase) * drift * 0.012;
    if (flake.position.y < -0.4) { flake.position.y = 8.1; flake.position.x = -7.5 + ((phase * 3.1) % 15); }
  });
  snowLayers.forEach((layer,layerIndex)=>{
    const positions=layer.points.geometry.attributes.position;
    for(let i=0;i<layer.count;i++){let y=positions.getY(i)-layer.fallSpeed;if(y<0)y=layer.maxY;positions.setY(i,y);positions.setX(i,positions.getX(i)+Math.sin(elapsed*(0.24+layerIndex*0.12)+i*0.73)*layer.drift);}
    positions.needsUpdate=true;
  });
  if (!selected && !isClosing && !treeDrag) treePivot.rotation.y += Math.min(0.05, elapsed - (render.lastElapsed || 0)) * treeRotationSpeed;
  render.lastElapsed = elapsed;
  envelopeItems.forEach(item => {
    const target = item.opened ? 1 : 0;
    item.openProgress += (target - item.openProgress) * 0.10;
    const p = item.openProgress;
    item.letter.visible = item.opened;
    item.flapPivot.rotation.x = Math.PI * 0.88 * p;
    item.letter.position.y = -0.18 + p * 0.78;
    item.letter.position.z = 0.105 + p * 0.035;
    item.letter.scale.setScalar(1 + p * 0.14);
    item.letter.rotation.set(0, 0, 0);
    item.seal.visible = p < 0.12;
    item.hover += ((item === hoveredEnvelope && !selected ? 1 : 0) - item.hover) * 0.18;
    item.clickPulse *= 0.82;
    item.group.scale.setScalar(item.baseScale * (1 + item.hover * 0.035 + item.clickPulse * 0.065));
    item.hoverMaterial.emissiveIntensity = item.hover * 0.22;
  });
  star.rotation.z = Math.sin(elapsed * 0.52) * 0.032;
  star.rotation.y = Math.atan2(camera.position.x, camera.position.z) + Math.sin(elapsed * 0.18) * 0.05;
  const easedBreath = cycle => 0.5 - 0.5 * Math.cos((elapsed / cycle.period + cycle.phase / (Math.PI * 2)) * Math.PI * 2);
  garlandLights.forEach((light,i)=>{const cycle=garlandLightCycles[i];light.intensity=0.32+easedBreath(cycle)*1.45*cycle.strength;});
  bulbGlowAnimations.forEach(({sprite,baseSize,cycle})=>{const pulse=0.18+easedBreath(cycle)*cycle.strength;const size=baseSize*(0.78+pulse*0.42);sprite.scale.set(size,size,1);sprite.material.opacity=0.06+pulse*0.48;});
  tinyBulbGlowAnimations.forEach(({sprite,baseSize,cycle})=>{const pulse=0.12+easedBreath(cycle)*cycle.strength;const size=baseSize*(0.72+pulse*0.58);sprite.scale.set(size,size,1);sprite.material.opacity=0.035+pulse*0.30;});
  const starBreath=0.5-0.5*Math.cos(elapsed/5.6*Math.PI*2+1.1);
  starBody.material.emissiveIntensity=1.72+starBreath*0.58; starCenter.material.emissiveIntensity=1.9+starBreath*0.42;
  starHalo.scale.setScalar(1.05+starBreath*0.18); starHalo.material.opacity=0.12+starBreath*0.16; starLight.intensity=8.5+starBreath*2.4;
  starGlintMaterials.forEach((material,i)=>{material.opacity=0.44+0.22*(0.5+0.5*Math.sin(elapsed/(4.2+i*0.8)*Math.PI*2+i));});
  if (cameraTween) {
    const t = Math.min(1, (performance.now() - cameraTween.start) / cameraTween.duration);
    const eased = t * t * (3 - 2 * t);
    camera.position.lerpVectors(cameraTween.from, cameraTween.to, eased);
    controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
    treePivot.rotation.y = THREE.MathUtils.lerp(
      cameraTween.fromTreeRotation,
      cameraTween.toTreeRotation,
      eased
    );
    if (t >= 1) {
      camera.position.copy(cameraTween.to);
      controls.target.copy(cameraTween.toTarget);
      treePivot.rotation.y = cameraTween.toTreeRotation;
      cameraTween = null;
      // Recreate controls at the exact settled pose so no old drag/zoom delta can shift it.
      const settledTarget = controls.target.clone();
      configureControls(settledTarget);
      if (isClosing) isClosing = false;
      controls.enabled = true;
    }
  }
  // Do not let OrbitControls apply leftover pinch/drag deltas while the scripted camera move is running.
  if (!cameraTween) controls.update();
  renderer.render(scene, camera);
}
render();
document.addEventListener('visibilitychange', () => {
  pageVisible = !document.hidden;
  if (pageVisible && !animationFrameId) { lastFrameTime = 0; animationFrameId = requestAnimationFrame(render); }
  else if (!pageVisible && animationFrameId) { cancelAnimationFrame(animationFrameId); animationFrameId = 0; }
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(renderPixelRatio);
  // Direct renderer preserves the transparent canvas alpha channel.
});
