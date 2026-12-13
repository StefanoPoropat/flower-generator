const GOLDEN_ANGLE_RAD = THREE.MathUtils.degToRad(137.5);
const SNAP_PEG_HEIGHT_MM = 4.5;
const SNAP_PEG_RADIUS_MM = 2.05;
const SOCKET_CLEARANCE_RADIUS_MM = 2.2;
const HEAD_SOCKET_HEIGHT_MM = 5.2;

export function solidifySurface(surface, thickness) {
    const segX = surface.parameters.widthSegments;
    const segY = surface.parameters.heightSegments;
    const rowStride = segX + 1;
    const vertexCount = surface.attributes.position.count;
    const positions = surface.attributes.position;
    const normals = surface.attributes.normal;
    const solidVertices = new Float32Array(vertexCount * 6);

    for (let i = 0; i < vertexCount; i++) {
        const px = positions.getX(i);
        const py = positions.getY(i);
        const pz = positions.getZ(i);

        const normalizedLength = Math.floor(i / rowStride) / segY;
        const edgeTaper = 0.45 + 0.55 * Math.sin(normalizedLength * Math.PI);
        const halfThickness = (thickness / 2) * edgeTaper;

        const offsetX = normals.getX(i) * halfThickness;
        const offsetY = normals.getY(i) * halfThickness;
        const offsetZ = normals.getZ(i) * halfThickness;

        solidVertices[i * 3] = px + offsetX;
        solidVertices[i * 3 + 1] = py + offsetY;
        solidVertices[i * 3 + 2] = pz + offsetZ;

        solidVertices[(i + vertexCount) * 3] = px - offsetX;
        solidVertices[(i + vertexCount) * 3 + 1] = py - offsetY;
        solidVertices[(i + vertexCount) * 3 + 2] = pz - offsetZ;
    }

    const indices = [...surface.index.array];

    for (let i = 0; i < surface.index.array.length; i += 3) {
        indices.push(
            surface.index.array[i] + vertexCount,
            surface.index.array[i + 2] + vertexCount,
            surface.index.array[i + 1] + vertexCount
        );
    }

    const stitchQuad = (p1, p2, p3, p4) => indices.push(p1, p2, p4, p2, p3, p4);

    for (let x = 0; x < segX; x++) {
        stitchQuad(x, x + 1, x + 1 + vertexCount, x + vertexCount);
        const bottomRow = segY * rowStride;
        stitchQuad(bottomRow + x + 1, bottomRow + x, bottomRow + x + vertexCount, bottomRow + x + 1 + vertexCount);
    }

    for (let y = 0; y < segY; y++) {
        const left = y * rowStride;
        const nextLeft = (y + 1) * rowStride;
        const right = left + segX;
        const nextRight = nextLeft + segX;

        stitchQuad(nextLeft, left, left + vertexCount, nextLeft + vertexCount);
        stitchQuad(right, nextRight, nextRight + vertexCount, right + vertexCount);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(solidVertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export function createSolidPetalGeometry(params) {
    const segX = 14;
    const segY = 20;
    const plane = new THREE.PlaneGeometry(params.petalWidth, params.petalLength, segX, segY);
    plane.translate(0, params.petalLength / 2, 0);
    const pos = plane.attributes.position;

    for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i);
        let y = pos.getY(i);

        const normalizedLength = Math.max(0, Math.min(1, y / params.petalLength));
        const normalizedWidth = Math.max(-1, Math.min(1, x / (params.petalWidth / 2)));

        let widthProfile = 0.12 + 0.88 * Math.sin(Math.pow(normalizedLength, 0.7) * Math.PI);
        if (params.tipStyle === 'pointed') {
            widthProfile = 0.10 + 0.90 * Math.sin(normalizedLength * Math.PI) * (1 - 0.55 * Math.pow(normalizedLength, 2));
        } else if (params.tipStyle === 'serrated') {
            widthProfile *= 1 + 0.14 * Math.sin(normalizedLength * 38);
        }
        x *= widthProfile;

        if (params.tipStyle === 'heart' && normalizedLength > 0.72) {
            const centerProximity = 1 - Math.min(1, Math.abs(normalizedWidth) * 1.4);
            const tipProgress = (normalizedLength - 0.72) / 0.28;
            y -= centerProximity * tipProgress * (params.petalLength * 0.16);
        }

        const cuppingDepth = Math.pow(normalizedWidth, 2) * params.cupping * params.petalWidth * widthProfile;
        const tipCurlDepth = -Math.pow(normalizedLength, 2.2) * params.curl * params.petalLength;
        const edgeRuffleDepth = Math.sin(normalizedLength * 14) * Math.pow(Math.abs(normalizedWidth), 1.5) * params.ruffle * 4;
        const z = cuppingDepth + tipCurlDepth + edgeRuffleDepth;

        const twistAngle = normalizedLength * params.twist * 1.2;
        const twistedX = x * Math.cos(twistAngle) - z * Math.sin(twistAngle);
        const twistedZ = x * Math.sin(twistAngle) + z * Math.cos(twistAngle);

        pos.setXYZ(i, twistedX, y, twistedZ);
    }

    plane.computeVertexNormals();
    return solidifySurface(plane, params.thickness);
}

function capTubeEnds(tubeGeo, curve, radialSegs) {
    const pos = tubeGeo.attributes.position;
    const indices = Array.from(tubeGeo.index.array);
    const vertices = Array.from(pos.array);

    const startPt = curve.getPointAt(0);
    const startCenterIdx = vertices.length / 3;
    vertices.push(startPt.x, startPt.y, startPt.z);

    const endPt = curve.getPointAt(1);
    const endCenterIdx = vertices.length / 3;
    vertices.push(endPt.x, endPt.y, endPt.z);

    const lastRingOffset = (pos.count / (radialSegs + 1) - 1) * (radialSegs + 1);
    for (let j = 0; j < radialSegs; j++) {
        indices.push(startCenterIdx, j, j + 1);
        indices.push(endCenterIdx, lastRingOffset + j + 1, lastRingOffset + j);
    }

    tubeGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    tubeGeo.setIndex(indices);
    tubeGeo.computeVertexNormals();
}

export function buildFlowerCenter(group, centerMaterial, params) {
    if (params.centerStyle === 'none') return;

    const baseY = params.thickness * 1.8;

    if (params.centerStyle === 'seeds') {
        const domeProfile = [];
        const steps = 12;
        const maxTheta = Math.PI * 0.55;
        const bottomY = params.centerSize * Math.cos(maxTheta) * 0.55;

        domeProfile.push(new THREE.Vector2(0, bottomY));
        for (let s = steps; s >= 0; s--) {
            const theta = (s / steps) * maxTheta;
            domeProfile.push(new THREE.Vector2(
                params.centerSize * Math.sin(theta),
                params.centerSize * Math.cos(theta) * 0.55
            ));
        }

        const domeMesh = new THREE.Mesh(new THREE.LatheGeometry(domeProfile, 28), centerMaterial);
        domeMesh.position.y = baseY;
        group.add(domeMesh);

        const seedGeo = new THREE.SphereGeometry(0.72, 12, 8);
        for (let i = 0; i < params.stamenCount; i++) {
            const fraction = i / params.stamenCount;
            const radius = Math.sqrt(fraction) * (params.centerSize * 0.88);
            const angle = i * GOLDEN_ANGLE_RAD;
            const heightOffset = Math.cos(fraction * Math.PI * 0.5) * (params.centerSize * 0.52);

            const seedMesh = new THREE.Mesh(seedGeo, centerMaterial);
            seedMesh.position.set(Math.sin(angle) * radius, baseY + heightOffset, Math.cos(angle) * radius);
            group.add(seedMesh);
        }
    } else if (params.centerStyle === 'stamens') {
        const coreGeo = new THREE.CylinderGeometry(params.centerSize * 0.45, params.centerSize * 0.55, 2.2, 20);
        coreGeo.translate(0, baseY + 1.1, 0);
        group.add(new THREE.Mesh(coreGeo, centerMaterial));

        const stalkHeight = params.petalLength * 0.42;
        const stalkGeo = new THREE.CylinderGeometry(0.42, 0.55, stalkHeight, 10);
        stalkGeo.translate(0, stalkHeight / 2, 0);

        const antherGeo = new THREE.SphereGeometry(0.95, 12, 8);
        antherGeo.scale(1.3, 0.75, 0.9);

        for (let i = 0; i < params.stamenCount; i++) {
            const angle = (i / params.stamenCount) * Math.PI * 2;
            const ringRadius = params.centerSize * (0.35 + (i % 2) * 0.35);
            const outwardTilt = 0.25 + (i % 3) * 0.15;

            const stamenHolder = new THREE.Group();
            stamenHolder.position.set(Math.sin(angle) * ringRadius, baseY + 1.5, Math.cos(angle) * ringRadius);
            stamenHolder.rotation.order = 'YXZ';
            stamenHolder.rotation.y = angle;
            stamenHolder.rotation.x = outwardTilt;

            const stalkMesh = new THREE.Mesh(stalkGeo, centerMaterial);
            const antherMesh = new THREE.Mesh(antherGeo, centerMaterial);
            antherMesh.position.y = stalkHeight;

            stamenHolder.add(stalkMesh, antherMesh);
            group.add(stamenHolder);
        }
    }
}

export function buildFlowerHead(group, materials, params) {
    const petalGeo = createSolidPetalGeometry(params);
    const needsSocketHole = params.useConnectors && !params.showStem;

    const cupProfile = needsSocketHole ? [
        new THREE.Vector2(0, HEAD_SOCKET_HEIGHT_MM - 4.6),
        new THREE.Vector2(SOCKET_CLEARANCE_RADIUS_MM, HEAD_SOCKET_HEIGHT_MM - 4.6),
        new THREE.Vector2(SOCKET_CLEARANCE_RADIUS_MM, 0),
        new THREE.Vector2(3.4, 0),
        new THREE.Vector2(5.4, HEAD_SOCKET_HEIGHT_MM * 0.55),
        new THREE.Vector2(6.2, HEAD_SOCKET_HEIGHT_MM),
        new THREE.Vector2(0, HEAD_SOCKET_HEIGHT_MM)
    ] : [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(3.4, 0),
        new THREE.Vector2(5.4, HEAD_SOCKET_HEIGHT_MM * 0.55),
        new THREE.Vector2(6.2, HEAD_SOCKET_HEIGHT_MM),
        new THREE.Vector2(0, HEAD_SOCKET_HEIGHT_MM)
    ];

    group.add(new THREE.Mesh(new THREE.LatheGeometry(cupProfile, 36), materials.stem));

    const petalBaseY = HEAD_SOCKET_HEIGHT_MM - 0.4;
    const spiralStepRad = THREE.MathUtils.degToRad(params.spiralAngle);

    for (let i = 0; i < params.petalCount; i++) {
        const fraction = i / params.petalCount;
        const petalMesh = new THREE.Mesh(petalGeo, materials.petal);
        const theta = i * spiralStepRad;
        const tiltAngle = THREE.MathUtils.degToRad(15 + fraction * params.spreadAngle);
        const scaleFactor = 0.45 + fraction * 0.55;
        const radialOffset = fraction * 3.2;

        petalMesh.position.set(Math.sin(theta) * radialOffset, petalBaseY, Math.cos(theta) * radialOffset);
        petalMesh.rotation.order = 'YXZ';
        petalMesh.rotation.y = theta;
        petalMesh.rotation.x = tiltAngle;
        petalMesh.scale.setScalar(scaleFactor);
        group.add(petalMesh);
    }

    const centerGroup = new THREE.Group();
    centerGroup.position.y = petalBaseY;
    buildFlowerCenter(centerGroup, materials.center, params);
    group.add(centerGroup);
}

function createHookedPrickleGeometry() {
    const radialSegs = 12;
    const heightSegs = 10;
    const prickleGeo = new THREE.CylinderGeometry(0.18, 1.15, 3.8, radialSegs, heightSegs, false);
    prickleGeo.translate(0, 1.9, 0);

    const pos = prickleGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        let px = pos.getX(i);
        const py = pos.getY(i);
        let pz = pos.getZ(i);

        const progress = Math.max(0, Math.min(1, py / 3.8));
        const baseFlange = 1 + 0.65 * Math.pow(1 - progress, 2);
        px *= 0.72;
        pz *= baseFlange;

        const hookCurve = Math.pow(progress, 2.1) * 1.9;
        pos.setXYZ(i, px, py - hookCurve * 0.35, pz - hookCurve);
    }

    prickleGeo.computeVertexNormals();
    prickleGeo.rotateX(THREE.MathUtils.degToRad(88));
    return prickleGeo;
}

