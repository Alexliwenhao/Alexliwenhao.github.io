import * as THREE from '../vendor/three.module.js';

const BASE_BG = 0xf3f3f0;

export const MAN_STYLES = [
  { skin: 0xe6c1a2, brief: 0xf6f7fa, hair: 0x3a332e, hairStyle: 'buzz', belly: 0, thin: 0, muscle: 0, face: 1, mustache: 0 },
  { skin: 0xd8ab88, brief: 0xebe4d4, hair: 0x6a645c, hairStyle: 'ring', belly: 1, thin: 0, muscle: 0, face: 1, mustache: 1 },
  { skin: 0xedd5c2, brief: 0x8f969d, hair: 0x26201c, hairStyle: 'messy', belly: 0, thin: 1, muscle: 0, face: 1, mustache: 0 },
  { skin: 0xc48a62, brief: 0x22262c, hair: 0x1d1a18, hairStyle: 'buzz', belly: 0, thin: 0, muscle: 1, face: 1, mustache: 0 },
  { skin: 0xd6d2cb, brief: 0xc9c4ba, hair: 0xd6d2cb, hairStyle: 'none', belly: 0, thin: 0, muscle: 0, face: 0, mustache: 0 }
];

export const NUT_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-11, 0.38, -18),
  new THREE.Vector3(-7, 0.48, -12.5),
  new THREE.Vector3(-1.5, 0.58, -5.5),
  new THREE.Vector3(3.4, 0.66, 0.2),
  new THREE.Vector3(5.7, 0.70, 3.7)
]);

const MAN_POS = new THREE.Vector3(6.55, 0, 3.95);
const MAN_FACING = -Math.PI / 2;
const HEAD_POS = new THREE.Vector3(MAN_POS.x, 1.82, MAN_POS.z);

/** 第 depth 颗历史坚果在长线上的位置（0 远 → 1 近），近处间距指数收拢。 */
export function nutT(depth) {
  return 1 - 0.92 * (1 - Math.pow(0.94, Math.max(0, depth)));
}

