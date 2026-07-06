/** Presentational pieces for the combat screen. No engine imports beyond types — pure rendering. */
import type { KeywordId } from '@/schema';
import type { CardInstance, CrewUnit } from '@/core/combat';
import { HEART, PixelSprite, SHIP, Sprite, spriteForCard, SWORD } from '@/ui/art';
import { SIZE, TINT } from '@/ui/theme';

const PLAYER_TINT = TINT.player;
const ENEMY_TINT = TINT.enemy;
const CARD_TINT = TINT.crew;

function StatRow({ attack, health }: { attack: number; health: number }) {
  return (
    <span className="stats">
      <span className="stat stat--atk">
        <PixelSprite art={SWORD} size={13} />
        {attack}
      </span>
      <span className="stat stat--hp">
        <PixelSprite art={HEART} size={13} />
        {health}
      </span>
    </span>
  );
}

const KW_BADGE: Record<KeywordId, { icon: string; label: string }> = {
  to_arms: { icon: '»', label: 'To Arms' },
  on_guard: { icon: '◆', label: 'On Guard' },
  dead_shot: { icon: '◎', label: 'Dead Shot' },
  poison: { icon: '☣', label: 'Poison' },
  stun: { icon: '✸', label: 'Stun' },
  resurface: { icon: '≈', label: 'Resurface' },
  plunder: { icon: '⚓', label: 'Plunder' },
  rally: { icon: '❖', label: 'Rally' },
  curse: { icon: '✷', label: 'Curse' },
};

function Keywords({ keywords }: { keywords: KeywordId[] }) {
  if (keywords.length === 0) return null;
  return (
    <span className="kw">
      {keywords.map((k) => (
        <span key={k} className="kw__badge" title={KW_BADGE[k].label}>
          {KW_BADGE[k].icon}
        </span>
      ))}
    </span>
  );
}

/** The ability text to show on hover/in hand: the authored text, else a keyword summary. */
function cardTip(card: { text: string; keywords: KeywordId[] }): string {
  if (card.text) return card.text;
  return card.keywords.map((k) => KW_BADGE[k].label).join(', ');
}

export function ShipBar({
  name,
  hp,
  maxHp,
  fx,
  targetable,
  onClick,
}: {
  name: string;
  hp: number;
  maxHp: number;
  fx?: string;
  targetable?: boolean;
  onClick?: () => void;
}) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return (
    <button
      type="button"
      className={`ship${targetable ? ' ship--targetable' : ''}${fx ? ` fx-${fx}` : ''}`}
      onClick={onClick}
      disabled={!targetable}
    >
      <span className="ship__name">{name}</span>
      <span className="ship__bar">
        <span className="ship__fill" style={{ width: `${pct}%` }} />
        <span className="ship__hp">
          {Math.max(0, hp)}/{maxHp}
        </span>
      </span>
    </button>
  );
}

/** A no-ship enemy (§13 monster group / solo beast): just a nameplate — the creatures ARE the threat. */
export function MonsterBand({ name }: { name: string }) {
  return (
    <div className="monsterband">
      <span className="monsterband__name">{name}</span>
      <span className="monsterband__tag">Slay them all</span>
    </div>
  );
}

/** A ship at one end of the broadside arena: sprite + name + HP bar (clickable when in range). */
export function ShipPanel({
  name,
  artKey,
  hp,
  maxHp,
  fx,
  anim,
  targetable,
  side,
  onClick,
}: {
  name: string;
  artKey?: string;
  hp: number;
  maxHp: number;
  fx?: string;
  /** Animation state for an animated ship asset (idle/hurt/cast…). */
  anim?: string;
  targetable?: boolean;
  side: 'player' | 'enemy';
  onClick?: () => void;
}) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  return (
    <button
      type="button"
      className={`shipp shipp--${side}${targetable ? ' shipp--targetable' : ''}${fx ? ` fx-${fx}` : ''}`}
      onClick={onClick}
      disabled={!targetable}
    >
      <Sprite artKey={artKey} fallback={SHIP} primary={side === 'player' ? PLAYER_TINT : ENEMY_TINT} size={SIZE.ship} state={anim} className="shipp__sprite" />
      <span className="shipp__name">{name}</span>
      <span className="shipp__bar">
        <span className="shipp__fill" style={{ width: `${pct}%` }} />
        <span className="shipp__hp">{Math.max(0, hp)}/{maxHp}</span>
      </span>
    </button>
  );
}

