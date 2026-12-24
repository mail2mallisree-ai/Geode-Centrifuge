const gameCanvas = document.getElementById("game-canvas");
const context = gameCanvas.getContext("2d");
const canvas = document.getElementById("cave-background");
const canvasContext = canvas.getContext("2d");
const machineCanvas = document.getElementById("centrifuge-machine");
const machineContext = machineCanvas.getContext("2d");
const oreCanvas = document.getElementById("ore-sprites");
const oreContext = oreCanvas.getContext("2d");
const collectionCount = document.getElementById("collection-count");
const collectionMeter = document.getElementById("collection-meter");
const collectionLog = document.getElementById("collection-log");
const playerHealthCount = document.getElementById("player-health-count");
const playerHealthMeter = document.getElementById("player-health-meter");
const gameStatePanel = document.getElementById("game-state");
const gameStateTitle = document.getElementById("game-state-title");
const gameStateMessage = document.getElementById("game-state-message");
const gameStateAction = document.getElementById("game-state-action");
const actionFeedback = document.getElementById("action-feedback");
const restartButton = document.getElementById("restart-button");
const levelStatus = document.getElementById("level-status");
const oreTypeLegend = document.getElementById("ore-type-legend");
const barrierStatusLabel = document.getElementById("barrier-status");
const barrierPhaseLabel = document.getElementById("barrier-phase-label");
const barrierPhaseMeter = document.getElementById("barrier-phase-meter");
const introControls = document.getElementById("intro-controls");
const advancedControls = document.getElementById("advanced-controls");
const backgroundBuffer = document.createElement("canvas");
const backgroundContext = backgroundBuffer.getContext("2d");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let caveBackgroundReady = false;

if (!context || !canvasContext || !machineContext || !oreContext || !collectionCount ||
    !collectionMeter || !collectionLog || !playerHealthCount || !playerHealthMeter ||
    !gameStatePanel || !gameStateTitle ||
    !gameStateMessage || !gameStateAction || !actionFeedback || !restartButton || !levelStatus ||
    !oreTypeLegend || !barrierStatusLabel ||
    !barrierPhaseLabel || !barrierPhaseMeter || !introControls || !advancedControls ||
    !backgroundContext) {
  throw new Error("Unable to initialize the game canvases.");
}

const width = gameCanvas.width;
const height = gameCanvas.height;
const pixelScale = 0.5;
let animationTime = 0;
let previousFrameTime = 0;
const pressedKeys = new Set();
let activePointerId = null;
let playerMoveTarget = null;
const maxSpinSpeed = 4.5;
const SHARD_DAMAGE = 25;
const SHARD_INVULNERABILITY_TIME = 1;

const GAME_STATES = Object.freeze({
  MENU: "menu",
  PLAYING: "playing",
  WINNING: "winning",
  LOSING: "losing"
});

const BARRIER_STATES = Object.freeze({
  ACTIVE: "active",
  INACTIVE: "inactive"
});

const BARRIER_PHASE_DURATION = 5;
const MAX_LEVELS = 2;

const gameState = {
  current: GAME_STATES.MENU,
  level: 1,
  levelsCompleted: 0,
  collection: {
    collected: 0,
    total: 0
  }
};

const LEVEL_DRUM_LAYOUTS = {
  1: [
    {
      id: "left", label: "DRUM 01", x: width * 0.36, y: height / 2, radius: 48,
      spinDirection: 1, separationFactor: 1.1, collectorInnerRadius: 38, collectorOuterRadius: 44,
      color: "#70eaff", labelSide: "below"
    },
    {
      id: "right", label: "DRUM 02", x: width * 0.64, y: height / 2, radius: 48,
      spinDirection: -1, separationFactor: 1.1, collectorInnerRadius: 38, collectorOuterRadius: 44,
      color: "#b89aff", labelSide: "below"
    }
  ],
  2: [
    {
      id: "alpha", label: "NODE A", x: width * 0.5, y: height * 0.28, radius: 46,
      spinDirection: 1, separationFactor: 1.15, collectorInnerRadius: 37, collectorOuterRadius: 43,
      color: "#70eaff", labelSide: "above"
    },
    {
      id: "beta", label: "NODE B", x: width * 0.32, y: height * 0.7, radius: 46,
      spinDirection: -1, separationFactor: 1.35, collectorInnerRadius: 37, collectorOuterRadius: 43,
      color: "#c184ff", labelSide: "below"
    },
    {
      id: "gamma", label: "NODE C", x: width * 0.68, y: height * 0.7, radius: 46,
      spinDirection: 1, separationFactor: 0.95, collectorInnerRadius: 37, collectorOuterRadius: 43,
      color: "#ffe27a", labelSide: "below"
    }
  ]
};

const LEVEL_SHARD_POSITIONS = {
  1: [
    [width * 0.36 - 34, height / 2 - 34],
    [width * 0.64 + 34, height / 2 - 34],
    [width * 0.36 - 34, height / 2 + 34],
    [width * 0.64 + 34, height / 2 + 34]
  ],
  2: [
    [width * 0.5 - 36, height * 0.28 - 28],
    [width * 0.5 + 36, height * 0.28 - 28],
    [width * 0.32 - 35, height * 0.7 - 27],
    [width * 0.68 + 35, height * 0.7 - 27]
  ]
};

const player = {
  x: width / 2,
  y: height / 2,
  previousX: width / 2,
  previousY: height / 2,
  radius: 12,
  speed: 3,
  health: 100,
  baseSpeed: 3,
  barrierEffect: "none",
  invulnerabilityTime: 0
};

const gameObjects = {
  centrifuge: {
    x: width / 2,
    y: height / 2,
    rotation: 0,
    angularVelocity: 0
  },
  densityDrums: [],
  barriers: [
    {
      id: "red", label: "Red", color: "#ff6378", effect: "block", angle: 0,
      innerRadius: 18, outerRadius: 40, thickness: 4, state: BARRIER_STATES.INACTIVE,
      interaction: "idle", lastInteraction: "none"
    },
    {
      id: "amber", label: "Amber", color: "#ffc763", effect: "slow", angle: (Math.PI * 2) / 3,
      innerRadius: 18, outerRadius: 40, thickness: 4, state: BARRIER_STATES.INACTIVE,
      interaction: "idle", lastInteraction: "none"
    },
    {
      id: "cyan", label: "Cyan", color: "#62edff", effect: "pass", angle: (Math.PI * 4) / 3,
      innerRadius: 18, outerRadius: 40, thickness: 4, state: BARRIER_STATES.INACTIVE,
      interaction: "idle", lastInteraction: "none"
    }
  ],
  shards: [
    {
      id: "shard-northwest", baseX: width * 0.36 - 34, baseY: height / 2 - 34, x: 0, y: 0,
      radius: 11, hazardRadius: 25, color: "#ff7cf4",
      facetColor: "rgba(255, 219, 255, 0.72)", phase: 0.2, driftX: 6, driftY: 4,
      rotationSpeed: 0.7, rotation: 0
    },
    {
      id: "shard-northeast", baseX: width * 0.64 + 34, baseY: height / 2 - 34, x: 0, y: 0,
      radius: 10, hazardRadius: 24, color: "#77efff",
      facetColor: "rgba(218, 255, 255, 0.72)", phase: 1.8, driftX: 5, driftY: 6,
      rotationSpeed: -0.8, rotation: 0
    },
    {
      id: "shard-southwest", baseX: width * 0.36 - 34, baseY: height / 2 + 34, x: 0, y: 0,
      radius: 12, hazardRadius: 26, color: "#a98aff",
      facetColor: "rgba(239, 225, 255, 0.72)", phase: 3.1, driftX: 7, driftY: 5,
      rotationSpeed: 0.55, rotation: 0
    },
    {
      id: "shard-southeast", baseX: width * 0.64 + 34, baseY: height / 2 + 34, x: 0, y: 0,
      radius: 10, hazardRadius: 24, color: "#ff9d73",
      facetColor: "rgba(255, 238, 216, 0.72)", phase: 4.7, driftX: 4, driftY: 7,
      rotationSpeed: -0.65, rotation: 0
    }
  ],
  collectors: [],
  ores: [],
  collectedOres: []
};

const drumsById = new Map();
const collectorsByDrum = new Map();

function configureLevelLayout(level) {
  const layout = LEVEL_DRUM_LAYOUTS[level === 1 ? 1 : 2];
  const drumEntries = layout.map((entry) => {
    const {
      collectorInnerRadius,
      collectorOuterRadius,
      ...drum
    } = entry;
    return { ...drum, rotation: 0 };
  });

  gameObjects.densityDrums.splice(0, gameObjects.densityDrums.length, ...drumEntries);
  gameObjects.collectors.splice(
    0,
    gameObjects.collectors.length,
    ...layout.map((entry) => ({
      id: `${entry.id}-collector`,
      name: entry.label.replace("NODE ", ""),
      drumId: entry.id,
      x: entry.x,
      y: entry.y,
      innerRadius: entry.collectorInnerRadius,
      outerRadius: entry.collectorOuterRadius,
      collectedOres: []
    }))
  );
  drumsById.clear();
  gameObjects.densityDrums.forEach((drum) => drumsById.set(drum.id, drum));
  collectorsByDrum.clear();
  gameObjects.collectors.forEach((collector) => collectorsByDrum.set(collector.drumId, collector));

  const shardPositions = LEVEL_SHARD_POSITIONS[level === 1 ? 1 : 2];
  gameObjects.shards.forEach((shard, index) => {
    [shard.baseX, shard.baseY] = shardPositions[index];
    shard.x = shard.baseX;
    shard.y = shard.baseY;
    shard.previousX = shard.x;
    shard.previousY = shard.y;
    shard.rotation = 0;
  });
}

configureLevelLayout(gameState.level);

const barrierCycle = {
  index: -1,
  elapsed: 0,
  manualOverride: false
};

