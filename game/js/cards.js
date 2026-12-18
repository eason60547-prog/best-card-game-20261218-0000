// Ember Lanes — the card pool. One job: define every original card.
// Factions: ember (aggression), tide (draw & mend), thorn (venom & bulk),
// star (buffs & shields). Keywords: swift, trample, venom, shield.

export const FACTIONS = {
  ember: { label: 'Ember', glyph: 'flame' },
  tide: { label: 'Tide', glyph: 'drop' },
  thorn: { label: 'Thorn', glyph: 'leaf' },
  star: { label: 'Star', glyph: 'star' },
};

export const KEYWORD_TEXT = {
  swift: 'Swift — attacks the round it arrives.',
  trample: 'Trample — excess damage hits the duelist.',
  venom: 'Venom — destroys any creature it wounds.',
  shield: 'Shield — ignores the first damage it takes.',
};

// kind: 'creature' | 'spell'. Spells declare a target: 'any' | 'creature' |
// 'friendly' | 'none'. onPlay effects are interpreted by state.js.
export const CARD_POOL = [
  // ---- Ember creatures: fast, fragile, furious ----
  { id: 'cinder-imp', name: 'Cinder Imp', faction: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1, keywords: ['swift'], text: '<b>Swift.</b> First spark of the duel.' },
  { id: 'ash-hound', name: 'Ash Hound', faction: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2, keywords: [], text: 'It fetches only trouble.' },
  { id: 'ember-knight', name: 'Ember Knight', faction: 'ember', kind: 'creature', cost: 3, atk: 4, hp: 3, keywords: [], text: 'Her lance never cools.' },
  { id: 'pyre-golem', name: 'Pyre Golem', faction: 'ember', kind: 'creature', cost: 5, atk: 6, hp: 5, keywords: ['trample'], text: '<b>Trample.</b> A walking bonfire.' },
  { id: 'phoenix-warden', name: 'Phoenix Warden', faction: 'ember', kind: 'creature', cost: 6, atk: 6, hp: 6, keywords: ['swift', 'trample'], text: '<b>Swift, Trample.</b> Ashes, then wings.' },
  // ---- Tide creatures: card flow and staying power ----
  { id: 'mist-sprite', name: 'Mist Sprite', faction: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 2, keywords: [], onPlay: 'draw1', text: 'Arrives: <b>draw a card</b>.' },
  { id: 'reef-guard', name: 'Reef Guard', faction: 'tide', kind: 'creature', cost: 2, atk: 1, hp: 5, keywords: [], text: 'A wall that hums with surf.' },
  { id: 'wave-rider', name: 'Wave Rider', faction: 'tide', kind: 'creature', cost: 3, atk: 3, hp: 4, keywords: ['swift'], text: '<b>Swift.</b> Rides the ninth wave.' },
  { id: 'tide-oracle', name: 'Tide Oracle', faction: 'tide', kind: 'creature', cost: 4, atk: 3, hp: 4, keywords: [], onPlay: 'draw2', text: 'Arrives: <b>draw two cards</b>.' },
  { id: 'abyss-leviathan', name: 'Abyss Leviathan', faction: 'tide', kind: 'creature', cost: 7, atk: 8, hp: 8, keywords: ['trample'], text: '<b>Trample.</b> The deep stands up.' },
  // ---- Thorn creatures: venom and roots ----
  { id: 'briar-scout', name: 'Briar Scout', faction: 'thorn', kind: 'creature', cost: 1, atk: 1, hp: 1, keywords: ['venom'], text: '<b>Venom.</b> One scratch is enough.' },
  { id: 'moss-brute', name: 'Moss Brute', faction: 'thorn', kind: 'creature', cost: 3, atk: 2, hp: 6, keywords: [], text: 'Slow, soft, immovable.' },
  { id: 'thorn-stalker', name: 'Thorn Stalker', faction: 'thorn', kind: 'creature', cost: 4, atk: 4, hp: 4, keywords: ['venom'], text: '<b>Venom.</b> You hear it last.' },
  { id: 'elder-treant', name: 'Elder Treant', faction: 'thorn', kind: 'creature', cost: 6, atk: 5, hp: 9, keywords: [], onPlay: 'mend4', text: 'Arrives: <b>mend 4 life</b>.' },
  // ---- Star creatures: shields and blessings ----
  { id: 'lantern-acolyte', name: 'Lantern Acolyte', faction: 'star', kind: 'creature', cost: 2, atk: 2, hp: 3, keywords: ['shield'], text: '<b>Shield.</b> Carries a small dawn.' },
  { id: 'comet-rider', name: 'Comet Rider', faction: 'star', kind: 'creature', cost: 4, atk: 5, hp: 3, keywords: ['swift'], text: '<b>Swift.</b> Here, then gone.' },
  { id: 'star-sentinel', name: 'Star Sentinel', faction: 'star', kind: 'creature', cost: 5, atk: 4, hp: 7, keywords: ['shield'], text: '<b>Shield.</b> It watches every lane.' },
  // ---- Spells ----
  { id: 'spark-bolt', name: 'Spark Bolt', faction: 'ember', kind: 'spell', cost: 2, target: 'any', text: 'Deal <b>3 damage</b> to any target.' },
  { id: 'wildfire', name: 'Wildfire', faction: 'ember', kind: 'spell', cost: 4, target: 'none', text: 'Deal <b>2 damage</b> to every enemy creature.' },
  { id: 'second-wind', name: 'Second Wind', faction: 'tide', kind: 'spell', cost: 2, target: 'none', text: '<b>Mend 5 life.</b> Breathe. Again.' },
  { id: 'deep-insight', name: 'Deep Insight', faction: 'tide', kind: 'spell', cost: 3, target: 'none', text: '<b>Draw two cards.</b>' },
  { id: 'root-snare', name: 'Root Snare', faction: 'thorn', kind: 'spell', cost: 3, target: 'creature', text: '<b>Destroy</b> a creature costing 3 or less.' },
  { id: 'star-blessing', name: 'Star Blessing', faction: 'star', kind: 'spell', cost: 2, target: 'friendly', text: 'Give a friendly creature <b>+2/+2</b> and <b>Shield</b>.' },
  { id: 'meteor', name: 'Meteor Call', faction: 'star', kind: 'spell', cost: 5, target: 'any', text: 'Deal <b>6 damage</b> to any target.' },
];

const BY_ID = new Map(CARD_POOL.map((c) => [c.id, c]));
export function cardById(id) { return BY_ID.get(id); }

// A 30-card deck: cheap cards twice, finishers once, shuffled by the caller.
export function buildDeckList() {
  const list = [];
  for (const card of CARD_POOL) {
    list.push(card.id);
    if (card.cost <= 3) list.push(card.id);
  }
  return list.slice(0, 30);
}
