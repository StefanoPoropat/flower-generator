/**
 * Converts a Three.js BufferGeometry into a strictly welded, manifold triangle list
 * (Y-up Three.js -> Z-up 3D printer coordinates) with degenerate triangles stripped.
 */
function extractWeldedTriangles(geometry, worldMatrix) {
  const pos = geometry.attributes.position;
  if (!pos) return { vertices: [], triangles: [] };

  const vertices = [];
  const triangles = [];
  const vertMap = new Map();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();

  const getWeldedIndex = (x, y, z) => {
    const kx = Math.round(x * 2000);
    const ky = Math.round(y * 2000);
    const kz = Math.round(z * 2000);
    const key = `${kx}_${ky}_${kz}`;
    if (vertMap.has(key)) return vertMap.get(key);
    const idx = vertices.length;
    vertices.push([x, y, z]);
    vertMap.set(key, idx);
    return idx;
  };

  const pushTri = (i0, i1, i2) => {
    vA.fromBufferAttribute(pos, i0).applyMatrix4(worldMatrix);
    vB.fromBufferAttribute(pos, i1).applyMatrix4(worldMatrix);
    vC.fromBufferAttribute(pos, i2).applyMatrix4(worldMatrix);

    // Map Three.js (X, Y-up, Z) -> Slicer (X, -Z, Y-up)
    const p0 = [vA.x, -vA.z, vA.y];
    const p1 = [vB.x, -vB.z, vB.y];
    const p2 = [vC.x, -vC.z, vC.y];

    const w0 = getWeldedIndex(p0[0], p0[1], p0[2]);
    const w1 = getWeldedIndex(p1[0], p1[1], p1[2]);
    const w2 = getWeldedIndex(p2[0], p2[1], p2[2]);

    if (w0 === w1 || w1 === w2 || w0 === w2) return;

    e1.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    e2.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
    if (cross.crossVectors(e1, e2).lengthSq() < 1e-10) return;

    triangles.push([w0, w1, w2]);
  };

  if (geometry.index) {
    const idxArr = geometry.index.array;
    for (let i = 0; i < idxArr.length; i += 3) {
      pushTri(idxArr[i], idxArr[i + 1], idxArr[i + 2]);
    }
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      pushTri(i, i + 1, i + 2);
    }
  }

  return { vertices, triangles };
}

function triggerDownload(blob, filename) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

/**
 * Exports a watertight multi-color .3MF archive where each die is a distinct object
 * on the build plate containing its Body (Filament 1) and Flush Numbers (Filament 2).
 */
export async function export3MF(diceGroup, params, showToast) {
  if (typeof JSZip === 'undefined') {
    showToast('JSZip library not loaded!', 3500);
    return;
  }

  showToast('Building watertight multi-color .3MF...', 0);
  await new Promise(r => setTimeout(r, 30));

  diceGroup.updateMatrixWorld(true);

  const bodyHex = (params.bodyColor || '#1e293b').toUpperCase();
  const numHex = (params.numColor || '#f59e0b').toUpperCase();

  let nextObjId = 1;
  const objectXmlBlocks = [];
  const buildItemsXml = [];

  diceGroup.children.forEach((holder, dieIdx) => {
    const dieAssembly = holder.children[0];
    if (!dieAssembly) return;

    const componentRefs = [];

    dieAssembly.children.forEach(mesh => {
      if (!mesh.isMesh || !mesh.geometry) return;
      const isNumbers = mesh.name.endsWith('_Numbers');
      const matIdx = isNumbers ? 1 : 0;
      const partName = mesh.name || (isNumbers ? `Die_${dieIdx + 1}_Numbers` : `Die_${dieIdx + 1}_Body`);

      const { vertices, triangles } = extractWeldedTriangles(mesh.geometry, mesh.matrixWorld);
      if (triangles.length === 0) return;

      const objId = nextObjId++;
      const vertsXml = vertices
        .map(v => `          <vertex x="${v[0].toFixed(4)}" y="${v[1].toFixed(4)}" z="${v[2].toFixed(4)}" />`)
        .join('\n');
      const trisXml = triangles
        .map(t => `          <triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}" pid="1" p1="${matIdx}" />`)
        .join('\n');

      objectXmlBlocks.push(`    <object id="${objId}" name="${partName}" type="model">
      <mesh>
        <vertices>
${vertsXml}
        </vertices>
        <triangles>
${trisXml}
        </triangles>
      </mesh>
    </object>`);

      componentRefs.push(`        <component objectid="${objId}" />`);
    });

    if (componentRefs.length > 0) {
      const assemblyId = nextObjId++;
      const dieLabel = dieAssembly.children[0]?.name?.replace('_Body', '') || `Die_${dieIdx + 1}`;
      objectXmlBlocks.push(`    <object id="${assemblyId}" name="${dieLabel}" type="model">
      <components>
${componentRefs.join('\n')}
      </components>
    </object>`);
      buildItemsXml.push(`    <item objectid="${assemblyId}" />`);
    }
  });

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Application">DiceForge 3D</metadata>
  <resources>
    <basematerials id="1">
      <base name="Die_Body_Filament_1" displaycolor="${bodyHex}FF" />
      <base name="Numbers_Filament_2" displaycolor="${numHex}FF" />
    </basematerials>
${objectXmlBlocks.join('\n')}
  </resources>
  <build>
${buildItemsXml.join('\n')}
  </build>
</model>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels').file('.rels', relsXml);
  zip.folder('3D').file('3dmodel.model', modelXml);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const tag = params.customTag || 'd20';
  triggerDownload(blob, `diceforge-${tag}.3mf`);
  showToast(`Exported diceforge-${tag}.3mf!`);
}

/**
 * Exports a binary .STL of the current die or full plate.
 */
export function exportSTL(diceGroup, params, showToast) {
  diceGroup.updateMatrixWorld(true);
  const allTris = [];

  diceGroup.traverse(obj => {
    if (!obj.isMesh || !obj.geometry) return;
    const { vertices, triangles } = extractWeldedTriangles(obj.geometry, obj.matrixWorld);
    triangles.forEach(t => {
      allTris.push([vertices[t[0]], vertices[t[1]], vertices[t[2]]]);
    });
  });

  const buffer = new ArrayBuffer(84 + allTris.length * 50);
  const view = new DataView(buffer);
  const header = 'DiceForge 3D Binary STL';
  for (let i = 0; i < 80; i++) {
    view.setUint8(i, i < header.length ? header.charCodeAt(i) : 0);
  }
  view.setUint32(80, allTris.length, true);

  let offset = 84;
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (const [p0, p1, p2] of allTris) {
    e1.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    e2.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]);
    n.crossVectors(e1, e2).normalize();

    view.setFloat32(offset, n.x, true); offset += 4;
    view.setFloat32(offset, n.y, true); offset += 4;
    view.setFloat32(offset, n.z, true); offset += 4;

    for (const pt of [p0, p1, p2]) {
      view.setFloat32(offset, pt[0], true); offset += 4;
      view.setFloat32(offset, pt[1], true); offset += 4;
      view.setFloat32(offset, pt[2], true); offset += 4;
    }
    view.setUint16(offset, 0, true); offset += 2;
  }

  const tag = params.customTag || 'd20';
  triggerDownload(new Blob([buffer], { type: 'application/octet-stream' }), `diceforge-${tag}.stl`);
  showToast(`Exported diceforge-${tag}.stl!`);
}
