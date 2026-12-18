// Ember Lanes — match state and rules. One job: the duel's logic, DOM-free.
// Mutations report through an emit(event) callback so main.js can animate,
// float damage numbers and play sounds without rules knowing about the page.

import { buildDeckList, cardById } from './cards.js';

export const LANE_NAMES = ['Ash Lane', 'Tide Lane', 'Thorn Lane'];
export const DIFFICULTIES = {
  novice: { label: 'Novice', foeLife: 16, foeEnergy: -1, mistake: 0.45, blurb: 'Warden Vex at 16 life, gentler plays' },
  adept: { label: 'Adept', foeLife: 20, foeEnergy: 0, mistake: 0.18, blurb: 'A fair duel at 20 life each' },
  master: { label: 'Master', foeLife: 24, foeEnergy: 1, mistake: 0, blurb: 'Warden Vex at 24 life, ruthless' },
};

let nextUid = 1;
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function makeDuelist(life, deck) {
  return { life, maxLife: life, energy: 0, maxEnergy: 0, hand: [], deck, fatigue: 0 };
}

export function newMatch(difficultyKey, rng) {
  const diff = DIFFICULTIES[difficultyKey];
  const state = {
    difficulty: difficultyKey,
    rng,
    round: 0,
    phase: 'hero',
    winner: null,
    hero: makeDuelist(20, shuffled(buildDeckList(), rng)),
    foe: makeDuelist(diff.foeLife, shuffled(buildDeckList(), rng)),
    lanes: [0, 1, 2].map(() => ({ hero: null, foe: null })),
    log: [],
    stats: { cardsPlayed: 0, damageDealt: 0, creaturesSlain: 0 },
  };
  drawCards(state, 'hero', 5, () => {});
  drawCards(state, 'foe', 5, () => {});
  return state;
}

export const other = (side) => (side === 'hero' ? 'foe' : 'hero');
export const sideName = (side) => (side === 'hero' ? 'You' : 'Warden Vex');

export function logLine(state, emit, text, bad = false) {
  state.log.unshift({ text, bad });
  state.log = state.log.slice(0, 9);
  emit({ kind: 'log' });
}

export function drawCards(state, side, count, emit) {
  const duelist = state[side];
  for (let i = 0; i < count; i++) {
    if (duelist.deck.length === 0) {
      duelist.fatigue += 1;
      damageDuelist(state, side, duelist.fatigue, emit, 'the empty deck');
      continue;
    }
    const cardId = duelist.deck.pop();
    if (duelist.hand.length >= 7) {
      logLine(state, emit, `${sideName(side)} burned <b>${cardById(cardId).name}</b> — hand full.`, side === 'hero');
    } else {
      duelist.hand.push(cardId);
      emit({ kind: 'sfx', name: 'deal' });
    }
  }
}

// Start of a round: energy grows by one (cap 8), refills, both draw.
export function startRound(state, emit) {
  state.round += 1;
  const base = Math.min(2 + state.round, 8);
  const foeBonus = DIFFICULTIES[state.difficulty].foeEnergy;
  state.hero.maxEnergy = base;
  state.foe.maxEnergy = Math.max(2, Math.min(9, base + foeBonus));
  state.hero.energy = state.hero.maxEnergy;
  state.foe.energy = state.foe.maxEnergy;
  for (const lane of state.lanes) {
    if (lane.hero) lane.hero.sick = false;
    if (lane.foe) lane.foe.sick = false;
  }
  if (state.round > 1) {
    drawCards(state, 'hero', 1, emit);
    drawCards(state, 'foe', 1, emit);
  }
  logLine(state, emit, `— Round <b>${state.round}</b> · energy ${base} —`);
}

export function creatureFrom(card) {
  return {
    uid: nextUid++,
    cardId: card.id,
    atk: card.atk,
    hp: card.hp,
    maxHp: card.hp,
    keywords: [...card.keywords],
    shieldUp: card.keywords.includes('shield'),
    sick: !card.keywords.includes('swift'),
  };
}

export function emptyLanes(state, side) {
  return state.lanes.map((lane, i) => (lane[side] ? -1 : i)).filter((i) => i >= 0);
}

export function canAfford(state, side, card) {
  return state[side].energy >= card.cost;
}

