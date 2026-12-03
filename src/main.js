import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const mount = document.querySelector('#scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#172737');
scene.fog = new THREE.FogExp2('#172737', 0.035);

const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 100);
camera.position.set(8.6, 5.1, 12.8);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
mount.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.1, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 7;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minPolarAngle = Math.PI * 0.12;

scene.add(new THREE.HemisphereLight(0xc6d9ec, 0x263326, 2.0));
const moon = new THREE.DirectionalLight(0xc5d9f4, 2.3);
moon.position.set(-7, 12, 8);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
scene.add(moon);
const warm = new THREE.PointLight(0xffc477, 95, 18, 2);
warm.position.set(4, 5, -3);
scene.add(warm);
const fill = new THREE.PointLight(0x8fb9d9, 42, 20, 2);
fill.position.set(-5, 4, 4);
scene.add(fill);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(40, 96),
  new THREE.MeshStandardMaterial({ color: 0xd9e1e4, roughness: 0.92 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

const trunk = new THREE.Mesh(
  new THREE.CylinderGeometry(0.18, 0.32, 2.15, 12),
  new THREE.MeshStandardMaterial({ color: 0x65452f, roughness: 1 })
);
trunk.position.y = 1.05;
trunk.castShadow = true;
const treeGroup = new THREE.Group();
scene.add(treeGroup);
treeGroup.add(trunk);

// Layered fir crown: broad, overlapping drooping sprays instead of a radial "antler" skeleton.
const branchMat = new THREE.MeshStandardMaterial({ color: 0x493a2b, roughness: 0.98 });
const foliageMats = [
  new THREE.MeshStandardMaterial({ color: 0x123f30, roughness: 0.94 }),
  new THREE.MeshStandardMaterial({ color: 0x1b523b, roughness: 0.92 }),
  new THREE.MeshStandardMaterial({ color: 0x286344, roughness: 0.9 })
];
const up = new THREE.Vector3(0, 1, 0);
const treeRandom = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const boughGeo = new THREE.ConeGeometry(0.055, 1, 7);
const sprayGeo = new THREE.IcosahedronGeometry(1, 1);
const boughInstances = foliageMats.map(mat => new THREE.InstancedMesh(boughGeo, branchMat, 900));
const sprayInstances = foliageMats.map(mat => new THREE.InstancedMesh(sprayGeo, mat, 2400));
const boughCounts = [0,0,0], sprayCounts = [0,0,0];
const foliageDummy = new THREE.Object3D();
function addBough(instance, index, a, b, radius) {
  const direction = b.clone().sub(a);
  foliageDummy.position.copy(a).add(b).multiplyScalar(0.5);
  foliageDummy.scale.set(radius / 0.055, direction.length(), radius / 0.055);
  foliageDummy.quaternion.setFromUnitVectors(up, direction.clone().normalize());
  foliageDummy.updateMatrix(); instance.setMatrixAt(index, foliageDummy.matrix);
}
function addSpray(slot, position, direction, length, width, depth, roll = 0) {
  foliageDummy.position.copy(position);
  foliageDummy.scale.set(width, depth, length);
  foliageDummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.clone().normalize());
  foliageDummy.rotateZ(roll);
  foliageDummy.updateMatrix(); sprayInstances[slot].setMatrixAt(sprayCounts[slot]++, foliageDummy.matrix);
}
for (let tier = 0; tier < 8; tier++) {
  const y = 1.22 + tier * 0.79;
  const crownRadius = 2.58 * Math.pow(1 - tier / 8.35, 0.92);
  const arms = tier < 2 ? 7 : 6;
  for (let arm = 0; arm < arms; arm++) {
    const seed = tier * 31 + arm * 13;
    const angle = arm / arms * Math.PI * 2 + tier * 0.49 + (treeRandom(seed) - 0.5) * 0.24;
    const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const length = crownRadius * (0.82 + treeRandom(seed + 4) * 0.20);
    const root = radial.clone().multiplyScalar(0.10).add(new THREE.Vector3(0, y, 0));
    const shoulder = root.clone().add(radial.clone().multiplyScalar(length * 0.58)).add(new THREE.Vector3(0, -length * 0.035, 0));
    const tip = root.clone().add(radial.clone().multiplyScalar(length)).add(new THREE.Vector3(0, -length * (0.19 + treeRandom(seed + 8) * 0.07), 0));
    const curve = new THREE.CatmullRomCurve3([root, shoulder, tip]);
    const woody = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, Math.max(0.025, 0.085 - tier * 0.006), 6, false), branchMat);
    woody.castShadow = true; treeGroup.add(woody);
    // Each bough carries a small fan of secondary sprays; their weight pulls the silhouette down.
    for (let j = 0; j < 5; j++) {
      const t = 0.22 + j * 0.145;
      const anchor = curve.getPoint(t);
      const side = j % 2 === 0 ? 1 : -1;
      const fan = radial.clone().multiplyScalar(0.72)
        .add(tangent.clone().multiplyScalar(side * (0.22 + treeRandom(seed + j) * 0.13)))
        .add(new THREE.Vector3(0, -0.48 - t * 0.24, 0)).normalize();
      const sprayLength = length * (0.22 + (1 - t) * 0.10);
      const end = anchor.clone().add(radial.clone().multiplyScalar(sprayLength * 0.62))
        .add(tangent.clone().multiplyScalar(side * sprayLength * 0.30))
        .add(new THREE.Vector3(0, -sprayLength * 0.42, 0));
      const slot = (tier + arm + j) % 3;
      addBough(boughInstances[slot], boughCounts[slot]++, anchor, end, Math.max(0.012, 0.034 - tier * 0.002));
      // Broad overlapping foliage pads make a continuous soft fir canopy, not separate spikes.
      addSpray(slot, anchor.clone().lerp(end, 0.52), fan, sprayLength * 0.72, 0.17 + sprayLength * 0.10, 0.105, side * 0.18);
      addSpray((slot + 1) % 3, end, fan, sprayLength * 0.66, 0.14 + sprayLength * 0.08, 0.095, -side * 0.14);
      const underside = fan.clone().add(new THREE.Vector3(0, -0.34, 0)).normalize();
      addSpray((slot + 2) % 3, anchor.clone().lerp(end, 0.72).add(new THREE.Vector3(0, -0.10, 0)), underside, sprayLength * 0.48, 0.13, 0.085, side * 0.1);
    }
    // A few shorter sprays fill the top of each bough and visually merge adjacent tiers.
    for (let k = 0; k < 3; k++) {
      const t = 0.36 + k * 0.22;
      const p = curve.getPoint(t);
      const dir = radial.clone().multiplyScalar(0.62).add(new THREE.Vector3(0, -0.30, 0)).normalize();
      addSpray((tier + arm + k) % 3, p, dir, length * 0.28, 0.15, 0.09, k * 0.35);
    }
  }
}
boughInstances.forEach((mesh, i) => { mesh.count = boughCounts[i]; mesh.castShadow = true; treeGroup.add(mesh); });
sprayInstances.forEach((mesh, i) => { mesh.count = sprayCounts[i]; mesh.castShadow = true; mesh.receiveShadow = true; treeGroup.add(mesh); });

