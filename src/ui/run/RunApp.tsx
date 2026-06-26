/** Run router — renders the screen for the current run view and wires it to `useRun`. */
import { boatById, CAPTAINS } from '@/content';
import { unlockedBoatIds, unlockedCaptainIds, type Achievement, type MetaState } from '@/core/meta';
import { DRAFT_PICKS, type IslandOutcome, type RunEvent, type RunState } from '@/core/run';
import type { CaptainId, Card, Relic } from '@/schema';
import { CombatScreen } from '@/ui/combat/CombatScreen';
import { PixelSprite, SAILOR, SHIP, Sprite } from '@/ui/art';
import { useRun } from './useRun';
import { MapScreen } from './MapScreen';
import { PortScreen } from './PortScreen';
import { RelicChip, RunCard } from './parts';
import './run.css';

const CAPTAIN_TINT: Record<CaptainId, string> = {
  blackbeard: '#d2533f',
  burke: '#4a86c4',
  davy_jones: '#9b6fd4',
};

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
            <Sprite artKey={b.art} fallback={SHIP} primary="#2bb1a8" size={56} className="captain__sprite" />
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

function RewardScreen({ choices, gold, onTake }: { choices: Card[]; gold: number; onTake: (c: Card | null) => void }) {
  return (
    <div className="run-screen reward">
      <h2 className="run-title gameover__win">Victory!</h2>
      <p className="reward__gold">+{gold} gold</p>
      <p className="draft__progress">Choose a card reward</p>
      <div className="choice-row">
        {choices.map((c, i) => (
          <RunCard key={`${c.id}-${i}`} card={c} onClick={() => onTake(c)} />
        ))}
      </div>
      <button type="button" className="btn btn--ghost" onClick={() => onTake(null)}>
        Skip
      </button>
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
        {win ? 'The Trade Lanes are yours — Act 1 cleared!' : 'Your ship is lost to the tides.'}
      </p>
      <div className={`end__portrait${win ? ' end__portrait--win' : ''}`}>
        <PixelSprite art={win ? SAILOR : SHIP} primary={win ? CAPTAIN_TINT[captain] : '#7a8a96'} size={72} />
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
      return run ? <MapScreen run={run} onChoose={actions.chooseNode} /> : null;
    case 'combat':
      return <CombatScreen key={r.battleKey} config={view.config} onComplete={actions.onCombatComplete} />;
    case 'reward':
      return <RewardScreen choices={view.choices} gold={view.gold} onTake={actions.takeReward} />;
    case 'port':
      return run ? (
        <PortScreen
          run={run}
          shop={view.shop}
          bought={r.bought}
          onBuy={actions.buyShopItem}
          onRepair={actions.repairHull}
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
