# Moonlit Table Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop endless games, give full hands a use, and replace the busy table with one calm moonlit screen.

**Architecture:** Rules live in the server engine as pure functions of saved state, so existing rooms keep working without a schema bump. The engine sends the client everything it needs in the per-player view. The table gets new components with new class names, and the old rules they replace are deleted from `styles.css` instead of being overridden again.

**Tech Stack:** Plain JavaScript, React 18, Vite 5, Cloudflare Workers, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-27-moonlit-table-design.md`

## Global Constraints

- No new dependencies. No commits unless the user asks; `client/package.json` and its lockfile have the user's own edits.
- No game text under 12px. Gold only on things you can act on.
- Every new English string has a Russian translation, including chronicle lines.
- Effects respect `prefers-reduced-motion` and `data-effects="reduced"`.

## Review Focus

1. A room saved before this change has no `stardust` on its players: treat it as 0.
2. The goal drops when several keepers already meet it: exactly one wins, in turn order from the current player.
3. Offering the last card in hand, or offering twice in a turn: the first works, the second is refused.
4. Spending stardust when the turn is not in its action phase, or on someone else's turn: refused, nothing spent.
5. Choosing a stable on a phone when some rivals are scrolled off screen: every legal stable is reachable.

---

### Task 1: Rules

**Files:** Modify `shared/cards.js`, `worker/src/engine.js`, `worker/src/GameRoom.js`. Test `worker/src/engine.test.js`.

**Interfaces — produces:**
- `offerCard(g, pid, iid) -> {} | {error}`; intent `{type:'offer', iid}`
- `spendStardust(g, pid) -> {} | {error}`; intent `{type:'spendStardust'}`
- `currentRound(g) -> number`, `winThreshold(g) -> number` (now falls with the moon)
- constants `MOON_ROUND`, `MOON_STEP`, `MOON_FLOOR`, `STARDUST_MAX`, `STARDUST_COST`
- view: `players[].stardust`, `canOffer`, `canSpendStardust`, `stardust: {max, cost}`, `moon: {round, risen, risesIn, nextDropIn, nextGoal}`

- [ ] Write failing tests: Wyrm destroys once on arrival and never at turn start; goal is 7 before the moon and falls to the floor; a drop hands the win to the first qualifying keeper in turn order; offer gives 1 stardust, once per turn, no Cud; stardust caps; spend adds an action; both refused off-turn; a keeper without the field reads as 0.
- [ ] Run them and see them fail for the missing exports.
- [ ] Implement, then see them pass.

### Task 2: Bots and tuning

**Files:** Modify `worker/src/bot.js`, `worker/src/soak.js`.

- [ ] Bots offer their weakest card when the hand is 5 or more, and spend when they hold two worthwhile plays.
- [ ] `npm run soak` prints rounds (median, 90th percentile, share over 20) and stardust use.
- [ ] Try start rounds and costs side by side. Accept when games past 20 rounds are under 1% at 2, 3, 4 and 6 seats and the median moves by about a round or less.
- [ ] Balance report: no faction moves away from fair by more than it is off today plus noise.

### Task 3: Table

**Files:** Modify `Game.jsx`, `game/PlayerPanel.jsx`, `game/TurnUi.jsx`, `game/GameModals.jsx`, `game/constants.js`. Create `styles/table.css`.

- [ ] Remove the stable and player dialogs. Legal stables glow and are one tap; others dim; Cancel button and Escape back out.
- [ ] Rail: coin, timer, stardust. Scores only on nameplates, with pips. Tracker removed; a moon badge shows the goal and the next drop.
- [ ] Offering: an Offer target beside the hand; pick it, then a card.

### Task 4: Look

**Files:** `styles/table.css`, `styles.css`, `game/BattlefieldAmbience.jsx`, `game/useTableFeedback.js`, `game/Overlays.jsx`.

- [ ] One set of colour and type tokens. Panels lose their boxes. Gold only for actions.
- [ ] Moon and night tint grow with the moon phase. Effects for stopped, woken, Moonrise, win.
- [ ] Delete rules in `styles.css` whose classes no longer exist.

### Task 5: Everywhere else

- [ ] Home and lobby use the same surfaces; the two rules are explained in one line each.
- [ ] Russian strings, README rules, card inventory text for the Wyrm.

### Task 6: Verify

- [ ] Worker tests, client build, soak and balance, run in parallel.
- [ ] Play in the browser at 1440x900, 390x844 and 844x390 with 2 and 6 seats, in both languages: target a stable, offer, spend, moonrise, win.
