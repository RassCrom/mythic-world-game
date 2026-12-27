import React, { useState } from 'react';
import { sfx } from '../sound.js';
import { useI18n } from '../i18n/index.jsx';
import { FACTIONS, FACTION_IDS, DEFS, MAX_KEEPERS_PER_FACTION, buildDeckList } from '../../../shared/cards.js';
import { FactionGlyph } from './CardView.jsx';
import { FACTION_LORE } from '../../../shared/lore.js';
import { FactionLoreCard } from './LorePanel.jsx';
import SceneVideo from './SceneVideo.jsx';
import { MoonGlyph, StarGlyph } from './game/glyphs.jsx';
import { HOLLOW_POSTER, HOLLOW_VIDEO } from '../preferences.js';

// How many cards each faction brings to its own draw pile (faction decks).
const FACTION_DECK_SIZE = Object.fromEntries(FACTION_IDS.map((f) => [f, buildDeckList().filter((id) => DEFS[id].faction === f).length]));

export default function Lobby({ view, send, onLeave, showToast, onBrowseDeck }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(null); // null | 'code' | 'link'
  const [difficulty, setDifficulty] = useState('medium');
  const [botFaction, setBotFaction] = useState('auto');
  const canStart = view.youAreHost && view.players.length >= 2;
  const roomFull = view.players.length >= 8;
  const me = view.players.find((p) => p.id === view.you);
  const deckMode = view.settings?.deckMode || 'faction';
  const counts = Object.fromEntries(FACTION_IDS.map((f) => [f, view.players.filter((p) => p.faction === f).length]));

  // Friends at the same table read the code aloud; friends elsewhere get a
  // link that opens the join form with the code already filled in.
  const inviteLink = `${window.location.origin}${window.location.pathname}?room=${view.code}`;
  const copy = async (what) => {
    try {
      await navigator.clipboard.writeText(what === 'link' ? inviteLink : view.code);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      showToast(t('Copy failed — the code is {code}', { code: view.code }), true);
    }
  };
  const addBot = () => {
    sfx.click();
    send({ type: 'addBot', difficulty, faction: botFaction === 'auto' ? undefined : botFaction });
  };
  const rulesSummary = [
    deckMode === 'faction' ? t('Faction decks') : t('Shared deck'),
    view.settings?.factionWar ? t('Faction War on') : t('Faction War off'),
  ].join(' · ');

  const pickFaction = (faction) => {
    if (me?.faction === faction) return;
    sfx.click();
    send({ type: 'setFaction', faction });
  };

  return (
    <main className="lobby">
      <SceneVideo sources={HOLLOW_VIDEO} poster={HOLLOW_POSTER.large} posterSmall={HOLLOW_POSTER.small} />
      <div className="moon-sky" aria-hidden="true"><span className="moon-disc" /></div>
      <div className="lobby-card">
        <div className="lobby-choose">
        <h1 className="lobby-title">{t('The Roost')}</h1>
        <p className="lobby-sub">{t('Pick a side, gather your players, then let the sparks fly.')}</p>

        <div className="room-share">
          <button className="room-code" onClick={() => copy('code')} title={t('Copy room code')}>
            <span className="room-code-label">{t('Room code')}</span>
            <span className="room-code-value">{view.code}</span>
            <span className="room-code-copy">{copied === 'code' ? t('Copied!') : t('Tap to copy')}</span>
          </button>
          <button type="button" className="btn btn-sm room-link" onClick={() => { sfx.click(); copy('link'); }}>
            {copied === 'link' ? t('Link copied!') : t('Copy invite link')}
          </button>
        </div>

        <section className="faction-pick" aria-label={t('Choose your faction')}>
          {FACTION_IDS.map((id) => {
            const f = FACTIONS[id];
            const active = me?.faction === id;
            const full = deckMode === 'faction' && !active && counts[id] >= MAX_KEEPERS_PER_FACTION;
            return (
              <button
                key={id}
                type="button"
                className={`faction-option faction-${id} ${active ? 'is-active' : ''} ${full ? 'is-full' : ''}`}
                onClick={() => pickFaction(id)}
                aria-pressed={active}
                disabled={full}
                title={full ? t('Full — a faction deck feeds at most {count} keepers', { count: MAX_KEEPERS_PER_FACTION }) : t(f.blurb)}
              >
                <span className="faction-emblem"><FactionGlyph faction={id} /></span>
                <span className="faction-copy">
                  <strong>{t(f.name)}</strong>
                  <span className="faction-motto">“{t(FACTION_LORE[id].motto)}”</span>
                  <em>{t(f.passiveName)}: {t(f.passive)}</em>
                </span>
                <span className="faction-count">{deckMode === 'faction' ? `${counts[id]}/${MAX_KEEPERS_PER_FACTION}` : counts[id]}</span>
              </button>
            );
          })}
        </section>

        {me?.faction && (
          <p className="lobby-rule lobby-deck-note">
            {deckMode === 'faction'
              ? t('You will draw only {faction} cards — a deck of {count}.', { faction: t(FACTIONS[me.faction].name), count: FACTION_DECK_SIZE[me.faction] })
              : t('Shared deck: everyone draws from one mixed pile of every faction.')}
            {deckMode === 'faction' && onBrowseDeck && (
              <>
                {' '}
                <button type="button" className="link-button" onClick={() => { sfx.click(); onBrowseDeck(me.faction); }}>
                  {t('Browse your deck')}
                </button>
              </>
            )}
          </p>
        )}

        {me?.faction && (
          <details className="lobby-lore">
            <summary>{t('Read the legend')}</summary>
            <FactionLoreCard faction={me.faction} showPassive />
          </details>
        )}

        {view.moonRule && <ul className="lobby-nights" aria-label={t('Table rules')}>
          <li><MoonGlyph lit={0.4} /><span><b>{t('Moonrise')}</b> {t('From round {round} the goal drops by one creature every {step} rounds.', { round: view.moonRule.round, step: view.moonRule.step })}</span></li>
          <li><StarGlyph /><span><b>{t('Stardust')}</b> {t('Once a turn, discard a card for 1 stardust. {cost} stardust buys an extra action.', { cost: view.stardust.cost })}</span></li>
        </ul>}
        </div>

        <div className="lobby-party">
        <ul className="lobby-players" aria-label={t('Players in the room')}>
          {view.players.map((p) => (
            <li key={p.id} className={`${p.connected ? '' : 'player-away'} row-${p.faction}`}>
              <span className={`dot ${p.connected ? 'dot-on' : 'dot-off'}`} aria-hidden="true" />
              <span className={`lobby-faction faction-${p.faction}`} title={t(FACTIONS[p.faction]?.name || '')}><FactionGlyph faction={p.faction} /></span>
              <span className="lobby-player-name">{p.name}{p.id === view.you ? t(' (you)') : ''}</span>
              {p.isHost && <span className="badge badge-host">{t('Host')}</span>}
              {p.isBot && <span className="badge badge-bot">{t('Bot')} · {t(p.difficulty.charAt(0).toUpperCase() + p.difficulty.slice(1))}</span>}
              {p.isBot && view.youAreHost && (
                <button
                  className="btn btn-ghost btn-sm bot-remove"
                  aria-label={t('Remove {name}', { name: p.name })}
                  onClick={() => { sfx.click(); send({ type: 'removeBot', playerId: p.id }); }}
                >
                  <svg viewBox="0 0 24 24" className="glyph" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
                </button>
              )}
            </li>
          ))}
          {Array.from({ length: Math.max(0, 2 - view.players.length) }, (_, i) => (
            <li key={'empty' + i} className="player-empty">
              <span>{t('Waiting for a challenger…')}</span>
              {view.youAreHost && !roomFull && (
                <button type="button" className="btn btn-sm player-empty-bot" onClick={addBot}>{t('Add a bot')}</button>
              )}
            </li>
          ))}
        </ul>

        {view.youAreHost && (
          <>
            <div className="bot-row">
              <label className="field bot-field">
                <span>{t('Bot difficulty')}</span>
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="easy">{t('Easy')}</option>
                  <option value="medium">{t('Medium')}</option>
                  <option value="hard">{t('Hard')}</option>
                </select>
              </label>
              <label className="field bot-field">
                <span>{t('Bot faction')}</span>
                <select value={botFaction} onChange={(e) => setBotFaction(e.target.value)}>
                  <option value="auto">{t('Balance the table')}</option>
                  {FACTION_IDS.map((id) => <option key={id} value={id}>{t(FACTIONS[id].name)}</option>)}
                </select>
              </label>
              <button
                className="btn"
                disabled={roomFull}
                onClick={addBot}
              >
                {roomFull ? t('Room full') : t('Add a bot')}
              </button>
            </div>

            {/* The defaults suit most tables, so the rules stay folded away. */}
            <details className="lobby-rules">
              <summary>
                <strong>{t('Table rules')}</strong>
                <span>{rulesSummary}</span>
              </summary>
              <label className="field bot-field deck-mode">
                <span>{t('Draw pile')}</span>
                <select
                  value={deckMode}
                  onChange={(e) => { sfx.click(); send({ type: 'setSettings', settings: { deckMode: e.target.value } }); }}
                >
                  <option value="faction">{t('Faction decks — draw only your own faction’s cards')}</option>
                  <option value="shared">{t('Shared deck (classic) — one mixed pile of every faction')}</option>
                </select>
              </label>

              <label className="toggle-row">
                <input
                  type="checkbox"
                  checked={!!view.settings?.factionWar}
                  onChange={(e) => { sfx.click(); send({ type: 'setSettings', settings: { factionWar: e.target.checked } }); }}
                />
                <span>
                  <strong>{t('Faction War')}</strong>
                  <small>{t('When anyone wins, their whole faction shares the victory.')}</small>
                </span>
              </label>
            </details>
          </>
        )}
        {!view.youAreHost && view.settings?.factionWar && (
          <p className="lobby-rule">{t('Faction War is on: a win is shared by the whole faction.')}</p>
        )}

        {view.youAreHost ? (
          <button
            className="btn btn-primary btn-lg"
            disabled={!canStart}
            onClick={() => { sfx.click(); send({ type: 'start' }); }}
          >
            {canStart ? t('Start the game') : t('Need at least 2 players')}
          </button>
        ) : (
          <p className="lobby-wait">{t('Waiting for the host to start… ({count}/8 seats filled)', { count: view.players.length })}</p>
        )}

        <button className="btn btn-ghost" onClick={onLeave}>{t('Leave room')}</button>
        </div>
      </div>
    </main>
  );
}
