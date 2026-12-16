import {Chess, type Move} from 'chess.js';
import {forSide, pieces, replay, uciMove, values} from './chess';
import type {LearningMoment} from './types';

export type ReviewTag = 'mate'|'defense'|'endgame'|'fork'|'pin'|'promotion'|'king safety'|'development'|'center'|'capture'|'calculation';
export interface ReviewInsight {
  title:string;
  detail:string;
  tag:ReviewTag;
  outcome:'strength'|'miss'|'neutral'|'opportunity';
  kind:'faster-mate'|'missed-mate'|'simplify'|'move';
}

function idea(after:Chess, m:Move):ReviewTag {
  if(after.isCheckmate())return 'mate';
  if(m.promotion)return 'promotion';
  if(m.isKingsideCastle()||m.isQueensideCastle())return 'king safety';
  const enemy=after.turn();
  const material=pieces(after);
  const king=material.find(p=>p.type==='k'&&p.color===enemy);
  // Only count legal captures by this piece, including the common knight fork
  // where one target is the king. Attack maps alone include pinned pieces.
  const checking=king && after.attackers(king.square,m.color).includes(m.to);
  const threats=forSide(after,m.color).moves({square:m.to,verbose:true}).filter(c=>c.captured && c.captured!=='k' && values[c.captured]>=3);
  if(new Set(threats.map(c=>c.to)).size+(checking?1:0)>=2)return 'fork';
  if(king && !checking && ['b','r','q'].includes(m.piece)){
    for(const p of material){
      if(p.color!==enemy||p.type==='k'||!after.attackers(p.square,m.color).includes(m.to))continue;
      const test=new Chess(after.fen());
      test.remove(p.square);
      if(test.attackers(king.square,m.color).includes(m.to))return 'pin';
    }
  }
  if(material.length<=7)return 'endgame';
  if(m.captured)return 'capture';
  if(['b','n'].includes(m.piece) && m.from[1]===(m.color==='w'?'1':'8') && m.to[1]!==m.from[1] && after.moveNumber()<=15)return 'development';
  if(m.piece==='p'&&['d4','d5','e4','e5'].includes(m.to))return 'center';
  return 'calculation';
}

// Require a concrete checking resource in the played line and a legal exchange
// in the other. A score change alone cannot tell us how easy a win will be.
function simplerWin(moment:LearningMoment, playedBoard:Chess) {
  const best=moment.bestLine, played=moment.playedLine;
  if(!best||!played||best.move===played.move||best.pv.length<2 ||
     (best.cp??0)<300 || (played.cp??0)<300 || best.cp!<played.cp!)return;
  const board=moment.position?replay(moment.position):new Chess(moment.fen);
  const player=board.turn();
  const m=uciMove(board,best.move);
  if(board.isGameOver()||playedBoard.isGameOver())return;
  const n=uciMove(board,best.pv[1]);
  if(m.captured!=='q'||n.captured!=='q'||board.isGameOver())return;
  if(moment.position){
    const actual=replay(moment.position);
    uciMove(actual,played.move);
    if(actual.isGameOver())return;
  }
  const left=pieces(board);
  if(left.some(p=>p.type==='q'))return;
  const advantage=left.reduce((sum,p)=>sum+values[p.type]*(p.color===player?1:-1),0);
  if(advantage<3)return;
  const check=playedBoard.moves({verbose:true,piece:'q'}).find(x=>x.san.endsWith('+'));
  if(!check)return;
  return `After your move the opposing queen can give check with ${check.san}. In the line ${m.san} ${n.san}, both queens come off. That removes this checking option and leaves you about ${advantage} points ahead in material. Both moves score well for you in this search.`;
}

function classify(moment:LearningMoment):ReviewInsight {
  const best=moment.bestLine, played=moment.playedLine;
  const after=new Chess(moment.fen), bestMove=uciMove(after,moment.best);
  const actual=new Chess(moment.fen), ownMove=uciMove(actual,moment.played);
  const b=best?.mate, p=played?.mate;
  const same=moment.best===moment.played;
  if(!same && b!==undefined && b>0 && p!==undefined && p>b){
    return {title:'Faster checkmate', detail:`Stockfish found mate in ${b} with ${bestMove.san}, compared with mate in ${p} after ${ownMove.san}. Both moves win in this search. Watch where the king runs out of replies.`,tag:'mate',kind:'faster-mate',outcome:'opportunity'};
  }
  if(!same && b!==undefined && b>0 && played && (p===undefined||p<0)){
    return {title:'Missed mate opportunity',detail:`Stockfish found mate in ${b} starting with ${bestMove.san}. It did not find a mate for you after ${ownMove.san} at this depth.`,tag:'mate',kind:'missed-mate',outcome:'miss'};
  }
  if(!same && p!==undefined && p<0 && best && b===undefined){
    return {title:'Defend against mate',detail:`Stockfish found mate in ${-p} for the opponent after ${ownMove.san}. It found no forced mate against ${bestMove.san} in this search. Compare the checks available in both lines.`,tag:'defense',kind:'move',outcome:'miss'};
  }
  if(b===undefined && p===undefined){
    const simpler=simplerWin(moment,actual);
    if(simpler)return {title:'Easier win',detail:simpler,tag:'endgame',kind:'simplify',outcome:'opportunity'};
  }
  const bestTag:ReviewTag=b!==undefined&&b>0?'mate':idea(after,bestMove);
  if(same){
    const forced=new Chess(moment.fen).moves().length===1;
    return {title:forced?'Only legal move':'Top choice',detail:forced?`${ownMove.san} was the only legal move here.`:`Stockfish also chose ${ownMove.san} in this search. Follow the line to see how the position develops.`,
      tag:bestTag,kind:'move',outcome:!forced && best && played && (p===undefined||p>0)?'strength':'neutral'};
  }
  if(!best||!played || b!==undefined||p!==undefined ||
      best.cp===undefined||played.cp===undefined || best.cp-played.cp<80){
    return {title:'Compare ideas',detail:`Try ${bestMove.san} as another option. Compare the replies to both moves before drawing conclusions.`,tag:bestTag,kind:'move',outcome:'neutral'};
  }
  // Label the pattern that distinguishes the options. Do not attribute the
  // mistake to a theme that is present in both moves.
  const tag=idea(actual,ownMove)===bestTag?'calculation':bestTag;
  const bothWinning=played.cp>=300;
  return {
    title:bothWinning?'Another winning idea':'A move to revisit',
    detail:`Stockfish scored ${bestMove.san} higher than ${ownMove.san} at this depth. ${bothWinning?'Both moves still have a large advantage.':'Watch how your opponent can respond.'}`,
    tag,kind:'move',outcome:bothWinning?'opportunity':'miss'
  };
}

// Results are immutable. Avoid recalculating the board after each newly
// analyzed move, especially when ranking long games or displaying My Stats.
const insights=new WeakMap<LearningMoment,ReviewInsight>();
export function reviewInsight(moment:LearningMoment):ReviewInsight {
  let cached=insights.get(moment);
  if(!cached){cached=classify(moment);insights.set(moment,cached);}
  return cached;
}
