import {Chess, DEFAULT_POSITION} from 'chess.js';
import {describe, expect, it} from 'vitest';
import {lineTakeaway, quickSteps} from '../src/quickLine';

const start = {initialFen: DEFAULT_POSITION, moves: []};
const fromFen = (initialFen: string) => ({initialFen, moves: []});

describe('quick line replay', () => {
  it('plays exactly the coach’s displayed ten half-moves, starting before b4', () => {
    const board = new Chess();
    const encode = (san: string) => san.split(' ').map(m => board.move(m).lan);
    const position = {...start, moves: encode('d4 e6 Nf3 Ne7 Bf4 Ng6 g3 d5 Nc3 Be7 Ne5 Nxe5 Bxe5 O-O f4 c5 dxc5 Qa5 Bd6 Re8')};
    const line = 'b4 Qxb4 Be5 Nc6 Rb1 Qxc5 Rb5 Qe3 Qd2 Qxd2+';
    const pv = encode(line);
    const expected = board.fen();
    pv.push(board.moves({verbose:true})[0].lan);
    const original = structuredClone({position, pv});
    const steps = quickSteps(position, pv);
    expect(steps.map(step => step.san).join(' ')).toBe(line);
    expect(steps[0]).toMatchObject({uci:'b2b4', color:'w', number:11, caption:'White moves the pawn from b2 to b4.'});
    expect(steps[1]).toMatchObject({color:'b', number:11, caption:'Black’s queen takes the pawn on b4.'});
    expect(steps.at(-1)).toMatchObject({fen: expected, color:'b', number:15, result:''});
    expect(steps.at(-1)?.caption).toContain('check');
    expect(lineTakeaway(steps)).toBe('Black took two pawns and a queen. White is in check but can take the queen back with Kxd2.');
    expect({position, pv}).toEqual(original);
    expect(quickSteps(position, pv, 11)).toHaveLength(11);
  });

  it('supports Black starting and counts both sides’ captures', () => {
    const position = {...start, moves:['e2e4']};
    const steps = quickSteps(position, ['d7d5','e4d5','d8d5']);
    expect(steps.map(s => [s.number, s.color])).toEqual([[1,'b'],[2,'w'],[2,'b']]);
    expect(lineTakeaway(steps)).toBe('White took a pawn. Black took a pawn.');
  });

  it('does not suggest an illegal recapture by a pinned defender', () => {
    const pinned = fromFen('4r1k1/8/8/8/1b6/2P5/4N3/4K3 b - - 0 20');
    const steps = quickSteps(pinned, ['b4c3']);
    expect(steps[0].san).toBe('Bxc3+');
    expect(lineTakeaway(steps)).toBe('Black took a pawn. White finished in check.');
  });

  it('stops at a repetition using the full position history', () => {
    const cycle = ['g1f3','g8f6','f3g1','f6g8'];
    const steps = quickSteps({...start, moves: cycle}, [...cycle,'e2e4']);
    expect(steps).toHaveLength(4);
    expect(lineTakeaway(steps)).toBe('Draw by repetition.');
    expect(quickSteps({...start, moves:[...cycle,...cycle]}, ['e2e4'])).toEqual([]);
  });

  it('explains checkmate and never continues past it', () => {
    const steps = quickSteps(start, ['f2f3','e7e5','g2g4','d8h4','d2d4']);
    expect(steps).toHaveLength(4);
    expect(steps.at(-1)?.caption).toContain('checkmate');
    expect(lineTakeaway(steps)).toBe('Black wins by checkmate.');
  });

  it('describes en passant on the captured square and names both castling sides', () => {
    const ep = quickSteps(start, ['e2e4','a7a5','e4e5','d7d5','e5d6']);
    expect(ep.at(-1)?.caption).toContain('d6 and takes the pawn on d5 en passant');
    expect(lineTakeaway(ep)).toBe('White took a pawn. Black can take the pawn back with Qxd6.');
    const castle = quickSteps(fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 19'), ['e1g1','e8c8']);
    expect(castle[0].caption).toContain('castles kingside');
    expect(castle[1].caption).toContain('castles queenside');
    expect(lineTakeaway(castle)).toBe('Both sides castled.');
  });

  it('includes the promoted piece in captures and non-captures', () => {
    const position = fromFen('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 23');
    const [capture] = quickSteps(position, ['a7b8n']);
    expect(capture.caption).toContain('takes the rook on b8, promoting to a knight');
    expect(capture.result).toBe('Draw by insufficient material');
    expect(lineTakeaway(quickSteps(position, ['a7a8q']))).toContain('promoting to a queen');
  });

  it('does not skip illegal moves, invent missing replies or restart from invalid histories', () => {
    expect(quickSteps(start, ['e2e4','e7e5q','e7e5'])).toHaveLength(1);
    expect(quickSteps({...start,moves:['e2e6']}, ['d2d4'])).toEqual([]);
    expect(quickSteps(start, ['e2e4'], -1)).toEqual([]);
    expect(lineTakeaway([])).toBe('');
    expect(lineTakeaway(quickSteps(start, ['e2e4']))).toContain('Neither side captured');
  });
});
