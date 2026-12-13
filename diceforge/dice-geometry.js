const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

function clipConvexPolyhedron(faces, planeNormal, planeOffset) {
  const EPS = 1e-5;
  const nextFaces = [];
  const capEdges = [];

  for (const poly of faces) {
    const outVerts = [];
    const len = poly.length;

    for (let i = 0; i < len; i++) {
      const curr = poly[i];
      const next = poly[(i + 1) % len];
      const dCurr = planeNormal.dot(curr) - planeOffset;
      const dNext = planeNormal.dot(next) - planeOffset;

      const currInside = dCurr <= EPS;
      const nextInside = dNext <= EPS;

      if (currInside) outVerts.push(curr.clone());

      if ((currInside && !nextInside) || (!currInside && nextInside)) {
        const t = dCurr / (dCurr - dNext);
        outVerts.push(curr.clone().lerp(next, t));
      }
    }

    const cleaned = [];
    for (const v of outVerts) {
      if (cleaned.length === 0 || cleaned[cleaned.length - 1].distanceToSquared(v) > 1e-8) {
        cleaned.push(v);
      }
    }
    if (cleaned.length > 1 && cleaned[0].distanceToSquared(cleaned[cleaned.length - 1]) <= 1e-8) {
      cleaned.pop();
    }

    if (cleaned.length >= 3) {
      nextFaces.push(cleaned);

      for (let i = 0; i < cleaned.length; i++) {
        const a = cleaned[i];
        const b = cleaned[(i + 1) % cleaned.length];
        if (Math.abs(planeNormal.dot(a) - planeOffset) <= 2e-4 &&
            Math.abs(planeNormal.dot(b) - planeOffset) <= 2e-4) {
          capEdges.push([b.clone(), a.clone()]);
        }
      }
    }
  }

  if (capEdges.length >= 3) {
    const capPoly = [capEdges[0][0], capEdges[0][1]];
    const used = new Array(capEdges.length).fill(false);
    used[0] = true;

    for (let step = 1; step < capEdges.length; step++) {
      const tail = capPoly[capPoly.length - 1];
      let foundIdx = -1;
      let bestDist = 1e-4;

      for (let j = 0; j < capEdges.length; j++) {
        if (used[j]) continue;
        const d = tail.distanceToSquared(capEdges[j][0]);
        if (d < bestDist) {
          bestDist = d;
          foundIdx = j;
        }
      }

      if (foundIdx === -1) break;
      used[foundIdx] = true;
      const nextPt = capEdges[foundIdx][1];
      if (nextPt.distanceToSquared(capPoly[0]) > 1e-8) {
        capPoly.push(nextPt);
      }
    }

    if (capPoly.length >= 3) {
      const e1 = new THREE.Vector3().subVectors(capPoly[1], capPoly[0]);
      const e2 = new THREE.Vector3().subVectors(capPoly[2], capPoly[0]);
      if (e1.cross(e2).dot(planeNormal) < 0) {
        capPoly.reverse();
      }
      nextFaces.push(capPoly);
    }
  }

  return nextFaces;
}

function createBoundingBoxFaces(R) {
  const p = [
    new THREE.Vector3(-R, -R, -R),
    new THREE.Vector3(R, -R, -R),
    new THREE.Vector3(R, R, -R),
    new THREE.Vector3(-R, R, -R),
    new THREE.Vector3(-R, -R, R),
    new THREE.Vector3(R, -R, R),
    new THREE.Vector3(R, R, R),
    new THREE.Vector3(-R, R, R)
  ];

  return [
    [p[4], p[5], p[6], p[7]],
    [p[1], p[0], p[3], p[2]],
    [p[5], p[1], p[2], p[6]],
    [p[0], p[4], p[7], p[3]],
    [p[7], p[6], p[2], p[3]],
    [p[0], p[1], p[5], p[4]]
  ];
}

