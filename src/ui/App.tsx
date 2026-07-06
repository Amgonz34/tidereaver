/**
 * Placeholder title screen. Its only job right now is to PROVE the data layer is wired: it reads
 * tunable constants + boats + captains and renders them. No game logic lives here — the engine
 * (pure `src/core`) is built next, and this screen will be replaced by real screens in `ui/`.
 */
import { useEffect, useState } from 'react';
import { BOATS, CAPTAINS } from '@/content';
import { HAND_CAP, MORALE_CAP, MORALE_START, RULES, DEV_UNLOCK_ALL } from '@/config/constants';
import type { RunState } from '@/core/run';
import { clearRun, hasRunSave, loadRun } from '@/persistence/saveRun';
import { loadMeta } from '@/persistence/meta';
import { initAudioOnGesture } from '@/audio';
import { AudioControls } from './AudioControls';
import { RunApp } from './run/RunApp';

export function App() {
  const [screen, setScreen] = useState<'title' | 'run'>('title');
  const [resumeFrom, setResumeFrom] = useState<RunState | null>(null);

  useEffect(() => initAudioOnGesture(), []); // unlock + start music on the first user gesture

  if (screen === 'run') {
    // onExit fires only from the won/lost end screens — the run is over, so guarantee no stale save
    // lingers (defence-in-depth on top of endRun's clearRun; no finished run should be resumable).
    return (
      <>
        <AudioControls />
        <RunApp
          resumeFrom={resumeFrom ?? undefined}
          onExit={() => {
            clearRun();
            setResumeFrom(null);
            setScreen('title');
          }}
        />
      </>
    );
  }

  const canResume = hasRunSave();
  const meta = loadMeta();

  return (
    <main className="title">
      <AudioControls />
      <header className="title__hero">
        <h1 className="title__name">Tidereaver</h1>
        <p className="title__tag">A fantasy-pirate roguelite deck-builder</p>
        <p className="title__status">
          Full run · saves · unlocks — {meta.achievements.length} achievement
          {meta.achievements.length === 1 ? '' : 's'} earned
        </p>
        <div className="title__ctas">
          {canResume && (
            <button
              type="button"
              className="title__cta"
              onClick={() => {
                setResumeFrom(loadRun());
                setScreen('run');
              }}
            >
              ⚓ Resume Run
            </button>
          )}
          <button
            type="button"
            className={`title__cta${canResume ? ' title__cta--ghost' : ''}`}
            onClick={() => {
              setResumeFrom(null);
              setScreen('run');
            }}
          >
            {canResume ? 'New Run' : '⚓ Set Sail — Begin a Run'}
          </button>
        </div>
      </header>

      <section className="panel">
        <h2>Captains</h2>
        <ul className="cards">
          {CAPTAINS.map((c) => (
            <li key={c.id} className="card">
              <h3>{c.name}</h3>
              <p className="card__sub">{c.signatureKeywords.join(' · ')}</p>
              <p className="card__body">{c.identity}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Boats</h2>
        <ul className="cards">
          {BOATS.map((b) => (
            <li key={b.id} className="card">
              <h3>{b.name}</h3>
              <p className="card__sub">
                grid {b.grid.cols}×{b.grid.rows} · {b.shipHP} HP · draw {b.drawPerTurn}
              </p>
              <p className="card__body">{b.notes}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Config (tunable)</h2>
        <p className="config">
          Morale {MORALE_START}→{MORALE_CAP} · hand cap {HAND_CAP} · crew rule{' '}
          <code>{RULES.crewCardPolicy}</code> · retaliation{' '}
          <code>{String(RULES.combatRetaliation)}</code> · dev-unlock{' '}
          <code>{String(DEV_UNLOCK_ALL)}</code>
        </p>
      </section>
    </main>
  );
}