function createTaperedPetioleGeometry(petioleLen, baseRadius = 1.0, tipRadius = 0.65) {
    const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 2.0, petioleLen * 0.42),
        new THREE.Vector3(0, 2.3, petioleLen * 0.78),
        new THREE.Vector3(0, 1.7, petioleLen)
    ]);

    const tubularSegs = 16;
    const radialSegs = 10;
    const petioleGeo = new THREE.TubeGeometry(curve, tubularSegs, 1.0, radialSegs, false);
    const pos = petioleGeo.attributes.position;
    const centerPt = new THREE.Vector3();

    for (let i = 0; i <= tubularSegs; i++) {
        const t = i / tubularSegs;
        curve.getPointAt(t, centerPt);

        const baseFlare = (baseRadius - tipRadius) * Math.pow(1 - t, 2.2);
        const tipPad = t > 0.88 ? 0.18 * Math.sin(((t - 0.88) / 0.12) * Math.PI) : 0;
        const radiusScale = tipRadius + baseFlare + tipPad;

        for (let j = 0; j <= radialSegs; j++) {
            const idx = i * (radialSegs + 1) + j;
            if (j === radialSegs) {
                const seamIdx = i * (radialSegs + 1);
                pos.setXYZ(idx, pos.getX(seamIdx), pos.getY(seamIdx), pos.getZ(seamIdx));
                continue;
            }

            const angle = (j / radialSegs) * Math.PI * 2;
            const topGroove = Math.sin(angle) > 0.5 ? 0.85 : 1.0;

            const vx = (pos.getX(idx) - centerPt.x) * radiusScale + centerPt.x;
            const vy = (pos.getY(idx) - centerPt.y) * radiusScale * topGroove + centerPt.y;
            const vz = (pos.getZ(idx) - centerPt.z) * radiusScale + centerPt.z;
            pos.setXYZ(idx, vx, vy, vz);
        }
    }

    petioleGeo.computeVertexNormals();
    capTubeEnds(petioleGeo, curve, radialSegs);
    return { geometry: petioleGeo, curve };
}

