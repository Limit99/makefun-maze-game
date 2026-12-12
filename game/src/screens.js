// Full-page screens drawn over the atlas: title, chapter introductions,
// pause, chapter victory, final victory and defeat. Each screen registers
// its buttons so main.js can route real mouse clicks to them.

import { VIEW_WIDTH, VIEW_HEIGHT, GAME_TITLE, GAME_SUBTITLE } from './config.js';
import { drawDeskBackground, drawCompassRose, drawPlayScene, formatClock, drawHeart } from './render.js';
import { roundRect, wrapText } from './minimap.js';
import { mapInkedPercent } from './state.js';

let activeButtons = [];

export function currentButtons() {
  return activeButtons;
}

function drawButton(ctx, id, x, y, width, height, label, primary = true) {
  activeButtons.push({ id, x, y, width, height });
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  if (primary) {
    gradient.addColorStop(0, '#e9b949');
    gradient.addColorStop(1, '#b8860b');
  } else {
    gradient.addColorStop(0, '#f3e5c3');
    gradient.addColorStop(1, '#d9c69c');
  }
  ctx.fillStyle = gradient;
  roundRect(ctx, x, y, width, height, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#5e4310';
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, width, height, 12);
  ctx.stroke();
  ctx.fillStyle = primary ? '#3a2a05' : '#4a3820';
  ctx.font = '800 23px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + width / 2, y + height / 2 + 8);
}

function parchmentCard(ctx, x, y, width, height, inkDeep) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#f6ead0';
  roundRect(ctx, x, y, width, height, 14);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = inkDeep;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, width, height, 14);
  ctx.stroke();
  ctx.lineWidth = 1.1;
  roundRect(ctx, x + 9, y + 9, width - 18, height - 18, 10);
  ctx.stroke();
}

