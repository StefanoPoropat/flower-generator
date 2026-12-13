import { buildDicePlate } from './dice-geometry.js';
import { export3MF, exportSTL } from './exporters.js';

// --- State & Presets ---
const state = {
  fullSet: false,
  dieType: 'd20',
  useCustomN: false,
  customFaces: 14,
  customShape: 'trapezohedron',
  bodyColor: '#1e293b',
  numColor: '#f59e0b',
  dieSize: 22,
  fontStyle: 'classic',
  maxSymbol: 'number',
  fontScale: 1.0,
  engraveDepth: 0.65,
  showInlays: true,
  plateGap: 14,
  showAdvanced: false,
  turntable: false
};

const PRESETS = {
  'Obsidian Gold': {
    bodyColor: '#1e293b',
    numColor: '#f59e0b',
    fontStyle: 'classic',
    maxSymbol: 'star'
  },
  'Ruby Paladin': {
    bodyColor: '#9f1239',
    numColor: '#fef08a',
    fontStyle: 'runic',
    maxSymbol: 'crown'
  },
  'Cyber Neon': {
    bodyColor: '#0f172a',
    numColor: '#38bdf8',
    fontStyle: 'modern',
    maxSymbol: 'number'
  },
  'Ivory Classic': {
    bodyColor: '#f8fafc',
    numColor: '#dc2626',
    fontStyle: 'classic',
    maxSymbol: 'number'
  }
};

const SLIDER_GROUPS = {
  'sliders-geometry': [
    { key: 'dieSize', label: 'Die Diameter (mm)', min: 14, max: 42, step: 1 }
  ],
  'sliders-numbers': [
    { key: 'fontScale', label: 'Number Size Scale', min: 0.65, max: 1.4, step: 0.05 },
    { key: 'engraveDepth', label: 'Inlay Recess Depth (mm)', min: 0.45, max: 1.2, step: 0.05, advanced: true }
  ],
  'sliders-plate': [
    { key: 'plateGap', label: 'Set Spacing Gap (mm)', min: 8, max: 24, step: 1, advanced: true }
  ]
};

// --- DOM Elements ---
const ui = {
  dims: document.getElementById('dims'),
  presets: document.getElementById('presets'),
  toast: document.getElementById('toast'),
  chkFullSet: document.getElementById('chkFullSet'),
  standardDieRow: document.getElementById('standardDieRow'),
  dieType: document.getElementById('dieType'),
  chkCustomN: document.getElementById('chkCustomN'),
  customNControls: document.getElementById('customNControls'),
  customFaces: document.getElementById('customFaces'),
  customShape: document.getElementById('customShape'),
  bodyColorPicker: document.getElementById('bodyColorPicker'),
  numColorPicker: document.getElementById('numColorPicker'),
  chkAdvanced: document.getElementById('chkAdvanced'),
  fontStyle: document.getElementById('fontStyle'),
  maxSymbol: document.getElementById('maxSymbol'),
  chkInlays: document.getElementById('chkInlays'),
  chkTurntable: document.getElementById('chkTurntable'),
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

scene.add(new THREE.GridHelper(140, 14, 0x3b3f4a, 0x22252c));
scene.add(new THREE.AmbientLight(0xffffff, 0.6));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
keyLight.position.set(45, 90, 55);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x8ab4f8, 0.65);
rimLight.position.set(-50, 45, -45);
scene.add(rimLight);

const diceGroup = new THREE.Group();
scene.add(diceGroup);

let popScale = 1.0;
let autoFitPending = true;
let activeRolls = [];

// --- Orbit, Pan & Zoom ---
let isOrbiting = false;
let isPanning = false;
let prevMouseX = 0;
let prevMouseY = 0;
let camYaw = 0.65;
let camPitch = 0.85;
let camDist = 65;
const camTarget = new THREE.Vector3(0, 10, 0);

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
  prevMouseX = e.clientX;
  prevMouseY = e.clientY;
});

window.addEventListener('mouseup', () => {
  isOrbiting = false;
  isPanning = false;
});