function angularDistance(a, b) {
    const twoPi = Math.PI * 2;
    return Math.abs((((a - b) % twoPi) + twoPi + Math.PI) % twoPi - Math.PI);
}

function getBudZoneBounds(params, maxAllowedT = 0.82) {
    const outerTiltRad = THREE.MathUtils.degToRad(15 + params.spreadAngle);
    const canopyRadius = params.showHead
        ? Math.sin(outerTiltRad) * params.petalLength + 4.5
        : 6;
    const canopyDrop = params.showHead
        ? Math.max(0, -Math.cos(outerTiltRad) * params.petalLength) + Math.max(0, params.curl * params.petalLength * 0.35)
        : 0;

    const spreadRad = THREE.MathUtils.degToRad(params.branchAngle ?? 42);
    const baseReach = Math.max(15, canopyRadius * 0.65);
    const branchRise = Math.cos(spreadRad) * (baseReach / Math.max(0.35, Math.sin(spreadRad)));

    const budHeightAllowance = Math.min(18, params.petalLength * 0.58) + 6;
    const minDropMm = params.showHead
        ? Math.max(18, canopyDrop + branchRise + budHeightAllowance * 0.65)
        : 12;

    const heightShift = (params.branchHeight || 0) * maxAllowedT;
    const safeMax = Math.max(0.26, maxAllowedT - 0.04);
    const startT = Math.max(0.14, Math.min(safeMax - 0.12, (minDropMm / params.stemLength) + heightShift));
    const endT = Math.max(startT + 0.08, Math.min(safeMax, startT + 0.24));

    return { startT, endT, canopyRadius };
}

function buildSecondaryBuds(group, materials, stemCurve, params, seed, occupiedNodes, maxAllowedT) {
    const budCount = params.sideBuds || 0;
    if (budCount <= 0) return;

    const branchRotOffset = THREE.MathUtils.degToRad(params.branchRotation || 0);
    const spreadDeg = params.branchAngle ?? 42;
    const spreadRad = THREE.MathUtils.degToRad(spreadDeg);
    const { startT, endT, canopyRadius } = getBudZoneBounds(params, maxAllowedT);

    const budCupProfile = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(2.1, 0),
        new THREE.Vector2(3.4, 2.5),
        new THREE.Vector2(3.6, 4.2),
        new THREE.Vector2(0, 4.2)
    ];
    const budCupGeo = new THREE.LatheGeometry(budCupProfile, 24);

    const budParams = {
        ...params,
        petalLength: Math.min(17, params.petalLength * 0.52),
        petalWidth: Math.min(9.5, params.petalWidth * 0.6),
        cupping: Math.max(0.55, params.cupping),
        curl: -0.25,
        ruffle: 0.05
    };
    const budPetalGeo = createSolidPetalGeometry(budParams);

    const sepalLen = budParams.petalLength * 0.88;
    const sepalPlane = new THREE.PlaneGeometry(3.2, sepalLen, 6, 10);
    sepalPlane.translate(0, sepalLen / 2, 0);
    const sPos = sepalPlane.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
        let sx = sPos.getX(i);
        const sy = sPos.getY(i);
        const normL = Math.max(0, Math.min(1, sy / sepalLen));
        const normW = Math.max(-1, Math.min(1, sx / 1.6));
        const taper = 0.12 + 0.88 * Math.sin(normL * Math.PI) * (1 - 0.55 * Math.pow(normL, 2));
        sx *= taper;
        const cup = Math.pow(normW, 2) * 1.4 * taper;
        const tipFlare = normL > 0.7 ? -Math.pow((normL - 0.7) / 0.3, 2) * 2.2 : 0;
        sPos.setXYZ(i, sx, sy, cup + tipFlare);
    }
    sepalPlane.computeVertexNormals();
    const budSepalGeo = solidifySurface(sepalPlane, Math.max(1.0, params.thickness));

    const attachPt = new THREE.Vector3();

    for (let i = 0; i < budCount; i++) {
        const tHeight = budCount === 1
            ? (startT + endT) * 0.5
            : startT + (i / (budCount - 1)) * (endT - startT);

        stemCurve.getPointAt(tHeight, attachPt);

        let branchAngle = params.isOuterBouquetStem
            ? ((i - (budCount - 1) / 2) * 0.72) + Math.sin(branchRotOffset) * 0.35
            : i * GOLDEN_ANGLE_RAD + seed * 2.4 + 1.15 + branchRotOffset;

        for (let attempt = 0; attempt < 12; attempt++) {
            const collides = occupiedNodes.some(node =>
                Math.abs(node.t - tHeight) < 0.12 && angularDistance(node.angle, branchAngle) < 0.75
            );
            if (!collides) break;
            branchAngle += params.isOuterBouquetStem ? 0.22 : 0.52;
        }

        occupiedNodes.push({ t: tHeight, angle: branchAngle, type: 'bud' });

        const minOutwardReach = params.showHead ? Math.max(15, canopyRadius * 0.62) : 15;
        const shootTotalLen = Math.max(21 + (i % 2) * 3, minOutwardReach / Math.max(0.35, Math.sin(spreadRad)));
        const branchReach = Math.sin(spreadRad) * shootTotalLen;
        const branchRise = Math.cos(spreadRad) * shootTotalLen;

        const shootCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, branchRise * 0.52, branchReach * 0.48),
            new THREE.Vector3(0, branchRise, branchReach)
        ]);

        const shootTubular = 18;
        const shootRadial = 12;
        const shootGeo = new THREE.TubeGeometry(shootCurve, shootTubular, 1.35, shootRadial, false);
        const pos = shootGeo.attributes.position;
        const cPt = new THREE.Vector3();

        for (let u = 0; u <= shootTubular; u++) {
            const t = u / shootTubular;
            shootCurve.getPointAt(t, cPt);
            const scale = 1.15 - 0.32 * t + (t > 0.85 ? 0.25 * Math.sin(((t - 0.85) / 0.15) * Math.PI) : 0);
            for (let v = 0; v <= shootRadial; v++) {
                const idx = u * (shootRadial + 1) + v;
                if (v === shootRadial) {
                    const seam = u * (shootRadial + 1);
                    pos.setXYZ(idx, pos.getX(seam), pos.getY(seam), pos.getZ(seam));
                    continue;
                }
                pos.setXYZ(
                    idx,
                    (pos.getX(idx) - cPt.x) * scale + cPt.x,
                    (pos.getY(idx) - cPt.y) * scale + cPt.y,
                    (pos.getZ(idx) - cPt.z) * scale + cPt.z
                );
            }
        }
        shootGeo.computeVertexNormals();
        capTubeEnds(shootGeo, shootCurve, shootRadial);

        const branchHolder = new THREE.Group();
        branchHolder.position.copy(attachPt);
        branchHolder.rotation.y = branchAngle;
        branchHolder.add(new THREE.Mesh(shootGeo, materials.stem));

        const budHead = new THREE.Group();
        budHead.position.set(0, branchRise - 0.3, branchReach);
        budHead.rotation.x = THREE.MathUtils.degToRad(spreadDeg * 0.58);

        budHead.add(new THREE.Mesh(budCupGeo, materials.stem));

        for (let p = 0; p < 6; p++) {
            const pMesh = new THREE.Mesh(budPetalGeo, materials.petal);
            pMesh.position.y = 3.8;
            pMesh.rotation.order = 'YXZ';
            pMesh.rotation.y = p * GOLDEN_ANGLE_RAD;
            pMesh.rotation.x = THREE.MathUtils.degToRad(6 + p * 2.5);
            pMesh.scale.setScalar(0.75 + (p / 6) * 0.25);
            budHead.add(pMesh);
        }

        for (let s = 0; s < 4; s++) {
            const sMesh = new THREE.Mesh(budSepalGeo, materials.stem);
            const sAngle = (s / 4) * Math.PI * 2;
            sMesh.position.set(Math.sin(sAngle) * 2.4, 3.6, Math.cos(sAngle) * 2.4);
            sMesh.rotation.order = 'YXZ';
            sMesh.rotation.y = sAngle;
            sMesh.rotation.x = THREE.MathUtils.degToRad(16);
            budHead.add(sMesh);
        }

        branchHolder.add(budHead);
        group.add(branchHolder);
    }
}

