import React, { useEffect, useState } from 'react';
import CardView from '../CardView.jsx';
import { DEFS } from '../../../../shared/cards.js';
import { useI18n } from '../../i18n/index.jsx';

const CREATURES = ['baby', 'basic', 'magical'];

// Your hand, fanned along the bottom edge. `actionFor(card)` says what tapping
// a card does right now ('play' | 'stop' | 'pick' | 'offer') or null for reading.
export default function Hand({ cards, faction, actionFor, onAct, selected, dimOthers, idle, onInspect, onInspectEnd }) {
  const { t, card } = useI18n();
  const [popped, setPopped] = useState(null);

  // A card leaving or entering the hand invalidates whichever card was lifted.
  const handKey = cards.map((c) => c.iid).join(',');
  useEffect(() => { setPopped(null); }, [handKey]);

  const VERB = { play: 'Play', stop: 'Play', pick: 'Choose', offer: 'Offer' };

  return (
    <section className={`tbl-hand ${idle ? 'is-idle' : ''}`} aria-label={t('Your hand')}>
      <div
        className="hand-fan"
        data-zone="hand"
        role="group"
        aria-label={t('Your hand, {count} cards', { count: cards.length })}
        style={{ '--n': Math.max(1, cards.length) }}
      >
        {cards.map((c, i) => {
          const def = DEFS[c.defId];
          const action = actionFor(c);
          const verb = action ? t(VERB[action]) : undefined;
          // A rival creature enters your stable wild, so say so before it is played.
          const wild = CREATURES.includes(def?.type) && !!def.faction && def.faction !== 'neutral' && !!faction && def.faction !== faction;
          return (
            <div
              key={c.iid}
              className={`hand-slot ${popped === c.iid ? 'is-popped' : ''} ${action ? 'is-live' : ''}`}
              style={{ '--k': i - (cards.length - 1) / 2, zIndex: i + 1 }}
              title={wild ? t('Rival creature — it joins your stable wild: it counts toward your goal, but its ability stays asleep') : undefined}
            >
              {wild && <span className="hand-tag" aria-hidden="true">{t('Wild')}</span>}
              <CardView
                iid={c.iid}
                defId={c.defId}
                small
                glow={action === 'stop' ? 'stop' : action ? 'pick' : null}
                dimmed={dimOthers && !action}
                selected={selected.includes(c.iid)}
                onClick={action ? () => onAct(c.iid, action) : undefined}
                onInspect={(id, event) => { setPopped(c.iid); onInspect(id, event); }}
                onInspectEnd={(id) => { setPopped((cur) => (cur === c.iid ? null : cur)); onInspectEnd(id); }}
                touchInspectFirst={!!action}
                actionVerb={verb}
                actionLabel={action ? `${verb} ${card(c.defId).name}` : t('Read {card}', { card: card(c.defId).name })}
              />
            </div>
          );
        })}
        {cards.length === 0 && <p className="hand-empty">{t('Your claws are empty.')}</p>}
      </div>
    </section>
  );
}