function analyzeClippedFace(faces, planeNormal, planeOffset) {
  let matchingPoly = null;
  let matchingIndex = -1;
  let bestArea = 0;

  faces.forEach((poly, idx) => {
    if (poly.length < 3) return;
    const onPlane = poly.every(v => Math.abs(planeNormal.dot(v) - planeOffset) <= 1e-3);
    if (!onPlane) return;

    let area = 0;
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const cross = new THREE.Vector3();
    for (let i = 1; i < poly.length - 1; i++) {
      e1.subVectors(poly[i], poly[0]);
      e2.subVectors(poly[i + 1], poly[0]);
      cross.crossVectors(e1, e2);
      area += cross.length() * 0.5;
    }
    if (area > bestArea) {
      bestArea = area;
      matchingPoly = poly;
      matchingIndex = idx;
    }
  });

  if (!matchingPoly) {
    return {
      polyIndex: -1,
      centroid: planeNormal.clone().multiplyScalar(planeOffset),
      inradius: planeOffset * 0.35,
      verts: []
    };
  }

  const centroid = new THREE.Vector3();
  for (const v of matchingPoly) centroid.add(v);
  centroid.divideScalar(matchingPoly.length);

  let inradius = Infinity;
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const crossProd = new THREE.Vector3();
  for (let i = 0; i < matchingPoly.length; i++) {
    const a = matchingPoly[i];
    const b = matchingPoly[(i + 1) % matchingPoly.length];
    ab.subVectors(b, a);
    ac.subVectors(centroid, a);
    const edgeLen = ab.length();
    if (edgeLen > 1e-5) {
      const dist = crossProd.crossVectors(ab, ac).length() / edgeLen;
      if (dist < inradius) inradius = dist;
    }
  }

  return {
    polyIndex: matchingIndex,
    centroid,
    inradius: Number.isFinite(inradius) ? inradius : planeOffset * 0.35,
    verts: matchingPoly
  };
}

