import * as THREE from '../libs/three.module.min.js';
import { STLExporter } from '../libs/STLExporter.js';
import * as BufferGeometryUtils from '../shared/BufferGeometryUtils.js';
import { createNoise2D } from '../shared/simplex-noise.js';

const JSZip = window.JSZip;
const noise2D = createNoise2D();

class OrbitControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.target = new THREE.Vector3();
    this.enableDamping = true;
    this.dampingFactor = 0.08;
    this.rotateSpeed = 0.0065;
    this.panSpeed = 0.45;
    this.zoomSpeed = 0.0012;

    const offset = camera.position.clone().sub(this.target);
    this.spherical = new THREE.Spherical().setFromVector3(offset);
    this.sphericalDelta = new THREE.Spherical();
    this.panOffset = new THREE.Vector3();
    this.scale = 1;

    this.state = 'none';
    this.prevX = 0;
    this.prevY = 0;

    domElement.style.touchAction = 'none';
    domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    domElement.addEventListener('pointerdown', (e) => {
      this.prevX = e.clientX;
      this.prevY = e.clientY;
      this.state = e.button === 2 || e.shiftKey ? 'pan' : 'rotate';
      domElement.setPointerCapture(e.pointerId);
    });

    domElement.addEventListener('pointermove', (e) => {
      if (this.state === 'none') return;
      const dx = e.clientX - this.prevX;
      const dy = e.clientY - this.prevY;
      this.prevX = e.clientX;
      this.prevY = e.clientY;

      if (this.state === 'rotate') {
        this.sphericalDelta.theta -= dx * this.rotateSpeed;
        this.sphericalDelta.phi -= dy * this.rotateSpeed;
      } else if (this.state === 'pan') {
        const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
        this.panOffset.addScaledVector(right, -dx * this.panSpeed);
        this.panOffset.addScaledVector(up, dy * this.panSpeed);
      }
    });

    const endDrag = (e) => {
      this.state = 'none';
      if (domElement.hasPointerCapture(e.pointerId)) {
        domElement.releasePointerCapture(e.pointerId);
      }
    };
    domElement.addEventListener('pointerup', endDrag);
    domElement.addEventListener('pointercancel', endDrag);

    domElement.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.scale *= Math.exp(e.deltaY * this.zoomSpeed);
    }, { passive: false });
  }

  update() {
    this.target.add(this.panOffset);
    this.spherical.theta += this.sphericalDelta.theta;
    this.spherical.phi += this.sphericalDelta.phi;
    this.spherical.phi = Math.max(0.05, Math.min(Math.PI - 0.05, this.spherical.phi));
    this.spherical.radius = Math.max(60, Math.min(1400, this.spherical.radius * this.scale));

    const offset = new THREE.Vector3().setFromSpherical(this.spherical);
    this.camera.position.copy(this.target).add(offset);
    this.camera.lookAt(this.target);

    if (this.enableDamping) {
      this.sphericalDelta.theta *= 1 - this.dampingFactor;
      this.sphericalDelta.phi *= 1 - this.dampingFactor;
      this.panOffset.multiplyScalar(1 - this.dampingFactor);
    } else {
      this.sphericalDelta.set(0, 0, 0);
      this.panOffset.set(0, 0, 0);
    }
    this.scale = 1;
  }
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111215);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 2000);
camera.position.set(0, 25, 420);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.78));

const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.15);
keyLight.position.set(140, 220, 340);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x58a6ff, 0.42);
rimLight.position.set(-220, -100, -180);
scene.add(rimLight);

const buildPlateGrid = new THREE.GridHelper(320, 16, 0xff4d79, 0x23262f);
buildPlateGrid.position.y = -130;
scene.add(buildPlateGrid);

const assemblyGroup = new THREE.Group();
scene.add(assemblyGroup);

let shellMesh = null;
let teethMesh = null;
let eyesMesh = null;
let pupilsMesh = null;
let toastTimer = null;

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

// Auto-injects Nostril sliders & Filled Black Mouth toggle into index.html
function injectExtraControls() {
  const grinHInput = document.getElementById('grinH');
  if (grinHInput && !document.getElementById('nostrilW')) {
    const parentCtrl = grinHInput.closest('.ctrl');
    const sliders = [
      { id: 'nostrilW', label: 'Nostril Width', min: '0', max: '12', step: '0.5', val: '4.5', unit: '4.5 mm' },
      { id: 'nostrilH', label: 'Nostril Height', min: '1.0', max: '8.0', step: '0.5', val: '2.2', unit: '2.2 mm' },
      { id: 'nostrilV', label: 'Nostril Position (Y)', min: '-0.200', max: '-0.120', step: '0.005', val: '-0.158', unit: '-0.158' }
    ];

    let anchor = parentCtrl;
    for (const s of sliders) {
      const box = document.createElement('div');
      box.className = 'ctrl';

      const lbl = document.createElement('label');
      lbl.textContent = s.label + ' ';
      const span = document.createElement('span');
      span.className = 'val';
      span.id = 'v-' + s.id;
      span.textContent = s.unit;
      lbl.appendChild(span);

      const inp = document.createElement('input');
      inp.type = 'range';
      inp.id = s.id;
      inp.min = s.min;
      inp.max = s.max;
      inp.step = s.step;
      inp.value = s.val;

      box.appendChild(lbl);
      box.appendChild(inp);
      anchor.insertAdjacentElement('afterend', box);
      anchor = box;
    }
  }

  const rivetsInput = document.getElementById('rivets');
  if (rivetsInput && !document.getElementById('fillMouth')) {
    const parentCard = rivetsInput.closest('.control-card');
    const card = document.createElement('div');
    card.className = 'control-card';

    const lbl = document.createElement('label');
    lbl.htmlFor = 'fillMouth';
    lbl.textContent = 'Filled Black Mouth (vs Open)';

    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.id = 'fillMouth';
    chk.checked = false;

    card.appendChild(lbl);
    card.appendChild(chk);
    parentCard.insertAdjacentElement('afterend', card);
  }
}

