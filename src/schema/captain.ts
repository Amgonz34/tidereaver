/**
 * Captain (class) schema (§6). Same card/action types across classes; the difference is
 * emphasis and synergy direction, expressed as keyword density + a distinct win condition.
 */
import type { ClassId, KeywordId } from './ids';

/** A playable captain id is a class id minus the non-playable `neutral`/`enemy` pools. */
export type CaptainId = Exclude<ClassId, 'neutral' | 'enemy'>;

export interface Captain {
  id: CaptainId;
  name: string;
  /** Short identity / win-condition blurb. */
  identity: string;
  /** Keywords this class carries at the highest density (not exclusive to it). */
  signatureKeywords: KeywordId[];
  art: string;
}