/** 长线上的坚果大小：越靠近手边越大。 */
export function nutScale(t) {
  return 0.055 + 0.18 * Math.pow(clamp(t, 0, 1), 1.35);
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function std(color, roughness = 0.82, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(geo, mat, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = false;
  return m;
}

function makePeanut() {
  const g = new THREE.Group();
  const mat = std(0xc9a86a, 0.78);
  const low = mesh(new THREE.SphereGeometry(1, 10, 8), mat);
  low.scale.set(0.64, 0.74, 0.5);
  g.add(low);
  const top = mesh(new THREE.SphereGeometry(1, 10, 8), mat);
  top.scale.set(0.48, 0.52, 0.4);
  top.position.y = 0.66;
  g.add(top);
  return g;
}

function makePistachio() {
  const g = new THREE.Group();
  const shell = mesh(new THREE.SphereGeometry(1, 10, 8), std(0x8fae4a, 0.8));
  shell.scale.set(0.5, 0.78, 0.44);
  g.add(shell);
  const cap = mesh(new THREE.SphereGeometry(1, 10, 6), std(0xd9c9a3, 0.9));
  cap.scale.set(0.52, 0.34, 0.42);
  cap.position.y = 0.5;
  g.add(cap);
  const seam = mesh(new THREE.BoxGeometry(0.02, 0.62, 0.02), std(0x5f7a2c, 0.9), false);
  seam.position.z = 0.43;
  g.add(seam);
  return g;
}

function makeMan(style) {
  const st = MAN_STYLES[style % MAN_STYLES.length];
  const g = new THREE.Group();
  const skin = std(st.skin, 0.72);
  const skinMats = [skin];
  const bodyScale = st.belly ? 1.22 : st.muscle ? 1.1 : st.thin ? 0.82 : 1;

  const body = mesh(new THREE.CapsuleGeometry(0.28, 0.52, 5, 10), skin);
  body.position.y = 1.02;
  body.scale.set(bodyScale, 1, bodyScale);
  g.add(body);

  const briefs = mesh(new THREE.CylinderGeometry(0.29 * bodyScale, 0.25 * bodyScale, 0.3, 10), std(st.brief, 0.9));
  briefs.position.y = 0.61;
  g.add(briefs);

  // 正坐的腿
  for (const side of [-1, 1]) {
    const leg = mesh(new THREE.CapsuleGeometry(0.1, 0.42, 4, 8), skin);
    leg.rotation.z = side * 1.18;
    leg.position.set(side * 0.18, 0.33, 0.06);
    g.add(leg);
    const foot = mesh(new THREE.SphereGeometry(0.11, 8, 6), skin);
    foot.scale.set(1.3, 0.7, 1);
    foot.position.set(side * 0.43, 0.16, 0.12);
    g.add(foot);
  }

  // 手臂
  const arms = {};
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 1.4, 0);
    pivot.rotation.z = side * 0.18;
    const arm = mesh(new THREE.CapsuleGeometry(0.085, 0.38, 4, 8), skin);
    arm.position.y = -0.22;
    pivot.add(arm);
    const hand = mesh(new THREE.SphereGeometry(0.1, 8, 6), skin);
    hand.position.y = -0.45;
    pivot.add(hand);
    g.add(pivot);
    arms[side < 0 ? 'left' : 'right'] = pivot;
  }

  const head = mesh(new THREE.SphereGeometry(0.31, 12, 10), skin);
  head.position.y = 1.73;
  g.add(head);

  // 头发
  if (st.hairStyle === 'buzz') {
    const hair = mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(st.hair, 0.9));
    hair.position.y = 1.72;
    hair.scale.y = 1.0;
    g.add(hair);
    const back = mesh(new THREE.SphereGeometry(0.29, 12, 8), std(st.hair, 0.9));
    back.position.set(0, 1.77, -0.08);
    back.scale.set(1, 0.9, 0.55);
    g.add(back);
  } else if (st.hairStyle === 'ring') {
    const hair = mesh(new THREE.TorusGeometry(0.255, 0.055, 6, 14), std(st.hair, 0.9));
    hair.rotation.x = Math.PI / 2;
    hair.position.y = 1.86;
    g.add(hair);
  } else if (st.hairStyle === 'messy') {
    for (let i = 0; i < 5; i++) {
      const spike = mesh(new THREE.ConeGeometry(0.09, 0.22, 5), std(st.hair, 0.9));
      const a = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.22, 1.92 + (i % 2) * 0.04, Math.sin(a) * 0.2);
      spike.rotation.z = Math.cos(a) * 0.5;
      spike.rotation.x = Math.sin(a) * 0.4;
      g.add(spike);
    }
  }

  if (st.face) {
    for (const side of [-1, 1]) {
      const eye = mesh(new THREE.SphereGeometry(0.035, 6, 5), std(0x2b2620, 0.9), false);
      eye.position.set(side * 0.1, 1.76, 0.285);
      g.add(eye);
    }
    const mouth = mesh(new THREE.BoxGeometry(0.11, 0.018, 0.02), std(0x8f5c4c, 0.9), false);
    mouth.position.set(0, 1.62, 0.298);
    g.add(mouth);
    if (st.mustache) {
      const must = mesh(new THREE.BoxGeometry(0.18, 0.035, 0.03), std(st.hair, 0.9), false);
      must.position.set(0, 1.665, 0.3);
      g.add(must);
    }
  }

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { parts: { body, head, right: arms.right, left: arms.left }, skinMats, st, style: style % 5 };
  return g;
}

function addPigeon() {
  const g = new THREE.Group();
  const grey = std(0x8f949e, 0.85), dark = std(0x5a5f6a, 0.9), beak = std(0xc58b3a, 0.8);
  const body = mesh(new THREE.SphereGeometry(0.28, 10, 8), grey);
  body.scale.set(1.45, 0.9, 0.9);
  g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.15, 10, 8), grey);
  head.position.set(0.34, 0.15, 0);
  g.add(head);
  const b = mesh(new THREE.ConeGeometry(0.06, 0.22, 6), beak);
  b.rotation.z = -Math.PI / 2;
  b.position.set(0.52, 0.13, 0);
  g.add(b);
  const wingGeo = new THREE.ConeGeometry(0.34, 0.7, 4);
  const wings = [];
  for (const side of [-1, 1]) {
    const w = mesh(wingGeo, dark);
    w.rotation.z = side * Math.PI / 2;
    w.rotation.x = side * 0.4;
    w.position.set(-0.02, 0.08, side * 0.24);
    w.scale.z = 0.18;
    g.add(w);
    wings.push(w);
  }
  g.userData = { wings };
  return g;
}