injectExtraControls();

function initReferenceDefaults() {
  const defaults = {
    width: 178,
    height: 222,
    curve: 82,
    noseDepth: 46,
    thick: 3.6,
    eyeSize: 20,
    rimWidth: 3.2,
    rimLift: 4.2,
    brow: 14,
    grinW: 118,
    grinH: 42,
    nostrilW: 4.5,
    nostrilH: 2.2,
    nostrilV: -0.158,
    grain: 0.4,
    strapSize: 6.5,
    strapTube: 2.2,
    strapGap: 56,
    strapY: 16,
    strapZ: 2,
    autoTilt: true,
    showInserts: true,
    showPupils: true,
    straps: true,
    horns: false,
    rivets: false,
    fillMouth: false
  };
  for (const [id, val] of Object.entries(defaults)) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = val;
    else el.value = val;
  }
}

function readConfig() {
  return {
    width: Number(document.getElementById('width').value),
    height: Number(document.getElementById('height').value),
    curveRad: (Number(document.getElementById('curve').value) * Math.PI) / 180,
    noseDepth: Number(document.getElementById('noseDepth').value),
    thick: Number(document.getElementById('thick').value),
    eyeSize: Number(document.getElementById('eyeSize').value),
    rimWidthMm: Number(document.getElementById('rimWidth').value),
    rimLiftMm: Number(document.getElementById('rimLift').value),
    brow: Number(document.getElementById('brow').value),
    grinW: Number(document.getElementById('grinW').value),
    grinH: Number(document.getElementById('grinH').value),
    nostrilW: Number(document.getElementById('nostrilW').value),
    nostrilH: Number(document.getElementById('nostrilH').value),
    nostrilV: Number(document.getElementById('nostrilV').value),
    grain: Number(document.getElementById('grain').value),
    strapSize: Number(document.getElementById('strapSize').value),
    strapTube: Number(document.getElementById('strapTube').value),
    strapGap: Number(document.getElementById('strapGap').value),
    strapY: Number(document.getElementById('strapY').value),
    strapZ: Number(document.getElementById('strapZ').value),
    autoTilt: document.getElementById('autoTilt').checked,
    showInserts: document.getElementById('showInserts').checked,
    showPupils: document.getElementById('showPupils').checked,
    straps: document.getElementById('straps').checked,
    horns: document.getElementById('horns').checked,
    rivets: document.getElementById('rivets').checked,
    fillMouth: document.getElementById('fillMouth').checked
  };
}

