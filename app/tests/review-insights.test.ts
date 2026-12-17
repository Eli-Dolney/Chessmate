import {describe, expect, it} from 'vitest';
import {Chess} from 'chess.js';
import {newGame,replay} from '../src/chess';
import {createReview, makeReviewMoment, reviewHighlights, reviewInsight, reviewTimeline} from '../src/review';
import type {CandidateLine} from '../src/types';

function line(fen:string,moves:string[],evaluation:{cp:number}|{mate:number}):CandidateLine{
  const c=new Chess(fen);
  const pv=moves.map(m=>c.move(m).lan);
  return {move:pv[0],pv,depth:21,...evaluation};
}
function compare(fen:string,best:CandidateLine,played:CandidateLine){
  const game={...newGame(new Chess(fen).turn()),initialFen:fen,moves:[played.move]};
  return makeReviewMoment(createReview(game),0,best,played);
}

describe('practical finishes and coaching themes',()=>{
  it.each([
    ['7k/8/5K2/6Q1/8/8/8/8 w - - 0 1',['Qg7#'],['Qh6+','Kg8','Qg7#']],
    ['8/8/8/8/6q1/5k2/8/7K b - - 0 1',['Qg2#'],['Qh3+','Kg1','Qg2#']]
  ] as const)('compares mates from the viewpoint of either player in %s',(fen,quick,slow)=>{
    const moment=compare(fen,line(fen,[...quick],{mate:1}),line(fen,[...slow],{mate:2}));
    expect(reviewInsight(moment)).toMatchObject({kind:'faster-mate',tag:'mate',outcome:'opportunity'});
    expect(reviewInsight(moment).detail).toContain('Stockfish found mate in 1');
    for(const variation of [moment.bestLine!,moment.playedLine!]){
      expect(replay({initialFen:fen,moves:variation.pv}).isCheckmate()).toBe(true);
    }
  });
  it('flags the stalemate in place of mate as a missed mate, not a longer one',()=>{
    const fen='7k/8/5K2/6Q1/8/8/8/8 w - - 0 1';
    const moment=compare(fen,line(fen,['Qg7#'],{mate:1}),line(fen,['Qg6'],{cp:0}));
    expect(replay({initialFen:fen,moves:moment.playedLine!.pv}).isStalemate()).toBe(true);
    expect(reviewInsight(moment)).toMatchObject({kind:'missed-mate',outcome:'miss'});
  });
  it('requires a queen exchange, an opposing check, and a surviving advantage for an easier win',()=>{
    const fen='4k3/3q4/8/8/8/8/3Q4/5RK1 w - - 0 1';
    const best=line(fen,['Qxd7+','Kxd7'],{cp:600}),played=line(fen,['Qh6'],{cp:550});
    const easier=compare(fen,best,played);
    expect(reviewInsight(easier)).toMatchObject({kind:'simplify',tag:'endgame'});
    expect(reviewInsight(easier).detail).toContain('5 points ahead');
    expect(reviewInsight(compare(fen,best,line(fen,['Qe3+'],{cp:550}))).kind).toBe('move');
    expect(reviewInsight(compare(fen,best,{...played,cp:50})).kind).toBe('move');
    const equal='4k3/3q4/8/8/8/8/3Q4/6K1 w - - 0 1';
    expect(reviewInsight(compare(equal,best,played)).kind).toBe('move');
  });
  it('does not infer a faster mate or a missed win from a centipawn difference alone',()=>{
    const fen=new Chess().fen();
    const m=compare(fen,line(fen,['e4'],{cp:720}),line(fen,['d4'],{cp:400}));
    expect(reviewInsight(m)).toMatchObject({kind:'move',outcome:'opportunity'});
    expect(reviewInsight(m).detail).not.toMatch(/mate|faster/);
  });
  it('detects a royal fork and an absolute pin by the moved piece',()=>{
    const fen='q3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
    const fork=line(fen,['Nc7+','Kd7','Nxa8'],{cp:0});
    expect(reviewInsight(compare(fen,fork,line(fen,['Nd4'],{cp:-600}))).tag).toBe('fork');
    const c=new Chess();
    for(const m of ['e4','e6','d4','d5','Nc3'])c.move(m);
    const pin=line(c.fen(),['Bb4'],{cp:0});
    expect(reviewInsight(compare(c.fen(),pin,pin))).toMatchObject({tag:'pin',outcome:'strength'});
  });
  it('retains a shorter mate among highlights even after larger evaluation swings',()=>{
    const fen='7k/8/5K2/6Q1/8/8/8/8 w - - 0 1';
    const finish=compare(fen,line(fen,['Qg7#'],{mate:1}),line(fen,['Qh6+','Kg8','Qg7#'],{mate:2}));
    const g={...newGame(),moves:['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6']};
    const review=createReview(g);
    for(const [ply,other] of [[0,'d4'],[2,'Bc4'],[4,'Bb5']] as const){
      const before=replay({initialFen:g.initialFen,moves:g.moves.slice(0,ply)}).fen();
      const played:CandidateLine={move:g.moves[ply],pv:[g.moves[ply]],depth:15,cp:-200};
      review.entries.push({ply,moment:makeReviewMoment(review,ply,line(before,[other],{cp:100}),played)});
    }
    review.entries.push({ply:6,moment:finish});
    const top=reviewHighlights(review);
    expect(top).toHaveLength(3);
    expect(top.map(e=>e.ply)).toContain(6);
  });
});

describe('review timeline and cache',()=>{
  it('reuses completed analysis from the same earlier game prefix only',()=>{
    const g={...newGame(),moves:['e2e4']};
    const one=createReview(g);
    const move=line(g.initialFen,['e4'],{cp:10});
    one.entries=[{ply:0,moment:makeReviewMoment(one,0,move,move)}];
    g.moves.push('e7e5','g1f3');
    expect(createReview(g,'w',[one]).entries).toHaveLength(1);
    expect(createReview(g,'b',[one]).entries).toHaveLength(0);
    expect(createReview({...g,id:'other'},'w',[one]).entries).toHaveLength(0);
    expect(createReview({...g,moves:['d2d4']},'w',[one]).entries).toHaveLength(0);
    expect(createReview(g,'w',[one,one]).entries).toHaveLength(1);
  });
  it('preserves the starting move number, both colors and final board',()=>{
    const history={initialFen:'8/8/8/8/6q1/5k2/8/7K b - - 0 39',moves:['g4h3','h1g1','h3g2']};
    const {steps,finished}=reviewTimeline(history);
    expect(steps.map(s=>s.label)).toEqual(['39… Qh3+','40. Kg1','40… Qg2#']);
    expect(steps[2].after).toBe(replay(history).fen());
    expect(finished).toBe(true);
  });
});