function dimScene(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(24, 16, 8, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

/** Title page: the atlas cover, with the maze ghosted behind the title. */
export function drawTitleScreen(ctx, state) {
  activeButtons = [];
  drawPlayScene(ctx, state);
  dimScene(ctx, 0.42);
  const cardX = 240;
  const cardY = 58;
  const cardW = 800;
  const cardH = 604;
  parchmentCard(ctx, cardX, cardY, cardW, cardH, state.chapter.inkDeep);
  const centreX = VIEW_WIDTH / 2;

  drawCompassRose(ctx, centreX, cardY + 92, 52, state.animTime * 0.35, '#b8860b');
  ctx.textAlign = 'center';
  ctx.fillStyle = state.chapter.inkDeep;
  ctx.font = '800 64px Georgia, "Times New Roman", serif';
  ctx.fillText(GAME_TITLE, centreX, cardY + 212);
  ctx.font = 'italic 700 30px Georgia, serif';
  ctx.fillStyle = '#8a5a1d';
  ctx.fillText(GAME_SUBTITLE, centreX, cardY + 254);

  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#4a3820';
  const story = [
    'You are a young cartographer trapped inside a living atlas.',
    'Each chapter is a maze drawn in ink — and your map on the right',
    'fills with ink as you explore. Find the brass keys, dodge the',
    'Wardens, and escape through the golden Compass Portal.',
  ];
  story.forEach((line, i) => ctx.fillText(line, centreX, cardY + 300 + i * 27));

  ctx.font = '700 17.5px Georgia, serif';
  ctx.fillStyle = state.chapter.ink;
  const controls = [
    'WASD / arrows — walk      Shift — sprint      Click — ink a route',
    'Space — compass pulse      C — chalk mark      P — pause      M — mute',
  ];
  controls.forEach((line, i) => ctx.fillText(line, centreX, cardY + 438 + i * 26));

  drawButton(ctx, 'start', centreX - 170, cardY + 492, 340, 62, 'Open the Atlas  ▸');
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#7a6238';
  ctx.fillText('Five chapters · fog of war · a map that fills as you go', centreX, cardY + 586);
}

/** Chapter introduction card shown before each page is played. */
export function drawIntroScreen(ctx, state) {
  activeButtons = [];
  drawPlayScene(ctx, state);
  dimScene(ctx, 0.5);
  const { chapter } = state;
  const cardW = 760;
  const cardH = 430;
  const cardX = (VIEW_WIDTH - cardW) / 2;
  const cardY = (VIEW_HEIGHT - cardH) / 2;
  parchmentCard(ctx, cardX, cardY, cardW, cardH, chapter.inkDeep);
  const centreX = VIEW_WIDTH / 2;

  drawCompassRose(ctx, centreX, cardY + 74, 38, state.animTime * 0.5, chapter.accent);
  ctx.textAlign = 'center';
  ctx.fillStyle = chapter.inkDeep;
  ctx.font = '800 42px Georgia, "Times New Roman", serif';
  ctx.fillText(chapter.name, centreX, cardY + 168);
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = '#4a3820';
  chapter.blurb.split('\n').forEach((line, i) => ctx.fillText(line, centreX, cardY + 212 + i * 29));

  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = chapter.ink;
  ctx.fillText(
    `${chapter.cols} × ${chapter.rows} page   ·   ${chapter.keysNeeded} brass key${chapter.keysNeeded > 1 ? 's' : ''}   ·   ${chapter.wardens} Warden${chapter.wardens > 1 ? 's' : ''}   ·   ${formatClock(chapter.timeSeconds)} on the clock`,
    centreX, cardY + 292,
  );
  drawButton(ctx, 'begin', centreX - 150, cardY + 322, 300, 58, 'Begin the Chapter  ▸');
}

export function drawPauseScreen(ctx, state) {
  activeButtons = [];
  drawPlayScene(ctx, state);
  dimScene(ctx, 0.58);
  const cardW = 520;
  const cardH = 400;
  const cardX = (VIEW_WIDTH - cardW) / 2;
  const cardY = (VIEW_HEIGHT - cardH) / 2;
  parchmentCard(ctx, cardX, cardY, cardW, cardH, state.chapter.inkDeep);
  const centreX = VIEW_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = state.chapter.inkDeep;
  ctx.font = '800 46px Georgia, serif';
  ctx.fillText('The Page Holds Still', centreX, cardY + 84);
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillStyle = '#4a3820';
  ctx.fillText(`${state.chapter.name} · map inked ${mapInkedPercent(state)}% · ${formatClock(state.timeLeft)} left`, centreX, cardY + 122);
  drawButton(ctx, 'resume', centreX - 150, cardY + 156, 300, 56, 'Keep Drawing  ▸');
  drawButton(ctx, 'restart', centreX - 150, cardY + 228, 300, 56, 'Restart Chapter', false);
  drawButton(ctx, 'quitToTitle', centreX - 150, cardY + 300, 300, 56, 'Close the Atlas', false);
}

function statRows(ctx, rows, centreX, startY) {
  ctx.font = '20px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = startY + i * 32;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5a4526';
    ctx.fillText(label, centreX - 230, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#2e2013';
    ctx.font = '800 21px Georgia, serif';
    ctx.fillText(value, centreX + 230, y);
    ctx.font = '20px Georgia, serif';
    ctx.strokeStyle = 'rgba(140,105,55,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centreX - 230, y + 9);
    ctx.lineTo(centreX + 230, y + 9);
    ctx.stroke();
  });
  ctx.textAlign = 'center';
}

/** Chapter complete: the statistics the judge of pages would want. */
export function drawLevelWinScreen(ctx, state) {
  activeButtons = [];
  drawPlayScene(ctx, state);
  dimScene(ctx, 0.45);
  const stats = state.chapterStats;
  const cardW = 720;
  const cardH = 560;
  const cardX = (VIEW_WIDTH - cardW) / 2;
  const cardY = (VIEW_HEIGHT - cardH) / 2;
  parchmentCard(ctx, cardX, cardY, cardW, cardH, state.chapter.inkDeep);
  const centreX = VIEW_WIDTH / 2;

  drawCompassRose(ctx, centreX, cardY + 66, 36, state.animTime * 0.8, '#b8860b');
  ctx.textAlign = 'center';
  ctx.fillStyle = state.chapter.inkDeep;
  ctx.font = '800 44px Georgia, serif';
  ctx.fillText('Chapter Complete!', centreX, cardY + 146);
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = '#8a5a1d';
  ctx.fillText(state.chapter.name, centreX, cardY + 180);

  if (stats) {
    statRows(ctx, [
      ['Time remaining', `${formatClock(stats.timeLeft)}  (+${stats.timeBonus})`],
      ['Steps taken', String(stats.steps)],
      ['Map inked', `${stats.mapPct}%  (+${stats.mapBonus})`],
      ['Ink gems', `${stats.gems} / ${stats.gemsTotal}`],
      ['Hearts kept', `${stats.hearts}  (+${stats.heartBonus})`],
      ['Total score', stats.score.toLocaleString('en-US')],
    ], centreX, cardY + 232);
  }
  drawButton(ctx, 'nextChapter', centreX - 180, cardY + 462, 360, 60, 'Turn the Page  ▸');
}

/** Final victory: all five chapters inked, the atlas lets you go. */
export function drawFinalWinScreen(ctx, state) {
  activeButtons = [];
  drawDeskBackground(ctx, state);
  // A celebratory ring of compass roses around the card.
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2 + state.animTime * 0.12;
    const x = VIEW_WIDTH / 2 + Math.cos(angle) * 560;
    const y = VIEW_HEIGHT / 2 + Math.sin(angle) * 300;
    drawCompassRose(ctx, x, y, 26, -state.animTime * 0.6 + i, 'rgba(212,160,23,0.75)');
  }
  const cardW = 780;
  const cardH = 600;
  const cardX = (VIEW_WIDTH - cardW) / 2;
  const cardY = (VIEW_HEIGHT - cardH) / 2;
  parchmentCard(ctx, cardX, cardY, cardW, cardH, '#421818');
  const centreX = VIEW_WIDTH / 2;

  drawCompassRose(ctx, centreX, cardY + 78, 46, state.animTime * 0.9, '#b8860b');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#421818';
  ctx.font = '800 52px Georgia, "Times New Roman", serif';
  ctx.fillText('The Atlas Sets You Free!', centreX, cardY + 176);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#8a5a1d';
  ctx.fillText('All five chapters inked — the Ninth Compass turns for you.', centreX, cardY + 212);

  const totalSteps = state.runStats.reduce((sum, s) => sum + s.steps, 0);
  const averageMap = state.runStats.length
    ? Math.round(state.runStats.reduce((sum, s) => sum + s.mapPct, 0) / state.runStats.length)
    : 0;
  const totalGems = state.runStats.reduce((sum, s) => sum + s.gems, 0);
  statRows(ctx, [
    ['Chapters completed', `${state.runStats.length} / 5`],
    ['Total steps', totalSteps.toLocaleString('en-US')],
    ['Average map inked', `${averageMap}%`],
    ['Ink gems gathered', String(totalGems)],
    ['Final score', state.score.toLocaleString('en-US')],
  ], centreX, cardY + 268);

  drawButton(ctx, 'playAgain', centreX - 180, cardY + 472, 360, 62, 'Open a New Atlas  ▸');
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#7a6238';
  ctx.fillText('Every page redraws itself from its seed — the same atlas, mastered anew.', centreX, cardY + 568);
}

