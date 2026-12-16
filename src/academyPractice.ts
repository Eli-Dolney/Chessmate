import type {AppData,LearningMoment,PracticeRecord} from './types';
import {byExerciseId,fromMoment,oldLessonIds,similarExercises} from './academyExercises';
import {playExercise} from './academyGoals';
import {addPractice,consumeSave,momentRecord,practiceKey} from './training';
import {schedule} from './storage';
import {replay} from './chess';

export {consumeSave};
type Score = {record:PracticeRecord; solved:boolean; bonus:boolean};
export interface Drill {
  id:string;
  ids:string[];
  cursor:number;
  moment?:LearningMoment;
  reviewId?:string;
  ply?:number;
  moves:string[];
  hint:number;
  recorded:boolean;
  credited:boolean;
  earnedBonus:boolean;
  bonusMode:boolean;
  completed:number;
  bonuses:number;
}
export interface AcademyState {
  progress:Record<string,Score>;
  saved:string[];
  active?:Drill;
}

const emptyAttempt={hint:0,recorded:false,credited:false,bonusMode:false,earnedBonus:false};
const initial=():AcademyState=>({progress:{},saved:[]});
const current=(d:AppData)=>d.academy??initial();
const withDrill=(d:AppData,active?:Drill):AppData=>({...d,academy:{...current(d),active}});

export function academyStats(d:AppData){
  const a=current(d);
  const rows=Object.values(a.progress);
  const solved=rows.filter(x=>x.solved);
  const legacyKeys=new Set(d.practice.filter(r=>!r.missed&&r.attempts>0).map(practiceKey));
  return {
    solved:solved.length+legacyKeys.size,
    goals:solved.filter(x=>byExerciseId.get(x.record.exerciseId!)?.goal).length,
    bonuses:rows.filter(x=>x.bonus).length,
    attempts:[...d.practice,...rows.map(x=>x.record)].reduce((t,r)=>t+r.attempts,0),
  };
}

export function isSavedForLater(d:AppData,m:LearningMoment){
  return current(d).saved.includes(practiceKey(momentRecord(m)));
}

export function saveForLater(d:AppData,m:LearningMoment):AppData{
  if(isSavedForLater(d,m))return d;
  const a=current(d),record=momentRecord(m);
  return {...d,practice:addPractice(d.practice,record),academy:{...a,saved:[...a.saved,practiceKey(record)]}};
}

export function academyRecords(d:AppData){
  const records=new Map<string,PracticeRecord>();
  for(const p of d.practice)if(p.exerciseId && oldLessonIds.has(p.exerciseId))records.set(p.exerciseId,p);
  for(const {record} of Object.values(current(d).progress))records.set(record.exerciseId!,record);
  return records;
}

export function exerciseAt(s:Drill){
  const id=s.ids[s.cursor];
  return id==='own'&&s.moment?fromMoment(s.moment):byExerciseId.get(id);
}
function freshDrill(ids:string[]):Drill{
  return {id:crypto.randomUUID(),ids,cursor:0,completed:0,bonuses:0,moves:[],...emptyAttempt};
}
export function startAcademy(d:AppData,ids:string[]){
  const picks=[...new Set(ids)].filter(id=>byExerciseId.has(id)).slice(0,6);
  return picks.length?withDrill(d,freshDrill(picks)):d;
}

export function practiceNow(d:AppData,m:LearningMoment,reviewId?:string,ply?:number){
  const active=current(d).active;
  if(reviewId!==undefined&&ply===undefined){
    const review=d.reviews.find(r=>r.id===reviewId);
    ply=review?.entries.find(e=>e.moment.id===m.id)?.ply??m.position?.moves.length;
    if(ply===undefined)reviewId=undefined;
  }
  if(active?.moment && active.reviewId===reviewId && active.ply===ply && active.moment.id===m.id && active.cursor<active.ids.length)return d;
  const attempts=new Map([...academyRecords(d)].map(([id,r])=>[id,r.attempts]));
  const similar=similarExercises(m,attempts);
  return withDrill(d,{...freshDrill(['own',...similar]),moment:m,reviewId,ply});
}

// A miss or reveal schedules one revisit. Solving it later in the same drill
// still earns goal credit, without moving the next practice date.
function grade(d:AppData,s:Drill,success:boolean,bonus=false){
  const a=current(d),id=s.ids[s.cursor];
  const earned=success&&!s.credited;
  const next={...s,recorded:true,credited:s.credited||success,earnedBonus:s.earnedBonus||bonus};
  if(s.recorded && !success)return withDrill(d,next);
  if(id==='own'||oldLessonIds.has(id)){
    if(s.recorded)return withDrill(d,next);
    const source=id==='own'?momentRecord(s.moment!):blankRecord(id);
    const prior=d.practice.find(p=>practiceKey(p)===practiceKey(source))??source;
    const record=schedule(prior,success,s.id);
    const practice=d.practice.filter(r=>practiceKey(r)!==practiceKey(record)).concat(record);
    return consumeSave(withDrill({...d,practice},next),record);
  }
  const old=a.progress[id];
  const record=s.recorded?old.record:schedule(old?.record??blankRecord(id),success,s.id);
  const score={record,solved:earned||!!old?.solved,bonus:bonus||!!old?.bonus};
  const progress={...a.progress,[id]:score};
  return {...d,academy:{...a,progress,active:next}};
}
function blankRecord(id:string):PracticeRecord{
  return {id,exerciseId:id,due:new Date().toISOString(),stage:0,missed:false,lastSession:'',attempts:0};
}

