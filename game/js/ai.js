// Ember Lanes — Warden Vex, the opponent. One job: choose her plays.
// She reads the lanes: blocks your biggest ready attacker, races when ahead,
// spends removal on real threats, and heals only when the duel demands it.
// Difficulty adds deliberate mistakes so Novice feels beatable.

import { cardById } from './cards.js';
import { DIFFICULTIES, emptyLanes, isPlayable } from './state.js';

function creatureValue(creature) {
  let value = creature.atk * 1.15 + creature.hp;
  if (creature.keywords.includes('venom')) value += 2.2;
  if (creature.keywords.includes('trample')) value += 1.4;
  if (creature.keywords.includes('swift')) value += 1;
  if (creature.shieldUp) value += 1.6;
  return value;
}

// Which lane should a new creature enter? Prefer blocking a ready attacker
// it can kill or survive, then an open lane for face damage, never waste a
// venom body opposite nothing when a giant needs answering.
function bestLaneFor(state, card) {
  const open = emptyLanes(state, 'foe');
  if (open.length === 0) return -1;
  let best = open[0];
  let bestScore = -Infinity;
  for (const lane of open) {
    const enemy = state.lanes[lane].hero;
    let score = 0;
    if (!enemy) {
      score += 3 + card.atk * 0.4; // open lane = damage next round
    } else {
      if (card.atk >= enemy.hp || card.keywords.includes('venom')) score += 4 + creatureValue(enemy) * 0.35;
      if (card.hp > enemy.atk) score += 2.5; // survives the clash
      if (!enemy.sick) score += enemy.atk * 0.55; // must answer ready threats
      if (enemy.keywords.includes('trample')) score += 1.5;
    }
    if (card.keywords.includes('swift') && !enemy) score += 2; // immediate face hit
    if (score > bestScore) { bestScore = score; best = lane; }
  }
  return best;
}

// Plan one action, or null when Warden Vex is done playing cards.
// Returns { handIndex, lane } for creatures, { handIndex, target } for spells.
export function planAiAction(state) {
  const diff = DIFFICULTIES[state.difficulty];
  const playable = state.foe.hand
    .map((cardId, handIndex) => ({ card: cardById(cardId), handIndex }))
    .filter(({ card }) => isPlayable(state, 'foe', card));
  if (playable.length === 0) return null;

  const sloppy = state.rng() < diff.mistake;
  const heroThreats = state.lanes
    .map((lane, i) => ({ lane: i, creature: lane.hero }))
    .filter((x) => x.creature)
    .sort((a, b) => creatureValue(b.creature) - creatureValue(a.creature));

  // Lethal check: burn spells at the hero when they end the duel.
  const burn = playable.filter(({ card }) => card.id === 'spark-bolt' || card.id === 'meteor');
  const burnTotal = burn.reduce((sum, { card }) => sum + (card.id === 'meteor' ? 6 : 3), 0);
  if (!sloppy && burn.length > 0 && burnTotal >= state.hero.life) {
    return { handIndex: burn[0].handIndex, target: { duelist: 'hero' } };
  }

  const candidates = [];
  for (const { card, handIndex } of playable) {
    if (card.kind === 'creature') {
      const lane = bestLaneFor(state, card);
      if (lane < 0) continue;
      let score = creatureValue({ atk: card.atk, hp: card.hp, keywords: card.keywords, shieldUp: card.keywords.includes('shield') }) + card.cost * 0.5;
      if (card.onPlay) score += 2;
      candidates.push({ handIndex, lane, score });
    } else if (card.id === 'spark-bolt' || card.id === 'meteor') {
      const amount = card.id === 'meteor' ? 6 : 3;
      const killable = heroThreats.find((t) => t.creature.hp <= amount && !t.creature.shieldUp);
      if (killable && creatureValue(killable.creature) >= 5) {
        candidates.push({ handIndex, target: { side: 'hero', lane: killable.lane }, score: 6 + creatureValue(killable.creature) * 0.4 });
      } else if (state.hero.life <= 9) {
        candidates.push({ handIndex, target: { duelist: 'hero' }, score: 5.5 });
      }
    } else if (card.id === 'wildfire') {
      const victims = heroThreats.filter((t) => t.creature.hp <= 2 && !t.creature.shieldUp);
      if (victims.length >= 2 || (victims.length === 1 && creatureValue(victims[0].creature) >= 6)) {
        candidates.push({ handIndex, target: null, score: 4 + victims.length * 3 });
      }
    } else if (card.id === 'root-snare') {
      const victim = heroThreats.find((t) => cardById(t.creature.cardId).cost <= 3 && creatureValue(t.creature) >= 5.5);
      if (victim) candidates.push({ handIndex, target: { side: 'hero', lane: victim.lane }, score: 6.5 });
    } else if (card.id === 'star-blessing') {
      const mine = state.lanes
        .map((lane, i) => ({ lane: i, creature: lane.foe }))
        .filter((x) => x.creature)
        .sort((a, b) => creatureValue(b.creature) - creatureValue(a.creature))[0];
      if (mine) candidates.push({ handIndex, target: { side: 'foe', lane: mine.lane }, score: 4.5 + mine.creature.atk * 0.3 });
    } else if (card.id === 'second-wind') {
      if (state.foe.life <= state.foe.maxLife - 5 && (state.foe.life <= 11 || sloppy)) {
        candidates.push({ handIndex, target: null, score: state.foe.life <= 8 ? 8 : 3.5 });
      }
    } else if (card.id === 'deep-insight') {
      candidates.push({ handIndex, target: null, score: state.foe.hand.length <= 3 ? 5 : 2.5 });
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  if (sloppy && candidates.length > 1) {
    return candidates[Math.floor(state.rng() * candidates.length)];
  }
  return candidates[0];
}