function updateReadouts(cfg) {
  const wallCount = Math.round(cfg.thick / 0.45);
  document.getElementById('v-width').textContent = `${cfg.width} mm`;
  document.getElementById('v-height').textContent = `${cfg.height} mm`;
  document.getElementById('v-curve').textContent = `${Math.round((cfg.curveRad * 180) / Math.PI)} deg`;
  document.getElementById('v-noseDepth').textContent = `${cfg.noseDepth} mm`;
  document.getElementById('v-thick').textContent = `${cfg.thick.toFixed(1)} mm (${wallCount}w)`;
  document.getElementById('v-eyeSize').textContent = `${cfg.eyeSize} mm`;
  document.getElementById('v-rimWidth').textContent = `${cfg.rimWidthMm.toFixed(1)} mm`;
  document.getElementById('v-rimLift').textContent = `${cfg.rimLiftMm.toFixed(1)} mm`;
  document.getElementById('v-brow').textContent = `${cfg.brow} mm`;
  document.getElementById('v-grinW').textContent = `${cfg.grinW} mm`;
  document.getElementById('v-grinH').textContent = `${cfg.grinH} mm`;
  document.getElementById('v-nostrilW').textContent = `${cfg.nostrilW.toFixed(1)} mm`;
  document.getElementById('v-nostrilH').textContent = `${cfg.nostrilH.toFixed(1)} mm`;
  document.getElementById('v-nostrilV').textContent = `${cfg.nostrilV.toFixed(3)}`;
  document.getElementById('v-grain').textContent = `${cfg.grain.toFixed(1)} mm`;
  document.getElementById('v-strapSize').textContent = `${cfg.strapSize.toFixed(1)} mm`;
  document.getElementById('v-strapTube').textContent = `${cfg.strapTube.toFixed(1)} mm`;
  document.getElementById('v-strapGap').textContent = `${cfg.strapGap} mm`;
  document.getElementById('v-strapY').textContent = `${cfg.strapY >= 0 ? '+' : ''}${cfg.strapY} mm`;
  document.getElementById('v-strapZ').textContent = `${cfg.strapZ} mm`;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function sdPlumpFlower(du, dv, totalRadius, rot = 0) {
  const petalDist = totalRadius * 0.50;
  const petalRad = totalRadius * 0.48;
  let minD = Math.hypot(du, dv) - totalRadius * 0.52;
  for (let k = 0; k < 5; k++) {
    const a = rot + (k * 2 * Math.PI) / 5;
    const px = Math.cos(a) * petalDist;
    const py = Math.sin(a) * petalDist;
    const d = Math.hypot(du - px, dv - py) - petalRad;
    if (d < minD) minD = d;
  }
  return minD;
}

function sdSmileMouth(u, v, halfW, halfH) {
  const uClamped = Math.max(-halfW, Math.min(halfW, u));
  const uNorm = u / Math.max(halfW, 0.01);
  const centerLineV = -0.44 + 0.055 * Math.pow(uNorm, 2);
  const localHalfH = halfH * Math.sqrt(Math.max(0, 1.0 - Math.pow(uClamped / Math.max(halfW * 1.02, 0.01), 2)));
  const dx = Math.abs(u) - halfW;
  if (dx > 0) {
    return Math.hypot(dx, v - centerLineV);
  }
  return Math.abs(v - centerLineV) - localHalfH;
}

function sdForeheadSpiral(u, v) {
  const cx = -0.02;
  const cy = 0.62;
  const du = u - cx;
  const dv = v - cy;
  const r = Math.hypot(du, dv);
  if (r > 0.28) return 1.0;
  const theta = Math.atan2(dv, du);
  let minDist = 1.0;
  for (let turn = 0; turn < 2; turn++) {
    const t = theta + turn * 2 * Math.PI;
    if (t >= 0.4 && t <= 9.2) {
      const targetR = 0.023 * t;
      minDist = Math.min(minDist, Math.abs(r - targetR));
    }
  }
  return minDist;
}

function getMaskHalfWAtV(v) {
  let halfWProfile = 0.86;
  if (v > 0.25) {
    const tTop = (v - 0.25) / 0.71;
    halfWProfile = 0.86 * Math.sqrt(Math.max(0, 1.0 - Math.pow(Math.min(1, tTop), 2.1)));
  } else if (v < -0.15) {
    const jawFlare = smoothstep(-0.22, -0.36, v) * 0.09;
    const chinRound = 1.0 - 0.14 * Math.pow(Math.max(0, (-v - 0.72) / 0.24), 2.0);
    halfWProfile = (0.85 + jawFlare) * chinRound;
  }
  return halfWProfile;
}

function createSurfaceMapper(cfg) {
  const radius = (cfg.width / 2) / Math.sin(cfg.curveRad / 2);
  const zOffset = radius - Math.cos(cfg.curveRad / 2) * radius;

  return function mapPoint(u, v, radialOffset = 0, addSculpting = true) {
    const halfWProfile = getMaskHalfWAtV(v);
    const theta = u * (cfg.curveRad / 2);
    const y = v * (cfg.height / 2);

    let r = radius + (Math.cos(v * Math.PI * 0.32) - 1) * 8;

    // Roomy 30+ mm inner clearance nose pocket
    const noseTopV = 0.25;
    const noseBotV = -0.13;
    const vClamped = Math.max(noseBotV, Math.min(noseTopV, v));
    const vNorm = (vClamped - noseBotV) / (noseTopV - noseBotV);

    const noseHalfW = (20.8 - 9.8 * vNorm) / (cfg.width * 0.5);
    const duNose = u / Math.max(noseHalfW, 0.01);
    const dvNose = (v - vClamped) / 0.056;
    const noseDist = Math.hypot(duNose, dvNose);

    const noseProfileX = Math.max(0, 1.0 - Math.pow(Math.min(1, noseDist), 3.4));
    const smoothNoseProfile = noseProfileX * noseProfileX * (3 - 2 * noseProfileX);
    const noseRamp = 0.36 + 0.64 * (1.0 - vNorm);
    r += smoothNoseProfile * noseRamp * cfg.noseDepth;

    // Adjustable nostril cutouts scaled to user's slider values
    const aspect = cfg.height / cfg.width;
    const nostrilHalfU = Math.max(0.001, (cfg.nostrilW * 0.5) / (cfg.width * 0.5));
    const nostrilHalfV = Math.max(0.001, (cfg.nostrilH * 0.5) / (cfg.height * 0.5));
    const nostrilU = 0.068;
    const nostrilV = cfg.nostrilV;

    const duL = (u + nostrilU) / nostrilHalfU;
    const dvL = (v - nostrilV) / nostrilHalfV;
    const duR = (u - nostrilU) / nostrilHalfU;
    const dvR = (v - nostrilV) / nostrilHalfV;
    const nostrilsActive = cfg.noseDepth > 12 && cfg.nostrilW > 0.4;
    const isLeftNostril = nostrilsActive && Math.hypot(duL + dvL * 0.22, dvL) < 1.0;
    const isRightNostril = nostrilsActive && Math.hypot(duR - dvR * 0.22, dvR) < 1.0;

    const eyeX = 0.405;
    const eyeY = 0.16;
    const eyeBaseR = cfg.eyeSize / (cfg.width * 0.5);

    const sdLeftFlower = sdPlumpFlower((u + eyeX) * 1.0, (v - eyeY) * aspect, eyeBaseR, 0.32);
    const sdRightFlower = sdPlumpFlower((u - eyeX) * 1.0, (v - eyeY) * aspect, eyeBaseR, -0.32);

    const pistilR = eyeBaseR * 0.30;
    const distLeft = Math.hypot(u + eyeX, (v - eyeY) * aspect);
    const distRight = Math.hypot(u - eyeX, (v - eyeY) * aspect);

    const isLeftEyeHole = cfg.eyeSize > 2 && sdLeftFlower < 0 && distLeft > pistilR;
    const isRightEyeHole = cfg.eyeSize > 2 && sdRightFlower < 0 && distRight > pistilR;

    const mouthHalfU = (cfg.grinW / cfg.width) * 0.86;
    const mouthHalfV = (cfg.grinH / cfg.height) * 0.72;
    const sdMouth = sdSmileMouth(u, v, mouthHalfU, mouthHalfV);
    const cyanLipThickness = cfg.rimWidthMm / (cfg.width * 0.5);
    const isMouthOpenHole = cfg.grinW > 20 && sdMouth < -cyanLipThickness;

    if (addSculpting) {
      if (cfg.brow > 0 && radialOffset >= 0) {
        const dSpiral = sdForeheadSpiral(u, v);
        if (dSpiral < 0.022) {
          const groove = Math.cos((dSpiral / 0.022) * (Math.PI * 0.5));
          r -= groove * (cfg.brow * 0.18);
        }
      }

      if (cfg.grain > 0) {
        const streak = noise2D(u * 16.0, v * 1.6);
        r += streak * cfg.grain;
      }
    }

    r += radialOffset;

    const outsideMask = Math.abs(u) > halfWProfile || v > 0.96 || v < -0.96;

    return {
      pos: new THREE.Vector3(
        Math.sin(theta) * r,
        y,
        Math.cos(theta) * r - radius + zOffset
      ),
      isCutout: outsideMask || isLeftEyeHole || isRightEyeHole || isMouthOpenHole || isLeftNostril || isRightNostril,
      outsideMask,
      sdLeftFlower,
      sdRightFlower,
      distLeft,
      distRight,
      eyeBaseR,
      pistilR,
      sdMouth,
      cyanLipThickness
    };
  };
}

function ensureConsistentWindingPerComponent(geometry) {
  if (!geometry || !geometry.attributes.position || geometry.attributes.position.count === 0) {
    return geometry;
  }

  const pos = geometry.attributes.position;
  const index = geometry.index;
  const vertCount = pos.count;
  const triCount = index ? index.count / 3 : vertCount / 3;

  const parent = new Int32Array(vertCount);
  for (let i = 0; i < vertCount; i++) parent[i] = i;

  function find(a) {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  }

  function union(a, b) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  }

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    union(i0, i1);
    union(i1, i2);
  }

  const compVolumes = new Map();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cross = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
    const root = find(i0);

    vA.fromBufferAttribute(pos, i0);
    vB.fromBufferAttribute(pos, i1);
    vC.fromBufferAttribute(pos, i2);
    cross.crossVectors(vB, vC);
    const vol = vA.dot(cross) / 6.0;
    compVolumes.set(root, (compVolumes.get(root) || 0) + vol);
  }

  let flippedAny = false;
  for (let t = 0; t < triCount; t++) {
    const i0 = index ? index.getX(t * 3) : t * 3;
    const root = find(i0);
    if ((compVolumes.get(root) || 0) < 0) {
      flippedAny = true;
      if (index) {
        const b = index.getX(t * 3 + 1);
        const c = index.getX(t * 3 + 2);
        index.setX(t * 3 + 1, c);
        index.setX(t * 3 + 2, b);
      } else {
        const i1 = t * 3 + 1;
        const i2 = t * 3 + 2;
        vB.fromBufferAttribute(pos, i1);
        vC.fromBufferAttribute(pos, i2);
        pos.setXYZ(i1, vC.x, vC.y, vC.z);
        pos.setXYZ(i2, vB.x, vB.y, vB.z);
      }
    }
  }

  if (flippedAny) {
    if (index) index.needsUpdate = true;
    else pos.needsUpdate = true;
  }

  geometry.computeVertexNormals();
  return geometry;
}

