const gameCanvas = document.getElementById("game-canvas");
const context = gameCanvas.getContext("2d");
const canvas = document.getElementById("cave-background");
const canvasContext = canvas.getContext("2d");
const backgroundBuffer = document.createElement("canvas");
const backgroundContext = backgroundBuffer.getContext("2d");

if (!context || !canvasContext || !backgroundContext) {
  throw new Error("Unable to initialize the game canvases.");
}

const width = gameCanvas.width;
const height = gameCanvas.height;
const pixelScale = 0.5;
let animationTime = 0;

const GAME_STATES = Object.freeze({
  MENU: "menu",
  PLAYING: "playing",
  WINNING: "winning",
  LOSING: "losing"
});

const gameState = {
  current: GAME_STATES.MENU,
  level: 1,
  levelsCompleted: 0
};

const player = {
  x: width / 2,
  y: height / 2,
  radius: 12,
  speed: 3,
  health: 100
};

const gameObjects = {
  centrifuge: {
    x: width / 2,
    y: height / 2,
    rotation: 0
  },
  densityDrums: [],
  ores: []
};

function requireGameState(expectedState, action) {
  if (gameState.current !== expectedState) {
    throw new Error(`Cannot ${action} while the game is ${gameState.current}.`);
  }
}

function startGame() {
  if (gameState.current === GAME_STATES.PLAYING) {
    throw new Error("Cannot start a new game while a game is already in progress.");
  }

  gameState.level = 1;
  gameState.levelsCompleted = 0;
  player.x = width / 2;
  player.y = height / 2;
  player.health = 100;
  gameObjects.centrifuge.rotation = 0;
  gameObjects.densityDrums.length = 0;
  gameObjects.ores.length = 0;
  gameState.current = GAME_STATES.PLAYING;
}

function completeLevel() {
  requireGameState(GAME_STATES.PLAYING, "complete a level");
  gameState.levelsCompleted += 1;
  gameState.current = GAME_STATES.WINNING;
}

function advanceLevel() {
  requireGameState(GAME_STATES.WINNING, "advance to the next level");
  gameState.level += 1;
  gameState.current = GAME_STATES.PLAYING;
}

function loseGame() {
  requireGameState(GAME_STATES.PLAYING, "lose the game");
  gameState.current = GAME_STATES.LOSING;
}

function returnToMenu() {
  gameState.current = GAME_STATES.MENU;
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
  returnToMenu
};

function resizeBackgroundBuffer() {
  const bufferWidth = Math.max(1, Math.round(gameCanvas.width * pixelScale));
  const bufferHeight = Math.max(1, Math.round(gameCanvas.height * pixelScale));

  if (canvas.width !== gameCanvas.width || canvas.height !== gameCanvas.height) {
    canvas.width = gameCanvas.width;
    canvas.height = gameCanvas.height;
  }

  if (backgroundBuffer.width !== bufferWidth || backgroundBuffer.height !== bufferHeight) {
    backgroundBuffer.width = bufferWidth;
    backgroundBuffer.height = bufferHeight;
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

function renderCave(timestamp) {
  animationTime = timestamp / 1000;
  resizeBackgroundBuffer();
  drawCave(animationTime);

  canvasContext.imageSmoothingEnabled = false;
  canvasContext.clearRect(0, 0, canvas.width, canvas.height);
  canvasContext.drawImage(backgroundBuffer, 0, 0, canvas.width, canvas.height);

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.requestAnimationFrame(renderCave);
  }
}

renderCave(0);
