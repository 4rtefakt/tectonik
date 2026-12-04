import { useEffect, useMemo, useReducer, useState } from "react";
import { conflicts, digitCounts, digitTotals, geometry, hintFor, isComplete, type Hint } from "@tectonik/shared";
import { useT } from "../i18n/index.js";
import { TUTORIAL } from "../lib/examples.js";
import { initialState, reduce, wrongCells, type GameAction, type GameState, type Puzzle } from "../lib/game.js";
import { describeHint } from "../lib/hintText.js";
import { getTints, setTutorialDone } from "../lib/storage.js";
import { TectonicGrid } from "../components/TectonicGrid.js";
import { BulbIcon, EraseIcon } from "../components/Icons.js";
import { Link } from "../components/Link.js";

/**
 * Tutoriel : une petite grille facile. Les deux premières cases sont guidées
 * (règle des zones, puis règle des voisines) ; le joueur finit ensuite seul,
 * vérification active et indices gratuits. Rien n'est envoyé au serveur.
 */
export function TutorialPage() {
  const [run, setRun] = useState(0);
  return <Tutorial key={run} onRestart={() => setRun((n) => n + 1)} />;
}

function Tutorial({ onRestart }: { onRestart: () => void }) {
  const t = useT();
  const p = useMemo<Puzzle>(() => ({ g: geometry(TUTORIAL), givens: TUTORIAL.grid, solution: TUTORIAL.solution }), []);
  const { g } = p;
  const [s, dispatch] = useReducer((st: GameState, a: GameAction) => reduce(p, st, a), null, () => initialState(p, null));
  const [step, setStep] = useState(1);
  const [freeHint, setFreeHint] = useState<Hint | null>(null);

  const complete = isComplete(g, s.values);
  const wrong = useMemo(() => new Set([...conflicts(g, s.values), ...wrongCells(p, s.values)].filter((i) => p.givens[i] === "0")), [g, p, s.values]);
  // étapes guidées : l'indice du moment (zone, puis voisine)
  const guided = step <= 2 && !wrong.size ? hintFor(g, p.givens, s.values, p.solution) : null;
  const shown = guided ?? freeHint;
  const view = shown && !complete ? describeHint(t, g, shown) : null;

  // la case guidée est remplie avec le bon chiffre : étape suivante
  const [target, setTarget] = useState<{ cell: number; digit: number } | null>(null);
  useEffect(() => {
    if (guided && (!target || target.cell !== guided.cell)) setTarget({ cell: guided.cell, digit: guided.digit });
  }, [guided, target]);
  useEffect(() => {
    if (target && s.values[target.cell] === target.digit) {
      setStep((n) => n + 1);
      setTarget(null);
    }
  }, [s.values, target]);
  useEffect(() => {
    if (freeHint && s.values[freeHint.cell] === freeHint.digit) setFreeHint(null);
  }, [freeHint, s.values]);
  useEffect(() => {
    if (complete) setTutorialDone();
  }, [complete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[1-5]$/.test(e.key)) dispatch({ type: "input", d: Number(e.key), check: false });
      else if (e.key === "Backspace" || e.key === "Delete") dispatch({ type: "erase" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const counts = digitCounts(s.values);
  const totals = digitTotals(g);
  const room = s.selected !== null && p.givens[s.selected] === "0" ? g.size[s.selected]! : g.maxDigit;

  return (
    <main className="page narrow-page tutorial">
      <h1>{t.tutorialTitle}</h1>
      <p className="muted">{t.tutorialIntro}</p>
      <ol className="rules">
        <li>{t.tutorialRule1}</li>
        <li>{t.tutorialRule2}</li>
      </ol>

      <div className="card tutorial-play">
        <p className="tutorial-say" aria-live="polite">
          {complete ? (
            <strong className="ok">{t.tutorialDone}</strong>
          ) : wrong.size ? (
            <span className="error">{t.tutorialWrong}</span>
          ) : guided && view ? (
            <>
              <strong>{t.tutorialStep(step)} · </strong>
              {view.text} {t.tutorialAct(guided.digit)}
            </>
          ) : (
            <>
              {t.tutorialFree}
              {freeHint && view && (
                <>
                  <br />
                  <strong>{t.hint} · </strong>
                  {view.text}
                </>
              )}
            </>
          )}
        </p>
        <TectonicGrid
          width={g.width}
          height={g.height}
          regions={TUTORIAL.regions}
          givens={p.givens}
          values={s.values}
          notes={s.notes}
          selected={complete ? null : s.selected}
          conflicts={wrong.size ? wrong : null}
          onSelect={complete ? undefined : (i) => dispatch({ type: "select", i })}
          solved={complete}
          tints={getTints()}
          marks={view ? { targets: [view.target], area: view.area } : null}
          maxSize={360}
        />
        {!complete && (
          <>
            <div className="keypad" role="group" aria-label={t.keypad} style={{ "--keys": g.maxDigit } as React.CSSProperties}>
              {Array.from({ length: g.maxDigit }, (_, k) => k + 1).map((d) => (
                <button key={d} type="button" className={`key${totals[d]! - counts[d]! <= 0 ? " spent" : ""}`} disabled={d > room} onClick={() => dispatch({ type: "input", d, check: false })}>
                  <span className="key-digit">{d}</span>
                </button>
              ))}
            </div>
            <div className="row wrap">
              <button type="button" className="icon-btn" onClick={() => dispatch({ type: "erase" })}>
                <EraseIcon />
                {t.erase}
              </button>
              {step > 2 && (
                <button type="button" className="icon-btn" onClick={() => setFreeHint(hintFor(g, p.givens, s.values, p.solution))}>
                  <BulbIcon />
                  {t.hint}
                </button>
              )}
            </div>
          </>
        )}
        <div className="row wrap">
          {complete && (
            <>
              <Link href="/" className="button primary">
                {t.tutorialPlay}
              </Link>
              <Link href="/practice/easy" className="button">
                {t.practiceCta(t.difficulty.easy.toLowerCase())}
              </Link>
            </>
          )}
          <Link href="/techniques" className="button">
            {t.techniques}
          </Link>
          <button type="button" className="subtle" onClick={onRestart}>
            {t.tutorialRestart}
          </button>
        </div>
      </div>
    </main>
  );
}
