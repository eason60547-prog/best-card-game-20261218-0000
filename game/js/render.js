// Ember Lanes — rendering. One job: turn state into the table you see.
// Cards are DOM (crisp text at any size), art is inline SVG per faction,
// and overlays carry the title, rules, win and loss screens.

import { FACTIONS, cardById } from './cards.js';
import { DIFFICULTIES, isPlayable } from './state.js';

const GLYPHS = {
  flame: '<path d="M24 2 C26 8 30 11 33 15 C38 20 40 25 38.5 32 C37 40 31 45.5 24 45.5 C17 45.5 11.5 40 10.5 33 C9.5 26 13 21 16 16.5 C17 20.5 19 22.5 21 23.5 C20 17.5 21 8.5 24 2 Z" fill="currentColor"/><path d="M24 22 C27 26 29 29 28.5 33.5 C28 37.5 25.5 39.5 24 39.5 C22.5 39.5 20 37.5 19.5 33.5 C19 29 21 26 24 22 Z" fill="rgba(255,233,168,.9)"/>',
  drop: '<path d="M24 3 C29 13 37 20 37 29 a13 13 0 1 1 -26 0 C11 20 19 13 24 3 Z" fill="currentColor"/><ellipse cx="18" cy="30" rx="3.4" ry="5" fill="rgba(255,255,255,.55)"/>',
  leaf: '<path d="M40 6 C24 7 10 16 8 34 C7 40 9 43 12 42 C28 40 40 26 40 6 Z" fill="currentColor"/><path d="M12 40 C18 28 27 18 37 10" stroke="rgba(0,0,0,.35)" stroke-width="2.4" fill="none"/>',
  star: '<path d="M24 3 L29.5 17.5 L45 18.5 L33 28 L37 43 L24 34.5 L11 43 L15 28 L3 18.5 L18.5 17.5 Z" fill="currentColor"/>',
};