function addRobot() {
  const g = new THREE.Group();
  const dark = std(0x2a2c30, 0.55, 0.3), blue = new THREE.MeshBasicMaterial({ color: 0x3ab8ff });
  const base = mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.26, 14), dark);
  base.position.y = 0.15;
  g.add(base);
  const top = mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 14), std(0x3a3d44, 0.5, 0.3));
  top.position.y = 0.33;
  g.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 16), blue);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.4;
  g.add(ring);
  const brushes = [];
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.BoxGeometry(0.28, 0.03, 0.04), std(0x777777, 0.8), false);
    b.position.set(0.38, 0.05, 0);
    const pivot = new THREE.Group();
    pivot.add(b);
    pivot.rotation.y = i * Math.PI * 2 / 3;
    g.add(pivot);
    brushes.push(pivot);
  }
  g.userData = { ring, brushes };
  return g;
}

function addMomonga() {
  const g = new THREE.Group();
  const brown = std(0x8a735f, 0.85), light = std(0xa58a72, 0.85), dark = std(0x2b2620, 0.9);
  const body = mesh(new THREE.SphereGeometry(0.26, 10, 8), brown);
  body.scale.set(1.1, 0.9, 0.85);
  g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.17, 10, 8), light);
  head.position.set(0.16, 0.1, 0);
  g.add(head);
  for (const side of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.025, 6, 5), dark, false);
    eye.position.set(0.27, 0.12, side * 0.08);
    g.add(eye);
    const wing = mesh(new THREE.ConeGeometry(0.42, 0.72, 3), light);
    wing.rotation.z = side * Math.PI / 2;
    wing.scale.z = 0.12;
    wing.position.set(-0.05, 0.02, side * 0.42);
    g.add(wing);
  }
  return g;
}

function addFire() {
  const g = new THREE.Group();
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const f = mesh(new THREE.ConeGeometry(0.11, 0.55 + (i % 3) * 0.16, 5), new THREE.MeshBasicMaterial({
      color: i % 2 ? 0xff8a2a : 0xffc23a, transparent: true, opacity: 0.9
    }), false);
    f.position.set(-0.3 + i * 0.12, 0.2, (i % 2) * 0.08 - 0.04);
    g.add(f);
    flames.push(f);
  }
  g.userData = { flames };
  return g;
}

function addRain() {
  const count = 500;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 18;
    pos[i * 3 + 1] = Math.random() * 8;
    pos[i * 3 + 2] = -12 + Math.random() * 18;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0x7d9bb5, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false
  }));
  return p;
}

function addWakame() {
  const g = new THREE.Group();
  const strands = [];
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let k = 0; k < 5; k++) {
      pts.push(new THREE.Vector3((i - 1) * 0.16 + Math.sin(k * 1.7 + i) * 0.08, k * 0.16, Math.cos(k + i) * 0.08));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = mesh(new THREE.TubeGeometry(curve, 8, 0.055, 5, false), std(i % 2 ? 0x3f7a52 : 0x5a9668, 0.9), false);
    g.add(tube);
    strands.push(tube);
  }
  g.userData = { strands };
  return g;
}

function addKoala() {
  const g = new THREE.Group();
  const grey = std(0x8e9498, 0.9), dark = std(0x3a3633, 0.9);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(0.15, 8, 6), grey);
    c.add(body);
    const head = mesh(new THREE.SphereGeometry(0.12, 8, 6), grey);
    head.position.y = 0.12;
    c.add(head);
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(0.06, 6, 5), grey);
      ear.position.set(side * 0.1, 0.19, 0);
      c.add(ear);
      const eye = mesh(new THREE.SphereGeometry(0.018, 5, 4), dark, false);
      eye.position.set(side * 0.04, 0.14, 0.1);
      c.add(eye);
    }
    c.position.set((i - 1) * 0.24, 0.1 + (i % 2) * 0.06, 0);
    g.add(c);
  }
  return g;
}

