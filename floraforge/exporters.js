const XML_NS_3MF_CORE = 'http://schemas.' + 'microsoft' + '.com/3dmanufacturing/core/2015/02';
const XML_NS_CONTENT_TYPES = 'http://schemas.' + 'openxmlformats' + '.org/package/2006/content-types';
const XML_NS_RELATIONSHIPS = 'http://schemas.' + 'openxmlformats' + '.org/package/2006/relationships';
const REL_TYPE_3D_MODEL = 'http://schemas.' + 'microsoft' + '.com/3dmanufacturing/2013/01/3dmodel';

function getExportFilename(params, extension) {
    const activeParts = ['Head', 'Stem', 'Pot']
        .filter(part => params[`show${part}`])
        .join('-')
        .toLowerCase();
    return `floraforge-${activeParts}.${extension}`;
}

function triggerDownload(blob, filename) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/**
 * Exports the current flower assembly as a multi-color .3MF archive for Bambu Studio / PrusaSlicer.
 * Verifies exact signed volume per shell so all triangle normals face strictly outward.
 */
export async function export3MF(flowerGroup, params, showToast) {
    if (typeof JSZip === 'undefined') {
        showToast('Error: jszip.min.js is missing!', 3500);
        return;
    }

    showToast('Preparing multi-color .3MF...', 0);
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 20)));

    const savedY = flowerGroup.position.y;
    flowerGroup.rotation.set(0, 0, 0);
    flowerGroup.position.set(0, savedY, 0);
    flowerGroup.scale.set(1, 1, 1);
    flowerGroup.updateMatrixWorld(true);

    const colorToMatIndex = new Map();
    let baseMaterialsXml = '';
    let objectsXml = '';
    let componentsXml = '';
    let objectId = 1;

    const worldPt = new THREE.Vector3();

    flowerGroup.traverse(node => {
        if (!node.isMesh || !node.material) return;

        const hex = `#${node.material.color.getHexString().toUpperCase()}`;
        if (!colorToMatIndex.has(hex)) {
            const idx = colorToMatIndex.size;
            colorToMatIndex.set(hex, idx);
            baseMaterialsXml += `      <base name="Filament_${idx + 1}" displaycolor="${hex}FF" />\n`;
        }
        const matIndex = colorToMatIndex.get(hex);

        const geo = node.geometry;
        const pos = geo.attributes.position;
        const idx = geo.index;
        const totalIndices = idx ? idx.count : pos.count;

        const vertexMap = new Map();
        const weldedVerts = [];
        const triangles = [];
        let verticesXml = '';

        // Convert Three.js Y-up (x, y, z) to 3MF Z-up (x, -z, y) — a pure +90deg X rotation (det = +1)
        const getExactVertexIndex = (vx, vy, vz) => {
            const x = Math.abs(vx) < 1e-7 ? 0 : vx;
            const y = Math.abs(-vz) < 1e-7 ? 0 : -vz;
            const z = Math.abs(vy) < 1e-7 ? 0 : vy;
            const key = `${x.toFixed(6)}_${y.toFixed(6)}_${z.toFixed(6)}`;

            if (vertexMap.has(key)) return vertexMap.get(key);
            const id = weldedVerts.length;
            vertexMap.set(key, id);
            weldedVerts.push([x, y, z]);
            verticesXml += `          <vertex x="${x.toFixed(5)}" y="${y.toFixed(5)}" z="${z.toFixed(5)}" />\n`;
            return id;
        };

        for (let i = 0; i < totalIndices; i += 3) {
            const triIds = [];
            for (let j = 0; j < 3; j++) {
                const rawIdx = idx ? idx.getX(i + j) : i + j;
                worldPt.fromBufferAttribute(pos, rawIdx).applyMatrix4(node.matrixWorld);
                triIds.push(getExactVertexIndex(worldPt.x, worldPt.y, worldPt.z));
            }
            if (triIds[0] !== triIds[1] && triIds[1] !== triIds[2] && triIds[0] !== triIds[2]) {
                triangles.push(triIds);
            }
        }

        if (triangles.length === 0) return;

        // Compute exact 6x signed volume of the closed shell; negative means inside-out winding
        let signedVolume6 = 0;
        for (const [a, b, c] of triangles) {
            const [x0, y0, z0] = weldedVerts[a];
            const [x1, y1, z1] = weldedVerts[b];
            const [x2, y2, z2] = weldedVerts[c];
            signedVolume6 +=
                x0 * (y1 * z2 - y2 * z1) +
                y0 * (z1 * x2 - z2 * x1) +
                z0 * (x1 * y2 - x2 * y1);
        }

        const flipShell = signedVolume6 < 0;
        let trianglesXml = '';
        for (const [v0, v1, v2] of triangles) {
            trianglesXml += flipShell
                ? `          <triangle v1="${v0}" v2="${v2}" v3="${v1}" pid="1" p1="${matIndex}" />\n`
                : `          <triangle v1="${v0}" v2="${v1}" v3="${v2}" pid="1" p1="${matIndex}" />\n`;
        }

        objectsXml += `    <object id="${objectId}" type="model" pid="1" pindex="${matIndex}">\n      <mesh>\n        <vertices>\n${verticesXml}        </vertices>\n        <triangles>\n${trianglesXml}        </triangles>\n      </mesh>\n    </object>\n`;
        componentsXml += `        <component objectid="${objectId}" />\n`;
        objectId++;
    });

    const assemblyId = objectId;
    objectsXml += `    <object id="${assemblyId}" type="model">\n      <components>\n${componentsXml}      </components>\n    </object>\n`;

    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="${XML_NS_3MF_CORE}">
  <resources>
    <basematerials id="1">
