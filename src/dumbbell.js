// The hero's 3D dumbbell. Built entirely in code (no model file to download):
// a knurled chrome handle, brass collars and lathe-turned iron plates with an engraved ZOR face.
// Bundled with `npm run build` into js/dumbbell.js.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, CylinderGeometry, LatheGeometry, CircleGeometry,
  PlaneGeometry, TorusGeometry, Vector2, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial,
  CanvasTexture, RepeatWrapping, SRGBColorSpace, ACESFilmicToneMapping, PMREMGenerator, DirectionalLight,
  HemisphereLight, Timer, MathUtils
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const BRASS = 0xc9a45c;

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

// Diamond knurling as a bump map, only in the two grip zones
function knurlTexture() {
  const tex = new CanvasTexture(canvas(512, 64, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.4;
    for (let x = -h; x < w + h; x += 6) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke();
      g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke();
    }
    // smooth centre band, like a real handle
    g.fillStyle = '#808080'; g.fillRect(w * 0.44, 0, w * 0.12, h);
  }));
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 6);
  tex.rotation = Math.PI / 2;
  return tex;
}

// Engraved face for the outer plates
function faceTexture() {
  const tex = new CanvasTexture(canvas(512, 512, (g, w) => {
    const c = w / 2;
    g.clearRect(0, 0, w, w);
    g.strokeStyle = 'rgba(226,194,127,0.55)';
    for (const [r, lw] of [[244, 3], [226, 1.5], [118, 2], [104, 1]]) { g.lineWidth = lw; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#E2C27F';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const word = 'ZOR FITNESS   EST 2018   ISLAMABAD   ';
    const step = (Math.PI * 2) / word.length;
    g.font = '700 30px "Big Shoulders Display", Impact, sans-serif';
    for (let i = 0; i < word.length; i++) {
      g.save(); g.translate(c, c); g.rotate(i * step); g.fillText(word[i], 0, -186); g.restore();
    }
    g.font = '800 64px "Big Shoulders Display", Impact, sans-serif';
    g.fillText('20', c, c - 8);
    g.font = '700 26px "Big Shoulders Display", Impact, sans-serif';
    g.fillText('KG', c, c + 36);
  }));
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Soft contact shadow, cheaper than real shadow maps
function shadowTexture() {
  return new CanvasTexture(canvas(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.62)');
    r.addColorStop(0.45, 'rgba(0,0,0,0.28)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }));
}

// Cross-section of a cast plate: hub, recessed face, raised rim. Revolved around the Y axis.
function plateGeometry(R, t, seg) {
  const h = t / 2, d = t * 0.22, w = Math.min(0.12, R * 0.14), hub = 0.19;
  const p = [
    [hub, -h], [0.33, -h], [0.37, -h + d], [R - w - 0.02, -h + d], [R - w, -h], [R - 0.025, -h], [R, -h + 0.025],
    [R, h - 0.025], [R - 0.025, h], [R - w, h], [R - w - 0.02, h - d], [0.37, h - d], [0.33, h], [hub, h], [hub, -h]
  ].map(([x, y]) => new Vector2(x, y));
  const g = new LatheGeometry(p, seg);
  g.computeVertexNormals();
  return { geo: g, faceR: R - w - 0.03, faceY: h - d };
}

export function mountDumbbell(container, opts = {}) {
  const reduced = !!opts.reducedMotion;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const seg = small ? 64 : 112;

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null; // no WebGL: the page keeps its photo fallback
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const el = renderer.domElement;
  el.setAttribute('aria-hidden', 'true');
  el.style.width = '100%'; el.style.height = '100%'; el.style.display = 'block';
  container.appendChild(el);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.035).texture;
  scene.environmentIntensity = 0.85;
  envScene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });

  const camera = new PerspectiveCamera(30, 1, 0.1, 50);

  // Lights: warm key from the top right, cool rim from behind, soft fill
  const key = new DirectionalLight(0xffe0b0, 2.4); key.position.set(4, 5, 4); scene.add(key);
  const rim = new DirectionalLight(0x9fb6ff, 1.6); rim.position.set(-5, 2, -4); scene.add(rim);
  scene.add(new HemisphereLight(0xfff4e0, 0x1c1d1f, 0.35));

  // Materials
  const chrome = new MeshStandardMaterial({ color: 0xe8e8ea, metalness: 1, roughness: 0.16 });
  const knurl = new MeshStandardMaterial({ color: 0xd6d6d8, metalness: 1, roughness: 0.3, bumpMap: knurlTexture(), bumpScale: 1.2 });
  const brass = new MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.26 });
  const iron = new MeshPhysicalMaterial({ color: 0x232428, metalness: 0.65, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.22 });
  const face = new MeshStandardMaterial({ map: faceTexture(), transparent: true, metalness: 1, roughness: 0.3, color: 0xffffff, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

  // Build the dumbbell along the Y axis, then lay it on its side
  const bell = new Group();
  const add = (geo, mat, y = 0) => { const m = new Mesh(geo, mat); m.position.y = y; bell.add(m); return m; };
  add(new CylinderGeometry(0.155, 0.155, 1.3, seg, 1, true), knurl);              // grip
  add(new CylinderGeometry(0.165, 0.165, 2.95, seg), chrome);                      // sleeve running through the plates (hidden in the middle)

  const plates = [[0.98, 0.17], [0.84, 0.15], [0.69, 0.13]];
  for (const side of [1, -1]) {
    let y = 0.65;
    add(new CylinderGeometry(0.27, 0.27, 0.08, seg), brass, side * (y + 0.04)); // inner collar
    add(new TorusGeometry(0.27, 0.012, 12, seg).rotateX(Math.PI / 2), brass, side * (y + 0.08));
    y += 0.085;
    plates.forEach(([R, t], i) => {
      const { geo, faceR, faceY } = plateGeometry(R, t, seg);
      const cy = side * (y + t / 2);
      add(geo, iron, cy);
      if (i === 0) add(new TorusGeometry(R - 0.06, 0.014, 12, seg).rotateX(Math.PI / 2), brass, cy + side * (t / 2 + 0.001));
      if (i === plates.length - 1) {
        const decal = new CircleGeometry(faceR, seg).rotateX(side > 0 ? -Math.PI / 2 : Math.PI / 2);
        add(decal, face, cy + side * (faceY + 0.003));
      }
      y += t + 0.012;
    });
    add(new CylinderGeometry(0.25, 0.25, 0.11, seg), brass, side * (y + 0.055));   // outer collar
    add(new CylinderGeometry(side > 0 ? 0.14 : 0.18, side > 0 ? 0.18 : 0.14, 0.06, seg), chrome, side * (y + 0.14)); // end cap
  }
  bell.rotation.z = Math.PI / 2; // horizontal

  const pivot = new Group(); // turntable and tilt
  pivot.add(bell);
  scene.add(pivot);

  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.3;
  scene.add(shadow);

  // Fit the dumbbell to the container, whatever its shape
  function resize() {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fitW = 3.5 / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    const fitH = 3.1 / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    camera.position.set(0, 0.55, Math.max(fitW, fitH));
    camera.lookAt(0, -0.05, 0);
    camera.updateProjectionMatrix();
    if (!running) render();
  }

  // State
  const s = { mx: 0, my: 0, tx: 0, ty: 0, vel: 0, spin: 0.6, roll: 0, t: 0, reveal: reduced ? 1 : 0, revealing: false };
  const timer = new Timer();
  let running = false, visible = true, destroyed = false;

  function pose() {
    const e = 1 - Math.pow(1 - s.reveal, 4); // ease out
    const sc = 0.55 + 0.45 * e;
    pivot.scale.setScalar(sc);
    const float = reduced ? 0 : Math.sin(s.t * 1.1) * 0.07;
    pivot.position.y = float + (1 - e) * -0.4;
    pivot.rotation.set(
      0.32 + Math.sin(s.t * 0.55) * 0.16 + s.my * 0.3,
      s.spin + (1 - e) * -2.4,
      -0.28 + Math.sin(s.t * 0.37) * 0.1 - s.mx * 0.22
    );
    bell.rotation.y = s.roll; // roll around its own long axis
    const lift = (pivot.position.y + 0.4) * 0.5;
    shadow.scale.set(3.4 * sc * (1 - lift * 0.3), 1.25 * sc, 1);
    shadow.material.opacity = e * (0.95 - lift * 0.6);
  }
  function render() { pose(); renderer.render(scene, camera); }

  function tick() {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    s.t += dt;
    if (s.revealing && s.reveal < 1) s.reveal = Math.min(1, s.reveal + dt / 1.6);
    s.vel *= Math.pow(0.04, dt); // scroll boost fades out
    if (!reduced) {
      s.spin += dt * (0.42 + Math.min(Math.abs(s.vel), 4) * 0.5);
      s.roll += dt * 0.25;
    }
    // follow the cursor with a soft delay
    const k = 1 - Math.pow(0.0015, dt);
    s.mx += (s.tx - s.mx) * k; s.my += (s.ty - s.my) * k;
    render();
  }

  function update() {
    const want = visible && !document.hidden && !destroyed && !reduced;
    if (want === running) return;
    running = want;
    renderer.setAnimationLoop(running ? tick : null);
    if (running) timer.reset?.();
  }

  const onMove = e => {
    s.tx = (e.clientX / innerWidth) * 2 - 1;
    s.ty = (e.clientY / innerHeight) * 2 - 1;
    if (reduced) { s.mx = s.tx * 0.4; s.my = s.ty * 0.4; render(); }
  };
  const fine = matchMedia('(pointer: fine)').matches;
  if (fine) addEventListener('pointermove', onMove, { passive: true });

  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; update(); }, { rootMargin: '80px' });
  io.observe(container);
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  const onVis = () => update();
  document.addEventListener('visibilitychange', onVis);

  // Re-draw the face once the display font has loaded, so the engraving uses it
  document.fonts?.load('800 64px "Big Shoulders Display"').then(() => { if (destroyed) return; face.map.dispose(); face.map = faceTexture(); face.needsUpdate = true; if (!running) render(); });

  resize();
  update();

  return {
    canvas: el,
    reveal() { s.revealing = true; if (reduced) { s.reveal = 1; render(); } },
    kick(v) { s.vel = Math.max(-6, Math.min(6, v)); }, // scroll velocity adds spin
    destroy() {
      destroyed = true; update();
      removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      io.disconnect(); ro.disconnect();
      scene.traverse(o => { o.geometry?.dispose(); const m = o.material; if (m) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); } });
      scene.environment?.dispose(); pmrem.dispose(); renderer.dispose(); el.remove();
    }
  };
}