window.addEventListener('mousemove', e => {
  const dx = e.clientX - prevMouseX;
  const dy = e.clientY - prevMouseY;
  prevMouseX = e.clientX;
  prevMouseY = e.clientY;

  if (isOrbiting) {
    camYaw -= dx * 0.008;
    camPitch = Math.max(0.05, Math.min(Math.PI - 0.05, camPitch - dy * 0.008));
    updateCameraPosition();
  } else if (isPanning) {
    camTarget.y = Math.max(-60, Math.min(80, camTarget.y + dy * 0.15));
    updateCameraPosition();
  }
});

renderer.domElement.addEventListener('wheel', e => {
  camDist = Math.max(18, Math.min(300, camDist + e.deltaY * 0.08));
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

function applyAdvancedVisibility() {
  const showAdv = Boolean(state.showAdvanced);
  document.querySelectorAll('[data-advanced="true"]').forEach(el => {
    el.style.display = showAdv ? '' : 'none';
  });
}

function updateModeVisibility() {
  ui.customNControls.style.display = state.useCustomN ? 'block' : 'none';
  ui.standardDieRow.style.display = (!state.fullSet && !state.useCustomN) ? 'flex' : 'none';
}

function resetAllDiceTransforms() {
  activeRolls = [];
  diceGroup.position.set(0, 0, 0);
  diceGroup.rotation.set(0, 0, 0);

  diceGroup.children.forEach(holder => {
    holder.rotation.y = 0;
    const dieObj = holder.children[0];
    if (dieObj && dieObj.userData.restQuat) {
      dieObj.quaternion.copy(dieObj.userData.restQuat);
      dieObj.position.y = dieObj.userData.restY;
    }
  });
}

// --- Core Scene Rebuilder ---
function rebuildDice() {
  while (diceGroup.children.length > 0) {
    const child = diceGroup.children[0];
    if (child.geometry) child.geometry.dispose();
    diceGroup.remove(child);
  }

  const materials = {
    body: new THREE.MeshStandardMaterial({
      color: state.bodyColor,
      roughness: 0.45,
      metalness: 0.08,
      flatShading: true
    }),
    number: new THREE.MeshStandardMaterial({
      color: state.numColor,
      roughness: 0.35,
      metalness: 0.15,
      flatShading: true
    })
  };

  buildDicePlate(diceGroup, materials, state);
  resetAllDiceTransforms();
  diceGroup.updateMatrixWorld(true);

  const bbox = new THREE.Box3().setFromObject(diceGroup);
  const dims = new THREE.Vector3();
  bbox.getSize(dims);

  camTarget.set(0, dims.y * 0.5, 0);

  if (autoFitPending) {
    const maxDim = Math.max(dims.x, dims.y, dims.z);
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    camDist = Math.max(38, Math.min(280, (maxDim / (2 * Math.tan(fovRad / 2))) * 1.6));
    autoFitPending = false;
  }

  updateCameraPosition();
  ui.dims.textContent = `Size: ${dims.x.toFixed(1)} × ${dims.z.toFixed(1)} × ${dims.y.toFixed(1)} mm`;
  popScale = 0.95;
}

// --- UI Sync & Per-Die Multi-Axis Tumble Roll ---
function syncUIFromState() {
  ui.chkFullSet.checked = state.fullSet;
  ui.dieType.value = state.dieType;
  ui.chkCustomN.checked = state.useCustomN;
  ui.customFaces.value = state.customFaces;
  ui.customShape.value = state.customShape;
  ui.bodyColorPicker.value = state.bodyColor;
  ui.numColorPicker.value = state.numColor;
  ui.fontStyle.value = state.fontStyle;
  ui.maxSymbol.value = state.maxSymbol;
  ui.chkInlays.checked = state.showInlays;
  ui.chkAdvanced.checked = state.showAdvanced;

  Object.values(SLIDER_GROUPS).flat().forEach(def => {
    const slider = document.getElementById(`in-${def.key}`);
    const label = document.getElementById(`v-${def.key}`);
    if (slider && label) {
      slider.value = state[def.key];
      label.textContent = state[def.key];
    }
  });

  updateModeVisibility();
  applyAdvancedVisibility();
  rebuildDice();
}

function triggerTestRoll() {
  const maxFaces = state.useCustomN
    ? Math.max(3, Math.min(100, Math.round(Number(state.customFaces) || 14)))
    : (state.dieType === 'd100' ? 10 : Number(state.dieType.replace(/\D/g, '')) || 20);

  const rolled = state.dieType === 'd100' && !state.useCustomN && !state.fullSet
    ? `${Math.floor(Math.random() * 10)}0`
    : Math.floor(1 + Math.random() * maxFaces);

  activeRolls = [];
  diceGroup.children.forEach((holder, idx) => {
    const dieObj = holder.children[0];
    if (!dieObj || !dieObj.userData.restQuat) return;

    dieObj.quaternion.copy(dieObj.userData.restQuat);
    dieObj.position.y = dieObj.userData.restY;

    const axis = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2
    ).normalize();

    activeRolls.push({
      dieObj,
      delayFrames: idx * 3,
      yOffset: 0,
      vy: 1.55 + Math.random() * 0.45,
      spinAxis: axis,
      spinSpeed: 0.28 + Math.random() * 0.14,
      bounces: 0,
      settleProgress: 0,
      startSettleQuat: new THREE.Quaternion()
    });
  });

  showToast(`🎲 Rolled: ${rolled}!`);
}

function getExportLabelParams() {
  const tag = state.fullSet
    ? (state.useCustomN ? `7set-plus-d${state.customFaces}` : '7die-set')
    : (state.useCustomN ? `d${state.customFaces}` : state.dieType);
  return {
    bodyColor: state.bodyColor,
    numColor: state.numColor,
    customTag: tag
  };
}

function clampCustomFacesInput(rawVal) {
  const parsed = Math.round(Number(rawVal));
  if (!Number.isFinite(parsed) || parsed <= 3) return 3;
  if (parsed >= 100) return 100;
  return parsed;
}

// --- UI Event Wiring ---
function initializeUI() {
  Object.entries(PRESETS).forEach(([name, presetVals]) => {
    const btn = document.createElement('button');
    btn.className = 'pill-btn';
    btn.textContent = name;
    btn.addEventListener('click', () => {
      Object.assign(state, presetVals);
      syncUIFromState();
    });
    ui.presets.appendChild(btn);
  });

  const rollBtn = document.createElement('button');
  rollBtn.className = 'pill-btn random-btn';
  rollBtn.textContent = '🎲 Roll Die Preview';
  rollBtn.addEventListener('click', triggerTestRoll);
  ui.presets.appendChild(rollBtn);

  Object.entries(SLIDER_GROUPS).forEach(([containerId, defs]) => {
    const container = document.getElementById(containerId);
    if (!container) return;

    defs.forEach(def => {
      const wrapper = document.createElement('div');
      wrapper.className = 'ctrl';
      if (def.advanced) wrapper.dataset.advanced = 'true';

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
        const val = +e.target.value;
        valSpan.textContent = val;
        state[def.key] = val;
        rebuildDice();
      });

      wrapper.append(labelEl, inputEl);
      container.appendChild(wrapper);
    });
  });

  ui.chkFullSet.addEventListener('change', e => {
    state.fullSet = e.target.checked;
    autoFitPending = true;
    updateModeVisibility();
    rebuildDice();
  });

  ui.chkCustomN.addEventListener('change', e => {
    state.useCustomN = e.target.checked;
    autoFitPending = true;
    updateModeVisibility();
    rebuildDice();
  });

  ui.customFaces.addEventListener('input', e => {
    const rawStr = e.target.value.trim();
    if (rawStr === '') return;
    const clamped = clampCustomFacesInput(rawStr);
    if (Number(rawStr) > 100 || Number(rawStr) < 0) {
      e.target.value = clamped;
    }
    state.customFaces = clamped;
    rebuildDice();
  });

  ui.customFaces.addEventListener('change', e => {
    const clamped = clampCustomFacesInput(e.target.value);
    e.target.value = clamped;
    state.customFaces = clamped;
    rebuildDice();
  });

  ['dieType', 'customShape', 'fontStyle', 'maxSymbol'].forEach(key => {
    ui[key].addEventListener('change', e => {
      state[key] = e.target.value;
      rebuildDice();
    });
  });

  ui.bodyColorPicker.addEventListener('input', e => {
    state.bodyColor = e.target.value;
    rebuildDice();
  });

  ui.numColorPicker.addEventListener('input', e => {
    state.numColor = e.target.value;
    rebuildDice();
  });

  ui.chkInlays.addEventListener('change', e => {
    state.showInlays = e.target.checked;
    rebuildDice();
  });

  ui.chkAdvanced.addEventListener('change', e => {
    state.showAdvanced = e.target.checked;
    applyAdvancedVisibility();
  });

  ui.chkTurntable.addEventListener('change', e => {
    state.turntable = e.target.checked;
    if (!state.turntable) {
      diceGroup.children.forEach(holder => {
        holder.rotation.y = 0;
      });
    }
  });

  ui.saveRecipeBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'diceforge-recipe.json';
    link.click();
    showToast('Saved dice recipe JSON!');
  });

  ui.loadRecipeBtn.addEventListener('click', () => ui.recipeFileInput.click());
  ui.recipeFileInput.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = evt => {
      try {
        const loaded = JSON.parse(evt.target.result);
        loaded.customFaces = clampCustomFacesInput(loaded.customFaces ?? 14);
        Object.assign(state, loaded);
        autoFitPending = true;
        syncUIFromState();
        showToast('Loaded dice recipe!');
      } catch {
        showToast('Invalid DiceForge recipe file.', 3500);
      }
      ui.recipeFileInput.value = '';
    };
    reader.readAsText(file);
  });

  ui.export3mfBtn.addEventListener('click', () => {
    resetAllDiceTransforms();
    export3MF(diceGroup, getExportLabelParams(), showToast);
  });

  ui.exportStlBtn.addEventListener('click', () => {
    resetAllDiceTransforms();
    exportSTL(diceGroup, getExportLabelParams(), showToast);
  });

  setupAccordionDrawers();
  applyAdvancedVisibility();
  updateModeVisibility();
}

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

