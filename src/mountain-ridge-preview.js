import * as THREE from 'three';
import {
  createMountainRidgeGeometry,
  createMountainRidgeMaterial,
  createMountainBaseFog
} from './mountain-ridge-prototype.js';

const host = document.querySelector('#preview');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x091525);
scene.fog = new THREE.Fog(0x091525, 42, 95);

const camera = new THREE.PerspectiveCamera(39, innerWidth / innerHeight, 0.1, 150);
camera.position.set(0, 10, 48);
camera.lookAt(0, 2.5, -12);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9db8ce, 0x101b29, 0.72));
const key = new THREE.DirectionalLight(0xc6d9e8, 1.05);
key.position.set(12, 18, 16);
scene.add(key);

const farPoints = [
  [0.00,1.2],[0.07,3.0],[0.12,2.0],[0.19,4.1],[0.25,2.1],[0.31,2.8],
  [0.38,1.5],[0.45,4.4],[0.51,2.4],[0.58,3.4],[0.64,1.8],[0.72,4.0],
  [0.78,2.2],[0.85,3.2],[0.91,1.6],[0.96,3.7],[1.00,1.4]
].map(([x,height])=>({x,height}));
const midPoints = [
  [0.00,1.0],[0.06,3.5],[0.11,2.2],[0.18,6.0],[0.23,3.0],[0.29,4.2],
  [0.35,2.0],[0.43,7.2],[0.49,3.1],[0.56,5.2],[0.62,2.6],[0.70,6.4],
  [0.76,3.1],[0.83,5.1],[0.89,2.4],[0.95,6.1],[1.00,1.5]
].map(([x,height])=>({x,height}));
const frontPoints = [
  [0.00,1.2],[0.05,4.0],[0.10,2.5],[0.17,7.8],[0.22,3.8],[0.28,5.0],
  [0.34,2.7],[0.42,9.0],[0.48,4.0],[0.55,6.4],[0.61,3.0],[0.69,8.0],
  [0.75,3.6],[0.82,6.3],[0.88,2.9],[0.95,7.4],[1.00,1.0]
].map(([x,height])=>({x,height}));

function addLayer({ name, points, width, z, baseY, opacity, color, fogColor, fogOpacity }) {
  const geometry = createMountainRidgeGeometry({
    xMin: -width / 2, xMax: width / 2, z, baseY, ridgePoints: points, snow: true, lightSide: 'right'
  });
  const material = createMountainRidgeMaterial({ opacity });
  material.color.setHex(color);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = name === 'far-ridge' ? 1 : name === 'mid-ridge' ? 2 : 3;
  scene.add(mesh);

  const fog = createMountainBaseFog({ width: width + 4, height: 5.8, z: z + 0.18, y: baseY - 1.0, color: fogColor });
  fog.material.opacity = fogOpacity;
  const fogMesh = new THREE.Mesh(fog.geometry, fog.material);
  fogMesh.renderOrder = mesh.renderOrder + 0.1;
  scene.add(fogMesh);
  return { geometry, material, fogGeometry: fog.geometry, fogMaterial: fog.material };
}

const farLayer = addLayer({
  name: 'far-ridge', points: farPoints, width: 66, z: -31, baseY: -0.9,
  opacity: 0.62, color: 0xa4b5c4, fogColor: 0x7f9fb7, fogOpacity: 0.62
});
const midLayer = addLayer({
  name: 'mid-ridge', points: midPoints, width: 63, z: -23, baseY: -0.55,
  opacity: 0.84, color: 0x536d83, fogColor: 0x66859d, fogOpacity: 0.42
});
const frontLayer = addLayer({
  name: 'front-ridge', points: frontPoints, width: 60, z: -15, baseY: -0.2,
  opacity: 1, color: 0x263e53, fogColor: 0x52718a, fogOpacity: 0.22
});

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(180, 100),
  new THREE.MeshStandardMaterial({ color: 0x101e2c, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -1.15, -8);
scene.add(ground);

let dragging = false, lastX = 0, lastY = 0, rotationY = 0, rotationX = 0, distance = 48;
renderer.domElement.addEventListener('pointerdown', event => {
  dragging = true; lastX = event.clientX; lastY = event.clientY;
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener('pointermove', event => {
  if (!dragging) return;
  rotationY += (event.clientX - lastX) * 0.0035;
  rotationX = THREE.MathUtils.clamp(rotationX + (event.clientY - lastY) * 0.0018, -0.2, 0.28);
  lastX = event.clientX; lastY = event.clientY;
});
renderer.domElement.addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('pointercancel', () => { dragging = false; });
renderer.domElement.addEventListener('wheel', event => {
  distance = THREE.MathUtils.clamp(distance + event.deltaY * 0.025, 32, 72);
}, { passive: true });
renderer.domElement.addEventListener('dblclick', () => {
  rotationY = 0; rotationX = 0; distance = 48;
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function render() {
  camera.position.set(Math.sin(rotationY) * distance, 10 + rotationX * 18, Math.cos(rotationY) * distance);
  camera.lookAt(0, 2.4, -14);
  renderer.render(scene, camera);
  requestAnimationFrame(render);
}
render();

window.addEventListener('pagehide', () => {
  for (const layer of [farLayer, midLayer, frontLayer]) {
    layer.geometry.dispose(); layer.material.dispose();
    layer.fogGeometry.dispose(); layer.fogMaterial.dispose();
  }
  ground.geometry.dispose(); ground.material.dispose();
  renderer.dispose();
});