const gold = new THREE.MeshStandardMaterial({ color: 0xe6bd73, metalness: 0.72, roughness: 0.24, emissive: 0x4a2b0b, emissiveIntensity: 0.24 });
const ruby = new THREE.MeshStandardMaterial({ color: 0xa83d38, metalness: 0.38, roughness: 0.22 });
const pearl = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, metalness: 0.25, roughness: 0.2 });
const baubleGeo = new THREE.SphereGeometry(0.13, 18, 14);
const baubles = [];
for (let i = 0; i < 46; i++) {
  const y = 1.5 + Math.random() * 5.25;
  const maxR = 2.45 * (1 - (y - 1) / 8.3);
  const a = Math.random() * Math.PI * 2;
  const r = maxR * (0.72 + Math.random() * 0.26);
  const mesh = new THREE.Mesh(baubleGeo, [gold, ruby, pearl][i % 3]);
  mesh.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  mesh.castShadow = true;
  treeGroup.add(mesh);
  baubles.push(mesh);
}

// A continuous warm light garland winds around the tree.
const garlandPoints = [];
for (let i = 0; i <= 260; i++) {
  const t = i / 260;
  const y = 1.55 + t * 5.45;
  const radius = 2.35 * (1 - t * 0.91);
  const a = t * Math.PI * 2 * 5.4;
  garlandPoints.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
}
const garland = new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(garlandPoints), 420, 0.025, 5, false),
  new THREE.MeshStandardMaterial({ color: 0xd6a85f, emissive: 0x8a4d16, emissiveIntensity: 0.7, metalness: 0.55 })
);
treeGroup.add(garland);
const bulbGeo = new THREE.SphereGeometry(0.055, 10, 8);
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98b });
for (let i = 0; i < 110; i += 2) {
  const p = garlandPoints[i * 2];
  const bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.copy(p);
  treeGroup.add(bulb);
}

