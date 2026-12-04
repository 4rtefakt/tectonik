const KEY_SECRET = "tectonik:secret";
const KEY_CHECK = "tectonik:check";
const KEY_BIG_NOTES = "tectonik:bigNotes";
const KEY_TINTS = "tectonik:tints";
const KEY_DIGIT_FIRST = "tectonik:digitFirst";
const KEY_ZONE_KEYPAD = "tectonik:zoneKeypad";
const KEY_TUTORIAL = "tectonik:tutorial";
const progressKey = (day: string) => `tectonik:progress:${day}`;

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* mode privé */
  }
}

/** Secret du profil anonyme (envoyé en `Authorization: Bearer`). */
export function getSecret(): string | null {
  return safeGet(KEY_SECRET);
}
export function setSecret(secret: string) {
  safeSet(KEY_SECRET, secret);
}
export function removeSecret() {
  try {
    localStorage.removeItem(KEY_SECRET);
  } catch {
    /* mode privé */
  }
}

/** Vérification automatique des conflits et des chiffres faux (désactivée par défaut). */
export function getCheck(): boolean {
  return safeGet(KEY_CHECK) === "1";
}
export function setCheck(on: boolean) {
  safeSet(KEY_CHECK, on ? "1" : "0");
}

/** Pseudos pour qui les grosses notes sont activées tant qu'aucun choix n'est fait. */
const BIG_NOTES_BY_DEFAULT = ["pangolin distrait"];

/** Notes plus grosses et plus contrastées dans la grille. */
export function getBigNotes(pseudo: string): boolean {
  const v = safeGet(KEY_BIG_NOTES);
  if (v !== null) return v === "1";
  const p = pseudo.trim().toLocaleLowerCase("fr");
  return BIG_NOTES_BY_DEFAULT.some((name) => p === name || p.startsWith(`${name} `));
}
export function setBigNotes(on: boolean) {
  safeSet(KEY_BIG_NOTES, on ? "1" : "0");
}

/** Zones colorées comme dans les magazines (activé par défaut). */
export function getTints(): boolean {
  return safeGet(KEY_TINTS) !== "0";
}
export function setTints(on: boolean) {
  safeSet(KEY_TINTS, on ? "1" : "0");
}

/** Saisie « chiffre d'abord » : on choisit un chiffre au pavé puis on touche les cases (désactivée par défaut). */
export function getDigitFirst(): boolean {
  return safeGet(KEY_DIGIT_FIRST) === "1";
}
export function setDigitFirst(on: boolean) {
  safeSet(KEY_DIGIT_FIRST, on ? "1" : "0");
}

/** Pavé qui estompe les chiffres déjà posés dans la zone de la case choisie (activé par défaut). */
export function getZoneKeypad(): boolean {
  return safeGet(KEY_ZONE_KEYPAD) !== "0";
}
export function setZoneKeypad(on: boolean) {
  safeSet(KEY_ZONE_KEYPAD, on ? "1" : "0");
}

/** Tutoriel terminé ou écarté sur cet appareil. */
export function getTutorialDone(): boolean {
  return safeGet(KEY_TUTORIAL) === "1";
}
export function setTutorialDone() {
  safeSet(KEY_TUTORIAL, "1");
}

/** Un état de la grille, pour annuler et rétablir. */
export interface Snapshot {
  values: number[];
  notes: number[];
}

/** Partie en cours sur cet appareil : chiffres, notes (masques de bits), erreurs signalées et historique. */
export interface Progress {
  values: number[];
  notes: number[];
  mistakes: number;
  wrong: number;
  /** erreurs déjà comptées, « case:chiffre » (une même erreur ne compte qu'une fois) */
  flagged: string[];
  /** indices demandés (+60 s chacun) et leurs clés (un même indice redemandé ne compte qu'une fois) */
  hints: number;
  hinted: string[];
  /** pour annuler et rétablir même en reprenant la partie un autre jour */
  history: Snapshot[];
  future: Snapshot[];
}

/** Historique compact : n chiffres puis n masques de notes en base 36 sur 2 caractères. */
function encode(s: Snapshot): string {
  return s.values.join("") + s.notes.map((n) => n.toString(36).padStart(2, "0")).join("");
}
function decode(raw: unknown, n: number): Snapshot | null {
  if (typeof raw !== "string" || raw.length !== 3 * n || !/^[0-5]*[0-9a-z]*$/.test(raw)) return null;
  const values = Array.from(raw.slice(0, n), Number);
  const notes = Array.from({ length: n }, (_, i) => parseInt(raw.slice(n + 2 * i, n + 2 * i + 2), 36));
  if (values.some((v) => !(v >= 0 && v <= 5)) || notes.some((m) => Number.isNaN(m))) return null;
  return { values, notes };
}
function decodeAll(raw: unknown, n: number): Snapshot[] {
  if (!Array.isArray(raw)) return [];
  const out = raw.map((r) => decode(r, n));
  // historique abîmé : on le perd plutôt que de restaurer n'importe quoi
  return out.every((s): s is Snapshot => s !== null) ? out : [];
}

/** Partie enregistrée pour ce jour (grille de `cells` cases), ou null. */
export function getProgress(day: string, cells: number): Progress | null {
  try {
    const p = JSON.parse(safeGet(progressKey(day)) ?? "null") as (Omit<Progress, "history" | "future"> & { history?: unknown; future?: unknown }) | null;
    if (!p || !Array.isArray(p.values) || p.values.length !== cells || !Array.isArray(p.notes) || p.notes.length !== cells) return null;
    return {
      values: p.values.map(Number),
      notes: p.notes.map(Number),
      mistakes: Number(p.mistakes) || 0,
      wrong: Number(p.wrong) || 0,
      flagged: Array.isArray(p.flagged) ? p.flagged.map(String) : [],
      hints: Number(p.hints) || 0,
      hinted: Array.isArray(p.hinted) ? p.hinted.map(String) : [],
      history: decodeAll(p.history, cells),
      future: decodeAll(p.future, cells),
    };
  } catch {
    return null;
  }
}

export function clearProgress(key: string) {
  try {
    localStorage.removeItem(progressKey(key));
  } catch {
    /* mode privé */
  }
}

export function setProgress(day: string, p: Progress) {
  safeSet(progressKey(day), JSON.stringify({ ...p, history: p.history.map(encode), future: p.future.map(encode) }));
}

/** Entraînement : grille en cours par niveau (et son score une fois finie), meilleur temps par niveau. */
export interface PracticeState {
  id: string;
  puzzle: { width: number; height: number; regions: string; grid: string; solution: string };
  startedAt: number;
  solved?: { timeMs: number; mistakes: number; wrong: number; hints: number; finishedAt: number };
}
const practiceKey = (level: string) => `tectonik:practice:${level}`;
const practiceBestKey = (level: string) => `tectonik:practiceBest:${level}`;

export function getPractice(level: string): PracticeState | null {
  try {
    const p = JSON.parse(safeGet(practiceKey(level)) ?? "null") as PracticeState | null;
    return p && typeof p.id === "string" && p.puzzle && typeof p.startedAt === "number" ? p : null;
  } catch {
    return null;
  }
}
export function setPractice(level: string, p: PracticeState) {
  safeSet(practiceKey(level), JSON.stringify(p));
}
export function getPracticeBest(level: string): number | null {
  const v = Number(safeGet(practiceBestKey(level)));
  return v > 0 ? v : null;
}
export function setPracticeBest(level: string, ms: number) {
  safeSet(practiceBestKey(level), String(ms));
}