// Is this hand card playable right now (ignoring target choice)?
export function isPlayable(state, side, card) {
  if (!canAfford(state, side, card) || state.winner) return false;
  if (card.kind === 'creature') return emptyLanes(state, side).length > 0;
  if (card.id === 'root-snare') return allCreatures(state).some((c) => cardById(c.creature.cardId).cost <= 3);
  if (card.id === 'star-blessing') return allCreatures(state).some((c) => c.side === side);
  if (card.id === 'wildfire') return state.lanes.some((lane) => lane[other(side)]);
  return true;
}

export function allCreatures(state) {
  const out = [];
  state.lanes.forEach((lane, i) => {
    if (lane.hero) out.push({ side: 'hero', lane: i, creature: lane.hero });
    if (lane.foe) out.push({ side: 'foe', lane: i, creature: lane.foe });
  });
  return out;
}

function spendAndRemove(state, side, handIndex) {
  const cardId = state[side].hand.splice(handIndex, 1)[0];
  const card = cardById(cardId);
  state[side].energy -= card.cost;
  if (side === 'hero') state.stats.cardsPlayed += 1;
  return card;
}

export function playCreature(state, side, handIndex, laneIndex, emit) {
  const card = spendAndRemove(state, side, handIndex);
  const creature = creatureFrom(card);
  state.lanes[laneIndex][side] = creature;
  emit({ kind: 'sfx', name: 'play' });
  emit({ kind: 'played', uid: creature.uid });
  logLine(state, emit, `${sideName(side)} played <b>${card.name}</b> (${card.atk}/${card.hp}) to ${LANE_NAMES[laneIndex]}.`, side === 'foe');
  if (card.onPlay === 'draw1') drawCards(state, side, 1, emit);
  if (card.onPlay === 'draw2') drawCards(state, side, 2, emit);
  if (card.onPlay === 'mend4') mendDuelist(state, side, 4, emit);
  return creature;
}

// target: { duelist: side } | { side, lane } | null
export function castSpell(state, side, handIndex, target, emit) {
  const card = spendAndRemove(state, side, handIndex);
  emit({ kind: 'sfx', name: 'spell' });
  const foeSide = other(side);
  if (card.id === 'spark-bolt' || card.id === 'meteor') {
    const amount = card.id === 'meteor' ? 6 : 3;
    logLine(state, emit, `${sideName(side)} cast <b>${card.name}</b> for ${amount}.`, side === 'foe');
    if (target.duelist) damageDuelist(state, target.duelist, amount, emit, card.name);
    else damageCreature(state, target.side, target.lane, amount, emit, { sourceSide: side });
  } else if (card.id === 'wildfire') {
    logLine(state, emit, `${sideName(side)} unleashed <b>Wildfire</b>!`, side === 'foe');
    for (let i = 0; i < 3; i++) if (state.lanes[i][foeSide]) damageCreature(state, foeSide, i, 2, emit, { sourceSide: side });
  } else if (card.id === 'second-wind') {
    logLine(state, emit, `${sideName(side)} took a <b>Second Wind</b>.`, side === 'foe');
    mendDuelist(state, side, 5, emit);
  } else if (card.id === 'deep-insight') {
    logLine(state, emit, `${sideName(side)} gained <b>Deep Insight</b>.`, side === 'foe');
    drawCards(state, side, 2, emit);
  } else if (card.id === 'root-snare') {
    const victim = state.lanes[target.lane][target.side];
    logLine(state, emit, `<b>Root Snare</b> dragged down ${cardById(victim.cardId).name}.`, side === 'foe');
    killCreature(state, target.side, target.lane, emit, side);
  } else if (card.id === 'star-blessing') {
    const blessed = state.lanes[target.lane][target.side];
    blessed.atk += 2; blessed.hp += 2; blessed.maxHp += 2; blessed.shieldUp = true;
    if (!blessed.keywords.includes('shield')) blessed.keywords.push('shield');
    emit({ kind: 'floater', side: target.side, lane: target.lane, text: '+2/+2', cls: 'buff' });
    logLine(state, emit, `<b>Star Blessing</b> crowned ${cardById(blessed.cardId).name}.`, side === 'foe');
  }
  return card;
}

export function mendDuelist(state, side, amount, emit) {
  const duelist = state[side];
  const healed = Math.min(amount, duelist.maxLife - duelist.life);
  duelist.life += healed;
  emit({ kind: 'floater', duelist: side, text: `+${healed} ♥`, cls: 'heal' });
  emit({ kind: 'sfx', name: 'heal' });
}

