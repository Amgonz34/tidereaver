/**
 * The playable battle screen — a left↔right naval broadside: the player's ship sits at the far left
 * and the enemy's at the far right, their crews drawn up in vertical ranks (front rank facing the
 * centre) across the water. Every interaction goes through the engine's legal-move helpers, so the
 * UI can only ever issue legal actions.
 */
import { useEffect } from 'react';
import type { SideState } from '@/core/combat';
import { relicById } from '@/content';
import { GEM, Sprite, spriteForKey } from '@/ui/art';
import { SIZE, TINT } from '@/ui/theme';
import { useBattle, shipFxKey, type BattleConfig, type BattleResult } from './useBattle';
import { CannonPips, EmptySlot, HandCardView, MonsterBand, MoralePips, ShipPanel, UnitToken } from './parts';
import { SceneBackdrop } from './SceneBackdrop';
import './combat.css';

export function CombatScreen({
  config,
  onComplete,
}: {
  config: BattleConfig;
  onComplete: (result: BattleResult) => void;
}) {
  const b = useBattle(config);

  useEffect(() => {
    b.actions.newBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const s = b.state;
  if (!s) return <div className="combat combat--loading">Setting sail…</div>;

  const cellUnit = (side: SideState, row: number, col: number) => {
    const id = side.grid[row]?.[col];
    return id ? side.units[id] : undefined;
  };

  function renderBoard(side: SideState, who: 'player' | 'enemy') {
    const rowCount = side.grid.length;
    // Ranks are vertical columns; the front rank (row 0) faces the centre. Player sits on the left,
    // so its front rank is the right-most column (iterate ranks back→front); enemy is mirrored.
    const rankOrder =
      who === 'player'
        ? Array.from({ length: rowCount }, (_, i) => rowCount - 1 - i)
        : Array.from({ length: rowCount }, (_, i) => i);
    return (
      <div className={`board board--${who}`}>
        {rankOrder.map((row) => (
          <div className="board__rank" key={row}>
            {(side.grid[row] ?? []).map((_, col) => {
              const unit = cellUnit(side, row, col);
              if (unit) {
                const isPlayer = who === 'player';
                const targetable = b.targetUnits.has(unit.unitId);
                const clickable = targetable || isPlayer;
                return (
                  <UnitToken
                    key={`${row}-${col}`}
                    unit={unit}
                    fx={b.fx[unit.unitId]}
                    anim={b.anim[unit.unitId]}
                    selected={b.selectedUnitId === unit.unitId}
                    actionable={isPlayer && !b.selection && b.actionableUnits.has(unit.unitId)}
                    targetable={targetable}
                    onClick={clickable ? () => b.actions.clickUnit(who, unit.unitId) : undefined}
                  />
                );
              }
              const ghost = b.ghosts.find((g) => g.side === who && g.row === row && g.col === col);
              if (ghost) {
                return (
                  <div key={`${row}-${col}`} className={`unit unit--ghost unit--${who}`} aria-hidden>
                    <Sprite
                      artKey={ghost.art}
                      fallback={spriteForKey(ghost.art)}
                      primary={who === 'player' ? TINT.player : TINT.enemy}
                      size={SIZE.unit}
                      state="death"
                      className="unit__sprite"
                    />
                  </div>
                );
              }
              const selectable =
                who === 'player' && b.selectableSlots.some((p) => p.row === row && p.col === col);
              return (
                <EmptySlot
                  key={`${row}-${col}`}
                  selectable={selectable}
                  onClick={() => b.actions.clickSlot(row, col)}
                />
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  const ended = s.phase === 'ended';
  const banner = ended ? '' : b.playerTurn ? 'Your turn' : 'Enemy turn…';

  const relicTray =
    b.playerRelics.length > 0 ? (
      <div className="relictray">
        {b.playerRelics.map((id) => {
          const relic = relicById(id);
          if (!relic) return null;
          const usable = b.usableRelics.has(id);
          const activated = relic.type === 'activated';
          return (
            <button
              key={id}
              type="button"
              className={`relicpin${usable ? ' relicpin--usable' : ''}${activated ? ' relicpin--activated' : ''}`}
              title={`${relic.name} — ${relic.text}`}
              disabled={!usable}
              onClick={usable ? () => b.actions.clickRelic(id) : undefined}
            >
              <Sprite artKey={relic.art} fallback={GEM} primary={TINT.relic} size={SIZE.relic} />
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="combat">
      <SceneBackdrop act={config.act} />
      {b.enemyToast && (
        <div className="enemytoast" key={b.enemyToast.id}>
          <span className="enemytoast__label">Enemy {b.enemyToast.kind === 'command' ? 'casts' : 'deploys'}</span>
          <span className="enemytoast__name">{b.enemyToast.name}</span>
        </div>
      )}
      <div className="arena">
        <div className="side side--player">
          <ShipPanel
            name={s.player.boat.name}
            artKey={s.player.boat.art}
            hp={s.player.shipHP}
            maxHp={s.player.shipMaxHP}
            fx={b.fx[shipFxKey('player')]}
            anim={b.anim[shipFxKey('player')]}
            side="player"
          />
          {renderBoard(s.player, 'player')}
        </div>

        <div className="arena__vs">⚔</div>

        <div className="side side--enemy">
          {renderBoard(s.enemy, 'enemy')}
          {s.enemy.noShip ? (
            <MonsterBand name={s.enemy.boat.name} />
          ) : (
            <ShipPanel
              name={s.enemy.boat.name}
              artKey={s.enemy.boat.art}
              hp={s.enemy.shipHP}
              maxHp={s.enemy.shipMaxHP}
              fx={b.fx[shipFxKey('enemy')]}
              anim={b.anim[shipFxKey('enemy')]}
              side="enemy"
              targetable={b.targetShips.has('enemy')}
              onClick={() => b.actions.clickShip('enemy')}
            />
          )}
        </div>
      </div>

      <div className="combat__status">
        <span className="combat__banner">{banner}</span>
        {b.prompt && <span className="combat__hint">{b.prompt}</span>}
        {b.canSwitchToAbility && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={b.actions.useAbility}>
            Use Ability
          </button>
        )}
        {b.guardAction && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={b.actions.toggleGuard}>
            {b.guardAction.label}
          </button>
        )}
        {b.selection && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={b.actions.clearSelection}>
            Cancel
          </button>
        )}
        <span className="combat__spacer" />
        <CannonPips total={s.player.cannons ?? 0} used={s.player.commandsThisTurn} />
        <MoralePips morale={s.player.morale} max={s.player.moraleMax} />
        <button type="button" className="btn btn--primary" onClick={b.actions.endPlayerTurn} disabled={!b.playerTurn}>
          End Turn
        </button>
      </div>

      {relicTray}

      <div className="combat__hand">
        {s.player.hand.map((inst) => (
          <HandCardView
            key={inst.instanceId}
            inst={inst}
            playable={b.playableCardIds.has(inst.instanceId)}
            affordable={inst.card.cost <= s.player.morale}
            selected={b.selectedCardId === inst.instanceId}
            onClick={() => b.actions.clickHandCard(inst.instanceId)}
          />
        ))}
        {s.player.hand.length === 0 && <span className="combat__handempty">No cards in hand</span>}
      </div>

      {ended && (
        <div className="gameover">
          <div className="gameover__panel">
            <h2 className={s.winner === 'player' ? 'gameover__win' : 'gameover__lose'}>
              {s.winner === 'player' ? 'Victory!' : 'Your ship is lost…'}
            </h2>
            <div className="gameover__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onComplete({ winner: s.winner ?? 'enemy', playerShipHP: s.player.shipHP })}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
