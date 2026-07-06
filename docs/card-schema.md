# Tidereaver — Card Data Schema

> Companion to `Tidereaver_Design_Spec.md`. Defines the authoritative data shape for all cards, the effect vocabulary, and worked examples. When the spec and this document agree, both are binding; this document governs **card data structure** specifically.

Two separate schemas: **Crewmate** (persistent board units with stats) and **Captain Command** (instant-resolve spells). They share the **effect vocabulary** (§3) and **enums** (§4).

Effects are **structured data** by default. A rare card that can't be expressed in the vocabulary may use a **script hook** (§5) instead of/alongside structured effects.

---

## 1. Crewmate Schema

```jsonc
{
  "id": "bb_powder_monkey",          // unique, stable, snake_case. Prefix by class: bb_/burke_/dj_/neutral_/enemy_
  "name": "Powder Monkey",
  "type": "crewmate",
  "class": "blackbeard",             // see ClassId enum
  "cost": 2,                          // Morale cost to play
  "attack": 3,
  "health": 4,
  "keywords": ["to_arms"],           // array of KeywordId; [] if none
  "text": "To Arms. Plunder: gain 1 Morale next turn.", // display string (authored; not parsed)
  "art": "crew/powder_monkey",       // asset path/key (swappable; placeholder for now)

  // Triggered effects. Each entry fires on its trigger. Omit any that don't apply.
  "triggers": {
    "on_play": [],                   // resolves when the card is played onto the board
    "on_attack": [],                 // when THIS crewmate takes its Attack action
    "on_death": [],                  // Resurface keyword effects live here (see notes)
    "on_kill": [],                   // Plunder keyword effects live here (crew kills only)
    "on_turn_start": [],             // start of controller's turn, while on board
    "on_turn_end": []                // end of controller's turn, while on board
  },

  // Optional activated ability (a chosen action that ISN'T plain attack).
  // A crewmate takes ONE action/turn: attack OR activate this OR (heal/buff via this). Free (no Morale).
  "activatedAction": null,           // null, or an ActivatedAction object (see §2.1)

  "script": null                     // optional script-hook id (see §5); null normally
}
```

### Notes
- **Resurface** is represented as `keywords: ["resurface"]` PLUS one or more effects under `triggers.on_death`. The keyword marks it; the `on_death` effects define what X is. For the Davy Jones signature behavior, the on_death effect is `{ "action": "return_from_depths", "target": "self" }`.
- **Plunder** = `keywords: ["plunder"]` PLUS effects under `triggers.on_kill`. Engine only fires `on_kill` when this crewmate kills an **enemy crewmate** (never on ship damage).
- **To Arms / On Guard / Poison-carrier / etc.** that are pure keywords with engine-defined behavior need only appear in `keywords`; no trigger entry required.
- `attack`/`health` are the **printed** values. Upgrades and buffs modify runtime copies, never the source data.

---

## 2. Captain Command Schema

```jsonc
{
  "id": "burke_broadside",
  "name": "Broadside",
  "type": "command",
  "class": "burke",
  "cost": 3,
  "keywords": ["rally"],             // commands can carry keywords too (e.g. rally, dead_shot)
  "text": "Deal 4 damage. Rally: your front row gains On Guard.",
  "art": "command/broadside",

  // Commands resolve immediately as an ordered list of effects. No board persistence.
  "effects": [
    { "action": "damage", "target": "enemy_front_choose", "value": 4 },
    { "action": "grant_keyword", "target": "ally_front_row", "keyword": "on_guard" }
  ],

  // Some commands need the player to pick a target/slot before resolving.
  "targeting": "enemy_front_choose", // a TargetSpec the UI uses to prompt; or "none" if fully auto

  "script": null
}
```

### 2.1 ActivatedAction object (crewmates only)
For crewmates whose non-attack action is a chosen ability (heal a unit, apply a debuff, etc.):

```jsonc
{
  "name": "Patch Up",
  "targeting": "ally_any",
  "effects": [
    { "action": "heal", "target": "chosen", "value": 3 }   // "chosen" = the target picked via targeting
  ]
}
```

---

## 3. Effect Vocabulary

Every structured effect is an object: `{ "action": <ActionId>, "target": <TargetSpec>, ...params }`.

### Action IDs

