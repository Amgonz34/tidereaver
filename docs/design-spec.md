# Tidereaver — Game Design Specification

> A fantasy-pirate roguelite deck-builder. This document is the authoritative design spec for a fresh build. Ignore any prior implementation; build from this.

---

## 0. Build Directives (read first)

These are instructions for how to build, not game rules.

- **Tech stack**: Builder's choice — recommend and use the best-fit stack for a browser-based, animation-light, data-heavy card game that must later be wrappable in **Electron** for a Steam release (see §13). Favor something that keeps a clean separation between game logic and rendering.
- **Architecture**: Properly structured **multi-file project from day one**. Separate concerns: combat engine, card/keyword definitions, map/run state, enemy/AI, data (cards, relics, enemies, boats, captains), save system, UI/rendering, animation. No monolithic single-file build.
- **Build order**: Builder's choice — proceed in whatever order yields the most stable, testable foundation. (Combat engine is the natural core everything depends on.)
- **Tunable constants**: MANY values below must live as **named config constants**, NOT magic numbers scattered through logic. Explicitly includes: hand size / draw count, board grid dimensions, Morale start/growth/cap, ship HP, status durations, reward counts, upgrade caps. Designer will tune these heavily.
- **Dev toggle**: Build the real achievement/unlock system (§11), but include a **dev flag that unlocks all captains and boats** for testing.
- **Swappable assets**: All art/audio is placeholder-generated for now (§12). Reference assets by path/key so custom assets can be dropped in later without code changes.
- **Scope now**: Build **Act 1 only** as a complete vertical slice. Architect for 3 acts; only Act 1 is designed.
- **No narrative** in this build — pure mechanics. (Flavor names exist; no story/intro framing yet.)

---

## 1. High-Level Concept

Tidereaver is a single-player roguelite deck-builder in the lineage of Slay the Spire, with combat structured like a positional Hearthstone. The player is a pirate captain sailing a branching map across 3 acts, fighting battles, building a deck, collecting relics, and facing a boss at the end of each act. Permadeath per run; meta-progression persists.

**The signature hook**: Your health bar is your **ship**. The ship can only be damaged once the **crew** protecting it are dead. Crew are persistent board units arranged in a grid; the enemy must break through the crew wall to reach the ship.

**Core pillars** (in priority order): tense card-driven **combat**, satisfying **deck synergy/discovery**, supported by **run-structure** risk/reward routing.

---

## 2. The Three Pile System (universal)

Every battle, each side's deck cycles through three piles:

1. **Draw pile** — cards are drawn from here.
2. **Discard pile** — played cards go here. When the draw pile is empty and a draw is required, the discard pile is **immediately reshuffled** into a new draw pile, and drawing continues seamlessly (no penalty, no missed draws).
3. **The Depths** — when a crewmate **dies**, its card goes here. Cards in the Depths do **not** return to the draw/discard cycle automatically. The Depths **resets/empties at the end of each battle**.

> The Depths is the hook for the Davy Jones class (see §6.3): he can pull cards *out* of the Depths.

---

## 3. Turn Structure & Card Play

- **Alternating full turns** (Hearthstone-style). The **player always takes the first turn** of every battle.
- **Start of your turn**: draw up to your draw count. **Draw count is defined by the player's boat** (§11) — the boat is the source of truth, NOT a flat player stat. The default starting boat draws **5**; other boats draw more or fewer. Card/relic effects can modify this further on top of the boat's value. Since the hand was emptied at end of previous turn, this is effectively "draw a fresh hand."
- **Hand cap: 15** (boats and effects can raise draw count above 5; never exceed 15).
- **End of your turn**: ALL unplayed cards in hand are **discarded**. No hand carryover. *(This rule, and base hand size, must be config-tunable — designer wants to playtest variants.)*
- **Draw timing rule (system-wide)**: because the hand discards each turn, any "draw a card" effect should grant the card **next turn**, not immediately. Apply this convention to all draw effects unless a card explicitly says otherwise.

