import type { Geometry } from "./tectonic.js";

/**
 * Résolution « à la main » : on applique toujours la technique la plus simple
 * qui fait avancer la grille, et la difficulté est celle de la plus dure dont
 * on a eu besoin. Une grille que ces techniques ne suffisent pas à finir est
 * jugée trop dure (niveau null) : elle demanderait des essais en cascade.
 *
 *   1 facile     singletons : une case qui n'a plus qu'un chiffre possible,
 *                un chiffre qui n'a plus qu'une place dans sa zone
 *   2 moyen      chiffre « pointé » : toutes ses places dans la zone touchent
 *                une même case, qui ne peut donc pas le porter
 *   3 difficile  paires et triplets, nus et cachés
 *   4 expert     une hypothèse : un chiffre qui, posé, mène à une impasse par
 *                les techniques précédentes est exclu
 *
 * Les « paires nues » valent pour deux cases qui se voient (même zone ou
 * voisines) : leurs deux chiffres sont exclus des cases qui voient les deux.
 */
export type Level = 1 | 2 | 3 | 4;

export type Technique = "hiddenSingle" | "nakedSingle" | "pointing" | "nakedPair" | "hiddenPair" | "nakedTriple" | "hiddenTriple" | "contradiction";

/** Masque des chiffres 1..n (bits 1 à n). */
export const fullMask = (n: number) => (1 << (n + 1)) - 2;

export function popcount(m: number): number {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
}

export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 5; d++) if (mask & (1 << d)) out.push(d);
  return out;
}

const bit = (d: number) => 1 << d;

/** Une étape de résolution, gardée pour expliquer un indice. */
export interface StepTrace {
  technique: Technique;
  /** cases qui portent le raisonnement : la zone, la paire, la case de l'hypothèse… */
  cells: number[];
  /** cases changées : chiffre posé ou candidats retirés */
  targets: number[];
  /** chiffres en jeu */
  digits: number[];
}

class Board {
  v: number[];
  c: number[];
  /** une case vide sans candidat, ou un chiffre sans place dans sa zone */
  broken = false;
  /** étapes suivies (seulement quand on prépare un indice) */
  trace: StepTrace[] | null = null;
  constructor(
    readonly g: Geometry,
    values: readonly number[],
    candidates?: readonly number[],
  ) {
    this.v = [...values];
    if (candidates) {
      this.c = [...candidates];
      return;
    }
    this.c = g.size.map(fullMask);
    for (let i = 0; i < g.cells; i++) {
      if (this.v[i]) {
        this.c[i] = 0;
        continue;
      }
      for (const p of g.peers[i]!) if (this.v[p]) this.c[i]! &= ~bit(this.v[p]!);
    }
  }
  clone(): Board {
    return new Board(this.g, this.v, this.c);
  }
  place(i: number, d: number) {
    this.v[i] = d;
    this.c[i] = 0;
    for (const p of this.g.peers[i]!) {
      if (this.v[p] === d) this.broken = true;
      this.c[p]! &= ~bit(d);
    }
  }
  /** Retire `mask` des candidats de i ; vrai si quelque chose a changé. */
  drop(i: number, mask: number): boolean {
    if (this.v[i] || !(this.c[i]! & mask)) return false;
    this.c[i]! &= ~mask;
    return true;
  }
  full(): boolean {
    return this.v.every((x) => x !== 0);
  }
  /** Contradiction visible : case vide sans candidat ou chiffre sans place dans sa zone. */
  stuck(): boolean {
    if (this.broken) return true;
    for (let i = 0; i < this.g.cells; i++) if (!this.v[i] && this.c[i] === 0) return true;
    for (const cells of this.g.regions) {
      let have = 0;
      for (const i of cells) have |= this.v[i] ? bit(this.v[i]!) : this.c[i]!;
      if ((have & fullMask(cells.length)) !== fullMask(cells.length)) return true;
    }
    return false;
  }
  /** Chiffres pas encore posés dans la zone. */
  missing(cells: readonly number[]): number[] {
    let placed = 0;
    for (const i of cells) if (this.v[i]) placed |= bit(this.v[i]!);
    return digitsOf(fullMask(cells.length) & ~placed);
  }
}

function* combos<T>(items: readonly T[], k: number, start = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === k) {
    yield acc;
    return;
  }
  for (let i = start; i <= items.length - (k - acc.length); i++) {
    acc.push(items[i]!);
    yield* combos(items, k, i + 1, acc);
    acc.pop();
  }
}

