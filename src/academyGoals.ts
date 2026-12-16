import {Chess,type Color} from 'chess.js';
import {pieces, resultLabel, uciMove, values} from './chess';
import type {AcademyExercise, AcademyGoal} from './academyCatalog';

export interface ExerciseResult {
  state: 'playing'|'solved'|'missed';
  reason: string;
  bonus: boolean;
}

function measure(board:Chess, side:Color) {
  const all = pieces(board);
  return {
    material: all.reduce((sum,p) => sum+values[p.type]*(p.color===side ? 1 : -1),0),
    active: all.filter(p=>p.color===side && (p.type==='b'||p.type==='n') && p.square[1] !== (side==='w'?'1':'8')).length,
  };
}

// A material win must survive the reply. Count each student's turn once, including
// promotions and castling, and test an actual terminal board before a numeric goal.
export function gradeGoal(goal:AcademyGoal, start:Chess, board:Chess):ExerciseResult {
  const side=start.turn(), history=board.history({verbose:true});
  const count=Math.ceil(history.length/2);
  const waiting:ExerciseResult={state:'playing',reason:'',bonus:false};
  if(!count) return waiting;
  const miss=(reason:string):ExerciseResult=>({state:'missed',reason,bonus:false});
  const success=(reason:string):ExerciseResult=>({
    state:'solved', reason, bonus:goal.bonusMoves!==undefined && count<=goal.bonusMoves,
  });
  if(board.isCheckmate()){
    return board.turn()===side ? miss('Stockfish delivered checkmate.') : success('Checkmate in '+count+(count===1?' move.':' moves.'));
  }
  if(board.isDraw()){
    if(goal.kind==='survive') return success(resultLabel(board)+'. You saved the position.');
    return miss(resultLabel(board)+(board.isStalemate()?'. The king had no legal move and was not in check.':'.'));
  }
  const last=history.at(-1)!;
  if(goal.kind==='promote' && last.color===side && last.promotion) return success('Your pawn promoted on '+last.to+'.');
  if(goal.kind==='castle' && last.color===side && (last.isKingsideCastle()||last.isQueensideCastle())) return success('You castled on move '+count+'.');
  if(goal.kind==='material'||goal.kind==='develop'||goal.kind==='survive'){
    if(board.turn()!==side) return waiting;
    const now=measure(board,side), gain=now.material-measure(start,side).material;
    const target=goal.target??0;
    if(goal.kind==='material' && gain>=target) return success('Your net gain after the reply is '+gain+' in material.');
    if(goal.kind==='develop' && now.active>=target) return success(now.active+' of your knights and bishops are off the back rank.');
    if(count>=goal.moves){
      if(goal.kind==='survive' && gain>=-target) return success('You held the position for '+count+' moves.');
      if(goal.kind==='develop') return miss('You have '+now.active+' active minor pieces after the reply. Aim for '+target+'.');
      return miss('Your material changed by '+(gain>0?'+':'')+gain+' after the final reply.');
    }
  }
  if(count>=goal.moves) return miss('You reached the move limit. Try a different route.');
  return waiting;
}

export function playExercise(e:AcademyExercise,moves:string[]){
  const start=new Chess(e.fen),board=new Chess(e.fen);
  let result:ExerciseResult={state:'playing',reason:'',bonus:false};
  for(const uci of moves){
    if(result.state!=='playing'||board.isGameOver()) throw new Error('Exercise continued after it ended.');
    const move=uciMove(board,uci);
    if(e.goal) result=gradeGoal(e.goal,start,board);
    else {
      const solved=e.accepted.includes(move.san);
      result={state:solved?'solved':'missed',bonus:false,reason:solved?'You found the target move.':'That’s legal. Try a different move to practice this idea.'};
    }
  }
  return {board,result,player:start.turn(),count:Math.ceil(moves.length/2)};
}