export function buildStemAndLeaves(group, materials, params) {
    const stemMaterial = materials.stem;
    const seed = params.stemSeed || 1.2;
    const barkLevel = params.barkRoughness || 0;
    const barkDepth = params.barkDepth ?? 1.0;

    const rimClearanceMm = params.potRimClearanceMm > 0 ? params.potRimClearanceMm + 5.0 : 0;
    const maxAllowedT = rimClearanceMm > 0
        ? Math.max(0.24, 1.0 - (rimClearanceMm / params.stemLength))
        : 0.94;

    const occupiedNodes = [];

    if (params.useConnectors && !params.showHead) {
        const topPegGeo = new THREE.CylinderGeometry(SNAP_PEG_RADIUS_MM * 0.92, SNAP_PEG_RADIUS_MM, SNAP_PEG_HEIGHT_MM, 24);
        topPegGeo.translate(0, SNAP_PEG_HEIGHT_MM / 2, 0);
        group.add(new THREE.Mesh(topPegGeo, stemMaterial));
    }

    const receptacleProfile = [
        new THREE.Vector2(0, -4.5),
        new THREE.Vector2(2.3 + barkLevel * 0.35, -4.5),
        new THREE.Vector2(2.7 + barkLevel * 0.3, -2.6),
        new THREE.Vector2(4.1, -1.1),
        new THREE.Vector2(3.8, 0.0),
        new THREE.Vector2(0, 0.0)
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(receptacleProfile, 24), stemMaterial));

    if (params.sepalCount > 0) {
        const sepalLen = Math.min(18, params.petalLength * 0.55);
        const sepalWidth = 4.8;
        const sepalPlane = new THREE.PlaneGeometry(sepalWidth, sepalLen, 8, 12);
        sepalPlane.translate(0, sepalLen / 2, 0);
        const pos = sepalPlane.attributes.position;

        for (let i = 0; i < pos.count; i++) {
            let sx = pos.getX(i);
            const sy = pos.getY(i);
            const normalizedLength = Math.max(0, Math.min(1, sy / sepalLen));
            const normalizedWidth = Math.max(-1, Math.min(1, sx / (sepalWidth / 2)));

            const taper = 0.12 + 0.88 * Math.sin(normalizedLength * Math.PI) * (1 - 0.65 * Math.pow(normalizedLength, 2));
            sx *= taper;

            const droop = -Math.pow(normalizedLength, 1.9) * (sepalLen * 0.35);
            const cup = Math.pow(normalizedWidth, 2) * 1.2 * taper;
            pos.setXYZ(i, sx, sy, droop + cup);
        }

        sepalPlane.computeVertexNormals();
        const solidSepalGeo = solidifySurface(sepalPlane, Math.max(1.1, params.thickness));

        for (let i = 0; i < params.sepalCount; i++) {
            const sepalMesh = new THREE.Mesh(solidSepalGeo, stemMaterial);
            const angle = (i / params.sepalCount) * Math.PI * 2 + seed * 0.5;
            sepalMesh.position.set(Math.sin(angle) * 3.1, -0.7, Math.cos(angle) * 3.1);
            sepalMesh.rotation.order = 'YXZ';
            sepalMesh.rotation.y = angle;
            sepalMesh.rotation.x = THREE.MathUtils.degToRad(82);
            group.add(sepalMesh);
        }
    }

    const bouquetBendScale = (params.bouquetCount || 1) > 1 ? 0.3 : 1.0;
    const bend = params.stemBend * bouquetBendScale;
    const dir1 = seed * 2.1;
    const dir2 = seed * 3.7 + 1.8;

    const visibleSpanT = maxAllowedT;
    const leafHeightShift = (params.leafHeight || 0) * visibleSpanT;
    const rawStartT = visibleSpanT * 0.22 + leafHeightShift;
    const rawEndT = visibleSpanT * 0.84 + leafHeightShift;

    const leafStartT = Math.max(0.14, Math.min(visibleSpanT - 0.08, rawStartT));
    const leafEndT = Math.max(leafStartT + 0.06, Math.min(visibleSpanT, rawEndT));

    const nodeHeights = Array.from({ length: params.leafCount }, (_, k) =>
        params.leafCount === 1
            ? (leafStartT + leafEndT) * 0.5
            : leafStartT + (k / (params.leafCount - 1)) * (leafEndT - leafStartT)
    );

    const controlPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(
            Math.cos(dir1 + 0.4) * bend * 0.45,
            -params.stemLength * 0.14,
            Math.sin(dir1 + 0.4) * bend * 0.45
        ),
        new THREE.Vector3(
            Math.cos(dir1) * bend,
            -params.stemLength * 0.38,
            Math.sin(dir1) * bend
        ),
        new THREE.Vector3(
            Math.cos(dir2) * bend * 0.9,
            -params.stemLength * 0.65,
            Math.sin(dir2) * bend * 0.9
        ),
        new THREE.Vector3(
            Math.cos(dir2 - 0.5) * bend * 0.35,
            -params.stemLength * 0.86,
            Math.sin(dir2 - 0.5) * bend * 0.35
        ),
        new THREE.Vector3(0, -params.stemLength, 0)
    ];

    const stemCurve = new THREE.CatmullRomCurve3(controlPts, false, 'centripetal', 0.5);

    const tubularSegs = barkLevel > 0.05 ? 104 : 56;
    const radialSegs = barkLevel > 0.05 ? 36 : 20;
    const bouquetRadiusScale = (params.bouquetCount || 1) > 1 ? 0.8 : 1.0;
    const baseRadius = (2.35 + barkLevel * 0.55) * bouquetRadiusScale;
    const stemGeo = new THREE.TubeGeometry(stemCurve, tubularSegs, baseRadius, radialSegs, false);

    const leafRotOffset = THREE.MathUtils.degToRad(params.leafRotation || 0);
    const posAttr = stemGeo.attributes.position;
    const centerPt = new THREE.Vector3();

    for (let i = 0; i <= tubularSegs; i++) {
        const t = i / tubularSegs;
        stemCurve.getPointAt(t, centerPt);

        const basalFlare = t > 0.86 ? (0.18 + barkLevel * 0.16) * Math.pow((t - 0.86) / 0.14, 2) : 0;
        let radiusProfile = 0.82 + 0.25 * t + basalFlare;

        const leafDirections = [];
        nodeHeights.forEach((nodeT, idx) => {
            if (nodeT > maxAllowedT) return;
            const dist = Math.abs(t - nodeT);
            if (dist < 0.055) {
                const bulge = Math.cos((dist / 0.055) * Math.PI * 0.5);
                radiusProfile += 0.18 * bulge;
                leafDirections.push({
                    angle: idx * GOLDEN_ANGLE_RAD + seed * 1.3 + leafRotOffset,
                    weight: bulge
                });
            }
        });

        for (let j = 0; j <= radialSegs; j++) {
            const idx = i * (radialSegs + 1) + j;
            if (j === radialSegs) {
                const seamStartIdx = i * (radialSegs + 1);
                posAttr.setXYZ(idx, posAttr.getX(seamStartIdx), posAttr.getY(seamStartIdx), posAttr.getZ(seamStartIdx));
                continue;
            }

            const angle = (j / radialSegs) * Math.PI * 2;
            const smoothStriations = 1 + 0.04 * Math.cos(angle * 9) + 0.02 * Math.sin(t * 28 + angle * 4);
            let barkModulation = 1.0;

            if (barkLevel > 0) {
                const spiralTwist = angle + t * 2.2;
                const primaryFurrows = Math.sin(spiralTwist * 11 + Math.sin(t * 18) * 1.4);
                const secondaryRidges = Math.cos(spiralTwist * 23 - t * 34);
                const barkKnots = Math.sin(t * 62 + Math.cos(angle * 3) * 2.0) * Math.cos(angle * 5);

                const rawBark = primaryFurrows * 0.085 + secondaryRidges * 0.04 + barkKnots * 0.035;
                barkModulation = 1 + rawBark * barkLevel * barkDepth;
            }

            let nodeBias = 1.0;
            leafDirections.forEach(dir => {
                nodeBias += 0.08 * dir.weight * Math.max(0, Math.cos(angle - dir.angle));
            });

            const finalScale = radiusProfile * smoothStriations * barkModulation * nodeBias;
            const vx = (posAttr.getX(idx) - centerPt.x) * finalScale + centerPt.x;
            const vz = (posAttr.getZ(idx) - centerPt.z) * finalScale + centerPt.z;
            posAttr.setXYZ(idx, vx, posAttr.getY(idx), vz);
        }
    }

    stemGeo.computeVertexNormals();
    capTubeEnds(stemGeo, stemCurve, radialSegs);
    group.add(new THREE.Mesh(stemGeo, stemMaterial));

    if (params.leafCount > 0) {
        buildFoliage(group, stemMaterial, stemCurve, nodeHeights, params, seed, occupiedNodes, maxAllowedT);
    }

    buildSecondaryBuds(group, materials, stemCurve, params, seed, occupiedNodes, maxAllowedT);

    if (params.thornCount > 0) {
        const prickleGeo = createHookedPrickleGeometry();
        const pricklePt = new THREE.Vector3();
        const thornRotOffset = THREE.MathUtils.degToRad(params.thornRotation || 0);

        for (let i = 0; i < params.thornCount; i++) {
            let t = 0.12 + ((i + 0.5) / params.thornCount) * (maxAllowedT - 0.14);
            if (t > maxAllowedT) continue;

            let rotY = params.isOuterBouquetStem
                ? ((i % 2 === 0 ? 1 : -1) * 0.65) + Math.sin(thornRotOffset) * 0.35
                : i * GOLDEN_ANGLE_RAD + seed + thornRotOffset;

            for (let attempt = 0; attempt < 12; attempt++) {
                const hitsNode = occupiedNodes.some(node =>
                    Math.abs(node.t - t) < 0.085 && angularDistance(node.angle, rotY) < 0.8
                );
                if (!hitsNode) break;
                t = Math.min(maxAllowedT, Math.max(0.11, t + 0.036));
                rotY += params.isOuterBouquetStem ? 0.25 : 0.85;
            }

            stemCurve.getPointAt(t, pricklePt);
            const prickleMesh = new THREE.Mesh(prickleGeo, stemMaterial);
            const stemRadiusAtT = baseRadius * (0.82 + 0.25 * t);

            prickleMesh.position.set(
                pricklePt.x + Math.sin(rotY) * (stemRadiusAtT * 0.85),
                pricklePt.y,
                pricklePt.z + Math.cos(rotY) * (stemRadiusAtT * 0.85)
            );
            prickleMesh.rotation.y = rotY;
            prickleMesh.scale.setScalar(0.85 + ((i % 3) * 0.12));
            group.add(prickleMesh);
        }
    }

    if (params.useConnectors && !params.showPot) {
        const botPegGeo = new THREE.CylinderGeometry(SNAP_PEG_RADIUS_MM, SNAP_PEG_RADIUS_MM * 0.92, SNAP_PEG_HEIGHT_MM, 24);
        botPegGeo.translate(0, -params.stemLength - SNAP_PEG_HEIGHT_MM / 2, 0);
        group.add(new THREE.Mesh(botPegGeo, stemMaterial));
    } else {
        const baseFootRadius = (2.85 + barkLevel * 0.7) * bouquetRadiusScale;
        const flatEndGeo = new THREE.CylinderGeometry(baseFootRadius, baseFootRadius - 0.15, 1.2, 24);
        flatEndGeo.translate(0, -params.stemLength - 0.6, 0);
        group.add(new THREE.Mesh(flatEndGeo, stemMaterial));
    }
}