export function MoralePips({ morale, max }: { morale: number; max: number }) {
  const total = Math.max(morale, max);
  return (
    <span className="morale" title={`Morale ${morale}/${max}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`morale__pip${i < morale ? ' morale__pip--full' : ''}`} />
      ))}
    </span>
  );
}

/** Cannon slots = Captain Commands you can still fire this turn (each command spends one). */
export function CannonPips({ total, used }: { total: number; used: number }) {
  if (total <= 0) return null;
  const ready = Math.max(0, total - used);
  return (
    <span className="cannons" title={`Cannons — ${ready}/${total} Captain Commands left this turn`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`cannons__pip${i < ready ? ' cannons__pip--ready' : ''}`} />
      ))}
    </span>
  );
}

function StatusBadges({ unit }: { unit: CrewUnit }) {
  const poison = unit.statuses.filter((s) => s.status === 'poison').reduce((a, s) => a + s.value, 0);
  const curse = unit.statuses.filter((s) => s.status === 'curse').reduce((a, s) => a + s.value, 0);
  const stunned = unit.statuses.some((s) => s.status === 'stun');
  if (!poison && !curse && !stunned) return null;
  return (
    <span className="ustatus">
      {poison > 0 && <span className="ustatus__b ustatus--poison" title={`Poison ${poison}`}>☣{poison}</span>}
      {curse > 0 && <span className="ustatus__b ustatus--curse" title={`Curse −${curse} attack`}>✷{curse}</span>}
      {stunned && <span className="ustatus__b ustatus--stun" title="Stunned">✸</span>}
    </span>
  );
}

export function UnitToken({
  unit,
  selected,
  actionable,
  targetable,
  fx,
  anim,
  onClick,
}: {
  unit: CrewUnit;
  selected?: boolean;
  actionable?: boolean;
  targetable?: boolean;
  fx?: string;
  /** Animation state for an animated crew asset (idle/attack/hurt/death…). */
  anim?: string;
  onClick?: () => void;
}) {
  const cls = [
    'unit',
    `unit--${unit.side}`,
    selected ? 'unit--selected' : '',
    actionable ? 'unit--actionable' : '',
    targetable ? 'unit--targetable' : '',
    unit.onGuard ? 'unit--guard' : '',
    fx ? `fx-${fx}` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const tip = cardTip(unit.source.card);
  return (
    <button type="button" className={cls} onClick={onClick} disabled={!onClick} title={tip || undefined}>
      {unit.onGuard && <span className="unit__guard" title="On Guard">◆</span>}
      <StatusBadges unit={unit} />
      <Sprite
        artKey={unit.source.card.art}
        fallback={spriteForCard(unit.source.card)}
        primary={unit.side === 'player' ? PLAYER_TINT : ENEMY_TINT}
        size={SIZE.unit}
        state={anim}
        className="unit__sprite"
      />
      <span className="unit__name">{unit.name}</span>
      <Keywords keywords={unit.keywords} />
      <StatRow attack={unit.attack} health={unit.health} />
      {tip && (
        <span className="unit__tip">
          <b>{unit.name}</b>
          {tip}
        </span>
      )}
    </button>
  );
}

export function EmptySlot({
  selectable,
  onClick,
}: {
  selectable?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={`slot${selectable ? ' slot--selectable' : ''}`}
      onClick={selectable ? onClick : undefined}
      disabled={!selectable}
    >
      {selectable ? '+' : ''}
    </button>
  );
}

export function HandCardView({
  inst,
  playable,
  affordable,
  selected,
  onClick,
}: {
  inst: CardInstance;
  playable?: boolean;
  affordable?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const card = inst.card;
  const isCrew = card.type === 'crewmate';
  const cls = [
    'hcard',
    playable ? 'hcard--playable' : '',
    !affordable ? 'hcard--dim' : '',
    selected ? 'hcard--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button type="button" className={cls} onClick={onClick} title={cardTip(card)}>
      <span className="hcard__cost">{card.cost}</span>
      <Sprite artKey={card.art} fallback={spriteForCard(card)} primary={isCrew ? CARD_TINT : undefined} size={SIZE.card} className="hcard__sprite" />
      <span className="hcard__name">{card.name}</span>
      <Keywords keywords={card.keywords} />
      {isCrew ? <StatRow attack={card.attack} health={card.health} /> : <span className="hcard__type">Command</span>}
      {card.text && <span className="hcard__text">{card.text}</span>}
    </button>
  );
}