const star = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.38, 0),
  new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb94d, emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.2 })
);
star.position.y = 7.12;
treeGroup.add(star);

// Floating snow particles.
const snowCount = 1250;
const snowPositions = new Float32Array(snowCount * 3);
for (let i = 0; i < snowCount; i++) {
  snowPositions[i * 3] = (Math.random() - 0.5) * 28;
  snowPositions[i * 3 + 1] = Math.random() * 16;
  snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
}
const snowGeo = new THREE.BufferGeometry();
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xf4f7f7, size: 0.045, transparent: true, opacity: 0.8, sizeAttenuation: true }));
scene.add(snow);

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

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const envelopeItems = [];
const envelopeColors = [0x9f3e36, 0xc6a064, 0x315b50, 0x7c6688, 0xb7a17b];
const envelopeWishes = [
  ['给未来的你', '愿你在新的一年里，依然有勇气出发，也有耐心等待花开。'],
  ['冬日来信', '愿这个冬天有热茶、有灯火，也有人认真听你说话。'],
  ['一切顺遂', '愿你所走的路都有回响，所期待的事慢慢来到身旁。'],
  ['给自己一点时间', '不必事事赶早。愿你自在生长，按照自己的节奏，成为喜欢的模样。'],
  ['拆开一份惊喜', '愿平凡日子里也常有小小惊喜，愿每一次打开都遇见温柔。']
];
function makeLetterTexture(titleText, bodyText) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4ead7'; ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#c9b99b'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, 464, 592);
  ctx.fillStyle = '#9b493e'; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(titleText, 256, 112);
  ctx.strokeStyle = '#c7ae83'; ctx.beginPath(); ctx.moveTo(90, 145); ctx.lineTo(422, 145); ctx.stroke();
  ctx.fillStyle = '#51483d'; ctx.font = '25px Georgia, serif'; ctx.textAlign = 'left';
  let line = '', y = 220;
  for (const ch of [...bodyText]) { if (ctx.measureText(line + ch).width > 320) { ctx.fillText(line, 92, y); line = ch; y += 48; } else line += ch; }
  if (line) ctx.fillText(line, 92, y);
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
for (let i = 0; i < envelopeWishes.length; i++) {
  const y = 1.95 + i * 0.91;
  const radius = 2.20 * (1 - i * 0.105);
  const angle = i * 2.18 + 0.35;
  const group = new THREE.Group();
  group.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  group.rotation.y = Math.PI / 2 - angle;
  // A hanging cord visibly loops over the supporting bough.
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.10, 0.48, -0.02), new THREE.Vector3(-0.10, 0.68, -0.12),
    new THREE.Vector3(0.10, 0.68, -0.12), new THREE.Vector3(0.10, 0.48, -0.02)
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 18, 0.018, 6, false), new THREE.MeshStandardMaterial({ color: 0xd8bd82, metalness: 0.55, roughness: 0.35 }));
  group.add(cord);
  const envelopeMat = new THREE.MeshStandardMaterial({ color: envelopeColors[i], roughness: 0.72, side: THREE.DoubleSide });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0xead8b7, roughness: 0.9, side: THREE.DoubleSide });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.68, 0.075), envelopeMat);
  backing.castShadow = true; backing.receiveShadow = true; group.add(backing);
  // The letter sits inside the envelope, behind the folded front pocket.
  const letterMat = new THREE.MeshStandardMaterial({ map: makeLetterTexture(envelopeWishes[i][0], envelopeWishes[i][1]), roughness: 0.95, side: THREE.DoubleSide });
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), letterMat);
  // Stowed fully behind the envelope body; it only comes forward as the flap opens.
  letter.position.set(0, -0.16, -0.052); group.add(letter);
  const leftFold = makeFold([[-0.46,0.31],[0,0.02],[-0.46,-0.31]], envelopeMat, 0.052);
  const rightFold = makeFold([[0.46,0.31],[0,-0.02],[0.46,-0.31]], envelopeMat, 0.053);
  const bottomFold = makeFold([[-0.46,-0.31],[0,-0.02],[0.46,-0.31]], envelopeMat, 0.058);
  group.add(leftFold, rightFold, bottomFold);
  const flapPivot = new THREE.Group(); flapPivot.position.set(0, 0.31, 0.075);
  const flap = makeFold([[-0.46,0],[0.46,0],[0,-0.36]], envelopeMat, 0);
  flapPivot.add(flap); group.add(flapPivot);
  const seal = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), new THREE.MeshStandardMaterial({ color: 0x8d302d, roughness: 0.5 }));
  seal.scale.set(1, 0.82, 0.35); seal.position.set(0, 0.02, 0.085); group.add(seal);
  treeGroup.add(group);
  envelopeItems.push({ group, flapPivot, letter, seal, index: i, opened: false, openProgress: 0 });
}

