/** Port: one menu of services — Repair, Shop (buy cards/relics), Remove card, Upgrade card. */
import { cannonSlotsFree, canUpgrade, cardById, describeUpgrade, PRICES, resolveEntry, upgradePrice, type RunState, type ShopItem } from '@/core/run';
import { RelicChip, RunCard, RunHud } from './parts';

export function PortScreen({
  run,
  shop,
  blackMarket = false,
  bought,
  onBuy,
  onRepair,
  onFitCannon,
  onRemove,
  onUpgrade,
  onLeave,
}: {
  run: RunState;
  shop: ShopItem[];
  blackMarket?: boolean;
  bought: Set<string>;
  onBuy: (item: ShopItem) => void;
  onRepair: () => void;
  onFitCannon: () => void;
  onRemove: (uid: string) => void;
  onUpgrade: (uid: string) => void;
  onLeave: () => void;
}) {
  const missing = run.shipMaxHP - run.shipHP;
  const cannonFree = cannonSlotsFree(run);
  return (
    <div className={`run-screen port${blackMarket ? ' port--black' : ''}`}>
      <RunHud run={run} />
      <h2 className="run-title">{blackMarket ? 'Black Market' : 'Port'}</h2>
      {blackMarket && <p className="port__flavor">Rarer goods, pre-upgraded — at a smuggler's premium.</p>}

      <div className="port__services">
        <button
          type="button"
          className="btn"
          onClick={onRepair}
          disabled={missing <= 0 || run.gold < PRICES.repairPerHP}
        >
          Repair Hull ({PRICES.repairPerHP}g / HP)
        </button>
        <button
          type="button"
          className="btn"
          onClick={onFitCannon}
          disabled={cannonFree <= 0 || run.gold < PRICES.fitCannon}
          title={cannonFree <= 0 ? 'All cannon slots full' : 'Fit a cannon: +1 Captain Command per turn'}
        >
          Fit Cannon ({PRICES.fitCannon}g) · {run.cannons.length}/{run.boat.cannonSlots ?? run.cannons.length} slots
        </button>
      </div>

      <h3>Shop</h3>
      <div className="port__shop">
        {shop.map((item) => {
          const tooPoor = run.gold < item.price;
          const sold = bought.has(item.id);
          const onClick = sold || tooPoor ? undefined : () => onBuy(item);
          return item.kind === 'card' ? (
            <RunCard key={item.id} card={item.card} level={item.level} badge={sold ? 'sold' : `${item.price}g`} onClick={onClick} disabled={sold || tooPoor} />
          ) : (
            <RelicChip key={item.id} relic={item.relic} price={item.price} onClick={onClick} disabled={sold || tooPoor} />
          );
        })}
      </div>

      <h3>Your Deck — Remove ({PRICES.removeCard}g) · Upgrade (cost rises with level)</h3>
      <div className="port__deck">
        {run.deck.map((entry) => {
          const upgradeable = canUpgrade(run, entry.uid);
          const price = upgradePrice(entry.upgradeLevel);
          const delta = upgradeable ? describeUpgrade(cardById(entry.cardId), entry.upgradeLevel) : '';
          const noRemove = run.gold < PRICES.removeCard;
          const noUpgrade = !upgradeable || run.gold < price;
          return (
            <div className="deckitem" key={entry.uid}>
              <RunCard card={resolveEntry(entry)} level={entry.upgradeLevel} />
              {delta && <span className="deckitem__delta" title="What the next upgrade changes">▲ {delta}</span>}
              <div className="deckitem__acts">
                <button type="button" className="btn btn--sm" disabled={noRemove} onClick={noRemove ? undefined : () => onRemove(entry.uid)}>
                  Remove
                </button>
                <button type="button" className="btn btn--sm" disabled={noUpgrade} onClick={noUpgrade ? undefined : () => onUpgrade(entry.uid)}>
                  {upgradeable ? `Upgrade (${price}g)` : 'Maxed'}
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
