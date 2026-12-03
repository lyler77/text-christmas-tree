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

// A deliberately structured fir: tiered whorls, repeated branch angles and
// paired secondary boughlets. No random scattering, so the silhouette reads clearly.
const branchMat = new THREE.MeshStandardMaterial({ color: 0x174d3c, roughness: 0.88, side: THREE.DoubleSide });
const needleMat = new THREE.MeshStandardMaterial({ color: 0x28664b, roughness: 0.82 });
const branchGeo = new THREE.ConeGeometry(0.115, 1, 7, 1);
const branchletGeo = new THREE.ConeGeometry(0.075, 1, 6, 1);
const needleGeo = new THREE.ConeGeometry(0.052, 0.42, 5);
const tierCount = 10;
const armsPerTier = 12;
const branchInstances = new THREE.InstancedMesh(branchGeo, branchMat, tierCount * armsPerTier);
const branchletInstances = new THREE.InstancedMesh(branchletGeo, branchMat, tierCount * armsPerTier * 8);
const needleInstances = new THREE.InstancedMesh(needleGeo, needleMat, tierCount * armsPerTier * 8 * 3);
const dummy = new THREE.Object3D();
const up = new THREE.Vector3(0, 1, 0);
let bi = 0, bli = 0, ni = 0;

function placeTapered(instance, index, start, end, thickness, baseRadius = 0.115) {
  const direction = end.clone().sub(start);
  const radialScale = thickness / baseRadius;
  dummy.position.copy(start).add(end).multiplyScalar(0.5);
  dummy.scale.set(radialScale, direction.length(), radialScale);
  dummy.quaternion.setFromUnitVectors(up, direction.normalize());
  dummy.updateMatrix();
  instance.setMatrixAt(index, dummy.matrix);
}

for (let tier = 0; tier < tierCount; tier++) {
  const y = 1.18 + tier * 0.59;
  const crownRadius = 2.52 * (1 - tier / 10.35);
  const armLength = crownRadius * 0.98;
  for (let arm = 0; arm < armsPerTier; arm++) {
    const angle = (arm / armsPerTier) * Math.PI * 2 + (tier % 2) * Math.PI / armsPerTier + tier * 0.11;
    const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const tangent = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const root = new THREE.Vector3(radial.x * 0.08, y, radial.z * 0.08);
    const tip = new THREE.Vector3(radial.x * armLength, y - 0.42, radial.z * armLength);
    placeTapered(branchInstances, bi++, root, tip, 0.12 * (1 - tier * 0.035));

    // Paired secondary boughlets droop with the main branch, like natural fir growth.
    for (let n = 0; n < 4; n++) {
      const t = 0.34 + n * 0.155;
      const anchor = root.clone().lerp(tip, t);
      for (const side of [-1, 1]) {
        const sweep = 0.30 + t * 0.23;
        const end = anchor.clone()
          .add(radial.clone().multiplyScalar(sweep))
          .add(tangent.clone().multiplyScalar(side * (0.20 + t * 0.10)))
          .add(new THREE.Vector3(0, -0.10 - t * 0.12, 0));
        placeTapered(branchletInstances, bli++, anchor, end, 0.075, 0.075);

        // Three compact needle sprays sit on each branchlet in a repeated rhythm.
        for (let q = 0; q < 3; q++) {
          const nt = 0.42 + q * 0.25;
          const p = anchor.clone().lerp(end, nt);
          const spray = radial.clone().multiplyScalar(0.42)
            .add(tangent.clone().multiplyScalar(side * 0.34))
            .add(new THREE.Vector3(0, -0.72 - q * 0.08, 0)).normalize();
          dummy.position.copy(p);
          dummy.scale.set(0.72, 0.82 + q * 0.08, 0.72);
          dummy.quaternion.setFromUnitVectors(up, spray);
          dummy.updateMatrix();
          needleInstances.setMatrixAt(ni++, dummy.matrix);
        }
      }
    }
  }
}
branchInstances.count = bi;
branchletInstances.count = bli;
needleInstances.count = ni;
branchInstances.castShadow = branchletInstances.castShadow = needleInstances.castShadow = true;
branchInstances.receiveShadow = branchletInstances.receiveShadow = true;
treeGroup.add(branchInstances, branchletInstances, needleInstances);