| action | params | meaning |
|---|---|---|
| `damage` | `value` | Deal `value` damage to target(s). |
| `heal` | `value` | Restore `value` health (crew) or ship HP if target is a ship. |
| `repair_ship` | `value` | Restore `value` to the controller's own ship HP. |
| `buff` | `attack`, `health` (either optional) | Permanent stat change to target(s). Negative allowed. |
| `grant_keyword` | `keyword`, `duration?` | Give target(s) a KeywordId. `duration` in turns; omit = permanent-for-battle. |
| `apply_status` | `status`, `value?`, `duration?` | Apply Poison/Stun/Curse. `value` = magnitude (e.g. poison stacks, curse amount). `duration` per spec defaults. |
| `draw` | `value`, `when?` | Draw `value` cards. `when` defaults to `"next_turn"` per the system-wide draw convention; `"now"` only if explicitly intended. |
| `gain_morale` | `value`, `when?` | Gain Morale. `when` defaults `"next_turn"`; `"now"` allowed. |
| `summon` | `crewmateId`, `count?`, `slot?` | Put a crewmate token onto the board. |
| `return_to_hand` | — | Move target crewmate from board to hand. |
| `return_from_depths` | — | Move target card from the Depths to the discard pile (Davy Jones / Resurface). |
| `move_position` | `to` | Reposition target crewmate to another slot (front/back/specific). |
| `destroy` | — | Kill target(s) outright (sends to the Depths). |
| `add_card` | `cardId`, `to` | Add a specific card to `hand`/`draw`/`discard`. |

> If a card needs an action not in this list, prefer adding it to the vocabulary (update this doc) over scripting — keep scripts rare.

### Target Specs

| target | resolves to |
|---|---|
| `self` | the card/crewmate itself |
| `chosen` | the target the player picked via the card's `targeting` |
| `ally_front_row` / `ally_back_row` | own crew in that row |
| `ally_all` | all own crew |
| `ally_any` | one own crew (requires targeting) |
| `ally_random` | one random own crew |
| `enemy_front_choose` | one enemy crew in the front-most occupied row, player's choice |
| `enemy_front_all` | all enemy crew in the front-most occupied row |
| `enemy_any` | any single enemy crew, ignoring rows — implies **Dead Shot**-like reach; use sparingly |
| `enemy_all` | all enemy crew |
| `enemy_random` | one random enemy crew (front-most row unless Dead Shot) |
| `enemy_ship` | the enemy ship directly — only legal if reachable (no crew) OR via Dead Shot |
| `own_ship` | controller's own ship |

> Targeting that bypasses the wall (`enemy_any`, unconditioned `enemy_ship`) should normally come from the **Dead Shot** keyword, not be sprinkled freely. Flag such cards in review.

---

## 4. Enums

```jsonc
ClassId:   "blackbeard" | "burke" | "davy_jones" | "neutral" | "enemy"
KeywordId: "poison" | "stun" | "to_arms" | "on_guard" | "resurface"
         | "plunder" | "rally" | "curse" | "dead_shot"
StatusId:  "poison" | "stun" | "curse"
Trigger:   "on_play" | "on_attack" | "on_death" | "on_kill" | "on_turn_start" | "on_turn_end"
When:      "now" | "next_turn"
```

---

## 5. Script Hook (escape hatch)

For the rare card whose logic can't be expressed above. The data references a named function the engine registers; the data stays declarative, the logic lives in code.

```jsonc
{
  "id": "dj_tide_caller",
  "name": "Tide Caller",
  "type": "command",
  "class": "davy_jones",
  "cost": 4,
  "keywords": [],
  "text": "Resurface every crewmate that died this battle, but each returns with 1 health.",
  "art": "command/tide_caller",
  "effects": [],                     // may be empty when fully scripted
  "targeting": "none",
  "script": "dj_mass_resurface_at_1hp" // engine looks up this registered handler
}
```

- Keep a single registry mapping `script` id → handler.
- Script handlers receive the full battle context and must respect the same rules (targeting, the Depths, triggers) as structured effects.
- **Rule of thumb**: if more than ~10% of cards need scripts, the vocabulary is missing something — extend §3 instead.

---

## 6. Upgrades

Per spec §10: 2 upgrade levels baseline (+1 with the Limes relic). Represent upgrades as **deltas** layered on the base card, not full duplicate cards.

```jsonc
{
  "id": "bb_powder_monkey",
  // ...base fields...
  "upgrades": [
    // level 1
    { "attack": "+1" },
    // level 2
    { "health": "+1", "addKeyword": "to_arms" }
    // a 3rd entry is only reachable if the player has Limes
  ]
}
```

Supported delta keys: `attack`/`health` (e.g. `"+1"`, `"-1"`, or absolute number), `cost` (e.g. `"-1"`), `addKeyword`, `removeKeyword`, `setText`, and `addEffect` (append an effect object to a named trigger, e.g. `{ "addEffect": { "trigger": "on_play", "effect": {…} } }`). Deltas apply in order; level 2 assumes level 1 is already applied.

---

## 7. Worked Examples (cards we've effectively already designed)

