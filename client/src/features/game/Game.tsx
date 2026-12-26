import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import {
  formatTime,
  type Level,
  loadLevels,
  type Point,
  type Round,
} from "../../lib/api";
import { best } from "../leaderboard/bests";
import { Results } from "../leaderboard/Results";
import { Board } from "./Board";
import { targetPortrait } from "./characters";
import { TargetMenu } from "./TargetMenu";
import { problem, restore, type Snapshot, useRound } from "./useRound";

export function Game() {
  const location = useLocation();
  // Keep the decoded board mounted across our own URL replacements only.
  const session = location.state?.session ?? location.key;
  return <Session key={session} session={session} />;
}

function Clock({ received, round }: { received: number; round: Round }) {
  const [delta, setDelta] = useState(0);
  useEffect(() => {
    function tick() {
      setDelta(performance.now() - received);
    }
    tick();
    const timer = window.setInterval(tick, 42);
    return () => window.clearInterval(timer);
  }, [received]);
  return <time>{formatTime(round.elapsedMs + delta)}</time>;
}

function Play({
  initial,
  level,
  session,
}: {
  initial?: Snapshot;
  level: Level;
  session: string;
}) {
  const { error, message, pending, received, restart, retry, round, submit } =
    useRound(level, initial?.round.id, initial);
  const navigate = useNavigate();
  const { id } = useParams();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<null | Point>(null);
  const [point, setPoint] = useState<null | Point>(null);
  const board = useRef<HTMLDivElement>(null);
  const reticle = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => {
    setTarget(null);
    setPoint(null);
    board.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (round && round.id !== id)
      void navigate("/rounds/" + round.id, {
        replace: true,
        state: { session },
      });
  }, [round, id, navigate, session]);

  useLayoutEffect(() => {
    if (!target) return;
    function locate() {
      const rect = reticle.current?.getBoundingClientRect();
      if (rect)
        setPoint({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
    }
    locate();
    window.addEventListener("resize", locate);
    window.addEventListener("scroll", locate);
    const observer = new ResizeObserver(locate);
    if (board.current) observer.observe(board.current);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", locate);
      window.removeEventListener("scroll", locate);
    };
  }, [target]);

  if (!round) return <Waiting error={error} retry={retry} />;
  if (round.status === "abandoned")
    return (
      <Waiting error="This round was abandoned. Return to the gallery to resume your latest round." />
    );
  if (round.status === "finished")
    return <Results key={round.id} round={round} />;
  const found = new Set(round.finds.map((f) => f.targetId));
  const personal = best(level.id);
  const bestLabel =
    personal === null
      ? "No time yet"
      : "Personal best · " + formatTime(personal);
  return (
    <main data-page="game">
      <header>
        <button
          aria-label="Back to gallery"
          data-game="back"
          onClick={() => void navigate("/")}
          type="button"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M20 12H4m7-7-7 7 7 7" />
          </svg>
        </button>
        <h1>{level.name}</h1>
        <small>{bestLabel}</small>
        <button
          aria-expanded={open}
          data-game="toggle"
          onClick={() => setOpen(!open)}
        >
          Targets
        </button>
        <Clock key={received} received={received} round={round} />
      </header>
      <section>
        <aside data-open={open}>
          <small>{bestLabel}</small>
          <strong>
            Found {found.size} of {level.targets.length}
          </strong>
          {level.targets.map((t) => {
            const portrait = targetPortrait(t.name);
            return (
              <span data-found={found.has(t.id)} key={t.id}>
                {portrait && <img alt="" src={portrait} />}
                {t.name}
              </span>
            );
          })}
          <button
            disabled={pending || !!error}
            onClick={() => {
              if (
                window.confirm("Restart this round and lose your progress?")
              ) {
                setOpen(false);
                void restart();
              }
            }}
          >
            Restart
          </button>
        </aside>
        <Board
          boardRef={board}
          finds={round.finds}
          key={round.id}
          level={level}
          onTarget={(p) => {
            setOpen(false);
            setTarget(pending || error ? null : p);
          }}
          target={target}
          targetRef={reticle}
        />
        {target && point && !error && (
          <TargetMenu
            onClose={close}
            onPick={(targetId) => {
              if (pending) return;
              close();
              void submit({ ...target, targetId });
            }}
            point={point}
            remaining={level.targets.filter((t) => !found.has(t.id))}
          />
        )}
      </section>
      <footer>
        {error && (
          <div role="alert">
            {error} <button onClick={retry}>Retry</button>
          </div>
        )}
        <div role="status">{message}</div>
        {!error &&
          !message &&
          "Zoom to explore · Drag to move · Select a character to tag"}
      </footer>
    </main>
  );
}

function Session({ session }: { session: string }) {
  const params = useParams();
  const [entry] = useState(params);
  const [scene, setScene] = useState<{ initial?: Snapshot; level: Level }>();
  const [error, setError] = useState<null | string>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    async function prepare() {
      const levels = await loadLevels();
      if (!current) return;
      const initial = entry.id ? await restore(entry.id) : undefined;
      const level = levels.find(
        (l) => l.id === (initial?.round.levelId ?? entry.levelId),
      );
      if (!level) throw new Error("Scene unavailable");
      if (
        initial?.round.status !== "finished" &&
        initial?.round.status !== "abandoned"
      ) {
        const image = new Image();
        image.src = level.image;
        try {
          await image.decode();
        } catch {
          if (current) setError("Couldn’t load the illustration.");
          return;
        }
      }
      if (current) setScene({ initial, level });
    }
    prepare().catch((reason) => {
      if (current) setError(problem(reason));
    });
    return () => {
      current = false;
    };
  }, [entry, attempt]);
  if (scene) return <Play {...scene} session={session} />;
  return (
    <Waiting
      error={error}
      retry={() => {
        setError(null);
        setAttempt((n) => n + 1);
      }}
    />
  );
}

function Waiting({
  error,
  retry,
}: {
  error: null | string;
  retry?: () => void;
}) {
  return (
    <main data-page="gallery">
      <header>
        <Link to="/">← Gallery</Link>
      </header>
      {error ? (
        <p role="alert">
          {error} {retry && <button onClick={retry}>Retry</button>}
        </p>
      ) : (
        <p role="status">Loading scene…</p>
      )}
    </main>
  );
}
