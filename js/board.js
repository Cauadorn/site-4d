// Painel da seção de estratégia: um tabuleiro que sangra pelas bordas do painel escuro.
// O cubo azul da marca anda em "L" (o movimento do cavalo) e deixa um rastro de casas acesas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('board');
if (canvas) {
  const wrap = canvas.parentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.fog = new THREE.Fog(0x0a0f1f, 9, 17);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const CAM = new THREE.Vector3(4.6, 5.4, 7.4);
  camera.position.copy(CAM);
  camera.lookAt(0, 0, 0.3);

  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-3, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const glow = new THREE.PointLight(0x2f6bff, 3, 5, 1.6);
  scene.add(glow);

  const board = new THREE.Group();
  scene.add(board);

  const N = 8, STEP = 1.08, BLUE = new THREE.Color(0x1f55ff), BLACK = new THREE.Color(0x000000);
  const tileGeo = new RoundedBoxGeometry(1, 0.32, 1, 5, 0.08);
  const tiles = [];
  const at = (i) => (i - (N - 1) / 2) * STEP;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const base = new THREE.Color((i + j) % 2 ? 0x0e1530 : 0x18234c);
    const mat = new THREE.MeshPhysicalMaterial({ color: base.clone(), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.4 });
    const m = new THREE.Mesh(tileGeo, mat);
    m.position.set(at(i), 0, at(j));
    m.castShadow = m.receiveShadow = true;
    board.add(m);
    tiles.push({ m, base, press: 0, heat: 0 });
  }
  const tileAt = (i, j) => tiles[i * N + j];

  const REST = 0.16 + 0.35;
  const piece = new THREE.Mesh(
    new RoundedBoxGeometry(0.7, 0.7, 0.7, 8, 0.14),
    new THREE.MeshPhysicalMaterial({ color: 0x2f6bff, emissive: 0x0b2fd6, emissiveIntensity: 0.2, roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.6 })
  );
  piece.castShadow = true;
  board.add(piece);

  // O cubo fica na região central, que é a que aparece no painel
  const LO = 1, HI = N - 2;
  const L = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  let cur = { i: 3, j: 4 }, prev = null, next = null, t = 0, wait = 0.5;
  piece.position.set(at(cur.i), REST, at(cur.j));
  tileAt(cur.i, cur.j).heat = 1;

  function pick() {
    const ok = L.map(([a, b]) => ({ i: cur.i + a, j: cur.j + b }))
      .filter((p) => p.i >= LO && p.i <= HI && p.j >= LO && p.j <= HI && !(prev && p.i === prev.i && p.j === prev.j));
    return ok[Math.floor(Math.random() * ok.length)];
  }

  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Em painel estreito a câmera recua para o tabuleiro continuar preenchendo
    camera.position.copy(CAM).multiplyScalar(w / h < 0.9 ? 1.25 : 1);
    camera.lookAt(0, 0, 0.3);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(wrap);
  resize();

  let px = 0, tx = 0, visible = false, last = performance.now();
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); }).observe(wrap);

  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  const t0 = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    if (!reduce) {
      if (!next) {
        wait -= dt;
        if (wait <= 0) { next = pick(); t = 0; }
      } else {
        t = Math.min(t + dt / 0.8, 1);
        const e = ease(t), di = next.i - cur.i, dj = next.j - cur.j;
        piece.position.set(at(cur.i) + di * STEP * e, REST + Math.sin(Math.PI * e) * 1.2, at(cur.j) + dj * STEP * e);
        piece.rotation.set(e * dj * Math.PI / 2, 0, -e * di * Math.PI / 2);
        if (t === 1) {
          prev = cur; cur = next; next = null; wait = 0.65;
          piece.rotation.set(0, 0, 0);
          const tl = tileAt(cur.i, cur.j);
          tl.heat = 1; tl.press = 1;
        }
      }
    }

    for (const tl of tiles) {
      tl.press *= Math.exp(-dt * 3);
      tl.heat *= Math.exp(-dt * 0.42); // o rastro apaga devagar
      tl.m.position.y = -0.1 * tl.press;
      tl.m.material.color.lerpColors(tl.base, BLUE, Math.min(tl.heat * 1.1, 1));
      tl.m.material.emissive.lerpColors(BLACK, BLUE, tl.heat * 0.55);
    }
    const here = tileAt(cur.i, cur.j);
    if (!next) { here.heat = Math.max(here.heat, 0.95); piece.position.y = REST - 0.1 * here.press; }
    glow.position.set(piece.position.x, piece.position.y + 0.9, piece.position.z);

    px += (tx - px) * 0.05;
    const drift = reduce ? 0 : Math.sin((now - t0) / 1000 * 0.2) * 0.12;
    board.rotation.y = -0.35 + drift + px * 0.35;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
