import React from 'react';

const LOWEST_GOAL = 4;

// The sky behind the table. The moon waits under the horizon, shows its rim in
// the last rounds before moonrise, then climbs and brightens with every drop.
export default function MoonSky({ moon }) {
  if (!moon) return null;
  const near = Math.max(0, 1 - (moon.nextDropIn ?? 0) / 3);
  const dropsLeft = moon.nextGoal === null ? 0 : moon.nextGoal - LOWEST_GOAL + 1;
  const height = moon.risen ? 1 - dropsLeft * 0.25 : near * 0.15;
  return (
    <div className={`moon-sky ${moon.risen ? 'is-risen' : ''}`} style={{ '--moon': height.toFixed(2) }} aria-hidden="true">
      <span className="moon-disc" />
    </div>
  );
}
