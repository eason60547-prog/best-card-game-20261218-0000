// Ember Lanes — boot, input and turn flow. One job: wire the page to the
// rules. Mouse and keyboard both play; Warden Vex answers after End turn.
// ?shot=title|table|win|loss renders a fixed scene for screenshots.

import { cardById } from './cards.js';
import {
  castSpell, creatureFrom, isPlayable, logLine, mulberry32, newMatch,
  playCreature, readyAttackers, resolveAttack, startRound,
} from './state.js';
import { planAiAction } from './ai.js';
import {
  floatText, hideOverlay, lungeCard, renderTable, shakePortrait,
  showEnd, showHelp, showTitle,
} from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let state = null;
let matchToken = 0;
const ui = {
  selected: null, targeting: null, busy: false,
  hint: 'Pick a card, then a lane.', dealt: new Set(),
  playedUid: null, targetableUids: new Set(),
};
let pendingFx = [];

// Rules report events; visual ones queue until after the next render so
// floaters and lunges land on the fresh DOM.
function emit(event) {
  if (event.kind === 'sfx') sfx[event.name]?.();
  else if (event.kind === 'played') ui.playedUid = event.uid;
  else if (event.kind === 'floater' || event.kind === 'lunge' || event.kind === 'hurt') pendingFx.push(event);
  else if (event.kind === 'died') {
    pendingFx.push({ kind: 'floater', side: event.side, lane: event.lane, text: '☠', cls: 'dmg' });
  }
}

function refresh() {
  renderTable(state, ui, handlers);
  const fx = pendingFx;
  pendingFx = [];
  for (const event of fx) {
    if (event.kind === 'floater') floatText(state, event);
    else if (event.kind === 'lunge') lungeCard(event.uid, event.side);
    else if (event.kind === 'hurt') shakePortrait(event.side);
  }
  ui.dealt.clear();
  ui.playedUid = null;
}

function clearSelection(hint) {
  ui.selected = null;
  ui.targeting = null;
  ui.targetableUids = new Set();
  if (hint) ui.hint = hint;
}

function defaultHint() {
  if (state.winner) return state.winner === 'hero' ? 'Victory is yours.' : 'The duel is lost.';
  const anyPlayable = state.hero.hand.some((id) => isPlayable(state, 'hero', cardById(id)));
  return anyPlayable
    ? 'Pick a glowing card, then a lane or target. End turn to attack.'
    : 'Nothing playable — press End turn and let your lanes strike.';
}

function startMatch(difficulty) {
  matchToken += 1;
  hideOverlay();
  state = newMatch(difficulty, Math.random);
  clearSelection();
  ui.busy = false;
  startRound(state, emit);
  logLine(state, emit, 'Warden Vex shuffles three lanes of trouble. <b>Your move.</b>');
  ui.dealt = new Set(state.hero.hand.map((_, i) => i));
  ui.hint = defaultHint();
  sfx.turn();
  refresh();
}

function selectHandCard(index) {
  if (ui.busy || state.phase !== 'hero' || state.winner) return;
  const card = cardById(state.hero.hand[index]);
  if (!card) return;
  if (!isPlayable(state, 'hero', card)) {
    sfx.denied();
    ui.hint = state.hero.energy < card.cost
      ? `${card.name} costs ${card.cost} — you have ${state.hero.energy} energy.`
      : `${card.name} has no legal play right now.`;
    refresh();
    return;
  }
  if (ui.selected === index) { clearSelection(defaultHint()); refresh(); return; }
  sfx.select();
  ui.selected = index;
  ui.targetableUids = new Set();
  if (card.kind === 'creature') {
    ui.targeting = 'lane';
    ui.hint = `${card.name}: choose an empty lane (Q / W / E).`;
  } else if (card.target === 'none') {
    castSpell(state, 'hero', index, null, emit);
    clearSelection(defaultHint());
  } else {
    ui.targeting = card.target;
    for (const lane of state.lanes) {
      for (const side of ['hero', 'foe']) {
        const creature = lane[side];
        if (!creature) continue;
        const legal = card.target === 'any'
          || (card.target === 'friendly' && side === 'hero')
          || (card.target === 'creature' && cardById(creature.cardId).cost <= 3);
        if (legal) ui.targetableUids.add(creature.uid);
      }
    }
    ui.hint = card.target === 'any'
      ? `${card.name}: click any creature or duelist.`
      : `${card.name}: click a glowing creature.`;
  }
  refresh();
  checkEnd();
}