const ORE_TYPES = Object.freeze({
  iron: {
    label: "Iron",
    density: 2.6,
    glow: "#a6c1d5",
    dark: "#354b64",
    light: "#d8e6ee",
    edge: "#7189a2",
    facet: "rgba(227, 242, 255, 0.68)",
    shape: [[-1, -0.25], [-0.62, -0.9], [0.18, -1], [0.92, -0.48], [0.78, 0.55], [0.12, 1], [-0.84, 0.62]]
  },
  copper: {
    label: "Copper",
    density: 2.2,
    glow: "#ff9b61",
    dark: "#8d4936",
    light: "#ffc18a",
    edge: "#bd6644",
    facet: "rgba(255, 220, 164, 0.65)",
    shape: [[-1, -0.35], [-0.55, -0.95], [0.28, -0.82], [0.88, -0.42], [1, 0.3], [0.36, 0.94], [-0.58, 0.8], [-0.9, 0.2]]
  },
  quartz: {
    label: "Quartz",
    density: 1,
    glow: "#68f2ff",
    dark: "#337c9c",
    light: "#efffff",
    edge: "#64c4e1",
    facet: "rgba(165, 250, 255, 0.72)",
    shape: [[0, -1], [0.65, -0.32], [0.55, 0.62], [0, 1], [-0.62, 0.28], [-0.48, -0.6]]
  },
  amethyst: {
    label: "Amethyst",
    density: 1.3,
    glow: "#c184ff",
    dark: "#62439e",
    light: "#f0ddff",
    edge: "#9b6bd3",
    facet: "rgba(220, 183, 255, 0.7)",
    shape: [[-0.8, -0.45], [-0.28, -0.95], [0.28, -0.72], [0.86, -0.12], [0.58, 0.76], [-0.18, 1], [-0.92, 0.32]]
  },
  gold: {
    label: "Gold",
    density: 3.2,
    glow: "#ffe27a",
    dark: "#94702c",
    light: "#fff2ac",
    edge: "#d6a83f",
    facet: "rgba(255, 251, 192, 0.75)",
    shape: [[-0.88, -0.5], [-0.28, -0.92], [0.42, -0.78], [1, -0.12], [0.72, 0.68], [0.05, 0.92], [-0.72, 0.6], [-1, 0.05]]
  },
  obsidian: {
    label: "Obsidian",
    density: 1.8,
    glow: "#a28bff",
    dark: "#302d53",
    light: "#bcb2e8",
    edge: "#68639d",
    facet: "rgba(220, 214, 255, 0.68)",
    shape: [[-0.92, -0.12], [-0.48, -0.82], [0.1, -1], [0.42, -0.35], [0.95, -0.1], [0.55, 0.88], [-0.22, 0.68], [-0.72, 0.95]]
  }
});

function renderOreTypeLegend() {
  Object.values(ORE_TYPES).forEach((oreType) => {
    const item = document.createElement("li");
    const swatch = document.createElement("span");
    const label = document.createElement("span");
    swatch.className = "ore-type-swatch";
    swatch.setAttribute("aria-hidden", "true");
    swatch.style.setProperty("--ore-color", oreType.glow);
    label.textContent = `${oreType.label} · ${oreType.density}`;
    item.appendChild(swatch);
    item.appendChild(label);
    oreTypeLegend.appendChild(item);
  });
}

renderOreTypeLegend();

function createOreCollection() {
  const oreSeeds = gameState.level === 1
    ? [
      ["iron", "left", -0.35, 13],
      ["copper", "left", 1.65, 20],
      ["quartz", "left", 3.5, 15],
      ["gold", "left", 5.2, 22],
      ["amethyst", "right", 0.45, 19],
      ["obsidian", "right", 2.45, 14],
      ["copper", "right", 4.15, 23],
      ["quartz", "right", 5.6, 12]
    ]
    : [
      ["iron", "alpha", -0.4, 14],
      ["quartz", "alpha", 1.3, 18],
      ["gold", "alpha", 3.1, 16],
      ["copper", "alpha", 5.2, 21],
      ["amethyst", "beta", 0.15, 15],
      ["obsidian", "beta", 1.8, 20],
      ["iron", "beta", 3.35, 18],
      ["gold", "beta", 5.2, 13],
      ["copper", "gamma", 0.65, 19],
      ["quartz", "gamma", 2.4, 13],
      ["obsidian", "gamma", 4.0, 21],
      ["amethyst", "gamma", 5.6, 16]
    ];

  return oreSeeds.map(([type, drumId, angle, orbitRadius], index) => {
    const drum = gameObjects.densityDrums.find((candidate) => candidate.id === drumId);
    if (!drum) {
      throw new Error(`Missing centrifuge drum "${drumId}" for ore initialization.`);
    }

    const radius = 5 + (index % 3);
    const x = drum.x + Math.cos(angle) * orbitRadius;
    const y = drum.y + Math.sin(angle) * orbitRadius;

    return {
      id: `ore-${index + 1}`,
      type,
      drumId,
      angle,
      baseOrbitRadius: orbitRadius,
      orbitRadius,
      radius,
      density: ORE_TYPES[type].density,
      spinFactor: 0.9 + (index % 3) * 0.16,
      orbitDirection: 1,
      separated: false,
      x,
      y,
      previousX: x,
      previousY: y,
      velocityX: 0,
      velocityY: 0,
      hazardCooldown: 0,
      hazardFlashTime: 0
    };
  });
}

gameObjects.ores.push(...createOreCollection());
gameState.collection.total = gameObjects.ores.length;

function updateCollectionProgress() {
  collectionCount.textContent = `${gameState.collection.collected} / ${gameState.collection.total}`;
  collectionMeter.max = gameState.collection.total;
  collectionMeter.value = gameState.collection.collected;
  collectionLog.textContent = gameObjects.collectedOres.length
    ? gameObjects.collectedOres.map((ore) => `${ORE_TYPES[ore.type].label} · ${ore.collectorName}`).join("  |  ")
    : "No ores collected yet";
  collectionMeter.setAttribute(
    "aria-label",
    `${gameState.collection.collected} of ${gameState.collection.total} ores collected`
  );
}

function updatePlayerHealthStatus() {
  playerHealthCount.textContent = `${player.health}%`;
  playerHealthMeter.value = player.health;
  playerHealthMeter.setAttribute("aria-label", `${player.health}% player integrity`);
}

let actionFeedbackTimeout = 0;

function showActionFeedback(message, type = "success", color = "#8dffbe") {
  actionFeedback.textContent = message;
  actionFeedback.dataset.type = type;
  actionFeedback.style.setProperty("--feedback-color", color);
  actionFeedback.hidden = false;
  window.clearTimeout(actionFeedbackTimeout);
  actionFeedbackTimeout = window.setTimeout(() => {
    actionFeedback.hidden = true;
  }, 1800);
}

function clearActionFeedback() {
  window.clearTimeout(actionFeedbackTimeout);
  actionFeedbackTimeout = 0;
  actionFeedback.textContent = "";
  actionFeedback.hidden = true;
}

function updateGameStatus() {
  const stateMessages = {
    [GAME_STATES.MENU]: ["Geode Centrifuge", "Press Enter to start"],
    [GAME_STATES.PLAYING]: ["Playing", "Collect every ore to complete the level"],
    [GAME_STATES.WINNING]: ["Level complete!", "Press Enter to continue"],
    [GAME_STATES.LOSING]: ["Game over", "Press Enter to retry this level, or R to restart the campaign"]
  };
  const [defaultTitle, defaultMessage] = stateMessages[gameState.current];
  const introductoryMenu = gameState.current === GAME_STATES.MENU && gameState.level === 1;
  const campaignComplete = gameState.current === GAME_STATES.WINNING &&
    gameState.level === MAX_LEVELS && gameState.levelsCompleted === MAX_LEVELS;
  const title = campaignComplete
    ? "Campaign complete!"
    : introductoryMenu
      ? "Level 1 · Introductory centrifuge"
      : defaultTitle;
  const message = campaignComplete
    ? "You cleared both levels. Press Enter or R to replay."
    : introductoryMenu
      ? "Press Enter to begin. Spin both drums and collect all 8 ores in the outer rings."
      : gameState.current === GAME_STATES.MENU && gameState.level >= 2
        ? "Campaign paused. Press Enter to start a new run."
        : defaultMessage;

  if (!title || !message) {
    throw new Error(`Unknown game state "${gameState.current}".`);
  }

  gameStateTitle.textContent = title;
  gameStateMessage.textContent = message;
  gameStatePanel.hidden = gameState.current === GAME_STATES.PLAYING;
  restartButton.hidden = gameState.current !== GAME_STATES.PLAYING;
  const actionLabels = {
    [GAME_STATES.MENU]: gameState.level >= 2 ? "Start new run" : "Start Level 1",
    [GAME_STATES.PLAYING]: "",
    [GAME_STATES.WINNING]: gameState.level < MAX_LEVELS ? "Continue to Level 2" : "Start new run",
    [GAME_STATES.LOSING]: `Retry Level ${gameState.level}`
  };
  gameStateAction.textContent = actionLabels[gameState.current];
  gameStateAction.hidden = gameState.current === GAME_STATES.PLAYING;
  const levelOneProgress = gameState.levelsCompleted >= 1
    ? "complete"
    : gameState.level === 1 && gameState.current !== GAME_STATES.MENU
      ? "active"
      : "ready";
  const levelTwoProgress = gameState.levelsCompleted >= 2
    ? "complete"
    : gameState.level >= 2
      ? gameState.current === GAME_STATES.MENU
        ? "paused"
        : "active"
      : gameState.levelsCompleted === 1
        ? "unlocked"
        : "locked";
  const shardStatus = gameState.level >= 2 ? "shards on" : "shards off";
  levelStatus.textContent = `L1 ${levelOneProgress} · L2 ${levelTwoProgress} · ${gameObjects.densityDrums.length} nodes · ${shardStatus}`;
  introControls.hidden = gameState.level !== 1;
  advancedControls.hidden = gameState.level === 1;
  updateBarrierPhaseDisplay();
}

let lastBarrierStatus = "";
let lastBarrierPhaseText = "";

function updateBarrierPhaseDisplay() {
  const phase = gameObjects.barriers[barrierCycle.index];
  const label = phase
    ? `Barrier phase: ${phase.label}${barrierCycle.manualOverride ? " · manual" : ""}${gameState.current !== GAME_STATES.PLAYING ? " · paused" : ""}`
    : "Barrier phase: waiting to start";

  if (label !== lastBarrierPhaseText) {
    barrierPhaseLabel.textContent = label;
    lastBarrierPhaseText = label;
  }

  barrierPhaseLabel.dataset.phase = phase ? phase.id : "none";
  barrierPhaseMeter.max = BARRIER_PHASE_DURATION;
  barrierPhaseMeter.value = barrierCycle.elapsed;
  barrierPhaseMeter.style.accentColor = phase ? phase.color : "#92f2ff";
}

