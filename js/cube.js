import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('cube');
const wrap = canvas.parentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
camera.position.set(0, 0, 11.6);

const rig = new THREE.Group();
scene.add(rig);

// Cubo interno: azul da marca, acabamento envernizado
const core = new THREE.Mesh(
  new RoundedBoxGeometry(1.6, 1.6, 1.6, 10, 0.28),
  new THREE.MeshPhysicalMaterial({ color: 0x0b34e6, emissive: 0x0624c8, emissiveIntensity: 0.18, roughness: 0.18, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 })
);
rig.add(core);

// Gaiola externa: arestas finas com esferas nos vértices
const cage = new THREE.Group();
const S = 1.22;
const rodMat = new THREE.MeshStandardMaterial({ color: 0xdfe6ff, emissive: 0x8fa6ff, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.4 });
const rodGeo = new THREE.CylinderGeometry(0.012, 0.012, S * 2, 12);
const ballGeo = new THREE.SphereGeometry(0.055, 24, 24);
for (const a of [-1, 1]) for (const b of [-1, 1]) {
  const x = new THREE.Mesh(rodGeo, rodMat); x.rotation.z = Math.PI / 2; x.position.set(0, a * S, b * S); cage.add(x);
  const y = new THREE.Mesh(rodGeo, rodMat); y.position.set(a * S, 0, b * S); cage.add(y);
  const z = new THREE.Mesh(rodGeo, rodMat); z.rotation.x = Math.PI / 2; z.position.set(a * S, b * S, 0); cage.add(z);
  for (const c of [-1, 1]) { const s = new THREE.Mesh(ballGeo, rodMat); s.position.set(a * S, b * S, c * S); cage.add(s); }
}
rig.add(cage);

// Cores do cubo e da gaiola acompanham o tema
function applyTheme() {
  const dark = document.documentElement.dataset.theme !== 'light';
  rodMat.color.set(dark ? 0xdfe6ff : 0x0a0f1f);
  rodMat.emissive.set(dark ? 0x8fa6ff : 0x000000);
  core.material.color.set(dark ? 0x0b34e6 : 0x0034e0);
  core.material.emissiveIntensity = dark ? 0.18 : 0;
  core.material.envMapIntensity = dark ? 1.1 : 0.55;
}
applyTheme();
addEventListener('themechange', applyTheme);

const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(3, 4, 5);
scene.add(key);

rig.rotation.set(0.5, 0.7, 0.08);

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap);
resize();

let px = 0, py = 0, tx = 0, ty = 0, visible = true;
addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(wrap);

const t0 = performance.now();
function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  const t = reduce ? 0 : (performance.now() - t0) / 1000;
  const p = window.__hero || 0;
  px += (tx - px) * 0.05; py += (ty - py) * 0.05;
  core.rotation.set(t * 0.16 + p * 2.4, -t * 0.22 - p * 3.2, 0);
  cage.rotation.set(-t * 0.07 + p * 1.2, t * 0.1 + p * 1.6, 0);
  rig.rotation.x = 0.5 + py * 0.35;
  rig.rotation.y = 0.7 + px * 0.5;
  rig.position.y = p * 0.8;
  renderer.render(scene, camera);
}
frame();