/** Defeat: the ink closes over the page, but the chapter can be redrawn. */
export function drawLoseScreen(ctx, state) {
  activeButtons = [];
  drawPlayScene(ctx, state);
  dimScene(ctx, 0.62);
  const cardW = 680;
  const cardH = 470;
  const cardX = (VIEW_WIDTH - cardW) / 2;
  const cardY = (VIEW_HEIGHT - cardH) / 2;
  parchmentCard(ctx, cardX, cardY, cardW, cardH, state.chapter.inkDeep);
  const centreX = VIEW_WIDTH / 2;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6e2b2b';
  ctx.font = '800 48px Georgia, serif';
  ctx.fillText('The Ink Closes Over You', centreX, cardY + 96);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#4a3820';
  wrapText(ctx, state.loseReason || 'The page went dark.', centreX, cardY + 142, cardW - 120, 28);

  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#5a4526';
  ctx.fillText(
    `${state.chapter.name} · map inked ${mapInkedPercent(state)}% · score ${state.score.toLocaleString('en-US')}`,
    centreX, cardY + 228,
  );
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, centreX - 44 + i * 44, cardY + 272, 17, i < state.hearts);
  }
  drawButton(ctx, 'retryChapter', centreX - 180, cardY + 316, 360, 60, 'Redraw This Chapter  ▸');
  drawButton(ctx, 'quitToTitle', centreX - 180, cardY + 388, 360, 52, 'Close the Atlas', false);
}
