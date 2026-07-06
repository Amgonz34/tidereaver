/**
 * Act 1 asset worklist GENERATOR (not a real test — writes docs/asset-worklist-act1.md).
 * Emits, for every Act 1 sprite, its EXACT art key (= save path) + a ready 8-bit ¾-top-down prompt,
 * and marks which already have real art. Regenerate:  npx vitest run tests/art/worklist.test.ts
 * Keys come straight from `card.art` (NOT assumed `crew/<id>` — neutral crew use short-name keys).
 */
import { describe, it, expect } from 'vitest';
import { writeFileSync } from 'node:fs';
import {
  ACT1_ENCOUNTERS, BOATS, CAPTAINS,
  BLACKBEARD_CARDS, BURKE_CARDS, DAVY_JONES_CARDS, NEUTRAL_CARDS,
} from '@/content';
import { hasRealArt } from '@/ui/art/assets';
import type { Card } from '@/schema';

const SPRITE = '8-bit NES-style pixel art, front / three-quarter view facing the viewer, full body, low resolution, chunky blocky pixels, flat colours, hard black outlines, no gradients, no anti-aliasing, centered, plain solid white background.';
const TOPDOWN = '8-bit NES-style pixel art, top-down deck view seen from directly above, low resolution, chunky blocky pixels, flat colours, hard black outlines, no gradients, centered, plain solid white background.';
const CREATURE = /gull|shark|crab|jelly|eel|serpent|kraken|tentacle|maw|angler|hammerhead|gulper|leviathan|squid|brine|drowned|revenant|wraith|phantom|spectral|bone|reaver/i;

const CLASS_FLAVOR: Record<string, string> = {
  blackbeard: 'a rugged, aggressive pirate raider (scarred, fierce, dark leathers)',
  burke: 'a disciplined navy marine in a blue naval coat (orderly, buttoned uniform)',
  davy_jones: 'a drowned, ghostly undead pirate (waterlogged, barnacles, faint eerie green glow)',
  neutral: 'a plain everyman pirate sailor: red bandana, blue-and-white striped shirt, brown trousers (the SHARED neutral look — keep consistent)',
};

function crewPrompt(c: Card): string {
  if (CREATURE.test(c.name)) return `${SPRITE} A pixel CREATURE sprite of a sea monster: a ${c.name}.`;
  const flavor = CLASS_FLAVOR[c.class] ?? 'a rough enemy sailor or navy soldier (uniform suits the name)';
  return `${SPRITE} A pixel CHARACTER sprite of ${flavor}. Themed as "${c.name}".`;
}
function boatPrompt(name: string): string {
  return `${TOPDOWN} A top-down wooden sailing ship seen from above — masts, deck planks, side cannons. A ${name}.`;
}
const CAPTAIN_PROMPT: Record<string, string> = {
  blackbeard: `${SPRITE} Blackbeard the pirate captain: large black beard, dark tricorn hat, long dark red coat, twin flintlock pistols, fierce stance.`,
  burke: `${SPRITE} Disgraced Admiral Burke: a stern older naval officer, weathered blue admiral's coat with tarnished gold trim, tricorn, saber, disciplined bearing.`,
  davy_jones: `${SPRITE} Davy Jones: a ghostly drowned pirate captain, barnacle-crusted coat, eerie green glow, tentacle-touched beard, spectral menace.`,
};

const row = (key: string, prompt: string) => `- ${hasRealArt(key) ? '~~' : ''}**src/assets/${key}.png**${hasRealArt(key) ? '~~ ✅' : ''} — ${prompt}`;

describe('act1 asset worklist', () => {
  it('writes docs/asset-worklist-act1.md', () => {
    const crew = (cards: readonly Card[]) => cards.filter((c) => c.type === 'crewmate');
    const enemyCrew = new Map<string, Card>();
    const enemyBoats = new Map<string, string>();
    for (const enc of ACT1_ENCOUNTERS) {
      for (const c of enc.deck) if (c.type === 'crewmate') enemyCrew.set(c.id, c);
      enemyBoats.set(enc.boat.art, enc.boat.name);
    }
    const L: string[] = [
      '# Act 1 — asset worklist (generated)', '',
      'Generate each on a **plain solid white background**, save to the exact path, then run',
      '`powershell -File scripts/process-assets.ps1`. ✅ = already in. Regenerate this file with',
      '`npx vitest run tests/art/worklist.test.ts`.', '',
      '## Scene', row('scene/battle_bg', '(opaque, full frame) bright sunny daylight open ocean, top-down, rocky reef edges, foam, empty center.'), '',
      '## Player boats', ...BOATS.map((b) => row(b.art, boatPrompt(b.name))), '',
      '## Captains', ...CAPTAINS.map((c) => row(c.art, CAPTAIN_PROMPT[c.id] ?? `${SPRITE} ${c.name}, a pirate captain.`)), '',
      '## Neutral crew (shared everyman look — keep consistent)', ...crew(NEUTRAL_CARDS).map((c) => row(c.art, crewPrompt(c))), '',
      '## Blackbeard crew', ...crew(BLACKBEARD_CARDS).map((c) => row(c.art, crewPrompt(c))), '',
      '## Burke crew', ...crew(BURKE_CARDS).map((c) => row(c.art, crewPrompt(c))), '',
      '## Davy Jones crew', ...crew(DAVY_JONES_CARDS).map((c) => row(c.art, crewPrompt(c))), '',
      '## Act 1 enemies — crew', ...[...enemyCrew.values()].map((c) => row(c.art, crewPrompt(c))), '',
      '## Act 1 enemies — boats/formations', ...[...enemyBoats].map(([art, name]) => row(art, boatPrompt(name))), '',
    ];
    writeFileSync('docs/asset-worklist-act1.md', L.join('\n') + '\n');
    expect(L.length).toBeGreaterThan(20);
  });
});
