// Exact-Topology D&D & Custom N-Sided Die Geometry Engine

const PHI = (1 + Math.sqrt(5)) / 2;

function normalizePolyhedronToRadius(verts, targetRadius) {
  let maxR = 0;
  for (const v of verts) {
    const r = v.length();
    if (r > maxR) maxR = r;
  }
  const scale = maxR > 0 ? targetRadius / maxR : 1;
  for (const v of verts) v.multiplyScalar(scale);
  return verts;
}

function orientFacesOutward(verts, faces) {
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();
  const center = new THREE.Vector3();

  return faces.map(f => {
    const loop = f.indices.slice();
    center.set(0, 0, 0);
    for (const idx of loop) center.add(verts[idx]);
    center.divideScalar(loop.length);

    e1.subVectors(verts[loop[1]], verts[loop[0]]);
    e2.subVectors(verts[loop[2]], verts[loop[0]]);
    n.crossVectors(e1, e2);

    if (n.dot(center) < 0) loop.reverse();
    return { ...f, indices: loop };
  });
}

function createTetrahedron(R) {
  const verts = normalizePolyhedronToRadius([
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(-1, -1, 1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(1, -1, -1)
  ], R);

  const vertexValues = ['4', '3', '2', '1'];
  const faces = orientFacesOutward(verts, [
    { indices: [0, 1, 2], label: '4', isD4VertexRead: true, vertexValues },
    { indices: [0, 3, 1], label: '3', isD4VertexRead: true, vertexValues },
    { indices: [0, 2, 3], label: '2', isD4VertexRead: true, vertexValues },
    { indices: [1, 3, 2], label: '1', isD4VertexRead: true, vertexValues }
  ]);
  return { verts, faces };
}

function createCube(R) {
  const verts = normalizePolyhedronToRadius([
    new THREE.Vector3(-1, -1, -1),
    new THREE.Vector3(1, -1, -1),
    new THREE.Vector3(1, 1, -1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(-1, -1, 1),
    new THREE.Vector3(1, -1, 1),
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(-1, 1, 1)
  ], R);

  const faces = orientFacesOutward(verts, [
    { indices: [3, 2, 6, 7], label: '6', labelScale: 0.65 },
    { indices: [0, 4, 5, 1], label: '1', labelScale: 0.65 },
    { indices: [4, 7, 6, 5], label: '2', labelScale: 0.65 },
    { indices: [0, 1, 2, 3], label: '5', labelScale: 0.65 },
    { indices: [1, 5, 6, 2], label: '3', labelScale: 0.65 },
    { indices: [0, 3, 7, 4], label: '4', labelScale: 0.65 }
  ]);
  return { verts, faces };
}

function createOctahedron(R) {
  const verts = normalizePolyhedronToRadius([
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(0, 0, -1)
  ], R);

  const faces = orientFacesOutward(verts, [
    { indices: [2, 4, 0], label: '8', labelScale: 0.68 },
    { indices: [3, 1, 5], label: '1', labelScale: 0.68 },
    { indices: [2, 1, 4], label: '6', labelScale: 0.68 },
    { indices: [3, 0, 5], label: '3', labelScale: 0.68 },
    { indices: [2, 5, 1], label: '4', labelScale: 0.68 },
    { indices: [3, 4, 0], label: '5', labelScale: 0.68 },
    { indices: [2, 0, 5], label: '2', labelScale: 0.68 },
    { indices: [3, 1, 4], label: '7', labelScale: 0.68 }
  ]);
  return { verts, faces };
}

function createDodecahedron(R) {
  const a = 1;
  const b = 1 / PHI;
  const c = PHI;

  const verts = normalizePolyhedronToRadius([
    new THREE.Vector3(a, a, a),
    new THREE.Vector3(a, a, -a),
    new THREE.Vector3(a, -a, a),
    new THREE.Vector3(a, -a, -a),
    new THREE.Vector3(-a, a, a),
    new THREE.Vector3(-a, a, -a),
    new THREE.Vector3(-a, -a, a),
    new THREE.Vector3(-a, -a, -a),
    new THREE.Vector3(0, b, c),
    new THREE.Vector3(0, -b, c),
    new THREE.Vector3(0, b, -c),
    new THREE.Vector3(0, -b, -c),
    new THREE.Vector3(b, c, 0),
    new THREE.Vector3(-b, c, 0),
    new THREE.Vector3(b, -c, 0),
    new THREE.Vector3(-b, -c, 0),
    new THREE.Vector3(c, 0, b),
    new THREE.Vector3(c, 0, -b),
    new THREE.Vector3(-c, 0, b),
    new THREE.Vector3(-c, 0, -b)
  ], R);

  const faces = orientFacesOutward(verts, [
    { indices: [0, 8, 9, 2, 16], label: '12', labelScale: 0.66 },
    { indices: [7, 11, 10, 5, 19], label: '1', labelScale: 0.66 },
    { indices: [4, 18, 6, 9, 8], label: '10', labelScale: 0.66 },
    { indices: [3, 17, 1, 10, 11], label: '3', labelScale: 0.66 },
    { indices: [0, 12, 13, 4, 8], label: '8', labelScale: 0.66 },
    { indices: [7, 15, 14, 3, 11], label: '5', labelScale: 0.66 },
    { indices: [1, 10, 5, 13, 12], label: '6', labelScale: 0.66 },
    { indices: [2, 9, 6, 15, 14], label: '7', labelScale: 0.66 },
    { indices: [0, 16, 17, 1, 12], label: '4', labelScale: 0.66 },
    { indices: [6, 18, 19, 7, 15], label: '9', labelScale: 0.66 },
    { indices: [2, 14, 3, 17, 16], label: '2', labelScale: 0.66 },
    { indices: [4, 13, 5, 19, 18], label: '11', labelScale: 0.66 }
  ]);
  return { verts, faces };
}

function createIcosahedron(R) {
  const verts = normalizePolyhedronToRadius([
    new THREE.Vector3(0, 1, PHI),
    new THREE.Vector3(0, -1, PHI),
    new THREE.Vector3(0, 1, -PHI),
    new THREE.Vector3(0, -1, -PHI),
    new THREE.Vector3(1, PHI, 0),
    new THREE.Vector3(-1, PHI, 0),
    new THREE.Vector3(1, -PHI, 0),
    new THREE.Vector3(-1, -PHI, 0),
    new THREE.Vector3(PHI, 0, 1),
    new THREE.Vector3(PHI, 0, -1),
    new THREE.Vector3(-PHI, 0, 1),
    new THREE.Vector3(-PHI, 0, -1)
  ], R);

  const faces = orientFacesOutward(verts, [
    { indices: [0, 1, 8], label: '20', labelScale: 0.68 },
    { indices: [2, 11, 3], label: '1', labelScale: 0.68 },
    { indices: [0, 8, 4], label: '14', labelScale: 0.68 },
    { indices: [3, 11, 7], label: '7', labelScale: 0.68 },
    { indices: [0, 4, 5], label: '18', labelScale: 0.68 },
    { indices: [3, 7, 6], label: '3', labelScale: 0.68 },
    { indices: [0, 5, 10], label: '16', labelScale: 0.68 },
    { indices: [3, 6, 9], label: '5', labelScale: 0.68 },
    { indices: [0, 10, 1], label: '12', labelScale: 0.68 },
    { indices: [3, 9, 2], label: '9', labelScale: 0.68 },
    { indices: [1, 10, 7], label: '10', labelScale: 0.68 },
    { indices: [2, 9, 4], label: '11', labelScale: 0.68 },
    { indices: [1, 7, 6], label: '8', labelScale: 0.68 },
    { indices: [2, 4, 5], label: '13', labelScale: 0.68 },
    { indices: [1, 6, 8], label: '6', labelScale: 0.68 },
    { indices: [2, 5, 11], label: '15', labelScale: 0.68 },
    { indices: [8, 6, 9], label: '4', labelScale: 0.68 },
    { indices: [5, 10, 11], label: '17', labelScale: 0.68 },
    { indices: [8, 9, 4], label: '2', labelScale: 0.68 },
    { indices: [10, 7, 11], label: '19', labelScale: 0.68 }
  ]);
  return { verts, faces };
}

/**
 * True 3-Sided Die (d3): Triangular prism with steep pointed gable ends
 * so it only ever lands flat on its 3 numbered rectangular faces (1, 2, 3).
 */
function createD3GableRoller(R) {
  const r = 0.64;
  const hBody = 0.68;
  const hTip = 1.06;

  const verts = [
    new THREE.Vector3(0, hTip, 0), // 0: top apex
    new THREE.Vector3(0, -hTip, 0)  // 1: bottom apex
  ];

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * r, hBody, Math.sin(a) * r));
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * r, -hBody, Math.sin(a) * r));
  }

  normalizePolyhedronToRadius(verts, R);

  const rawFaces = [];
  for (let i = 0; i < 3; i++) {
    const iNext = (i + 1) % 3;
    const t0 = 2 + i;
    const t1 = 2 + iNext;
    const b0 = 5 + i;
    const b1 = 5 + iNext;

    rawFaces.push({
      indices: [t0, t1, b1, b0],
      label: String(i + 1),
      labelScale: 0.56
    });
    rawFaces.push({ indices: [0, t1, t0], label: null });
    rawFaces.push({ indices: [1, b0, b1], label: null });
  }

  return { verts, faces: orientFacesOutward(verts, rawFaces) };
}

