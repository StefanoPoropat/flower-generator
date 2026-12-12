import {
    buildFlowerHead,
    buildStemAndLeaves,
    buildPlanterPot,
    getBouquetTransforms
} from './geometry.js';
import { export3MF, exportSTL } from './exporters.js';

// --- State & Presets ---
const state = {
    useConnectors: true,
    enableBreeze: true,
    showAdvanced: false,
    randomScope: 'all',
    showHead: true,
    showStem: true,
    showPot: true,
    color: '#ff4d79',
    centerColor: '#fbbf24',
    stemColor: '#22c55e',
    potColor: '#e2e8f0',
    tipStyle: 'round',
    centerStyle: 'seeds',
    petalCount: 34,
    petalLength: 25,
    petalWidth: 12,
    thickness: 1.2,
    curl: 0.4,
    cupping: 0.3,
    ruffle: 0.0,
    twist: 0.0,
    centerSize: 6.5,
    stamenCount: 18,
    spreadAngle: 65,
    spiralAngle: 137.5,
    bouquetCount: 1,
    bouquetVariety: 'uniform',
    bouquetSpread: 16,
    stemLength: 65,
    stemBend: 2.8,
    leafCount: 2,
    leafStyle: 'serrated',
    leafLayout: 'spiral',
    leafletCount: 1,
    leafRotation: 0,
    leafHeight: 0.0,
    sideBuds: 0,
    branchAngle: 42,
    branchRotation: 0,
    branchHeight: 0.0,
    barkRoughness: 0.0,
    barkDepth: 1.0,
    sepalCount: 5,
    stemSeed: 1.2,
    thornCount: 4,
    thornRotation: 0,
    potMode: 'hollow',
    drainagePattern: 'center-ring',
    drainageCount: 5,
    drainageRadius: 2.4,
    drainageRotation: 0,
    potHeight: 38,
    potRadius: 24,
    potRibs: 12,
    stemOverrides: {}
};

const PER_STEM_KEYS = new Set([
    'color', 'centerColor', 'stemColor', 'tipStyle', 'centerStyle',
    'petalCount', 'petalLength', 'petalWidth', 'curl', 'cupping', 'ruffle', 'twist',
    'centerSize', 'stamenCount', 'spreadAngle', 'spiralAngle',
    'stemBend', 'leafCount', 'leafStyle', 'leafLayout', 'leafletCount',
    'leafRotation', 'leafHeight', 'sideBuds', 'branchAngle', 'branchRotation',
    'branchHeight', 'barkRoughness', 'barkDepth', 'sepalCount', 'thornCount', 'thornRotation'
]);

const PRESETS = {
    'Classic Rose': {
        color: '#e11d48', centerColor: '#be123c', tipStyle: 'round', centerStyle: 'none',
        petalCount: 42, petalLength: 22, petalWidth: 16, curl: 0.55, cupping: 0.65,
        ruffle: 0.15, twist: 0.2, centerSize: 4, stamenCount: 12, spreadAngle: 58,
        spiralAngle: 137.5, bouquetCount: 1, bouquetVariety: 'uniform', bouquetSpread: 16,
        stemLength: 70, stemBend: 2.5, leafCount: 2, sepalCount: 5, leafStyle: 'serrated',
        leafLayout: 'spiral', leafletCount: 5, leafRotation: 0, leafHeight: 0.0,
        sideBuds: 1, branchAngle: 42, branchRotation: 45, branchHeight: 0.0,
        barkRoughness: 0.15, barkDepth: 1.0, thornCount: 5, thornRotation: 0,
        potMode: 'hollow-insert', drainagePattern: 'center-ring', drainageCount: 5, drainageRadius: 2.4
    },
    'Wild Daisy': {
        color: '#ffffff', centerColor: '#f59e0b', tipStyle: 'round', centerStyle: 'seeds',
        petalCount: 26, petalLength: 28, petalWidth: 6.5, curl: 0.15, cupping: 0.1,
        ruffle: 0.0, twist: 0.0, centerSize: 7.5, stamenCount: 24, spreadAngle: 82,
        spiralAngle: 137.5, bouquetCount: 3, bouquetVariety: 'presets', bouquetSpread: 18,
        stemLength: 75, stemBend: 3.0, leafCount: 2, sepalCount: 8, leafStyle: 'lance',
        leafLayout: 'basal', leafletCount: 1, leafRotation: 0, leafHeight: 0.0,
        sideBuds: 0, branchAngle: 40, branchRotation: 0, branchHeight: 0.0,
        barkRoughness: 0.0, barkDepth: 1.0, thornCount: 0, thornRotation: 0,
        potMode: 'hollow', drainagePattern: 'ring', drainageCount: 6, drainageRadius: 2.2
    },
    'Sakura Bloom': {
        color: '#f9a8d4', centerColor: '#f43f5e', tipStyle: 'heart', centerStyle: 'stamens',
        petalCount: 15, petalLength: 24, petalWidth: 15, curl: 0.2, cupping: 0.35,
        ruffle: 0.1, twist: 0.0, centerSize: 5.5, stamenCount: 22, spreadAngle: 70,
        spiralAngle: 144.0, bouquetCount: 1, bouquetVariety: 'uniform', bouquetSpread: 16,
        stemLength: 65, stemBend: 4.0, leafCount: 1, sepalCount: 5, leafStyle: 'heart',
        leafLayout: 'opposite', leafletCount: 1, leafRotation: 20, leafHeight: 0.0,
        sideBuds: 2, branchAngle: 48, branchRotation: 90, branchHeight: 0.0,
        barkRoughness: 0.55, barkDepth: 1.3, thornCount: 0, thornRotation: 0,
        potMode: 'hollow', drainagePattern: 'spiral', drainageCount: 8, drainageRadius: 2.0
    },
    'Alien Lily': {
        color: '#38bdf8', centerColor: '#a855f7', tipStyle: 'pointed', centerStyle: 'stamens',
        petalCount: 12, petalLength: 36, petalWidth: 9, curl: 0.85, cupping: -0.2,
        ruffle: 0.35, twist: 0.5, centerSize: 6.0, stamenCount: 16, spreadAngle: 78,
        spiralAngle: 150.0, bouquetCount: 1, bouquetVariety: 'uniform', bouquetSpread: 16,
        stemLength: 85, stemBend: 2.0, leafCount: 3, sepalCount: 3, leafStyle: 'fern',
        leafLayout: 'whorled', leafletCount: 3, leafRotation: 0, leafHeight: 0.0,
        sideBuds: 1, branchAngle: 44, branchRotation: 120, branchHeight: 0.0,
        barkRoughness: 0.25, barkDepth: 1.2, thornCount: 3, thornRotation: 30,
        potMode: 'hollow', drainagePattern: 'grid', drainageCount: 9, drainageRadius: 2.0
    }
};

