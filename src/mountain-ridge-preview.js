import * as THREE from 'three';
import { createMountainRidgeGeometry, createMountainRidgeMaterial, createMountainBaseFog } from './mountain-ridge-prototype.js';

const host=document.querySelector('#preview');
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x0b1728);
const camera=new THREE.PerspectiveCamera(39,innerWidth/innerHeight,0.1,150);
camera.position.set(0,9,48);
camera.lookAt(0,2,-15);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'default'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.NoToneMapping;
host.appendChild(renderer.domElement);

const rearPoints=[
 [0,1.0],[.055,4.8],[.105,2.7],[.17,8.4],[.225,3.6],[.29,5.2],
 [.35,2.3],[.425,9.3],[.485,3.8],[.555,6.6],[.615,2.8],[.69,8.5],
 [.75,3.5],[.82,6.4],[.88,2.5],[.95,7.9],[1,1.2]
].map(([x,height])=>({x,height}));
const frontPoints=[
 [0,.8],[.06,2.7],[.12,1.6],[.19,4.7],[.245,2.0],[.31,3.3],
 [.37,1.5],[.445,5.5],[.50,2.2],[.57,3.9],[.63,1.7],[.705,5.0],
 [.765,2.3],[.835,4.0],[.895,1.6],[.96,4.6],[1,.7]
].map(([x,height])=>({x,height}));

function addRidge(name,points,{width,z,baseY,opacity,fogColor,fogOpacity}) {
 const geometry=createMountainRidgeGeometry({xMin:-width/2,xMax:width/2,z,baseY,ridgePoints:points,snow:true});
 const material=createMountainRidgeMaterial({opacity});
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name=name;
 mesh.renderOrder=name==='rear-ridge'?1:2;
 scene.add(mesh);
 const fog=createMountainBaseFog({width:width+7,height:7.2,z:z+0.12,y:baseY-1.3,color:fogColor,opacity:fogOpacity});
 const fogMesh=new THREE.Mesh(fog.geometry,fog.material);
 fogMesh.renderOrder=mesh.renderOrder+0.1;
 scene.add(fogMesh);
 return {geometry,material,fogGeometry:fog.geometry,fogMaterial:fog.material};
}
const rear=addRidge('rear-ridge',rearPoints,{width:68,z:-29,baseY:-1.0,opacity:.72,fogColor:0x809bb6,fogOpacity:.30});
const front=addRidge('front-ridge',frontPoints,{width:62,z:-16,baseY:-.45,opacity:1,fogColor:0x7898b4,fogOpacity:.24});

let dragging=false,lastX=0,lastY=0,rotY=0,rotX=0,distance=48;
renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId)});
renderer.domElement.addEventListener('pointermove',e=>{if(!dragging)return;rotY+=(e.clientX-lastX)*.0035;rotX=THREE.MathUtils.clamp(rotX+(e.clientY-lastY)*.0018,-.2,.28);lastX=e.clientX;lastY=e.clientY});
renderer.domElement.addEventListener('pointerup',()=>dragging=false);
renderer.domElement.addEventListener('pointercancel',()=>dragging=false);
renderer.domElement.addEventListener('wheel',e=>{distance=THREE.MathUtils.clamp(distance+e.deltaY*.025,32,72)},{passive:true});
renderer.domElement.addEventListener('dblclick',()=>{rotY=0;rotX=0;distance=48});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
function render(){camera.position.set(Math.sin(rotY)*distance,9+rotX*18,Math.cos(rotY)*distance);camera.lookAt(0,2,-15);renderer.render(scene,camera);requestAnimationFrame(render)}
render();
window.addEventListener('pagehide',()=>{for(const layer of [rear,front]){layer.geometry.dispose();layer.material.dispose();layer.fogGeometry.dispose();layer.fogMaterial.dispose()}renderer.dispose()});