/**
 * Exact symmetric N-gonal Trapezohedron (d10, d100, and high-count whirlwind dN).
 */
function createTrapezohedron(nGon, R, labelsTop, labelsBot) {
  const n = Math.max(3, Math.round(nGon));
  const cosStep = Math.cos(Math.PI / n);
  const rEq = 1.0;
  const H = 1.04;
  const zb = H * (1 - cosStep) / (1 + cosStep);

  const verts = [];
  verts.push(new THREE.Vector3(0, H, 0));
  verts.push(new THREE.Vector3(0, -H, 0));

  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * rEq, zb, Math.sin(a) * rEq));
  }

  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * rEq, -zb, Math.sin(a) * rEq));
  }

  normalizePolyhedronToRadius(verts, R);

  const rawFaces = [];
  for (let i = 0; i < n; i++) {
    const iNext = (i + 1) % n;
    const upCurr = 2 + i;
    const upNext = 2 + iNext;
    const loCurr = 2 + n + i;
    const loPrev = 2 + n + ((i - 1 + n) % n);

    rawFaces.push({
      indices: [0, upNext, loCurr, upCurr],
      label: labelsTop[i],
      labelScale: 0.72
    });

    rawFaces.push({
      indices: [1, loPrev, upCurr, loCurr],
      label: labelsBot[i],
      labelScale: 0.72
    });
  }

  return { verts, faces: orientFacesOutward(verts, rawFaces) };
}

/**
 * Crystal / Barrel Roller (d4-crystal or barrel mode).
 */
function createCrystalRoller(N, R, customLabels = null) {
  const n = Math.max(3, Math.round(N));
  const r = 0.62;
  const hBody = 0.52;
  const hTip = 1.05;

  const verts = [];
  verts.push(new THREE.Vector3(0, hTip, 0));
  verts.push(new THREE.Vector3(0, -hTip, 0));

  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * r, hBody, Math.sin(a) * r));
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * r, -hBody, Math.sin(a) * r));
  }

  normalizePolyhedronToRadius(verts, R);

  const rawFaces = [];
  for (let i = 0; i < n; i++) {
    const iNext = (i + 1) % n;
    const t0 = 2 + i;
    const t1 = 2 + iNext;
    const b0 = 2 + n + i;
    const b1 = 2 + n + iNext;

    rawFaces.push({
      indices: [t0, t1, b1, b0],
      label: customLabels ? customLabels[i] : String(i + 1),
      labelScale: n === 3 ? 0.54 : 0.68
    });
    rawFaces.push({ indices: [0, t1, t0], label: null });
    rawFaces.push({ indices: [1, b0, b1], label: null });
  }

  return { verts, faces: orientFacesOutward(verts, rawFaces) };
}

