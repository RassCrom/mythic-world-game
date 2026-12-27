import React, { useEffect, useRef, useState } from 'react';
import { FactionGlyph } from '../CardView.jsx';
import { useI18n } from '../../i18n/index.jsx';
import Seat from './Seat.jsx';

// Every rival across the top. On a wide screen they share the row; on a phone
// held upright they become a strip you swipe, with one tab per rival so that
// nobody is ever hidden, and the strip jumps to the first card you may pick.
export default function Rivals({ players, stables, onPick, seatProps }) {
  const { t } = useI18n();
  const strip = useRef(null);
  const seats = useRef(new Map());
  const [shown, setShown] = useState(0);
  const { candidates } = seatProps;
  const wanted = (p) => stables.has(p.id) || p.stable.some((c) => candidates.has(c.iid));

  const jumpTo = (id, smooth = true) => {
    const box = strip.current;
    const seat = seats.current.get(id);
    if (!box || !seat || box.scrollWidth <= box.clientWidth + 4) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left: seat.offsetLeft - (box.clientWidth - seat.offsetWidth) / 2, behavior: smooth && !calm ? 'smooth' : 'auto' });
  };

  const pickKey = [...candidates].join(',');
  useEffect(() => {
    if (!pickKey) return;
    const first = players.find((p) => p.stable.some((c) => candidates.has(c.iid)));
    if (first) jumpTo(first.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickKey]);

  const onScroll = () => {
    const box = strip.current;
    const middle = box.scrollLeft + box.clientWidth / 2;
    const nearest = players.reduce((best, p, i) => {
      const seat = seats.current.get(p.id);
      const gap = seat ? Math.abs(seat.offsetLeft + seat.offsetWidth / 2 - middle) : Infinity;
      return gap < best.gap ? { i, gap } : best;
    }, { i: 0, gap: Infinity });
    setShown(nearest.i);
  };

  return (
    <section className="tbl-rivals" aria-label={t('Opponents')} style={{ '--rivals': players.length }}>
      <div className="rival-strip" ref={strip} onScroll={onScroll}>
        {players.map((p) => (
          <Seat
            key={p.id}
            player={p}
            seatRef={(el) => { if (el) seats.current.set(p.id, el); else seats.current.delete(p.id); }}
            crowded={players.length > 3}
            pickable={stables.has(p.id)}
            onPick={() => onPick(p.id)}
            {...seatProps}
          />
        ))}
      </div>
      {players.length > 1 && (
        <nav className="rival-tabs" aria-label={t('Opponents')}>
          {players.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={`seat-${p.faction} ${i === shown ? 'is-shown' : ''} ${wanted(p) ? 'is-wanted' : ''} ${seatProps.view.turn?.playerId === p.id ? 'is-turn' : ''}`}
              aria-label={p.name}
              onClick={() => jumpTo(p.id)}
            >
              <FactionGlyph faction={p.faction} />
            </button>
          ))}
        </nav>
      )}
    </section>
  );
}