function buildSolidShell(mapPoint, uMin, uMax, vMin, vMax, segU, segV, rInner, rOuter, shouldInclude = null) {
  const cols = segU + 1;
  const rows = segV + 1;
  const totalVerts = cols * rows;

  const positions = [];
  const indices = [];
  const outerIndices = new Int32Array(totalVerts);
  const innerIndices = new Int32Array(totalVerts);
  const activeFlags = new Uint8Array(totalVerts);

  for (let j = 0; j < rows; j++) {
    const v = vMin + (j / segV) * (vMax - vMin);
    for (let i = 0; i < cols; i++) {
      const u = uMin + (i / segU) * (uMax - uMin);
      const gridIdx = j * cols + i;

      const outerSample = mapPoint(u, v, rOuter, true);
      const innerSample = mapPoint(u, v, rInner, true);
      const active = shouldInclude ? shouldInclude(u, v, outerSample) : !outerSample.isCutout;

      const oIdx = positions.length / 3;
      positions.push(outerSample.pos.x, outerSample.pos.y, outerSample.pos.z);

      const iIdx = positions.length / 3;
      positions.push(innerSample.pos.x, innerSample.pos.y, innerSample.pos.z);

      outerIndices[gridIdx] = oIdx;
      innerIndices[gridIdx] = iIdx;
      activeFlags[gridIdx] = active ? 1 : 0;
    }
  }

  const quadGrid = new Uint8Array(segU * segV);
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const idx00 = j * cols + i;
      const idx10 = j * cols + (i + 1);
      const idx01 = (j + 1) * cols + i;
      const idx11 = (j + 1) * cols + (i + 1);
      if (
        activeFlags[idx00] === 1 &&
        activeFlags[idx10] === 1 &&
        activeFlags[idx01] === 1 &&
        activeFlags[idx11] === 1
      ) {
        quadGrid[j * segU + i] = 1;
      }
    }
  }

  let resolvedPinch = true;
  while (resolvedPinch) {
    resolvedPinch = false;
    for (let j = 0; j < segV - 1; j++) {
      for (let i = 0; i < segU - 1; i++) {
        const a = quadGrid[j * segU + i];
        const b = quadGrid[j * segU + (i + 1)];
        const c = quadGrid[(j + 1) * segU + i];
        const d = quadGrid[(j + 1) * segU + (i + 1)];
        if (a === 1 && d === 1 && b === 0 && c === 0) {
          quadGrid[j * segU + (i + 1)] = 1;
          resolvedPinch = true;
        } else if (b === 1 && c === 1 && a === 0 && d === 0) {
          quadGrid[j * segU + i] = 1;
          resolvedPinch = true;
        }
      }
    }
  }

  function isQuadActive(i, j) {
    if (i < 0 || i >= segU || j < 0 || j >= segV) return false;
    return quadGrid[j * segU + i] === 1;
  }

  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      if (!isQuadActive(i, j)) continue;

      const g00 = j * cols + i;
      const g10 = j * cols + (i + 1);
      const g01 = (j + 1) * cols + i;
      const g11 = (j + 1) * cols + (i + 1);

      const o00 = outerIndices[g00];
      const o10 = outerIndices[g10];
      const o01 = outerIndices[g01];
      const o11 = outerIndices[g11];

      const i00 = innerIndices[g00];
      const i10 = innerIndices[g10];
      const i01 = innerIndices[g01];
      const i11 = innerIndices[g11];

      indices.push(o00, o10, o11, o00, o11, o01);
      indices.push(i00, i11, i10, i00, i01, i11);

      if (!isQuadActive(i, j - 1)) indices.push(o00, i00, i10, o00, i10, o10);
      if (!isQuadActive(i, j + 1)) indices.push(o01, o11, i11, o01, i11, i01);
      if (!isQuadActive(i - 1, j)) indices.push(o00, o01, i01, o00, i01, i00);
      if (!isQuadActive(i + 1, j)) indices.push(o10, i10, i11, o10, i11, o11);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return weldAndSealManifold(geo);
}