function buildFoliage(group, stemMaterial, stemCurve, nodeHeights, params, seed, occupiedNodes, maxAllowedT) {
    const style = params.leafStyle || 'serrated';
    const leaflets = Number(params.leafletCount) || 1;
    const isCompound = leaflets > 1;
    const leafRotOffset = THREE.MathUtils.degToRad(params.leafRotation || 0);

    const compoundScale = leaflets === 5 ? 0.62 : (leaflets === 3 ? 0.72 : 1.0);
    const leafLen = (style === 'lance' ? Math.min(38, params.stemLength * 0.58) : Math.min(30, params.stemLength * 0.45)) * compoundScale;
    const leafWidth = (style === 'lance' ? leafLen * 0.24 : (style === 'heart' ? leafLen * 0.78 : leafLen * 0.56));

    const rootTangMm = 1.6;
    const totalBladeLen = leafLen + rootTangMm;
    const leafPlane = new THREE.PlaneGeometry(leafWidth, totalBladeLen, 16, 26);
    leafPlane.translate(0, (totalBladeLen / 2) - rootTangMm, 0);
    const pos = leafPlane.attributes.position;

    for (let i = 0; i < pos.count; i++) {
        let lx = pos.getX(i);
        let ly = pos.getY(i);

        const normalizedLength = Math.max(0, Math.min(1, ly / leafLen));
        const normalizedWidth = Math.max(-1, Math.min(1, lx / (leafWidth / 2)));
        const absWidth = Math.abs(normalizedWidth);

        let shapeFactor = ly < 0
            ? Math.min(0.22, 1.1 / Math.max(1, leafWidth))
            : 0.14 + 0.86 * Math.sin(Math.pow(normalizedLength, 0.7) * Math.PI) * (1 - 0.35 * normalizedLength);

        if (ly >= 0) {
            if (style === 'serrated') {
                const teeth = normalizedLength > 0.15 && normalizedLength < 0.92 ? 1 + 0.13 * Math.sin(normalizedLength * 46) : 1;
                shapeFactor *= teeth;
            } else if (style === 'lance') {
                shapeFactor = 0.12 + 0.88 * Math.sin(Math.pow(normalizedLength, 0.55) * Math.PI) * (1 - 0.45 * normalizedLength);
            } else if (style === 'heart') {
                shapeFactor = 0.16 + 0.84 * Math.sin(Math.pow(normalizedLength, 0.48) * Math.PI);
                if (normalizedLength > 0.02 && normalizedLength < 0.24) {
                    const baseNotch = 1 - Math.min(1, absWidth * 1.45);
                    const notchWindow = Math.sin(((normalizedLength - 0.02) / 0.22) * Math.PI);
                    ly += baseNotch * notchWindow * (leafLen * 0.14);
                }
            } else if (style === 'fern') {
                const lobeWave = 0.38 + 0.62 * Math.abs(Math.sin(normalizedLength * 24));
                shapeFactor = (0.12 + 0.88 * Math.sin(normalizedLength * Math.PI)) * lobeWave;
            }
        }

        lx *= shapeFactor;

        const midribVee = Math.pow(absWidth, 0.72) * (style === 'lance' ? 1.5 : 2.4) * shapeFactor;
        const veinPhase = (normalizedLength * 11) - (absWidth * 2.2);
        const lateralVeins = (1 - absWidth) * Math.sin(veinPhase * Math.PI * 2) * 0.28 * shapeFactor;

        const archCurve = -Math.pow(normalizedLength, 1.7) * (leafLen * (style === 'lance' ? 0.34 : 0.25));
        const tipDrop = -Math.pow(normalizedLength, 3.5) * 3.8 * compoundScale;
        const lz = ly < 0 ? 0 : midribVee + lateralVeins + archCurve + tipDrop;

        const rollAngle = Math.sin(normalizedLength * Math.PI) * (style === 'lance' ? 0.36 : 0.24);
        const rolledX = lx * Math.cos(rollAngle) - lz * Math.sin(rollAngle);
        const rolledZ = lx * Math.sin(rollAngle) + lz * Math.cos(rollAngle);

        pos.setXYZ(i, rolledX, ly, rolledZ);
    }

    leafPlane.computeVertexNormals();
    const solidLeafGeo = solidifySurface(leafPlane, Math.max(1.2, params.thickness));

    const rachisLen = isCompound
        ? (leaflets === 5 ? leafLen * 1.45 : leafLen * 0.95)
        : (params.leafLayout === 'basal' ? 3.8 : 7.0);

    const { geometry: rachisGeo, curve: rachisCurve } = createTaperedPetioleGeometry(
        rachisLen,
        isCompound ? 1.2 : 1.05,
        isCompound ? 0.62 : 0.65
    );

    const layout = params.leafLayout || 'spiral';
    const attachPt = new THREE.Vector3();
    const rachisPt = new THREE.Vector3();

    const orientOutward = rawAngle => {
        if (!params.isOuterBouquetStem) return rawAngle;
        return Math.sin(rawAngle) * 1.15;
    };

    const attachLeafBranch = (tHeight, angleY, tiltDeg, scaleVal) => {
        if (tHeight > maxAllowedT) return;

        occupiedNodes.push({ t: tHeight, angle: angleY, type: 'leaf' });

        stemCurve.getPointAt(tHeight, attachPt);
        const holder = new THREE.Group();
        holder.position.copy(attachPt);
        holder.rotation.y = angleY;

        holder.add(new THREE.Mesh(rachisGeo, stemMaterial));

        if (!isCompound) {
            const leafMesh = new THREE.Mesh(solidLeafGeo, stemMaterial);
            leafMesh.position.set(0, 1.7, rachisLen - 0.15);
            leafMesh.rotation.x = THREE.MathUtils.degToRad(tiltDeg);
            leafMesh.scale.setScalar(scaleVal);
            holder.add(leafMesh);
        } else {
            const terminalMesh = new THREE.Mesh(solidLeafGeo, stemMaterial);
            terminalMesh.position.set(0, 1.7, rachisLen - 0.15);
            terminalMesh.rotation.x = THREE.MathUtils.degToRad(tiltDeg + 8);
            terminalMesh.scale.setScalar(scaleVal * 1.08);
            holder.add(terminalMesh);

            const pairRatios = leaflets === 5 ? [0.42, 0.72] : [0.58];
            pairRatios.forEach((ratio, pairIdx) => {
                rachisCurve.getPointAt(ratio, rachisPt);
                const pairScale = scaleVal * (pairIdx === 0 && leaflets === 5 ? 0.76 : 0.88);

                [-1, 1].forEach(side => {
                    const lateralMesh = new THREE.Mesh(solidLeafGeo, stemMaterial);
                    lateralMesh.position.set(rachisPt.x + side * 0.25, rachisPt.y, rachisPt.z);
                    lateralMesh.rotation.order = 'YXZ';
                    lateralMesh.rotation.y = side * THREE.MathUtils.degToRad(64);
                    lateralMesh.rotation.x = THREE.MathUtils.degToRad(tiltDeg + 14);
                    lateralMesh.rotation.z = -side * THREE.MathUtils.degToRad(10);
                    lateralMesh.scale.setScalar(pairScale);
                    holder.add(lateralMesh);
                });
            });
        }

        group.add(holder);
    };

    for (let i = 0; i < params.leafCount; i++) {
        const tNode = nodeHeights[i];
        const baseScale = (params.isOuterBouquetStem ? 0.72 : 0.78) + ((i + Math.floor(seed)) % 2) * 0.18;

        if (layout === 'spiral') {
            const raw = params.isOuterBouquetStem
                ? (i % 2 === 0 ? 0.58 : -0.58) + Math.sin(leafRotOffset) * 0.45
                : i * GOLDEN_ANGLE_RAD + seed * 1.3 + leafRotOffset;
            attachLeafBranch(tNode, raw, 64, baseScale);
        } else if (layout === 'opposite') {
            if (params.isOuterBouquetStem) {
                const swing = 0.72 + Math.sin(leafRotOffset) * 0.25;
                attachLeafBranch(tNode, swing, 65, baseScale * 0.88);
                attachLeafBranch(tNode, -swing, 65, baseScale * 0.88);
            } else {
                const pairAngle = i * (Math.PI * 0.5) + seed + leafRotOffset;
                attachLeafBranch(tNode, pairAngle, 65, baseScale * 0.9);
                attachLeafBranch(tNode, pairAngle + Math.PI, 65, baseScale * 0.9);
            }
        } else if (layout === 'basal') {
            const basalT = Math.min(maxAllowedT, maxAllowedT * 0.88 + (i % 2) * 0.04);
            if (params.isOuterBouquetStem) {
                const frac = params.leafCount === 1 ? 0 : (i / (params.leafCount - 1)) * 2 - 1;
                attachLeafBranch(basalT, frac * 0.95 + Math.sin(leafRotOffset) * 0.2, 68, baseScale * 0.95);
            } else {
                const ringAngle = (i / params.leafCount) * Math.PI * 2 + seed + leafRotOffset;
                attachLeafBranch(basalT, ringAngle, 74, baseScale * 1.05);
            }
        } else if (layout === 'whorled') {
            if (params.isOuterBouquetStem) {
                [-0.95, 0, 0.95].forEach(offsetAngle => {
                    attachLeafBranch(tNode, offsetAngle + Math.sin(leafRotOffset) * 0.2, 65, baseScale * 0.82);
                });
            } else {
                for (let w = 0; w < 3; w++) {
                    const whorlAngle = (w / 3) * Math.PI * 2 + i * 0.6 + seed + leafRotOffset;
                    attachLeafBranch(tNode, orientOutward(whorlAngle), 66, baseScale * 0.85);
                }
            }
        }
    }
}