function updateBarrierStatus() {
  const status = gameObjects.barriers
    .map((barrier, index) => `${index + 1} ${barrier.label}: ${barrier.state}`)
    .join(" · ");
  const activeBarrier = gameObjects.barriers.find((barrier) => barrier.state === BARRIER_STATES.ACTIVE);

  if (status !== lastBarrierStatus) {
    barrierStatusLabel.textContent = status;
    lastBarrierStatus = status;
  }
  barrierStatusLabel.dataset.phase = activeBarrier ? activeBarrier.id : "none";
}

function activateBarrierPhase(index, manualOverride = false, elapsed = 0) {
  const phase = gameObjects.barriers[index];
  if (!phase) {
    throw new Error(`Unknown centrifuge barrier phase "${index}".`);
  }

  barrierCycle.index = index;
  barrierCycle.elapsed = elapsed;
  barrierCycle.manualOverride = manualOverride;
  gameObjects.barriers.forEach((barrier, barrierIndex) => {
    barrier.state = barrierIndex === index ? BARRIER_STATES.ACTIVE : BARRIER_STATES.INACTIVE;
    barrier.interaction = "idle";
    barrier.lastInteraction = "none";
  });
  updateBarrierStatus();
  updateBarrierPhaseDisplay();
}

function resetBarrierCycle() {
  barrierCycle.index = -1;
  barrierCycle.elapsed = 0;
  barrierCycle.manualOverride = false;
  gameObjects.barriers.forEach((barrier) => {
    barrier.state = BARRIER_STATES.INACTIVE;
    barrier.interaction = "idle";
    barrier.lastInteraction = "none";
  });
  updateBarrierStatus();
  updateBarrierPhaseDisplay();
}

function selectBarrierPhase(index) {
  if (gameState.current !== GAME_STATES.PLAYING || gameState.level < 2) {
    return;
  }

  activateBarrierPhase(index, true);
  const phase = gameObjects.barriers[index];
  showActionFeedback(`${phase.label} barrier active`, "barrier", phase.color);
}

function updateBarrierCycle(delta) {
  if (gameState.current !== GAME_STATES.PLAYING || gameState.level < 2 || delta <= 0) {
    return;
  }

  if (barrierCycle.index < 0) {
    activateBarrierPhase(0);
    return;
  }

  barrierCycle.elapsed += delta;
  if (barrierCycle.elapsed >= BARRIER_PHASE_DURATION) {
    const phasesElapsed = Math.floor(barrierCycle.elapsed / BARRIER_PHASE_DURATION);
    const phaseIndex = (barrierCycle.index + phasesElapsed) % gameObjects.barriers.length;
    const elapsedInPhase = barrierCycle.elapsed % BARRIER_PHASE_DURATION;
    activateBarrierPhase(phaseIndex, false, elapsedInPhase);
    return;
  }

  updateBarrierPhaseDisplay();
}

function setBarrierActive(id, active) {
  const barrier = gameObjects.barriers.find((candidate) => candidate.id === id);
  if (!barrier) {
    throw new Error(`Unknown centrifuge barrier "${id}".`);
  }

  barrier.state = active ? BARRIER_STATES.ACTIVE : BARRIER_STATES.INACTIVE;
  barrier.interaction = "idle";
  barrier.lastInteraction = "none";
  updateBarrierStatus();
}

function toggleBarrier(id) {
  const barrier = gameObjects.barriers.find((candidate) => candidate.id === id);
  if (!barrier) {
    throw new Error(`Unknown centrifuge barrier "${id}".`);
  }
  if (gameState.current === GAME_STATES.PLAYING) {
    if (gameState.level >= 2) {
      selectBarrierPhase(gameObjects.barriers.indexOf(barrier));
    }
    return barrier.state;
  }
  setBarrierActive(id, barrier.state !== BARRIER_STATES.ACTIVE);
  return barrier.state;
}

updateBarrierStatus();

function resetOreCollection() {
  const ores = createOreCollection();
  gameObjects.ores.splice(0, gameObjects.ores.length, ...ores);
  gameObjects.collectedOres.length = 0;
  gameObjects.collectors.forEach((collector) => {
    collector.collectedOres.length = 0;
  });
  gameState.collection.collected = 0;
  gameState.collection.total = ores.length;
  updateCollectionProgress();
}

updateCollectionProgress();
updatePlayerHealthStatus();
updateGameStatus();

function requireGameState(expectedState, action) {
  if (gameState.current !== expectedState) {
    throw new Error(`Cannot ${action} while the game is ${gameState.current}.`);
  }
}

function resetCurrentLevel() {
  clearActionFeedback();
  playerMoveTarget = null;
  activePointerId = null;
  configureLevelLayout(gameState.level);
  player.x = width / 2;
  player.y = height / 2;
  player.previousX = player.x;
  player.previousY = player.y;
  player.health = 100;
  player.invulnerabilityTime = 0;
  player.speed = player.baseSpeed;
  player.barrierEffect = "none";
  gameObjects.centrifuge.rotation = 0;
  gameObjects.centrifuge.angularVelocity = 0;
  gameObjects.densityDrums.forEach((drum) => {
    drum.rotation = 0;
  });
  resetOreCollection();
  pressedKeys.clear();
  gameState.current = GAME_STATES.PLAYING;
  if (gameState.level >= 2) {
    activateBarrierPhase(0);
  } else {
    resetBarrierCycle();
  }
  updatePlayerHealthStatus();
  updateGameStatus();
}

function startGame() {
  if (gameState.current === GAME_STATES.PLAYING) {
    throw new Error("Cannot start a new game while a game is already in progress.");
  }

  restartRun();
}

function restartRun() {
  gameState.level = 1;
  gameState.levelsCompleted = 0;
  resetCurrentLevel();
}

function retryLevel() {
  requireGameState(GAME_STATES.LOSING, "retry a level");
  resetCurrentLevel();
}

function completeLevel() {
  requireGameState(GAME_STATES.PLAYING, "complete a level");
  if (gameState.level > MAX_LEVELS || gameState.collection.collected !== gameState.collection.total) {
    throw new Error("Cannot complete a level until every ore has been collected.");
  }

  gameState.levelsCompleted += 1;
  gameState.current = GAME_STATES.WINNING;
  updateGameStatus();
}

function advanceLevel() {
  requireGameState(GAME_STATES.WINNING, "advance to the next level");
  if (gameState.level !== 1 || gameState.levelsCompleted !== 1) {
    throw new Error("Level 2 unlocks only after completing Level 1.");
  }

  gameState.level = MAX_LEVELS;
  resetCurrentLevel();
}

function loseGame() {
  requireGameState(GAME_STATES.PLAYING, "lose the game");
  gameState.current = GAME_STATES.LOSING;
  pressedKeys.clear();
  playerMoveTarget = null;
  activePointerId = null;
  updateGameStatus();
}

function returnToMenu() {
  pressedKeys.clear();
  playerMoveTarget = null;
  activePointerId = null;
  clearActionFeedback();
  gameState.current = GAME_STATES.MENU;
  updateGameStatus();
}

window.geodeGame = {
  states: GAME_STATES,
  state: gameState,
  player,
  objects: gameObjects,
  start: startGame,
  completeLevel,
  advanceLevel,
  lose: loseGame,
  restart: restartRun,
  returnToMenu,
  toggleBarrier,
  setBarrierActive
};

function performPrimaryAction() {
  if (gameState.current === GAME_STATES.MENU) {
    startGame();
  } else if (gameState.current === GAME_STATES.LOSING) {
    retryLevel();
  } else if (gameState.current === GAME_STATES.WINNING) {
    if (gameState.level < MAX_LEVELS) {
      advanceLevel();
    } else {
      startGame();
    }
  }
}

function updatePlayerMoveTarget(event) {
  const bounds = gameCanvas.getBoundingClientRect();
  if (bounds.width <= 0 || bounds.height <= 0) {
    return;
  }

  playerMoveTarget = {
    x: Math.max(
      player.radius,
      Math.min(width - player.radius, (event.clientX - bounds.left) * width / bounds.width)
    ),
    y: Math.max(
      player.radius,
      Math.min(height - player.radius, (event.clientY - bounds.top) * height / bounds.height)
    )
  };
}

gameStateAction.addEventListener("click", performPrimaryAction);
restartButton.addEventListener("click", restartRun);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  if (key === "arrowleft" || key === "arrowright") {
    event.preventDefault();
  }

  if (key === "enter" && !event.repeat) {
    if (event.target !== gameStateAction) {
      performPrimaryAction();
    }
    return;
  }

  if (key === "r" && !event.repeat) {
    event.preventDefault();
    restartRun();
    return;
  }

  if (key === "escape") {
    returnToMenu();
    return;
  }

  if (["1", "2", "3"].includes(key) && !event.repeat) {
    if (gameState.current === GAME_STATES.PLAYING) {
      selectBarrierPhase(Number(key) - 1);
    } else {
      toggleBarrier(gameObjects.barriers[Number(key) - 1].id);
    }
    return;
  }

  if (!event.repeat && ["arrowleft", "arrowright", "a", "d", "i", "j", "k", "l"].includes(key)) {
    pressedKeys.add(key);
  }
});

gameCanvas.addEventListener("pointerdown", (event) => {
  if (gameState.current !== GAME_STATES.PLAYING || event.button !== 0) {
    return;
  }

  event.preventDefault();
  activePointerId = event.pointerId;
  gameCanvas.setPointerCapture(event.pointerId);
  updatePlayerMoveTarget(event);
});

gameCanvas.addEventListener("pointermove", (event) => {
  if (event.pointerId === activePointerId) {
    updatePlayerMoveTarget(event);
  }
});

gameCanvas.addEventListener("pointerup", (event) => {
  if (event.pointerId === activePointerId) {
    activePointerId = null;
  }
});

gameCanvas.addEventListener("pointercancel", (event) => {
  if (event.pointerId === activePointerId) {
    activePointerId = null;
    playerMoveTarget = null;
  }
});

gameCanvas.addEventListener("wheel", (event) => {
  if (gameState.current !== GAME_STATES.PLAYING) {
    return;
  }

  event.preventDefault();
  const spinDirection = Math.sign(event.deltaY);
  if (spinDirection === 0) {
    return;
  }

  gameObjects.centrifuge.angularVelocity = Math.max(
    -maxSpinSpeed,
    Math.min(maxSpinSpeed, gameObjects.centrifuge.angularVelocity + spinDirection * 0.9)
  );
  showActionFeedback(
    `Drums spinning ${spinDirection > 0 ? ">" : "<"}`,
    "spin",
    "#92f2ff"
  );
}, { passive: false });

