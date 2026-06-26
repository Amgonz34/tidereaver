/**
 * Script-hook registry (Card Schema §5) — the escape hatch for the rare card whose logic can't
 * be expressed with the structured effect vocabulary. Data references a `script` id; the engine
 * looks up the handler here. Handlers receive the full battle context and must respect the same
 * rules (targeting, the Depths, triggers) as structured effects.
 *
 * Rule of thumb: if >~10% of cards need scripts, extend the effect vocabulary (§3) instead.
 *
 * `ctx` is typed `unknown` until the combat engine defines `BattleContext`; it will be narrowed
 * to that type when the engine lands (Phase 1).
 */
export type ScriptHandler = (ctx: unknown) => void;

export const SCRIPTS: Readonly<Record<string, ScriptHandler>> = {
  // TODO §17: register handlers here, e.g. 'dj_mass_resurface_at_1hp': (ctx) => { ... }
};
