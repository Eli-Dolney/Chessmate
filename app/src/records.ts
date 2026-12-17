import type {Chess} from 'chess.js';
import {replay, resultLabel} from './chess';
import {reviewInsight} from './review';
import type {AppData, GameOutcome, GameSession, LearningMoment, PositionHistory} from './types';

export function sameHistory(a:PositionHistory,b:PositionHistory){
  return a.initialFen===b.initialFen && a.moves.length===b.moves.length && a.moves.every((m,i)=>m===b.moves[i]);
}

// The terminal game itself is the snapshot. All subsequent play uses a study with no live source.
export function finishGame(g:GameSession, board:Chess=replay(g)):GameSession {
  const terminal=board.isGameOver();
  if (!terminal || g.imported || !g.moves.length) {
    if(g.finish!==undefined) throw new Error('A result requires a completed local game.');
    return g;
  }
  const outcome:GameOutcome=board.isCheckmate() ? board.turn()===g.player?'loss':'win' : 'draw';
  const reason=resultLabel(board);
  if(g.finish!==undefined) {
    if(g.finish?.outcome!==outcome || g.finish.reason!==reason || g.finish.at!==g.updated)
      throw new Error('Saved result does not match the final position.');
    return g.pending?{...g,pending:false}:g;
  }
  return {...g,pending:false,finish:{outcome,reason,at:g.updated}};
}

export type CompletedGame = GameSession & {finish: NonNullable<GameSession['finish']>};
export function finishedGames(data:AppData):CompletedGame[] {
  const done=new Map<string,CompletedGame>();
  for(const game of [data.current,...data.games]){
    if(game.finish&&!game.imported&&!done.has(game.id)) done.set(game.id,game as CompletedGame);
  }
  return [...done.values()].sort((a,b)=>Date.parse(b.finish.at)-Date.parse(a.finish.at));
}

export function recordFor(games:CompletedGame[]){
  const total=games.length;
  let win=0,loss=0,draw=0,streak=0,longest=0,run=0;
  for (const g of games) {
    if(g.finish.outcome==='win'){
      if(streak===win+loss+draw) streak++;
      longest=Math.max(longest,++run);
      win++;
    } else {
      run=0;
      if(g.finish.outcome==='draw')draw++; else loss++;
    }
  }
  return {total,win,loss,draw,streak,longest,rate:total?Math.round(win*100/total):null};
}

export interface Finding {
  game:CompletedGame; ply:number; moment:LearningMoment; insight:ReturnType<typeof reviewInsight>
}

export function gameInsights(data:AppData):Finding[] {
  const found:Finding[]=[];
  const games=finishedGames(data);
  const byGame=new Map<string,AppData['reviews']>();
  for(const r of data.reviews){
    const bucket=byGame.get(r.gameId)??[];
    bucket.push(r);
    byGame.set(r.gameId,bucket);
  }
  for(const game of games){
    const entries=new Map<number,LearningMoment>();
    function include(m:LearningMoment,ply:number){
      if(!m.bestLine||!m.playedLine||m.played!==game.moves[ply]||!m.position||
         m.position.initialFen!==game.initialFen||m.position.moves.length!==ply||
         !m.position.moves.every((u,i)=>game.moves[i]===u)||m.fen.split(' ')[1]!==game.player) return;
      entries.set(ply,m);
    }
    for(const m of game.moments) if(m.position)include(m,m.position.moves.length);
    for(const r of byGame.get(game.id)??[]){
      if(r.color!==game.player||!sameHistory(game,r.position))continue;
      for(const {ply,moment} of r.entries)include(moment,ply);
    }
    for(const [ply,moment] of entries)found.push({game,ply,moment,insight:reviewInsight(moment)});
  }
  return found;
}

// One game may contain many examples of a motif. It is still one game.
export function groupFindings(findings:Finding[],kind:'strength'|'miss'|'opportunity'){
  const groups=new Map<string,Map<string,Finding>>();
  for(const f of findings){
    if(f.insight.outcome!==kind)continue;
    const tag=f.insight.tag, examples=groups.get(tag)??new Map<string,Finding>();
    const old=examples.get(f.game.id);
    if(!old||old.moment.loss<f.moment.loss)examples.set(f.game.id,f);
    groups.set(tag,examples);
  }
  return [...groups].map(([tag,items])=>({tag,examples:[...items.values()]})).sort((a,b)=>b.examples.length-a.examples.length);
}

// The player needs to act again, including when the opponent played the last move.
export function retryPosition(g:GameSession){
  const board=replay(g);
  const moves=g.moves.slice();
  while(moves.length){
    board.undo(); moves.pop();
    if(board.turn()===g.player)break;
  }
  return {initialFen:g.initialFen,moves};
}
