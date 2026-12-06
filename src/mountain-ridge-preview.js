import * as THREE from 'three';
import { createMountainRidgeGeometry, createMountainRidgeMaterial } from './mountain-ridge-prototype.js';

const host = document.querySelector('#preview');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a1727);
scene.fog = new THREE.Fog(0x0a1727, 34, 78);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 11, 43);
camera.lookAt(0, 2, -8);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xb8d4e8, 0x101c2a, 1.15));
const key = new THREE.DirectionalLight(0xc9d9e8, 1.4);
key.position.set(-8, 15, 18);
scene.add(key);

const farGeometry = createMountainRidgeGeometry({
  xMin: -31, xMax: 31, segments: 72, rows: 4,
  z: -25, depth: 4.2, baseY: -0.8,
  peaks: [
    { at: 0.04, width: 0.11, height: 4.0 },
    { at: 0.20, width: 0.10, height: 5.0 },
    { at: 0.37, width: 0.12, height: 3.7 },
    { at: 0.56, width: 0.11, height: 4.8 },
    { at: 0.75, width: 0.11, height: 4.0 },
    { at: 0.95, width: 0.12, height: 4.6 }
  ]
});
const farMaterial = createMountainRidgeMaterial();
farMaterial.color.setHex(0x8295a6);
const far = new THREE.Mesh(farGeometry, farMaterial);
far.position.y = -0.15;
scene.add(far);

const nearGeometry = createMountainRidgeGeometry({
  xMin: -28, xMax: 28, segments: 80, rows: 4,
  z: -15, depth: 5.5, baseY: -0.25,
  peaks: [
    { at: 0.07, width: 0.075, height: 4.6 },
    { at: 0.22, width: 0.095, height: 6.0 },
    { at: 0.40, width: 0.085, height: 4.1 },
    { at: 0.58, width: 0.105, height: 5.4 },
    { at: 0.77, width: 0.085, height: 4.5 },
    { at: 0.94, width: 0.075, height: 5.0 }
  ]
});
const nearMaterial = createMountainRidgeMaterial();
nearMaterial.color.setHex(0xffffff);
const near = new THREE.Mesh(nearGeometry, nearMaterial);
near.position.y = -0.35;
scene.add(near);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 100),
  new THREE.MeshStandardMaterial({ color: 0x111f2d, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -1.1, -8);
scene.add(ground);

let dragging = false;
let lastX = 0;
let lastY = 0;
let rotationY = 0;
let rotationX = 0;
let distance = 43;
renderer.domElement.addEventListener('pointerdown', (event) => {
  dragging = true; lastX = event.clientX; lastY = event.clientY;
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  rotationY += (event.clientX - lastX) * 0.004;
  rotationX = THREE.MathUtils.clamp(rotationX + (event.clientY - lastY) * 0.002, -0.25, 0.35);
  lastX = event.clientX; lastY = event.clientY;
});
renderer.domElement.addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('pointercancel', () => { dragging = false; });
renderer.domElement.addEventListener('wheel', (event) => {
  distance = THREE.MathUtils.clamp(distance + event.deltaY * 0.025, 27, 66);
}, { passive: true });
renderer.domElement.addEventListener('dblclick', () => {
  rotationY = 0; rotationX = 0; distance = 43;
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
function render() {
  const t = clock.getElapsedTime();
  camera.position.set(Math.sin(rotationY) * distance, 11 + rotationX * 18, Math.cos(rotationY) * distance);
  camera.lookAt(0, 2, -8);
  far.position.x = Math.sin(t * 0.025) * 0.12;
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}
render();

window.addEventListener('pagehide', () => {
  farGeometry.dispose(); nearGeometry.dispose();
  farMaterial.dispose(); nearMaterial.dispose();
  ground.geometry.dispose(); ground.material.dispose();
  renderer.dispose();
});