let selected = null;
const panel = document.querySelector('#wish-panel');
const title = document.querySelector('#wish-title');
const message = document.querySelector('#wish-message');
const backButton = document.querySelector('#back-button');
const intro = document.querySelector('#intro');

function selectEnvelope(item) {
  selected = item;
  const data = envelopeWishes[item.index];
  title.textContent = data[0]; message.textContent = data[1];
  panel.hidden = false; backButton.hidden = true; intro.hidden = true;
  controls.enabled = false; item.opened = true;
  const world = new THREE.Vector3(); item.group.getWorldPosition(world);
  const direction = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
  animateCamera(world.clone().add(direction.multiplyScalar(2.25)).add(new THREE.Vector3(0,0.2,0)), world, 850);
}
function closeEnvelope() {
  if (!selected) return;
  selected.opened = false;
  selected = null;
  panel.hidden = true; backButton.hidden = true; intro.hidden = false;
  // Restore the same tree orientation and framing used on first load.
  treeGroup.rotation.y = 0;
  controls.enabled = false;
  animateCamera(new THREE.Vector3(8.6,5.1,12.8), new THREE.Vector3(0,3.1,0), 850, true);
}
backButton.addEventListener('click', closeEnvelope);
function hitEnvelope(event, item = null) {
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const targets = item ? [item.group] : envelopeItems.map(entry => entry.group);
  return raycaster.intersectObjects(targets, true);
}
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (selected) {
    // Clicking anywhere outside the open envelope dismisses the letter and returns to the tree.
    if (!hitEnvelope(event, selected).length) closeEnvelope();
    return;
  }
  const hits = hitEnvelope(event);
  if (hits.length) {
    const item = envelopeItems.find(entry => {
      let node = hits[0].object;
      while (node) { if (node === entry.group) return true; node = node.parent; }
      return false;
    });
    if (item) selectEnvelope(item);
  }
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (selected) { renderer.domElement.style.cursor = 'default'; return; }
  renderer.domElement.style.cursor = hitEnvelope(event).length ? 'pointer' : 'grab';
});
// Any click outside the 3D canvas (including the reading panel) dismisses the letter.
document.addEventListener('pointerdown', (event) => {
  if (selected && event.target !== renderer.domElement) closeEnvelope();
});