export function getBouquetTransforms(params) {
    const count = Math.max(1, Math.min(7, Number(params.bouquetCount) || 1));
    if (count === 1) {
        return [{ x: 0, z: 0, yaw: 0, tiltX: 0, tiltZ: 0, heightScale: 1.0, headScale: 1.0, isOuter: false }];
    }

    const spreadDeg = params.bouquetSpread ?? 16;
    const spreadRad = THREE.MathUtils.degToRad(spreadDeg);
    const outerCount = count - 1;
    const maxAllowedRadius = Math.max(7.5, (params.potRadius || 24) * 0.44);
    const baseRadius = Math.min(maxAllowedRadius, Math.max(6.8, 5.5 + outerCount * 0.6));

    const transforms = [
        { x: 0, z: 0, yaw: 0, tiltX: 0, tiltZ: 0, heightScale: 1.08, headScale: 1.0, isOuter: false }
    ];

    for (let i = 0; i < outerCount; i++) {
        const angle = (i / outerCount) * Math.PI * 2 + 0.35;
        const heightScale = 0.88 + (i % 2) * 0.06;
        transforms.push({
            x: Math.sin(angle) * baseRadius,
            z: Math.cos(angle) * baseRadius,
            yaw: angle,
            tiltX: Math.cos(angle) * spreadRad,
            tiltZ: -Math.sin(angle) * spreadRad,
            heightScale,
            headScale: 0.88 + (i % 2) * 0.06,
            isOuter: true
        });
    }

    return transforms;
}

