import { DEFS, FACTIONS } from '../../../../shared/cards.js';
import { PHASE_LABEL } from './constants.js';

const SHOUT = { unicorn: 'Neigh!', llama: 'Spit!', dragon: 'Roar!' };

// The line at the top answers two questions, in this order: whose move is it,
// and what should I do right now? `you` marks the moments that wait on you.
export function tableStatus({ view, me, myPrompt, pending, offering, isMyTurn, t, text, card }) {
  const { prompt, turn } = view;
  if (view.winner) {
    return {
      title: view.settings?.factionWar && view.winner.faction
        ? t('The {faction} win!', { faction: t(FACTIONS[view.winner.faction].name) })
        : t('{name} wins!', { name: view.winner.name }),
      hint: '',
    };
  }
  if (view.window) {
    const title = t('{player} plays {card}', { player: view.window.topPlayer, card: text(view.window.topName) });
    return view.window.canRespond
      ? { title, hint: t('Stop it with a glowing {shout} card, or Pass.', { shout: t(SHOUT[me?.faction] || SHOUT.dragon) }), you: true }
      : { title, hint: t('Waiting for {players} to respond…', { players: view.window.awaiting.join(', ') }) };
  }
  if (prompt && !prompt.mine) return { title: t('{name} is choosing…', { name: prompt.waitingOn }), hint: '' };
  if (myPrompt) {
    // A yes/no question is asked in full in the middle of the table.
    if (myPrompt.kind === 'yesno') return { title: t('Your choice'), hint: '', you: true };
    const hint = {
      pickHand: (myPrompt.n || 1) > 1
        ? t('Pick {n} glowing cards in your hand, then Confirm.', { n: myPrompt.n })
        : t('Pick a glowing card in your hand.'),
      pickCard: t('Pick a glowing card on the table.'),
      pickPlayer: t('Pick a glowing stable.'),
      pickList: t('Pick one card from the list.'),
    }[myPrompt.kind] || '';
    return { title: text(myPrompt.title), hint: myPrompt.canSkip ? `${hint} ${t('You can skip it.')}`.trim() : hint, you: true };
  }
  if (pending) {
    return {
      title: t('Play {card} on which stable?', { card: card(pending.defId).name }),
      hint: t('Pick a glowing stable.'),
      you: true,
    };
  }
  if (offering) {
    return { title: t('Offer a card'), hint: t('Pick a card to discard for 1 stardust. It does not use your action.'), you: true };
  }
  if (isMyTurn && turn.phase === 'action' && view.canDraw) {
    const last = turn.actions <= 1;
    return {
      title: last ? t('Your turn') : t('Your turn · {count} actions', { count: turn.actions }),
      hint: last
        ? t('Play a glowing card, or Draw one and end your turn.')
        : t('Play a glowing card, or Draw one for an action.'),
      you: true,
    };
  }
  if (isMyTurn) return { title: t('Your turn'), hint: t('{phase} phase…', { phase: t(PHASE_LABEL[turn.phase]) }), you: true };
  return turn ? { title: t("{name}'s turn", { name: turn.playerName }), hint: '' } : { title: '', hint: '' };
}

// Which stables may take this Upgrade or Downgrade. The server checks again.
export function legalStables(players, defId) {
  return new Set(players
    .filter((p) => !p.stable.some((c) => c.defId === defId))
    .filter((p) => !DEFS[defId].requiresBasic || p.stable.some((c) => DEFS[c.defId].type === 'basic'))
    .map((p) => p.id));
}