window.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => {
  pressedKeys.clear();
  playerMoveTarget = null;
  activePointerId = null;
});

function getBarrierSegment(barrier, drum) {
  const startX = drum.x + Math.cos(barrier.angle) * barrier.innerRadius;
  const startY = drum.y + Math.sin(barrier.angle) * barrier.innerRadius;
  const endX = drum.x + Math.cos(barrier.angle) * barrier.outerRadius;
  const endY = drum.y + Math.sin(barrier.angle) * barrier.outerRadius;
  return { startX, startY, endX, endY };
}

function closestPointOnSegment(x, y, segment) {
  const deltaX = segment.endX - segment.startX;
  const deltaY = segment.endY - segment.startY;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  const projection = lengthSquared === 0
    ? 0
    : Math.max(0, Math.min(1, ((x - segment.startX) * deltaX + (y - segment.startY) * deltaY) / lengthSquared));
  return {
    x: segment.startX + projection * deltaX,
    y: segment.startY + projection * deltaY
  };
}

function pointToSegmentDistance(x, y, segment) {
  const closest = closestPointOnSegment(x, y, segment);
  return Math.hypot(x - closest.x, y - closest.y);
}

function segmentsIntersect(first, second) {
  const orientation = (ax, ay, bx, by, cx, cy) =>
    (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const firstStart = orientation(first.startX, first.startY, first.endX, first.endY, second.startX, second.startY);
  const firstEnd = orientation(first.startX, first.startY, first.endX, first.endY, second.endX, second.endY);
  const secondStart = orientation(second.startX, second.startY, second.endX, second.endY, first.startX, first.startY);
  const secondEnd = orientation(second.startX, second.startY, second.endX, second.endY, first.endX, first.endY);
  return firstStart * firstEnd < 0 && secondStart * secondEnd < 0;
}

function segmentToSegmentDistance(first, second) {
  if (segmentsIntersect(first, second)) {
    return 0;
  }

  return Math.min(
    pointToSegmentDistance(first.startX, first.startY, second),
    pointToSegmentDistance(first.endX, first.endY, second),
    pointToSegmentDistance(second.startX, second.startY, first),
    pointToSegmentDistance(second.endX, second.endY, first)
  );
}

function updatePlayerMovement(delta) {
  if (gameState.current !== GAME_STATES.PLAYING || delta <= 0) {
    return;
  }

  let horizontal = Number(pressedKeys.has("l")) - Number(pressedKeys.has("j"));
  let vertical = Number(pressedKeys.has("k")) - Number(pressedKeys.has("i"));
  player.previousX = player.x;
  player.previousY = player.y;
  let magnitude = Math.hypot(horizontal, vertical);
  if (magnitude > 0) {
    playerMoveTarget = null;
  } else if (playerMoveTarget) {
    const deltaX = playerMoveTarget.x - player.x;
    const deltaY = playerMoveTarget.y - player.y;
    const targetDistance = Math.hypot(deltaX, deltaY);
    const maxDistance = player.speed * 60 * delta;
    if (targetDistance <= maxDistance) {
      player.x = playerMoveTarget.x;
      player.y = playerMoveTarget.y;
      playerMoveTarget = null;
      return;
    }

    horizontal = deltaX / targetDistance;
    vertical = deltaY / targetDistance;
    magnitude = 1;
  }

  if (magnitude === 0) {
    return;
  }

  const distance = player.speed * 60 * delta / magnitude;
  player.x = Math.max(
    player.radius,
    Math.min(width - player.radius, player.x + horizontal * distance)
  );
  player.y = Math.max(
    player.radius,
    Math.min(height - player.radius, player.y + vertical * distance)
  );
}

function updatePlayerBarrierInteractions() {
  player.speed = player.baseSpeed;
  player.barrierEffect = "none";

  for (const barrier of gameObjects.barriers) {
    if (barrier.state !== BARRIER_STATES.ACTIVE) {
      continue;
    }

    for (const drum of gameObjects.densityDrums) {
      const segment = getBarrierSegment(barrier, drum);
      const closest = closestPointOnSegment(player.x, player.y, segment);
      const distance = Math.hypot(player.x - closest.x, player.y - closest.y);
      if (distance > player.radius + barrier.thickness / 2) {
        continue;
      }

      barrier.interaction = barrier.effect === "block"
        ? "blocking"
        : barrier.effect === "slow"
          ? "slowing"
          : "passing";
      barrier.lastInteraction = barrier.interaction;

      if (barrier.effect === "block") {
        let normalX = player.x - closest.x;
        let normalY = player.y - closest.y;
        if (distance === 0) {
          const segmentX = segment.endX - segment.startX;
          const segmentY = segment.endY - segment.startY;
          normalX = -segmentY;
          normalY = segmentX;
        }
        const normalLength = Math.hypot(normalX, normalY) || 1;
        const separation = Math.max(0, player.radius + barrier.thickness / 2 - distance - 0.1);
        player.x += (normalX / normalLength) * separation;
        player.y += (normalY / normalLength) * separation;
        player.barrierEffect = "blocked";
      } else if (barrier.effect === "slow") {
        player.speed = Math.min(player.speed, player.baseSpeed * 0.45);
        player.barrierEffect = "slowed";
      } else if (player.barrierEffect === "none") {
        player.barrierEffect = "passing";
      }
    }
  }
}

function updateShardPositions(time) {
  if (gameState.level < 2) {
    for (const shard of gameObjects.shards) {
      shard.x = shard.baseX;
      shard.y = shard.baseY;
      shard.previousX = shard.x;
      shard.previousY = shard.y;
      shard.rotation = 0;
    }
    return;
  }

  for (const shard of gameObjects.shards) {
    shard.previousX = shard.x;
    shard.previousY = shard.y;
    shard.x = shard.baseX + Math.sin(time * 1.1 + shard.phase) * shard.driftX;
    shard.y = shard.baseY + Math.cos(time * 1.4 + shard.phase) * shard.driftY;
    shard.rotation = time * shard.rotationSpeed + shard.phase;
  }
}

function updatePlayerShardCollision(delta) {
  if (gameState.current !== GAME_STATES.PLAYING || gameState.level < 2 || delta <= 0) {
    return;
  }

  player.invulnerabilityTime = Math.max(0, player.invulnerabilityTime - delta);
  if (player.invulnerabilityTime > 0) {
    return;
  }

  const playerMovement = {
    startX: player.previousX,
    startY: player.previousY,
    endX: player.x,
    endY: player.y
  };
  const shard = gameObjects.shards.find((candidate) => {
    const shardMovement = {
      startX: candidate.previousX,
      startY: candidate.previousY,
      endX: candidate.x,
      endY: candidate.y
    };
    return segmentToSegmentDistance(playerMovement, shardMovement) <=
      candidate.hazardRadius + player.radius;
  });
  if (!shard) {
    return;
  }

  player.health = Math.max(0, player.health - SHARD_DAMAGE);
  player.invulnerabilityTime = SHARD_INVULNERABILITY_TIME;
  player.x = gameObjects.centrifuge.x;
  player.y = gameObjects.centrifuge.y;
  playerMoveTarget = null;
  activePointerId = null;
  ["i", "j", "k", "l"].forEach((key) => pressedKeys.delete(key));
  player.speed = player.baseSpeed;
  player.barrierEffect = "none";
  updatePlayerHealthStatus();

  if (player.health === 0) {
    loseGame();
  }
}

function findSafeOrePosition(ore, drum, collector) {
  const radius = Math.max(
    ore.baseOrbitRadius,
    Math.min(ore.orbitRadius, collector.innerRadius - ore.radius - 3)
  );

  for (let step = 1; step <= 48; step += 1) {
    const side = step % 2 === 1 ? 1 : -1;
    const angle = ore.angle + side * Math.ceil(step / 2) * 0.28;
    const x = drum.x + Math.cos(angle) * radius;
    const y = drum.y + Math.sin(angle) * radius;
    const safe = gameObjects.shards.every((shard) =>
      Math.hypot(x - shard.x, y - shard.y) > shard.hazardRadius + ore.radius
    );

    if (safe) {
      return { angle, radius, x, y };
    }
  }

  return null;
}

function updateOreMovement(delta) {
  gameObjects.barriers.forEach((barrier) => {
    barrier.interaction = "idle";
  });

  if (gameState.current !== GAME_STATES.PLAYING || delta <= 0) {
    gameObjects.ores.forEach((ore) => {
      ore.velocityX = 0;
      ore.velocityY = 0;
    });
    return;
  }

  const spin = gameObjects.centrifuge.angularVelocity;

  for (let oreIndex = gameObjects.ores.length - 1; oreIndex >= 0; oreIndex -= 1) {
    const ore = gameObjects.ores[oreIndex];
    ore.hazardCooldown = Math.max(0, ore.hazardCooldown - delta);
    ore.hazardFlashTime = Math.max(0, ore.hazardFlashTime - delta);
    const drum = drumsById.get(ore.drumId);
    if (!drum) {
      throw new Error(`Missing centrifuge drum "${ore.drumId}" for ore "${ore.id}".`);
    }

    const collector = collectorsByDrum.get(ore.drumId);
    if (!collector) {
      throw new Error(`Missing collector zone for ore "${ore.id}".`);
    }

    const drumSpin = spin * drum.spinDirection;
    const targetRadius = Math.min(
      ore.baseOrbitRadius + drumSpin * drumSpin * ore.density * drum.separationFactor,
      collector.innerRadius - ore.radius
    );
    const radiusEase = 1 - Math.exp(-5 * delta);

    ore.previousX = ore.x;
    ore.previousY = ore.y;
    const previousAngle = ore.angle;
    const previousOrbitRadius = ore.orbitRadius;
    ore.angle += drumSpin * ore.spinFactor * ore.orbitDirection * delta;
    ore.orbitRadius += (targetRadius - ore.orbitRadius) * radiusEase;
    ore.x = drum.x + Math.cos(ore.angle) * ore.orbitRadius;
    ore.y = drum.y + Math.sin(ore.angle) * ore.orbitRadius;

    const movementSegment = {
      startX: ore.previousX,
      startY: ore.previousY,
      endX: ore.x,
      endY: ore.y
    };
    for (const barrier of gameObjects.barriers) {
      if (barrier.state !== BARRIER_STATES.ACTIVE) {
        continue;
      }

      const barrierSegment = getBarrierSegment(barrier, drum);
      if (segmentToSegmentDistance(movementSegment, barrierSegment) > ore.radius + barrier.thickness / 2) {
        continue;
      }

      barrier.interaction = barrier.effect === "block"
        ? "blocking"
        : barrier.effect === "slow"
          ? "slowing"
          : "passing";
      barrier.lastInteraction = barrier.interaction;

      if (barrier.effect === "block") {
        ore.orbitDirection *= -1;
        const direction = Math.sign(drumSpin * ore.spinFactor * ore.orbitDirection) || -1;
        const clearance = (ore.radius + barrier.thickness) / Math.max(ore.orbitRadius, 1);
        ore.angle = barrier.angle + direction * clearance;
        ore.orbitRadius = previousOrbitRadius;
        ore.x = drum.x + Math.cos(ore.angle) * ore.orbitRadius;
        ore.y = drum.y + Math.sin(ore.angle) * ore.orbitRadius;
        break;
      }

      if (barrier.effect === "slow") {
        ore.angle = previousAngle + (ore.angle - previousAngle) * 0.45;
        ore.x = drum.x + Math.cos(ore.angle) * ore.orbitRadius;
        ore.y = drum.y + Math.sin(ore.angle) * ore.orbitRadius;
      }
    }

    let deflectedByShard = false;
    if (gameState.level >= 2 && ore.hazardCooldown === 0) {
      const shard = gameObjects.shards.find((candidate) => {
        const shardMovement = {
          startX: candidate.previousX,
          startY: candidate.previousY,
          endX: candidate.x,
          endY: candidate.y
        };
        return segmentToSegmentDistance(movementSegment, shardMovement) <=
          candidate.hazardRadius + ore.radius;
      });

      if (shard) {
        const safePosition = findSafeOrePosition(ore, drum, collector);
        ore.orbitDirection *= -1;
        if (safePosition) {
          ore.angle = safePosition.angle;
          ore.orbitRadius = safePosition.radius;
          ore.x = safePosition.x;
          ore.y = safePosition.y;
        }
        ore.previousX = ore.x;
        ore.previousY = ore.y;
        ore.hazardCooldown = 0.8;
        ore.hazardFlashTime = 0.35;
        deflectedByShard = true;
      }
    }

    movementSegment.endX = ore.x;
    movementSegment.endY = ore.y;
    ore.velocityX = (ore.x - ore.previousX) / delta;
    ore.velocityY = (ore.y - ore.previousY) / delta;

    const nearestCenterDistance = pointToSegmentDistance(
      collector.x,
      collector.y,
      movementSegment
    );
    const farthestCenterDistance = Math.max(
      Math.hypot(ore.previousX - collector.x, ore.previousY - collector.y),
      Math.hypot(ore.x - collector.x, ore.y - collector.y)
    );
    const nearestOreEdge = Math.max(0, nearestCenterDistance - ore.radius);
    const farthestOreEdge = farthestCenterDistance + ore.radius;
    const overlapsCollector = !deflectedByShard &&
      nearestOreEdge <= collector.outerRadius &&
      farthestOreEdge >= collector.innerRadius - 0.35;

    if (overlapsCollector) {
      ore.separated = true;
      collector.collectedOres.push(ore.id);
      gameObjects.collectedOres.push({
        id: ore.id,
        type: ore.type,
        density: ore.density,
        drumId: ore.drumId,
        collectorId: collector.id,
        collectorName: collector.name
      });
      gameObjects.ores.splice(oreIndex, 1);
      gameState.collection.collected += 1;
      updateCollectionProgress();
      showActionFeedback(
        `${ORE_TYPES[ore.type].label} collected · ${collector.name}`,
        "success"
      );

      if (gameState.collection.collected === gameState.collection.total) {
        completeLevel();
      }
    }
  }
}

function drawOreSprite(ore, time) {
  const appearance = ORE_TYPES[ore.type];
  const radius = ore.radius;
  const x = Math.round(ore.x);
  const y = Math.round(ore.y);
  const hazardFlash = ore.hazardFlashTime > 0;

  oreContext.save();
  oreContext.translate(x, y);
  oreContext.rotate(ore.angle * 0.12);
  oreContext.beginPath();
  appearance.shape.forEach(([pointX, pointY], index) => {
    const drawX = pointX * radius;
    const drawY = pointY * radius;
    if (index === 0) {
      oreContext.moveTo(drawX, drawY);
    } else {
      oreContext.lineTo(drawX, drawY);
    }
  });
  oreContext.closePath();

  const pulse = (Math.sin(time * 2 + ore.angle) + 1) / 2;
  oreContext.shadowColor = hazardFlash ? "#ffffff" : appearance.glow;
  oreContext.shadowBlur = hazardFlash ? 10 : 4 + pulse * 4;
  const fill = oreContext.createLinearGradient(-radius, -radius, radius, radius);
  fill.addColorStop(0, appearance.light);
  fill.addColorStop(0.52, appearance.edge);
  fill.addColorStop(1, appearance.dark);
  oreContext.fillStyle = fill;
  oreContext.fill();
  oreContext.shadowBlur = 0;
  oreContext.strokeStyle = hazardFlash ? "#ffffff" : appearance.light;
  oreContext.lineWidth = 1;
  oreContext.stroke();

  oreContext.beginPath();
  oreContext.moveTo(0, 0);
  oreContext.lineTo(appearance.shape[0][0] * radius, appearance.shape[0][1] * radius);
  oreContext.lineTo(appearance.shape[1][0] * radius, appearance.shape[1][1] * radius);
  oreContext.lineTo(appearance.shape[2][0] * radius, appearance.shape[2][1] * radius);
  oreContext.closePath();
  oreContext.fillStyle = appearance.facet;
  oreContext.fill();

  oreContext.fillStyle = "#ffffff";
  oreContext.globalAlpha = 0.8;
  oreContext.fillRect(-radius * 0.22, -radius * 0.5, 2, 2);
  oreContext.restore();
}

function drawOres(time) {
  if (oreCanvas.width !== gameCanvas.width || oreCanvas.height !== gameCanvas.height) {
    oreCanvas.width = gameCanvas.width;
    oreCanvas.height = gameCanvas.height;
  }

  oreContext.setTransform(oreCanvas.width / width, 0, 0, oreCanvas.height / height, 0, 0);
  oreContext.clearRect(0, 0, width, height);
  oreContext.imageSmoothingEnabled = false;
  gameObjects.ores.forEach((ore) => drawOreSprite(ore, time));
  drawResonantShards(time);
  drawPlayer(time);
}

const RESONANT_SHARD_SHAPE = [
  [-0.16, -1], [0.23, -0.62], [0.72, -0.39], [0.38, 0.02],
  [0.82, 0.62], [0.08, 0.43], [-0.48, 1], [-0.39, 0.22], [-0.78, -0.42]
];

function drawResonantShards(time) {
  if (gameState.level < 2) {
    return;
  }

  gameObjects.shards.forEach((shard) => {
    const pulse = (Math.sin(time * 5 + shard.phase) + 1) / 2;
    const radius = shard.radius;
    const active = gameState.level >= 2;
    const shardColor = active ? shard.color : "#657681";
    const facetColor = active ? shard.facetColor : "rgba(182, 198, 205, 0.42)";

    oreContext.save();
    oreContext.translate(Math.round(shard.x), Math.round(shard.y));
    oreContext.beginPath();
    oreContext.arc(0, 0, shard.hazardRadius, 0, Math.PI * 2);
    oreContext.strokeStyle = shardColor;
    oreContext.lineWidth = 1;
    oreContext.globalAlpha = active ? 0.18 + pulse * 0.16 : 0.07;
    oreContext.setLineDash([2, 4]);
    oreContext.shadowColor = shardColor;
    oreContext.shadowBlur = active ? 4 + pulse * 5 : 1;
    oreContext.stroke();
    oreContext.setLineDash([]);
    oreContext.globalAlpha = 1;
    oreContext.rotate(shard.rotation);

    oreContext.beginPath();
    RESONANT_SHARD_SHAPE.forEach(([pointX, pointY], index) => {
      const x = pointX * radius;
      const y = pointY * radius;
      if (index === 0) {
        oreContext.moveTo(x, y);
      } else {
        oreContext.lineTo(x, y);
      }
    });
    oreContext.closePath();
    oreContext.shadowColor = shardColor;
    oreContext.shadowBlur = active ? 7 + pulse * 7 : 1;
    const fill = oreContext.createLinearGradient(0, -radius, 0, radius);
    fill.addColorStop(0, active ? "#ffffff" : "#b7c3ca");
    fill.addColorStop(0.35, shardColor);
    fill.addColorStop(1, active ? "#281d45" : "#26323a");
    oreContext.fillStyle = fill;
    oreContext.fill();
    oreContext.shadowBlur = 0;
    oreContext.strokeStyle = facetColor;
    oreContext.lineWidth = 1;
    oreContext.stroke();
    oreContext.beginPath();
    oreContext.moveTo(0, 0);
    oreContext.lineTo(RESONANT_SHARD_SHAPE[0][0] * radius, RESONANT_SHARD_SHAPE[0][1] * radius);
    oreContext.lineTo(RESONANT_SHARD_SHAPE[2][0] * radius, RESONANT_SHARD_SHAPE[2][1] * radius);
    oreContext.lineTo(RESONANT_SHARD_SHAPE[4][0] * radius, RESONANT_SHARD_SHAPE[4][1] * radius);
    oreContext.closePath();
    oreContext.fillStyle = facetColor;
    oreContext.fill();
    oreContext.restore();
  });
}

function drawPlayer(time) {
  const colors = {
    blocked: "#ff6378",
    slowed: "#ffc763",
    passing: "#62edff",
    none: "#e5ffff"
  };
  const color = player.invulnerabilityTime > 0 ? "#ff6378" : colors[player.barrierEffect];
  const pulse = (Math.sin(time * 5) + 1) / 2;

  if (playerMoveTarget) {
    oreContext.save();
    oreContext.translate(Math.round(playerMoveTarget.x), Math.round(playerMoveTarget.y));
    oreContext.globalAlpha = 0.55 + pulse * 0.35;
    oreContext.strokeStyle = "#92f2ff";
    oreContext.lineWidth = 1;
    oreContext.setLineDash([2, 3]);
    oreContext.beginPath();
    oreContext.arc(0, 0, 8, 0, Math.PI * 2);
    oreContext.stroke();
    oreContext.setLineDash([]);
    oreContext.beginPath();
    oreContext.moveTo(-3, 0);
    oreContext.lineTo(3, 0);
    oreContext.moveTo(0, -3);
    oreContext.lineTo(0, 3);
    oreContext.stroke();
    oreContext.restore();
  }

  oreContext.save();
  oreContext.translate(Math.round(player.x), Math.round(player.y));
  oreContext.globalAlpha = player.invulnerabilityTime > 0 && Math.floor(time * 18) % 2 === 0
    ? 0.35
    : 1;
  oreContext.beginPath();
  oreContext.arc(0, 0, player.radius, 0, Math.PI * 2);
  oreContext.fillStyle = "rgba(10, 22, 36, 0.9)";
  oreContext.fill();
  oreContext.strokeStyle = color;
  oreContext.lineWidth = 2;
  oreContext.shadowColor = color;
  oreContext.shadowBlur = 5 + pulse * 5;
  oreContext.stroke();
  oreContext.beginPath();
  oreContext.arc(0, 0, 3 + pulse, 0, Math.PI * 2);
  oreContext.fillStyle = color;
  oreContext.fill();
  oreContext.restore();
}

function resizeBackgroundBuffer() {
  const bufferWidth = Math.max(1, Math.round(gameCanvas.width * pixelScale));
  const bufferHeight = Math.max(1, Math.round(gameCanvas.height * pixelScale));

  if (canvas.width !== gameCanvas.width || canvas.height !== gameCanvas.height) {
    canvas.width = gameCanvas.width;
    canvas.height = gameCanvas.height;
    caveBackgroundReady = false;
  }

  if (backgroundBuffer.width !== bufferWidth || backgroundBuffer.height !== bufferHeight) {
    backgroundBuffer.width = bufferWidth;
    backgroundBuffer.height = bufferHeight;
    caveBackgroundReady = false;
  }

  backgroundContext.setTransform(bufferWidth / width, 0, 0, bufferHeight / height, 0, 0);
}

function drawCrystal(x, y, crystalWidth, crystalHeight, pointsDown, colors, time, shape = 0) {
  const halfWidth = crystalWidth / 2;
  const profile = shape % 3;
  const shoulderFraction = [0.72, 0.65, 0.79][profile];
  const leftShoulderInset = [0.32, 0.25, 0.37][profile];
  const rightShoulderInset = [0.34, 0.28, 0.4][profile];
  const tipOffset = [0, -0.07, 0.09][profile] * crystalWidth;
  const shoulderY = pointsDown
    ? y + crystalHeight * shoulderFraction
    : y + crystalHeight * (1 - shoulderFraction);
  const tipY = pointsDown ? y + crystalHeight : y;
  const baseY = pointsDown ? y : y + crystalHeight;
  const leftShoulderX = x - crystalWidth * leftShoulderInset;
  const rightShoulderX = x + crystalWidth * rightShoulderInset;
  const tipX = x + tipOffset;
  const pulse = (Math.sin(time * 1.4 + x * 0.027 + y * 0.011) + 1) / 2;

  backgroundContext.save();
  backgroundContext.beginPath();
  backgroundContext.moveTo(x - halfWidth, baseY);
  backgroundContext.lineTo(leftShoulderX, shoulderY);
  backgroundContext.lineTo(tipX, tipY);
  backgroundContext.lineTo(rightShoulderX, shoulderY);
  backgroundContext.lineTo(x + halfWidth, baseY);
  backgroundContext.closePath();

  backgroundContext.shadowColor = colors.glow;
  backgroundContext.shadowBlur = 7 + pulse * 5;
  const fill = backgroundContext.createLinearGradient(x - halfWidth, 0, x + halfWidth, 0);
  fill.addColorStop(0, colors.shadow);
  fill.addColorStop(0.48, colors.light);
  fill.addColorStop(1, colors.edge);
  backgroundContext.fillStyle = fill;
  backgroundContext.globalAlpha = 0.88 + pulse * 0.12;
  backgroundContext.fill();
  backgroundContext.globalAlpha = 1;
  backgroundContext.shadowBlur = 0;
  backgroundContext.strokeStyle = colors.outline;
  backgroundContext.lineWidth = 2;
  backgroundContext.stroke();

  backgroundContext.beginPath();
  backgroundContext.moveTo(x - halfWidth, baseY);
  backgroundContext.lineTo(x, shoulderY);
  backgroundContext.lineTo(tipX, tipY);
  backgroundContext.lineTo(rightShoulderX, shoulderY);
  backgroundContext.lineTo(x + halfWidth, baseY);
  backgroundContext.closePath();
  backgroundContext.fillStyle = colors.facet;
  backgroundContext.fill();

  backgroundContext.beginPath();
  backgroundContext.moveTo(tipX, tipY);
  backgroundContext.lineTo(x, shoulderY);
  backgroundContext.strokeStyle = colors.highlight;
  backgroundContext.globalAlpha = 0.8;
  backgroundContext.lineWidth = 1;
  backgroundContext.stroke();
  backgroundContext.restore();
}

function drawRockWall(pathPoints, fillColors, gradientStart, gradientEnd) {
  backgroundContext.beginPath();
  backgroundContext.moveTo(pathPoints[0][0], pathPoints[0][1]);
  for (let i = 1; i < pathPoints.length; i += 1) {
    backgroundContext.lineTo(pathPoints[i][0], pathPoints[i][1]);
  }
  backgroundContext.closePath();

  const fill = backgroundContext.createLinearGradient(0, gradientStart, 0, gradientEnd);
  fill.addColorStop(0, fillColors[0]);
  fill.addColorStop(1, fillColors[1]);
  backgroundContext.fillStyle = fill;
  backgroundContext.fill();
  backgroundContext.strokeStyle = "rgba(102, 151, 177, 0.28)";
  backgroundContext.lineWidth = 2;
  backgroundContext.stroke();
}

function drawRockDetails() {
  const details = [
    [18, 182, 18, 5], [37, 187, 9, 3], [24, 345, 14, 4], [44, 350, 8, 3],
    [754, 166, 17, 5], [738, 171, 8, 3], [752, 384, 14, 4], [731, 390, 9, 3],
    [203, 24, 17, 4], [222, 29, 9, 3], [576, 26, 18, 4], [558, 32, 9, 3],
    [217, 568, 16, 4], [237, 563, 9, 3], [579, 566, 17, 4], [560, 560, 8, 3]
  ];

  backgroundContext.save();
  details.forEach(([x, y, detailWidth, detailHeight], index) => {
    backgroundContext.fillStyle = index % 2 === 0
      ? "rgba(108, 153, 170, 0.28)"
      : "rgba(6, 14, 26, 0.38)";
    backgroundContext.fillRect(x, y, detailWidth, detailHeight);
  });
  backgroundContext.restore();
}

function drawCave(time) {
  const backdrop = backgroundContext.createRadialGradient(400, 290, 40, 400, 290, 500);
  backdrop.addColorStop(0, "#183a50");
  backdrop.addColorStop(0.48, "#10283b");
  backdrop.addColorStop(1, "#080d18");
  backgroundContext.fillStyle = backdrop;
  backgroundContext.fillRect(0, 0, width, height);

  const ambientLight = backgroundContext.createRadialGradient(400, 300, 10, 400, 300, 300);
  const ambientPulse = 0.12 + Math.sin(time * 0.7) * 0.025;
  ambientLight.addColorStop(0, `rgba(69, 189, 210, ${ambientPulse})`);
  ambientLight.addColorStop(1, "rgba(24, 76, 105, 0)");
  backgroundContext.fillStyle = ambientLight;
  backgroundContext.fillRect(0, 0, width, height);

  const topWall = [
    [0, 0], [800, 0], [800, 80], [770, 98], [742, 92], [710, 122],
    [680, 106], [650, 132], [620, 116], [590, 145], [557, 124],
    [528, 151], [497, 127], [465, 157], [435, 139], [402, 169],
    [370, 141], [342, 160], [310, 127], [282, 145], [250, 116],
    [219, 140], [187, 120], [159, 151], [128, 128], [96, 155],
    [66, 131], [35, 155], [0, 132]
  ];
  drawRockWall(topWall, ["#253747", "#111c2c"], 0, 180);

  const bottomWall = [
    [0, 600], [800, 600], [800, 470], [773, 451], [744, 463],
    [710, 435], [679, 455], [649, 428], [617, 447], [587, 419],
    [555, 441], [523, 412], [490, 434], [459, 405], [427, 428],
    [397, 397], [365, 423], [334, 399], [302, 429], [270, 405],
    [239, 434], [207, 412], [177, 445], [146, 421], [115, 451],
    [84, 431], [53, 459], [25, 441], [0, 464]
  ];
  drawRockWall(bottomWall, ["#111b2a", "#273b4a"], 420, 600);

  drawRockWall(
    [[0, 0], [145, 0], [127, 48], [145, 88], [118, 125], [139, 158],
      [113, 197], [129, 238], [100, 274], [120, 317], [94, 355],
      [118, 397], [91, 435], [112, 475], [79, 514], [102, 558], [77, 600], [0, 600]],
    ["#293d4b", "#101827"], 0, 600
  );
  drawRockWall(
    [[800, 0], [655, 0], [675, 46], [653, 88], [683, 124], [661, 161],
      [691, 201], [671, 240], [700, 278], [680, 318], [709, 359],
      [685, 399], [712, 438], [690, 480], [721, 521], [698, 560], [724, 600], [800, 600]],
    ["#293d4b", "#101827"], 0, 600
  );

  backgroundContext.save();
  backgroundContext.lineWidth = 1;
  backgroundContext.strokeStyle = "rgba(141, 171, 183, 0.16)";
  [
    [[12, 72], [52, 83], [73, 110]],
    [[31, 218], [72, 231], [97, 255]],
    [[18, 376], [57, 364], [93, 382]],
    [[781, 171], [740, 185], [704, 211]],
    [[782, 345], [742, 333], [700, 350]],
    [[750, 531], [716, 515], [702, 492]],
    [[254, 21], [273, 44], [301, 51]],
    [[555, 29], [535, 58], [507, 63]],
    [[235, 576], [261, 552], [286, 550]],
    [[549, 570], [530, 545], [500, 537]]
  ].forEach((crack) => {
    backgroundContext.beginPath();
    backgroundContext.moveTo(crack[0][0], crack[0][1]);
    backgroundContext.lineTo(crack[1][0], crack[1][1]);
    backgroundContext.lineTo(crack[2][0], crack[2][1]);
    backgroundContext.stroke();
  });
  backgroundContext.restore();
  drawRockDetails();

  const quartz = {
    glow: "rgba(92, 238, 255, 0.85)",
    shadow: "#297c9d",
    light: "#d8ffff",
    edge: "#55a8ce",
    outline: "rgba(174, 245, 255, 0.9)",
    facet: "rgba(110, 211, 235, 0.58)",
    highlight: "#ffffff"
  };
  const amethyst = {
    glow: "rgba(198, 139, 255, 0.72)",
    shadow: "#6949a0",
    light: "#f0d8ff",
    edge: "#9b6bd3",
    outline: "rgba(225, 194, 255, 0.9)",
    facet: "rgba(181, 139, 233, 0.58)",
    highlight: "#fff1ff"
  };
  const roseQuartz = {
    glow: "rgba(255, 151, 205, 0.65)",
    shadow: "#974c86",
    light: "#ffe5f1",
    edge: "#d77cb6",
    outline: "rgba(255, 209, 239, 0.85)",
    facet: "rgba(238, 163, 211, 0.52)",
    highlight: "#fff6fb"
  };
  const violet = {
    glow: "rgba(155, 117, 255, 0.78)",
    shadow: "#5043a2",
    light: "#e5dcff",
    edge: "#7669db",
    outline: "rgba(199, 193, 255, 0.9)",
    facet: "rgba(141, 130, 236, 0.56)",
    highlight: "#f6f2ff"
  };

  [
    [150, 106, 52, 91, true, quartz],
    [205, 119, 31, 66, true, amethyst],
    [273, 128, 42, 78, true, quartz],
    [359, 141, 28, 62, true, roseQuartz],
    [451, 139, 36, 74, true, quartz],
    [539, 128, 48, 86, true, amethyst],
    [615, 121, 30, 66, true, quartz],
    [659, 109, 54, 95, true, roseQuartz],
    [130, 494, 42, 78, false, amethyst],
    [192, 476, 54, 94, false, quartz],
    [276, 487, 30, 68, false, roseQuartz],
    [348, 465, 45, 92, false, quartz],
    [445, 474, 30, 66, false, amethyst],
    [526, 478, 52, 96, false, quartz],
    [604, 485, 34, 72, false, roseQuartz],
    [670, 492, 48, 86, false, violet],
    [103, 277, 36, 77, false, quartz],
    [696, 302, 40, 84, true, violet]
  ].forEach((crystal, index) => drawCrystal(...crystal, time, index));

  backgroundContext.save();
  const sparkles = [
    [225, 238, 2], [289, 208, 1.5], [523, 225, 2], [574, 261, 1.5],
    [211, 344, 1.5], [280, 371, 2], [524, 361, 1.5], [595, 334, 2],
    [345, 250, 1], [465, 284, 1]
  ];
  sparkles.forEach(([x, y, radius], index) => {
    backgroundContext.beginPath();
    backgroundContext.arc(x, y, radius, 0, Math.PI * 2);
    backgroundContext.fillStyle = index % 3 === 0 ? "#e5caff" : "#b8fbff";
    backgroundContext.shadowColor = backgroundContext.fillStyle;
    backgroundContext.shadowBlur = 10;
    backgroundContext.fill();
  });
  backgroundContext.restore();

  const vignette = backgroundContext.createRadialGradient(400, 300, 220, 400, 300, 510);
  vignette.addColorStop(0, "rgba(3, 8, 17, 0)");
  vignette.addColorStop(1, "rgba(3, 8, 17, 0.58)");
  backgroundContext.fillStyle = vignette;
  backgroundContext.fillRect(0, 0, width, height);
}

function drawMachineOctagon(x, y, radius, fill, stroke, rotation = Math.PI / 8) {
  machineContext.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = rotation + (i * Math.PI) / 4;
    const pointX = x + Math.cos(angle) * radius;
    const pointY = y + Math.sin(angle) * radius;
    if (i === 0) {
      machineContext.moveTo(pointX, pointY);
    } else {
      machineContext.lineTo(pointX, pointY);
    }
  }
  machineContext.closePath();
  machineContext.fillStyle = fill;
  machineContext.fill();
  machineContext.strokeStyle = stroke;
  machineContext.lineWidth = 2;
  machineContext.stroke();
}