export function getDieFaceSpecs(dieType, sizeMm, params) {
  const unitScale = (sizeMm || 22) / 22;
  const isCustom = Boolean(params.useCustomN);
  const customN = Math.max(3, Math.min(100, Math.round(Number(params.customFaces) || 14)));
  const customShape = params.customShape || 'trapezohedron';

  if (isCustom) {
    return buildCustomNFaceSpecs(customN, customShape, sizeMm * 0.5);
  }

  switch (dieType) {
    case 'd4': {
      const s = 1 / Math.sqrt(3);
      const normals = [
        new THREE.Vector3(s, s, s),
        new THREE.Vector3(-s, -s, s),
        new THREE.Vector3(-s, s, -s),
        new THREE.Vector3(s, -s, -s)
      ];
      const apexValues = ['4', '3', '2', '1'];
      return normals.map((n, i) => ({
        normal: n.normalize(),
        dist: 4.25 * unitScale,
        label: apexValues[i],
        isD4VertexRead: true,
        labelScale: 0.72
      }));
    }

    case 'd4-crystal': {
      const specs = [];
      const bodyR = 6.2 * unitScale;
      const halfLen = 11.2 * unitScale;
      const labels = ['1', '4', '2', '3'];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        specs.push({
          normal: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).normalize(),
          dist: bodyR,
          label: labels[i],
          labelScale: 0.68
        });
      }
      const tipTilt = 0.68;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        specs.push({
          normal: new THREE.Vector3(Math.sin(a) * Math.sin(tipTilt), Math.cos(tipTilt), Math.cos(a) * Math.sin(tipTilt)).normalize(),
          dist: halfLen * 0.88,
          label: null
        });
        specs.push({
          normal: new THREE.Vector3(Math.sin(a) * Math.sin(tipTilt), -Math.cos(tipTilt), Math.cos(a) * Math.sin(tipTilt)).normalize(),
          dist: halfLen * 0.88,
          label: null
        });
      }
      return specs;
    }

    case 'd6': {
      const halfCube = 8.0 * unitScale;
      return [
        { normal: new THREE.Vector3(0, 1, 0), dist: halfCube, label: '6', labelScale: 0.64 },
        { normal: new THREE.Vector3(0, -1, 0), dist: halfCube, label: '1', labelScale: 0.64 },
        { normal: new THREE.Vector3(0, 0, 1), dist: halfCube, label: '2', labelScale: 0.64 },
        { normal: new THREE.Vector3(0, 0, -1), dist: halfCube, label: '5', labelScale: 0.64 },
        { normal: new THREE.Vector3(1, 0, 0), dist: halfCube, label: '3', labelScale: 0.64 },
        { normal: new THREE.Vector3(-1, 0, 0), dist: halfCube, label: '4', labelScale: 0.64 }
      ];
    }

    case 'd8': {
      const halfOct = 8.25 * unitScale;
      const dirs = [
        [1, 1, 1], [-1, -1, -1],
        [-1, 1, 1], [1, -1, -1],
        [-1, 1, -1], [1, -1, 1],
        [1, 1, -1], [-1, -1, 1]
      ];
      const labels = ['8', '1', '6', '3', '4', '5', '2', '7'];
      return dirs.map((d, i) => ({
        normal: new THREE.Vector3(d[0], d[1], d[2]).normalize(),
        dist: halfOct,
        label: labels[i],
        labelScale: 0.68
      }));
    }

    case 'd10':
    case 'd100': {
      const halfTrap = 8.5 * unitScale;
      const isPercentile = dieType === 'd100';
      const specs = [];
      const polarAngle = THREE.MathUtils.degToRad(52);
      const sinP = Math.sin(polarAngle);
      const cosP = Math.cos(polarAngle);
      const upperNums = isPercentile ? ['90', '70', '50', '30', '10'] : ['9', '7', '5', '3', '1'];
      const lowerNums = isPercentile ? ['00', '20', '40', '60', '80'] : ['0', '2', '4', '6', '8'];

      for (let i = 0; i < 5; i++) {
        const aTop = (i / 5) * Math.PI * 2;
        specs.push({
          normal: new THREE.Vector3(Math.sin(aTop) * sinP, cosP, Math.cos(aTop) * sinP).normalize(),
          dist: halfTrap,
          label: upperNums[i],
          labelScale: 0.68
        });

        const aBot = aTop + Math.PI;
        specs.push({
          normal: new THREE.Vector3(Math.sin(aBot) * sinP, -cosP, Math.cos(aBot) * sinP).normalize(),
          dist: halfTrap,
          label: lowerNums[i],
          labelScale: 0.68
        });
      }
      return specs;
    }

    case 'd12': {
      const halfDodec = 9.25 * unitScale;
      const phi = GOLDEN_RATIO;
      const raw = [
        [0, 1, phi], [0, -1, -phi],
        [0, -1, phi], [0, 1, -phi],
        [1, phi, 0], [-1, -phi, 0],
        [-1, phi, 0], [1, -phi, 0],
        [phi, 0, 1], [-phi, 0, -1],
        [-phi, 0, 1], [phi, 0, -1]
      ];
      const labels = ['12', '1', '10', '3', '8', '5', '6', '7', '4', '9', '2', '11'];
      return raw.map((v, i) => ({
        normal: new THREE.Vector3(v[0], v[1], v[2]).normalize(),
        dist: halfDodec,
        label: labels[i],
        labelScale: 0.64
      }));
    }

    case 'd20':
    default: {
      const halfIcos = 10.0 * unitScale;
      const phi = GOLDEN_RATIO;
      const a = 1;
      const b = 1 / phi;
      const raw = [
        [0, b, a], [0, -b, -a],
        [0, -b, a], [0, b, -a],
        [b, a, 0], [-b, -a, 0],
        [-b, a, 0], [b, -a, 0],
        [a, 0, b], [-a, 0, -b],
        [-a, 0, b], [a, 0, -b],
        [1, 1, 1], [-1, -1, -1],
        [-1, 1, 1], [1, -1, -1],
        [-1, 1, -1], [1, -1, 1],
        [1, 1, -1], [-1, -1, 1]
      ];
      const labels = [
        '20', '1', '14', '7', '18', '3', '16', '5', '12', '9',
        '10', '11', '8', '13', '6', '15', '4', '17', '2', '19'
      ];
      return raw.map((v, i) => ({
        normal: new THREE.Vector3(v[0], v[1], v[2]).normalize(),
        dist: halfIcos,
        label: labels[i],
        labelScale: 0.68
      }));
    }
  }
}