export function damageDuelist(state, side, amount, emit, source) {
  if (amount <= 0 || state.winner) return;
  state[side].life -= amount;
  if (side === 'foe') state.stats.damageDealt += amount;
  emit({ kind: 'floater', duelist: side, text: `−${amount} ♥`, cls: 'dmg' });
  emit({ kind: 'hurt', side });
  emit({ kind: 'sfx', name: 'hurt' });
  if (state[side].life <= 0) {
    state.winner = other(side);
    logLine(state, emit, `<b>${sideName(side)}</b> fell to ${source}.`);
  }
}

export function damageCreature(state, side, laneIndex, amount, emit, { sourceSide = null, venom = false } = {}) {
  const creature = state.lanes[laneIndex][side];
  if (!creature || amount <= 0) return 0;
  if (creature.shieldUp) {
    creature.shieldUp = false;
    emit({ kind: 'floater', side, lane: laneIndex, text: 'Shield!', cls: 'buff' });
    logLine(state, emit, `${cardById(creature.cardId).name}'s <b>Shield</b> drank the blow.`);
    return 0;
  }
  creature.hp -= amount;
  emit({ kind: 'floater', side, lane: laneIndex, text: `−${amount}`, cls: 'dmg' });
  if (creature.hp <= 0 || venom) killCreature(state, side, laneIndex, emit, sourceSide);
  return amount;
}

export function killCreature(state, side, laneIndex, emit, killerSide = null) {
  const creature = state.lanes[laneIndex][side];
  if (!creature) return;
  state.lanes[laneIndex][side] = null;
  if (killerSide === 'hero' && side === 'foe') state.stats.creaturesSlain += 1;
  emit({ kind: 'died', uid: creature.uid, side, lane: laneIndex, cardId: creature.cardId });
  emit({ kind: 'sfx', name: 'death' });
  logLine(state, emit, `<b>${cardById(creature.cardId).name}</b> was destroyed.`, side === 'hero');
}

// One lane's attack for the side ending its turn. Returns true if it swung.
// The blocker strikes back; Trample spills excess onto the duelist.
export function resolveAttack(state, side, laneIndex, emit) {
  const attacker = state.lanes[laneIndex][side];
  if (!attacker || attacker.sick || state.winner) return false;
  const foeSide = other(side);
  const blocker = state.lanes[laneIndex][foeSide];
  emit({ kind: 'lunge', uid: attacker.uid, side });
  emit({ kind: 'sfx', name: 'attack' });
  const atkName = cardById(attacker.cardId).name;
  if (!blocker) {
    logLine(state, emit, `<b>${atkName}</b> struck ${sideName(foeSide)} for ${attacker.atk} in ${LANE_NAMES[laneIndex]}.`, side === 'foe');
    damageDuelist(state, foeSide, attacker.atk, emit, atkName);
    return true;
  }
  const excess = Math.max(0, attacker.atk - blocker.hp);
  const venom = attacker.keywords.includes('venom');
  const blockerAtk = blocker.atk;
  const blockerVenom = blocker.keywords.includes('venom');
  logLine(state, emit, `<b>${atkName}</b> (${attacker.atk}) clashed with ${cardById(blocker.cardId).name} (${blockerAtk}) in ${LANE_NAMES[laneIndex]}.`, side === 'foe');
  damageCreature(state, foeSide, laneIndex, attacker.atk, emit, { sourceSide: side, venom });
  if (excess > 0 && attacker.keywords.includes('trample') && !state.lanes[laneIndex][foeSide]) {
    logLine(state, emit, `<b>Trample!</b> ${excess} spilled onto ${sideName(foeSide)}.`, side === 'foe');
    damageDuelist(state, foeSide, excess, emit, atkName);
  }
  // The blocker strikes back even as it falls — lanes are mutual.
  if (state.lanes[laneIndex][side] === attacker) {
    damageCreature(state, side, laneIndex, blockerAtk, emit, { sourceSide: foeSide, venom: blockerVenom });
  }
  return true;
}

export function readyAttackers(state, side) {
  return state.lanes
    .map((lane, i) => (lane[side] && !lane[side].sick ? i : -1))
    .filter((i) => i >= 0);
}