function drawMachineChassis(centerX, centerY, statusColor, pulse, spinning) {
  const advanced = gameState.level >= 2;
  const facets = advanced
    ? [[0, -236], [207, -118], [207, 118], [0, 236], [-207, 118], [-207, -118]]
    : [
      [-172, -52], [-146, -78], [146, -78], [172, -52],
      [172, 52], [146, 78], [-146, 78], [-172, 52]
    ];

  machineContext.save();
  machineContext.beginPath();
  facets.forEach(([offsetX, offsetY], index) => {
    const x = centerX + offsetX;
    const y = centerY + offsetY;
    if (index === 0) {
      machineContext.moveTo(x, y);
    } else {
      machineContext.lineTo(x, y);
    }
  });
  machineContext.closePath();
  machineContext.fillStyle = "rgba(10, 22, 36, 0.92)";
  machineContext.fill();
  machineContext.strokeStyle = "#58778c";
  machineContext.lineWidth = 3;
  machineContext.shadowColor = statusColor;
  machineContext.shadowBlur = spinning ? 7 + pulse * 8 : 3;
  machineContext.stroke();
  machineContext.shadowBlur = 0;

  machineContext.beginPath();
  if (advanced) {
    const insetFacets = [[0, -216], [189, -108], [189, 108], [0, 216], [-189, 108], [-189, -108]];
    insetFacets.forEach(([offsetX, offsetY], index) => {
      const x = centerX + offsetX;
      const y = centerY + offsetY;
      if (index === 0) {
        machineContext.moveTo(x, y);
      } else {
        machineContext.lineTo(x, y);
      }
    });
    machineContext.closePath();
  } else {
    machineContext.moveTo(centerX - 155, centerY - 49);
    machineContext.lineTo(centerX - 133, centerY - 68);
    machineContext.lineTo(centerX + 133, centerY - 68);
    machineContext.lineTo(centerX + 155, centerY - 49);
    machineContext.moveTo(centerX - 155, centerY + 49);
    machineContext.lineTo(centerX - 133, centerY + 68);
    machineContext.lineTo(centerX + 133, centerY + 68);
    machineContext.lineTo(centerX + 155, centerY + 49);
  }
  machineContext.strokeStyle = "rgba(154, 200, 215, 0.55)";
  machineContext.lineWidth = 1;
  machineContext.stroke();

  [-1, 1].forEach((side) => {
    const x = centerX + side * 155;
    drawMachineOctagon(x, centerY, 9, "#142638", statusColor);
    machineContext.beginPath();
    machineContext.arc(x, centerY, 3, 0, Math.PI * 2);
    machineContext.fillStyle = statusColor;
    machineContext.globalAlpha = spinning ? 0.55 + pulse * 0.45 : 0.65;
    machineContext.shadowColor = statusColor;
    machineContext.shadowBlur = spinning ? 5 + pulse * 7 : 2;
    machineContext.fill();
    machineContext.globalAlpha = 1;
    machineContext.shadowBlur = 0;
  });
  machineContext.restore();
}