const SLIDER_GROUPS = {
    'sliders-head': [
        { key: 'petalCount', label: 'Petal Count', min: 5, max: 120, step: 1 },
        { key: 'petalLength', label: 'Petal Length (mm)', min: 10, max: 50, step: 0.5 },
        { key: 'petalWidth', label: 'Petal Width (mm)', min: 4, max: 30, step: 0.5 },
        { key: 'spreadAngle', label: 'Bloom Openness (°)', min: 10, max: 95, step: 1 },
        { key: 'centerSize', label: 'Core Radius (mm)', min: 3, max: 14, step: 0.5 },
        { key: 'stamenCount', label: 'Seed / Stamen Count', min: 6, max: 45, step: 1 },
        { key: 'curl', label: 'Tip Curl', min: -0.5, max: 1.2, step: 0.05, advanced: true },
        { key: 'cupping', label: 'Edge Cupping', min: -0.5, max: 1.0, step: 0.05, advanced: true },
        { key: 'ruffle', label: 'Edge Ruffle', min: 0.0, max: 1.0, step: 0.05, advanced: true },
        { key: 'twist', label: 'Petal Twist', min: -1.0, max: 1.0, step: 0.05, advanced: true },
        { key: 'spiralAngle', label: 'Phyllotaxis Angle (°)', min: 90, max: 180, step: 0.1, advanced: true },
        { key: 'thickness', label: 'Print Wall (mm)', min: 0.8, max: 3.0, step: 0.1, advanced: true }
    ],
    'sliders-bouquet': [
        { key: 'bouquetCount', label: 'Bouquet Stems', min: 1, max: 7, step: 1 },
        { key: 'bouquetSpread', label: 'Bouquet Fan Angle (°)', min: 6, max: 28, step: 1, advanced: true }
    ],
    'sliders-stem': [
        { key: 'stemLength', label: 'Stem Length (mm)', min: 30, max: 130, step: 5 },
        { key: 'leafCount', label: 'Stem Leaf Nodes', min: 0, max: 4, step: 1 },
        { key: 'sideBuds', label: 'Side Flower Buds', min: 0, max: 3, step: 1 },
        { key: 'barkRoughness', label: 'Woody Bark Texture', min: 0.0, max: 1.0, step: 0.05 },
        { key: 'thornCount', label: 'Stem Thorns / Prickles', min: 0, max: 12, step: 1 },
        { key: 'stemBend', label: 'Stem Curvature (mm)', min: 0.0, max: 8.0, step: 0.2, advanced: true },
        { key: 'sepalCount', label: 'Under-Bloom Sepals', min: 0, max: 8, step: 1, advanced: true },
        { key: 'leafHeight', label: 'Leaf Vertical Shift', min: -0.25, max: 0.25, step: 0.02, advanced: true },
        { key: 'leafRotation', label: 'Leaf Rotation Shift (°)', min: 0, max: 360, step: 5, advanced: true },
        { key: 'branchHeight', label: 'Branch Vertical Shift', min: -0.15, max: 0.25, step: 0.02, advanced: true },
        { key: 'branchAngle', label: 'Branch Spread Angle (°)', min: 20, max: 75, step: 1, advanced: true },
        { key: 'branchRotation', label: 'Branch Rotation Shift (°)', min: 0, max: 360, step: 5, advanced: true },
        { key: 'barkDepth', label: 'Bark Furrow Depth', min: 0.2, max: 2.5, step: 0.1, advanced: true },
        { key: 'thornRotation', label: 'Thorn Rotation Shift (°)', min: 0, max: 360, step: 5, advanced: true }
    ],
    'sliders-pot': [
        { key: 'potHeight', label: 'Pot Height (mm)', min: 22, max: 65, step: 1 },
        { key: 'potRadius', label: 'Pot Top Radius (mm)', min: 16, max: 45, step: 1 },
        { key: 'potRibs', label: 'Pot Vertical Ribs', min: 0, max: 24, step: 2 },
        { key: 'drainageCount', label: 'Drainage Hole Count', min: 0, max: 12, step: 1 },
        { key: 'drainageRadius', label: 'Drainage Hole Radius (mm)', min: 1.4, max: 4.5, step: 0.2 },
        { key: 'drainageRotation', label: 'Drainage Pattern Rotation (°)', min: 0, max: 360, step: 5, advanced: true }
    ]
};

