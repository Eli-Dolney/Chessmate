import {describe,expect,it} from 'vitest';
import {Chess} from 'chess.js';
import {defaults,validateBackup,importPgn} from '../src/storage';
import {createReview,makeReviewMoment} from '../src/review';
import {buildTraining,answerTraining,recurringIdeas} from '../src/training';
import {byExerciseId,allExercises} from '../src/academyExercises';
import {playExercise} from '../src/academyGoals';
import {academyStats,hintAcademy,isSavedForLater,moveAcademy,nextAcademy,practiceNow,retryAcademy,saveForLater,startAcademy} from '../src/academyPractice';
import type {Finding} from '../src/records';

const queen=allExercises.find(e=>e.fen==='7k/8/5K2/6Q1/8/8/8/8 w - - 0 1')!;
function puzzle(){return startAcademy(defaults(),[queen.id]);}
function roundtrip(d:ReturnType<typeof defaults>){return validateBackup(JSON.parse(JSON.stringify(d)));}
const compare=(uci:string,cp:number)=>({move:uci,pv:[uci],depth:22,cp});
function reviewGame(){
  const data=defaults();
  data.current.pending=true;
  data.current.moves=['d2d4'];
  const game=importPgn('1. a3 e5 2. h3 d5 *'),review=createReview(game,'w');
  const m=makeReviewMoment(review,2,compare('e2e4',100),compare('h2h3',-150));
  review.entries=[{ply:2,moment:m}];
  data.reviews=[review];
  data.games=[game];
  data.training=buildTraining(data);
  data.training.cursor=3;
  return {data,review,m};
}

describe('Academy goals and optional bonuses',()=>{
  it('keeps a solved goal, attempts and due date through failed bonus retries and reinstatement',()=>{
    let d=puzzle();
    d=moveAcademy(d,'g5h6');
    expect(roundtrip(d)).toEqual(d);
    d=moveAcademy(d,'h8g8');
    d=moveAcademy(d,'h6g7');
    expect(academyStats(d)).toEqual({solved:1,goals:1,bonuses:0,attempts:1});
    const original=d.academy!.progress[queen.id].record;
    expect(original.stage).toBe(1);
    d=moveAcademy(retryAcademy(d),'g5g6');
    expect(roundtrip(d)).toEqual(d);
    expect(d.academy!.progress[queen.id].record).toEqual(original);
    d=moveAcademy(retryAcademy(d),'g5g7');
    expect(academyStats(d)).toEqual({solved:1,goals:1,bonuses:1,attempts:1});
    expect(d.academy!.progress[queen.id].record).toEqual(original);
    expect(roundtrip(nextAcademy(d))).toEqual(nextAcademy(d));
  });
  it('recognizes stalemate, preserves a miss and ignores stale replies',()=>{
    let d=moveAcademy(puzzle(),'g5g6');
    expect(playExercise(queen,d.academy!.active!.moves).result.reason).toMatch(/stalemate/);
    const old=d.academy!.active;
    d=retryAcademy(d);
    expect(moveAcademy(d,'g5h6',old)).toBe(d);
    d=moveAcademy(d,'g5g7');
    expect(d.academy!.progress[queen.id].record).toMatchObject({missed:true,stage:0,attempts:1});
    expect(academyStats(d).goals).toBe(1);
  });
  it('shows the solution only on the third hint and then keeps the item due',()=>{
    let d=hintAcademy(hintAcademy(puzzle()));
    expect(d.academy!.progress).toEqual({});
    d=moveAcademy(hintAcademy(d),'g5g7');
    expect(d.academy!.progress[queen.id].record).toMatchObject({stage:0,attempts:1,missed:true});
  });
  it('detects illegal or extra moves, unknown exercises and invalid scores on restore',()=>{
    const d=moveAcademy(puzzle(),'g5g7');
    for(const moves of [['a1a8'],['g5g7','h8g7']]){
      const changed=structuredClone(d);changed.academy!.active!.moves=moves;expect(()=>roundtrip(changed)).toThrow();
    }
    const bad=structuredClone(d);bad.academy!.active!.ids=['not-found'];expect(()=>roundtrip(bad)).toThrow();
    const corrupt=structuredClone(d);corrupt.academy!.progress[queen.id].record.stage=5;expect(()=>roundtrip(corrupt)).toThrow();
  });
});

describe('Practice from a game without disturbing an unfinished session',()=>{
  it('prioritizes explicitly saved ideas and removes only completed saves from the queue',()=>{
    const {data,m}=reviewGame();
    const queued=saveForLater(saveForLater(data,m),{...m,id:'different'});
    expect(queued.practice).toHaveLength(1);
    expect(queued.academy!.saved).toHaveLength(1);
    expect(queued.training).toBe(data.training);
    const training=buildTraining(queued);
    expect(training.items.filter(x=>x.record.moment)).toHaveLength(1);
    const updated=answerTraining({...queued,training},'e2e4');
    expect(isSavedForLater(updated,m)).toBe(false);
    expect(updated.practice[0].stage).toBe(1);
    expect(buildTraining(updated).items.every(x=>!x.record.moment)).toBe(true);
  });
  it('matches a review move with similar exercises and preserves the paused queue and live game',()=>{
    const {data,review,m}=reviewGame();
    let d=practiceNow(saveForLater(data,m),m,review.id,2);
    const s=d.academy!.active!;
    expect(s.ids[0]).toBe('own');expect(s.ids).toHaveLength(3);
    for(const id of s.ids.slice(1))expect(byExerciseId.has(id)).toBe(true);
    expect(s.ply).toBe(2);
    expect(roundtrip(d)).toEqual(d);
    d=nextAcademy(moveAcademy(d,'e2e4'));
    expect(isSavedForLater(d,m)).toBe(false);
    expect(d.current).toEqual(data.current);
    expect(d.training).toEqual(data.training);
    expect(d.practice).toHaveLength(1);
    expect(d.practice[0]).toMatchObject({stage:1,attempts:1});
    expect(roundtrip(d)).toEqual(d);
    d.academy!.active!.ply=0;
    expect(()=>roundtrip(d)).toThrow();
  });
  it('requires mistakes from separate games before prioritizing a recurring theme',()=>{
    const {m}=reviewGame();
    const f=(id:string)=>({game:{id},moment:m,insight:{tag:'fork',outcome:'miss'}} as Finding);
    expect(recurringIdeas([f('a'),f('a')])).toHaveLength(0);
    expect(recurringIdeas([f('a'),f('b')])).toHaveLength(2);
  });
  it('keeps old exercises playable and syncs with their original schedule',()=>{
    const legacy=allExercises.find(e=>e.module==='italian')!;
    const board=new Chess(legacy.fen);
    const d=moveAcademy(startAcademy(defaults(),[legacy.id]),board.move(legacy.accepted[0]).lan);
    expect(d.practice[0]).toMatchObject({exerciseId:legacy.id,stage:1});
    expect(roundtrip(d)).toEqual(d);
  });
});