/**
 * Multi-band spherical polyhedron for moderate N (N = 5..24).
 */
function createPolyhedralSphereDie(N, R) {
  const safeN = Math.max(5, Math.round(N));
  const verts = [];
  const rawFaces = [];

  const useTwoRings = safeN >= 11;
  const sideTotal = safeN - 2;
  const topRingCount = useTwoRings ? Math.ceil(sideTotal / 2) : sideTotal;
  const botRingCount = useTwoRings ? Math.floor(sideTotal / 2) : 0;

  if (!useTwoRings) {
    const k = sideTotal;
    const r = 0.86;
    const h = 0.62;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      verts.push(new THREE.Vector3(Math.cos(a) * r, h, Math.sin(a) * r));
    }
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      verts.push(new THREE.Vector3(Math.cos(a) * r, -h, Math.sin(a) * r));
    }
    normalizePolyhedronToRadius(verts, R);

    const topCap = Array.from({ length: k }, (_, i) => i);
    const botCap = Array.from({ length: k }, (_, i) => k + i).reverse();

    rawFaces.push({ indices: topCap, label: String(safeN), labelScale: 0.62 });
    rawFaces.push({ indices: botCap, label: '1', labelScale: 0.62 });

    for (let i = 0; i < k; i++) {
      const iNext = (i + 1) % k;
      rawFaces.push({
        indices: [i, k + i, k + iNext, iNext],
        label: String(i + 2),
        labelScale: 0.66
      });
    }
    return { verts, faces: orientFacesOutward(verts, rawFaces) };
  }

  const k = topRingCount;
  const rCap = 0.48;
  const rEq = 0.96;
  const yCap = 0.82;
  const yEq = 0.0;

  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * rCap, yCap, Math.sin(a) * rCap));
  }
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * rEq, yEq, Math.sin(a) * rEq));
  }
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2;
    verts.push(new THREE.Vector3(Math.cos(a) * rCap, -yCap, Math.sin(a) * rCap));
  }

  normalizePolyhedronToRadius(verts, R);

  const topCap = Array.from({ length: k }, (_, i) => i);
  const botCap = Array.from({ length: k }, (_, i) => 2 * k + i).reverse();

  let num = 1;
  rawFaces.push({ indices: topCap, label: String(safeN), labelScale: 0.58 });
  rawFaces.push({ indices: botCap, label: String(num++), labelScale: 0.58 });

  for (let i = 0; i < k; i++) {
    const iNext = (i + 1) % k;
    rawFaces.push({
      indices: [i, k + i, k + iNext, iNext],
      label: num < safeN ? String(num++) : null,
      labelScale: 0.65
    });
  }

  for (let i = 0; i < k; i++) {
    const iNext = (i + 1) % k;
    const hasLabel = i < botRingCount && num < safeN;
    rawFaces.push({
      indices: [k + i, 2 * k + i, 2 * k + iNext, k + iNext],
      label: hasLabel ? String(num++) : null,
      labelScale: 0.65
    });
  }

  return { verts, faces: orientFacesOutward(verts, rawFaces) };
}

/**
 * Builds a true N-faced spherical polyhedron ball (N = 21..100, like a real d24, d30, d50, or d100)
 * by distributing N points evenly on a sphere and intersecting their tangent planes.
 */