// --- DOM Elements ---
const ui = {
    dims: document.getElementById('dims'),
    presets: document.getElementById('presets'),
    randomScope: document.getElementById('randomScope'),
    toast: document.getElementById('toast'),
    chkHead: document.getElementById('chkHead'),
    chkStem: document.getElementById('chkStem'),
    chkPot: document.getElementById('chkPot'),
    chkConnectors: document.getElementById('chkConnectors'),
    chkBreeze: document.getElementById('chkBreeze'),
    chkAdvanced: document.getElementById('chkAdvanced'),
    colorPicker: document.getElementById('colorPicker'),
    centerColorPicker: document.getElementById('centerColorPicker'),
    stemColorPicker: document.getElementById('stemColorPicker'),
    potColorPicker: document.getElementById('potColorPicker'),
    tipStyle: document.getElementById('tipStyle'),
    centerStyle: document.getElementById('centerStyle'),
    leafStyle: document.getElementById('leafStyle'),
    leafLayout: document.getElementById('leafLayout'),
    leafletCount: document.getElementById('leafletCount'),
    bouquetVariety: document.getElementById('bouquetVariety'),
    potMode: document.getElementById('potMode'),
    drainagePattern: document.getElementById('drainagePattern'),
    saveRecipeBtn: document.getElementById('saveRecipeBtn'),
    loadRecipeBtn: document.getElementById('loadRecipeBtn'),
    recipeFileInput: document.getElementById('recipeFileInput'),
    export3mfBtn: document.getElementById('export3mfBtn'),
    exportStlBtn: document.getElementById('exportStlBtn')
};

// --- Three.js Scene & Camera ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111215);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.GridHelper(100, 10, 0x3b3f4a, 0x22252c));
scene.add(new THREE.AmbientLight(0xffffff, 0.55));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.3);
keyLight.position.set(40, 80, 50);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x8ab4f8, 0.6);
rimLight.position.set(-50, 40, -40);
scene.add(rimLight);

const flowerGroup = new THREE.Group();
scene.add(flowerGroup);

let selectionBoxHelper = null;
let popScale = 1.0;
let autoFitPending = true;
let selectedStemIndex = null;
let stemSelectorBanner = null;
let randomAllButton = null;

// --- Orbit, Pan & Click-to-Select Raycasting ---
let isOrbiting = false;
let isPanning = false;
let prevMouseX = 0;
let prevMouseY = 0;
let downMouseX = 0;
let downMouseY = 0;
let camYaw = 0.6;
let camPitch = 0.85;
let camDist = 90;
const camTarget = new THREE.Vector3(0, 0, 0);
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function updateCameraPosition() {
    camera.position.set(
        camTarget.x + camDist * Math.sin(camPitch) * Math.sin(camYaw),
        camTarget.y + camDist * Math.cos(camPitch),
        camTarget.z + camDist * Math.sin(camPitch) * Math.cos(camYaw)
    );
    camera.lookAt(camTarget);
}

renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('mousedown', e => {
    if (e.button === 2 || e.shiftKey) {
        isPanning = true;
    } else {
        isOrbiting = true;
    }
    prevMouseX = downMouseX = e.clientX;
    prevMouseY = downMouseY = e.clientY;
});

window.addEventListener('mouseup', e => {
    const moveDist = Math.hypot(e.clientX - downMouseX, e.clientY - downMouseY);
    const wasLeftClick = e.button === 0 && !isPanning && moveDist < 5;

    isOrbiting = false;
    isPanning = false;

    if (wasLeftClick && state.bouquetCount > 1) {
        handleViewportClick(e);
    }
});

window.addEventListener('mousemove', e => {
    const deltaX = e.clientX - prevMouseX;
    const deltaY = e.clientY - prevMouseY;
    prevMouseX = e.clientX;
    prevMouseY = e.clientY;

    if (isOrbiting) {
        camYaw -= deltaX * 0.008;
        camPitch = Math.max(0.05, Math.min(Math.PI - 0.05, camPitch - deltaY * 0.008));
        updateCameraPosition();
    } else if (isPanning) {
        camTarget.y = Math.max(-120, Math.min(60, camTarget.y + deltaY * 0.15));
        updateCameraPosition();
    }
});

