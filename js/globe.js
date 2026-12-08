// Mapa vivo: globo pontilhado que balança devagar. As cidades acendem uma de cada vez,
// junto com o nome na lista ao lado, e arcos saem de Belo Horizonte para as outras praças.
import * as THREE from 'three';

const canvas = document.getElementById('globe');
if (canvas) {
  const wrap = canvas.parentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Máscara de terra/mar (terra escura)
  const MASK = 'assets/img/earth-mask.jpg';

  // "at" aponta para o marcador usado: Nova Lima é vizinha de BH e divide o mesmo ponto
  const CITIES = [
    { name: 'Belo Horizonte/MG', lat: -19.92, lon: -43.94, hq: true },
    { name: 'São Paulo/SP', lat: -23.55, lon: -46.63 },
    { name: 'Rio de Janeiro/RJ', lat: -22.91, lon: -43.17 },
    { name: 'Goiânia/GO', lat: -16.69, lon: -49.26 },
    { name: 'Nova Lima/MG', at: 0 },
    { name: 'Nova Iorque', lat: 40.71, lon: -74.01 },
    { name: 'Miami', lat: 25.76, lon: -80.19 },
    { name: 'Orlando', lat: 28.54, lon: -81.38 },
  ];

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0, 4.25);

  // Materiais por função, para trocar de cor junto com o tema
  const MATS = { bg: [], dot: [], blue: [] };
  const reg = (role, m) => (MATS[role].push(m), m);
  const PAL = { dark: { bg: 0x060912, dot: 0x7f90c8, blue: 0x5c88ff }, light: { bg: 0xf3f2ee, dot: 0x3d4a78, blue: 0x003fff } };
  function retheme() {
    const el = document.getElementById('globe');
    const p = PAL[document.documentElement.dataset.theme === 'light' && !(el && el.closest('.is-dark')) ? 'light' : 'dark'];
    for (const role in MATS) MATS[role].forEach((m) => m.color.setHex(p[role]));
  }
  addEventListener('themechange', retheme);

  const globe = new THREE.Group();
  scene.add(globe);
  const BASE_Y = -0.56, BASE_X = 0.2;

  const R = 1;
  const pos = (lat, lon, r = R) => {
    const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
  };

  // Esfera que esconde o lado de trás, na cor do fundo
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 64), reg('bg', new THREE.MeshBasicMaterial({ color: 0x060912 }))));

  // Textura redonda para os pontos
  const dot = document.createElement('canvas'); dot.width = dot.height = 64;
  const dc = dot.getContext('2d'); dc.fillStyle = '#fff'; dc.beginPath(); dc.arc(32, 32, 28, 0, Math.PI * 2); dc.fill();
  const dotTex = new THREE.CanvasTexture(dot);

  function buildDots(isLand) {
    const pts = [];
    const STEP = 1.55;
    for (let lat = -58; lat <= 84; lat += STEP) {
      const dl = STEP / Math.max(Math.cos(lat * Math.PI / 180), 0.2);
      for (let lon = -180; lon < 180; lon += dl) if (isLand(lat, lon)) pts.push(pos(lat, lon));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    globe.add(new THREE.Points(g, reg('dot', new THREE.PointsMaterial({ color: 0x7f90c8, size: 0.022, map: dotTex, alphaTest: 0.5, transparent: true, sizeAttenuation: true }))));
    retheme();
  }

  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    buildDots((lat, lon) => {
      const u = Math.floor(((lon + 180) / 360) * c.width) % c.width, v = Math.min(c.height - 1, Math.floor(((90 - lat) / 180) * c.height));
      return d[(v * c.width + u) * 4] < 170;
    });
  };
  img.onerror = () => buildDots(() => true);
  img.src = MASK;

  // Um marcador por ponto no mapa: núcleo pequeno + um anel que só aparece quando a cidade "pinga"
  const blue = 0x5c88ff;
  const markers = CITIES.map((c) => {
    if (c.at !== undefined) return null;
    const g = new THREE.Group();
    const p = pos(c.lat, c.lon, R * 1.004);
    g.position.copy(p);
    g.lookAt(p.clone().multiplyScalar(2));
    const core = new THREE.Mesh(new THREE.CircleGeometry(c.hq ? 0.0125 : 0.0085, 24), reg('blue', new THREE.MeshBasicMaterial({ color: blue })));
    const halo = new THREE.Mesh(new THREE.CircleGeometry(c.hq ? 0.0185 : 0.0137, 32), reg('bg', new THREE.MeshBasicMaterial({ color: 0x060912 })));
    halo.position.z = -0.0005;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.011, 0.0135, 48), reg('blue', new THREE.MeshBasicMaterial({ color: blue, transparent: true, opacity: 0, side: THREE.DoubleSide })));
    ring.position.z = 0.0005;
    g.add(halo, core, ring);
    globe.add(g);
    return { core, ring, ping: 1, glow: 0 };
  });
  const markerOf = (i) => markers[CITIES[i].at !== undefined ? CITIES[i].at : i];

  // Arcos a partir de BH, com um ponto viajando em cada um
  const hq = CITIES[0];
  const arcs = CITIES.filter((c) => !c.hq && c.at === undefined).map((c, k) => {
    const a = pos(hq.lat, hq.lon).normalize(), b = pos(c.lat, c.lon).normalize();
    const ang = a.angleTo(b), lift = 0.025 + ang * 0.22, pts = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      const v = new THREE.Vector3().copy(a).multiplyScalar(Math.sin((1 - t) * ang)).addScaledVector(b, Math.sin(t * ang)).divideScalar(Math.sin(ang));
      pts.push(v.multiplyScalar(R * (1.004 + Math.sin(Math.PI * t) * lift)));
    }
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), reg('blue', new THREE.LineBasicMaterial({ color: blue, transparent: true, opacity: 0.4 }))));
    const runner = new THREE.Mesh(new THREE.SphereGeometry(ang > 0.5 ? 0.009 : 0.0045, 12, 12), reg('blue', new THREE.MeshBasicMaterial({ color: blue })));
    globe.add(runner);
    return { pts, runner, speed: 0.2 + 0.4 / (1 + ang * 4), offset: k * 0.31 };
  });

  // Lista ao lado: a cidade da vez fica destacada; passar o mouse escolhe a cidade
  const items = [...document.querySelectorAll('[data-city]')];
  let hover = -1, current = -1, nextAt = 0;
  items.forEach((li) => {
    li.addEventListener('pointerenter', () => { hover = Number(li.dataset.city); fire(hover); });
    li.addEventListener('pointerleave', () => { hover = -1; });
  });
  function fire(i) {
    current = i;
    markerOf(i).ping = 0;
    items.forEach((li) => li.classList.toggle('is-on', Number(li.dataset.city) === i));
  }

  retheme();

  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = 4.25 / Math.min(w / h, 1);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(wrap);
  resize();

  let px = 0, py = 0, tx = 0, ty = 0, visible = false, last = performance.now();
  addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); }).observe(wrap);

  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = reduce ? 0 : (now - t0) / 1000;
    px += (tx - px) * 0.04; py += (ty - py) * 0.04;
    globe.rotation.y = BASE_Y + Math.sin(t * 0.22) * 0.2 + px * 0.35;
    globe.rotation.x = BASE_X + Math.sin(t * 0.17) * 0.04 + py * 0.15;

    // Uma cidade por vez, em sequência
    if (!reduce && now >= nextAt) {
      fire(hover >= 0 ? hover : (current + 1) % CITIES.length);
      nextAt = now + 1500;
    }
    markers.forEach((m) => {
      if (!m) return;
      m.ping = Math.min(m.ping + dt / 1.4, 1);
      const k = 1 - Math.pow(1 - m.ping, 3);
      m.ring.scale.setScalar(1 + k * 5.5);
      m.ring.material.opacity = (1 - m.ping) * 0.9;
      const on = current >= 0 && markerOf(current) === m ? 1 : 0;
      m.glow += (on - m.glow) * 0.1;
      m.core.scale.setScalar(1 + m.glow * 0.7);
    });
    arcs.forEach((a) => {
      const k = (t * a.speed + a.offset) % 1;
      a.runner.position.copy(a.pts[Math.floor(k * 64)]);
    });
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
