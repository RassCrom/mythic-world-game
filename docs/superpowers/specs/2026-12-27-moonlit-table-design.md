# Moonlit table: rules, table and look

Approved 2026-12-27.

## Why

The game is mostly played by friends joining from a link, so it should be quick
to learn, never stall, and look like one calm, magical place. Today it has three
problems:

- **Endless games.** 8.3% of two-player and 5% of four-player hard-bot games run
  past 20 rounds. Battering Wyrm (destroy a creature every turn) was on the table
  at the end of 43 of 58 such two-player games.
- **Hidden table.** Choosing a stable opens a dialog that blurs the table and
  lists names only.
- **Busy screen.** Scores appear twice, a phase tracker shows steps nobody acts
  in, and about half the text on a six-player table is under 12px.

## Goals

1. Games past 20 rounds are under 1% of hard-bot games at 2, 3, 4 and 6 seats.
   The median length stays within about one round of today's (7 to 8 rounds).
2. No blocking dialog when the answer is something visible on the table.
3. Each score shown once. No game text under 12px.
4. One visual language across home, lobby and table, in English and Russian, on
   desktop and phone.

Non-goals: new card art, new factions, new cards, accounts, matchmaking.

Anti-goals: a rule that needs a tutorial; effects that slow play down; a look
that hides the battlefield art.

## Rules

### Battering Wyrm
"When this card enters your stable, you may DESTROY a creature in another
player's stable." It no longer acts every turn or skips to the End phase.

### Moonrise
From round 10 the moon rises and the creature goal drops
by one every two rounds, down to a floor of 4. A round is one turn per seat. The
drop is checked at the start of a turn. If several keepers already meet the new
goal, the existing win order applies: turn order, starting with the current
player. The coming drop is announced so it never surprises anyone.

### Stardust
- Once per turn, in your action phase, you may discard a card from your hand for
  1 stardust. You hold at most 3.
- Spend 3 for one extra action this turn.
- Offering a card does not trigger Cud. Otherwise Llamas would get a free card
  every turn.
- Stardust is public. The starting player begins with 0 and everyone else with 1,
  which cancels the extra edge of going first.

Both rules are on for every game. The final numbers come from the simulator.

## Table

- Playing an Upgrade or Downgrade, or choosing a player, lights up the legal
  stables. Tap one. Cancel is always visible. Illegal stables dim.
- The rail holds the Draw/Pass coin, the timer and stardust. Scores live on
  nameplates only.
- The Start/Draw/Action/End tracker goes away. The status line already says what
  to do.
- Dialogs remain for lists that are not on the table: deck search, discard pile,
  yes/no, leave check, results.

## Look

- Moonlit indigo glass surfaces. No boxes over the battlefield.
- Gold means "you can act on this" and nothing else.
- Faction colour appears on card rims and portraits only.
- Large effects are kept for four moments: a card stopped, a creature waking,
  Moonrise, and a win. They respect reduced motion and the effects setting.

## Approaches considered

1. **Look and UI only.** Safest, but leaves the endless games.
2. **One card fix, a clock and one new choice (picked).** Fixes the measured
   problem and gives full hands a use, with two rules that fit in a sentence each.
3. **A larger redesign (mana costs, combat).** More depth, but it would throw
   away 189 illustrated cards' worth of balance and be harder to learn.

## Constraints

- The server engine stays authoritative; the client only sends intents.
- Saved rooms from before this change must still load or be discarded cleanly.
- Bots must use both rules through the same view a human gets.
- Faction decks stay balanced per card type (an existing test checks this).

## Left to the builder

Exact Moonrise and Stardust numbers, animation timings, and how the existing
stylesheet layers are replaced.