/**
 * Computes (x, z) centers for bottom drainage holes based on pattern, count, radius, and rotation.
 * Automatically clamps positions safely inside `maxFloorRadius` so holes never breach the pot walls.
 */
function getDrainageHolePositions(params, maxFloorRadius) {
    const count = Math.max(0, Math.min(12, Number(params.drainageCount ?? 4)));
    if (count === 0) return [];

    const holeR = Math.max(1.2, Math.min(4.2, Number(params.drainageRadius ?? 2.4)));
    const pattern = params.drainagePattern || 'ring';
    const rotRad = THREE.MathUtils.degToRad(params.drainageRotation || 0);

    // Keep a solid center pad (radius ~4.5mm) so the center stem never sits over a drain hole
    const minClearCenterR = 4.5 + holeR;
    const safeOuterR = Math.max(minClearCenterR, maxFloorRadius - holeR - 1.8);

    const rotatePt = (x, z) => ({
        x: x * Math.cos(rotRad) - z * Math.sin(rotRad),
        z: x * Math.sin(rotRad) + z * Math.cos(rotRad)
    });

    const holes = [];

    if (pattern === 'ring' || count <= 3 || safeOuterR - minClearCenterR < holeR * 2.2) {
        const ringR = Math.max(minClearCenterR, safeOuterR * 0.78);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const pt = rotatePt(Math.sin(a) * ringR, Math.cos(a) * ringR);
            holes.push({ x: pt.x, z: pt.z, r: holeR });
        }
    } else if (pattern === 'double-ring') {
        const innerCount = Math.max(2, Math.floor(count / 3));
        const outerCount = count - innerCount;
        const innerR = Math.max(minClearCenterR, safeOuterR * 0.48);
        const outerR = Math.max(innerR + holeR * 2.3, safeOuterR * 0.86);

        for (let i = 0; i < innerCount; i++) {
            const a = (i / innerCount) * Math.PI * 2;
            const pt = rotatePt(Math.sin(a) * innerR, Math.cos(a) * innerR);
            holes.push({ x: pt.x, z: pt.z, r: holeR * 0.9 });
        }
        for (let i = 0; i < outerCount; i++) {
            const a = (i / outerCount) * Math.PI * 2 + (Math.PI / outerCount);
            const pt = rotatePt(Math.sin(a) * outerR, Math.cos(a) * outerR);
            holes.push({ x: pt.x, z: pt.z, r: holeR });
        }
    } else if (pattern === 'cross') {
        // Symmetric radial arms (2, 3, 4, or 6 arms) with a solid center pad
        const armCount = count % 4 === 0 ? 4 : (count % 3 === 0 ? 3 : (count % 2 === 0 ? 2 : 4));
        const perArm = Math.ceil(count / armCount);
        const rStart = minClearCenterR;
        const rEnd = Math.max(rStart, safeOuterR * 0.88);
        let placed = 0;

        for (let step = 0; step < perArm && placed < count; step++) {
            const frac = perArm === 1 ? 0.5 : step / (perArm - 1);
            const rDist = rStart + frac * (rEnd - rStart);
            for (let arm = 0; arm < armCount && placed < count; arm++) {
                const a = (arm / armCount) * Math.PI * 2;
                const pt = rotatePt(Math.sin(a) * rDist, Math.cos(a) * rDist);
                holes.push({ x: pt.x, z: pt.z, r: holeR * 0.92 });
                placed++;
            }
        }
    }

    return holes;
}