// Fine branch tips follow the same tiered spiral instead of being scattered randomly.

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
const wishData = [
  ['愿你有光', '愿你走过漫长的冬天，仍然相信微小的光。愿每一次出发，都有温柔回应。'],
  ['慢慢生长', '不必急着抵达。愿你在自己的节奏里，慢慢生长，也慢慢成为喜欢的自己。'],
  ['平安喜乐', '愿寻常日子有热气，疲惫时有归处，抬头时总能看见值得期待的星光。'],
  ['心有所向', '愿你心里有方向，脚下有力量。去更远的地方，也别忘了照顾此刻的自己。'],
  ['常有惊喜', '愿生活偶尔偏爱你，让平凡的日子里，也藏着拆开礼物般的小小惊喜。']
];
const envelopeItems = [];
const envelopeColors = [0x9f3e36, 0xc6a064, 0x315b50, 0x7c6688, 0xb7a17b];
const envelopeWishes = [
  ['给未来的你', '愿你在新的一年里，依然有勇气出发，也有耐心等待花开。'],
  ['冬日来信', '愿这个冬天有热茶、有灯火，也有人认真听你说话。'],
  ['一切顺遂', '愿你所走的路都有回响，所期待的事慢慢来到身旁。'],
  ['给自己一点时间', '不必事事赶早。愿你自在生长，按照自己的节奏，成为喜欢的模样。'],
  ['拆开一份惊喜', '愿平凡日子里也常有小小惊喜，愿每一次打开都遇见温柔。']
];
const envelopeGold = new THREE.MeshStandardMaterial({ color: 0xd8b878, metalness: 0.48, roughness: 0.38 });
const envelopePaper = new THREE.MeshStandardMaterial({ color: 0xf4ead7, roughness: 0.94 });
function makeLetterTexture(titleText, bodyText) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4ead7'; ctx.fillRect(0, 0, 512, 640);
  ctx.strokeStyle = '#c9b99b'; ctx.lineWidth = 3; ctx.strokeRect(24, 24, 464, 592);
  ctx.fillStyle = '#9b493e'; ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(titleText, 256, 115);
  ctx.strokeStyle = '#c7ae83'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(100, 145); ctx.lineTo(412, 145); ctx.stroke();
  ctx.fillStyle = '#51483d'; ctx.font = '25px Georgia, serif'; ctx.textAlign = 'left';
  const chars = [...bodyText]; let line = '', y = 220;
  for (const ch of chars) {
    const next = line + ch;
    if (ctx.measureText(next).width > 310) { ctx.fillText(line, 100, y); line = ch; y += 48; }
    else line = next;
  }
  if (line) ctx.fillText(line, 100, y);
  ctx.fillStyle = '#a27b50'; ctx.font = 'italic 22px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Merry Christmas', 256, 545);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
for (let i = 0; i < envelopeWishes.length; i++) {
  const y = 2.05 + i * 0.92;
  const radius = 2.12 * (1 - i * 0.105);
  const angle = i * 2.18 + 0.35;
  const group = new THREE.Group();
  group.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  group.rotation.y = Math.PI / 2 - angle;
  const color = new THREE.MeshStandardMaterial({ color: envelopeColors[i], roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.66, 0.075), color);
  body.castShadow = true; body.receiveShadow = true; group.add(body);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.62), color);
  front.position.z = 0.041; group.add(front);
  // A real hinged triangular flap, folded over the envelope mouth.
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.32, 0.085);
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.46, 0); flapShape.lineTo(0.46, 0); flapShape.lineTo(0, -0.34); flapShape.closePath();
  const flap = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), color);
  flap.castShadow = true; flapPivot.add(flap); group.add(flapPivot);
  const letterMat = new THREE.MeshStandardMaterial({
    map: makeLetterTexture(envelopeWishes[i][0], envelopeWishes[i][1]),
    roughness: 0.95, side: THREE.DoubleSide
  });
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.9), letterMat);
  letter.position.set(0, -0.58, 0.03); group.add(letter);
  // Small wax seal gives each envelope a tactile focal point.
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.035, 24), new THREE.MeshStandardMaterial({ color: 0x8d302d, roughness: 0.52 }));
  seal.rotation.x = Math.PI / 2; seal.position.set(0, 0.02, 0.105); group.add(seal);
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
  title.textContent = data[0];
  message.textContent = data[1];
  panel.hidden = false;
  backButton.hidden = false;
  intro.hidden = true;
  controls.enabled = false;
  item.opened = true;
  const world = new THREE.Vector3();
  item.group.getWorldPosition(world);
  const direction = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
  const destination = world.clone().add(direction.multiplyScalar(2.25)).add(new THREE.Vector3(0, 0.25, 0));
  animateCamera(destination, world, 850);
}
function closeEnvelope() {
  if (selected) selected.opened = false;
  selected = null;
  panel.hidden = true;
  backButton.hidden = true;
  intro.hidden = false;
  controls.enabled = true;
  animateCamera(new THREE.Vector3(8.6, 5.1, 12.8), new THREE.Vector3(0, 3.1, 0), 850);
}
function closeRibbon() { closeEnvelope(); }
backButton.addEventListener('click', closeEnvelope);
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (selected) return;
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const targets = envelopeItems.flatMap(item => item.group.children);
  const hits = raycaster.intersectObjects(targets, false);
  if (hits.length) {
    const item = envelopeItems.find(entry => entry.group === hits[0].object.parent || entry.group.children.includes(hits[0].object));
    if (item) selectEnvelope(item);
  }
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (selected) return;
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const targets = envelopeItems.flatMap(item => item.group.children);
  const hits = raycaster.intersectObjects(targets, false);
  renderer.domElement.style.cursor = hits.length ? 'pointer' : 'grab';
});

let cameraTween = null;
function animateCamera(position, target, duration) {
  cameraTween = { start: performance.now(), duration, from: camera.position.clone(), to: position, fromTarget: controls.target.clone(), toTarget: target };
}
backButton.addEventListener('click', closeRibbon);
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (selected) return;
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(ribbonMeshes.map(r => r.mesh), false);
  if (hits.length) selectRibbon(ribbonMeshes.find(r => r.mesh === hits[0].object));
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (selected) return;
  pointer.x = (event.clientX / innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(ribbonMeshes.map(r => r.mesh), false);
  renderer.domElement.style.cursor = hits.length ? 'pointer' : 'grab';
});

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
  if (!selected) treeGroup.rotation.y = elapsed * 0.12;
  envelopeItems.forEach(item => {
    const target = item.opened ? 1 : 0;
    item.openProgress += (target - item.openProgress) * 0.10;
    const p = item.openProgress;
    item.flapPivot.rotation.x = -Math.PI * 0.92 * p;
    item.letter.position.y = -0.58 + p * 0.78;
    item.letter.position.z = 0.03 + p * 0.12;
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
    if (t >= 1) cameraTween = null;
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