renderer.domElement.addEventListener('wheel', e => {
    camDist = Math.max(20, Math.min(260, camDist + e.deltaY * 0.08));
    updateCameraPosition();
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Toast Notifications ---
let toastTimer;
function showToast(message, duration = 2600) {
    ui.toast.textContent = message;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    if (duration > 0) {
        toastTimer = setTimeout(() => ui.toast.classList.remove('show'), duration);
    }
}

// --- Advanced Controls Visibility ---
function applyAdvancedVisibility() {
    const showAdv = Boolean(state.showAdvanced);
    document.querySelectorAll('[data-advanced="true"]').forEach(el => {
        el.style.display = showAdv ? '' : 'none';
    });
}

// --- 3D Selection Bounding Box ---
function updateSelectionHighlight() {
    if (selectionBoxHelper) {
        scene.remove(selectionBoxHelper);
        if (selectionBoxHelper.geometry) selectionBoxHelper.geometry.dispose();
        if (selectionBoxHelper.material) selectionBoxHelper.material.dispose();
        selectionBoxHelper = null;
    }

    if (selectedStemIndex === null || state.bouquetCount <= 1) return;

    const targetHolder = flowerGroup.children.find(
        child => child.userData?.stemIndex === selectedStemIndex
    );
    if (!targetHolder) return;

    flowerGroup.updateMatrixWorld(true);
    selectionBoxHelper = new THREE.BoxHelper(targetHolder, 0xf43f5e);
    selectionBoxHelper.material.transparent = true;
    selectionBoxHelper.material.opacity = 0.9;
    scene.add(selectionBoxHelper);
}

// --- Per-Stem Selection & Override Helpers ---
function ensureStemBanner() {
    if (stemSelectorBanner) return stemSelectorBanner;
    stemSelectorBanner = document.createElement('div');
    stemSelectorBanner.style.cssText =
        'display:none; flex-direction:column; gap:7px;' +
        'background:rgba(244,63,94,0.16); border:1px solid #f43f5e; border-radius:8px;' +
        'padding:8px 10px; margin-bottom:10px; font-size:12px; color:#fff;';
    ui.presets.parentNode.insertBefore(stemSelectorBanner, ui.presets);
    return stemSelectorBanner;
}

function updateStemBanner() {
    const banner = ensureStemBanner();
    const isSingleSelected = selectedStemIndex !== null && state.bouquetCount > 1;

    if (randomAllButton) {
        randomAllButton.textContent = isSingleSelected
            ? `🎲 Randomize Stem #${selectedStemIndex + 1} Only`
            : '🎲 Surprise Me (Random Species)';
    }

    if (!isSingleSelected) {
        selectedStemIndex = null;
        banner.style.display = 'none';
        return;
    }

    const label = selectedStemIndex === 0 ? 'Center Stem #1' : `Outer Stem #${selectedStemIndex + 1}`;
    banner.style.display = 'flex';
    banner.innerHTML = `
    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
      <span>🎯 Editing <strong>${label}</strong></span>
      <button id="doneStemBtn" class="pill-btn" style="padding:3px 8px; font-size:11px; background:#f43f5e; border-color:#f43f5e;">All Stems</button>
    </div>
    <div style="display:flex; gap:6px;">
      <button id="randStemBtn" class="pill-btn" style="flex:1; padding:4px 8px; font-size:11px;">🎲 Randomize Stem</button>
      <button id="resetStemBtn" class="pill-btn" style="padding:4px 8px; font-size:11px;">Reset</button>
    </div>
  `;

    banner.querySelector('#randStemBtn').addEventListener('click', () => {
        randomizeSingleStem(selectedStemIndex);
    });

    banner.querySelector('#resetStemBtn').addEventListener('click', () => {
        delete state.stemOverrides[selectedStemIndex];
        if (Object.keys(state.stemOverrides).length === 0 && state.bouquetVariety === 'custom') {
            state.bouquetVariety = 'uniform';
        }
        syncUIFromState();
        showToast(`Reset ${label} to default`);
    });

    banner.querySelector('#doneStemBtn').addEventListener('click', () => {
        selectedStemIndex = null;
        syncUIFromState();
    });
}

function handleViewportClick(event) {
    pointerNDC.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    const hits = raycaster.intersectObjects(flowerGroup.children, true);
    let clickedStem = null;

    for (const hit of hits) {
        let obj = hit.object;
        while (obj && obj !== flowerGroup) {
            if (typeof obj.userData?.stemIndex === 'number') {
                clickedStem = obj.userData.stemIndex;
                break;
            }
            obj = obj.parent;
        }
        if (clickedStem !== null) break;
    }

    if (clickedStem !== selectedStemIndex) {
        selectedStemIndex = clickedStem;
        syncUIFromState();
        if (clickedStem !== null) {
            const name = clickedStem === 0 ? 'Center Stem #1' : `Outer Stem #${clickedStem + 1}`;
            showToast(`Selected ${name} — edits apply only to this flower!`);
        } else {
            showToast('Editing all bouquet stems');
        }
    }
}

function applyControlChange(key, value) {
    if (selectedStemIndex !== null && state.bouquetCount > 1 && PER_STEM_KEYS.has(key)) {
        if (!state.stemOverrides[selectedStemIndex]) {
            state.stemOverrides[selectedStemIndex] = {};
        }
        state.stemOverrides[selectedStemIndex][key] = value;
        state.bouquetVariety = 'custom';
        if (ui.bouquetVariety) ui.bouquetVariety.value = 'custom';
    } else {
        state[key] = value;
        if (key === 'bouquetVariety' && value !== 'custom') {
            state.stemOverrides = {};
        }
    }
    rebuildFlower();
}

function getEffectiveStemState(baseState, stemIndex) {
    const variety = baseState.bouquetVariety || 'uniform';
    let resolved = { ...baseState };

    if (stemIndex > 0 && variety === 'presets') {
        const presetList = Object.values(PRESETS);
        const chosen = presetList[stemIndex % presetList.length];
        resolved = {
            ...resolved,
            color: chosen.color,
            centerColor: chosen.centerColor,
            tipStyle: chosen.tipStyle,
            centerStyle: chosen.centerStyle,
            petalCount: chosen.petalCount,
            petalLength: chosen.petalLength,
            petalWidth: chosen.petalWidth,
            curl: chosen.curl,
            cupping: chosen.cupping,
            ruffle: chosen.ruffle,
            twist: chosen.twist,
            centerSize: chosen.centerSize,
            stamenCount: chosen.stamenCount,
            spreadAngle: chosen.spreadAngle,
            leafStyle: chosen.leafStyle,
            leafletCount: chosen.leafletCount
        };
    } else if (stemIndex > 0 && variety === 'wild') {
        const s = (baseState.stemSeed || 1.2) + stemIndex * 31.7;
        const pseudoRand = offset => {
            const x = Math.sin(s + offset) * 10000;
            return x - Math.floor(x);
        };
        const pick = (arr, off) => arr[Math.floor(pseudoRand(off) * arr.length)];
        const wildColors = ['#ff4d79', '#f59e0b', '#a855f7', '#38bdf8', '#f43f5e', '#fb7185', '#ffffff', '#facc15'];

        resolved = {
            ...resolved,
            color: pick(wildColors, 1.1),
            centerColor: pick(wildColors, 2.3),
            tipStyle: pick(['round', 'pointed', 'heart', 'serrated'], 3.7),
            centerStyle: pick(['seeds', 'stamens', 'none'], 4.9),
            petalCount: Math.floor(10 + pseudoRand(5.2) * 32),
            petalLength: +(15 + pseudoRand(6.4) * 16).toFixed(1),
            petalWidth: +(7 + pseudoRand(7.1) * 10).toFixed(1),
            curl: +(0.05 + pseudoRand(8.3) * 0.7).toFixed(2),
            cupping: +(0.05 + pseudoRand(9.5) * 0.55).toFixed(2),
            ruffle: +(pseudoRand(10.8) * 0.4).toFixed(2),
            leafStyle: pick(['serrated', 'lance', 'heart', 'fern'], 11.4),
            leafletCount: pick([1, 3, 5], 12.6)
        };
    }

    if (baseState.stemOverrides && baseState.stemOverrides[stemIndex]) {
        Object.assign(resolved, baseState.stemOverrides[stemIndex]);
    }

    return resolved;
}

// --- Core Scene Rebuilder ---
function rebuildFlower() {
    while (flowerGroup.children.length > 0) {
        const child = flowerGroup.children[0];
        if (child.geometry) child.geometry.dispose();
        flowerGroup.remove(child);
    }

    const bouquetStems = getBouquetTransforms(state);
    const potHeight = state.potHeight || 38;
    const floorThickness = 3.2;

    const isInsideHollowPot = state.showPot && state.showStem && (state.potMode || 'hollow') === 'hollow';
    const potRimY = -state.stemLength;
    const potFloorY = potRimY - potHeight + floorThickness + 0.6;
    const anchorY = isInsideHollowPot ? potFloorY : potRimY;

    if (state.showHead || state.showStem) {
        bouquetStems.forEach((stemInfo, idx) => {
            const speciesState = getEffectiveStemState(state, idx);
            const isSelected = selectedStemIndex === idx && state.bouquetCount > 1;

            const stemMaterials = {
                petal: new THREE.MeshStandardMaterial({
                    color: speciesState.color,
                    roughness: 0.38,
                    metalness: 0.08,
                    emissive: isSelected ? 0x1e0e14 : 0x000000
                }),
                center: new THREE.MeshStandardMaterial({
                    color: speciesState.centerColor,
                    roughness: 0.5,
                    metalness: 0.05
                }),
                stem: new THREE.MeshStandardMaterial({
                    color: speciesState.stemColor,
                    roughness: 0.45,
                    metalness: 0.05,
                    emissive: isSelected ? 0x081c10 : 0x000000
                })
            };

            const stemHolder = new THREE.Group();
            stemHolder.userData.stemIndex = idx;
            stemHolder.position.set(stemInfo.x, anchorY, stemInfo.z);
            stemHolder.rotation.set(stemInfo.tiltX, 0, stemInfo.tiltZ);

            const potSubmergedDepth = isInsideHollowPot
                ? Math.max(0, potRimY - anchorY)
                : 0;
            const stemLenScaled = (speciesState.stemLength * stemInfo.heightScale) + potSubmergedDepth;
            const submergedDepthMm = isInsideHollowPot
                ? potSubmergedDepth / Math.max(0.85, Math.cos(Math.hypot(stemInfo.tiltX, stemInfo.tiltZ)))
                : 0;

            const localParams = {
                ...speciesState,
                stemLength: stemLenScaled,
                stemSeed: (speciesState.stemSeed || 1.2) + idx * 17.3,
                petalLength: speciesState.petalLength * stemInfo.headScale,
                petalWidth: speciesState.petalWidth * stemInfo.headScale,
                sideBuds: speciesState.sideBuds,
                isOuterBouquetStem: stemInfo.isOuter,
                potRimClearanceMm: submergedDepthMm
            };

            const innerAssembly = new THREE.Group();
            innerAssembly.position.y = localParams.stemLength;
            innerAssembly.rotation.y = stemInfo.yaw;

            if (state.showHead) {
                buildFlowerHead(innerAssembly, stemMaterials, localParams);
            }
            if (state.showStem) {
                buildStemAndLeaves(innerAssembly, stemMaterials, localParams);
            }

            stemHolder.add(innerAssembly);
            flowerGroup.add(stemHolder);
        });
    }

    if (state.showPot) {
        const potMaterial = new THREE.MeshStandardMaterial({ color: state.potColor, roughness: 0.65, metalness: 0.05 });
        const potGroup = new THREE.Group();
        buildPlanterPot(potGroup, potMaterial, state);
        if (!state.showStem && state.showHead) {
            potGroup.position.y = state.stemLength;
        }
        flowerGroup.add(potGroup);
    }

    flowerGroup.position.set(0, 0, 0);
    flowerGroup.updateMatrixWorld(true);

    const boundingBox = new THREE.Box3().setFromObject(flowerGroup);
    const dimensions = new THREE.Vector3();
    boundingBox.getSize(dimensions);

    flowerGroup.position.y = -boundingBox.min.y;
    flowerGroup.updateMatrixWorld(true);

    camTarget.set(0, dimensions.y * 0.5, 0);

    if (autoFitPending) {
        const maxDim = Math.max(dimensions.x, dimensions.y, dimensions.z);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        camDist = Math.max(45, Math.min(260, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.45));
        autoFitPending = false;
    }

    updateCameraPosition();
    updateSelectionHighlight();
    ui.dims.textContent = `Size: ${dimensions.x.toFixed(1)} × ${dimensions.z.toFixed(1)} × ${dimensions.y.toFixed(1)} mm`;
    popScale = 0.96;
}

// --- UI Sync & Randomizers ---
function syncUIFromState() {
    if (selectedStemIndex !== null && selectedStemIndex >= state.bouquetCount) {
        selectedStemIndex = null;
    }
    updateStemBanner();

    const activeView = selectedStemIndex !== null
        ? getEffectiveStemState(state, selectedStemIndex)
        : state;

    ui.colorPicker.value = activeView.color;
    ui.centerColorPicker.value = activeView.centerColor;
    ui.stemColorPicker.value = activeView.stemColor;
    ui.potColorPicker.value = state.potColor;
    ui.tipStyle.value = activeView.tipStyle;
    ui.centerStyle.value = activeView.centerStyle;
    ui.leafStyle.value = activeView.leafStyle || 'serrated';
    ui.leafLayout.value = activeView.leafLayout || 'spiral';
    ui.leafletCount.value = String(activeView.leafletCount || 1);
    if (ui.bouquetVariety) ui.bouquetVariety.value = state.bouquetVariety || 'uniform';
    if (ui.potMode) ui.potMode.value = state.potMode || 'hollow';
    if (ui.drainagePattern) ui.drainagePattern.value = state.drainagePattern || 'center-ring';
    if (ui.randomScope) ui.randomScope.value = state.randomScope || 'all';
    if (ui.chkAdvanced) ui.chkAdvanced.checked = Boolean(state.showAdvanced);
    ui.chkHead.checked = state.showHead;
    ui.chkStem.checked = state.showStem;
    ui.chkPot.checked = state.showPot;
    ui.chkConnectors.checked = state.useConnectors;

    Object.values(SLIDER_GROUPS).flat().forEach(def => {
        const slider = document.getElementById(`in-${def.key}`);
        const label = document.getElementById(`v-${def.key}`);
        if (slider && label) {
            const val = PER_STEM_KEYS.has(def.key) ? activeView[def.key] : state[def.key];
            slider.value = val;
            label.textContent = val;
        }
    });

    applyAdvancedVisibility();
    rebuildFlower();
}

function generateRandomFlowerHeadPatch(isBouquet = false) {
    const palette = ['#ff4d79', '#f59e0b', '#a855f7', '#06b6d4', '#10b981', '#f43f5e', '#ec4899', '#ffffff', '#facc15'];
    const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)];

    return {
        color: pickRandom(palette),
        centerColor: pickRandom(palette),
        tipStyle: pickRandom(['round', 'pointed', 'heart', 'serrated']),
        centerStyle: pickRandom(['seeds', 'stamens', 'none']),
        petalCount: Math.floor(10 + Math.random() * 44),
        petalLength: +((isBouquet ? 14 : 16) + Math.random() * 19).toFixed(1),
        petalWidth: +(6 + Math.random() * 14).toFixed(1),
        curl: +(-0.15 + Math.random() * 1.0).toFixed(2),
        cupping: +(-0.15 + Math.random() * 0.85).toFixed(2),
        ruffle: +(Math.random() * 0.55).toFixed(2),
        twist: +(-0.45 + Math.random() * 0.9).toFixed(2),
        centerSize: +(4 + Math.random() * 5.5).toFixed(1),
        stamenCount: Math.floor(10 + Math.random() * 24),
        spreadAngle: Math.floor(35 + Math.random() * 50),
        spiralAngle: +(130 + Math.random() * 15).toFixed(1)
    };
}