/**
 * Builds the planter pot with configurable bottom drainage hole patterns,
 * optional snap-fit stem insert disc, or solid weighted stand.
 */
export function buildPlanterPot(group, potMaterial, params) {
    const height = params.potHeight || 38;
    const topRadius = params.potRadius || 24;
    const bottomRadius = topRadius * 0.72;
    const baseY = -params.stemLength;
    const mode = params.potMode || 'hollow';
    const wallThickness = 2.6;
    const floorThickness = 3.2;

    const innerBottomR = Math.max(4, bottomRadius - wallThickness);
    const innerTopR = Math.max(6, topRadius * 0.88 - wallThickness);

    let profilePts = [];

    if (mode === 'solid') {
        profilePts = [
            new THREE.Vector2(0, 0),
            new THREE.Vector2(bottomRadius * 0.88, 0),
            new THREE.Vector2(bottomRadius * 0.92, 2.0),
            new THREE.Vector2(bottomRadius, 2.5),
            new THREE.Vector2(topRadius * 0.94, height - 4.5),
            new THREE.Vector2(topRadius * 1.04, height - 3.5),
            new THREE.Vector2(topRadius * 1.04, height),
            new THREE.Vector2(topRadius * 0.88, height),
            new THREE.Vector2(topRadius * 0.85, height - 2.2)
        ];

        const needsSocketHole = params.useConnectors && !params.showStem && !params.showHead && (params.bouquetCount || 1) === 1;
        if (needsSocketHole) {
            profilePts.push(
                new THREE.Vector2(SOCKET_CLEARANCE_RADIUS_MM, height - 2.2),
                new THREE.Vector2(SOCKET_CLEARANCE_RADIUS_MM, height - 6.8),
                new THREE.Vector2(0, height - 6.8)
            );
        } else {
            profilePts.push(new THREE.Vector2(0, height - 2.2));
        }
    } else {
        profilePts = [
            new THREE.Vector2(innerBottomR, floorThickness),
            new THREE.Vector2(innerBottomR, 0),
            new THREE.Vector2(bottomRadius * 0.88, 0),
            new THREE.Vector2(bottomRadius * 0.92, 2.0),
            new THREE.Vector2(bottomRadius, 2.5),
            new THREE.Vector2(topRadius * 0.94, height - 4.5),
            new THREE.Vector2(topRadius * 1.04, height - 3.5),
            new THREE.Vector2(topRadius * 1.04, height),
            new THREE.Vector2(innerTopR, height),
            new THREE.Vector2(innerTopR, height - 3.2),
            new THREE.Vector2(innerBottomR, floorThickness)
        ];
    }

    const ribs = params.potRibs || 0;
    const radialSegs = Math.max(56, ribs * 6);
    const potGeo = new THREE.LatheGeometry(profilePts, radialSegs);

    if (ribs > 0) {
        const pos = potGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const px = pos.getX(i);
            const py = pos.getY(i);
            const pz = pos.getZ(i);
            const radialDist = Math.hypot(px, pz);

            if (radialDist > bottomRadius * 0.86 && py > 2.8 && py < height - 4.2) {
                const angle = Math.atan2(pz, px);
                const ribWave = 1 + 0.04 * Math.cos(angle * ribs);
                pos.setXYZ(i, px * ribWave, py, pz * ribWave);
            }
        }
        potGeo.computeVertexNormals();
    }

    const potMesh = new THREE.Mesh(potGeo, potMaterial);
    potMesh.position.y = baseY - height;
    group.add(potMesh);

    if (mode !== 'solid') {
        const floorRadius = innerBottomR + 0.3;
        const floorShape = new THREE.Shape();
        floorShape.absarc(0, 0, floorRadius, 0, Math.PI * 2, false);

        const drainHoles = getDrainageHolePositions(params, innerBottomR);
        drainHoles.forEach(h => {
            const holePath = new THREE.Path();
            holePath.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true);
            floorShape.holes.push(holePath);
        });

        const floorGeo = new THREE.ExtrudeGeometry(floorShape, {
            depth: floorThickness,
            bevelEnabled: false,
            steps: 1,
            curveSegments: 44
        });
        floorGeo.rotateX(Math.PI / 2);

        const floorMesh = new THREE.Mesh(floorGeo, potMaterial);
        floorMesh.position.y = baseY - height + floorThickness;
        group.add(floorMesh);
    }

    if (mode === 'hollow-insert') {
        const discRadius = innerTopR - 0.35;
        const discThickness = 5.4;
        const discShape = new THREE.Shape();
        discShape.absarc(0, 0, discRadius, 0, Math.PI * 2, false);

        if (params.useConnectors && !params.showStem && !params.showHead) {
            const stems = getBouquetTransforms(params);
            stems.forEach(st => {
                if (Math.hypot(st.x, st.z) + SOCKET_CLEARANCE_RADIUS_MM < discRadius - 1.5) {
                    const hole = new THREE.Path();
                    hole.absarc(st.x, -st.z, SOCKET_CLEARANCE_RADIUS_MM, 0, Math.PI * 2, true);
                    discShape.holes.push(hole);
                }
            });
        }

        const discGeo = new THREE.ExtrudeGeometry(discShape, {
            depth: discThickness,
            bevelEnabled: true,
            bevelSegments: 2,
            steps: 1,
            bevelSize: 0.4,
            bevelThickness: 0.4,
            curveSegments: 40
        });
        discGeo.rotateX(Math.PI / 2);
        const discMesh = new THREE.Mesh(discGeo, potMaterial);
        discMesh.position.y = baseY - 1.2;
        group.add(discMesh);
    }
}