### Morale (the resource)
- Named **Morale** (this game's "mana"/"energy").
- **Starts at 1** on turn 1, **+1 each turn**, **caps at 6**. Refills to current max each turn. *(Config-tunable.)*
- **Morale is spent ONLY to play cards from hand.**
- **Activating an already-deployed crewmate's action (attack/heal/buff/debuff) costs no Morale.** The cost was paid when the card was played.

---

## 4. The Board, Grid & Combat

### Card types
1. **Crewmates** (minions) — persistent units played onto the board grid. Have **attack/health stats** (Hearthstone-style, roughly **1/1 to ~8/8**). Mana(Morale) cost reflects stats + abilities.
2. **Captain Commands** (spells) — instant-effect cards.

### Three action types
Every crewmate, once deployed, can take **exactly ONE action per turn**, chosen from:
- **Attack**
- **Heal** (ship or a crewmate)
- **Buff/Debuff** (apply an effect)

All crewmates can attack. Some additionally have the option to heal or buff/debuff instead (but only one action total per turn).

### The grid (boat-dependent — NOT fixed)
- The battle grid size is determined by the player's **boat** (§11). It is a **variable**, not a hardcoded 2x2.
- **Starting boat = 2x1**: a single row of 2 crew slots. No back row exists on this boat.
- **Unlockable boat = 2x2**: front row of 2 + back row of 2.
- Build the grid/targeting system to handle arbitrary dimensions.
- **Player chooses which empty slot** to place each crewmate into when played. Crew may be placed in **any empty slot freely** — including a back-row slot while the front row is empty.

### Targeting rule (precise, universal — applies to both sides)
- Attacks target the **front-most occupied row**. Within that row, the attacker **freely chooses** which crewmate to hit.
- If the front row has any crew → only front-row crew are targetable.
- If the front row is empty but the back row has crew → the back row becomes targetable (crew placed behind an empty front are exposed).
- If a side has **no crew left** → the **ship** becomes targetable. Damage to the ship reduces its HP (the health bar).
- **Crew = the wall.** The ship cannot be hit while any crew protect the targetable row.
- **Exception**: the **Dead Shot** keyword ignores all of the above (see §5).

### Combat damage rule (IMPORTANT — differs from Hearthstone)
- When a crewmate attacks, **only the attacker deals damage**. The defender does **NOT** retaliate.
- A unit deals damage only when it is **its own controller's turn** and it takes its Attack action.
- Result: attacking is risk-free for the attacker; combat is offense-favored. Defensive stats and On Guard are about surviving the *enemy's* turn, not winning trades.

### Player ship HP
- **Player ship HP is defined by the player's boat** (§11), NOT a flat global value. The default starting boat sits in the **medium (~40–60, config-tunable)** range; other boats have more or less. Relics (e.g. Reinforced Hull) modify the boat's value on top.
- **Crew fully heal/reset between battles automatically (free).** Crew health is not a persistent resource.
- **Ship HP is the persistent resource** carried across the run; it is only restored by **Repair** at Ports (§9). There is no other "healing" resource in the game — "heal" and "repair" at a Port are the same single ship-HP-restoring service.

---

## 5. Keyword Glossary (universal vocabulary)

Keywords are **not class-locked**. Any class's cards *may* carry any keyword; a class's "signature" keywords simply appear at **higher density** in its pool. Effects listed as class-signature are the most common expression of that keyword, but other classes can access variants down the line.

| Keyword | Effect |
|---|---|
| **Poison** | Damage-over-time. Ticks at the **start of the affected unit's controller's turn**. |
| **Stun** | Unit misses its next action. Lasts one full turn cycle; wears off at the **start of the stunned unit's next turn** (after it has missed that turn's action). |
| **To Arms** | Crewmate can attack the **same turn it is played** (no summoning-sickness wait). |
| **On Guard** | Negates the **next instance of damage** taken. **While On Guard is active, the crewmate CANNOT attack.** (A genuine defense/offense tradeoff. This is a universal base rule of the keyword.) |
| **Resurface** | **On-death trigger**: when this crewmate dies, an effect (X) happens. X is defined **per card** (e.g. deal damage, apply a debuff, buff an ally, or — the Davy Jones signature — return this card from the Depths to the discard pile). |
| **Plunder** | **On killing an enemy crewmate**, a reward triggers (varies per card: bonus Morale, draw a card [next turn], or a stat buff). Triggers ONLY on crew kills, **not** on ship damage. |
| **Rally** | A **Captain Command** keyword: when played, grants crew a bonus (stats and/or On Guard). |
| **Curse** | A **flat debuff** that **stacks** (multiple Curses on one target compound). Lasts a **set number of turns** (defined per card), then wears off. |
| **Dead Shot** | **Ignores front-row targeting entirely** — can target anything: any crewmate (front or back), or the ship directly. (This is the single mechanic for "pierce the wall / hit the ship.") |