export function moveAcademy(d:AppData,uci:string,expected?:Drill):AppData{
  const s=d.academy?.active;
  // Compare against the actual immutable drill, not a FEN that a retry may repeat.
  if(!s || (expected&&s!==expected))return d;
  const e=exerciseAt(s);
  if(!e||playExercise(e,s.moves).result.state!=='playing')return d;
  const next={...s,moves:[...s.moves,uci]};
  const {result}=playExercise(e,next.moves);
  if(result.state==='playing')return withDrill(d,next);
  return grade(d,next,result.state==='solved',result.bonus);
}

export function hintAcademy(d:AppData,reveal=false){
  const s=d.academy?.active;
  if(!s||s.hint===3||s.credited||!exerciseAt(s))return d;
  const next={...s,hint:reveal?3:s.hint+1};
  return next.hint===3?grade(d,next,false):withDrill(d,next);
}

export function retryAcademy(d:AppData){
  const s=d.academy?.active;
  if(!s||!exerciseAt(s))return d;
  const goal=exerciseAt(s)?.goal;
  if(s.credited && (!goal?.bonusMoves||current(d).progress[s.ids[s.cursor]]?.bonus))return d;
  return withDrill(d,{...s,moves:[],bonusMode:s.credited,hint:0});
}

export function nextAcademy(d:AppData){
  const s=d.academy?.active;
  if(!s||s.cursor>=s.ids.length)return d;
  return withDrill(d,{
    ...s,cursor:s.cursor+1,moves:[],...emptyAttempt,
    completed:s.completed+Number(s.credited),bonuses:s.bonuses+Number(s.earnedBonus),
  });
}
export function closeAcademy(d:AppData){
  const s=d.academy?.active;
  return s&&s.cursor===s.ids.length?withDrill(d):d;
}

function check(valid:unknown):asserts valid{
  if(!valid)throw new Error('Invalid saved Academy progress.');
}
const integer=(n:number,max:number)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validateAcademy(d:AppData,validateMoment:(m:LearningMoment)=>void){
  const a=d.academy;
  if(a===undefined)return;
  check(a&&Array.isArray(a.saved)&&a.saved.length<=d.practice.length&&new Set(a.saved).size===a.saved.length);
  const keys=new Set(d.practice.filter(r=>r.moment).map(practiceKey));
  check(a.saved.every(k=>keys.has(k)));
  check(a.progress&&typeof a.progress==='object'&&!Array.isArray(a.progress));
  for(const [id,p] of Object.entries(a.progress)){
    const e=byExerciseId.get(id);
    check(e&&!oldLessonIds.has(id)&&p&&typeof p.solved==='boolean'&&typeof p.bonus==='boolean');
    const r=p.record;
    check(r&&r.exerciseId===id&&r.id===id&&r.moment===undefined&&integer(r.attempts,10000000)&&r.attempts>0&&
      integer(r.stage,4)&&typeof r.missed==='boolean'&&typeof r.due==='string'&&Number.isFinite(Date.parse(r.due))&&typeof r.lastSession==='string');
    check(!p.bonus||(p.solved&&e.goal?.bonusMoves));
  }
  const s=a.active;
  if(s===undefined)return;
  check(s&&typeof s.id==='string'&&Array.isArray(s.ids)&&s.ids.length>=1&&s.ids.length<=6&&new Set(s.ids).size===s.ids.length);
  check(integer(s.cursor,s.ids.length)&&integer(s.completed,s.cursor)&&integer(s.bonuses,s.completed)&&integer(s.hint,3));
  check([s.recorded,s.credited,s.bonusMode,s.earnedBonus].every(v=>typeof v==='boolean'));
  check(s.ids.every((id,i)=>(i===0&&id==='own')||byExerciseId.has(id)));
  if(s.moment!==undefined){
    validateMoment(s.moment);
    check(s.ids[0]==='own');
  }else check(!s.ids.includes('own'));
  if(s.reviewId!==undefined || s.ply!==undefined){
    const r=d.reviews.find(r=>r.id===s.reviewId);
    check(s.moment&&r&&s.ply!==undefined&&integer(s.ply,r.position.moves.length-1));
    const board=replay({...r.position,moves:r.position.moves.slice(0,s.ply)});
    check(board.turn()===r.color&&board.fen()===s.moment.fen&&r.position.moves[s.ply]===s.moment.played);
  }
  check(Array.isArray(s.moves)&&s.moves.length<=100);
  const e=exerciseAt(s);
  if(!e){check(!s.moves.length&&!s.recorded&&!s.credited&&!s.bonusMode&&!s.earnedBonus);return;}
  const {result}=playExercise(e,s.moves);
  check(!s.bonusMode||(s.credited&&e.goal?.bonusMoves));
  check(s.earnedBonus===result.bonus);
  check(s.credited===(s.bonusMode||result.state==='solved'));
  check(s.recorded||(s.hint!==3&&!s.credited&&result.state==='playing'));
  if(s.recorded&&s.ids[s.cursor]!=='own'&&!oldLessonIds.has(e.id))check(a.progress[e.id]);
}
