import { useEffect, useRef, useState } from 'react';
import { sfx, playLogSound } from '../../sound.js';

const PLAYED_MS = 2_300;
const MOMENT_MS = 2_400;
// A play older than this arrived with a reconnect snapshot, not live, so
// showing it again would be a stale animation.
const PLAY_FRESHNESS_MS = 5_000;

// Everything the table does in reaction to server state that is not rendering:
// sound cues, the card someone just played, and the rare big moments.
export function useTableFeedback(view) {
  const [played, setPlayed] = useState(null);
  const [moment, setMoment] = useState(null);
  const lastLog = useRef(null);
  const lastTurn = useRef(null);
  const lastPlayed = useRef(0);

  useEffect(() => {
    // The first snapshot is history: opening a table must not replay it all.
    const firstLook = lastLog.current === null;
    const fresh = firstLook ? [] : view.log.filter((entry) => entry.n > lastLog.current);
    lastLog.current = view.log[view.log.length - 1]?.n ?? 0;
    for (const entry of fresh) if (entry.sound) playLogSound(entry.sound);
    const big = fresh.filter((entry) => entry.fx).pop();
    if (big && !view.winner) setMoment(big);

    if (view.turn && view.turn.playerId !== lastTurn.current) {
      lastTurn.current = view.turn.playerId;
      if (view.turn.playerId === view.you && view.status === 'playing') sfx.turn();
    }
  }, [view]);

  useEffect(() => {
    if (!moment) return undefined;
    const timer = setTimeout(() => setMoment((now) => (now === moment ? null : now)), MOMENT_MS);
    return () => clearTimeout(timer);
  }, [moment]);

  useEffect(() => {
    const play = view.lastPlayed;
    if (!play || play.n <= lastPlayed.current) return undefined;
    lastPlayed.current = play.n;
    if (view.serverNow - play.at > PLAY_FRESHNESS_MS) return undefined;
    setPlayed(play);
    const timer = setTimeout(() => setPlayed((now) => (now?.n === play.n ? null : now)), PLAYED_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.lastPlayed?.n]);

  return { played, moment };
}
