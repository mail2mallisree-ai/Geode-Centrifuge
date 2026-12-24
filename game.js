const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");

if (!context) {
  throw new Error("Unable to initialize the game canvas.");
}

const width = canvas.width;
const height = canvas.height;

function drawCrystal(x, y, crystalWidth, crystalHeight, pointsDown, colors) {
  const halfWidth = crystalWidth / 2;
  const shoulderY = pointsDown ? y + crystalHeight * 0.72 : y + crystalHeight * 0.28;
  const tipY = pointsDown ? y + crystalHeight : y;
  const baseY = pointsDown ? y : y + crystalHeight;

  context.save();
  context.beginPath();
  if (pointsDown) {
    context.moveTo(x - halfWidth, baseY);
    context.lineTo(x - crystalWidth * 0.32, shoulderY);
    context.lineTo(x, tipY);
    context.lineTo(x + crystalWidth * 0.34, shoulderY);
    context.lineTo(x + halfWidth, baseY);
  } else {
    context.moveTo(x - halfWidth, baseY);
    context.lineTo(x - crystalWidth * 0.34, shoulderY);
    context.lineTo(x, tipY);
    context.lineTo(x + crystalWidth * 0.32, shoulderY);
    context.lineTo(x + halfWidth, baseY);
  }
  context.closePath();

  context.shadowColor = colors.glow;
  context.shadowBlur = 22;
  const fill = context.createLinearGradient(x - halfWidth, 0, x + halfWidth, 0);
  fill.addColorStop(0, colors.shadow);
  fill.addColorStop(0.48, colors.light);
  fill.addColorStop(1, colors.edge);
  context.fillStyle = fill;
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = colors.outline;
  context.lineWidth = 1.5;
  context.stroke();

  context.beginPath();
  if (pointsDown) {
    context.moveTo(x - halfWidth, baseY);
    context.lineTo(x, shoulderY);
    context.lineTo(x, tipY);
    context.lineTo(x + crystalWidth * 0.12, shoulderY);
    context.lineTo(x + halfWidth, baseY);
  } else {
    context.moveTo(x - halfWidth, baseY);
    context.lineTo(x, shoulderY);
    context.lineTo(x, tipY);
    context.lineTo(x + crystalWidth * 0.12, shoulderY);
    context.lineTo(x + halfWidth, baseY);
  }
  context.closePath();
  context.fillStyle = colors.facet;
  context.fill();

  context.beginPath();
  context.moveTo(x, tipY);
  context.lineTo(x, shoulderY);
  context.strokeStyle = colors.highlight;
  context.globalAlpha = 0.8;
  context.lineWidth = 1;
  context.stroke();
  context.restore();
}

function drawRockWall(pathPoints, fillColors, gradientStart, gradientEnd) {
  context.beginPath();
  context.moveTo(pathPoints[0][0], pathPoints[0][1]);
  for (let i = 1; i < pathPoints.length; i += 1) {
    context.lineTo(pathPoints[i][0], pathPoints[i][1]);
  }
  context.closePath();

  const fill = context.createLinearGradient(0, gradientStart, 0, gradientEnd);
  fill.addColorStop(0, fillColors[0]);
  fill.addColorStop(1, fillColors[1]);
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = "rgba(102, 151, 177, 0.28)";
  context.lineWidth = 2;
  context.stroke();
}

function drawCave() {
  const backdrop = context.createRadialGradient(400, 290, 40, 400, 290, 500);
  backdrop.addColorStop(0, "#183a50");
  backdrop.addColorStop(0.48, "#10283b");
  backdrop.addColorStop(1, "#080d18");
  context.fillStyle = backdrop;
  context.fillRect(0, 0, width, height);

  const ambientLight = context.createRadialGradient(400, 300, 10, 400, 300, 300);
  ambientLight.addColorStop(0, "rgba(69, 189, 210, 0.14)");
  ambientLight.addColorStop(1, "rgba(24, 76, 105, 0)");
  context.fillStyle = ambientLight;
  context.fillRect(0, 0, width, height);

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

  context.save();
  context.lineWidth = 1;
  context.strokeStyle = "rgba(141, 171, 183, 0.16)";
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
    context.beginPath();
    context.moveTo(crack[0][0], crack[0][1]);
    context.lineTo(crack[1][0], crack[1][1]);
    context.lineTo(crack[2][0], crack[2][1]);
    context.stroke();
  });
  context.restore();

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
    [670, 492, 48, 86, false, amethyst],
    [103, 277, 36, 77, false, quartz],
    [696, 302, 40, 84, true, quartz]
  ].forEach((crystal) => drawCrystal(...crystal));

  context.save();
  const sparkles = [
    [248, 224, 2], [314, 195, 1.5], [390, 231, 2], [476, 207, 1.5],
    [560, 245, 2], [226, 322, 1.5], [300, 372, 2], [399, 338, 1.5],
    [486, 377, 2], [574, 327, 1.5], [355, 278, 1], [451, 294, 1]
  ];
  sparkles.forEach(([x, y, radius], index) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = index % 3 === 0 ? "#e5caff" : "#b8fbff";
    context.shadowColor = context.fillStyle;
    context.shadowBlur = 10;
    context.fill();
  });
  context.restore();

  const vignette = context.createRadialGradient(400, 300, 220, 400, 300, 510);
  vignette.addColorStop(0, "rgba(3, 8, 17, 0)");
  vignette.addColorStop(1, "rgba(3, 8, 17, 0.58)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
}

drawCave();
