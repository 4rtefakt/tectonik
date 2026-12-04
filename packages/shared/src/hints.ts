import { nextDeduction, type StepTrace, type Technique } from "./grader.js";
import { conflicts, type Geometry } from "./tectonic.js";

/**
 * Indice pour la grille en cours. Dans l'ordre :
 *   - un chiffre posé qui n'est pas celui de la solution (ou, sans solution, en conflit) ;
 *   - sinon la prochaine case que la résolution « à la main » sait remplir, avec
 *     la technique qui la donne et, s'il en a fallu une, l'élimination qui l'a
 *     débloquée ;
 *   - sinon (cas qui ne devrait pas arriver) une case révélée.
 * Les notes du joueur ne comptent pas : seuls les chiffres posés servent.
 */
export type Hint =
  | { kind: "wrong"; cell: number; digit: number }
  | { kind: "deduce"; cell: number; digit: number; technique: "hiddenSingle" | "nakedSingle"; cells: number[]; before: Technique[]; last: StepTrace | null }
  | { kind: "reveal"; cell: number; digit: number };

export function hintFor(g: Geometry, givens: string, values: readonly number[], solution: string | null): Hint | null {
  for (let i = 0; i < g.cells; i++) {
    if (givens[i] !== "0" || !values[i]) continue;
    if (solution ? values[i] !== solution.charCodeAt(i) - 48 : false) return { kind: "wrong", cell: i, digit: values[i]! };
  }
  if (!solution) {
    const bad = [...conflicts(g, values)].find((i) => givens[i] === "0");
    if (bad !== undefined) return { kind: "wrong", cell: bad, digit: values[bad]! };
  }
  if (values.every((v) => v > 0)) return null;
  const d = nextDeduction(g, values);
  if (d) {
    const before = [...new Set(d.before.map((s) => s.technique))];
    return { kind: "deduce", cell: d.cell, digit: d.digit, technique: d.technique, cells: d.cells, before, last: d.before.at(-1) ?? null };
  }
  if (!solution) return null;
  const cell = values.findIndex((v) => !v);
  return { kind: "reveal", cell, digit: solution.charCodeAt(cell) - 48 };
}

/** Clé d'un indice : le même indice redemandé ne coûte qu'une fois. */
export const hintKey = (h: Hint) => `${h.kind}:${h.cell}:${h.digit}`;
