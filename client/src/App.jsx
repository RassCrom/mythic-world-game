import React, { useCallback, useEffect, useRef, useState } from 'react';
import Home from './components/Home.jsx';
import Lobby from './components/Lobby.jsx';
import Game from './components/Game.jsx';
import CardCodex, { CodexIcon } from './components/CardCodex.jsx';
import CardStudio from './studio/CardStudio.jsx';
import { Connection, createRoom, roomInfo, getToken } from './net.js';
import { sfx } from './sound.js';
import { useI18n } from './i18n/index.jsx';

const EMBER_INDICES = Array.from({ length: 14 }, (_, index) => index);

// An invite link is the site URL with ?room=CODE. Read it once and drop it from
// the address bar, so a refresh after joining does not offer the code again.
function readInviteCode() {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const code = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (params.has('room')) {
    params.delete('room');
    const qs = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
  }
  return code.length >= 4 ? code : '';
}

function checkStudioMode() {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'studio' || window.location.hash === '#studio';
}

export default function App() {
  const { t, text } = useI18n();
  const [studioMode, setStudioMode] = useState(checkStudioMode);
  const [view, setView] = useState(null); // authoritative state from the server
  const [status, setStatus] = useState('idle'); // idle|connecting|reconnecting|open|closed
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [codexFaction, setCodexFaction] = useState(null); // opens the codex filtered to one faction
  const browseFactionDeck = (faction) => { setCodexFaction(faction); setCodexOpen(true); };
  const [inviteCode] = useState(readInviteCode);
  const connRef = useRef(null);
  const toastTimer = useRef(null);
  // Quick game: once the new room's lobby arrives, add one bot, then start.
  // null | 'addBot' (send it) | 'waitBot' (sent, waiting for the seat to fill)
  const quickStartRef = useRef(null);

  const handleState = useCallback((state) => {
    setView(state);
    const step = quickStartRef.current;
    if (!step) return;
    if (state.status !== 'lobby' || !state.youAreHost) {
      quickStartRef.current = null;
      return;
    }
    if (state.players.length >= 2) {
      quickStartRef.current = null;
      connRef.current?.send({ type: 'start' });
    } else if (step === 'addBot') {
      quickStartRef.current = 'waitBot';
      connRef.current?.send({ type: 'addBot', difficulty: 'medium' });
    }
  }, []);

  const showToast = useCallback((msg, isError = true) => {
    setToast({ msg, isError });
    if (isError) sfx.error();
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const leave = useCallback(() => {
    quickStartRef.current = null;
    connRef.current?.close();
    connRef.current = null;
    localStorage.removeItem('ud_room');
    setView(null);
    setStatus('idle');
  }, []);

  const connectToRoom = useCallback(async (code, name) => {
    code = code.trim().toUpperCase();
    const info = await roomInfo(code);
    if (!info.exists) throw new Error(`Room ${code} was not found.`);

    localStorage.setItem('ud_name', name);
    localStorage.setItem('ud_room', code);
    connRef.current?.close();
    connRef.current = new Connection({
      code,
      name,
      token: getToken(),
      handlers: {
        onState: handleState,
        onStatus: setStatus,
        onError: (msg, fatal) => {
          showToast(msg);
          if (fatal) leave();
        },
      },
    });
    return true;
  }, [handleState, leave, showToast]);

  const runBusy = useCallback(async (operation, fallbackMessage) => {
    setBusy(true);
    try {
      return await operation();
    } catch (e) {
      showToast(e.message || fallbackMessage);
      return false;
    } finally {
      setBusy(false);
    }
  }, [showToast]);

  const joinRoom = useCallback((code, name) => (
    runBusy(() => connectToRoom(code, name), 'Connection failed.')
  ), [connectToRoom, runBusy]);

  const create = useCallback((name, factionId) => (
    runBusy(async () => {
      const { code } = await createRoom(factionId);
      return connectToRoom(code, name);
    }, 'Could not create a room.')
  ), [connectToRoom, runBusy]);

  const quickGame = useCallback((name) => (
    runBusy(async () => {
      const { code } = await createRoom();
      quickStartRef.current = 'addBot';
      return connectToRoom(code, name);
    }, 'Could not create a room.')
  ), [connectToRoom, runBusy]);

  // Auto-rejoin after a refresh: same room code + player token = same seat.
  // An invite link wins over the last room: the home screen offers to join it.
  useEffect(() => {
    if (inviteCode) return;
    const code = localStorage.getItem('ud_room');
    const name = localStorage.getItem('ud_name');
    if (code && name) joinRoom(code, name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    clearTimeout(toastTimer.current);
    connRef.current?.close();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setStudioMode(checkStudioMode());
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  const openStudio = useCallback(() => {
    window.location.hash = 'studio';
    setStudioMode(true);
  }, []);

  const closeStudio = useCallback(() => {
    // Clean hash
    if (window.location.hash === '#studio') {
      window.location.hash = '';
    }
    // Clean query param
    const params = new URLSearchParams(window.location.search);
    if (params.has('mode')) {
      params.delete('mode');
      const qs = params.toString();
      window.history.replaceState(null, '', window.location.pathname + (qs ? '?' + qs : ''));
    }
    setStudioMode(false);
  }, []);

  const send = useCallback((msg) => connRef.current?.send(msg), []);

  if (studioMode) {
    return <CardStudio onExitToGame={closeStudio} />;
  }

  let screen;
  if (!view) {
    screen = (
      <Home
        onCreate={create}
        onJoin={joinRoom}
        onQuickGame={quickGame}
        inviteCode={inviteCode}
        busy={busy || status === 'connecting'}
        onOpenStudio={openStudio}
      />
    );
  } else if (view.status === 'lobby') {
    screen = <Lobby view={view} send={send} onLeave={leave} showToast={showToast} onBrowseDeck={browseFactionDeck} />;
  } else {
    screen = <Game view={view} send={send} onLeave={leave} onOpenCodex={() => { setCodexFaction(null); setCodexOpen(true); }} />;
  }

  return (
    <div className="app">
      <div className="embers" aria-hidden="true">
        {EMBER_INDICES.map((index) => <span key={index} className="ember" style={{ '--i': index }} />)}
      </div>
      {screen}
      {/* In a game the codex lives in the top bar instead of floating over the table. */}
      {(!view || view.status === 'lobby') && <button className="codex-fab" type="button" onClick={() => { setCodexFaction(null); setCodexOpen(true); }}>
        <CodexIcon />
        {/* <span>{t('Card Codex')}</span> */}
      </button>}
      <CardCodex open={codexOpen} initialFaction={codexFaction} onClose={() => setCodexOpen(false)} />
      {status === 'reconnecting' && view && (
        <div className="reconnect-banner" role="status">{t('Connection lost — reconnecting…')}</div>
      )}
      {toast && (
        <div className={`toast ${toast.isError ? 'toast-error' : ''}`} role="alert">{text(toast.msg)}</div>
      )}
    </div>
  );
}
