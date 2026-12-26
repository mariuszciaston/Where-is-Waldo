import { useEffect, useState } from "react";
import { NavLink, useNavigate, useParams } from "react-router-dom";

import {
  api,
  formatTime,
  type Level,
  loadLevels,
  type Score,
} from "../../lib/api";
import "./scores.css";

export function Leaderboard() {
  const { levelId } = useParams();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(0);
  return (
    <main data-page="scores">
      <header>
        <button
          aria-label="Back to gallery"
          onClick={() => void navigate("/")}
          type="button"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
        </button>
      </header>
      <h1>Leaderboard</h1>
      <Rankings
        key={levelId + "-" + attempt}
        levelId={levelId}
        retry={() => setAttempt((n) => n + 1)}
      />
    </main>
  );
}

function Rankings({ levelId, retry }: { levelId?: string; retry: () => void }) {
  const [levels, setLevels] = useState<Level[]>([]);
  const [scores, setScores] = useState<(Score & { rank: number })[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    async function load() {
      const scenes = await loadLevels();
      if (!current) return;
      setLevels(scenes);
      if (!scenes.some((scene) => scene.id === levelId))
        throw Error("Unknown scene");
      const data = await api<Score[]>("/levels/" + levelId + "/scores");
      if (current)
        setScores(data.map((score, i) => ({ ...score, rank: i + 1 })));
    }
    load().catch(() => {
      if (current) setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [levelId]);
  return (
    <>
      <nav aria-label="Scenes">
        {levels.map((level) => (
          <NavLink key={level.id} to={"/scores/" + level.id}>
            {level.name}
          </NavLink>
        ))}
      </nav>
      {failed ? (
        <p role="alert">
          Couldn’t load the leaderboard. <button onClick={retry}>Retry</button>
        </p>
      ) : !scores ? (
        <p role="status">Loading scores…</p>
      ) : !scores.length ? (
        <p>No scores yet. Be the first!</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {scores.map(({ elapsedMs, name, rank }) => (
              <tr key={rank}>
                <td>{rank}</td>
                <td>
                  <bdi>{name}</bdi>
                </td>
                <td>{formatTime(elapsedMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