function generateRandomStemFoliagePatch() {
    const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)];
    const randomLeafRot = Math.floor(Math.random() * 72) * 5;
    const randomBranchRot = (randomLeafRot + 120 + Math.floor(Math.random() * 16) * 5) % 360;

    return {
        leafStyle: pickRandom(['serrated', 'lance', 'heart', 'fern']),
        leafLayout: pickRandom(['spiral', 'opposite', 'basal', 'whorled']),
        leafletCount: pickRandom([1, 3, 5]),
        leafRotation: randomLeafRot,
        leafHeight: 0.0,
        sideBuds: Math.random() > 0.5 ? Math.floor(1 + Math.random() * 2) : 0,
        branchAngle: Math.floor(34 + Math.random() * 28),
        branchRotation: randomBranchRot,
        branchHeight: 0.0,
        barkRoughness: +(Math.random() * 0.7).toFixed(2),
        barkDepth: +(0.6 + Math.random() * 1.0).toFixed(1),
        stemBend: +(0.5 + Math.random() * 4.2).toFixed(1),
        leafCount: Math.floor(1 + Math.random() * 3),
        sepalCount: Math.random() > 0.25 ? Math.floor(4 + Math.random() * 5) : 0,
        thornCount: Math.random() > 0.45 ? Math.floor(2 + Math.random() * 7) : 0,
        thornRotation: Math.floor(Math.random() * 72) * 5
    };
}

