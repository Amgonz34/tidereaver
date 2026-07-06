/** Presentational pieces for the run screens — warm parchment/wood to match combat. */
import type { Card, KeywordId, Relic } from '@/schema';
import type { RunState } from '@/core/run';
import { GEM, HEART, PixelSprite, Sprite, spriteForCard, SWORD } from '@/ui/art';
import { SIZE, TINT } from '@/ui/theme';

const KW: Record<KeywordId, string> = {
  to_arms: '»', on_guard: '◆', dead_shot: '◎', poison: '☣',
  stun: '✸', resurface: '≈', plunder: '⚓', rally: '❖', curse: '✷',
};

const CREW_TINT = TINT.crew;

export function RunCard({
  card,
  level = 0,
  onClick,
  disabled,
  badge,
  note,
}: {
  card: Card;
  level?: number;
  onClick?: () => void;
  disabled?: boolean;
  badge?: string;
  /** Small caption under the card — used to spell out what an upgrade changes. */
  note?: string;
}) {
  const isCrew = card.type === 'crewmate';
  return (
    <button
      type="button"
      className={`rcard${disabled ? ' rcard--dim' : ''}${onClick ? ' rcard--pick' : ''}`}
      onClick={onClick}
      disabled={!onClick || disabled}
    >
      <span className="rcard__cost">{card.cost}</span>
      {level > 0 && <span className="rcard__lvl">+{level}</span>}
      <Sprite artKey={card.art} fallback={spriteForCard(card)} primary={isCrew ? CREW_TINT : undefined} size={SIZE.runCard} className="rcard__sprite" />
      <span className="rcard__name">{card.name}</span>
      <span className="rcard__kw">{card.keywords.map((k) => KW[k]).join(' ')}</span>
      <span className="rcard__text">{card.text || (card.type === 'command' ? 'Command' : '')}</span>
      {isCrew && (
        <span className="rcard__stats">
          <span className="rstat rstat--atk">
            <PixelSprite art={SWORD} size={12} />
            {card.attack}
          </span>
          <span className="rstat rstat--hp">
            <PixelSprite art={HEART} size={12} />
            {card.health}
          </span>
        </span>
      )}
      {note && <span className="rcard__note">{note}</span>}
      {badge && <span className="rcard__badge">{badge}</span>}
    </button>
  );
}

export function RelicChip({
  relic,
  onClick,
  price,
  disabled,
}: {
  relic: Relic;
  onClick?: () => void;
  price?: number;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`relicchip${onClick ? ' relicchip--pick' : ''}`}
      onClick={onClick}
      disabled={!onClick || disabled}
    >
      <Sprite artKey={relic.art} fallback={GEM} primary={TINT.relic} size={SIZE.runRelic} className="relicchip__gem" />
      <span className="relicchip__body">
        <b>{relic.name}</b>
        <span>{relic.text}</span>
      </span>
      {price !== undefined && <em>{price}g</em>}
    </button>
  );
}

export function RunHud({ run }: { run: RunState }) {
  return (
    <div className="hud">
      <span className="hud__boat">⚓ {run.boat.name}</span>
      <span className="hud__hp">♥ {Math.max(0, run.shipHP)}/{run.shipMaxHP}</span>
      <span className="hud__gold">◈ {run.gold}</span>
      <span className="hud__deck">▤ {run.deck.length}</span>
      <span className="hud__relics">
        {run.relics.map((r) => (
          <em key={r.id} title={r.text}>
            {r.name}
          </em>
        ))}
      </span>
    </div>
  );
}
