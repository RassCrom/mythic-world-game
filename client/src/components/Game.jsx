import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFS } from '../../../shared/cards.js';
import { sfx, isMuted, setMuted } from '../sound.js';
import { useI18n } from '../i18n/index.jsx';
import BattlefieldAmbience from './game/BattlefieldAmbience.jsx';
import ChronicleEntry from './game/ChronicleEntry.jsx';
import { Focus, Piles } from './game/Field.jsx';
import GameModals from './game/GameModals.jsx';
import Hand from './game/Hand.jsx';
import { HostTools, hostToolsNeeded } from './game/HostTools.jsx';
import MoonSky from './game/MoonSky.jsx';
import { BigMoment, CardCursorPopup } from './game/Overlays.jsx';
import Rivals from './game/Rivals.jsx';
import Seat from './game/Seat.jsx';
import { MoonBadge, Stardust, TurnDial } from './game/Turn.jsx';
import { ToolButton } from './game/glyphs.jsx';
import { legalStables, tableStatus } from './game/status.js';
import { useCardFlight } from './game/useCardFlight.js';
import { useCardPreview } from './game/useCardPreview.js';
import { useTableFeedback } from './game/useTableFeedback.js';
import SceneVideo from './SceneVideo.jsx';
import { BATTLEFIELDS, loadPreferences } from '../preferences.js';

const NONE = new Set();