function drawMachineNode(drum, collector, index, time, pulse, activeColor, spinning) {
  const { x, y, radius, rotation } = drum;
  const color = drum.color;

  machineContext.save();
  machineContext.shadowColor = color;
  machineContext.shadowBlur = 12 + pulse * 8;
  drawMachineOctagon(x, y, radius + 9, "#101c2a", "#638ca8");
  machineContext.shadowBlur = 0;
  drawMachineOctagon(x, y, radius + 4, "#26394a", "#9ac8d7");
  drawMachineOctagon(x, y, radius - 2, "#101b2c", "#405b73");

  machineContext.save();
  machineContext.translate(x, y);
  machineContext.rotate(rotation * 0.35);
  const collectionCapacity = gameState.collection.total / gameObjects.collectors.length;
  const collectionRatio = Math.min(1, collector.collectedOres.length / collectionCapacity);
  const ringPulse = (Math.sin(time * 4 + index) + 1) / 2;

  machineContext.beginPath();
  machineContext.arc(0, 0, collector.outerRadius, 0, Math.PI * 2);
  machineContext.arc(0, 0, collector.innerRadius, 0, Math.PI * 2, true);
  machineContext.fillStyle = color;
  machineContext.globalAlpha = 0.1 + collectionRatio * 0.22 + ringPulse * 0.06;
  machineContext.fill("evenodd");

  machineContext.beginPath();
  machineContext.arc(0, 0, collector.outerRadius, 0, Math.PI * 2);
  machineContext.strokeStyle = color;
  machineContext.lineWidth = 2;
  machineContext.globalAlpha = 0.45 + collectionRatio * 0.35 + ringPulse * 0.15;
  machineContext.shadowColor = color;
  machineContext.shadowBlur = 3 + collectionRatio * 7 + ringPulse * 3;
  machineContext.stroke();

  machineContext.beginPath();
  machineContext.arc(0, 0, collector.innerRadius, 0, Math.PI * 2);
  machineContext.setLineDash([2, 3]);
  machineContext.lineWidth = 1;
  machineContext.globalAlpha = 0.42;
  machineContext.stroke();
  machineContext.setLineDash([]);
  machineContext.shadowBlur = 0;
  machineContext.globalAlpha = 1;
  machineContext.strokeStyle = color;
  machineContext.lineWidth = 1;
  machineContext.beginPath();
  machineContext.arc(0, 0, radius - 7, 0, Math.PI * 2);
  machineContext.setLineDash([3, 4]);
  machineContext.strokeStyle = color;
  machineContext.globalAlpha = 0.72;
  machineContext.lineWidth = 2;
  machineContext.shadowColor = color;
  machineContext.shadowBlur = 5;
  machineContext.stroke();
  machineContext.setLineDash([]);
  machineContext.shadowBlur = 0;
  machineContext.globalAlpha = 1;
  machineContext.rotate(rotation);
  machineContext.strokeStyle = color;
  machineContext.lineWidth = 3;
  machineContext.globalAlpha = 0.8;
  machineContext.beginPath();
  machineContext.arc(0, 0, radius - 12, 0, Math.PI * 2);
  machineContext.stroke();

  for (let tick = 0; tick < 8; tick += 1) {
    const angle = (tick * Math.PI) / 4;
    const innerRadius = tick % 2 === 0 ? radius - 19 : radius - 16;
    machineContext.beginPath();
    machineContext.moveTo(Math.cos(angle) * innerRadius, Math.sin(angle) * innerRadius);
    machineContext.lineTo(Math.cos(angle) * (radius - 9), Math.sin(angle) * (radius - 9));
    machineContext.strokeStyle = tick % 2 === 0 ? "#d9faff" : color;
    machineContext.lineWidth = tick % 2 === 0 ? 2 : 1;
    machineContext.stroke();
  }
  machineContext.restore();

  drawMachineOctagon(x, y, 15, "#1c3348", color);
  drawMachineOctagon(x, y, 7, color, "#e5ffff", rotation + time * 0.15);

  machineContext.fillStyle = "#182638";
  const labelY = drum.labelSide === "above" ? y - radius - 25 : y + radius + 18;
  machineContext.fillRect(x - 24, labelY, 48, 13);
  machineContext.strokeStyle = "#577b92";
  machineContext.lineWidth = 1;
  machineContext.strokeRect(x - 24, labelY, 48, 13);
  machineContext.fillStyle = "#d4f5ff";
  machineContext.font = "bold 8px monospace";
  machineContext.textAlign = "center";
  machineContext.textBaseline = "middle";
  machineContext.fillText(drum.label, x, labelY + 6.5);

  const lampX = drum.labelSide === "above" ? x + radius + 4 : x - 12;
  const lampY = drum.labelSide === "above" ? y - 4 : y - radius - 20;
  machineContext.fillStyle = "#17283a";
  machineContext.fillRect(lampX, lampY, 24, 8);
  machineContext.fillStyle = activeColor;
  machineContext.globalAlpha = spinning ? 0.55 + pulse * 0.45 : 0.9;
  machineContext.shadowColor = activeColor;
  machineContext.shadowBlur = spinning ? 5 + pulse * 8 : 3;
  machineContext.fillRect(lampX + 3, lampY + 2, 18, 4);
  machineContext.restore();
}