function weldAndSealManifold(geometry) {
  if (!geometry || !geometry.attributes.position || geometry.attributes.position.count === 0) {
    return geometry;
  }

  const clean = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const attrName of Object.keys(clean.attributes)) {
    if (attrName !== 'position') {
      clean.deleteAttribute(attrName);
    }
  }

  const welded = BufferGeometryUtils.mergeVertices(clean, 1e-4);
  ensureConsistentWindingPerComponent(welded);

  const finalGeo = welded.toNonIndexed();
  finalGeo.computeVertexNormals();
  return finalGeo;
}

function mergeWatertightParts(geometries) {
  if (geometries.length === 0) return new THREE.BufferGeometry();
  const prepared = geometries.map((g) => weldAndSealManifold(g));
  const merged = BufferGeometryUtils.mergeGeometries(prepared, false);
  if (!merged) return new THREE.BufferGeometry();
  merged.computeVertexNormals();
  return merged;
}

function generateAssembly(cfg) {
  const mapPoint = createSurfaceMapper(cfg);

  // 1. Main Warm-Brown Wooden Mask Shell
  const shellParts = [];
  shellParts.push(buildSolidShell(mapPoint, -0.98, 0.98, -0.98, 0.98, 210, 230, -cfg.thick, 0));

  if (cfg.straps) {
    const vShift = cfg.strapY / (cfg.height * 0.5);
    const halfGapV = (cfg.strapGap * 0.5) / (cfg.height * 0.5);
    const vPositions = [-halfGapV + vShift, halfGapV + vShift];

    for (const side of [-1, 1]) {
      for (const rawV of vPositions) {
        const vy = Math.max(-0.82, Math.min(0.82, rawV));
        const halfW = getMaskHalfWAtV(vy);
        const edgeU = Math.max(0.1, halfW - 0.008);
        const edgePos = mapPoint(side * edgeU, vy, -cfg.thick * 0.5, false).pos;
        const innerPos = mapPoint(side * (edgeU - 0.04), vy, -cfg.thick * 0.5, false).pos;

        const outwardTangent = edgePos.clone().sub(innerPos).normalize();
        const frontPos = mapPoint(side * edgeU, vy, 0, false).pos;
        const backPos = mapPoint(side * edgeU, vy, -cfg.thick, false).pos;
        const radialBackDir = backPos.clone().sub(frontPos).normalize();

        const loop = new THREE.TorusGeometry(cfg.strapSize, cfg.strapTube, 14, 28);
        loop.rotateY(Math.PI / 2 - side * (cfg.curveRad * 0.35));

        const tangentOffset = Math.max(2.0, cfg.strapSize - 2.4);
        const zPullBack = cfg.strapZ - 2.0;

        loop.translate(
          edgePos.x + outwardTangent.x * tangentOffset + radialBackDir.x * zPullBack,
          edgePos.y + outwardTangent.y * tangentOffset + radialBackDir.y * zPullBack,
          edgePos.z + outwardTangent.z * tangentOffset + radialBackDir.z * zPullBack
        );
        shellParts.push(loop);
      }
    }
  }

  if (cfg.horns) {
    for (const side of [-1, 1]) {
      const horn = new THREE.ConeGeometry(16, 75, 20);
      horn.rotateZ(-side * 0.42);
      horn.rotateX(0.25);
      const mount = mapPoint(side * 0.55, 0.78, 0, true).pos;
      horn.translate(mount.x + side * 12, mount.y + 28, mount.z + 6);
      shellParts.push(horn);
    }
  }

  if (cfg.rivets) {
    for (let k = -3; k <= 3; k++) {
      const pt = mapPoint(k * 0.22, 0.86, 0, true).pos;
      const rivet = new THREE.SphereGeometry(3.6, 12, 10);
      rivet.translate(pt.x, pt.y, pt.z + 1.5);
      shellParts.push(rivet);
    }
  }

  const rimBottomOffset = -0.6;
  const rimTopOffset = cfg.rimLiftMm;
  const rimWidthU = cfg.rimWidthMm / (cfg.width * 0.5);

  // 2. Soft Cyan/Teal Lip Rim around the open mouth
  const lipRimParts = [];
  if (cfg.grinW > 20) {
    const cyanLipRim = buildSolidShell(
      mapPoint,
      -0.82,
      0.82,
      -0.82,
      -0.15,
      140,
      90,
      rimBottomOffset,
      rimTopOffset,
      (u, v, sample) =>
        !sample.outsideMask &&
        sample.sdMouth >= -sample.cyanLipThickness &&
        sample.sdMouth <= 0.004
    );
    lipRimParts.push(cyanLipRim);
  }

  // 3. Plump 5-Petal Pastel Pink Hibiscus Rims + 4. Dark Maroon Pistil Centers (& Optional Filled Mouth)
  const flowerRimParts = [];
  const flowerCenterParts = [];

  if (cfg.grinW > 20 && cfg.fillMouth) {
    const mouthFillPlate = buildSolidShell(
      mapPoint,
      -0.82,
      0.82,
      -0.82,
      -0.15,
      140,
      90,
      -cfg.thick * 0.85,
      Math.max(1.4, rimTopOffset * 0.45),
      (u, v, sample) => !sample.outsideMask && sample.sdMouth < -sample.cyanLipThickness + 0.002
    );
    flowerCenterParts.push(mouthFillPlate);
  }

  if (cfg.eyeSize > 2) {
    const eyeX = 0.405;
    const eyeY = 0.16;
    const aspect = cfg.width / cfg.height;
    const eyeBaseR = cfg.eyeSize / (cfg.width * 0.5);
    const pistilR = eyeBaseR * 0.30;
    const bridgeHalfV = 2.0 / cfg.height;

    for (const side of [-1, 1]) {
      const uCenter = side * eyeX;
      const rot = side < 0 ? 0.32 : -0.32;

      const petalRim = buildSolidShell(
        mapPoint,
        uCenter - (eyeBaseR + rimWidthU) * 1.25,
        uCenter + (eyeBaseR + rimWidthU) * 1.25,
        eyeY - (eyeBaseR + rimWidthU) * 1.25 * aspect,
        eyeY + (eyeBaseR + rimWidthU) * 1.25 * aspect,
        92,
        92,
        rimBottomOffset,
        rimTopOffset,
        (u, v) => {
          const sd = sdPlumpFlower((u - uCenter) * 1.0, (v - eyeY) / aspect, eyeBaseR, rot);
          return sd >= -0.004 && sd <= rimWidthU;
        }
      );
      flowerRimParts.push(petalRim);

      const pistil = buildSolidShell(
        mapPoint,
        uCenter - eyeBaseR * 1.05,
        uCenter + eyeBaseR * 1.05,
        eyeY - eyeBaseR * aspect,
        eyeY + eyeBaseR * aspect,
        64,
        64,
        -1.2,
        Math.max(2.4, rimTopOffset * 0.75),
        (u, v) => {
          const du = u - uCenter;
          const dv = (v - eyeY) / aspect;
          const dist = Math.hypot(du, dv);
          const sd = sdPlumpFlower(du, dv, eyeBaseR, rot);
          const inCenterDisk = dist <= pistilR;
          const inStrut = Math.abs(v - eyeY) <= bridgeHalfV && sd <= 0.004;
          return inCenterDisk || inStrut;
        }
      );
      flowerCenterParts.push(pistil);
    }
  }

  const shellGeo = mergeWatertightParts(shellParts);
  const teethGeo = mergeWatertightParts(lipRimParts);
  const eyesGeo = mergeWatertightParts(flowerRimParts);
  const pupilsGeo = mergeWatertightParts(flowerCenterParts);

  if (cfg.autoTilt) {
    const tiltAngle = (-32 * Math.PI) / 180;
    for (const geo of [shellGeo, teethGeo, eyesGeo, pupilsGeo]) {
      if (geo.attributes.position && geo.attributes.position.count > 0) {
        geo.rotateX(tiltAngle);
      }
    }
  }

  return { shellGeo, teethGeo, eyesGeo, pupilsGeo };
}