export default function Game({ view, send, onLeave, onOpenCodex }) {
  const { t, text, card } = useI18n();
  const [selected, setSelected] = useState([]); // multi-select for pickHand n>1
  const [pending, setPending] = useState(null); // hand card waiting for a stable
  const [offering, setOffering] = useState(false); // next hand card becomes stardust
  const [showLog, setShowLog] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [confirmLeave, setConfirmLeave] = useState(false);
  const logEndRef = useRef(null);

  useCardFlight(view);
  const { played, moment } = useTableFeedback(view);
  const { preview, show, hide } = useCardPreview();
  const reading = { onInspect: show, onInspectEnd: hide };

  const me = view.players.find((p) => p.id === view.you);
  const myHand = view.hands[view.you] || [];
  const { prompt } = view;
  const myPrompt = prompt?.mine ? prompt : null;
  const isMyTurn = view.turn?.playerId === view.you;
  const canRespond = Boolean(view.window?.canRespond);

  const playable = useMemo(() => new Set(view.playable || []), [view.playable]);
  const candidates = useMemo(() => new Set((myPrompt && Array.isArray(myPrompt.candidates) ? myPrompt.candidates : [])
    .map((c) => (typeof c === 'string' ? c : c.iid))), [myPrompt]);
  const stableCards = myPrompt?.kind === 'pickCard' ? candidates : NONE;

  // Only one thing is being picked at a time, and it goes away with the state
  // that allowed it: the card left your hand, or the turn moved on.
  const pendingLive = pending && playable.has(pending.iid) ? pending : null;
  const offeringLive = offering && view.canOffer && !pendingLive;
  const choosingStable = Boolean(pendingLive) || myPrompt?.kind === 'pickPlayer';
  const stables = pendingLive
    ? legalStables(view.players, pendingLive.defId)
    : myPrompt?.kind === 'pickPlayer' ? candidates : NONE;

  useEffect(() => { setSelected([]); }, [prompt?.kind, prompt?.title]);
  useEffect(() => { if (pending && !pendingLive) setPending(null); }, [pending, pendingLive]);
  useEffect(() => { if (offering && !offeringLive) setOffering(false); }, [offering, offeringLive]);
  useEffect(() => { logEndRef.current?.scrollIntoView({ block: 'end' }); }, [view.log, showLog]);

  const cancel = useCallback(() => { setPending(null); setOffering(false); }, []);
  useEffect(() => {
    if (!pendingLive && !offeringLive) return undefined;
    const onKey = (event) => { if (event.key === 'Escape') cancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingLive, offeringLive, cancel]);

  // One stray tap on the corner button used to drop you out of a live game.
  const requestLeave = () => {
    if (view.status === 'playing' && !view.winner) { sfx.click(); setConfirmLeave(true); }
    else onLeave();
  };
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };

  /* ---------- intents ---------- */

  const actionFor = ({ iid, defId }) => {
    if (myPrompt) return myPrompt.kind === 'pickHand' && candidates.has(iid) ? 'pick' : null;
    if (offeringLive) return 'offer';
    if (pendingLive) return pendingLive.iid === iid ? null : playable.has(iid) ? 'play' : null;
    if (!playable.has(iid)) return null;
    return DEFS[defId].type === 'instant' ? 'stop' : 'play';
  };

  const actOnHand = (iid, action) => {
    sfx.click();
    hide();
    if (action === 'offer') {
      send({ type: 'offer', iid });
      setOffering(false);
    } else if (action === 'pick') {
      const n = myPrompt.n || 1;
      if (n === 1) send({ type: 'choose', value: [iid] });
      else setSelected((sel) => (sel.includes(iid) ? sel.filter((x) => x !== iid) : sel.length < n ? [...sel, iid] : sel));
    } else {
      const { defId } = myHand.find((c) => c.iid === iid);
      if (['upgrade', 'downgrade'].includes(DEFS[defId].type)) setPending({ iid, defId });
      else { setPending(null); send({ type: 'play', iid }); }
    }
  };

  const pickStable = (pid) => {
    sfx.click();
    if (pendingLive) {
      send({ type: 'play', iid: pendingLive.iid, targetPlayerId: pid });
      setPending(null);
    } else {
      send({ type: 'choose', value: pid });
    }
  };

  const pickCard = (iid) => { sfx.click(); hide(); send({ type: 'choose', value: iid }); };
  const skipPrompt = () => { sfx.click(); send({ type: 'choose', value: null }); };

  /* ---------- render ---------- */

  const status = tableStatus({ view, me, myPrompt, pending: pendingLive, offering: offeringLive, isMyTurn, t, text, card });
  const live = view.status === 'playing' && !view.winner;
  const waitingOnMe = live && Boolean(status.you);
  const rivals = view.players.filter((p) => p.id !== view.you);
  const battlefield = BATTLEFIELDS.find((b) => b.id === loadPreferences().battlefield);
  const seatProps = {
    view, ...reading, onCardPick: pickCard, candidates: stableCards, picking: choosingStable,
  };

  return (
    <main className={`tbl ${waitingOnMe ? 'is-mine' : ''} ${canRespond ? 'is-answering' : ''} ${choosingStable ? 'is-choosing' : ''}`}>
      {battlefield?.video && <SceneVideo sources={battlefield.video} poster={battlefield.image} posterSmall={battlefield.imageSmall} />}
      <MoonSky moon={view.moon} />
      <BattlefieldAmbience />

      <header className="tbl-bar">
        <ToolButton icon="leave" label={t('Leave the game')} onClick={requestLeave} />
        <p className={`tbl-status ${status.you ? 'is-you' : ''}`} role="status" aria-live="polite">
          <strong key={status.title}>{status.title}</strong>
          {status.hint && <span>{status.hint}</span>}
        </p>
        <MoonBadge view={view} />
        <nav className="tbl-tools" aria-label={t('Tools')}>
          {onOpenCodex && <ToolButton icon="codex" label={t('Open the card codex')} title={t('Cards')} onClick={onOpenCodex} />}
          <ToolButton icon="chronicle" label={t('Open game chronicle')} title={t('Chronicle')} aria-pressed={showLog} onClick={() => setShowLog((v) => !v)} />
          <ToolButton
            icon={muted ? 'muted' : 'sound'}
            label={t(muted ? 'Unmute sounds' : 'Mute sounds')}
            title={t(muted ? 'Sound off' : 'Sound on')}
            aria-pressed={muted}
            onClick={toggleMute}
          />
        </nav>
      </header>

      <Rivals players={rivals} stables={stables} onPick={pickStable} seatProps={seatProps} />

      <Piles view={view} me={me} onOpenDiscard={() => setShowDiscard(true)} {...reading} />
      <Focus
        view={view}
        played={played}
        myPrompt={myPrompt}
        pending={pendingLive}
        selected={selected}
        send={send}
        onSkip={skipPrompt}
        onCancel={cancel}
        onConfirm={() => { sfx.click(); send({ type: 'choose', value: selected }); setSelected([]); }}
        {...reading}
      >
        {view.youAreHost && hostToolsNeeded(view) && <HostTools send={send} />}
      </Focus>
      <TurnDial view={view} isMyTurn={isMyTurn} send={send} />

      <section className="tbl-mine" aria-label={t('Your stable')}>
        <Seat player={me} isMe pickable={stables.has(view.you)} onPick={() => pickStable(view.you)} {...seatProps} />
      </section>

      <Hand
        cards={myHand}
        faction={me?.faction}
        actionFor={actionFor}
        onAct={actOnHand}
        selected={pendingLive ? [pendingLive.iid] : selected}
        dimOthers={myPrompt?.kind === 'pickHand' || canRespond || (isMyTurn && view.canDraw)}
        idle={live && !waitingOnMe}
        {...reading}
      />
      <Stardust view={view} me={me} offering={offeringLive} onOffer={() => { sfx.click(); setPending(null); setOffering((v) => !v); }} send={send} />

      <CardCursorPopup preview={preview} />
      <BigMoment moment={moment} />

      <GameModals
        view={view}
        myPrompt={myPrompt}
        send={send}
        onLeave={onLeave}
        skipPrompt={skipPrompt}
        showDiscard={showDiscard}
        setShowDiscard={setShowDiscard}
        confirmLeave={confirmLeave}
        setConfirmLeave={setConfirmLeave}
        {...reading}
      />

      <aside className={`log-drawer ${showLog ? 'open' : ''}`} aria-label={t('Game chronicle')} aria-hidden={!showLog} inert={showLog ? undefined : ''}>
        <div className="log-head">
          <h2>{t('Chronicle')}</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowLog(false)} aria-label={t('Close chronicle')}>{t('Close')}</button>
        </div>
        <ol className="log-list" aria-live="polite" aria-relevant="additions">
          {view.log.map((entry) => <ChronicleEntry key={entry.n} entry={entry} {...reading} />)}
          <li ref={logEndRef} className="log-end" aria-hidden="true" />
        </ol>
      </aside>
    </main>
  );
}