function createSphericalBallDie(N, R) {
  const safeN = Math.max(21, Math.round(N));

  // 1. Golden-angle Fibonacci spiral initialization on unit sphere
  const dirs = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < safeN; i++) {
    const y = 1 - (i / (safeN - 1)) * 2;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    dirs.push(new THREE.Vector3(Math.cos(theta) * rad, y, Math.sin(theta) * rad).normalize());
  }

  // 2. Quick electrostatic repulsion pass (24 steps) so all N faces have nearly equal area
  const forces = Array.from({ length: safeN }, () => new THREE.Vector3());
  const diff = new THREE.Vector3();
  for (let iter = 0; iter < 24; iter++) {
    for (let i = 0; i < safeN; i++) forces[i].set(0, 0, 0);
    for (let i = 0; i < safeN; i++) {
      for (let j = i + 1; j < safeN; j++) {
        diff.subVectors(dirs[i], dirs[j]);
        const d2 = Math.max(1e-4, diff.lengthSq());
        diff.multiplyScalar(1 / (d2 * Math.sqrt(d2)));
        forces[i].add(diff);
        forces[j].sub(diff);
      }
    }
    for (let i = 0; i < safeN; i++) {
      dirs[i].addScaledVector(forces[i], 0.018 / safeN).normalize();
    }
  }

  // 3. Intersect N half-spaces (planeNormal . p <= inradius) to form a strictly convex ball
  const inradius = R * 0.88;
  const B = inradius * 2.5;
  let polys = [
    [new THREE.Vector3(-B, -B, B), new THREE.Vector3(B, -B, B), new THREE.Vector3(B, B, B), new THREE.Vector3(-B, B, B)],
    [new THREE.Vector3(B, -B, -B), new THREE.Vector3(-B, -B, -B), new THREE.Vector3(-B, B, -B), new THREE.Vector3(B, B, -B)],
    [new THREE.Vector3(B, -B, B), new THREE.Vector3(B, -B, -B), new THREE.Vector3(B, B, -B), new THREE.Vector3(B, B, B)],
    [new THREE.Vector3(-B, -B, -B), new THREE.Vector3(-B, -B, B), new THREE.Vector3(-B, B, B), new THREE.Vector3(-B, B, -B)],
    [new THREE.Vector3(-B, B, B), new THREE.Vector3(B, B, B), new THREE.Vector3(B, B, -B), new THREE.Vector3(-B, B, -B)],
    [new THREE.Vector3(-B, -B, -B), new THREE.Vector3(B, -B, -B), new THREE.Vector3(B, -B, B), new THREE.Vector3(-B, -B, B)]
  ];

  const EPS = 1e-5;
  for (const n of dirs) {
    const nextPolys = [];
    const capEdges = [];

    for (const poly of polys) {
      const out = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const da = n.dot(a) - inradius;
        const db = n.dot(b) - inradius;
        if (da <= EPS) out.push(a.clone());
        if ((da <= EPS && db > EPS) || (da > EPS && db <= EPS)) {
          out.push(a.clone().lerp(b, da / (da - db)));
        }
      }
      const clean = out.filter((v, idx) => idx === 0 || v.distanceToSquared(out[idx - 1]) > 1e-9);
      if (clean.length > 1 && clean[0].distanceToSquared(clean[clean.length - 1]) <= 1e-9) clean.pop();

      if (clean.length >= 3) {
        nextPolys.push(clean);
        for (let i = 0; i < clean.length; i++) {
          const p0 = clean[i];
          const p1 = clean[(i + 1) % clean.length];
          if (Math.abs(n.dot(p0) - inradius) <= 2e-4 && Math.abs(n.dot(p1) - inradius) <= 2e-4) {
            capEdges.push([p1.clone(), p0.clone()]);
          }
        }
      }
    }

    if (capEdges.length >= 3) {
      const cap = [capEdges[0][0], capEdges[0][1]];
      const used = new Uint8Array(capEdges.length);
      used[0] = 1;
      for (let step = 1; step < capEdges.length; step++) {
        const tail = cap[cap.length - 1];
        let best = -1;
        let bestD = 1e-4;
        for (let j = 0; j < capEdges.length; j++) {
          if (used[j]) continue;
          const d = tail.distanceToSquared(capEdges[j][0]);
          if (d < bestD) { bestD = d; best = j; }
        }
        if (best === -1) break;
        used[best] = 1;
        if (capEdges[best][1].distanceToSquared(cap[0]) > 1e-9) cap.push(capEdges[best][1]);
      }
      if (cap.length >= 3) {
        const e1 = new THREE.Vector3().subVectors(cap[1], cap[0]);
        const e2 = new THREE.Vector3().subVectors(cap[2], cap[0]);
        if (e1.cross(e2).dot(n) < 0) cap.reverse();
        nextPolys.push(cap);
      }
    }
    polys = nextPolys;
  }

  // 4. Weld shared vertices into { verts, faces } format
  const verts = [];
  const vertMap = new Map();
  const getVertIdx = v => {
    const key = `${Math.round(v.x * 2000)}_${Math.round(v.y * 2000)}_${Math.round(v.z * 2000)}`;
    if (vertMap.has(key)) return vertMap.get(key);
    const idx = verts.length;
    verts.push(v);
    vertMap.set(key, idx);
    return idx;
  };

  const rawFaces = polys.map((poly, idx) => ({
    indices: poly.map(getVertIdx),
    label: String(safeN - idx),
    labelScale: 0.66
  }));

  return { verts, faces: orientFacesOutward(verts, rawFaces) };
}

function buildDiePolyhedron(dieType, sizeMm, params) {
  const R = (sizeMm || 22) * 0.5;
  const isCustom = Boolean(params.useCustomN);

  if (isCustom) {
    const N = Math.max(3, Math.min(100, Math.round(Number(params.customFaces) || 14)));
    const shape = params.customShape || 'trapezohedron';
    const WHIRLWIND_THRESHOLD = 20;

    if (N === 3) return createD3GableRoller(R * 1.15);
    if (shape === 'barrel') return createCrystalRoller(N, R * 1.15);

    if (N === 4) return createTetrahedron(R * 1.15);
    if (N === 6) return createCube(R * 1.12);
    if (N === 8) return createOctahedron(R * 1.12);
    if (N === 10) return createTrapezohedron(5, R * 1.12, ['9', '7', '5', '3', '1'], ['0', '2', '4', '6', '8']);
    if (N === 12) return createDodecahedron(R);
    if (N === 20) return createIcosahedron(R);

    // 21 to 100: true multi-band spherical polyhedral ball (d24, d30, d50, d100)
    if (N > 20) {
      return createSphericalBallDie(N, R);
    }

    // 5 to 19 (non-Platonic): keeps the existing compact polyhedral shape
    return createPolyhedralSphereDie(N, R * 1.06);
  }

  switch (dieType) {
    case 'd4':
      return createTetrahedron(R * 1.15);
    case 'd4-crystal':
      return createCrystalRoller(4, R * 1.2, ['1', '4', '2', '3']);
    case 'd6':
      return createCube(R * 1.12);
    case 'd8':
      return createOctahedron(R * 1.12);
    case 'd10':
      return createTrapezohedron(5, R * 1.12, ['9', '7', '5', '3', '1'], ['0', '2', '4', '6', '8']);
    case 'd100':
      return createTrapezohedron(5, R * 1.12, ['90', '70', '50', '30', '10'], ['00', '20', '40', '60', '80']);
    case 'd12':
      return createDodecahedron(R);
    case 'd20':
    default:
      return createIcosahedron(R);
  }
}

const glyphContoursCache = new Map();

function simplifyPolyline(pts, tolSq) {
  if (pts.length <= 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;

  const stack = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop();
    let maxDistSq = 0;
    let index = -1;
    const ax = pts[start].x;
    const ay = pts[start].y;
    const dx = pts[end].x - ax;
    const dy = pts[end].y - ay;
    const lenSq = dx * dx + dy * dy;

    for (let i = start + 1; i < end; i++) {
      let distSq;
      if (lenSq === 0) {
        distSq = (pts[i].x - ax) ** 2 + (pts[i].y - ay) ** 2;
      } else {
        const t = Math.max(0, Math.min(1, ((pts[i].x - ax) * dx + (pts[i].y - ay) * dy) / lenSq));
        distSq = (pts[i].x - (ax + t * dx)) ** 2 + (pts[i].y - (ay + t * dy)) ** 2;
      }
      if (distSq > maxDistSq) {
        maxDistSq = distSq;
        index = i;
      }
    }

    if (maxDistSq > tolSq && index !== -1) {
      keep[index] = 1;
      stack.push([start, index], [index, end]);
    }
  }

  return pts.filter((_, idx) => keep[idx]);
}

function signedPolygonArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > pt.y) !== (yj > pt.y)) &&
      (pt.x < (xj - xi) * (pt.y - yi) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildVectorIconContours(symbolType, diameterMm) {
  const r = diameterMm * 0.45;
  if (symbolType === 'star') {
    const pts = [];
    const innerR = r * 0.42;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const rad = i % 2 === 0 ? r : innerR;
      pts.push(new THREE.Vector2(Math.cos(a) * rad, Math.sin(a) * rad));
    }
    return [{ pts, holes: [] }];
  }

  if (symbolType === 'crown') {
    const w = r * 0.92;
    const h = r * 0.76;
    const pts = [
      new THREE.Vector2(-w, -h * 0.75),
      new THREE.Vector2(w, -h * 0.75),
      new THREE.Vector2(w * 1.04, h * 0.65),
      new THREE.Vector2(w * 0.48, h * 0.05),
      new THREE.Vector2(0, h * 0.85),
      new THREE.Vector2(-w * 0.48, h * 0.05),
      new THREE.Vector2(-w * 1.04, h * 0.65)
    ];
    return [{ pts, holes: [] }];
  }

  return null;
}

function getGlyphContours(text, maxBoxDiameterMm, fontStyle, maxSymbol, isMaxFace) {
  if (!text) return [];
  if (isMaxFace && (maxSymbol === 'star' || maxSymbol === 'crown')) {
    const vecIcon = buildVectorIconContours(maxSymbol, maxBoxDiameterMm);
    if (vecIcon) return vecIcon;
  }

  let displayStr = text;
  if (text === '6' || text === '9') displayStr = `${text}.`;

  const cacheKey = `cnt_${displayStr}_${fontStyle}_${maxBoxDiameterMm.toFixed(2)}`;
  if (glyphContoursCache.has(cacheKey)) {
    return glyphContoursCache.get(cacheKey);
  }

  const W = 240;
  const H = 160;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const fontSize = displayStr.length >= 3 ? 74 : (displayStr.length === 2 ? 90 : 104);
  const fontFamily = fontStyle === 'modern'
    ? `900 ${fontSize}px "Arial Black", "Segoe UI", sans-serif`
    : (fontStyle === 'runic'
      ? `700 ${fontSize}px "Trebuchet MS", Georgia, serif`
      : `700 ${fontSize}px Georgia, "Times New Roman", serif`);

  ctx.font = fontFamily;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(displayStr, W / 2, H / 2 + 2);
  ctx.fillText(displayStr, W / 2, H / 2 + 2);

  const data = ctx.getImageData(0, 0, W, H).data;
  const field = new Float32Array(W * H);

  let minX = W, maxX = 0, minY = H, maxY = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const val = data[(y * W + x) * 4] / 255;
      field[y * W + x] = val;
      if (val > 0.45) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return [];

  const xStart = Math.max(1, minX - 2);
  const xEnd = Math.min(W - 2, maxX + 2);
  const yStart = Math.max(1, minY - 2);
  const yEnd = Math.min(H - 2, maxY + 2);
  const iso = 0.48;

  const interp = (p1, p2, v1, v2) => {
    const t = Math.abs(v2 - v1) < 1e-5 ? 0.5 : (iso - v1) / (v2 - v1);
    return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) };
  };

  const segments = [];
  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const tl = field[y * W + x];
      const tr = field[y * W + (x + 1)];
      const br = field[(y + 1) * W + (x + 1)];
      const bl = field[(y + 1) * W + x];

      const code = (tl > iso ? 8 : 0) | (tr > iso ? 4 : 0) | (br > iso ? 2 : 0) | (bl > iso ? 1 : 0);
      if (code === 0 || code === 15) continue;

      const top = interp({ x, y }, { x: x + 1, y }, tl, tr);
      const right = interp({ x: x + 1, y }, { x: x + 1, y: y + 1 }, tr, br);
      const bottom = interp({ x, y: y + 1 }, { x: x + 1, y: y + 1 }, bl, br);
      const left = interp({ x, y }, { x, y: y + 1 }, tl, bl);

      switch (code) {
        case 1: segments.push([left, bottom]); break;
        case 2: segments.push([bottom, right]); break;
        case 3: segments.push([left, right]); break;
        case 4: segments.push([right, top]); break;
        case 5: segments.push([left, top], [right, bottom]); break;
        case 6: segments.push([bottom, top]); break;
        case 7: segments.push([left, top]); break;
        case 8: segments.push([top, left]); break;
        case 9: segments.push([top, bottom]); break;
        case 10: segments.push([top, right], [bottom, left]); break;
        case 11: segments.push([top, right]); break;
        case 12: segments.push([right, left]); break;
        case 13: segments.push([right, bottom]); break;
        case 14: segments.push([bottom, left]); break;
      }
    }
  }

  const used = new Uint8Array(segments.length);
  const rawLoops = [];

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const loop = [segments[i][0], segments[i][1]];

    while (true) {
      const tail = loop[loop.length - 1];
      let nextIdx = -1;
      let bestD = 0.05;

      for (let j = 0; j < segments.length; j++) {
        if (used[j]) continue;
        const d = (segments[j][0].x - tail.x) ** 2 + (segments[j][0].y - tail.y) ** 2;
        if (d < bestD) {
          bestD = d;
          nextIdx = j;
        }
      }

      if (nextIdx === -1) break;
      used[nextIdx] = 1;
      const nextPt = segments[nextIdx][1];
      if ((nextPt.x - loop[0].x) ** 2 + (nextPt.y - loop[0].y) ** 2 < 0.05) {
        break;
      }
      loop.push(nextPt);
    }

    if (loop.length >= 4) rawLoops.push(loop);
  }

  if (rawLoops.length === 0) return [];

  const glyphW = maxX - minX + 1;
  const glyphH = maxY - minY + 1;
  const glyphDiag = Math.hypot(glyphW, glyphH);
  const mmPerPx = maxBoxDiameterMm / Math.max(12, glyphDiag);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  const mmLoops = rawLoops.map(loop => {
    const mapped = loop.map(p => new THREE.Vector2((p.x - cx) * mmPerPx, (cy - p.y) * mmPerPx));
    return simplifyPolyline(mapped, 0.0016);
  }).filter(l => l.length >= 3);

  const loopInfos = mmLoops.map(pts => ({
    pts,
    absArea: Math.abs(signedPolygonArea(pts))
  })).sort((a, b) => b.absArea - a.absArea);

  const outers = [];
  const holes = [];

  for (const info of loopInfos) {
    const testPt = info.pts[0];
    const parent = outers.find(o => pointInPolygon(testPt, o.pts));
    if (parent) {
      holes.push({ pts: info.pts, parent });
    } else {
      outers.push({ pts: info.pts, holes: [] });
    }
  }

  for (const h of holes) h.parent.holes.push(h.pts);

  outers.forEach(o => {
    if (signedPolygonArea(o.pts) < 0) o.pts.reverse();
    o.holes.forEach(hPts => {
      if (signedPolygonArea(hPts) > 0) hPts.reverse();
    });
  });

  glyphContoursCache.set(cacheKey, outers);
  return outers;
}