let cameraTween = null;
function animateCamera(position, target, duration, enableControlsOnComplete = false) {
  cameraTween = { start: performance.now(), duration, from: camera.position.clone(), to: position, fromTarget: controls.target.clone(), toTarget: target, enableControlsOnComplete };
}


const environmentButtons = [...document.querySelectorAll('.scene-button')];
function setEnvironment(name) {
  environmentButtons.forEach(button => button.classList.toggle('active', button.dataset.scene === name));
  if (name === 'forest') {
    scene.background.set('#172737'); scene.fog.color.set('#172737'); scene.fog.density = 0.035;
    ground.material.color.set('#d9e1e4'); warm.intensity = 95; hutGroup.visible = true;
  } else if (name === 'cabin') {
    scene.background.set('#342a2b'); scene.fog.color.set('#342a2b'); scene.fog.density = 0.026;
    ground.material.color.set('#b9b1a3'); warm.intensity = 190; hutGroup.visible = true;
  } else {
    scene.background.set('#27313a'); scene.fog.color.set('#27313a'); scene.fog.density = 0.022;
    ground.material.color.set('#c7d0d1'); warm.intensity = 130; hutGroup.visible = false;
  }
}
environmentButtons.forEach(button => button.addEventListener('click', () => setEnvironment(button.dataset.scene)));

const clock = new THREE.Clock();
function render() {
  requestAnimationFrame(render);
  const elapsed = clock.getElapsedTime();
  const positions = snow.geometry.attributes.position;
  for (let i = 0; i < snowCount; i++) {
    let y = positions.getY(i) - 0.012;
    if (y < 0) y = 15;
    positions.setY(i, y);
    positions.setX(i, positions.getX(i) + Math.sin(elapsed * 0.35 + i) * 0.0015);
  }
  positions.needsUpdate = true;
  if (!selected) treeGroup.rotation.y += Math.min(0.05, elapsed - (render.lastElapsed || 0)) * 0.12;
  render.lastElapsed = elapsed;
  envelopeItems.forEach(item => {
    const target = item.opened ? 1 : 0;
    item.openProgress += (target - item.openProgress) * 0.10;
    const p = item.openProgress;
    item.flapPivot.rotation.x = Math.PI * 0.88 * p;
    item.letter.position.y = -0.16 + p * 0.78;
    item.letter.position.z = -0.052 + p * 0.20;
    item.letter.rotation.x = -p * 0.08;
    item.seal.visible = p < 0.12;
  });
  star.rotation.y = elapsed * 0.24;
  baubles.forEach((b, i) => { b.rotation.y = Math.sin(elapsed * 0.5 + i) * 0.08; });
  if (cameraTween) {
    const t = Math.min(1, (performance.now() - cameraTween.start) / cameraTween.duration);
    const eased = t * t * (3 - 2 * t);
    camera.position.lerpVectors(cameraTween.from, cameraTween.to, eased);
    controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, eased);
    if (t >= 1) {
      const enableControls = cameraTween.enableControlsOnComplete;
      cameraTween = null;
      if (enableControls) controls.enabled = true;
    }
  }
  controls.update();
  renderer.render(scene, camera);
}
render();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});