function buildCustomNFaceSpecs(N, shape, r) {
  const specs = [];

  if (N === 3 || shape === 'barrel') {
    const ringRadius = N === 3 ? r * 0.56 : r * 0.78;
    const halfHeight = r * 0.92;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      specs.push({
        normal: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).normalize(),
        dist: ringRadius,
        label: String(i + 1),
        labelScale: N === 3 ? 0.58 : 0.66
      });
    }
    const capSides = Math.max(6, Math.min(16, N * 2));
    const capTilt = THREE.MathUtils.degToRad(56);
    for (let i = 0; i < capSides; i++) {
      const a = (i / capSides) * Math.PI * 2;
      specs.push({
        normal: new THREE.Vector3(Math.sin(a) * Math.sin(capTilt), Math.cos(capTilt), Math.cos(a) * Math.sin(capTilt)).normalize(),
        dist: halfHeight * 0.85,
        label: null
      });
      specs.push({
        normal: new THREE.Vector3(Math.sin(a) * Math.sin(capTilt), -Math.cos(capTilt), Math.cos(a) * Math.sin(capTilt)).normalize(),
        dist: halfHeight * 0.85,
        label: null
      });
    }
    return specs;
  }

  if (shape === 'trapezohedron') {
    const upperCount = Math.ceil(N / 2);
    const lowerCount = N - upperCount;
    const polarUp = THREE.MathUtils.degToRad(50);
    const polarDown = THREE.MathUtils.degToRad(50);

    for (let i = 0; i < upperCount; i++) {
      const a = (i / upperCount) * Math.PI * 2;
      specs.push({
        normal: new THREE.Vector3(Math.sin(a) * Math.sin(polarUp), Math.cos(polarUp), Math.cos(a) * Math.sin(polarUp)).normalize(),
        dist: r * 0.78,
        label: String(i * 2 + 1),
        labelScale: 0.66
      });
    }
    for (let i = 0; i < lowerCount; i++) {
      const a = ((i + 0.5) / lowerCount) * Math.PI * 2;
      specs.push({
        normal: new THREE.Vector3(Math.sin(a) * Math.sin(polarDown), -Math.cos(polarDown), Math.cos(a) * Math.sin(polarDown)).normalize(),
        dist: r * 0.78,
        label: String((i + 1) * 2),
        labelScale: 0.66
      });
    }
    return specs;
  }

  for (let i = 0; i < N; i++) {
    const y = 1 - (i / Math.max(1, N - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * GOLDEN_RATIO * Math.PI * 2;
    const normal = new THREE.Vector3(
      Math.cos(theta) * radiusAtY,
      y,
      Math.sin(theta) * radiusAtY
    ).normalize();

    specs.push({
      normal,
      dist: r * 0.88,
      label: String(i + 1),
      labelScale: 0.66
    });
  }

  return specs;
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

function getGlyphContours(text, maxBoxDiameterMm, fontStyle, maxSymbol, isMaxFace) {
  let displayStr = text;
  if (isMaxFace && maxSymbol === 'star') displayStr = '★';
  else if (isMaxFace && maxSymbol === 'crown') displayStr = '♛';
  else if (text === '6' || text === '9') displayStr = `${text}.`;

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

  const fontSize = displayStr.length >= 3 ? 76 : (displayStr.length === 2 ? 92 : 106);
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

    if (loop.length >= 4) {
      rawLoops.push(loop);
    }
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
    return simplifyPolyline(mapped, 0.0012);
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

  for (const h of holes) {
    h.parent.holes.push(h.pts);
  }

  outers.forEach(o => {
    if (signedPolygonArea(o.pts) < 0) o.pts.reverse();
    o.holes.forEach(hPts => {
      if (signedPolygonArea(hPts) > 0) hPts.reverse();
    });
  });

  glyphContoursCache.set(cacheKey, outers);
  return outers;
}

/**
 * Welds shared vertices, enforces consistent edge-to-edge manifold winding across every
 * connected shell, and guarantees positive outward signed volume so slicers report
 * 0 open edges and 0 reversed faces.
 */
function mergeBufferGeometries(geos) {
  const positions = [];
  const rawTris = [];
  const vertMap = new Map();

  const addWelded = (x, y, z) => {
    const key = `${Math.round(x * 2000)}_${Math.round(y * 2000)}_${Math.round(z * 2000)}`;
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
  for (const [a, b, c] of rawTris) {
    indices.push(a, b, c);
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setIndex(indices);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Builds a single sharp-cornered die with true physical engraved cavities (`materials.body`)
 * and zero-overlap flush inlays (`materials.number`) seated cleanly at Z = 0.000mm.
 */
export function buildSingleDie(group, materials, dieType, params) {
  const sizeMm = params.dieSize || 22;
  const specs = getDieFaceSpecs(dieType, sizeMm, params);
  const inlayDepth = Math.max(0.65, params.engraveDepth ?? 0.65);
  const fontScale = params.fontScale ?? 1.0;

  // Use generous 4x bounding cube so sharp tips on d4, d8, d10, d%, and d4-crystal never clip
  let faces = createBoundingBoxFaces(sizeMm * 4.0);
  for (const spec of specs) {
    faces = clipConvexPolyhedron(faces, spec.normal, spec.dist);
  }

  const analyzedFaces = specs.map(spec => ({
    spec,
    metrics: analyzeClippedFace(faces, spec.normal, spec.dist)
  }));

  const maxNum = params.useCustomN
    ? Math.max(3, Math.min(100, Math.round(Number(params.customFaces) || 14)))
    : (dieType === 'd100' ? 0 : Number(dieType.replace(/\D/g, '')) || 20);

  const engravedPolyIndices = new Set();
  const bodyParts = [];
  const inlayParts = [];

  for (const { spec, metrics } of analyzedFaces) {
    if (!spec.label || metrics.polyIndex === -1 || metrics.verts.length < 3) continue;

    const isMax = dieType === 'd100'
      ? spec.label === '00'
      : Number(spec.label) === maxNum;

    const safeDiameter = metrics.inradius * 2 * (spec.labelScale || 0.66) * fontScale;

    let rightAxis, localUp;
    if (spec.isD4VertexRead && metrics.verts.length === 3 && !params.useCustomN) {
      localUp = new THREE.Vector3().subVectors(metrics.verts[0], metrics.centroid).normalize();
      rightAxis = new THREE.Vector3().crossVectors(localUp, spec.normal).normalize();
      localUp = new THREE.Vector3().crossVectors(spec.normal, rightAxis).normalize();
    } else {
      const upRef = Math.abs(spec.normal.y) > 0.95
        ? new THREE.Vector3(0, 0, -1)
        : new THREE.Vector3(0, 1, 0);
      rightAxis = new THREE.Vector3().crossVectors(upRef, spec.normal).normalize();
      localUp = new THREE.Vector3().crossVectors(spec.normal, rightAxis).normalize();
    }

    const faceMatrix = new THREE.Matrix4().makeBasis(rightAxis, localUp, spec.normal);
    faceMatrix.setPosition(metrics.centroid);
    const invFaceMatrix = faceMatrix.clone().invert();

    const outer2D = metrics.verts.map(v => {
      const localV = v.clone().applyMatrix4(invFaceMatrix);
      return new THREE.Vector2(localV.x, localV.y);
    });
    if (signedPolygonArea(outer2D) < 0) outer2D.reverse();

    const faceShape = new THREE.Shape(outer2D);
    const glyphPlacements = [];

    if (spec.isD4VertexRead && metrics.verts.length === 3 && !params.useCustomN) {
      const apexTargets = analyzedFaces
        .filter(f => f.spec.isD4VertexRead)
        .map(f => ({
          apexDir: f.spec.normal.clone().negate(),
          value: f.spec.label
        }));

      const cornerScale = safeDiameter * 0.68;
      metrics.verts.forEach(vtx => {
        const vDir = vtx.clone().normalize();
        let bestApex = apexTargets[0];
        let bestDot = -Infinity;
        for (const target of apexTargets) {
          const d = vDir.dot(target.apexDir);
          if (d > bestDot) {
            bestDot = d;
            bestApex = target;
          }
        }

        const cornerText = bestApex.value;
        const contours = getGlyphContours(
          cornerText,
          cornerScale,
          params.fontStyle || 'classic',
          params.maxSymbol || 'number',
          Number(cornerText) === 4
        );

        const posOnFace = metrics.centroid.clone().lerp(vtx, 0.54).applyMatrix4(invFaceMatrix);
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
        spec.label,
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

    if (glyphPlacements.length === 0) continue;
    engravedPolyIndices.add(metrics.polyIndex);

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
        const cwHole = hPts.slice().reverse();
        floorShape.holes.push(new THREE.Path(cwHole));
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
    bodyParts.push(perforatedFaceGeo);

    // Keep inlay strictly flush at Z = 0.000mm so bottom layer sits 100% flat on the print bed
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

  const unengravedFaces = faces.filter((_, idx) => !engravedPolyIndices.has(idx));
  if (unengravedFaces.length > 0) {
    const baseVerts = [];
    const baseIndices = [];
    for (const poly of unengravedFaces) {
      if (poly.length < 3) continue;
      const start = baseVerts.length / 3;
      for (const v of poly) baseVerts.push(v.x, v.y, v.z);
      for (let i = 1; i < poly.length - 1; i++) {
        baseIndices.push(start, start + i, start + i + 1);
      }
    }
    const baseGeo = new THREE.BufferGeometry();
    baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(baseVerts, 3));
    baseGeo.setIndex(baseIndices);
    bodyParts.push(baseGeo);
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

  if (specs.length > 0) {
    const downDir = new THREE.Vector3(0, -1, 0);
    const bedQuat = new THREE.Quaternion().setFromUnitVectors(specs[0].normal, downDir);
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
