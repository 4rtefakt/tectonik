import { DIFFICULTIES, digitsOf, geometry, type Difficulty, type Technique } from "@tectonik/shared";
import { useT } from "../i18n/index.js";
import { getTints } from "../lib/storage.js";
import { TECHNIQUE_EXAMPLES, type TechniqueExample } from "../lib/examples.js";
import { TectonicGrid } from "../components/TectonicGrid.js";
import { Link } from "../components/Link.js";

/** Techniques nouvelles à chaque niveau (un niveau se sert aussi de celles d'avant). */
const BY_LEVEL: Record<Difficulty, Technique[]> = {
  easy: ["hiddenSingle", "nakedSingle"],
  medium: ["pointing"],
  hard: ["nakedPair", "hiddenPair", "nakedTriple"],
  expert: ["contradiction"],
};

/** Candidats que l'étape élimine, par case touchée. */
function eliminated(e: TechniqueExample): Record<number, number[]> {
  const { technique, targets, digits } = e.step;
  if (technique === "hiddenSingle" || technique === "nakedSingle") return {};
  const out: Record<number, number[]> = {};
  for (const i of targets) {
    const cand = digitsOf(e.candidates[i] ?? 0);
    out[i] = technique === "hiddenPair" ? cand.filter((d) => !digits.includes(d)) : cand.filter((d) => digits.includes(d));
  }
  return out;
}

export function TechniquesPage() {
  const t = useT();
  const tints = getTints();
  return (
    <main className="page narrow-page techniques">
      <h1>{t.techniquesTitle}</h1>
      <p className="muted">{t.techniquesIntro}</p>
      <p className="muted small">{t.candidatesNote}</p>
      {DIFFICULTIES.map((level) => (
        <section key={level} className="level-block" aria-labelledby={`level-${level}`}>
          <h2 id={`level-${level}`} className={`diff ${level}`}>
            {t.difficulty[level]}
          </h2>
          <p className="muted">
            {t.levelIntro[level]}{" "}
            <Link href={`/practice/${level}`}>{t.practiceCta(t.difficulty[level].toLowerCase())}</Link>
          </p>
          {BY_LEVEL[level].map((tech) => {
            const e = TECHNIQUE_EXAMPLES.find((x) => x.technique === tech);
            return (
              <article key={tech} className="card technique" id={tech}>
                <h3>{t.techniqueName[tech]}</h3>
                <p>{t.techniqueRule[tech]}</p>
                {e && <Example e={e} tints={tints} />}
              </article>
            );
          })}
        </section>
      ))}
      <p className="row wrap">
        <Link href="/tutorial" className="button">
          {t.tutorial}
        </Link>
        <Link href="/" className="button primary">
          {t.play}
        </Link>
      </p>
    </main>
  );
}

function Example({ e, tints }: { e: TechniqueExample; tints: boolean }) {
  const t = useT();
  const g = geometry(e);
  const values = Array.from(e.values, Number);
  const { technique, cells, targets, digits } = e.step;
  const single = technique === "hiddenSingle" || technique === "nakedSingle";
  const caption = single
    ? technique === "hiddenSingle"
      ? t.hintHidden(digits[0]!)
      : t.hintNaked(digits[0]!, g.size[targets[0]!]!)
    : t.hintSteps[technique]?.(digits);
  return (
    <figure className="example">
      <TectonicGrid
        width={e.width}
        height={e.height}
        regions={e.regions}
        givens={e.values}
        values={values}
        notes={e.candidates.map((m, i) => (values[i] ? 0 : m))}
        selected={null}
        conflicts={null}
        tints={tints}
        highlight={single ? digits[0] : undefined}
        marks={{ targets, area: cells.filter((i) => !targets.includes(i)) }}
        struck={eliminated(e)}
        maxSize={320}
      />
      <figcaption className="small">
        <strong>{t.example} </strong>
        {caption}
      </figcaption>
    </figure>
  );
}