---

## 6. The Three Captains (Classes)

The player **chooses a captain first**, then drafts (§7). Each captain has a distinct **win condition**, not just flavor. Same two card types and three action types across all classes; the difference is **emphasis and synergy direction**.

### 6.1 Blackbeard — Aggro / Kill-Engine
- **Identity**: Aggressive crew that act as weapons; Captain Commands support the offense. Break through the crew wall and burn the ship down.
- **Signature keyword density**: **Plunder**. Some crew also have **To Arms** (not his defining trait).
- **Engine**: chew through enemy crew to trigger Plunder rewards and snowball.

### 6.2 Disgraced Admiral Burke — Control / Protector
- **Identity**: Discipline and formation. Crew are the **wall**; **Captain Commands are the primary damage source**. Stall safely, win by spell attrition.
- **Signature keyword density**: **On Guard** (many crew have it or can grant it) and **Rally** (commands buff/shield the crew).
- **No repositioning** — crew placement is fixed once played.

### 6.3 Davy Jones — Debuff / Ghost Ship
- **Identity**: Ghost-ship theme. Cripple the enemy with stacking **Curse** rather than out-damaging them. The damned crew that won't stay dead.
- **Signature keyword density**: **Curse** (stacking flat debuffs) and **Resurface** (his version: pull a dead crewmate's card from **the Depths** back into the **discard pile**, re-entering the draw cycle, **same stats, no penalty**).
- **Engine**: layer Curses to strangle the enemy; recycle crew out of the Depths to outlast them.

---

## 7. "Fitting Out Your Ship" (the Draft)

Run setup, in order:
1. **Choose captain** (Blackbeard / Disgraced Admiral Burke / Davy Jones).
2. **Draft 10–15 picks**, each a **1-of-3** choice.
   - Pool is **class-skewed**: majority cards from the chosen class + a minority of **neutral** cards.
   - **Soft mana curve control**: the overall cost distribution stays balanced (not too many expensive cards), but individual picks are otherwise random.
   - **Duplicates allowed** — the same card may be offered/picked more than once.
   - **Cards only** — no relics/gold in the draft itself.
3. **Pick 1 of 3 class-signature relics** (§8) at the **end of the draft**.

---

## 8. Relics

### Acquisition
- **End of draft**: pick **1 of 3 class-signature relics** (class-specific pool).
- **During the run**: ALL relics found (Deserted Islands, Events, Ports, Bounty/Reckoning rewards) come from a **universal/neutral pool**. No class-specific relics appear after the draft.

### Rules
- **Types**: passive stat boosts, passive rule-modifiers, and activated abilities.
- **Activated relics**: **free to use, limited to once per battle.**
- **No relic cap** — collect as many as found all run.
- **No rarity tiers** (all equally likely within their pool).

### Class-Signature Relics (pick 1 of 3 at end of draft)

**Blackbeard**
- **Black Flag** (passive) — The **first time you trigger Plunder each battle, it triggers twice**.
- **Severed Hand** (passive) — If you killed **at least one enemy this turn**, gain **+1 Morale next turn**.
- **Cursed Powder Horn** (activated, 1/battle) — *Placeholder, needs finalizing.* Deal damage equal to enemy crew killed this battle. (Flagged for design review.)

**Disgraced Admiral Burke**
- **Iron Discipline** (passive) — At the **start of your turn**, your **front-row crew gain On Guard** (and per the base rule, cannot attack that turn).
- **Admiral's Commission** (passive) — *Placeholder, needs finalizing.* (Flagged for design review.)
- **Drumbeat of War** (activated, 1/battle) — *Placeholder, needs finalizing.* Grant On Guard to your entire crew. (Flagged for design review.)

**Davy Jones**
- **Locker's Key** (activated, 1/battle) — **Resurface a crewmate** from the Depths for free; that crewmate also gets **+1/+1**.
- **Ghost Light** (passive) — Whenever an enemy dies while **Cursed**, **draw an extra card next turn**.
- **Barnacled Heart** (passive) — *Placeholder, needs finalizing.* (Flagged for design review.)

### Universal / Neutral Relics (found during the run)

| Relic | Type | Effect |
|---|---|---|
| **Reinforced Hull** | Passive | +Max ship HP. |
| **Bilge Pump** | Activated (1/battle) | Repair a small amount of ship HP. |
| **Lucky Anchor** | Passive | The first instance of ship damage each battle is reduced by a flat amount. |
| **Spare Rations** | Passive | +1 Morale on the **first turn** of each battle only. |
| **Captain's Hat** | Passive | +1 Morale every **3rd turn**. |
| **Boarding Plank** | Activated (1/battle) | Grants **Dead Shot** for the rest of the turn. |
| **Old Compass** | Passive | When a **front-row** crewmate dies, the crewmate that moves up to take its place gains a small **permanent** stat buff. |
| **Weighted Dice** | Activated (1/battle) | Your next-turn draw is guaranteed to include the **highest-cost card you can currently afford to play**. |
| **Life Boat** | Activated (1/battle) | Return **any** crewmate on your board to your hand (any health), replayable later this battle. |
| **Limes** | Passive | Raises the **card upgrade cap by 1** (allows a 3rd upgrade on a card — see §10). |

> All draw effects above follow the system-wide "draw next turn" convention (§3).

---

## 9. Run & Map Structure

- **3 acts** (only Act 1 designed). Each act is a **visually/thematically distinct region** with its own enemy roster, ending in a boss.
- **Branching node map** per act (Slay the Spire-style path selection).
- **Full reset between runs**: gold, relics, and cards reset to zero each new run. Only **meta-progression** (captains, boats, achievements) persists.

### Node types

| Node | Function |
|---|---|
| **Skirmish** | Standard (non-elite, non-boss) combat. |
| **Reckoning** | Act-ending **boss** fight. Unique hand-crafted named boss with its own deck + signature mechanic. |
| **Port** | Safe zone. **Two flavors** for now (room for more): **Standard Port** (normal shop — fair prices, common cards/relics) and **Black Market Port** (rarer/more powerful items, riskier and/or pricier). **All Ports offer all services in one visit as a menu**: Repair (ship HP), Shop, Remove card, Upgrade card. |
| **Bounty** | The **elite-tier** fight, higher reward than a Skirmish. **Not a map icon** — offered as a **choice at a Port** when an elite encounter is reachable nearby. |
| **Event** | Unknown until visited; resolves into one of several outcomes — narrative choice, mini-shop, a (cheaper) card upgrade, or other surprise. |
| **Deserted Island** | Risk/reward exploration node. Resolves into one of: **Skirmish + treasure**, **treasure only**, or **empty (nothing)**. This is the game's treasure node. |

### Economy & rewards
- **Post-Skirmish reward**: pick **1 of 3 card rewards** to add to your deck.
  - Reward pool is **mostly neutral cards + occasional class cards** — wider than, and distinct from, the class-skewed draft pool. (Lets the run round out the deck and surface cards not in the opening draft.)
- **Gold sources**: winning **fights** + **Events**.
- **Card removal** (deck-thinning): available at Ports, **costs gold**.

---

## 10. Card Upgrades

- **Locations**: **Ports** (full price) and certain **Events** (cheaper).
- **Depth**: **2 upgrade levels per card** baseline. The **Limes** relic raises this cap by 1 (allows a 3rd upgrade).
- An upgrade improves a card's stats and/or effect.

---

## 11. Meta-Progression

- **Earned via achievements/milestones** (not a spendable currency). Completing specific challenges directly unlocks content.
- **Unlocks**: new **captains** (beyond the original 3) and new **boats**.

### Boats
Boats are a second axis of build variety, independent of captain. They change the **shape** of play, not just stats. **A boat is the source of truth for three values: grid size, max ship HP, and cards drawn per turn.** None of these are flat global player stats — they are read from the selected boat.

| Boat | Grid | Ship HP | Draw/turn | Notes |
|---|---|---|---|---|
| **Starting boat** | **2x1** (single row of 2, no back row) | Medium (~40–60) | 5 | No positional protection at all — every crewmate is exposed. Back-row mechanics literally don't exist on this boat. |
| **Unlock boat** | **2x2** (front 2 + back 2) | TBD (≥ starting) | TBD | The protected-backline experience most combat design assumes. |
| **Boat 3+** | TBD | TBD | TBD | Future: bigger grid, more cards drawn, and/or more HP. Not yet designed. |

- Start with **2–3 boats total**; expand later.
- **Build the achievement-gating system properly, but include a dev toggle to unlock all captains and boats** for testing. (In the shipped game these are achievement-gated; during development everything should be reachable.)

---

## 12. Art, Audio & Animation Style

- **Visual style**: **Pixel art, chunky/retro 16-bit (SNES era)** — bigger pixels, simpler shapes.
- **Palette/mood**: **Vibrant, saturated, swashbuckling-adventure** (not dark/gritty). Later acts may shift tone deliberately (e.g. cursed waters darker), but the baseline is bright and fun.
- **Consistency**: **Fully pixel-art UI throughout** — cards, frames, borders, icons, portraits, buttons. One consistent aesthetic, not mixed pixel+vector.
- **Audio**: **Retro chiptune / 8-bit** music and sound effects.
- **Asset pipeline**: All art/audio is **placeholder-generated by the builder** for now (CSS/canvas-drawn pixel visuals, generated chiptune). **Reference all assets by path/key** so the designer can drop in custom sprites/audio later without code changes.

### Combat animations (initial scope)
- **Uniform for all characters now** — one shared animation set, not per-character. (Character-specific animations added later, no rework expected.)
- **Tweening/movement effects only** — slide, scale, shake, flash. **No true frame-by-frame sprite animation** yet.
- Cover these core actions: **Attack** (lunge toward target + snap back), **Take damage/hit** (flash + shake), **Death** (fade/scale-down), **Heal** (flash + pulse), **Buff/Debuff applied** (color-coded flash + icon pop-in).

---

## 13. Enemies

### Symmetry
Enemies follow the **EXACT same** targeting, placement, and grid rules as the player (fully symmetric engine — one rule set for both sides).

### Enemy formation types

| Type | Structure | AI | Card pool |
|---|---|---|---|
| **Solo monster (simple)** | Single unit, direct HP, no ship layer, no crew. | Randomized pick from a small action pool each turn. | None. |
| **Solo monster (complex)** | Plays like a large ship: the monster's own attacks are its "Captain Commands"; its "crew" are parts of itself occupying the grid (e.g. **Kraken tentacles** as separate killable targets). | Deck-driven. | Unique enemy-only deck. |
| **Dinghy (small ship)** | 1–2 crew max, low ship HP, very few simple cards. | Simple. | Tiny/simple. |
| **Medium/Large ship** | **Full mirror of the player**: own deck, Morale, crew grid, ship HP; draws and plays cards each turn. | Deck-driven (effectively a second player-controller). | Unique enemy-only deck. |
| **Monster group (2–4 units)** | Multiple separate creatures on the grid, no ship layer. | Randomized pick from a small action pool. | None. |

- **Enemy decks are entirely separate from the player class pools** — their own unique cards/themes (not balanced against player cards).
- **Complexity curve by tier**:
  - **Skirmish** → simple/solo monsters, dinghies, monster groups (no real deck; fast).
  - **Bounty (elite)** → tougher monster groups, complex solo monsters, medium/large ships (real decks).
  - **Reckoning (boss)** → complex solo monster or large mirror-ship; hand-crafted unique deck + signature mechanic.

> **Implementation note**: medium/large ship enemies are a meaningfully larger system than scripted enemies — essentially a second player-controller with its own deck and Morale curve. Treat as its own subsystem.

---

## 14. Act 1 — "The Trade Lanes" (the vertical slice)

- **Tone**: Grounded, mundane danger. Busy shipping routes — commerce + law enforcement. The "calmest"-looking act; danger from conflict and nature, not the supernatural. Daylight, open ocean.
- **Threat factions & how they map to formation tiers**:
  - **Merchant ships** → **Dinghy** tier. Common Skirmish fodder.
  - **Navy ships** → **Medium/large ship** tier. Tougher Bounty/Reckoning-tier threats.
  - **Sea life** (sharks, seagulls, and others — **not limited to these**) → **Solo monster / monster group**. Mix of real Skirmish enemies AND environmental/Event flavor.

### Act 1 Boss (Reckoning): **Sea Admiral Augustus Thorn**
- **Type**: Medium/large ship — full deck, plays like the player. **Burke-style** deck (the control/protector archetype: Rally + On Guard themed).
- **Narrative tie**: An **ambiguous, unconfirmed** connection to Burke's past (the player captain) — two admirals, one in favor and one cast out — left for players to infer. (No canon stated.)
- **Signature mechanic — "Lockdown"**: a **full-crew On Guard** on his board. Because On Guard means "cannot attack while active," his **entire crew goes passive** for that turn (a mutual stall / breather). Triggers **exactly twice per fight**:
  1. **First Lockdown**: at the **start of Thorn's turn immediately after his first crewmate dies**.
  2. **Second Lockdown**: exactly **2 turns after** the first.
  - No further Lockdowns.
- **No enrage / no finisher** — his power level stays **consistent** the whole fight (reflecting his disciplined character).

---

## 15. Save System & Loss

- **Mid-run save/resume**: yes — the player can quit and resume an **in-progress run**.
- **Save storage**: builder's choice — pick the most **future-proof, Electron-compatible** approach.
- **Permadeath**: losing a run (ship HP → 0) ends it; start fresh.
- **Meta-progression always persists** (captains/boats/achievements).
- **Anti-exploit**: the save must **not** allow reload-on-death save-scumming. Update the run save continuously (e.g. per node/per battle state), and **clear the run save on a loss**.

---

## 16. Steam / Platform (future consideration — no changes now)

Build **browser-first** as specified. Noting for the future only:
- The eventual Steam path is to **wrap the web build in Electron** to produce a desktop `.exe`/`.app` — a well-established, low-risk step.
- Deeper Steam features (achievements synced to Steam, Steam Overlay, cloud saves) require **Steamworks API** integration via a bridge library (e.g. Greenworks), which is the messier, less-maintained part — tackled much later, near release.
- **Guardrail now**: avoid relying on browser-only behaviors that lack a clean Electron equivalent. Keep save/storage and asset loading abstracted so an Electron wrap is friction-free.

---

## 17. Open / Deferred Design (not blocking the build)

These are intentionally unfinished; stub them cleanly and flag for later design:
- Finalize placeholder relics: Cursed Powder Horn, Admiral's Commission, Drumbeat of War, Barnacled Heart.
- Boat 3+ identity and the full boat roster.
- The actual card lists for all three classes + the neutral pool + enemy decks (only frameworks/keywords defined so far).
- Specific Act 1 enemy stat blocks and the wider Act 1 sea-life roster.
- Thorn's specific cards and ship stats.
- Acts 2 and 3 (regions, rosters, bosses).
- Achievement/milestone list (what unlocks what).
- Exact numeric balancing of all config constants.

---

## 18. Quick Reference — Config Constants to Expose

Build these as named, tunable constants from the start:
- `HAND_CAP = 15` (absolute ceiling on hand size, regardless of boat/effects)
- **Boat-defined values (read from the selected boat, NOT flat globals):**
  - `boat.drawPerTurn` — starting boat = 5
  - `boat.shipHP` — starting boat ≈ 40–60
  - `boat.grid` — starting boat = `2x1`, unlock boat = `2x2`
- `MORALE_START = 1`, `MORALE_GROWTH = 1`, `MORALE_CAP = 6`
- `CREW_STAT_RANGE` ≈ 1–8 (attack/health)
- `DRAFT_PICKS` = 10–15, `DRAFT_CHOICES = 3`
- `SIGNATURE_RELIC_CHOICES = 3`
- `POST_FIGHT_REWARD_CHOICES = 3`
- `CARD_UPGRADE_CAP = 2` (+1 with Limes)
- Status durations: Poison tick timing (start of controller's turn), Stun (one full cycle), Curse (per-card N turns)
- End-of-turn hand discard: ON (but make it a toggle)
- Combat retaliation: OFF (attacker-only damage)
- Turn order: player first
