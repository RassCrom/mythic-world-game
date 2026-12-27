import React from 'react';
import CardView from '../CardView.jsx';
import { BABY_IDS, FACTIONS } from '../../../../shared/cards.js';
import { sfx } from '../../sound.js';
import { useI18n } from '../../i18n/index.jsx';

export function Piles({ view, me, onOpenDiscard, onInspect, onInspectEnd }) {
  const { t } = useI18n();
  // Faction decks: you draw from your faction's pile; rivals' pile sizes are public.
  const own = view.settings?.deckMode === 'faction' && FACTIONS[me?.faction] ? me.faction : null;
  const deckTitle = own
    ? [
      t('Your {faction} pile — {count} cards', { faction: t(FACTIONS[own].creature), count: view.deckCount }),
      ...Object.entries(view.pileCounts || {})
        .filter(([f]) => f !== own && FACTIONS[f])
        .map(([f, count]) => t('{faction} pile: {count}', { faction: t(FACTIONS[f].creature), count })),
    ].join(' · ')
    : t('Draw pile — {count} cards', { count: view.deckCount });
  const top = view.discard[view.discard.length - 1];

  return (
    <section className="tbl-piles" aria-label={t('Table')}>
      <figure className="heap heap-deck" data-zone="deck" title={deckTitle}>
        <CardView faceDown small backFaction={own || 'neutral'} title={deckTitle} />
        <figcaption>{t('Deck')} <b>{view.deckCount}</b>{view.reshuffles > 0 && <small>{t('{count}/2 reshuffles', { count: view.reshuffles })}</small>}</figcaption>
      </figure>
      <figure className="heap" data-zone="pile">
        {top ? (
          <CardView
            iid={top.iid}
            defId={top.defId}
            small
            onClick={onOpenDiscard}
            onInspect={onInspect}
            onInspectEnd={onInspectEnd}
            actionLabel={t('Open discard pile')}
          />
        ) : <span className="card card-sm heap-empty" aria-hidden="true" />}
        <figcaption>{t('Discard')} <b>{view.discard.length}</b></figcaption>
      </figure>
      <figure className="heap heap-nest" data-zone="nest" title={t('The Nest — {count} Babies', { count: view.nestCount })}>
        <CardView defId={BABY_IDS[me?.faction] || 'baby_dragon'} small onInspect={onInspect} onInspectEnd={onInspectEnd} />
        <figcaption>{t('The Nest')} <b>{view.nestCount}</b></figcaption>
      </figure>
    </section>
  );
}

// The middle of the table: the card being played, any answers to it, and the
// buttons for the choice in front of you. The table behind stays in view.
export function Focus({ view, played, myPrompt, pending, selected, send, onSkip, onCancel, onConfirm, onInspect, onInspectEnd, children }) {
  const { t, text } = useI18n();

  if (myPrompt?.kind === 'yesno') {
    const answer = (value) => { sfx.click(); send({ type: 'choose', value }); };
    return (
      <section className="tbl-focus">
        <div className="ask" role="group" aria-label={text(myPrompt.title)}>
          <p>{text(myPrompt.title)}</p>
          <button type="button" className="btn btn-act" onClick={() => answer(true)}>{t('Yes')}</button>
          <button type="button" className="btn" onClick={() => answer(false)}>{t('No')}</button>
        </div>
      </section>
    );
  }

  const many = myPrompt?.kind === 'pickHand' && (myPrompt.n || 1) > 1;
  const buttons = [
    pending && <button key="cancel" type="button" className="btn" onClick={onCancel}>{t('Cancel')}</button>,
    many && (
      <button key="confirm" type="button" className="btn btn-act" disabled={selected.length !== myPrompt.n} onClick={onConfirm}>
        {t('Confirm ({selected}/{total})', { selected: selected.length, total: myPrompt.n })}
      </button>
    ),
    myPrompt?.canSkip && myPrompt.kind !== 'pickList' && (
      <button key="skip" type="button" className="btn" onClick={onSkip}>{t('Skip')}</button>
    ),
  ].filter(Boolean);

  return (
    <section className="tbl-focus">
      {view.chain.length > 0 ? (
        <div className="chain-cards" data-zone="chain" aria-label={t('Cards being played')}>
          {view.chain.map((e, i) => (
            <figure key={e.iid} className={i > 0 ? 'is-answer' : ''}>
              <CardView iid={e.iid} defId={e.defId} small onInspect={onInspect} onInspectEnd={onInspectEnd} />
              <figcaption>{e.playerName}{e.targetName ? ` → ${e.targetName}` : ''}{e.uncounterable ? t(' · unstoppable') : ''}</figcaption>
            </figure>
          ))}
        </div>
      ) : played && !buttons.length ? (
        <figure key={played.n} className="just-played" role="status">
          <CardView defId={played.defId} small />
          <figcaption>
            {t('{name} played', { name: played.playerName })}
            {played.targetName && <> {t("on {name}'s stable", { name: played.targetName })}</>}
          </figcaption>
        </figure>
      ) : null}
      {(buttons.length > 0 || children) && <div className="focus-buttons">{buttons}{children}</div>}
    </section>
  );
}