function randomizeSingleStem(stemIdx) {
    const scope = state.randomScope || 'all';
    const existing = state.stemOverrides[stemIdx] || {};

    if (scope === 'flower-only') {
        state.stemOverrides[stemIdx] = {
            ...existing,
            ...generateRandomFlowerHeadPatch(true)
        };
    } else if (scope === 'stem-only') {
        state.stemOverrides[stemIdx] = {
            ...existing,
            ...generateRandomStemFoliagePatch()
        };
    } else {
        state.stemOverrides[stemIdx] = {
            ...generateRandomFlowerHeadPatch(true),
            ...generateRandomStemFoliagePatch()
        };
    }

    state.bouquetVariety = 'custom';
    syncUIFromState();
    showToast(`Randomized Stem #${stemIdx + 1}!`);
}

function randomizeSpecies() {
    if (selectedStemIndex !== null && state.bouquetCount > 1) {
        randomizeSingleStem(selectedStemIndex);
        return;
    }

    const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)];
    const scope = state.randomScope || 'all';

    selectedStemIndex = null;

    if (scope === 'flower-only') {
        state.stemOverrides = {};
        Object.assign(state, generateRandomFlowerHeadPatch(state.bouquetCount > 1));
        if (state.bouquetCount > 1) {
            state.bouquetVariety = pickRandom(['uniform', 'presets', 'wild']);
        }
        syncUIFromState();
        popScale = 0.9;
        return;
    }

    if (scope === 'stem-only') {
        const stemPatch = generateRandomStemFoliagePatch();
        Object.assign(state, stemPatch, {
            stemSeed: +(Math.random() * 100).toFixed(2)
        });
        Object.values(state.stemOverrides).forEach(ov => {
            ['leafStyle', 'leafLayout', 'leafletCount', 'leafRotation', 'leafHeight',
                'sideBuds', 'branchAngle', 'branchRotation', 'branchHeight',
                'barkRoughness', 'barkDepth', 'stemBend', 'leafCount', 'sepalCount',
                'thornCount', 'thornRotation'].forEach(k => delete ov[k]);
        });
        syncUIFromState();
        popScale = 0.92;
        return;
    }

    state.stemOverrides = {};
    const keepHeight = scope === 'keep-pot-height';
    const keepPot = scope === 'keep-pot' || scope === 'keep-pot-height';

    const isBouquet = keepHeight ? state.bouquetCount > 1 : Math.random() > 0.55;
    const randomBouquet = keepHeight ? state.bouquetCount : (isBouquet ? pickRandom([3, 5]) : 1);
    const headPatch = generateRandomFlowerHeadPatch(isBouquet);
    const stemPatch = generateRandomStemFoliagePatch();

    Object.assign(state, headPatch, stemPatch, {
        bouquetCount: randomBouquet,
        bouquetVariety: isBouquet ? pickRandom(['uniform', 'presets', 'wild']) : 'uniform',
        bouquetSpread: Math.floor(12 + Math.random() * 10),
        stemSeed: +(Math.random() * 100).toFixed(2)
    });

    if (!keepHeight) {
        const minStemLen = stemPatch.sideBuds > 0 || isBouquet ? 70 : 45;
        state.stemLength = Math.floor(minStemLen + Math.random() * 50);
    }

    if (!keepPot) {
        Object.assign(state, {
            potMode: pickRandom(['hollow', 'hollow-insert', 'solid']),
            drainagePattern: pickRandom(['center-ring', 'ring', 'center', 'grid', 'spiral']),
            drainageCount: pickRandom([0, 1, 4, 5, 6, 8, 9]),
            drainageRadius: +(1.8 + Math.random() * 1.4).toFixed(1),
            drainageRotation: Math.floor(Math.random() * 72) * 5,
            potHeight: Math.floor(28 + Math.random() * 26),
            potRadius: Math.floor((isBouquet ? 24 : 19) + Math.random() * 18),
            potRibs: pickRandom([0, 8, 12, 16, 20])
        });
    }

    syncUIFromState();
    popScale = 0.86;
}