function chooseLane(laneIndex) {
  if (ui.busy || ui.selected === null || ui.targeting !== 'lane') return;
  if (state.lanes[laneIndex].hero) { sfx.denied(); return; }
  playCreature(state, 'hero', ui.selected, laneIndex, emit);
  clearSelection(defaultHint());
  refresh();
  checkEnd();
}

function chooseCreature(side, laneIndex) {
  if (ui.busy || ui.selected === null || !ui.targeting || ui.targeting === 'lane') return;
  const creature = state.lanes[laneIndex][side];
  if (!creature || !ui.targetableUids.has(creature.uid)) { sfx.denied(); return; }
  castSpell(state, 'hero', ui.selected, { side, lane: laneIndex }, emit);
  clearSelection(defaultHint());
  refresh();
  checkEnd();
}

function chooseDuelist(side) {
  if (ui.busy || ui.selected === null || ui.targeting !== 'any') return;
  castSpell(state, 'hero', ui.selected, { duelist: side }, emit);
  clearSelection(defaultHint());
  refresh();
  checkEnd();
}

async function attackWave(side, token) {
  for (const laneIndex of readyAttackers(state, side)) {
    if (token !== matchToken || state.winner) return;
    if (resolveAttack(state, side, laneIndex, emit)) {
      refresh();
      await sleep(620);
    }
  }
}

async function endTurn() {
  if (ui.busy || state.phase !== 'hero' || state.winner) return;
  const token = matchToken;
  clearSelection('Your lanes strike!');
  ui.busy = true;
  refresh();
  await attackWave('hero', token);
  if (token !== matchToken || checkEnd()) return;

  state.phase = 'foe';
  ui.hint = 'Warden Vex is thinking…';
  sfx.turn();
  refresh();
  await sleep(650);
  for (let guard = 0; guard < 12; guard++) {
    if (token !== matchToken || state.winner) return;
    const action = planAiAction(state);
    if (!action) break;
    const card = cardById(state.foe.hand[action.handIndex]);
    if (card.kind === 'creature') playCreature(state, 'foe', action.handIndex, action.lane, emit);
    else castSpell(state, 'foe', action.handIndex, action.target, emit);
    refresh();
    await sleep(720);
  }
  if (token !== matchToken || checkEnd()) return;
  ui.hint = 'Warden Vex attacks!';
  refresh();
  await attackWave('foe', token);
  if (token !== matchToken || checkEnd()) return;

  state.phase = 'hero';
  const handBefore = state.hero.hand.length;
  startRound(state, emit);
  if (state.hero.hand.length > handBefore) ui.dealt = new Set([state.hero.hand.length - 1]);
  ui.busy = false;
  ui.hint = defaultHint();
  sfx.turn();
  refresh();
  checkEnd();
}

function checkEnd() {
  if (!state.winner) return false;
  ui.busy = false;
  clearSelection(defaultHint());
  refresh();
  if (state.winner === 'hero') sfx.win(); else sfx.loss();
  setTimeout(() => showEnd(state, () => startMatch(state.difficulty)), 650);
  return true;
}

const handlers = {
  onHandCard: selectHandCard,
  onSlot: (side, laneIndex) => { if (side === 'hero') chooseLane(laneIndex); },
  onCreature: chooseCreature,
};

