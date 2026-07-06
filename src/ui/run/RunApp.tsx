/** Run router — renders the screen for the current run view and wires it to `useRun`. */
import { useState } from 'react';
import { boatById, CAPTAINS } from '@/content';
import { unlockedBoatIds, unlockedCaptainIds, type Achievement, type MetaState } from '@/core/meta';
import { DRAFT_PICKS, type IslandOutcome, type RewardBundle, type RunEvent, type RunState } from '@/core/run';
import type { CaptainId, Card, Relic } from '@/schema';
import { CombatScreen } from '@/ui/combat/CombatScreen';
import { PixelSprite, SAILOR, SHIP, Sprite } from '@/ui/art';
import { CAPTAIN_TINT, TINT } from '@/ui/theme';
import { useRun } from './useRun';
import { MapScreen } from './MapScreen';
import { PortScreen } from './PortScreen';
import { RelicChip, RunCard } from './parts';
import './run.css';

function CaptainSelect({ meta, onChoose }: { meta: MetaState; onChoose: (id: CaptainId) => void }) {
  const unlocked = new Set(unlockedCaptainIds(meta));
  return (
    <div className="run-screen captain">
      <h1 className="run-bigtitle">Choose your Captain</h1>
      <div className="captain__grid">
        {CAPTAINS.filter((c) => unlocked.has(c.id)).map((c) => (
          <button key={c.id} type="button" className="captain__card" onClick={() => onChoose(c.id)}>
            <PixelSprite art={SAILOR} primary={CAPTAIN_TINT[c.id]} size={56} className="captain__sprite" />
            <h3>{c.name}</h3>
            <p className="captain__kw">{c.signatureKeywords.join(' · ')}</p>
            <p className="captain__id">{c.identity}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function BoatSelect({ meta, onChoose }: { meta: MetaState; onChoose: (id: string) => void }) {
  const boats = unlockedBoatIds(meta).map(boatById);
  return (
    <div className="run-screen captain">
      <h1 className="run-bigtitle">Choose your Boat</h1>
      <div className="captain__grid">
        {boats.map((b) => (
          <button key={b.id} type="button" className="captain__card" onClick={() => onChoose(b.id)}>
            <Sprite artKey={b.art} fallback={SHIP} primary={TINT.boat} size={56} className="captain__sprite" />
            <h3>{b.name}</h3>
            <p className="captain__kw">
              grid {b.grid.cols}×{b.grid.rows} · {b.shipHP} HP · draw {b.drawPerTurn}
            </p>
            <p className="captain__id">{b.notes}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function DraftScreen({ index, choices, onPick }: { index: number; choices: Card[]; onPick: (c: Card) => void }) {
  return (
    <div className="run-screen draft">
      <h2 className="run-title">Fitting Out Your Ship</h2>
      <p className="draft__progress">Pick {index + 1} of {DRAFT_PICKS}</p>
      <div className="choice-row">
        {choices.map((c, i) => (
          <RunCard key={`${c.id}-${i}`} card={c} onClick={() => onPick(c)} />
        ))}
      </div>
    </div>
  );
}

function RelicScreen({ choices, onPick }: { choices: Relic[]; onPick: (r: Relic) => void }) {
  return (
    <div className="run-screen draft">
      <h2 className="run-title">Choose a Relic</h2>
      <div className="choice-row choice-row--relics">
        {choices.map((r) => (
          <RelicChip key={r.id} relic={r} onClick={() => onPick(r)} />
        ))}
      </div>
    </div>
  );
}

function RewardScreen({
  bundle,
  onTakeCard,
  onTakeRelic,
  onTakeUpgrade,
  onFinish,
}: {
  bundle: RewardBundle;
  onTakeCard: (c: Card | null) => void;
  onTakeRelic: (r: Relic | null) => void;
  onTakeUpgrade: (uid: string | null) => void;
  onFinish: () => void;
}) {
  const [cardDone, setCardDone] = useState(false);
  const [relicDone, setRelicDone] = useState(false);
  const [upgradeDone, setUpgradeDone] = useState(false);
  const needCard = bundle.cards.length > 0 && !cardDone;
  const needRelic = bundle.relics.length > 0 && !relicDone;
  const needUpgrade = bundle.upgrades.length > 0 && !upgradeDone;
  return (
    <div className="run-screen reward">
      <h2 className="run-title gameover__win">Spoils of Battle</h2>
      {bundle.gold > 0 && <p className="reward__gold">+{bundle.gold} gold</p>}

      {needCard && (
        <>
          <p className="draft__progress">Choose a card</p>
          <div className="choice-row">
            {bundle.cards.map((c, i) => (
              <RunCard key={`${c.id}-${i}`} card={c} onClick={() => { onTakeCard(c); setCardDone(true); }} />
            ))}
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { onTakeCard(null); setCardDone(true); }}>
            Skip card
          </button>
        </>
      )}

      {!needCard && needRelic && (
        <>
          <p className="draft__progress">Choose a relic</p>
          <div className="choice-row choice-row--relics">
            {bundle.relics.map((r) => (
              <RelicChip key={r.id} relic={r} onClick={() => { onTakeRelic(r); setRelicDone(true); }} />
            ))}
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { onTakeRelic(null); setRelicDone(true); }}>
            Skip relic
          </button>
        </>
      )}

      {!needCard && !needRelic && needUpgrade && (
        <>
          <p className="draft__progress">Upgrade a card</p>
          <div className="choice-row">
            {bundle.upgrades.map((u) => (
              <RunCard key={u.uid} card={u.card} level={u.level} badge="▲ Upgrade" note={u.delta} onClick={() => { onTakeUpgrade(u.uid); setUpgradeDone(true); }} />
            ))}
          </div>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { onTakeUpgrade(null); setUpgradeDone(true); }}>
            Skip upgrade
          </button>
        </>
      )}

      {!needCard && !needRelic && !needUpgrade && (
        <button type="button" className="btn btn--primary" onClick={onFinish}>
          Set Sail
        </button>
      )}
    </div>
  );
}

function EventScreen({ event, onChoose }: { event: RunEvent; onChoose: (i: number) => void }) {
  return (
    <div className="run-screen event">
      <h2 className="run-title">{event.title}</h2>
      <p className="event__text">{event.text}</p>
      <div className="event__choices">
        {event.choices.map((ch, i) => (
          <button key={i} type="button" className="btn event__choice" onClick={() => onChoose(i)}>
            <b>{ch.label}</b>
            <span>{ch.detail}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function IslandScreen({ outcome, onContinue }: { outcome: IslandOutcome; onContinue: () => void }) {
  const text =
    outcome.type === 'treasure'
      ? `Buried in the sand: ${outcome.gold} gold and a salvaged card.`
      : 'Nothing but sand and gulls.';
  return (
    <div className="run-screen event">
      <h2 className="run-title">Deserted Island</h2>
      <p className="event__text">{text}</p>
      <button type="button" className="btn btn--primary" onClick={onContinue}>
        Continue
      </button>
    </div>
  );
}

function RunEnd({
  win,
  unlocked,
  captain,
  battlesWon,
  gold,
  onExit,
}: {
  win: boolean;
  unlocked: Achievement[];
  captain: CaptainId;
  battlesWon: number;
  gold: number;
  onExit: () => void;
}) {
  const cap = CAPTAINS.find((c) => c.id === captain);
  return (
    <div className={`run-screen end ${win ? 'end--win' : 'end--lose'}`}>
      <h1 className="end__title">{win ? 'VICTORY' : 'DEFEAT'}</h1>
      <p className="end__sub">
        {win ? 'The Wraith is banished — the Ghost Tide is broken, and every sea is yours!' : 'Your ship is lost to the tides.'}
      </p>
      <div className={`end__portrait${win ? ' end__portrait--win' : ''}`}>
        <PixelSprite art={win ? SAILOR : SHIP} primary={win ? CAPTAIN_TINT[captain] : TINT.lost} size={72} />
      </div>
      <p className="end__captain">{cap?.name}</p>
      <div className="end__stats">
        <span className="end__stat">
          <b>{battlesWon}</b> battles won
        </span>
        <span className="end__stat">
          <b>{gold}</b> gold
        </span>
      </div>
      {unlocked.length > 0 && (
        <div className="end__unlocks">
          <h3>Achievements earned</h3>
          {unlocked.map((a) => (
            <p key={a.id}>
              <b>{a.name}</b> — {a.description}
              {a.unlocks?.boatId ? ' · new boat unlocked!' : ''}
            </p>
          ))}
        </div>
      )}
      <p className="end__note">{win ? 'The vertical slice ends here — more acts to come.' : 'Permadeath — this run is over.'}</p>
      <button type="button" className="btn btn--primary" onClick={onExit}>
        Return to Port
      </button>
    </div>
  );
}

export function RunApp({ onExit, resumeFrom }: { onExit: () => void; resumeFrom?: RunState }) {
  const r = useRun(resumeFrom);
  const { view, run, actions } = r;

  switch (view.screen) {
    case 'captain':
      return <CaptainSelect meta={r.meta} onChoose={actions.chooseCaptain} />;
    case 'boat':
      return <BoatSelect meta={r.meta} onChoose={actions.chooseBoat} />;
    case 'draft':
      return <DraftScreen index={view.pickIndex} choices={view.choices} onPick={actions.pickDraftCard} />;
    case 'relic':
      return <RelicScreen choices={view.choices} onPick={actions.pickRelic} />;
    case 'map':
      return run ? <MapScreen run={run} onChoose={actions.chooseNode} onDevJump={actions.devJumpToAct} /> : null;
    case 'combat':
      return <CombatScreen key={r.battleKey} config={view.config} onComplete={actions.onCombatComplete} />;
    case 'reward':
      return (
        <RewardScreen
          bundle={view.bundle}
          onTakeCard={actions.takeRewardCard}
          onTakeRelic={actions.takeRewardRelic}
          onTakeUpgrade={actions.takeRewardUpgrade}
          onFinish={actions.finishReward}
        />
      );
    case 'port':
      return run ? (
        <PortScreen
          run={run}
          shop={view.shop}
          blackMarket={view.blackMarket}
          bought={r.bought}
          onBuy={actions.buyShopItem}
          onRepair={actions.repairHull}
          onFitCannon={actions.fitCannon}
          onRemove={actions.removeDeckCard}
          onUpgrade={actions.upgradeDeckCard}
          onLeave={actions.leavePort}
        />
      ) : null;
    case 'event':
      return <EventScreen event={view.event} onChoose={actions.resolveEvent} />;
    case 'island':
      return <IslandScreen outcome={view.outcome} onContinue={actions.continueIsland} />;
    case 'won':
      return <RunEnd win unlocked={view.unlocked} captain={view.captain} battlesWon={view.battlesWon} gold={view.gold} onExit={onExit} />;
    case 'lost':
      return <RunEnd win={false} unlocked={view.unlocked} captain={view.captain} battlesWon={view.battlesWon} gold={view.gold} onExit={onExit} />;
  }
}