function mergeBufferGeometries(geos) {
  const positions = [];
  const rawTris = [];
  const vertMap = new Map();

  const addWelded = (x, y, z) => {
    const key = `${Math.round(x * 1000)}_${Math.round(y * 1000)}_${Math.round(z * 1000)}`;
    if (vertMap.has(key)) return vertMap.get(key);
    const idx = positions.length / 3;
    positions.push(x, y, z);
    vertMap.set(key, idx);
    return idx;
  };

  for (const g of geos) {
    const pos = g.attributes.position;
    if (g.index) {
      const idxArr = g.index.array;
      for (let i = 0; i < idxArr.length; i += 3) {
        const a = addWelded(pos.getX(idxArr[i]), pos.getY(idxArr[i]), pos.getZ(idxArr[i]));
        const b = addWelded(pos.getX(idxArr[i + 1]), pos.getY(idxArr[i + 1]), pos.getZ(idxArr[i + 1]));
        const c = addWelded(pos.getX(idxArr[i + 2]), pos.getY(idxArr[i + 2]), pos.getZ(idxArr[i + 2]));
        if (a !== b && b !== c && a !== c) rawTris.push([a, b, c]);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        const a = addWelded(pos.getX(i), pos.getY(i), pos.getZ(i));
        const b = addWelded(pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1));
        const c = addWelded(pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
        if (a !== b && b !== c && a !== c) rawTris.push([a, b, c]);
      }
    }
  }

  const triCount = rawTris.length;
  const edgeMap = new Map();
  for (let t = 0; t < triCount; t++) {
    const tri = rawTris[t];
    for (let e = 0; e < 3; e++) {
      const u = tri[e];
      const v = tri[(e + 1) % 3];
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key).push({ t, u, v });
    }
  }

  const visited = new Uint8Array(triCount);
  for (let seed = 0; seed < triCount; seed++) {
    if (visited[seed]) continue;
    visited[seed] = 1;
    const compTris = [seed];
    const queue = [seed];

    while (queue.length > 0) {
      const curr = queue.pop();
      const cTri = rawTris[curr];
      for (let e = 0; e < 3; e++) {
        const u = cTri[e];
        const v = cTri[(e + 1) % 3];
        const key = u < v ? `${u}_${v}` : `${v}_${u}`;
        const neighbors = edgeMap.get(key) || [];
        for (const nb of neighbors) {
          if (visited[nb.t]) continue;
          visited[nb.t] = 1;
          if (nb.u === u && nb.v === v) {
            const tmp = rawTris[nb.t][1];
            rawTris[nb.t][1] = rawTris[nb.t][2];
            rawTris[nb.t][2] = tmp;
          }
          compTris.push(nb.t);
          queue.push(nb.t);
        }
      }
    }

    let signedVol6 = 0;
    for (const tIdx of compTris) {
      const [i0, i1, i2] = rawTris[tIdx];
      const x0 = positions[i0 * 3], y0 = positions[i0 * 3 + 1], z0 = positions[i0 * 3 + 2];
      const x1 = positions[i1 * 3], y1 = positions[i1 * 3 + 1], z1 = positions[i1 * 3 + 2];
      const x2 = positions[i2 * 3], y2 = positions[i2 * 3 + 1], z2 = positions[i2 * 3 + 2];
      signedVol6 += x0 * (y1 * z2 - y2 * z1) + y0 * (z1 * x2 - z2 * x1) + z0 * (x1 * y2 - x2 * y1);
    }
    if (signedVol6 < 0) {
      for (const tIdx of compTris) {
        const tmp = rawTris[tIdx][1];
        rawTris[tIdx][1] = rawTris[tIdx][2];
        rawTris[tIdx][2] = tmp;
      }
    }
  }

  const indices = [];
  for (const [a, b, c] of rawTris) indices.push(a, b, c);

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setIndex(indices);
  merged.computeVertexNormals();
  return merged;
}

function snapOuterBoundaryVertices(geo, exactOuterVerts) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    for (const exact of exactOuterVerts) {
      const dx = vx - exact.x;
      const dy = vy - exact.y;
      const dz = vz - exact.z;
      if (dx * dx + dy * dy + dz * dz < 1e-3) {
        pos.setXYZ(i, exact.x, exact.y, exact.z);
        break;
      }
    }
  }
  pos.needsUpdate = true;
}