document.getElementById('btn-end').addEventListener('click', endTurn);
document.getElementById('foe-portrait').addEventListener('click', () => chooseDuelist('foe'));
document.getElementById('hero-portrait').addEventListener('click', () => chooseDuelist('hero'));
document.getElementById('btn-restart').addEventListener('click', () => {
  if (state) startMatch(state.difficulty);
});
document.getElementById('btn-sound').addEventListener('click', (event) => {
  setMuted(!isMuted());
  event.currentTarget.textContent = isMuted() ? '♪ Muted' : '♪ Sound';
  if (!isMuted()) sfx.select();
});
let helpOpen = false;
function toggleHelp() {
  helpOpen = !helpOpen;
  if (helpOpen) showHelp(toggleHelp);
  else if (state && !state.winner) hideOverlay();
  else if (state) showEnd(state, () => startMatch(state.difficulty));
  else showTitle(startMatch);
}
document.getElementById('btn-help').addEventListener('click', toggleHelp);

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { toggleHelp(); return; }
  if (key === 'm') { document.getElementById('btn-sound').click(); return; }
  if (key === 'r' && state) { startMatch(state.difficulty); return; }
  if (!state || helpOpen) return;
  if (key >= '1' && key <= '7') selectHandCard(Number(key) - 1);
  else if (key === 'q') chooseLane(0);
  else if (key === 'w') chooseLane(1);
  else if (key === 'e') chooseLane(2);
  else if (key === 'enter' || key === ' ') { event.preventDefault(); endTurn(); }
  else if (key === 'escape') { clearSelection(defaultHint()); refresh(); }
});

// ---- fixed scenes for screenshots (the game itself plays normally) ----
function shotState(kind) {
  state = newMatch('adept', mulberry32(20261218));
  state.round = 4;
  state.hero.life = 14; state.foe.life = 11;
  state.hero.maxEnergy = 6; state.hero.energy = 4;
  state.foe.maxEnergy = 6; state.foe.energy = 1;
  state.hero.deck = state.hero.deck.slice(0, 19);
  state.foe.deck = state.foe.deck.slice(0, 18);
  const place = (side, lane, cardId, hp, sick) => {
    const creature = creatureFrom(cardById(cardId));
    creature.hp = hp; creature.sick = sick;
    state.lanes[lane][side] = creature;
  };
  place('hero', 0, 'ember-knight', 3, false);
  place('hero', 1, 'reef-guard', 3, false);
  place('foe', 0, 'thorn-stalker', 4, false);
  place('foe', 1, 'moss-brute', 4, false);
  place('foe', 2, 'cinder-imp', 1, true);
  state.hero.hand = ['wave-rider', 'spark-bolt', 'star-blessing', 'mist-sprite', 'phoenix-warden'];
  state.foe.hand = ['ash-hound', 'deep-insight', 'lantern-acolyte', 'meteor'];
  state.stats = { cardsPlayed: 9, damageDealt: 13, creaturesSlain: 3 };
  state.log = [
    { text: '<b>Ember Knight</b> clashed with Thorn Stalker (4) in Ash Lane.', bad: false },
    { text: 'Warden Vex played <b>Cinder Imp</b> (2/1) to Thorn Lane.', bad: true },
    { text: '— Round <b>4</b> · energy 6 —', bad: false },
    { text: '<b>Wave Rider</b> struck Warden Vex for 3 in Tide Lane.', bad: false },
    { text: '<b>Root Snare</b> dragged down Ash Hound.', bad: true },
  ];
  clearSelection('Spark Bolt: click any creature or duelist — or press 1–5, Q/W/E, Enter.');
  if (kind === 'table') {
    ui.selected = 1;
    ui.targeting = 'any';
    ui.targetableUids = new Set(state.lanes.flatMap((lane) =>
      [lane.hero, lane.foe].filter(Boolean).map((c) => c.uid)));
  }
  if (kind === 'win') { state.winner = 'hero'; state.foe.life = 0; }
  if (kind === 'loss') { state.winner = 'foe'; state.hero.life = 0; state.foe.life = 6; }
  refresh();
  if (kind === 'win' || kind === 'loss') showEnd(state, () => startMatch('adept'));
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'title') { shotState('table'); clearSelection(); refresh(); showTitle(startMatch); }
else if (shot === 'table' || shot === 'win' || shot === 'loss') shotState(shot);
else {
  state = newMatch('adept', mulberry32(7));
  state.round = 1;
  state.hero.maxEnergy = state.hero.energy = 3;
  state.foe.maxEnergy = state.foe.energy = 3;
  clearSelection('Choose a difficulty to begin the duel.');
  refresh();
  showTitle(startMatch);
}
