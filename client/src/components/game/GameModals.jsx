import React from 'react';
import CardView, { FactionGlyph } from '../CardView.jsx';
import { FACTIONS } from '../../../../shared/cards.js';
import { sfx } from '../../sound.js';
import { useI18n } from '../../i18n/index.jsx';
import { Modal } from './Overlays.jsx';

// The windows that cover the table, kept for things that are not on it: cards in
// a deck or the discard pile, the leave check, and the result.
export default function GameModals({
  view, myPrompt, send, onLeave, skipPrompt,
  showDiscard, setShowDiscard, confirmLeave, setConfirmLeave, onInspect, onInspectEnd,
}) {
  const { t, text } = useI18n();
  const host = view.players.find((p) => p.isHost);
  // Final table for the result screen: winners first (the whole faction in
  // Faction War), then everyone else by creatures.
  const winners = new Set(view.winner ? (view.winner.sharedWith || [view.winner.id]) : []);
  const standings = view.winner
    ? [...view.players].sort((a, b) => (
      (b.id === view.winner.id) - (a.id === view.winner.id) ||
      winners.has(b.id) - winners.has(a.id) ||
      b.creatures - a.creatures
    ))
    : [];

  return (
    <>
      {myPrompt && myPrompt.kind === 'pickList' && (
        <Modal title={text(myPrompt.title)} wide>
          <div className="card-grid">
            {myPrompt.candidates.map((c) => (
              <CardView
                key={c.iid}
                defId={c.defId}
                small
                onClick={() => { sfx.click(); send({ type: 'choose', value: c.iid }); }}
                onInspect={onInspect}
                onInspectEnd={onInspectEnd}
                touchInspectFirst
                glow="pick"
              />
            ))}
          </div>
          {myPrompt.canSkip && <button className="btn btn-ghost" onClick={skipPrompt}>{t('Take nothing')}</button>}
        </Modal>
      )}

      {showDiscard && (
        <Modal title={t('Discard pile ({count})', { count: view.discard.length })} onClose={() => setShowDiscard(false)} wide>
          {view.discard.length ? (
            <div className="card-grid">
              {[...view.discard].reverse().map((c) => (
                <CardView key={c.iid} defId={c.defId} small onInspect={onInspect} onInspectEnd={onInspectEnd} />
              ))}
            </div>
          ) : <p className="muted-text">{t('Nothing here yet.')}</p>}
        </Modal>
      )}

      {confirmLeave && !view.winner && (
        <Modal title={t('Leave the game?')} onClose={() => setConfirmLeave(false)}>
          <p className="modal-text">{t('Your seat is kept. To come back, join room {code} from this browser.', { code: view.code })}</p>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => { sfx.click(); setConfirmLeave(false); }}>{t('Keep playing')}</button>
            <button className="btn" onClick={() => { setConfirmLeave(false); onLeave(); }}>{t('Leave the game')}</button>
          </div>
        </Modal>
      )}

      {view.winner && (
        <Modal title={view.winner.youWon ? t('Victory!') : t('Defeat…')} className={`modal-result ${view.winner.youWon ? 'is-won' : ''}`}>
          <div className={`win-banner faction-${view.winner.faction || 'dragon'}`} aria-hidden="true">
            <FactionGlyph faction={view.winner.faction} />
          </div>
          <p className="win-text">{text(view.winner.reason)}</p>
          {view.settings?.factionWar && view.winner.faction && (
            <p className="win-sub">{t('The {faction} share the victory.', { faction: t(FACTIONS[view.winner.faction].name) })}</p>
          )}
          <ol className="win-standings" aria-label={t('Final standings')}>
            {standings.map((p) => (
              <li key={p.id} className={`${winners.has(p.id) ? 'is-winner' : ''} ${p.id === view.you ? 'is-you' : ''}`}>
                <span className={`lobby-faction faction-${p.faction}`} aria-hidden="true"><FactionGlyph faction={p.faction} /></span>
                <span className="win-standings-name">{p.name}{p.id === view.you ? t(' (you)') : ''}</span>
                <span className="win-standings-score">{p.creatures}/{view.winThreshold}</span>
              </li>
            ))}
          </ol>
          <div className="modal-actions">
            {view.youAreHost && (
              <button className="btn btn-primary" onClick={() => { sfx.click(); send({ type: 'restart' }); }}>{t('Rematch')}</button>
            )}
            <button className="btn" onClick={onLeave}>{t('Leave room')}</button>
          </div>
          {!view.youAreHost && host && (
            <p className="win-wait">{t('Stay for a rematch — {name} can start one.', { name: host.name })}</p>
          )}
        </Modal>
      )}
    </>
  );
}
