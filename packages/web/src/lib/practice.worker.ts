/**
 * Génère une grille d'entraînement hors du fil principal : jusqu'à une ou deux
 * secondes en 9 × 9 expert, sans figer la page.
 */
import { attempt, hashSeed, mulberry32 } from "@tectonik/generator";
import type { Difficulty, PuzzleData } from "@tectonik/shared";

export interface PracticeRequest {
  difficulty: Difficulty;
  seed: string;
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<PracticeRequest>) => void) | null; postMessage: (m: PuzzleData) => void };

scope.onmessage = (e) => {
  const rng = mulberry32(hashSeed(e.data.seed));
  for (;;) {
    const p = attempt(rng, e.data.difficulty);
    if (p) {
      scope.postMessage({ width: p.width, height: p.height, regions: p.regions, grid: p.grid, solution: p.solution });
      return;
    }
  }
};