function nakedSingle(b: Board): boolean {
  for (let i = 0; i < b.g.cells; i++) {
    if (!b.v[i] && popcount(b.c[i]!) === 1) {
      const d = digitsOf(b.c[i]!)[0]!;
      b.trace?.push({ technique: "nakedSingle", cells: b.g.peers[i]!.filter((p) => b.v[p]), targets: [i], digits: [d] });
      b.place(i, d);
      return true;
    }
  }
  return false;
}

function hiddenSingle(b: Board): boolean {
  for (const cells of b.g.regions) {
    for (const d of b.missing(cells)) {
      const at = cells.filter((i) => b.c[i]! & bit(d));
      if (at.length === 1) {
        b.trace?.push({ technique: "hiddenSingle", cells: [...cells], targets: [at[0]!], digits: [d] });
        b.place(at[0]!, d);
        return true;
      }
    }
  }
  return false;
}

/** Toutes les places d'un chiffre dans sa zone touchent une même case : elle ne peut pas le porter. */
function pointing(b: Board): boolean {
  const { g } = b;
  for (const cells of g.regions) {
    for (const d of b.missing(cells)) {
      const at = cells.filter((i) => b.c[i]! & bit(d));
      if (at.length < 2) continue;
      let common = g.neighbors[at[0]!]!.filter((j) => !b.v[j] && b.c[j]! & bit(d));
      for (const i of at.slice(1)) common = common.filter((j) => g.neighbors[i]!.includes(j));
      const targets = common.filter((j) => !at.includes(j) && b.drop(j, bit(d)));
      if (targets.length) {
        b.trace?.push({ technique: "pointing", cells: at, targets, digits: [d] });
        return true;
      }
    }
  }
  return false;
}

const sees = (g: Geometry, a: number, b: number) => g.peers[a]!.includes(b);

/** k cases qui se voient toutes deux à deux et ne peuvent porter que k chiffres : les autres cases qui les voient toutes perdent ces chiffres. */
function nakedSubset(k: 2 | 3, technique: Technique) {
  return (b: Board): boolean => {
    const { g } = b;
    const open = (i: number) => !b.v[i] && popcount(b.c[i]!) >= 2 && popcount(b.c[i]!) <= k;
    for (let a = 0; a < g.cells; a++) {
      if (!open(a)) continue;
      const later = g.peers[a]!.filter((x) => x > a && open(x));
      for (const rest of combos(later, k - 1)) {
        if (k === 3 && !sees(g, rest[0]!, rest[1]!)) continue;
        const set = [a, ...rest];
        let union = 0;
        for (const i of set) union |= b.c[i]!;
        if (popcount(union) !== k) continue;
        const targets: number[] = [];
        for (const j of g.peers[a]!) {
          if (set.includes(j) || !set.every((i) => i === a || sees(g, i, j))) continue;
          if (b.drop(j, union)) targets.push(j);
        }
        if (targets.length) {
          b.trace?.push({ technique, cells: set, targets, digits: digitsOf(union) });
          return true;
        }
      }
    }
    return false;
  };
}

/** k chiffres qui n'ont, dans leur zone, que les mêmes k places : ces cases ne portent rien d'autre. */
function hiddenSubset(k: 2 | 3, technique: Technique) {
  return (b: Board): boolean => {
    for (const cells of b.g.regions) {
      const digits = b.missing(cells).filter((d) => {
        const n = cells.filter((i) => b.c[i]! & bit(d)).length;
        return n >= 2 && n <= k;
      });
      if (digits.length < k) continue;
      for (const set of combos(digits, k)) {
        const at = new Set(set.flatMap((d) => cells.filter((i) => b.c[i]! & bit(d))));
        if (at.size !== k) continue;
        let keep = 0;
        for (const d of set) keep |= bit(d);
        const targets = [...at].filter((i) => b.drop(i, 0x3e & ~keep));
        if (targets.length) {
          b.trace?.push({ technique, cells: [...at], targets, digits: [...set] });
          return true;
        }
      }
    }
    return false;
  };
}

type Step = [name: Technique, level: Level, fn: (b: Board) => boolean];

const BASIC: Step[] = [
  ["hiddenSingle", 1, hiddenSingle],
  ["nakedSingle", 1, nakedSingle],
  ["pointing", 2, pointing],
  ["nakedPair", 3, nakedSubset(2, "nakedPair")],
  ["hiddenPair", 3, hiddenSubset(2, "hiddenPair")],
  ["nakedTriple", 3, nakedSubset(3, "nakedTriple")],
  ["hiddenTriple", 3, hiddenSubset(3, "hiddenTriple")],
];

/** Applique les techniques jusqu'au niveau donné tant qu'elles avancent ; vrai si la grille se bloque sur une contradiction. */
function leadsToContradiction(b: Board, maxLevel: Level): boolean {
  for (;;) {
    if (b.stuck()) return true;
    if (b.full()) return false;
    if (!BASIC.some(([, lv, fn]) => lv <= maxLevel && fn(b))) return false;
  }
}