export function buildSingleDie(group, materials, dieType, params) {
  const sizeMm = params.dieSize || 22;
  const { verts, faces } = buildDiePolyhedron(dieType, sizeMm, params);
  const inlayDepth = Math.max(0.65, params.engraveDepth ?? 0.65);
  const fontScale = params.fontScale ?? 1.0;

  const maxNum = params.useCustomN
    ? Math.max(3, Math.min(100, Math.round(Number(params.customFaces) || 14)))
    : (dieType === 'd100' ? 0 : Number(dieType.replace(/\D/g, '')) || 20);

  const bodyParts = [];
  const inlayParts = [];
  let firstFaceNormal = null;

  for (const face of faces) {
    const polyVerts = face.indices.map(idx => verts[idx]);
    if (polyVerts.length < 3) continue;

    const e1 = new THREE.Vector3().subVectors(polyVerts[1], polyVerts[0]);
    const e2 = new THREE.Vector3().subVectors(polyVerts[2], polyVerts[0]);
    const normal = new THREE.Vector3().crossVectors(e1, e2).normalize();
    if (!firstFaceNormal) firstFaceNormal = normal.clone();

    const centroid = new THREE.Vector3();
    for (const v of polyVerts) centroid.add(v);
    centroid.divideScalar(polyVerts.length);

    if (!face.label) {
      const fVerts = [];
      const fIndices = [];
      for (const v of polyVerts) fVerts.push(v.x, v.y, v.z);
      for (let i = 1; i < polyVerts.length - 1; i++) {
        fIndices.push(0, i, i + 1);
      }
      const plainGeo = new THREE.BufferGeometry();
      plainGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
      plainGeo.setIndex(fIndices);
      bodyParts.push(plainGeo);
      continue;
    }

    let inradius = Infinity;
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();
    const crossProd = new THREE.Vector3();
    for (let i = 0; i < polyVerts.length; i++) {
      const a = polyVerts[i];
      const b = polyVerts[(i + 1) % polyVerts.length];
      ab.subVectors(b, a);
      ac.subVectors(centroid, a);
      const len = ab.length();
      if (len > 1e-5) {
        const d = crossProd.crossVectors(ab, ac).length() / len;
        if (d < inradius) inradius = d;
      }
    }

    const isMax = dieType === 'd100'
      ? face.label === '00'
      : Number(face.label) === maxNum;

    const maxSafeDia = Math.max(1.8, (inradius - 1.15) * 2);
    const safeDiameter = Math.min(maxSafeDia, inradius * 2 * (face.labelScale || 0.66) * fontScale);

    let rightAxis, localUp;
    if (face.isD4VertexRead && polyVerts.length === 3) {
      localUp = new THREE.Vector3().subVectors(polyVerts[0], centroid).normalize();
      rightAxis = new THREE.Vector3().crossVectors(localUp, normal).normalize();
      localUp = new THREE.Vector3().crossVectors(normal, rightAxis).normalize();
    } else if (polyVerts.length === 4) {
      localUp = new THREE.Vector3().subVectors(polyVerts[0], centroid).normalize();
      rightAxis = new THREE.Vector3().crossVectors(localUp, normal).normalize();
      localUp = new THREE.Vector3().crossVectors(normal, rightAxis).normalize();
    } else {
      const upRef = Math.abs(normal.y) > 0.95
        ? new THREE.Vector3(0, 0, -1)
        : new THREE.Vector3(0, 1, 0);
      rightAxis = new THREE.Vector3().crossVectors(upRef, normal).normalize();
      localUp = new THREE.Vector3().crossVectors(normal, rightAxis).normalize();
    }

    const faceMatrix = new THREE.Matrix4().makeBasis(rightAxis, localUp, normal);
    faceMatrix.setPosition(centroid);
    const invFaceMatrix = faceMatrix.clone().invert();

    const outer2D = polyVerts.map(v => {
      const lv = v.clone().applyMatrix4(invFaceMatrix);
      return new THREE.Vector2(lv.x, lv.y);
    });
    if (signedPolygonArea(outer2D) < 0) outer2D.reverse();

    const faceShape = new THREE.Shape(outer2D);
    const glyphPlacements = [];

    if (face.isD4VertexRead && polyVerts.length === 3) {
      const cornerScale = safeDiameter * 0.64;
      face.indices.forEach((vIdx, localIdx) => {
        const vtx = polyVerts[localIdx];
        const cornerText = face.vertexValues[vIdx];
        const contours = getGlyphContours(
          cornerText,
          cornerScale,
          params.fontStyle || 'classic',
          params.maxSymbol || 'number',
          Number(cornerText) === 4
        );
        const posOnFace = centroid.clone().lerp(vtx, 0.54).applyMatrix4(invFaceMatrix);
        const cornerAngle = Math.atan2(posOnFace.y, posOnFace.x) - Math.PI / 2;

        contours.forEach(c => {
          glyphPlacements.push({
            outer: c.pts,
            holes: c.holes,
            offset: new THREE.Vector2(posOnFace.x, posOnFace.y),
            angle: cornerAngle
          });
        });
      });
    } else {
      const contours = getGlyphContours(
        face.label,
        safeDiameter,
        params.fontStyle || 'classic',
        params.maxSymbol || 'number',
        isMax
      );
      contours.forEach(c => {
        glyphPlacements.push({
          outer: c.pts,
          holes: c.holes,
          offset: new THREE.Vector2(0, 0),
          angle: 0
        });
      });
    }

    if (glyphPlacements.length === 0) {
      const fVerts = [];
      const fIndices = [];
      for (const v of polyVerts) fVerts.push(v.x, v.y, v.z);
      for (let i = 1; i < polyVerts.length - 1; i++) fIndices.push(0, i, i + 1);
      const plainGeo = new THREE.BufferGeometry();
      plainGeo.setAttribute('position', new THREE.Float32BufferAttribute(fVerts, 3));
      plainGeo.setIndex(fIndices);
      bodyParts.push(plainGeo);
      continue;
    }

    const transform2D = (pt, offset, angle) => {
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      return new THREE.Vector2(
        pt.x * cosA - pt.y * sinA + offset.x,
        pt.x * sinA + pt.y * cosA + offset.y
      );
    };

    const inlayShapes = [];

    for (const gp of glyphPlacements) {
      const worldOuter2D = gp.outer.map(p => transform2D(p, gp.offset, gp.angle));
      const holeForFace = worldOuter2D.slice();
      if (signedPolygonArea(holeForFace) > 0) holeForFace.reverse();
      faceShape.holes.push(new THREE.Path(holeForFace));

      const worldHoles2D = gp.holes.map(hPts => {
        const mapped = hPts.map(p => transform2D(p, gp.offset, gp.angle));
        if (signedPolygonArea(mapped) < 0) mapped.reverse();
        return mapped;
      });

      worldHoles2D.forEach(islandPts => {
        const islandShape = new THREE.Shape(islandPts);
        const islandGeo = new THREE.ShapeGeometry(islandShape);
        islandGeo.applyMatrix4(faceMatrix);
        bodyParts.push(islandGeo);
      });

      const floorShape = new THREE.Shape(worldOuter2D);
      worldHoles2D.forEach(hPts => {
        floorShape.holes.push(new THREE.Path(hPts.slice().reverse()));
      });
      const floorGeo = new THREE.ShapeGeometry(floorShape);
      floorGeo.translate(0, 0, -inlayDepth);
      floorGeo.applyMatrix4(faceMatrix);
      bodyParts.push(floorGeo);

      const addCavityWall = (loopPts, isIslandHole) => {
        const wallVerts = [];
        const wallIndices = [];
        for (let i = 0; i < loopPts.length; i++) {
          const p0 = loopPts[i];
          const p1 = loopPts[(i + 1) % loopPts.length];
          const base = wallVerts.length / 3;
          wallVerts.push(
            p0.x, p0.y, 0,
            p1.x, p1.y, 0,
            p1.x, p1.y, -inlayDepth,
            p0.x, p0.y, -inlayDepth
          );
          if (!isIslandHole) {
            wallIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          } else {
            wallIndices.push(base, base + 2, base + 1, base, base + 3, base + 2);
          }
        }
        const wGeo = new THREE.BufferGeometry();
        wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallVerts, 3));
        wGeo.setIndex(wallIndices);
        wGeo.applyMatrix4(faceMatrix);
        bodyParts.push(wGeo);
      };

      addCavityWall(worldOuter2D, false);
      worldHoles2D.forEach(islandPts => addCavityWall(islandPts, true));

      const inlayShape = new THREE.Shape(worldOuter2D);
      worldHoles2D.forEach(hPts => {
        inlayShape.holes.push(new THREE.Path(hPts.slice().reverse()));
      });
      inlayShapes.push(inlayShape);
    }

    const perforatedFaceGeo = new THREE.ShapeGeometry(faceShape);
    perforatedFaceGeo.applyMatrix4(faceMatrix);
    snapOuterBoundaryVertices(perforatedFaceGeo, polyVerts);
    bodyParts.push(perforatedFaceGeo);

    if (params.showInlays !== false && inlayShapes.length > 0) {
      const inlayGeo = new THREE.ExtrudeGeometry(inlayShapes, {
        depth: inlayDepth,
        bevelEnabled: false,
        steps: 1
      });
      inlayGeo.translate(0, 0, -inlayDepth);
      inlayGeo.applyMatrix4(faceMatrix);
      inlayParts.push(inlayGeo);
    }
  }

  const finalBodyGeo = mergeBufferGeometries(bodyParts);
  const dieAssembly = new THREE.Group();
  dieAssembly.userData.isDieAssembly = true;

  const dieLabel = params.useCustomN
    ? `d${Math.max(3, Math.min(100, Math.round(Number(params.customFaces) || 14)))}`
    : dieType;

  const bodyMesh = new THREE.Mesh(finalBodyGeo, materials.body);
  bodyMesh.name = `${dieLabel}_Body`;
  dieAssembly.add(bodyMesh);

  if (inlayParts.length > 0) {
    const finalInlayGeo = mergeBufferGeometries(inlayParts);
    const inlayMesh = new THREE.Mesh(finalInlayGeo, materials.number);
    inlayMesh.name = `${dieLabel}_Numbers`;
    dieAssembly.add(inlayMesh);
  }

  if (firstFaceNormal) {
    const downDir = new THREE.Vector3(0, -1, 0);
    const bedQuat = new THREE.Quaternion().setFromUnitVectors(firstFaceNormal, downDir);
    dieAssembly.quaternion.copy(bedQuat);

    const posAttr = finalBodyGeo.attributes.position;
    const tempV = new THREE.Vector3();
    let minBodyY = Infinity;
    let maxBodyY = -Infinity;

    for (let i = 0; i < posAttr.count; i++) {
      tempV.fromBufferAttribute(posAttr, i).applyQuaternion(bedQuat);
      if (tempV.y < minBodyY) minBodyY = tempV.y;
      if (tempV.y > maxBodyY) maxBodyY = tempV.y;
    }

    const restY = Number.isFinite(minBodyY) ? -minBodyY : 0;
    const dieHeight = Number.isFinite(maxBodyY - minBodyY) ? (maxBodyY - minBodyY) : sizeMm;
    dieAssembly.position.y = restY;

    dieAssembly.userData.restQuat = bedQuat.clone();
    dieAssembly.userData.restY = restY;
    dieAssembly.userData.dieHeight = dieHeight;
  }

  group.userData.isDieHolder = true;
  group.add(dieAssembly);
}

export function buildDicePlate(group, materials, params) {
  const spacing = (params.dieSize || 22) + (params.plateGap ?? 14);

  if (!params.fullSet) {
    const holder = new THREE.Group();
    buildSingleDie(holder, materials, params.dieType || 'd20', params);
    group.add(holder);
    return;
  }

  const setList = ['d20', 'd12', 'd10', 'd100', 'd8', 'd6', 'd4'];
  const cols = 4;

  setList.forEach((dieName, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const holder = new THREE.Group();
    holder.position.set(
      (col - (cols - 1) / 2) * spacing,
      0,
      (row - 0.5) * spacing
    );
    buildSingleDie(holder, materials, dieName, { ...params, useCustomN: false });
    group.add(holder);
  });

  if (params.useCustomN) {
    const holder = new THREE.Group();
    holder.position.set(
      (3 - (cols - 1) / 2) * spacing,
      0,
      0.5 * spacing
    );
    buildSingleDie(holder, materials, 'custom', params);
    group.add(holder);
  }
}
