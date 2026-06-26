/** Port: one menu of services — Repair, Shop (buy cards/relics), Remove card, Upgrade card. */
import { canUpgrade, PRICES, resolveEntry, type RunState, type ShopItem } from '@/core/run';
import { RelicChip, RunCard, RunHud } from './parts';

export function PortScreen({
  run,
  shop,
  bought,
  onBuy,
  onRepair,
  onRemove,
  onUpgrade,
  onLeave,
}: {
  run: RunState;
  shop: ShopItem[];
  bought: Set<string>;
  onBuy: (item: ShopItem) => void;
  onRepair: () => void;
  onRemove: (uid: string) => void;
  onUpgrade: (uid: string) => void;
  onLeave: () => void;
}) {
  const missing = run.shipMaxHP - run.shipHP;
  return (
    <div className="run-screen port">
      <RunHud run={run} />
      <h2 className="run-title">Port</h2>

      <div className="port__services">
        <button
          type="button"
          className="btn"
          onClick={onRepair}
          disabled={missing <= 0 || run.gold < PRICES.repairPerHP}
        >
          Repair Hull ({PRICES.repairPerHP}g / HP)
        </button>
      </div>

      <h3>Shop</h3>
      <div className="port__shop">
        {shop.map((item) => {
          const tooPoor = run.gold < item.price;
          const sold = bought.has(item.id);
          const onClick = sold || tooPoor ? undefined : () => onBuy(item);
          return item.kind === 'card' ? (
            <RunCard key={item.id} card={item.card} badge={sold ? 'sold' : `${item.price}g`} onClick={onClick} disabled={sold || tooPoor} />
          ) : (
            <RelicChip key={item.id} relic={item.relic} price={item.price} onClick={onClick} disabled={sold || tooPoor} />
          );
        })}
      </div>

      <h3>Your Deck — Remove ({PRICES.removeCard}g) · Upgrade ({PRICES.upgradeCard}g)</h3>
      <div className="port__deck">
        {run.deck.map((entry) => {
          const noRemove = run.gold < PRICES.removeCard;
          const noUpgrade = !canUpgrade(run, entry.uid) || run.gold < PRICES.upgradeCard;
          return (
            <div className="deckitem" key={entry.uid}>
              <RunCard card={resolveEntry(entry)} level={entry.upgradeLevel} />
              <div className="deckitem__acts">
                <button type="button" className="btn btn--sm" disabled={noRemove} onClick={noRemove ? undefined : () => onRemove(entry.uid)}>
                  Remove
                </button>
                <button type="button" className="btn btn--sm" disabled={noUpgrade} onClick={noUpgrade ? undefined : () => onUpgrade(entry.uid)}>
                  Upgrade
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" className="btn btn--primary port__leave" onClick={onLeave}>
        Set Sail
      </button>
    </div>
  );
}