export function factionArt(faction) {
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${GLYPHS[FACTIONS[faction].glyph]}</svg>`;
}

const KEYWORD_LABEL = { swift: 'Swift', trample: 'Trample', venom: 'Venom', shield: 'Shield' };

// One card face. `creature` (a board instance) overrides printed stats.
export function cardElement(card, { creature = null, classes = '' } = {}) {
  const el = document.createElement('div');
  el.className = `card f-${card.faction} ${classes}`;
  const atk = creature ? creature.atk : card.atk;
  const hp = creature ? creature.hp : card.hp;
  const keywords = creature ? creature.keywords : card.keywords || [];
  const wounded = creature && hp < creature.maxHp;
  el.innerHTML = `
    <div class="cost" title="Energy cost">${card.cost}</div>
    <div class="name">${card.name}</div>
    <div class="art">${factionArt(card.faction)}</div>
    <div class="kind">${FACTIONS[card.faction].label} ${card.kind}</div>
    <div class="text">${card.text}</div>
    ${keywords.length ? `<div class="keywords">${keywords.map((k) => KEYWORD_LABEL[k]).join(' · ')}</div>` : ''}
    ${card.kind === 'creature'
      ? `<div class="stats"><span class="stat atk" title="Attack">⚔ ${atk}</span><span class="stat hp${wounded ? ' wounded' : ''}" title="Health">♥ ${hp}</span></div>`
      : `<div class="stats"><span class="keywords">✦ spell ✦</span></div>`}`;
  if (creature) el.dataset.uid = String(creature.uid);
  return el;
}

function energyPips(duelist) {
  let html = '';
  for (let i = 0; i < duelist.maxEnergy; i++) {
    html += i < duelist.energy ? '◆' : '<span class="spent">◆</span>';
  }
  return html || '—';
}

function setLife(el, duelist) {
  el.textContent = `♥ ${Math.max(0, duelist.life)} / ${duelist.maxLife}`;
  el.classList.toggle('low', duelist.life <= 6);
}

// ui: { selected, targeting, busy, hint, dealtUids:Set, playedUid }
export function renderTable(state, ui, handlers) {
  document.getElementById('round-banner').textContent =
    state.phase === 'foe' ? `Round ${state.round} — Warden Vex acts` : `Round ${state.round} — your move`;
  setLife(document.getElementById('hero-life'), state.hero);
  setLife(document.getElementById('foe-life'), state.foe);
  document.getElementById('hero-energy').innerHTML = energyPips(state.hero);
  document.getElementById('foe-energy').innerHTML = energyPips(state.foe);
  document.querySelector('#hero-deck span').textContent = String(state.hero.deck.length);
  document.querySelector('#foe-deck span').textContent = String(state.foe.deck.length);
  document.getElementById('hint').textContent = ui.hint;
  document.getElementById('btn-end').disabled = ui.busy || state.phase !== 'hero' || Boolean(state.winner);

  // Opponent hand: fanned card backs, count readable at a glance.
  const foeHand = document.getElementById('foe-hand');
  foeHand.innerHTML = '';
  state.foe.hand.forEach((_, i) => {
    const back = document.createElement('div');
    back.className = 'card-back';
    back.style.setProperty('--tilt', `${(i - (state.foe.hand.length - 1) / 2) * 4}deg`);
    foeHand.appendChild(back);
  });

  // Lanes and their creatures.
  document.querySelectorAll('.slot').forEach((slot) => {
    const side = slot.dataset.side;
    const laneIndex = Number(slot.dataset.lane);
    const creature = state.lanes[laneIndex][side];
    slot.innerHTML = '';
    slot.classList.toggle('open-target',
      ui.targeting === 'lane' && side === 'hero' && !creature && !ui.busy);
    if (creature) {
      const el = cardElement(cardById(creature.cardId), {
        creature,
        classes: `${creature.sick && side === 'hero' ? 'sick' : ''} ${ui.playedUid === creature.uid ? 'played' : ''} ${ui.targetableUids.has(creature.uid) ? 'targetable' : ''}`,
      });
      el.addEventListener('click', () => handlers.onCreature(side, laneIndex));
      slot.appendChild(el);
    } else {
      const empty = document.createElement('div');
      empty.className = 'empty-slot';
      empty.textContent = side === 'hero' ? 'your creature here' : 'Warden’s creature';
      empty.addEventListener('click', () => handlers.onSlot(side, laneIndex));
      slot.appendChild(empty);
    }
  });

  // Your hand: real faces, tilted fan, unaffordable cards dimmed.
  const heroHand = document.getElementById('hero-hand');
  heroHand.innerHTML = '';
  state.hero.hand.forEach((cardId, i) => {
    const card = cardById(cardId);
    const playable = !ui.busy && state.phase === 'hero' && isPlayable(state, 'hero', card);
    const el = cardElement(card, {
      classes: `${playable ? '' : 'unaffordable'} ${ui.selected === i ? 'selected' : ''} ${ui.dealt.has(i) ? 'dealt' : ''}`,
    });
    el.style.setProperty('--tilt', `${(i - (state.hero.hand.length - 1) / 2) * 3.2}deg`);
    el.title = `${card.name} — cost ${card.cost} (key ${i + 1})`;
    el.addEventListener('click', () => handlers.onHandCard(i));
    heroHand.appendChild(el);
  });

  // Portraits glow when a spell may target that duelist.
  document.getElementById('foe-portrait').classList.toggle('targetable', ui.targeting === 'any');
  document.getElementById('hero-portrait').classList.toggle('targetable', ui.targeting === 'any');

  const log = document.getElementById('log');
  log.innerHTML = state.log.map((entry) => `<li class="${entry.bad ? 'bad' : ''}">${entry.text}</li>`).join('');
}

// A damage/heal number bursting over a lane slot or a portrait.
export function floatText(state, event) {
  const layer = document.getElementById('floaters');
  let anchor = null;
  if (event.duelist) anchor = document.getElementById(`${event.duelist}-portrait`);
  else anchor = document.querySelector(`.slot[data-side="${event.side}"][data-lane="${event.lane}"]`);
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${event.cls}`;
  el.textContent = event.text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 2}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

export function shakePortrait(side) {
  const el = document.getElementById(`${side}-portrait`);
  el.classList.remove('hurt');
  void el.offsetWidth;
  el.classList.add('hurt');
}

export function lungeCard(uid, side) {
  const el = document.querySelector(`.card[data-uid="${uid}"]`);
  if (!el) return;
  el.classList.remove('lunging-down', 'lunging-up');
  void el.offsetWidth;
  el.classList.add(side === 'hero' ? 'lunging-up' : 'lunging-down');
}

function showOverlay(html) {
  const overlay = document.getElementById('overlay');
  document.getElementById('overlay-card').innerHTML = html;
  overlay.classList.remove('hidden');
  return document.getElementById('overlay-card');
}
export function hideOverlay() {
  document.getElementById('overlay').classList.add('hidden');
}

const TITLE_FAN = ['phoenix-warden', 'tide-oracle', 'thorn-stalker', 'star-sentinel', 'spark-bolt'];