function updateLiveDimensions() {
  const box = new THREE.Box3().setFromObject(assemblyGroup);
  if (box.isEmpty()) return;
  const size = new THREE.Vector3();
  box.getSize(size);
  const dimsEl = document.getElementById('dims');
  if (dimsEl) {
    dimsEl.textContent = `${Math.round(size.x)} × ${Math.round(size.y)} × ${Math.round(size.z)} mm • 30+mm Nose Pocket`;
  }
}

function rebuildScene() {
  const cfg = readConfig();
  updateReadouts(cfg);

  for (const mesh of [shellMesh, teethMesh, eyesMesh, pupilsMesh]) {
    if (mesh) {
      assemblyGroup.remove(mesh);
      mesh.geometry.dispose();
    }
  }

  const { shellGeo, teethGeo, eyesGeo, pupilsGeo } = generateAssembly(cfg);

  const woodMaterial = new THREE.MeshStandardMaterial({
    color: 0x9c6244,
    roughness: 0.68,
    metalness: 0.04
  });

  const cyanLipMaterial = new THREE.MeshStandardMaterial({
    color: 0x76b8c4,
    roughness: 0.45,
    metalness: 0.05
  });

  const flowerPinkMaterial = new THREE.MeshStandardMaterial({
    color: 0xe69db8,
    roughness: 0.45,
    metalness: 0.04
  });

  const pistilDarkMaterial = new THREE.MeshStandardMaterial({
    color: 0x47172b,
    roughness: 0.45,
    metalness: 0.08
  });

  shellMesh = new THREE.Mesh(shellGeo, woodMaterial);
  teethMesh = new THREE.Mesh(teethGeo, cyanLipMaterial);
  eyesMesh = new THREE.Mesh(eyesGeo, flowerPinkMaterial);
  pupilsMesh = new THREE.Mesh(pupilsGeo, pistilDarkMaterial);

  teethMesh.visible = cfg.showInserts;
  eyesMesh.visible = cfg.showInserts;
  pupilsMesh.visible = cfg.showPupils || cfg.fillMouth;

  assemblyGroup.add(shellMesh, teethMesh, eyesMesh, pupilsMesh);
  updateLiveDimensions();
}