// --- UI Event Wiring ---
function initializeUI() {
    Object.entries(PRESETS).forEach(([name, presetValues]) => {
        const btn = document.createElement('button');
        btn.className = 'pill-btn';
        btn.textContent = name;
        btn.addEventListener('click', () => {
            if (selectedStemIndex !== null && state.bouquetCount > 1) {
                const singleFlowerPatch = {};
                PER_STEM_KEYS.forEach(k => {
                    if (k in presetValues) singleFlowerPatch[k] = presetValues[k];
                });
                state.stemOverrides[selectedStemIndex] = singleFlowerPatch;
                state.bouquetVariety = 'custom';
            } else {
                selectedStemIndex = null;
                state.stemOverrides = {};
                Object.assign(state, presetValues);
            }
            syncUIFromState();
        });
        ui.presets.appendChild(btn);
    });

    randomAllButton = document.createElement('button');
    randomAllButton.className = 'pill-btn random-btn';
    randomAllButton.textContent = '🎲 Surprise Me (Random Species)';
    randomAllButton.addEventListener('click', randomizeSpecies);
    ui.presets.appendChild(randomAllButton);

    Object.entries(SLIDER_GROUPS).forEach(([containerId, definitions]) => {
        const container = document.getElementById(containerId);
        if (!container) return;

        definitions.forEach(def => {
            const wrapper = document.createElement('div');
            wrapper.className = 'ctrl';
            if (def.advanced) {
                wrapper.dataset.advanced = 'true';
            }

            const labelEl = document.createElement('label');
            const titleSpan = document.createElement('span');
            titleSpan.textContent = def.label;

            const valSpan = document.createElement('span');
            valSpan.className = 'val';
            valSpan.id = `v-${def.key}`;
            valSpan.textContent = state[def.key];

            labelEl.append(titleSpan, valSpan);

            const inputEl = document.createElement('input');
            inputEl.id = `in-${def.key}`;
            inputEl.type = 'range';
            inputEl.min = def.min;
            inputEl.max = def.max;
            inputEl.step = def.step;
            inputEl.value = state[def.key];

            inputEl.addEventListener('input', e => {
                const numVal = +e.target.value;
                valSpan.textContent = numVal;
                applyControlChange(def.key, numVal);
                if (def.key === 'bouquetCount') {
                    updateStemBanner();
                    updateSelectionHighlight();
                }
            });

            wrapper.append(labelEl, inputEl);
            container.appendChild(wrapper);
        });
    });

    ['Head', 'Stem', 'Pot'].forEach(part => {
        const checkbox = ui[`chk${part}`];
        checkbox.addEventListener('change', () => {
            const anyChecked = ui.chkHead.checked || ui.chkStem.checked || ui.chkPot.checked;
            if (!anyChecked) {
                checkbox.checked = true;
                return;
            }
            state[`show${part}`] = checkbox.checked;
            autoFitPending = true;
            rebuildFlower();
        });
    });

    ['tipStyle', 'centerStyle', 'leafStyle', 'leafLayout', 'leafletCount', 'bouquetVariety', 'potMode', 'drainagePattern', 'randomScope'].forEach(key => {
        if (!ui[key]) return;
        ui[key].addEventListener('change', e => {
            const val = key === 'leafletCount' ? +e.target.value : e.target.value;
            applyControlChange(key, val);
        });
    });

    if (ui.chkAdvanced) {
        ui.chkAdvanced.addEventListener('change', e => {
            state.showAdvanced = e.target.checked;
            applyAdvancedVisibility();
        });
    }

    ui.chkConnectors.addEventListener('change', e => {
        state.useConnectors = e.target.checked;
        rebuildFlower();
    });

    ui.chkBreeze.addEventListener('change', e => {
        state.enableBreeze = e.target.checked;
        if (!state.enableBreeze) {
            flowerGroup.rotation.set(0, 0, 0);
            if (selectionBoxHelper) selectionBoxHelper.update();
        }
    });

    ui.colorPicker.addEventListener('input', e => applyControlChange('color', e.target.value));
    ui.centerColorPicker.addEventListener('input', e => applyControlChange('centerColor', e.target.value));
    ui.stemColorPicker.addEventListener('input', e => applyControlChange('stemColor', e.target.value));
    ui.potColorPicker.addEventListener('input', e => { state.potColor = e.target.value; rebuildFlower(); });

    ui.saveRecipeBtn.addEventListener('click', () => {
        const jsonBlob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(jsonBlob);
        link.download = 'floraforge-recipe.json';
        link.click();
        showToast('Saved recipe JSON!');
    });

    ui.loadRecipeBtn.addEventListener('click', () => ui.recipeFileInput.click());
    ui.recipeFileInput.addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = evt => {
            try {
                selectedStemIndex = null;
                state.stemOverrides = {};
                Object.assign(state, JSON.parse(evt.target.result));
                autoFitPending = true;
                syncUIFromState();
                showToast('Loaded flower recipe!');
            } catch {
                showToast('Invalid FloraForge recipe file.', 3500);
            }
            ui.recipeFileInput.value = '';
        };
        reader.readAsText(file);
    });

    ui.export3mfBtn.addEventListener('click', () => export3MF(flowerGroup, state, showToast));
    ui.exportStlBtn.addEventListener('click', () => exportSTL(flowerGroup, state, showToast));

    setupAccordionDrawers();
    applyAdvancedVisibility();
}

