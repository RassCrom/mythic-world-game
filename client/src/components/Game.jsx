import React, { useEffect, useMemo, useRef, useState } from 'react';
import CardView, { TypeGlyph } from './CardView.jsx';
import { BABY_IDS, DEFS, FACTIONS } from '../../../shared/cards.js';
import { sfx, isMuted, setMuted } from '../sound.js';
import { useI18n } from '../i18n/index.jsx';
import ChronicleEntry from './game/ChronicleEntry.jsx';
import GameModals from './game/GameModals.jsx';
import { HostTools, hostToolsNeeded } from './game/HostTools.jsx';
import { CardCursorPopup, PlayedCardFlash } from './game/Overlays.jsx';
import PlayerPanel from './game/PlayerPanel.jsx';
import { SideRail, TurnTracker } from './game/TurnUi.jsx';
import { PHASE_LABEL } from './game/constants.js';
import { useCardFlight } from './game/useCardFlight.js';
import { useCardPreview } from './game/useCardPreview.js';
import { useTableFeedback } from './game/useTableFeedback.js';
import BattlefieldAmbience from './game/BattlefieldAmbience.jsx';
import SceneVideo from './SceneVideo.jsx';
import { BATTLEFIELDS, loadPreferences } from '../preferences.js';

export default function Game({ view, send, onLeave, onOpenCodex }) {
  const { t, text, card } = useI18n();
  const [selected, setSelected] = useState([]); // multi-select for pickHand n>1
  const [pendingTarget, setPendingTarget] = useState(null); // hand card awaiting a stable choice
  const [showLog, setShowLog] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [poppedIid, setPoppedIid] = useState(null); // hand card lifted out of the fan
  const [muted, setMutedState] = useState(isMuted());
  const [confirmLeave, setConfirmLeave] = useState(false);
  const logEndRef = useRef(null);
  const handRef = useRef(null);

  useCardFlight(view);
  const { turnFlash, playedFlash } = useTableFeedback(view);
  const { preview: cardPreview, show: showCardPreview, hide: hideCardPreview } = useCardPreview();

  const me = view.players.find((p) => p.id === view.you);
  const myHand = view.hands[view.you] || [];
  // Faction decks: you draw from your faction's pile; rivals' pile sizes are public.
  const factionDeck = view.settings?.deckMode === 'faction' && !!FACTIONS[me?.faction];
  const drawPileTitle = factionDeck
    ? [
      t('Your {faction} pile — {count} cards', { faction: t(FACTIONS[me.faction].creature), count: view.deckCount }),
      ...Object.entries(view.pileCounts || {})
        .filter(([f]) => f !== me.faction && FACTIONS[f])
        .map(([f, count]) => t('{faction} pile: {count}', { faction: t(FACTIONS[f].creature), count })),
    ].join(' · ')
    : t('Draw pile — {count} cards', { count: view.deckCount });
  const prompt = view.prompt;
  const myPrompt = prompt && prompt.mine ? prompt : null;
  const isMyTurn = view.turn && view.turn.playerId === view.you;
  const playableSet = useMemo(() => new Set(view.playable || []), [view.playable]);
  const candidateSet = useMemo(
    () => new Set(myPrompt && Array.isArray(myPrompt.candidates)
      ? myPrompt.candidates.map((c) => (typeof c === 'string' ? c : c.iid))
      : []),
    [myPrompt],
  );

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ block: 'end' });
  }, [view.log, showLog]);

  // On a narrow screen the hand scrolls sideways. When a decision opens, bring
  // the first card you can act on into view so it's never hiding off-screen.
  const decisionKey = [view.window?.canRespond, myPrompt?.kind, myPrompt?.title, isMyTurn && view.canDraw, (view.playable || []).join(',')].join('|');
  useEffect(() => {
    // Wait for the dealt cards to settle into the fan before measuring.
    const timer = setTimeout(() => {
      const hand = handRef.current;
      if (!hand || hand.scrollWidth <= hand.clientWidth + 4) return;
      const target = hand.querySelector('.fan-slot.is-clickable');
      if (!target) return;
      const shown = target.offsetLeft >= hand.scrollLeft &&
        target.offsetLeft + target.offsetWidth <= hand.scrollLeft + hand.clientWidth;
      if (shown) return;
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const left = target.offsetLeft - (hand.clientWidth - target.offsetWidth) / 2;
      hand.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
    }, 350);
    return () => clearTimeout(timer);
  }, [decisionKey]);

  // Reset transient selections when the server state moves on.
  useEffect(() => { setSelected([]); }, [prompt && prompt.kind, prompt && prompt.title]);

  // A card leaving or entering the hand invalidates whichever card was lifted.
  const handKey = myHand.map((c) => c.iid).join(',');
  useEffect(() => { setPoppedIid(null); }, [handKey]);

  // One stray tap on the corner button used to drop you out of a live game.
  const requestLeave = () => {
    if (view.status === 'playing' && !view.winner) { sfx.click(); setConfirmLeave(true); }
    else onLeave();
  };

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    setMutedState(m);
  };

  /* ---------- intents ---------- */

  const playFromHand = (iid) => {
    if (myPrompt && myPrompt.kind === 'pickHand') { pickHandCard(iid); return; }
    if (!playableSet.has(iid)) return;
    const def = DEFS[myHand.find((c) => c.iid === iid)?.defId];
    if (!def) return;
    sfx.click();
    if (def.type === 'upgrade' || def.type === 'downgrade') {
      setPendingTarget({ iid, defId: def.id, type: def.type });
    } else {
      send({ type: 'play', iid });
    }
  };

  const pickHandCard = (iid) => {
    if (!candidateSet.has(iid)) return;
    const n = myPrompt.n || 1;
    sfx.click();
    if (n === 1) {
      send({ type: 'choose', value: [iid] });
      return;
    }
    setSelected((sel) => sel.includes(iid) ? sel.filter((x) => x !== iid) : (sel.length < n ? [...sel, iid] : sel));
  };

  const chooseStableCard = (iid) => {
    if (myPrompt && myPrompt.kind === 'pickCard' && candidateSet.has(iid)) {
      sfx.click();
      send({ type: 'choose', value: iid });
    }
  };

  const choosePlayer = (pid) => {
    if (pendingTarget) {
      sfx.click();
      send({ type: 'play', iid: pendingTarget.iid, targetPlayerId: pid });
      setPendingTarget(null);
      return;
    }
    if (myPrompt && myPrompt.kind === 'pickPlayer' && candidateSet.has(pid)) {
      sfx.click();
      send({ type: 'choose', value: pid });
    }
  };

  const skipPrompt = () => { sfx.click(); send({ type: 'choose', value: null }); };

  /* ---------- derived UI facts ---------- */

  const playerPickable = new Set(
    myPrompt && myPrompt.kind === 'pickPlayer' ? myPrompt.candidates : [],
  );
  const targetPickable = new Set(
    pendingTarget
      ? view.players
          .filter((p) => !p.stable.some((c) => c.defId === pendingTarget.defId))
          .filter((p) => {
            if (pendingTarget.defId && DEFS[pendingTarget.defId].requiresBasic) {
              return p.stable.some((c) => DEFS[c.defId].type === 'basic');
            }
            return true;
          })
          .map((p) => p.id)
      : [],
  );

  const opponents = view.players.filter((p) => p.id !== view.you);

  // The top bar answers two questions in this order: whose move is it, and
  // what should I do right now? A short headline, then one plain hint.
  const status = (() => {
    const shout = t({ unicorn: 'Neigh!', llama: 'Spit!' }[me?.faction] || 'Roar!');
    if (view.winner) {
      return {
        title: view.settings?.factionWar && view.winner.faction
          ? t('The {faction} win!', { faction: t(FACTIONS[view.winner.faction].name) })
          : t('{name} wins!', { name: view.winner.name }),
        hint: '',
      };
    }
    if (view.window) {
      const title = t('{player} plays {card}', { player: view.window.topPlayer, card: text(view.window.topName) });
      return view.window.canRespond
        ? { title, hint: t('Stop it with a glowing {shout} card, or Pass to let it happen.', { shout }), you: true }
        : { title, hint: t('Waiting for {players} to respond…', { players: view.window.awaiting.join(', ') }) };
    }
    if (prompt && !prompt.mine) return { title: t('{name} is choosing…', { name: prompt.waitingOn }), hint: '' };
    if (myPrompt) {
      const hint = {
        pickHand: (myPrompt.n || 1) > 1
          ? t('Pick {n} glowing cards in your hand, then Confirm.', { n: myPrompt.n })
          : t('Pick a glowing card in your hand.'),
        pickCard: t('Pick a glowing card on the table.'),
        pickPlayer: t('Pick a highlighted stable.'),
        pickList: t('Pick one card from the list.'),
        yesno: t('Answer in the window.'),
      }[myPrompt.kind] || '';
      return { title: text(myPrompt.title), hint: myPrompt.canSkip ? `${hint} ${t('You can skip it.')}`.trim() : hint, you: true };
    }
    if (pendingTarget) return { title: t('Choose a stable'), hint: t('Pick the highlighted stable to put the card there.'), you: true };
    if (isMyTurn && view.turn.phase === 'action' && view.canDraw) {
      return {
        title: view.turn.actions > 1 ? t('Your turn · {count} actions', { count: view.turn.actions }) : t('Your turn'),
        hint: t('Play a glowing card from your hand — or press Draw to take a card and end your turn.'),
        you: true,
      };
    }
    if (isMyTurn) return { title: t('Your turn'), hint: t('{phase} phase…', { phase: t(PHASE_LABEL[view.turn.phase]) }), you: true };
    return view.turn
      ? { title: t("{name}'s turn", { name: view.turn.playerName }), hint: t('{phase} phase — watch the table.', { phase: t(PHASE_LABEL[view.turn.phase]) }) }
      : { title: '', hint: '' };
  })();

  /* ---------- render ---------- */

  const yourTurnLive = Boolean(isMyTurn && !view.winner && view.status === 'playing');
  // With nothing to answer, the hand sinks further into the bottom edge so the
  // battlefield owns the screen while someone else is thinking.
  const handIdle = !yourTurnLive && !view.window?.canRespond && !myPrompt;

  const battlefield = BATTLEFIELDS.find((b) => b.id === loadPreferences().battlefield);

  return (
    <main className={`game ${yourTurnLive ? 'is-my-turn' : ''} ${view.window?.canRespond ? 'is-my-response' : ''}`}>
      {battlefield?.video && <SceneVideo sources={battlefield.video} poster={battlefield.image} posterSmall={battlefield.imageSmall} />}
      <BattlefieldAmbience />
      {(yourTurnLive || view.window?.canRespond) && <div className="turn-aura" aria-hidden="true" />}
      {turnFlash > 0 && yourTurnLive && (
        <div key={turnFlash} className="turn-banner" role="status">
          <span className="turn-banner-rule" aria-hidden="true" />
          <strong>{t('Your turn')}</strong>
          <span className="turn-banner-rule" aria-hidden="true" />
        </div>
      )}
      {/* The command rail keeps turn state and utility actions in one predictable place. */}
      <header className="topbar">
        <button className="icon-button topbar-leave" onClick={requestLeave} aria-label={t('Leave the game')} title={t('Leave game')}>
          <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d="m10 6-6 6 6 6M4 12h12M16 5h3a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className="topbar-mid">
          {/* <span className="topbar-code" title={t('Room code')}>{t('Realm {code}', { code: view.code })}</span> */}
          <p className={`topbar-status ${status.you ? 'is-you' : ''}`} role="status" aria-live="polite">
            <strong className="status-title">{status.title}</strong>
            {status.hint && <span className="status-hint">{status.hint}</span>}
          </p>
        </div>
        <TurnTracker turn={view.turn} isMyTurn={isMyTurn} />
        <div className="topbar-actions">
          {onOpenCodex && (
            <button className="icon-button" onClick={onOpenCodex} aria-label={t('Open the card codex')} title={t('Cards')}>
              <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5V5.5ZM12 6v13.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          )}
          <button className="icon-button" onClick={() => setShowLog((v) => !v)} aria-pressed={showLog} aria-label={t('Open game chronicle')} title={t('Chronicle')}>
            <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d="M5 3h11a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3V4a1 1 0 0 1 1-1Zm2 14h12M8 7h7M8 11h7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button className="icon-button" onClick={toggleMute} aria-pressed={muted} aria-label={t(muted ? 'Unmute sounds' : 'Mute sounds')} title={t(muted ? 'Sound off' : 'Sound on')}>
            {muted ? (
              <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d="M5 10v4h4l5 4V6l-5 4H5Zm12-1 4 6m0-6-4 6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d="M5 10v4h4l5 4V6l-5 4H5Zm12-1c1.5 1.7 1.5 4.3 0 6m2.5-8.5c3 3.1 3 7.9 0 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            )}
          </button>
        </div>
      </header>

      <div className="game-board">
      {/* opponents */}
      <section className={`opponents ${opponents.length <= 2 ? 'few-foes' : ''}`} aria-label={t('Opponents')} style={{ '--opponent-count': Math.max(1, opponents.length) }}>
        {opponents.map((p) => (
          <PlayerPanel
            key={p.id}
            player={p}
            view={view}
            pickable={playerPickable.has(p.id) || targetPickable.has(p.id)}
            onPick={() => choosePlayer(p.id)}
            onCardPick={chooseStableCard}
            candidateSet={candidateSet}
            onInspect={showCardPreview}
            onInspectEnd={hideCardPreview}
          />
        ))}
      </section>

      {/* table center */}
      <section className="table-center" aria-label={t('Table')}>
        <div className="arena-piles">
          <div className="pile" data-zone="deck" title={drawPileTitle}>
            <CardView faceDown small count={view.deckCount} backFaction={factionDeck ? me?.faction : 'neutral'} />
            <span className="pile-label">{factionDeck ? t('{faction} pile', { faction: t(FACTIONS[me.faction].creature) }) : t('Draw pile')}{view.reshuffles > 0 ? t(' · {count}/2 reshuffles', { count: view.reshuffles }) : ''}</span>
          </div>

          <div className="pile" title={t('Discard pile')}>
            {view.discard.length ? (
              <CardView
                iid={view.discard[view.discard.length - 1].iid}
                defId={view.discard[view.discard.length - 1].defId}
                small
                onClick={() => setShowDiscard(true)}
                onInspect={showCardPreview}
                onInspectEnd={hideCardPreview}
                touchInspectFirst
                actionLabel={t('Open discard pile')}
              />
            ) : (
              <button type="button" className="pile-empty card card-sm" onClick={() => setShowDiscard(true)}>
                <TypeGlyph type="magic" /><span>{t('Discard')}</span>
              </button>
            )}
            <span className="pile-label">{t('Discard')} · {view.discard.length}</span>
          </div>

          <div className="pile pile-nest" title={t('The Nest — {count} Babies', { count: view.nestCount })}>
            <div className="nest-stack">
              {/* Your own faction's Baby on top: that's the one you hatch. */}
              <CardView defId={me?.faction === 'dragon' ? 'baby_unicorn' : 'baby_dragon'} small onInspect={showCardPreview} onInspectEnd={hideCardPreview} />
              <CardView defId={BABY_IDS[me?.faction] || 'baby_dragon'} small onInspect={showCardPreview} onInspectEnd={hideCardPreview} />
            </div>
            <span className="nest-count">{view.nestCount}</span>
            <span className="pile-label">{t('The Nest')}</span>
          </div>
        </div>

        <div className="arena-focus">
        {view.chain.length > 0 && (
          <div className="chain" aria-label={t('Cards being played')}>
            {view.chain.map((e, i) => (
              <div key={e.iid} className="chain-item">
                <CardView iid={e.iid} defId={e.defId} small onInspect={showCardPreview} onInspectEnd={hideCardPreview} />
                <span className="chain-owner">{e.playerName}{e.uncounterable ? t(' · unstoppable') : ''}{i > 0 ? t(' · response') : ''}</span>
              </div>
            ))}
          </div>
        )}
        </div>

        <div className="action-pedestal">
          <div className="action-bar">
            {myPrompt && myPrompt.canSkip && myPrompt.kind !== 'pickList' && (
              <button className="btn" onClick={skipPrompt}>{t('Skip this effect')}</button>
            )}
            {myPrompt && myPrompt.kind === 'pickHand' && (myPrompt.n || 1) > 1 && (
              <button
                className="btn btn-primary"
                disabled={selected.length !== myPrompt.n}
                onClick={() => { sfx.click(); send({ type: 'choose', value: selected }); setSelected([]); }}
              >
                {t('Confirm ({selected}/{total})', { selected: selected.length, total: myPrompt.n })}
              </button>
            )}
            {view.youAreHost && hostToolsNeeded(view) && <HostTools send={send} />}
          </div>
        </div>
      </section>

      {/* my stable */}
      <section className="my-area" aria-label={t('Your stable')}>
        <PlayerPanel
          player={me}
          view={view}
          isMe
          pickable={playerPickable.has(view.you) || targetPickable.has(view.you)}
          onPick={() => choosePlayer(view.you)}
          onCardPick={chooseStableCard}
          candidateSet={candidateSet}
          onInspect={showCardPreview}
          onInspectEnd={hideCardPreview}
        />
      </section>

      <SideRail view={view} isMyTurn={isMyTurn} send={send} me={me} />
      </div>

      <CardCursorPopup preview={cardPreview} />
      <PlayedCardFlash play={playedFlash} />

      {/* action bar + hand */}
      <section
        className={`hand-area ${(view.playable || []).length ? 'is-ready' : ''} ${view.window?.canRespond ? 'is-roar' : ''} ${handIdle ? 'is-idle' : ''}`}
        aria-label={t('Your hand')}
      >
        <div
          ref={handRef}
          className="hand"
          role="group"
          aria-label={t('Your hand, {count} cards', { count: myHand.length })}
          style={{ '--n': myHand.length }}
        >
          {myHand.map((c, i) => {
            const inPrompt = myPrompt && myPrompt.kind === 'pickHand';
            const clickable = inPrompt ? candidateSet.has(c.iid) : playableSet.has(c.iid);
            // Any card in hand can be played. A rival creature enters your
            // stable wild, though, so say so before it is played.
            const cardDef = DEFS[c.defId];
            const entersWild = !!me?.faction && ['baby', 'basic', 'magical'].includes(cardDef?.type) &&
              !!cardDef.faction && cardDef.faction !== 'neutral' && cardDef.faction !== me.faction;
            return (
              <div
                key={c.iid}
                className={`fan-slot ${poppedIid === c.iid ? 'is-popped' : ''} ${entersWild ? 'is-wild-entry' : ''} ${clickable ? 'is-clickable' : ''}`}
                style={{ '--k': i - (myHand.length - 1) / 2, zIndex: i + 1 }}
                title={entersWild ? t('Rival creature — it joins your stable wild: it counts toward your goal, but its ability stays asleep') : undefined}
              >
                {entersWild && <span className="wild-tag" aria-hidden="true">{t('Wild')}</span>}
                <CardView
                  iid={c.iid}
                  defId={c.defId}
                  small
                  glow={clickable ? (inPrompt ? 'pick' : DEFS[c.defId].type === 'instant' ? 'roar' : 'play') : null}
                  dimmed={(inPrompt || view.window?.canRespond || (isMyTurn && view.canDraw)) && !clickable}
                  selected={selected.includes(c.iid)}
                  onClick={clickable ? () => playFromHand(c.iid) : undefined}
                  onInspect={(id, event) => { setPoppedIid(c.iid); showCardPreview(id, event); }}
                  onInspectEnd={(id) => { setPoppedIid((cur) => (cur === c.iid ? null : cur)); hideCardPreview(id); }}
                  touchInspectFirst={clickable}
                  actionVerb={clickable ? t(inPrompt ? 'Choose' : 'Play') : undefined}
                  actionLabel={clickable
                    ? `${t(inPrompt ? 'Choose' : 'Play')} ${card(c.defId).name}`
                    : t('Read {card}', { card: card(c.defId).name })}
                />
              </div>
            );
          })}
          {myHand.length === 0 && <p className="hand-empty">{t('Your claws are empty.')}</p>}
        </div>
      </section>

      <GameModals
        view={view}
        myPrompt={myPrompt}
        send={send}
        onLeave={onLeave}
        skipPrompt={skipPrompt}
        pendingTarget={pendingTarget}
        setPendingTarget={setPendingTarget}
        targetPickable={targetPickable}
        choosePlayer={choosePlayer}
        showDiscard={showDiscard}
        setShowDiscard={setShowDiscard}
        confirmLeave={confirmLeave}
        setConfirmLeave={setConfirmLeave}
        onInspect={showCardPreview}
        onInspectEnd={hideCardPreview}
      />

      {/* game log drawer */}
      <aside className={`log-drawer ${showLog ? 'open' : ''}`} aria-label={t('Game chronicle')} aria-hidden={!showLog}>
        <div className="log-head">
          <div>
            <span className="log-eyebrow">{t('Realm history')}</span>
            <h2>{t('Chronicle')}</h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowLog(false)} aria-label={t('Close chronicle')}>{t('Close')}</button>
        </div>
        <ol className="log-list" aria-live="polite" aria-relevant="additions">
          {view.log.map((entry) => (
            <ChronicleEntry
              key={entry.n}
              entry={entry}
              onInspect={showCardPreview}
              onInspectEnd={hideCardPreview}
            />
          ))}
          <li ref={logEndRef} className="log-end" aria-hidden="true" />
        </ol>
      </aside>
    </main>
  );
}