function addDoor() {
  const g = new THREE.Group();
  const frame = mesh(new THREE.BoxGeometry(0.9, 1.7, 0.12), std(0xe8e4d8, 0.9));
  frame.position.y = 0.85;
  g.add(frame);
  const inner = mesh(new THREE.BoxGeometry(0.72, 1.5, 0.1), std(0x14110d, 0.9));
  inner.position.set(0, 0.82, 0.03);
  g.add(inner);
  const knob = mesh(new THREE.SphereGeometry(0.035, 6, 5), std(0xc9a86a, 0.4, 0.6), false);
  knob.position.set(0.26, 0.82, 0.1);
  g.add(knob);
  return g;
}

function addBison() {
  const g = new THREE.Group();
  const dark = std(0x2b2622, 0.9), horn = std(0xefe7d8, 0.7);
  const body = mesh(new THREE.CapsuleGeometry(0.55, 1.0, 5, 10), dark);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.85;
  g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.4, 10, 8), dark);
  head.position.set(1.0, 0.75, 0);
  g.add(head);
  for (const side of [-1, 1]) {
    const h = mesh(new THREE.ConeGeometry(0.1, 0.45, 5), horn);
    h.rotation.z = side * 1.1;
    h.position.set(1.18, 0.98, side * 0.22);
    g.add(h);
    for (let i = 0; i < 2; i++) {
      const leg = mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), dark);
      leg.position.set(0.5 - i * 0.9, 0.26, side * 0.3);
      g.add(leg);
    }
  }
  return g;
}