// --- Smooth Accordion Drawers ---
function setupAccordionDrawers() {
    document.querySelectorAll('details.drawer').forEach(details => {
        const summary = details.querySelector('summary');
        const content = details.querySelector('.drawer-body');
        let animation = null;
        let isClosing = false;
        let isExpanding = false;

        summary.addEventListener('click', e => {
            e.preventDefault();
            details.style.overflow = 'hidden';

            if (isClosing || !details.open) {
                details.style.height = `${details.offsetHeight}px`;
                details.open = true;

                requestAnimationFrame(() => {
                    isExpanding = true;
                    const startHeight = `${details.offsetHeight}px`;
                    const endHeight = `${summary.offsetHeight + content.offsetHeight}px`;

                    if (animation) animation.cancel();
                    animation = details.animate(
                        { height: [startHeight, endHeight] },
                        { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
                    );
                    content.animate(
                        { opacity: [0, 1], transform: ['translateY(-6px)', 'translateY(0)'] },
                        { duration: 240, easing: 'ease-out' }
                    );

                    animation.onfinish = () => {
                        details.style.height = '';
                        details.style.overflow = '';
                        isExpanding = false;
                        animation = null;
                    };
                });
            } else if (isExpanding || details.open) {
                isClosing = true;
                const startHeight = `${details.offsetHeight}px`;
                const endHeight = `${summary.offsetHeight}px`;

                if (animation) animation.cancel();
                animation = details.animate(
                    { height: [startHeight, endHeight] },
                    { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
                );
                content.animate(
                    { opacity: [1, 0], transform: ['translateY(0)', 'translateY(-4px)'] },
                    { duration: 180, easing: 'ease-in' }
                );

                animation.onfinish = () => {
                    details.open = false;
                    details.style.height = '';
                    details.style.overflow = '';
                    isClosing = false;
                    animation = null;
                };
            }
        });
    });
}

// --- Render Loop ---
function renderLoop(timeMs) {
    requestAnimationFrame(renderLoop);
    const elapsedSec = (timeMs || 0) * 0.001;

    if (Math.abs(1.0 - popScale) > 0.001) {
        popScale += (1.0 - popScale) * 0.16;
        flowerGroup.scale.setScalar(popScale);
    } else if (flowerGroup.scale.x !== 1.0) {
        flowerGroup.scale.setScalar(1);
    }

    if (state.enableBreeze) {
        flowerGroup.rotation.z = Math.sin(elapsedSec * 1.4) * 0.025;
        flowerGroup.rotation.x = Math.cos(elapsedSec * 1.1) * 0.016;
    }

    if (selectionBoxHelper) {
        selectionBoxHelper.update();
    }

    renderer.render(scene, camera);
}

initializeUI();
rebuildFlower();
renderLoop();