${baseMaterialsXml}    </basematerials>
${objectsXml}  </resources>
  <build>
    <item objectid="${assemblyId}" />
  </build>
</model>`;

    const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="${XML_NS_CONTENT_TYPES}">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
</Types>`;

    const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="${XML_NS_RELATIONSHIPS}">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="${REL_TYPE_3D_MODEL}" />
</Relationships>`;

    const zip = new JSZip();
    zip.file('[Content_Types].xml', contentTypesXml);
    zip.folder('_rels').file('.rels', relsXml);
    zip.folder('3D').file('3dmodel.model', modelXml);

    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    triggerDownload(blob, getExportFilename(params, '3mf'));
    showToast('Downloaded .3MF file!');
}

/**
 * Exports the current flower assembly as a binary .STL mesh oriented Z-up for slicers.
 */
export function exportSTL(flowerGroup, params, showToast) {
    const savedY = flowerGroup.position.y;
    flowerGroup.rotation.set(Math.PI / 2, 0, 0);
    flowerGroup.position.set(0, 0, savedY);
    flowerGroup.updateMatrixWorld(true);

    let triangleCount = 0;
    flowerGroup.traverse(node => {
        if (node.isMesh) {
            const geo = node.geometry;
            triangleCount += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
        }
    });

    const buffer = new ArrayBuffer(84 + triangleCount * 50);
    const view = new DataView(buffer);
    view.setUint32(80, triangleCount, true);

    let byteOffset = 84;
    const verts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const edge1 = new THREE.Vector3();
    const edge2 = new THREE.Vector3();

    flowerGroup.traverse(node => {
        if (!node.isMesh) return;
        const pos = node.geometry.attributes.position;
        const idx = node.geometry.index;
        const totalIndices = idx ? idx.count : pos.count;

        for (let i = 0; i < totalIndices; i += 3) {
            for (let j = 0; j < 3; j++) {
                const vIndex = idx ? idx.getX(i + j) : i + j;
                verts[j].fromBufferAttribute(pos, vIndex).applyMatrix4(node.matrixWorld);
            }

            edge1.subVectors(verts[1], verts[0]).cross(edge2.subVectors(verts[2], verts[0])).normalize();

            for (const point of [edge1, ...verts]) {
                view.setFloat32(byteOffset, point.x, true);
                view.setFloat32(byteOffset + 4, point.y, true);
                view.setFloat32(byteOffset + 8, point.z, true);
                byteOffset += 12;
            }

            view.setUint16(byteOffset, 0, true);
            byteOffset += 2;
        }
    });

    flowerGroup.rotation.set(0, 0, 0);
    flowerGroup.position.set(0, savedY, 0);
    flowerGroup.updateMatrixWorld(true);

    triggerDownload(new Blob([buffer], { type: 'application/octet-stream' }), getExportFilename(params, 'stl'));
    showToast('Downloaded .STL file!');
}
