import { DIFFICULTIES, rankByTime, type Difficulty, type DifficultyStats, type RecentResult, type StatsResponse } from "@tectonik/shared";
import { json, type Env } from "./http.js";
import type { Player } from "./players.js";

interface MyScore {
  day: string;
  difficulty: Difficulty;
  time_ms: number;
  mistakes: number;
  wrong: number;
  hints: number;
}

/** Mes statistiques ; la moyenne des amis et les rangs ne portent que sur mon cercle. */
export async function stats(env: Env, me: Player): Promise<Response> {
  const [mineRes, startedRes, friendsRes, circleRes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT s.day, p.difficulty, s.time_ms, s.mistakes, s.wrong, s.hints
         FROM scores s JOIN puzzles p ON p.day = s.day
        WHERE s.player_id = ?1
        ORDER BY s.day DESC`,
    ).bind(me.id),
    env.DB.prepare(
      `SELECT COUNT(*) AS n FROM attempts a
        WHERE a.player_id = ?1 AND NOT EXISTS (SELECT 1 FROM scores s WHERE s.player_id = a.player_id AND s.day = a.day)`,
    ).bind(me.id),
    env.DB.prepare(
      `SELECT p.difficulty, AVG(s.time_ms) AS avg_ms
         FROM scores s JOIN puzzles p ON p.day = s.day
        WHERE s.player_id IN (SELECT friend_id FROM friendships WHERE player_id = ?1)
        GROUP BY p.difficulty`,
    ).bind(me.id),
    env.DB.prepare(
      `WITH circle(id) AS (SELECT ?1 UNION SELECT friend_id FROM friendships WHERE player_id = ?1)
       SELECT s.player_id, s.day, s.time_ms FROM scores s
        WHERE s.player_id IN (SELECT id FROM circle)
          AND s.day IN (SELECT day FROM scores WHERE player_id = ?1)`,
    ).bind(me.id),
  ]);
  const mine = (mineRes!.results ?? []) as MyScore[];
  const started = ((startedRes!.results ?? [])[0] as { n: number } | undefined)?.n ?? 0;
  const friendsAvg = new Map(((friendsRes!.results ?? []) as { difficulty: Difficulty; avg_ms: number }[]).map((r) => [r.difficulty, r.avg_ms]));

  // rang de chaque jour dans mon cercle
  const byDay = new Map<string, { player: number; timeMs: number }[]>();
  for (const r of (circleRes!.results ?? []) as { player_id: number; day: string; time_ms: number }[]) {
    let list = byDay.get(r.day);
    if (!list) byDay.set(r.day, (list = []));
    list.push({ player: r.player_id, timeMs: r.time_ms });
  }
  const rankOf = (day: string) => {
    const list = rankByTime(byDay.get(day) ?? []);
    return { rank: list.find((e) => e.player === me.id)?.rank ?? 1, of: Math.max(1, list.length) };
  };

  const byDifficulty: DifficultyStats[] = DIFFICULTIES.map((difficulty) => {
    const times = mine.filter((s) => s.difficulty === difficulty).map((s) => s.time_ms);
    const avg = friendsAvg.get(difficulty);
    return {
      difficulty,
      solved: times.length,
      bestMs: times.length ? Math.min(...times) : null,
      avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
      friendsAvgMs: avg === undefined || avg === null ? null : Math.round(avg),
    };
  });
  const recent: RecentResult[] = mine.slice(0, 10).map((s) => ({
    day: s.day,
    difficulty: s.difficulty,
    timeMs: s.time_ms,
    mistakes: s.mistakes,
    wrong: s.wrong,
    hints: s.hints,
    ...rankOf(s.day),
  }));
  const wins = mine.filter((s) => {
    const r = rankOf(s.day);
    return r.rank === 1 && r.of >= 2;
  }).length;

  return json(env, {
    solved: mine.length,
    started,
    totalMs: mine.reduce((a, s) => a + s.time_ms, 0),
    clean: mine.filter((s) => s.mistakes + s.wrong + s.hints === 0).length,
    wins,
    byDifficulty,
    recent,
  } satisfies StatsResponse);
}