export function showTitle(onStart) {
  const card = showOverlay(`
    <div class="game-title">EMBER LANES</div>
    <div class="game-subtitle">A lane duel of fire, tide, thorn and star — outwit Warden Vex across three lanes.</div>
    <div class="title-fan" id="title-fan"></div>
    <div class="faction-legend">
      <span class="f-ember">▲ Ember — swift &amp; trample</span>
      <span class="f-tide">● Tide — draw &amp; mend</span>
      <span class="f-thorn">◆ Thorn — venom &amp; roots</span>
      <span class="f-star">★ Star — shields &amp; blessings</span>
    </div>
    <div class="difficulty-row">
      ${Object.entries(DIFFICULTIES).map(([key, d]) =>
        `<button class="big-btn" data-difficulty="${key}">▶ ${d.label}<small>${d.blurb}</small></button>`).join('')}
    </div>
    <div class="controls-line">Mouse: click a card, then a lane or target · Keys <kbd>1</kbd>–<kbd>7</kbd> pick a card,
      <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> choose a lane, <kbd>Enter</kbd> ends the turn, <kbd>H</kbd> rules, <kbd>M</kbd> sound</div>`);
  const fan = card.querySelector('#title-fan');
  TITLE_FAN.forEach((cardId, i) => {
    const el = cardElement(cardById(cardId));
    el.style.setProperty('--tilt', `${(i - 2) * 7}deg`);
    el.style.setProperty('--lift', `${Math.abs(i - 2) * 9}px`);
    fan.appendChild(el);
  });
  card.querySelectorAll('[data-difficulty]').forEach((btn) => {
    btn.addEventListener('click', () => onStart(btn.dataset.difficulty));
  });
}

export function showHelp(onClose) {
  const card = showOverlay(`
    <div class="end-title" style="color:var(--gold-soft);font-size:42px">How to duel</div>
    <div class="help-body">
      <h3>The goal</h3>
      <p>Reduce <b>Warden Vex</b> from her life total to zero before she does the same to you.
      Three lanes — Ash, Tide and Thorn — each hold one creature per side.</p>
      <h3>Each round</h3>
      <ul>
        <li>Energy grows by 1 every round (3, 4, 5 … up to 8) and refills. Both duelists draw a card.</li>
        <li>Play creatures into empty lanes and cast spells, paying the gold cost on each card.</li>
        <li>Press <b>End turn</b>: your ready creatures attack down their lane. A blocked creature
        fights the blocker (who strikes back); an open lane hits Warden Vex herself.</li>
        <li>Then Warden Vex plays her cards and her creatures attack the same way.</li>
      </ul>
      <h3>Keywords</h3>
      <ul>
        <li><b>Swift</b> attacks the round it arrives; others wake next round.</li>
        <li><b>Trample</b> spills excess damage onto the duelist behind a blocker.</li>
        <li><b>Venom</b> destroys any creature it wounds, however large.</li>
        <li><b>Shield</b> ignores the first damage the creature takes.</li>
      </ul>
      <h3>Reading Warden Vex</h3>
      <p>She blocks your biggest ready attacker, saves removal for real threats and burns you
      directly when you are low. Bait her bolt with a shielded creature, hold venom for her
      giants, and race down the lane she leaves open. An empty deck burns: fatigue damage grows each draw.</p>
    </div>
    <button class="big-btn" id="help-close">Back to the duel</button>`);
  card.querySelector('#help-close').addEventListener('click', onClose);
}

export function showEnd(state, onRestart) {
  const won = state.winner === 'hero';
  const card = showOverlay(`
    <div class="end-title ${won ? 'win' : 'loss'}">${won ? '🏆 VICTORY' : '☠ DEFEAT'}</div>
    <div class="end-flavour">${won
      ? 'The three lanes blaze with your colours. Warden Vex bows, and the lanterns are lit in your name.'
      : 'Your lantern gutters out across the lanes. Warden Vex keeps the crossing — this time.'}</div>
    <div class="end-stats">
      <div><b>${state.round}</b><span>rounds</span></div>
      <div><b>${state.stats.damageDealt}</b><span>damage dealt</span></div>
      <div><b>${state.stats.creaturesSlain}</b><span>creatures slain</span></div>
      <div><b>${state.stats.cardsPlayed}</b><span>cards played</span></div>
      <div><b>${Math.max(0, state.hero.life)} ♥</b><span>life left</span></div>
    </div>
    <button class="big-btn" id="again-btn">↻ Duel again<small>${DIFFICULTIES[state.difficulty].label} · fresh decks, fresh lanes</small></button>`);
  card.querySelector('#again-btn').addEventListener('click', onRestart);
  if (won) launchConfetti();
}

function launchConfetti() {
  const layer = document.getElementById('floaters');
  const colours = ['#d64f26', '#2273c4', '#3d9142', '#7d4fa6', '#d9a441'];
  for (let i = 0; i < 90; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti';
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.top = `${-4 - Math.random() * 18}vh`;
    piece.style.background = colours[i % colours.length];
    piece.style.animationDelay = `${Math.random() * 0.9}s`;
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), 4200);
  }
}