function drawBarrierGate(barrier, drum, time) {
  const segment = getBarrierSegment(barrier, drum);
  const active = barrier.state === BARRIER_STATES.ACTIVE;
  const interacting = barrier.interaction !== "idle";

  machineContext.save();
  machineContext.globalAlpha = active ? 0.9 : 0.28;
  machineContext.strokeStyle = barrier.color;
  machineContext.fillStyle = barrier.color;
  machineContext.lineWidth = active ? 4 : 2;
  machineContext.lineCap = "square";
  machineContext.setLineDash(active ? [] : [2, 4]);
  machineContext.shadowColor = barrier.color;
  machineContext.shadowBlur = active ? (interacting ? 12 : 7 + Math.sin(time * 4) * 2) : 0;
  machineContext.beginPath();
  machineContext.moveTo(segment.startX, segment.startY);
  machineContext.lineTo(segment.endX, segment.endY);
  machineContext.stroke();
  machineContext.setLineDash([]);
  machineContext.fillRect(segment.startX - 2, segment.startY - 2, 4, 4);
  machineContext.fillRect(segment.endX - 2, segment.endY - 2, 4, 4);
  machineContext.restore();
}

function drawCentrifuge(time, delta) {
  const running = gameState.current === GAME_STATES.PLAYING;
  const leftPressed = pressedKeys.has("arrowleft") || pressedKeys.has("a");
  const rightPressed = pressedKeys.has("arrowright") || pressedKeys.has("d");
  const spinInput = running ? Number(rightPressed) - Number(leftPressed) : 0;
  const centrifuge = gameObjects.centrifuge;

  if (spinInput !== 0) {
    centrifuge.angularVelocity = Math.max(
      -maxSpinSpeed,
      Math.min(maxSpinSpeed, centrifuge.angularVelocity + spinInput * 8 * delta)
    );
  } else {
    centrifuge.angularVelocity *= Math.exp(-3.2 * delta);
    if (Math.abs(centrifuge.angularVelocity) < 0.01) {
      centrifuge.angularVelocity = 0;
    }
  }

  const isSpinning = Math.abs(centrifuge.angularVelocity) > 0.03;
  const pulse = (Math.sin(time * 3.2) + 1) / 2;
  const statusColor = gameState.current === GAME_STATES.WINNING
    ? "#8dffbe"
    : gameState.current === GAME_STATES.LOSING
      ? "#ff8e9b"
      : running
        ? "#69f4df"
        : "#8ca9bb";

  centrifuge.rotation += centrifuge.angularVelocity * delta * 0.65;
  gameObjects.densityDrums.forEach((drum) => {
    drum.rotation += centrifuge.angularVelocity * delta * drum.spinDirection;
  });

  if (machineCanvas.width !== gameCanvas.width || machineCanvas.height !== gameCanvas.height) {
    machineCanvas.width = gameCanvas.width;
    machineCanvas.height = gameCanvas.height;
  }

  machineContext.setTransform(machineCanvas.width / width, 0, 0, machineCanvas.height / height, 0, 0);
  machineContext.clearRect(0, 0, width, height);
  machineContext.save();

  const centerX = gameObjects.centrifuge.x;
  const centerY = gameObjects.centrifuge.y;

  drawMachineChassis(centerX, centerY, statusColor, pulse, isSpinning);

  machineContext.save();
  machineContext.lineCap = "square";
  [
    ["rgba(8, 15, 27, 0.9)", 18],
    ["#607e91", 9],
    ["#a7e8f4", 3]
  ].forEach(([color, lineWidth]) => {
    machineContext.strokeStyle = color;
    machineContext.lineWidth = lineWidth;
    machineContext.beginPath();
    gameObjects.densityDrums.forEach((drum) => {
      machineContext.moveTo(centerX, centerY);
      machineContext.lineTo(drum.x, drum.y);
    });
    machineContext.stroke();
  });
  machineContext.restore();

  if (gameState.level === 1) {
    machineContext.fillStyle = "#111b2a";
    machineContext.fillRect(centerX - 143, centerY + 68, 286, 12);
    machineContext.fillStyle = "#34495b";
    machineContext.fillRect(centerX - 130, centerY + 80, 260, 8);
    machineContext.fillStyle = "#91afbd";
    machineContext.fillRect(centerX - 106, centerY + 88, 34, 5);
    machineContext.fillRect(centerX + 72, centerY + 88, 34, 5);
  }

  gameObjects.densityDrums.forEach((drum, index) => {
    const collector = collectorsByDrum.get(drum.id);
    if (!collector) {
      throw new Error(`Missing collector zone for drum "${drum.id}".`);
    }
    drawMachineNode(drum, collector, index, time, pulse, statusColor, isSpinning);
    if (gameState.level >= 2) {
      gameObjects.barriers.forEach((barrier) => {
        drawBarrierGate(barrier, drum, time);
      });
    }
  });

  machineContext.save();
  machineContext.shadowColor = "#75eaff";
  machineContext.shadowBlur = 14 + pulse * 8;
  drawMachineOctagon(centerX, centerY, 34, "#142539", "#a9eaff", Math.PI / 8 + gameObjects.centrifuge.rotation);
  machineContext.shadowBlur = 0;
  drawMachineOctagon(centerX, centerY, 25, "#263b52", "#76cfe5", -gameObjects.centrifuge.rotation);
  drawMachineOctagon(centerX, centerY, 14, "#afebf5", "#e7ffff", Math.PI / 8 + gameObjects.centrifuge.rotation);
  drawMachineOctagon(centerX, centerY, 6, "#795bce", "#e6ceff", -gameObjects.centrifuge.rotation);
  machineContext.restore();

  machineContext.fillStyle = "#111d2b";
  machineContext.fillRect(centerX - 58, centerY - 91, 116, 20);
  machineContext.strokeStyle = "#668ba2";
  machineContext.lineWidth = 1;
  machineContext.strokeRect(centerX - 58, centerY - 91, 116, 20);
  machineContext.fillStyle = "#c8f5ff";
  machineContext.font = "bold 9px monospace";
  machineContext.textAlign = "center";
  machineContext.textBaseline = "middle";
  machineContext.fillText(
    gameState.level >= 2 ? "TRIAD // CENTRIFUGE" : "QUARTZ // CENTRIFUGE",
    centerX,
    centerY - 81
  );

  machineContext.fillStyle = "#142435";
  machineContext.fillRect(centerX - 42, centerY + 49, 84, 18);
  machineContext.fillStyle = "#c8f5ff";
  machineContext.font = "bold 7px monospace";
  machineContext.textAlign = "center";
  machineContext.textBaseline = "middle";
  const spinLabel = isSpinning
    ? `SPIN ${centrifuge.angularVelocity < 0 ? "<" : ">"} ${Math.round(Math.abs(centrifuge.angularVelocity) / maxSpinSpeed * 100)}%`
    : "SPIN IDLE";
  machineContext.fillText(spinLabel, centerX, centerY + 54);
  machineContext.fillStyle = "#091321";
  machineContext.fillRect(centerX - 32, centerY + 61, 64, 3);
  machineContext.fillStyle = statusColor;
  machineContext.globalAlpha = isSpinning ? 0.65 + pulse * 0.35 : 0.45;
  machineContext.shadowColor = statusColor;
  machineContext.shadowBlur = isSpinning ? 6 + pulse * 9 : 0;
  machineContext.fillRect(
    centerX - 30,
    centerY + 61,
    60 * Math.abs(centrifuge.angularVelocity) / maxSpinSpeed,
    3
  );
  machineContext.restore();
}

function renderCave(timestamp) {
  const wallTime = timestamp / 1000;
  const reducedMotion = reducedMotionQuery.matches;
  const time = reducedMotion ? animationTime : wallTime;
  const delta = Math.min(Math.max(wallTime - previousFrameTime, 0), 0.05);
  previousFrameTime = wallTime;
  resizeBackgroundBuffer();
  if (!caveBackgroundReady) {
    drawCave(time);
    caveBackgroundReady = true;
  }
  updateBarrierCycle(delta);
  updateShardPositions(time);

  canvasContext.imageSmoothingEnabled = false;
  canvasContext.clearRect(0, 0, canvas.width, canvas.height);
  canvasContext.drawImage(backgroundBuffer, 0, 0, canvas.width, canvas.height);
  drawCentrifuge(time, delta);
  updateOreMovement(delta);
  updatePlayerMovement(delta);
  updatePlayerBarrierInteractions();
  updatePlayerShardCollision(delta);
  drawOres(time);

  if (!reducedMotion) {
    animationTime = time;
  }
  window.requestAnimationFrame(renderCave);
}

renderCave(0);