function buildPunishGroup(scene) {
  const g = new THREE.Group();
  g.position.copy(MAN_POS);
  scene.add(g);
  const children = {};

  // 拍扁
  const palm = new THREE.Group();
  const palmMat = std(0xd8b9a0, 0.85);
  const pad = mesh(new THREE.BoxGeometry(2.1, 0.45, 1.5), palmMat);
  palm.add(pad);
  for (let i = 0; i < 4; i++) {
    const f = mesh(new THREE.BoxGeometry(0.34, 0.32, 0.55), palmMat);
    f.position.set(-0.7 + i * 0.47, -0.3, 0.65);
    palm.add(f);
  }
  palm.position.y = 6;
  g.add(palm);
  children.palm = palm;

  // 魔法阵
  const magic = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.75 + i * 0.32, 0.025, 6, 40), new THREE.MeshBasicMaterial({
      color: 0xbea0ff, transparent: true, opacity: 0.8 - i * 0.18
    }), false);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.3 + i * 0.55;
    magic.add(ring);
  }
  g.add(magic);
  children.magic = magic;

  // 扫描
  const scan = mesh(new THREE.BoxGeometry(4, 0.035, 3), new THREE.MeshBasicMaterial({
    color: 0x50dcff, transparent: true, opacity: 0.65
  }), false);
  g.add(scan);
  children.scan = scan;

  // 黑洞
  const hole = new THREE.Group();
  const core = mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0x07060a }), false);
  hole.add(core);
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.7 + i * 0.2, 0.02, 6, 30), new THREE.MeshBasicMaterial({
      color: 0x8c6eff, transparent: true, opacity: 0.65 - i * 0.14
    }), false);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.8;
    hole.add(ring);
  }
  hole.position.y = 0.8;
  g.add(hole);
  children.hole = hole;

  // 门 / 后室
  const door = addDoor();
  door.position.set(1.4, 0, 0.4);
  door.rotation.y = -0.5;
  g.add(door);
  children.door = door;

  // 野牛
  const bison = addBison();
  bison.position.set(4, 0, -0.4);
  bison.rotation.y = Math.PI;
  g.add(bison);
  children.bison = bison;

  // 另一个自己
  const another = makeMan(1);
  another.position.set(-0.2, 0, 0);
  another.rotation.y = MAN_FACING;
  another.visible = false;
  g.add(another);
  children.another = another;

  // 狙击
  const snipe = new THREE.Group();
  const laser = mesh(new THREE.BoxGeometry(8, 0.015, 0.015), new THREE.MeshBasicMaterial({ color: 0xff3c3c }), false);
  laser.position.set(-2, 1.3, -0.1);
  snipe.add(laser);
  const flash = mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.9
  }), false);
  flash.position.set(0, 1.2, 0);
  snipe.add(flash);
  g.add(snipe);
  children.snipe = snipe;

  for (const k in children) children[k].visible = false;
  return { group: g, children };
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BASE_BG);
  scene.fog = new THREE.Fog(BASE_BG, 16, 46);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const camBase = new THREE.Vector3(10.6, 5.8, 14.2);
  const camTarget = new THREE.Vector3(0.8, 1.15, -2.4);
  camera.position.copy(camBase);
  camera.lookAt(camTarget);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x9a9488, 2.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff6e8, 2.4);
  dir.position.set(7, 14, 8);
  dir.castShadow = true;
  dir.shadow.mapSize.set(2048, 2048);
  dir.shadow.camera.left = -12;
  dir.shadow.camera.right = 12;
  dir.shadow.camera.top = 12;
  dir.shadow.camera.bottom = -12;
  dir.shadow.camera.near = 0.5;
  dir.shadow.camera.far = 45;
  dir.shadow.bias = -0.0006;
  scene.add(dir);
  const fill = new THREE.DirectionalLight(0xbfd4ff, 0.55);
  fill.position.set(-8, 6, -6);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0xf0efeb, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 坚果池
  const nutPool = [];
  const nutLayer = new THREE.Group();
  scene.add(nutLayer);
  for (let i = 0; i < 250; i++) {
    const g = new THREE.Group();
    const pea = makePeanut();
    const pis = makePistachio();
    g.add(pea, pis);
    g.visible = false;
    g.userData = { pea, pis };
    nutLayer.add(g);
    nutPool.push(g);
  }

  // 最后放下的那颗的光环
  const glow = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.018, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xc9a86a, transparent: true, opacity: 0.7 })
  );
  glow.rotation.x = Math.PI / 2;
  glow.visible = false;
  scene.add(glow);

  // 主角
  let man = makeMan(0);
  man.position.copy(MAN_POS);
  man.rotation.y = MAN_FACING;
  scene.add(man);

  // 9 种阻害
  const hazards = {};
  const hazardDefs = {
    pigeon: addPigeon,
    robot: addRobot,
    momonga: addMomonga,
    fire: addFire,
    rain: addRain,
    wakame: addWakame,
    koala: addKoala,
    door: addDoor
  };
  for (const key in hazardDefs) {
    const h = hazardDefs[key]();
    h.visible = false;
    scene.add(h);
    hazards[key] = h;
  }
  const farMan = makeMan(0);
  farMan.scale.setScalar(0.32);
  farMan.position.copy(NUT_CURVE.getPointAt(0.04));
  farMan.rotation.y = 0.6;
  farMan.visible = false;
  scene.add(farMan);
  hazards.far = farMan;

  // 狂热彩纸
  const confettiCount = 140;
  const confettiPos = new Float32Array(confettiCount * 3);
  const confettiVel = [];
  for (let i = 0; i < confettiCount; i++) {
    confettiPos[i * 3] = (Math.random() - 0.5) * 18;
    confettiPos[i * 3 + 1] = Math.random() * 9;
    confettiPos[i * 3 + 2] = -8 + Math.random() * 14;
    confettiVel.push(0.6 + Math.random() * 1.2);
  }
  const confettiGeo = new THREE.BufferGeometry();
  confettiGeo.setAttribute('position', new THREE.BufferAttribute(confettiPos, 3));
  const confetti = new THREE.Points(confettiGeo, new THREE.PointsMaterial({
    color: 0xff3ab0, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false
  }));
  confetti.visible = false;
  scene.add(confetti);

  const feverLight = new THREE.PointLight(0xff3ab0, 0, 20);
  feverLight.position.set(2, 4, 2);
  scene.add(feverLight);

  const punish = buildPunishGroup(scene);

  let lastStyle = -1;

  function setManStyle(style) {
    style = ((style % 5) + 5) % 5;
    if (style === lastStyle) return;
    lastStyle = style;
    if (man) scene.remove(man);
    man = makeMan(style);
    man.position.copy(MAN_POS);
    man.rotation.y = MAN_FACING;
    scene.add(man);
  }

  function placeNut(slot, type, t, scale, rot) {
    const g = nutPool[slot];
    if (!g) return;
    const p = NUT_CURVE.getPointAt(clamp(t, 0, 1));
    g.position.copy(p);
    g.position.y += 0.03;
    g.rotation.set(0, rot, 0);
    g.scale.setScalar(scale);
    g.userData.pea.visible = type === 0;
    g.userData.pis.visible = type === 1;
    g.visible = true;
  }

  function updateNuts(state) {
    const history = state.history || [];
    const n = history.length;
    let slot = 0;
    const demoN = n ? 55 : 85;
    for (let i = 0; i < demoN; i++) {
      const t = 0.02 + (i / Math.max(1, demoN - 1)) * 0.86;
      placeNut(slot++, i % 2, t, 0.035 + 0.055 * t, (i * 1.7) % 3.14);
    }
    const from = Math.max(0, n - 180);
    for (let i = from; i < n; i++) {
      const d = n - 1 - i;
      const t = nutT(d);
      placeNut(slot++, history[i], t, nutScale(t), (i * 0.9) % 3.14);
    }
    for (let i = slot; i < nutPool.length; i++) nutPool[i].visible = false;

    if (n) {
      const p = NUT_CURVE.getPointAt(1);
      glow.position.set(p.x, p.y + 0.06, p.z);
      glow.visible = true;
      glow.scale.setScalar(1 + Math.sin(performance.now() * 0.003) * 0.08);
    } else {
      glow.visible = false;
    }
  }

  function resetMan() {
    man.position.copy(MAN_POS);
    man.rotation.set(0, MAN_FACING, 0);
    man.scale.set(1, 1, 1);
    const parts = man.userData.parts;
    parts.right.rotation.x = 0;
    parts.left.rotation.x = 0;
  }

  function updateMan(state, time) {
    resetMan();
    const parts = man.userData.parts;
    let reach = 0.18 + 0.12 * Math.sin(time * 2.4);
    if (state.phase === 'play') {
      if (state.freeze > 0) reach = 0.06;
      if (state.hazard.cur && state.hazard.cur.lock) reach = 0.04;
      if (state.skill.cur === 'x2' || state.skill.cur === 'x3') reach = 0.55;
      if (state.skill.cur === 'auto') reach = 0.02;
    }
    if (state.fever.on) reach = 0.4 + 0.2 * Math.sin(time * 9);
    parts.right.rotation.x = -reach * 1.25;
    parts.left.rotation.x = -0.08;

    // 烧焦
    const burnt = !!(state.hazard.cur && state.hazard.burnt);
    const base = man.userData.st.skin;
    for (const m of man.userData.skinMats) m.color.setHex(burnt ? 0x2a2420 : base);
    if (state.phase === 'punish') parts.right.rotation.x = 0.3;
  }

  function updateCamera(state, time, dt) {
    const k = clamp(state.pull.k || 0, 0, 1);
    const shake = state.phase === 'punish'
      ? Math.max(0, 1 - state.punish.t / 1.2) * 0.12
      : (state.hazard.cur && state.hazard.cur.kind === 'robot' && state.hazard.cur.t > 2 && state.hazard.cur.t < 4 ? 0.03 : 0);
    camera.position.set(
      camBase.x + 2.2 * k + (Math.random() - 0.5) * shake,
      camBase.y + 2.8 * k + (Math.random() - 0.5) * shake,
      camBase.z + 7.5 * k
    );
    camera.lookAt(
      camTarget.x,
      camTarget.y - 0.5 * k,
      camTarget.z - 4.8 * k
    );
  }

  function updateFever(state, time) {
    const mode = (globalThis.NUTS_STATE && globalThis.NUTS_STATE.FEVER_MODES[state.fever.mode]) || null;
    if (state.fever.on && mode) {
      const k = Math.min(1, state.fever.t / 0.4) * Math.min(1, (7.5 - state.fever.t) / 0.8);
      const c = new THREE.Color(mode.color);
      scene.background.copy(new THREE.Color(BASE_BG)).lerp(c, 0.13 * k);
      scene.fog.color.copy(scene.background);
      feverLight.color.copy(c);
      feverLight.intensity = 2.4 * k;
      confetti.visible = true;
      confetti.material.color.copy(new THREE.Color(mode.color2));
      const pos = confetti.geometry.attributes.position.array;
      for (let i = 0; i < confettiCount; i++) {
        pos[i * 3 + 1] -= confettiVel[i] * 0.016;
        if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 8;
      }
      confetti.geometry.attributes.position.needsUpdate = true;
    } else {
      scene.background.setHex(BASE_BG);
      scene.fog.color.setHex(BASE_BG);
      feverLight.intensity = 0;
      confetti.visible = false;
    }
  }

  function hideHazards() {
    for (const k in hazards) hazards[k].visible = false;
  }

  function updateHazards(state, time) {
    hideHazards();
    const h = state.hazard.cur;
    if (!h) return;
    const t = h.t || 0;

    if (h.kind === 'pigeon') {
      const g = hazards.pigeon;
      g.visible = true;
      const u = t < 1.5 ? ease(t / 1.5) : 1;
      const back = t > 2.6 ? clamp((t - 2.6) / 1.6, 0, 1) : 0;
      g.position.set(lerp(HEAD_POS.x + 5, HEAD_POS.x - 0.2, u) + back * 5,
        lerp(HEAD_POS.y + 2.2, HEAD_POS.y - 0.1, u) - Math.sin(u * Math.PI) * 1.0 + back * 2.5,
        HEAD_POS.z + 0.1);
      g.rotation.y = 0.2;
      g.userData.wings.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * (0.4 + Math.sin(time * 28) * 0.7); });
    } else if (h.kind === 'robot') {
      const g = hazards.robot;
      g.visible = true;
      const u = t < 1.6 ? ease(t / 1.6) : 1;
      const leave = t > 4.6 ? ease(clamp((t - 4.6) / 1.2, 0, 1)) : 0;
      g.position.set(lerp(MAN_POS.x + 4.2, MAN_POS.x + 1.05, u) + leave * 4, 0, MAN_POS.z - 0.1);
      g.userData.ring.rotation.z = time * 8;
      g.userData.brushes.forEach((b, i) => { b.rotation.y = time * 10 + i * 2.1; });
    } else if (h.kind === 'momonga') {
      const g = hazards.momonga;
      g.visible = true;
      if (t < 1.3) {
        const u = ease(t / 1.3);
        g.position.set(lerp(HEAD_POS.x + 4, HEAD_POS.x + 0.05, u),
          lerp(HEAD_POS.y + 3, HEAD_POS.y + 0.15, u),
          HEAD_POS.z + 0.1);
      } else {
        g.position.set(HEAD_POS.x + 0.05, HEAD_POS.y + 0.15 + Math.sin(time * 3) * 0.02, HEAD_POS.z + 0.1);
      }
      g.rotation.y = -0.3;
    } else if (h.kind === 'fire') {
      const g = hazards.fire;
      g.visible = true;
      g.position.set(HEAD_POS.x, HEAD_POS.y + 0.28, HEAD_POS.z);
      g.userData.flames.forEach((f, i) => {
        f.scale.y = 0.8 + 0.45 * Math.abs(Math.sin(time * 8 + i));
        f.scale.x = f.scale.z = 0.9 + 0.2 * Math.sin(time * 10 + i * 2);
      });
    } else if (h.kind === 'rain') {
      const g = hazards.rain;
      g.visible = true;
      const pos = g.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] -= 0.055;
        if (pos[i + 1] < 0) pos[i + 1] = 8;
      }
      g.geometry.attributes.position.needsUpdate = true;
    } else if (h.kind === 'wakame') {
      const g = hazards.wakame;
      g.visible = true;
      g.position.set(HEAD_POS.x, HEAD_POS.y + 0.05, HEAD_POS.z + 0.1);
      g.rotation.y = Math.sin(time * 2) * 0.25;
      g.userData.strands.forEach((s, i) => { s.rotation.z = Math.sin(time * 3 + i) * 0.18; });
    } else if (h.kind === 'koala') {
      const g = hazards.koala;
      g.visible = true;
      g.position.set(HEAD_POS.x, HEAD_POS.y + 0.05, HEAD_POS.z + 0.2);
      g.rotation.y = Math.sin(time * 1.5) * 0.1;
    } else if (h.kind === 'far') {
      hazards.far.visible = true;
      hazards.far.rotation.y = 0.6 + Math.sin(time) * 0.3;
    } else if (h.kind === 'door') {
      const g = hazards.door;
      g.visible = true;
      g.position.set(MAN_POS.x + 1.15, 0, MAN_POS.z + 0.35);
      g.rotation.y = -0.45;
      const k = clamp((t - 1.4) / 1.2, 0, 1);
      g.scale.setScalar(0.8 + 0.2 * ease(k));
    }
  }

  function hidePunish() {
    for (const k in punish.children) punish.children[k].visible = false;
  }

  function updatePunish(state, time) {
    hidePunish();
    if (state.phase !== 'punish') return;
    const P = (globalThis.NUTS_STATE && globalThis.NUTS_STATE.PUNISHES[state.punish.kind]) || { kind: 'crush' };
    const p = clamp(state.punish.t / 2.6, 0, 1);
    const parts = man.userData.parts;
    const e = ease(p);

    if (P.kind === 'crush') {
      const palm = punish.children.palm;
      palm.visible = true;
      palm.position.y = lerp(6, 2.05, ease(clamp(p / 0.45, 0, 1)));
      palm.rotation.z = 0.05;
      if (p > 0.45) {
        man.scale.y = 1 - 0.82 * sstep(0.45, 0.6, p);
        man.position.y = 0.18 * sstep(0.45, 0.6, p);
      }
    } else if (P.kind === 'throw') {
      man.position.x += p * 7;
      man.position.y += Math.sin(p * Math.PI) * 4.2;
      man.rotation.z = p * 7;
      man.rotation.y += p * 3;
    } else if (P.kind === 'float') {
      man.position.y += p * 3.4;
      man.rotation.y += p * 3.4;
      man.rotation.z = Math.sin(time * 3) * 0.12;
    } else if (P.kind === 'magic') {
      const g = punish.children.magic;
      g.visible = true;
      g.rotation.y = time * 1.6;
      g.position.y = 0;
      man.position.y = 0.1 + p * 0.25;
      parts.right.rotation.x = -0.5;
    } else if (P.kind === 'scan') {
      const g = punish.children.scan;
      g.visible = true;
      g.position.y = lerp(-0.2, 3.4, p);
      g.material.opacity = 0.65 * (1 - p * 0.5);
    } else if (P.kind === 'blackhole') {
      const g = punish.children.hole;
      g.visible = true;
      const k = ease(clamp(p / 0.7, 0, 1));
      g.scale.setScalar(0.2 + k * 1.6);
      g.rotation.y = time * 2;
      man.scale.setScalar(1 - p * 0.82);
      man.position.x += p * 0.8;
    } else if (P.kind === 'backroom') {
      const g = punish.children.door;
      g.visible = true;
      g.position.set(1.6, 0, 0.4);
      g.rotation.y = -0.5;
      g.scale.setScalar(0.8 + p * 0.2);
      man.position.x += p * 1.5;
      man.scale.setScalar(1 - p * 0.55);
    } else if (P.kind === 'bison') {
      const g = punish.children.bison;
      g.visible = true;
      g.position.set(lerp(6, -7, p), 0, -0.4);
      if (p > 0.4) {
        man.position.x -= (p - 0.4) * 8;
        man.position.y += Math.sin((p - 0.4) * Math.PI) * 2.5;
        man.rotation.z = p * 4;
      }
    } else if (P.kind === 'another') {
      const g = punish.children.another;
      g.visible = true;
      g.position.set(-0.2 + p * 1.3, 0, 0.1);
      g.rotation.y = MAN_FACING;
      man.position.x -= p * 0.6;
      parts.right.rotation.x = -0.7;
    } else if (P.kind === 'snipe') {
      const g = punish.children.snipe;
      g.visible = true;
      g.children[0].material.opacity = 0.7;
      g.children[1].scale.setScalar(p > 0.55 ? (1 + (p - 0.55) * 6) : 0.01);
      if (p > 0.55) man.scale.setScalar(1 - (p - 0.55) * 0.7);
    }
  }

  function update(state, time, dt) {
    setManStyle(state.manStyle || 0);
    updateMan(state, time);
    updateNuts(state);
    updateCamera(state, time, dt);
    updateFever(state, time);
    updateHazards(state, time);
    updatePunish(state, time);
  }

  function resize(width, height) {
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    scene,
    camera,
    renderer,
    update,
    render,
    resize,
    setManStyle,
    get man() { return man; }
  };
}
