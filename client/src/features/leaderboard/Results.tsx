import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  api,
  ApiError,
  formatTime,
  type Round,
  type Score,
} from "../../lib/api";
import { SiteHeader } from "../../SiteHeader";
import { best, recordBest } from "./bests";
import "./scores.css";

export function Results({ round }: { round: Round }) {
  const { elapsedMs, levelId } = round;
  const [personal, setPersonal] = useState<null | number>();
  useEffect(() => {
    function save() {
      recordBest(levelId, elapsedMs);
      setPersonal(best(levelId));
    }
    if (navigator.locks)
      void navigator.locks.request("waldo:best:" + levelId, save).catch(save);
    else save();
  }, [elapsedMs, levelId]);
  return (
    <main data-page="scores">
      <SiteHeader levelId={levelId} />
      <div aria-atomic="true" role="status">
        <h1>Everyone found!</h1>
        <time>{formatTime(elapsedMs)}</time>
        {personal !== undefined && (
          <p>
            {personal === null || personal > elapsedMs
              ? "Storage unavailable. Personal best couldn’t be saved."
              : personal === elapsedMs
                ? "Personal best on this device"
                : "Personal best · " + formatTime(personal)}
          </p>
        )}
      </div>
      <Publication round={round} />
      <nav>
        <Link to={"/play/" + levelId}>Replay</Link>
        <Link to={"/scores/" + levelId}>Leaderboard</Link>
      </nav>
    </main>
  );
}

function Publication({ round }: { round: Round }) {
  const [state, setState] = useState<
    "displaced" | "invalid" | "ready" | "retry" | "saved" | "saving" | "skipped"
  >("ready");
  const [name, setName] = useState("");
  async function publish() {
    setState("saving");
    try {
      await api<Score>("/rounds/" + round.id + "/score", {
        body: JSON.stringify({ name: name.trim() }),
        method: "POST",
      });
      setState("saved");
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 0;
      setState(
        status === 409 ? "displaced" : status === 400 ? "invalid" : "retry",
      );
    }
  }
  if (round.published || state === "saved")
    return <p role="status">Score saved</p>;
  if (state === "displaced")
    return <p role="alert">Another player took your spot in the top ten.</p>;
  if (!round.eligible) return <p>Outside the top ten for this scene.</p>;
  if (state === "skipped")
    return <p role="status">Skipped score submission.</p>;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void publish();
      }}
    >
      <h2>You made the top ten!</h2>
      <p>Enter a name to publish your score or skip to keep it private.</p>
      <label>
        Public display name
        <input
          autoComplete="off"
          disabled={state === "saving"}
          onChange={(event) => setName(event.target.value)}
          required
          value={name}
        />
      </label>
      {state === "retry" && (
        <p role="alert">Couldn’t confirm your score. Please retry.</p>
      )}
      {state === "invalid" && (
        <p role="alert">Use 1–24 characters without control characters.</p>
      )}
      <button disabled={state === "saving" || !name.trim()} type="submit">
        {state === "retry"
          ? "Retry"
          : state === "saving"
            ? "Saving…"
            : "Save score"}
      </button>
      <button
        disabled={state === "saving"}
        onClick={() => setState("skipped")}
        type="button"
      >
        Skip
      </button>
    </form>
  );
}
