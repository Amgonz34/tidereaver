# Design Decisions & Spec Deviations (AUTHORITATIVE)

> **Read this before "fixing" anything to match `design-spec.md`.** The spec was the starting brief;
> the designer has since overridden it in the places below through playtesting. **Where this file and
> the spec disagree, THIS FILE WINS.** Each entry names the override, the spec section it supersedes,
> and why. New overrides get appended here (date + reason) — that is the contract that keeps AI
> assistants from regressing deliberate design.

## Combat rules

1. **Retaliation ON** (supersedes spec §4 "defender does NOT retaliate", 2026-06-25).
   A defending crewmate deals its attack back when hit — Hearthstone-style trades, both can die.
   Ships never retaliate. Toggle: `RULES.combatRetaliation`.
2. **Overkill spillover ON** (not in spec, 2026-06-25). When an Attack kills a crew, excess damage
   carries to the hull. The structural fix that keeps ships reachable under retaliation.
   Toggle: `RULES.overkillSpillover`.
3. **On Guard blocks the WHOLE exchange** (elaborates spec §5, 2026-06-27). A negated hit deals no
   damage AND triggers no retaliation — attacking a shield just pops it, no downside.
4. **On Guard is toggleable** (extends spec §5, 2026-06-28). An On Guard crew may SPEND ITS ACTION to
   lower/raise its shield (`toggleGuard`). A manual lower sets `guardDown`, which passive re-raises
   (Iron Discipline) must respect; the explicit Drumbeat of War activation overrides it.
5. **Cannons — per-turn Captain-Command cap** (NEW mechanic, not in spec, 2026-06-28). Each equipped
   cannon = 1 command per turn (Morale still paid). Player-only for now (enemies uncapped).
   `Boat.cannonSlots` (Sloop 2 / Brig 3 / Galleon 4); runs start with 2 fitted; "Fit Cannon" at Ports.
   Future: per-cannon cooldowns/effects (schema ready).
6. **Opening Morale floor = 2, player-only** (supersedes spec §3 "starts at 1" for turn 1 only,
   2026-06-28). So the opener isn't a lone 1-drop the enemy vanguard instantly kills. Enemy keeps the
   plain curve — a symmetric floor helped the enemy more (tested).
7. **No 1-cost player crew** (2026-06-28). The crew curve starts at 2 to match the opening floor;
   1-cost COMMANDS remain. Enemy 1-drops remain (enemies open at 1 Morale).
8. **Crew↔card rule**: `consume-while-alive`, duplicates ALLOWED (2026-06-27 reversal — you can field
   as many copies as you drafted). Toggle: `RULES.crewCardPolicy`.

## Enemies & AI

9. **Enemy vanguard** (not in spec, 2026-06-28). Every enemy pre-deploys crew at battle start —
   bosses/no-ship formations a FULL board, ordinary ships 1 crew (not summoning-sick). No fight opens
   against an empty wall. Enemy stats were re-tuned DOWN to pay for it.
10. **Enemy Captain Commands** (elaborates spec §13, 2026-06-27). Ship enemies carry damage/buff/debuff
    commands; damage commands target ANYTHING (crew or ship, `enemy_any`). Values kept LOW — free
    hull-burn past the wall is degenerate (tested: it cratered win rates).
11. **AI difficulty knob** (not in spec, 2026-06-28). Tiered profiles (BRUTE→GRUNT→CUNNING→APEX) per
    zone×tier + global Easy/Normal/Hard (±1 level AND a stat scalar — easy 0.9, hard 1.15hp/1.1atk).
    `src/config/ai.ts`. KEY FINDING: AI cleverness is asymmetric (dumber = much easier; smarter ≈ not
    much harder) — Hard's teeth come from the stat scalar. No in-game selector yet (defaults Normal).
12. **Enemy AI holds its wall** (2026-06-28). Non-fodder profiles won't suicide crew into losing
    trades (kill / exposed ship / free guard-pop / survivable chip — else HOLD). BRUTE still swings blindly.

## Bosses (supersedes spec §14 Thorn design)

13. **Thorn's Lockdown reworked** (2026-06-27): opens with a FULL crew board; his whole crew gains On
    Guard **every 3rd turn** (spec's "twice per fight, triggered by first crew death" is retired).
14. **Acts 2–3 exist** (beyond spec scope §0): Act 2 "The Deep" (boss: Kraken — tentacle wall, regrow
    every 3 turns, PLUS full re-summon when its body crosses 50% then 25% HP) and Act 3 "The Ghost
    Tide" (boss: Wraith — hull is intangible except on "solid" turns). `DESIGNED_ACTS = 3`.

## Run structure & economy

15. **Rewards reworked** (supersedes spec §9 "pick 1 of 3 cards" after skirmish, 2026-06-27):
    Skirmish = ONE weighted outcome (gold most common > card > upgrade > relic); Bounty = gold + relic;
    Reckoning (boss) = gold + card + relic. Beating an act boss heals only **25%** hull, not full.
16. **Bounty is a map node** (deviates from spec §9 "offered at a Port") — a flagged simplification,
    still open to revisit.
17. **Ports cluster in the back half of the route**; max 2 per act; at least 1 guaranteed (2026-06-27).
18. **Black Market elaborated** (extends spec §9): ~35% of ports; stocks 4 cards + 2 relics, cards sold
    PRE-UPGRADED (level 1), ~1.4× prices, plus a black-market-EXCLUSIVE card pool
    (`cards.blackmarket.ts`) that never appears in draft/rewards/standard shops.
19. **Upgrade costs scale** (extends spec §10): 30g → 55g → 80g by current level (`upgradePrice`).
    Reward/port UIs show the exact upgrade delta ("ATK 3→4 · +On Guard").
20. **Draft = 6 picks, starting boat draws 3** (supersedes spec §7 "10–15 picks" and §11 "draw 5",
    2026-06-28): a leaner, punchier meta. `DRAFT_PICKS_MIN = 6`; Sloop/Brig draw 3, Galleon 4.

## Presentation

21. **Art target: 8-bit, ¾ top-down** (supersedes spec §12 "16-bit SNES", 2026-07-06). Ships/world are
    top-down; crew/captains/monsters face the viewer. Style contract: `docs/asset-spec.md`.
22. **Sprite-sheet animation pipeline exists** (extends spec §12 "tween-only"): Aseprite PNG+JSON at an
    asset key auto-animates (idle/attack/hurt/death); CSS tweens remain the fallback juice. Audio is
    synthesized (WebAudio SFX + chiptune) with the same drop-in override.

## Meta / dev

23. `DEV_UNLOCK_ALL = true` during development (ship value false) + a `DEV ▸ jump to act` control on
    the map (gated by that flag).
24. **Save compatibility**: `SAVE_VERSION` bumps discard old runs instead of migrating (fine pre-release).
