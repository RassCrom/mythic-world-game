import React from 'react';
import CardView, { FactionGlyph } from '../CardView.jsx';
import { FACTIONS } from '../../../../shared/cards.js';
import { useI18n } from '../../i18n/index.jsx';
import { BAD_MODS, MOD_BADGES } from './constants.js';
import { CardsGlyph, StarGlyph } from './glyphs.jsx';

// A crowded table gives each rival a narrow column, so long stables break into
// two rows there instead of shrinking to slivers.
const ROW_LIMIT = 5;

function splitRows(cards, twoRows) {
  if (!twoRows || cards.length <= ROW_LIMIT) return [cards];
  const half = Math.ceil(cards.length / 2);
  return [cards.slice(0, half), cards.slice(half)];
}

// One keeper at the table: a nameplate with the only copy of their score, and
// their stable. The same component draws rivals and you.
export default function Seat({
  player, view, isMe, crowded, pickable, picking, onPick, onCardPick, candidates, onInspect, onInspectEnd, seatRef,
}) {
  const { t } = useI18n();
  const isTurn = view.turn?.playerId === player.id;
  const faction = FACTIONS[player.faction] ? player.faction : 'dragon';
  const mods = player.mods.filter((mod) => MOD_BADGES[mod]);
  const close = view.winThreshold - player.creatures === 1;
  // Scrying Orb puts this hand in every viewer's `view.hands`; ours is already
  // on the table in front of us.
  const revealed = !isMe ? view.hands?.[player.id] : null;
  const rows = splitRows(player.stable, crowded);
  const perRow = Math.max(1, ...rows.map((row) => row.length));
  const label = `${player.name}${isMe ? t(' (you)') : ''}`;

  return (
    <article
      ref={seatRef}
      className={[
        'seat',
        `seat-${faction}`,
        isMe ? 'is-me' : '',
        isTurn ? 'is-turn' : '',
        close ? 'is-close' : '',
        pickable ? 'is-pickable' : '',
        picking && !pickable ? 'is-barred' : '',
        !player.connected ? 'is-away' : '',
      ].filter(Boolean).join(' ')}
      data-zone={isMe ? 'stable:me' : `stable:${player.id}`}
      aria-label={label}
    >
      <header className="seat-plate">
        <span className="seat-face" title={t(FACTIONS[faction].name)} aria-hidden="true">
          <FactionGlyph faction={faction} />
        </span>
        <span className="seat-id">
          <span className="seat-name">{label}</span>
          <span className="seat-chips">
            {!isMe && (
              <span className="seat-chip" title={t('{count} cards in hand', { count: player.handCount })}>
                <CardsGlyph />{player.handCount}
              </span>
            )}
            {!isMe && player.stardust > 0 && (
              <span className="seat-chip" title={t('Stardust: {count}', { count: player.stardust })}>
                <StarGlyph />{player.stardust}
              </span>
            )}
            {!player.connected && <span className="seat-chip is-bad">{t('Away')}</span>}
          </span>
        </span>
        <span
          className="seat-score"
          role="img"
          aria-label={t('{name}: {count} of {goal} creatures', { name: label, count: player.creatures, goal: view.winThreshold })}
          title={close ? t('One creature from winning') : t('Creatures / goal')}
        >
          <b>{player.creatures}</b><i>/{view.winThreshold}</i>
        </span>
      </header>

      {mods.length > 0 && (
        <ul className="seat-mods">
          {mods.map((mod) => (
            <li key={mod} className={BAD_MODS.has(mod) ? 'is-bad' : ''} title={t(MOD_BADGES[mod][1])}>{t(MOD_BADGES[mod][0])}</li>
          ))}
        </ul>
      )}

      <div className="seat-stable" style={{ '--rows': rows.length, '--per': perRow }}>
        {rows.map((row, index) => (
          <div className="seat-row" key={index}>
            {row.map((stableCard) => {
              const candidate = candidates.has(stableCard.iid);
              return (
                <CardView
                  key={stableCard.iid}
                  iid={stableCard.iid}
                  defId={stableCard.defId}
                  mini
                  toad={stableCard.toad}
                  wild={stableCard.wild}
                  tamed={stableCard.tamed}
                  suppressed={stableCard.suppressed}
                  glow={candidate ? 'pick' : null}
                  dimmed={candidates.size > 0 && !candidate}
                  onClick={candidate ? () => onCardPick(stableCard.iid) : undefined}
                  onInspect={onInspect}
                  onInspectEnd={onInspectEnd}
                />
              );
            })}
          </div>
        ))}
        {player.stable.length === 0 && <span className="seat-empty">{t('Empty stable')}</span>}
      </div>

      {revealed?.length > 0 && (
        <div className="seat-revealed" aria-label={t('Hand revealed by Scrying Orb')} title={t('Hand revealed by Scrying Orb')}>
          {revealed.map((c) => (
            <CardView key={c.iid} defId={c.defId} mini onInspect={onInspect} onInspectEnd={onInspectEnd} />
          ))}
        </div>
      )}

      {pickable && (
        <button type="button" className="seat-target" onClick={onPick} aria-label={t("Choose {name}'s stable", { name: label })}>
          <span aria-hidden="true">{t('Choose')}</span>
        </button>
      )}
    </article>
  );
}