const deltaQuat = new THREE.Quaternion();

function renderLoop() {
  requestAnimationFrame(renderLoop);

  if (Math.abs(1.0 - popScale) > 0.001) {
    popScale += (1.0 - popScale) * 0.16;
    diceGroup.scale.setScalar(popScale);
  } else if (diceGroup.scale.x !== 1.0) {
    diceGroup.scale.setScalar(1);
  }

  if (activeRolls.length > 0) {
    for (let i = activeRolls.length - 1; i >= 0; i--) {
      const r = activeRolls[i];
      if (r.delayFrames > 0) {
        r.delayFrames -= 1;
        continue;
      }

      if (r.bounces <= 2) {
        r.vy -= 0.095;
        r.yOffset += r.vy;

        deltaQuat.setFromAxisAngle(r.spinAxis, r.spinSpeed);
        r.dieObj.quaternion.premultiply(deltaQuat);

        const airLift = (r.dieObj.userData.dieHeight || 16) * 0.22;
        r.dieObj.position.y = r.dieObj.userData.restY + Math.max(0, r.yOffset) + (r.yOffset > 0 ? airLift : 0);

        if (r.yOffset <= 0 && r.vy < 0) {
          r.yOffset = 0;
          r.bounces += 1;
          if (r.bounces <= 2) {
            r.vy = Math.abs(r.vy) * 0.44;
            r.spinSpeed *= 0.45;
            r.spinAxis.set(
              r.spinAxis.x + (Math.random() - 0.5) * 0.6,
              r.spinAxis.y + (Math.random() - 0.5) * 0.6,
              r.spinAxis.z + (Math.random() - 0.5) * 0.6
            ).normalize();
          } else {
            r.startSettleQuat.copy(r.dieObj.quaternion);
            r.settleProgress = 0;
          }
        }
      } else {
        r.settleProgress = Math.min(1, r.settleProgress + 0.14);
        const eased = 1 - Math.pow(1 - r.settleProgress, 3);
        r.dieObj.quaternion.copy(r.startSettleQuat).slerp(r.dieObj.userData.restQuat, eased);
        r.dieObj.position.y = r.dieObj.userData.restY;

        if (r.settleProgress >= 1) {
          r.dieObj.quaternion.copy(r.dieObj.userData.restQuat);
          r.dieObj.position.y = r.dieObj.userData.restY;
          activeRolls.splice(i, 1);
        }
      }
    }
  } else if (state.turntable) {
    diceGroup.children.forEach(holder => {
      holder.rotation.y += 0.01;
    });
  }

  renderer.render(scene, camera);
}

initializeUI();
rebuildDice();
renderLoop();