/** Hypothèse : poser d en i mène à une impasse par les techniques 1 à 3, donc d est exclu de i. */
function contradiction(b: Board): boolean {
  const cells = Array.from({ length: b.g.cells }, (_, i) => i)
    .filter((i) => !b.v[i])
    .sort((x, y) => popcount(b.c[x]!) - popcount(b.c[y]!) || x - y);
  for (const i of cells) {
    for (const d of digitsOf(b.c[i]!)) {
      const trial = b.clone();
      trial.place(i, d);
      if (leadsToContradiction(trial, 3)) {
        b.drop(i, bit(d));
        b.trace?.push({ technique: "contradiction", cells: [i], targets: [i], digits: [d] });
        return true;
      }
    }
  }
  return false;
}

const STEPS: Step[] = [...BASIC, ["contradiction", 4, contradiction]];

export interface Grade {
  level: Level | null;
  /** nombre d'utilisations de chaque technique */
  used: Record<string, number>;
  /** grille atteinte (pleine si level n'est pas null) */
  values: number[];
}

/** Arrête dès que la grille dépasse `maxLevel` (pour aller vite pendant la génération). */
export function grade(g: Geometry, values: readonly number[], maxLevel: Level = 4): Grade {
  const b = new Board(g, values);
  const used: Record<string, number> = {};
  let level = 0;
  for (;;) {
    if (b.stuck()) return { level: null, used, values: b.v };
    if (b.full()) return { level: Math.max(level, 1) as Level, used, values: b.v };
    const step = STEPS.find(([, lv, fn]) => lv <= maxLevel && fn(b));
    if (!step) return { level: null, used, values: b.v };
    used[step[0]] = (used[step[0]] ?? 0) + 1;
    level = Math.max(level, step[1]);
  }
}

/** Prochain chiffre que la résolution « à la main » pose, et comment on y arrive. */
export interface Deduction {
  cell: number;
  digit: number;
  /** singleton qui pose le chiffre */
  technique: "hiddenSingle" | "nakedSingle";
  /** cases qui l'expliquent : la zone (singleton caché) ou les voisines déjà remplies (singleton nu) */
  cells: number[];
  /** étapes d'élimination nécessaires avant, dans l'ordre */
  before: StepTrace[];
}

/**
 * Prochaine case que les techniques savent remplir à partir de `values`
 * (sans les notes du joueur), ou null si la grille est pleine, bloquée ou
 * contradictoire. Les éliminations ne sont pas gardées entre deux appels :
 * on va donc toujours jusqu'au prochain chiffre posé.
 */
export function nextDeduction(g: Geometry, values: readonly number[]): Deduction | null {
  const b = new Board(g, values);
  b.trace = [];
  for (;;) {
    if (b.stuck() || b.full()) return null;
    const step = STEPS.find(([, , fn]) => fn(b));
    if (!step) return null;
    const last = b.trace.at(-1)!;
    if (last.technique === "hiddenSingle" || last.technique === "nakedSingle") {
      return { cell: last.targets[0]!, digit: last.digits[0]!, technique: last.technique, cells: last.cells, before: b.trace.slice(0, -1) };
    }
  }
}

/** Candidats de chaque case vide (masques), d'après les seuls chiffres posés : zone et voisines. */
export function candidates(g: Geometry, values: readonly number[]): number[] {
  return new Board(g, values).c;
}

/** Première étape que la résolution « à la main » ferait depuis `values`, ou null. */
export function firstStep(g: Geometry, values: readonly number[]): StepTrace | null {
  const b = new Board(g, values);
  b.trace = [];
  if (b.stuck() || b.full()) return null;
  return STEPS.some(([, , fn]) => fn(b)) ? b.trace[0]! : null;
}

/** Position de la résolution juste avant la première utilisation d'une technique. */
export interface StepState {
  /** chiffres posés à ce moment */
  values: number[];
  /** candidats à ce moment (éliminations précédentes comprises) */
  candidates: number[];
  step: StepTrace;
}

/** Résout « à la main » depuis `values` et s'arrête juste avant la première étape `technique` ; null si elle ne sert pas. */
export function findStep(g: Geometry, values: readonly number[], technique: Technique): StepState | null {
  const b = new Board(g, values);
  b.trace = [];
  for (;;) {
    if (b.stuck() || b.full()) return null;
    const v = [...b.v];
    const c = [...b.c];
    const n = b.trace.length;
    const step = STEPS.find(([, , fn]) => fn(b));
    if (!step) return null;
    if (step[0] === technique) return { values: v, candidates: c, step: b.trace[n]! };
  }
}