function applyPreset(values) {
  for (const [id, val] of Object.entries(values)) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.type === 'checkbox') {
      el.checked = val;
    } else {
      el.value = val;
    }
  }
  rebuildScene();
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadBinarySTL(mesh, filename) {
  if (!mesh || !mesh.geometry.attributes.position || mesh.geometry.attributes.position.count === 0) {
    return;
  }
  const exporter = new STLExporter();
  const buffer = exporter.parse(mesh, { binary: true });
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  triggerDownload(blob, filename);
  showToast(`Saved ${filename}`);
}

async function downloadMultiPart3MF(partsList, filename) {
  const activeParts = partsList.filter(
    (p) => p.mesh && p.mesh.visible && p.mesh.geometry.attributes.position && p.mesh.geometry.attributes.position.count > 0
  );
  if (activeParts.length === 0) return;

  const nsCore = 'http://schemas.microsoft.com/3dmanufacturing/core/2015/02';
  const nsMat = 'http://schemas.microsoft.com/3dmanufacturing/material/2015/02';
  const nsRel = 'http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel';
  const nsPkgRel = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const nsPkgTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';

  const baseMaterialLines = ['    <m:basematerials id="1">'];
  const objectBlocks = [];
  const buildItemLines = [];

  activeParts.forEach((part, idx) => {
    const objId = idx + 2;
    const matIdx = idx;

    const hexColor = part.mesh.material && part.mesh.material.color
      ? '#' + part.mesh.material.color.getHexString().toUpperCase()
      : '#9C6244';

    baseMaterialLines.push(`      <m:base name="${part.name}" displaycolor="${hexColor}" />`);

    const cleanPos = part.mesh.geometry.index
      ? part.mesh.geometry.toNonIndexed()
      : part.mesh.geometry.clone();
    for (const attr of Object.keys(cleanPos.attributes)) {
      if (attr !== 'position') cleanPos.deleteAttribute(attr);
    }
    const weldedGeo = BufferGeometryUtils.mergeVertices(cleanPos, 1e-4);
    ensureConsistentWindingPerComponent(weldedGeo);

    const pos = weldedGeo.attributes.position;
    const index = weldedGeo.index;
    const vertCount = pos.count;
    const triCount = index ? index.count / 3 : vertCount / 3;

    const vertLines = [];
    for (let i = 0; i < vertCount; i++) {
      const vx = pos.getX(i).toFixed(4);
      const vy = pos.getY(i).toFixed(4);
      const vz = pos.getZ(i).toFixed(4);
      vertLines.push(`          <vertex x="${vx}" y="${vy}" z="${vz}" />`);
    }

    const triLines = [];
    for (let t = 0; t < triCount; t++) {
      const v1 = index ? index.getX(t * 3) : t * 3;
      const v2 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const v3 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      triLines.push(`          <triangle v1="${v1}" v2="${v2}" v3="${v3}" pid="1" p1="${matIdx}" />`);
    }

    objectBlocks.push(
      [
        `    <object id="${objId}" name="${part.name}" type="model" pid="1" pindex="${matIdx}">`,
        '      <mesh>',
        '        <vertices>',
        vertLines.join('\n'),
        '        </vertices>',
        '        <triangles>',
        triLines.join('\n'),
        '        </triangles>',
        '      </mesh>',
        '    </object>'
      ].join('\n')
    );

    buildItemLines.push(`    <item objectid="${objId}" />`);
  });

  baseMaterialLines.push('    </m:basematerials>');

  const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>';

  const modelXml = [
    xmlHeader,
    `<model unit="millimeter" xml:lang="en-US" xmlns="${nsCore}" xmlns:m="${nsMat}">`,
    '  <resources>',
    baseMaterialLines.join('\n'),
    objectBlocks.join('\n'),
    '  </resources>',
    '  <build>',
    buildItemLines.join('\n'),
    '  </build>',
    '</model>'
  ].join('\n');

  const contentTypesXml = [
    xmlHeader,
    `<Types xmlns="${nsPkgTypes}">`,
    '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />',
    '  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />',
    '</Types>'
  ].join('\n');

  const relsXml = [
    xmlHeader,
    `<Relationships xmlns="${nsPkgRel}">`,
    `  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="${nsRel}" />`,
    '</Relationships>'
  ].join('\n');

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels').file('.rels', relsXml);
  zip.folder('3D').file('3dmodel.model', modelXml);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  triggerDownload(blob, filename);
  showToast(`Exported ${filename} with colors!`);
}