### 7.1 Blackbeard crewmate — Plunder + To Arms
```jsonc
{
  "id": "bb_cutthroat",
  "name": "Cutthroat",
  "type": "crewmate",
  "class": "blackbeard",
  "cost": 3, "attack": 4, "health": 2,
  "keywords": ["to_arms", "plunder"],
  "text": "To Arms. Plunder: draw a card next turn.",
  "art": "crew/cutthroat",
  "triggers": {
    "on_kill": [ { "action": "draw", "target": "self", "value": 1, "when": "next_turn" } ]
  },
  "activatedAction": null,
  "script": null,
  "upgrades": [ { "attack": "+1" }, { "health": "+2" } ]
}
```

### 7.2 Burke crewmate — On Guard wall + activated heal
```jsonc
{
  "id": "burke_bosun",
  "name": "Steadfast Bosun",
  "type": "crewmate",
  "class": "burke",
  "cost": 3, "attack": 1, "health": 6,
  "keywords": ["on_guard"],
  "text": "On Guard. Action: heal a crewmate 3 (instead of attacking).",
  "art": "crew/steadfast_bosun",
  "triggers": {},
  "activatedAction": {
    "name": "Tend Wounds",
    "targeting": "ally_any",
    "effects": [ { "action": "heal", "target": "chosen", "value": 3 } ]
  },
  "script": null,
  "upgrades": [ { "health": "+2" }, { "addEffect": { "trigger": "on_play", "effect": { "action": "grant_keyword", "target": "ally_front_row", "keyword": "on_guard" } } } ]
}
```

### 7.3 Davy Jones crewmate — Resurface (self) + Curse-on-attack
```jsonc
{
  "id": "dj_drowned_gunner",
  "name": "Drowned Gunner",
  "type": "crewmate",
  "class": "davy_jones",
  "cost": 4, "attack": 3, "health": 3,
  "keywords": ["resurface"],
  "text": "Resurface: return this to your discard pile. On attack: Curse the target (-1 attack, 2 turns).",
  "art": "crew/drowned_gunner",
  "triggers": {
    "on_death": [ { "action": "return_from_depths", "target": "self" } ],
    "on_attack": [ { "action": "apply_status", "target": "chosen", "status": "curse", "value": 1, "duration": 2 } ]
  },
  "activatedAction": null,
  "script": null,
  "upgrades": [ { "attack": "+1" }, { "setText": "…", "addEffect": { "trigger": "on_attack", "effect": { "action": "apply_status", "target": "chosen", "status": "curse", "value": 1, "duration": 2 } } } ]
}
```

### 7.4 Burke command — damage + Rally (the §2 example, restated)
```jsonc
{
  "id": "burke_broadside",
  "name": "Broadside",
  "type": "command",
  "class": "burke",
  "cost": 3,
  "keywords": ["rally"],
  "text": "Deal 4 damage to a front-row enemy. Rally: your front row gains On Guard.",
  "art": "command/broadside",
  "effects": [
    { "action": "damage", "target": "chosen", "value": 4 },
    { "action": "grant_keyword", "target": "ally_front_row", "keyword": "on_guard" }
  ],
  "targeting": "enemy_front_choose",
  "script": null,
  "upgrades": [ { "addEffect": { "trigger": null, "effect": { "action": "damage", "target": "chosen", "value": 2 } } } ]
}
```

### 7.5 Neutral command — Dead Shot finisher
```jsonc
{
  "id": "neutral_marksmans_shot",
  "name": "Marksman's Shot",
  "type": "command",
  "class": "neutral",
  "cost": 2,
  "keywords": ["dead_shot"],
  "text": "Dead Shot. Deal 3 damage to any target.",
  "art": "command/marksmans_shot",
  "effects": [ { "action": "damage", "target": "chosen", "value": 3 } ],
  "targeting": "enemy_any",            // Dead Shot reach: any crew or the ship
  "script": null,
  "upgrades": [ { "addEffect": { "trigger": null, "effect": { "action": "damage", "target": "chosen", "value": 2 } } } ]
}
```

---

## 8. Authoring Conventions

- `id` is permanent once assigned (saves/decks reference it). Renaming display `name` is fine; never reuse a retired `id`.
- `text` is **authored for players**, not parsed — keep it in sync with the structured effects by hand. (A lint step comparing text to effects could be added later.)
- Keep `cost`/`attack`/`health` within the spec ranges (Morale ≤ 6; stats ~1–8) unless deliberately designing an outlier (flag it).
- Enemy cards use the same schemas with `class: "enemy"` and `enemy_`-prefixed ids; they live in a separate data file and are never offered to the player.
- One file per pool to start: `cards.blackbeard`, `cards.burke`, `cards.davy_jones`, `cards.neutral`, `cards.enemy`. The reward pool (mostly-neutral + occasional class) is assembled by the run logic, not a separate file.
