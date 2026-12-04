import { useT } from "../i18n/index.js";
import { api } from "../lib/api.js";
import { formatDay, formatTime } from "../lib/format.js";
import { useApi } from "../hooks/useApi.js";
import { Link } from "../components/Link.js";

/** Mes statistiques : totaux, temps par niveau (avec la moyenne de mes amis) et dernières grilles. Pas de série. */
export function StatsPage() {
  const t = useT();
  const stats = useApi(() => api.stats(), []);
  const s = stats.data;
  const time = (ms: number | null) => (ms === null ? "–" : formatTime(ms));
  return (
    <main className="page narrow-page stats">
      <h1>{t.statsTitle}</h1>
      <p className="muted">{t.statsIntro}</p>
      {!s ? (
        <p className={stats.error ? "error" : "muted"}>
          {stats.error ? t.networkError : t.loading}{" "}
          {stats.error && (
            <button type="button" onClick={stats.reload}>
              {t.retry}
            </button>
          )}
        </p>
      ) : s.solved === 0 ? (
        <section className="card">
          <p>{t.statsEmpty}</p>
          <div className="row wrap">
            <Link href="/" className="button primary">
              {t.play}
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="tiles" aria-label={t.statsTitle}>
            <Tile label={t.statSolved} value={String(s.solved)} />
            <Tile label={t.statTotal} value={formatTime(s.totalMs)} />
            <Tile label={t.statClean} value={String(s.clean)} hint={t.statCleanHint} />
            <Tile label={t.statWins} value={String(s.wins)} hint={t.statWinsHint} />
            {s.started > 0 && <Tile label={t.statStarted} value={String(s.started)} />}
          </section>

          <section className="card" aria-labelledby="by-level">
            <h2 id="by-level">{t.statsByLevel}</h2>
            <table className="stats-table">
              <thead>
                <tr>
                  <th scope="col">{t.colLevel}</th>
                  <th scope="col">{t.colSolved}</th>
                  <th scope="col">{t.colBest}</th>
                  <th scope="col">{t.colAvg}</th>
                  <th scope="col">{t.colFriends}</th>
                </tr>
              </thead>
              <tbody>
                {s.byDifficulty.map((d) => (
                  <tr key={d.difficulty}>
                    <th scope="row" className={`diff ${d.difficulty}`}>
                      {t.difficulty[d.difficulty]}
                    </th>
                    <td>{d.solved}</td>
                    <td className="time">{time(d.bestMs)}</td>
                    <td className="time">{time(d.avgMs)}</td>
                    <td className="time muted">{time(d.friendsAvgMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">{t.statsFriendsNote}</p>
          </section>

          <section className="card" aria-labelledby="recent">
            <h2 id="recent">{t.statsRecent}</h2>
            <ol className="ranking recent">
              {s.recent.map((r) => (
                <li key={r.day}>
                  <Link href={`/${r.day}`} className="who">
                    {formatDay(r.day, t.locale)}
                  </Link>
                  <span className={`diff small ${r.difficulty}`}>{t.difficulty[r.difficulty]}</span>
                  <span className="muted small">{t.rankOf(r.rank, r.of)}</span>
                  <span className="time">{formatTime(r.timeMs)}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      <p className="row wrap">
        <Link href="/calendar" className="button">
          {t.calendar}
        </Link>
        <Link href="/techniques" className="button">
          {t.techniques}
        </Link>
      </p>
    </main>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="tile card">
      <span className="tile-value">{value}</span>
      <span className="tile-label">{label}</span>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}
