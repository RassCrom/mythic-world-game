import React, { useEffect, useState } from 'react';
import { sfx } from '../../sound.js';
import { useI18n } from '../../i18n/index.jsx';
import { MoonGlyph, StarGlyph } from './glyphs.jsx';

const TURN_LENGTH_MS = 60_000;

// The one round button on the table: Draw on your turn, Pass when you may stop
// a card, and otherwise just the clock. The time left drains out of its ring.
export function TurnDial({ view, isMyTurn, send }) {
  const { t, text } = useI18n();
  const { turn } = view;
  const seconds = useCountdown(turn?.deadline, view.serverNow);
  const urgency = seconds === null ? '' : seconds <= 10 ? 'is-urgent' : seconds <= 20 ? 'is-warning' : '';
  const lastAction = (turn?.actions ?? 1) <= 1;

  const live = view.window?.canRespond || view.canDraw;
  const mine = isMyTurn || view.window?.canRespond;

  let face;
  if (view.window?.canRespond) {
    face = (
      <button
        type="button"
        className="coin is-live"
        aria-label={t('Pass — let {card} resolve', { card: text(view.window.topName) })}
        onClick={() => { sfx.click(); send({ type: 'pass' }); }}
      >
        <strong>{t('Pass')}</strong>
        <em>{t('let it happen')}</em>
      </button>
    );
  } else if (view.canDraw) {
    face = (
      <button
        type="button"
        className="coin is-live"
        aria-label={lastAction ? t('Draw a card and end your turn') : t('Draw a card for one action')}
        onClick={() => { sfx.click(); send({ type: 'drawAction' }); }}
      >
        <strong>{t('Draw')}</strong>
        <em>{lastAction ? t('and end turn') : t('for 1 action')}</em>
      </button>
    );
  } else {
    face = (
      <div className="coin" aria-hidden="true">
        <strong>{seconds ?? '–'}</strong>
        <em>{t('seconds')}</em>
      </div>
    );
  }

  return (
    <div className="tbl-turn">
      <div
        className={`dial ${urgency}`}
        style={{ '--left': seconds === null ? 0 : Math.max(0, Math.min(1, (seconds * 1000) / TURN_LENGTH_MS)) }}
      >
        {face}
      </div>
      {seconds !== null && (live || !mine) && (
        <span
          className={`dial-clock ${urgency}`}
          role="timer"
          aria-label={t("{seconds} seconds remaining in {name}'s turn", { seconds, name: turn.playerName })}
        >
          {mine ? t('{seconds} s left', { seconds }) : t("{name}'s move", { name: turn.playerName })}
        </span>
      )}
    </div>
  );
}

function useCountdown(deadline, serverNow) {
  const [remaining, setRemaining] = useState(() => (deadline ? Math.max(0, deadline - (serverNow || Date.now())) : 0));
  useEffect(() => {
    if (!deadline) return undefined;
    const localDeadline = performance.now() + Math.max(0, deadline - (serverNow || Date.now()));
    const update = () => setRemaining(Math.max(0, localDeadline - performance.now()));
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [deadline, serverNow]);
  return deadline ? Math.ceil(remaining / 1000) : null;
}

// Stardust sits beside the hand because that is where it comes from: offer a
// card you do not want, and three offerings buy a second play.
export function Stardust({ view, me, offering, onOffer, send }) {
  const { t } = useI18n();
  if (!view.stardust) return null;
  const { max, cost } = view.stardust;
  const held = me?.stardust || 0;
  return (
    <section className="tbl-dust" aria-label={t('Stardust')}>
      <span
        className="dust-stars"
        role="img"
        aria-label={t('Stardust: {count} of {max}', { count: held, max })}
        title={t('Once a turn, discard a card for 1 stardust. {cost} stardust buys an extra action.', { cost })}
      >
        {Array.from({ length: max }, (_, i) => (
          <i key={i} className={i < held ? 'is-lit' : ''}><StarGlyph /></i>
        ))}
        <b>{t('Stardust')}</b>
      </span>
      {view.canSpendStardust ? (
        <button type="button" className="btn btn-act" onClick={() => { sfx.click(); send({ type: 'spendStardust' }); }}>
          {t('Spend {cost} for an extra action', { cost })}
        </button>
      ) : (view.canOffer || offering) && (
        <button type="button" className={`btn ${offering ? 'is-on' : ''}`} aria-pressed={offering} onClick={onOffer}>
          {offering ? t('Cancel') : t('Offer a card')}
        </button>
      )}
    </section>
  );
}

// Round, goal, and how long the goal will hold. Quiet until the moon is near.
export function MoonBadge({ view }) {
  const { t } = useI18n();
  const { moon, winThreshold: goal } = view;
  if (!moon) return null;
  const soon = moon.nextDropIn !== null && (moon.risen || moon.nextDropIn <= 3);
  const vars = { round: moon.round, goal: moon.nextGoal, count: moon.nextDropIn };
  let note = t('Round {round}', vars);
  if (soon && moon.risen) note = moon.nextDropIn === 1 ? t('{goal} next round', vars) : t('{goal} in {count} rounds', vars);
  else if (soon) note = moon.nextDropIn === 1 ? t('Moonrise next round', vars) : t('Moonrise in {count} rounds', vars);
  const help = moon.nextDropIn === null
    ? t('Round {round}. The goal is {goal} creatures and will not fall further.', { round: moon.round, goal })
    : t('Round {round}. The goal is {goal} creatures. It falls to {next} in {count} rounds.', {
      round: moon.round, goal, next: moon.nextGoal, count: moon.nextDropIn,
    });
  return (
    <div className={`moon-badge ${moon.risen ? 'is-risen' : ''} ${soon ? 'is-soon' : ''}`} title={help} role="img" aria-label={help}>
      <MoonGlyph lit={moonPhase(moon)} />
      <span aria-hidden="true">
        <strong>{t('Goal {goal}', { goal })}</strong>
        <em>{note}</em>
      </span>
    </div>
  );
}

// 0 → 1 over the ten rounds before moonrise, full from then on.
function moonPhase(moon) {
  if (moon.risen) return 1;
  return Math.max(0.08, Math.min(0.9, moon.round / (moon.round + moon.nextDropIn)));
}
