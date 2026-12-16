import {Chess, type Color, type Move, type PieceSymbol} from 'chess.js';
import {names, replay, resultLabel, uciMove} from './chess';
import type {PositionHistory} from './types';

export type QuickStep = {
  fen: string;
  uci: string;
  san: string;
  color: Color;
  number: number;
  caption: string;
  result: string;
  captured?: PieceSymbol;
};

const side = (color: Color) => color === 'w' ? 'White' : 'Black';

function describe(move: Move) {
  const who = side(move.color);
  const piece = names[move.piece];
  let action: string;
  if (move.isKingsideCastle() || move.isQueensideCastle()) {
    action = `${who} castles ${move.isKingsideCastle() ? 'kingside' : 'queenside'}, moving the king to ${move.to}`;
  } else if (move.isEnPassant()) {
    const square = move.to[0] + move.from[1];
    action = `${who}’s pawn moves to ${move.to} and takes the pawn on ${square} en passant`;
  } else if (move.captured) {
    action = `${who}’s ${piece} takes the ${names[move.captured]} on ${move.to}`;
  } else {
    action = `${who} moves the ${piece} from ${move.from} to ${move.to}`;
  }
  if (move.promotion) action += `, promoting to a ${names[move.promotion]}`;
  if (move.san.endsWith('#')) action += ' for checkmate';
  else if (move.san.endsWith('+')) action += ' with check';
  return action + '.';
}

/** A temporary replay of exactly the displayed moves, including prior repetitions. */
export function quickSteps(position: PositionHistory, pv: string[], limit = 10): QuickStep[] {
  let board;
  try { board = replay(position); } catch { return []; }
  if (board.isGameOver()) return [];
  const steps: QuickStep[] = [];
  for (const uci of pv.slice(0, Math.max(0, limit))) {
    const number = board.moveNumber();
    let move;
    try { move = uciMove(board, uci); } catch { break; }
    const result = resultLabel(board);
    steps.push({
      fen: move.after, uci, san: move.san, color: move.color, number,
      caption: describe(move), result, captured: move.captured,
    });
    if (result) break;
  }
  return steps;
}

function captures(steps: QuickStep[], color: Color) {
  const counts = new Map<PieceSymbol, number>();
  for (const step of steps) {
    if (step.color === color && step.captured) {
      counts.set(step.captured, (counts.get(step.captured) ?? 0) + 1);
    }
  }
  const words = ['','a','two','three','four','five','six','seven','eight'];
  const list = Array.from(counts, ([type, count]) =>
    `${words[count] ?? count} ${names[type]}${count > 1 ? 's' : ''}`);
  return list.length ? `${side(color)} took ${new Intl.ListFormat('en').format(list)}.` : '';
}

/** Describe only events in this variation, without grading the final position. */
export function lineTakeaway(steps: QuickStep[]): string {
  const last = steps.at(-1);
  if (!last) return '';
  if (last.result) return last.result + '.';
  const facts = [captures(steps, 'w'), captures(steps, 'b')].filter(Boolean);
  const check = last.san.endsWith('+');
  // A line can stop halfway through a trade. Only mention a recapture
  // if the side to move can legally make it, including when in check.
  if (last.captured) {
    const reply = new Chess(last.fen).moves({verbose:true}).find(move =>
      move.captured && move.to === last.uci.slice(2,4));
    if (reply?.captured) {
      facts.push(`${side(reply.color)}${check?' is in check but':''} can take the ${names[reply.captured]} back with ${reply.san}.`);
      return facts.join(' ');
    }
  }
  if (check) facts.push(`${last.color === 'w' ? 'Black' : 'White'} finished in check.`);
  if (facts.length) return facts.join(' ');
  const promotion = steps.find(step => step.uci.length === 5);
  if (promotion) return promotion.caption;
  const castles = steps.filter(step => step.san.startsWith('O-O'));
  if (castles.length === 2) return 'Both sides castled.';
  if (castles.length) return castles[0].caption;
  return 'Neither side captured a piece in this line.';
}
