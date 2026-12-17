import {Chess, type Color} from 'chess.js';
import {positionKey, replay, score, uciMove} from './chess';
import type {CandidateLine, GameReview, GameSession, LearningMoment, ReviewEntry} from './types';
import {reviewInsight} from './reviewInsight';
export {reviewInsight, type ReviewInsight} from './reviewInsight';

export function createReview(game:GameSession, color=game.player, earlier:GameReview[]=[]):GameReview {
  const position = {initialFen:game.initialFen,moves:[...game.moves]};
  const entries:ReviewEntry[] = [];
  const search = {time:1000, skill:20} as const;
  const cached = earlier.filter(r=>r.gameId===game.id && r.color===color &&
    r.search.time===search.time && r.search.skill===search.skill && r.position.initialFen===game.initialFen)
    .flatMap(r=>r.entries.map(e=>e.moment));
  const candidates = [...game.moments, ...cached];
  const board = new Chess(position.initialFen);
  game.moves.forEach((move, ply)=>{
    if(board.turn()===color){
      // A transposition can have different draw rights. Match the entire prefix.
      const moment = candidates.find(m=>m.fen===board.fen() && m.played===move &&
        m.bestLine?.move===m.best && m.playedLine?.move===move &&
        m.position?.initialFen===position.initialFen && m.position.moves.length===ply &&
        m.position.moves.every((u,i)=>u===position.moves[i]));
      if(moment)entries.push({ply, moment:structuredClone(moment)});
    }
    uciMove(board,move);
  });
  return {id:crypto.randomUUID(), gameId:game.id, position, color, entries, search, selected:0};
}

export function reviewPlies(review:GameReview){
  const first = new Chess(review.position.initialFen).turn();
  return review.position.moves.flatMap((_,ply)=>(ply%2===0)===(first===review.color)?[ply]:[]);
}

/** A saved game can begin with Black or on a later move number. */
export function reviewTimeline(position:GameReview['position']){
  const board = new Chess(position.initialFen);
  const steps = position.moves.map((uci,ply)=>{
    const number=board.moveNumber(), color:Color=board.turn();
    const {san,before,after}=uciMove(board,uci);
    return {ply,uci,number,color,san,before,after,label:number+(color==='w'?'. ':'… ')+san};
  });
  return {steps,finished:board.isGameOver()};
}

export function reviewHighlights(review:GameReview){
  const sorted=[...review.entries].sort((a,b)=>b.moment.loss-a.moment.loss||a.ply-b.ply);
  const seen=new Set<string>(), result:ReviewEntry[]=[];
  function add(entry?:ReviewEntry) {
    if(!entry || result.length>=3)return;
    const key=positionKey(entry.moment.fen);
    if(!seen.has(key)){seen.add(key);result.push(entry);}
  }
  // Keep the biggest swing, but leave room for faster finishes and practical
  // simplifications even when both moves keep a winning score.
  if(sorted[0]?.moment.loss>0)add(sorted[0]);
  for(const kind of ['missed-mate','faster-mate','simplify']){
    add(sorted.find(e=>!seen.has(positionKey(e.moment.fen)) && reviewInsight(e.moment).kind===kind));
  }
  for(const entry of sorted){
    if(result.length>=3)break;
    add(entry);
  }
  return result;
}

export function makeReviewMoment(review:GameReview,ply:number,best:CandidateLine,played:CandidateLine):LearningMoment{
  const position={initialFen:review.position.initialFen,moves:review.position.moves.slice(0,ply)};
  const fen=replay(position).fen(), move=review.position.moves[ply];
  if(played.move!==move || played.pv[0]!==move || best.pv[0]!==best.move)throw new Error('The engine returned a different move. Resume to retry.');
  const moment:LearningMoment={
    id:`${review.gameId}:${review.color}:${ply}`,position,fen,played:move,best:best.move,
    loss:Math.max(0,score(best)-score(played)),pv:best.pv.slice(0,20),bestLine:best,playedLine:played,explanation:''
  };
  return {...moment,explanation:reviewInsight(moment).detail};
}
