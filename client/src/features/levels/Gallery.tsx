import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { formatTime, type Level, loadLevels } from "../../lib/api";
import { best } from "../leaderboard/bests";

export function Gallery() {
  const [levels, setLevels] = useState<Level[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    function refresh() {
      loadLevels().then(
        (data) => {
          if (current) setLevels(data);
        },
        () => {
          if (current) setLevels([]);
        },
      );
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      current = false;
      window.removeEventListener("focus", refresh);
    };
  }, [attempt]);
  return (
    <main data-page="gallery">
      <header>
        <strong>
          <svg aria-hidden="true" viewBox="0 0 32 32">
            <circle cx="13" cy="13" r="10" />
            <path d="m21 21 8 8M9 13h8m-4-4v8" />
          </svg>
          Where’s Waldo?
        </strong>
        {levels?.[0] && (
          <Link to={`/scores/${levels[0].id}`}>
            Leaderboards
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M5 19 19 5M6 5h13v13" />
            </svg>
          </Link>
        )}
      </header>
      <h1>Choose a scene</h1>
      <p>Find all the characters as fast as you can.</p>
      {!levels ? (
        <p role="status">Loading scenes…</p>
      ) : levels.length ? (
        <section aria-label="Scenes">
          {levels.map((level) => (
            <Scene key={level.id} level={level} />
          ))}
        </section>
      ) : (
        <p role="alert">
          Couldn’t load the scenes.{" "}
          <button
            onClick={() => {
              setLevels(null);
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      )}
    </main>
  );
}

function Scene({ level }: { level: Level }) {
  const time = best(level.id);
  const action = level.activeRoundId ? "Resume" : "Play";
  return (
    <article>
      <Link
        aria-label={action + " " + level.name}
        to={
          level.activeRoundId
            ? `/rounds/${level.activeRoundId}`
            : `/play/${level.id}`
        }
      >
        <img
          alt=""
          height={level.height}
          src={level.image}
          width={level.width}
        />
        <h2>{level.name}</h2>
        <p>
          {time !== null
            ? `Personal best · ${formatTime(time)}`
            : level.activeRoundId
              ? "Round in progress"
              : "No time yet"}
        </p>
        <span>
          {action}
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4 12h16m-7-7 7 7-7 7" />
          </svg>
        </span>
      </Link>
      <Link aria-label={level.name + " leaderboard"} to={`/scores/${level.id}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 2v6m-4 1h8" />
        </svg>
        Leaderboard
      </Link>
    </article>
  );
}
