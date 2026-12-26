import { useEffect, useEffectEvent, useRef, useState } from "react";

import {
  api,
  ApiError,
  type Guess,
  type Level,
  type Reply,
  type Round,
} from "../../lib/api";

export interface Snapshot {
  received: number;
  round: Round;
}

export function problem(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401)
      return "Enable cookies to play and resume rounds in this browser.";
    if (error.status === 404)
      return "Round unavailable. Resume requires the original browser and its cookies.";
  }
  return "Couldn’t sync progress. Check your connection.";
}
export async function restore(id: string): Promise<Snapshot> {
  const round = await api<Round>("/rounds/" + encodeURIComponent(id));
  return { received: performance.now(), round };
}

export function useRound(level: Level, id?: string, initial?: Snapshot) {
  const [snapshot, setSnapshot] = useState(initial);
  const round = snapshot?.round ?? null;
  const [pending, setPending] = useState(!initial);
  const [error, setError] = useState<null | string>(null);
  const [message, setMessage] = useState("");
  const busy = useRef(false);
  const mounted = useRef(false);
  async function run(
    action: () => Promise<Snapshot & { hit?: boolean }>,
    guess?: Guess,
  ) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    setMessage("");
    try {
      const next = await action();
      if (!mounted.current) return;
      setSnapshot(next);
      if (
        guess &&
        (next.hit ??
          next.round.finds.some((find) => find.targetId === guess.targetId))
      ) {
        setMessage(
          "Found " +
            level.targets.find((t) => t.id === guess.targetId)?.name +
            "!",
        );
      }
    } catch (reason) {
      if (mounted.current) setError(problem(reason));
    } finally {
      busy.current = false;
      if (mounted.current) setPending(false);
    }
  }
  function retry() {
    return run(async () => {
      const current = round?.id ?? id;
      if (current) return restore(current);
      const started = await api<Round>(
        "/levels/" + encodeURIComponent(level.id) + "/rounds",
        { method: "POST" },
      );
      return { received: performance.now(), round: started };
    });
  }
  const refresh = useEffectEvent(() => {
    if (!busy.current) void retry();
  });
  useEffect(() => {
    mounted.current = true;
    if (!initial) refresh();
    return () => {
      mounted.current = false;
    };
  }, [initial]);
  useEffect(() => {
    if (round?.status !== "active") return;
    function focus() {
      refresh();
    }
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [round?.status]);

  async function mutate(guess?: Guess) {
    if (round?.status !== "active" || error) return;
    const path = "/rounds/" + encodeURIComponent(round.id);
    await run(async () => {
      try {
        if (!guess) {
          const fresh = await api<Round>(path + "/restart", { method: "POST" });
          return { received: performance.now(), round: fresh };
        }
        const reply = await api<Reply>(path + "/guesses", {
          body: JSON.stringify(guess),
          method: "POST",
        });
        if (mounted.current && !reply.hit) setMessage("Try again");
        return {
          hit: reply.hit,
          received: performance.now(),
          round: reply.round,
        };
      } catch (reason) {
        if (
          reason instanceof ApiError &&
          reason.status < 500 &&
          reason.status !== 409
        )
          throw reason;
        const next = await restore(round.id);
        if (
          mounted.current &&
          next.round.status === "active" &&
          !next.round.finds.some((f) => f.targetId === guess?.targetId)
        ) {
          setMessage("Progress refreshed. Please retry.");
        }
        return next;
      }
    }, guess);
  }
  return {
    error,
    message,
    pending,
    received: snapshot?.received ?? 0,
    restart: () => mutate(),
    retry,
    round,
    submit: (guess: Guess) => mutate(guess),
  };
}
