/**
 * Exemples de la page « Techniques » et grille du tutoriel, trouvés par la
 * résolution elle-même : pour chaque technique, une vraie grille (solution
 * unique) résolue « à la main » jusqu'au moment où cette technique sert pour
 * la première fois. Écrit packages/web/src/lib/examples.ts :
 *   npm run --workspace @tectonik/generator examples
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { digitsToString, findStep, geometry, nextDeduction, type Difficulty, type StepState, type Technique } from "@tectonik/shared";
import { attempt } from "./generate.js";
import { hashSeed, mulberry32 } from "./rng.js";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, "../../web/src/lib/examples.ts");

/** Technique → niveau des grilles où la chercher. */
const TECHNIQUES: [Technique, Difficulty][] = [
  ["hiddenSingle", "easy"],
  ["nakedSingle", "easy"],
  ["pointing", "medium"],
  ["nakedPair", "hard"],
  ["hiddenPair", "hard"],
  ["nakedTriple", "hard"],
  ["contradiction", "expert"],
];
// Pas de triplet caché : dans une zone de 5 cases au plus, c'est toujours aussi une paire
// (ou un singleton) sur les cases restantes, qui passe avant ; il ne sert jamais en premier.
/** Du plus petit au plus grand : on garde le premier exemple trouvé, donc le plus petit. */
const SIZES: [number, number][] = [
  [5, 5],
  [6, 5],
  [6, 6],
  [7, 6],
  [7, 7],
  [8, 7],
  [8, 8],
];

interface Example {
  technique: Technique;
  width: number;
  height: number;
  regions: string;
  values: string;
  candidates: number[];
  solution: string;
  step: StepState["step"];
}

const examples: Example[] = [];
for (const [technique, difficulty] of TECHNIQUES) {
  const rng = mulberry32(hashSeed(`tectonik-examples:${technique}`));
  let ex: Example | null = null;
  for (const [w, h] of SIZES) {
    for (let k = 0; k < 400 && !ex; k++) {
      const p = attempt(rng, difficulty, { width: w, height: h });
      if (!p) continue;
      const g = geometry(p);
      const at = findStep(g, Array.from(p.grid, Number), technique);
      // un exemple lisible : au moins une case touchée, pas une grille déjà presque pleine
      if (!at || at.values.filter((v) => !v).length < g.cells / 3) continue;
      ex = { technique, width: w, height: h, regions: p.regions, values: digitsToString(at.values), candidates: at.candidates, solution: p.solution, step: at.step };
    }
    if (ex) break;
  }
  if (!ex) throw new Error(`exemple introuvable : ${technique}`);
  examples.push(ex);
  console.log(`${technique.padEnd(14)} ${ex.width}×${ex.height} ${JSON.stringify(ex.step)}`);
}

// Tutoriel : une petite grille facile dont la première déduction est un singleton caché (règle des zones)
// et la deuxième un singleton nu dû à une voisine (règle des cases qui se touchent).
let tutorial: { width: number; height: number; regions: string; grid: string; solution: string } | null = null;
const trng = mulberry32(hashSeed("tectonik-tutorial"));
for (let k = 0; k < 5000 && !tutorial; k++) {
  const p = attempt(trng, "easy", { width: 5, height: 5 });
  if (!p) continue;
  const g = geometry(p);
  if (!g.regions.some((r) => r.length <= 3) || p.clues < 6) continue;
  const values = Array.from(p.grid, Number);
  const first = nextDeduction(g, values);
  // une vraie zone à regarder (pas une zone d'une case, qui ne contient qu'un 1)
  if (!first || first.technique !== "hiddenSingle" || g.size[first.cell]! < 3) continue;
  values[first.cell] = first.digit;
  const second = nextDeduction(g, values);
  if (!second || second.technique !== "nakedSingle" || g.size[second.cell] === 1) continue;
  tutorial = { width: p.width, height: p.height, regions: p.regions, grid: p.grid, solution: p.solution };
}
if (!tutorial) throw new Error("grille de tutoriel introuvable");

writeFileSync(
  OUT,
  `// Généré par packages/generator/src/examples.ts : ne pas modifier à la main.
import type { StepTrace, Technique } from "@tectonik/shared";

export interface TechniqueExample {
  technique: Technique;
  width: number;
  height: number;
  regions: string;
  /** chiffres posés au moment de l'étape, « 0 » pour une case vide */
  values: string;
  /** candidats de chaque case à ce moment (masques, éliminations précédentes comprises) */
  candidates: number[];
  solution: string;
  /** l'étape illustrée */
  step: StepTrace;
}

export const TECHNIQUE_EXAMPLES: TechniqueExample[] = ${JSON.stringify(examples)};

/** Grille du tutoriel : facile, première déduction par la règle des zones, deuxième par une voisine. */
export const TUTORIAL = ${JSON.stringify(tutorial, null, 2)};
`,
);
console.log(`tutoriel ${tutorial.width}×${tutorial.height} → ${OUT}`);