document.querySelectorAll('input').forEach((input) => {
  input.addEventListener('input', rebuildScene);
});

document.getElementById('presetDad').addEventListener('click', () => {
  initReferenceDefaults();
  rebuildScene();
  showToast('Loaded Dad Comic Mask (16×22cm + 30+mm Nose)');
});

document.getElementById('presetDnd').addEventListener('click', () => {
  applyPreset({
    width: 178,
    height: 222,
    curve: 86,
    noseDepth: 44,
    thick: 3.6,
    eyeSize: 20,
    rimWidth: 3.6,
    rimLift: 4.0,
    brow: 22,
    grinW: 105,
    grinH: 34,
    nostrilW: 4.5,
    nostrilH: 2.2,
    nostrilV: -0.158,
    grain: 0.5,
    strapSize: 6.5,
    strapTube: 2.2,
    strapGap: 56,
    strapY: 16,
    strapZ: 2,
    showInserts: true,
    showPupils: false,
    horns: true,
    rivets: true,
    fillMouth: false
  });
  showToast('Loaded D&D War Mask preset');
});

document.getElementById('presetPauldron').addEventListener('click', () => {
  applyPreset({
    width: 210,
    height: 230,
    curve: 105,
    noseDepth: 28,
    thick: 4.0,
    eyeSize: 0,
    brow: 18,
    grinW: 0,
    grinH: 20,
    nostrilW: 0,
    grain: 0,
    strapSize: 8.0,
    strapTube: 2.4,
    strapGap: 72,
    strapY: 0,
    strapZ: 2,
    showInserts: false,
    showPupils: false,
    horns: false,
    rivets: true,
    fillMouth: false
  });
  showToast('Loaded D&D Pauldron preset');
});

document.getElementById('presetBracer').addEventListener('click', () => {
  applyPreset({
    width: 135,
    height: 210,
    curve: 145,
    noseDepth: 0,
    thick: 3.2,
    eyeSize: 0,
    brow: 10,
    grinW: 0,
    grinH: 20,
    nostrilW: 0,
    grain: 0.6,
    strapSize: 6.0,
    strapTube: 2.0,
    strapGap: 68,
    strapY: 0,
    strapZ: 2,
    showInserts: false,
    showPupils: false,
    horns: false,
    rivets: true,
    fillMouth: false
  });
  showToast('Loaded D&D Forearm Bracer preset');
});

document.getElementById('randomBtn').addEventListener('click', () => {
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  applyPreset({
    width: randInt(168, 195),
    height: randInt(205, 235),
    curve: randInt(75, 100),
    noseDepth: randInt(40, 52),
    eyeSize: randInt(18, 24),
    rimWidth: Number((2.2 + Math.random() * 2.4).toFixed(1)),
    rimLift: Number((3.2 + Math.random() * 2.6).toFixed(1)),
    brow: randInt(6, 18),
    grinW: randInt(100, 130),
    grinH: randInt(32, 48),
    grain: Number((Math.random() * 1.4).toFixed(1)),
    horns: Math.random() > 0.6,
    rivets: Math.random() > 0.5
  });
  showToast('Randomized sculpt!');
});

document.getElementById('export3mfBtn').addEventListener('click', () => {
  downloadMultiPart3MF(
    [
      { name: '01_Dad_Mask_Shell_Brown', mesh: shellMesh },
      { name: '02_Dad_Cyan_Lip_Rim', mesh: teethMesh },
      { name: '03_Dad_Flower_Rims_Pink', mesh: eyesMesh },
      { name: '04_Dad_Flower_Centers_Dark', mesh: pupilsMesh }
    ],
    'H2D-0.4mm-Dad-Comic-Mask.3mf'
  );
});

document.getElementById('exportAllStlBtn').addEventListener('click', () => {
  downloadBinarySTL(shellMesh, 'H2D-0.4mm-01-dad-mask-brown.stl');
  setTimeout(() => downloadBinarySTL(teethMesh, 'H2D-0.4mm-02-dad-cyan-lip.stl'), 250);
  setTimeout(() => downloadBinarySTL(eyesMesh, 'H2D-0.4mm-03-dad-flower-rims-pink.stl'), 500);
  setTimeout(() => downloadBinarySTL(pupilsMesh, 'H2D-0.4mm-04-dad-flower-centers-dark.stl'), 750);
});

document.getElementById('exportBaseBtn').addEventListener('click', () => {
  downloadBinarySTL(shellMesh, 'H2D-0.4mm-01-dad-mask-brown.stl');
});

document.getElementById('exportTeethBtn').addEventListener('click', () => {
  downloadBinarySTL(teethMesh, 'H2D-0.4mm-02-dad-cyan-lip.stl');
});

document.getElementById('exportEyesBtn').addEventListener('click', () => {
  downloadBinarySTL(eyesMesh, 'H2D-0.4mm-03-dad-flower-rims-pink.stl');
});

document.getElementById('exportPupilsBtn').addEventListener('click', () => {
  downloadBinarySTL(pupilsMesh, 'H2D-0.4mm-04-dad-flower-centers-dark.stl');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

initReferenceDefaults();
rebuildScene();

function renderLoop() {
  requestAnimationFrame(renderLoop);
  controls.update();
  renderer.render(scene, camera);
}
renderLoop();
