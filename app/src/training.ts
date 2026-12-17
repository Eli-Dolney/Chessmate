import {Chess} from 'chess.js';
import {exercises,modules} from './lessons';
import {lineSan,positionKey,sanFor} from './chess';
import {isDue,schedule} from './storage';
import {gameInsights,type Finding} from './records';
import type {AppData,LearningMoment,LearningTopic,LessonExercise,PracticeRecord,TrainingSession} from './types';

export const moduleTopics:Record<string,LearningTopic>={italian:'opening',caro:'opening',qgd:'opening',ruy:'opening',scotch:'opening',sicilian:'opening',french:'opening',scandinavian:'opening',london:'opening',qga:'opening',slav:'opening',kingsindian:'opening',threats:'tactics','forks-pins':'tactics',calculation:'tactics',activity:'strategy','pawn-king':'strategy',endgames:'endgame','check-responses':'tactics','mate-one':'tactics','promotion-lab':'endgame'};
export const focusGroups=[
 {id:'defend',title:'Defend your king',description:'Checks, attacked pieces, and safe replies.',modules:['threats','check-responses']},
 {id:'tactics',title:'Find a tactic',description:'Forks, pins, and captures worth calculating.',modules:['forks-pins','calculation']},
 {id:'mate',title:'Finish the attack',description:'Find mate in one and cover every escape.',modules:['mate-one']},
 {id:'plans',title:'Build a better position',description:'Piece activity, pawn breaks, and king safety.',modules:['activity','pawn-king']},
 {id:'endgame',title:'Convert the endgame',description:'King activity, promotion, and avoiding stalemate.',modules:['endgames','promotion-lab']},
 {id:'traps',title:'Defend against traps',description:'Opening dangers and concrete defensive ideas.',modules:[]}
];
export function focusedExercises(focus:string){const [kind,id]=focus.split(':');if(kind==='opening'&&modules.some(m=>m.id===id&&(m.category??'opening')==='opening'))return exercises.filter(e=>e.module===id);const group=kind==='situation'&&focusGroups.find(g=>g.id===id);if(!group)return [];return exercises.filter(e=>group.id==='traps'?e.theme==='defense'&&moduleTopics[e.module]==='opening':group.modules.includes(e.module));}
export function buildFocusedTraining(data:AppData,focus:string,now=new Date()):TrainingSession{
 const pool=focusedExercises(focus);if(!pool.length)throw new Error('No exercises for this focus.');const id=crypto.randomUUID();
 const records=pool.map(e=>data.practice.find(r=>r.exerciseId===e.id)??{id:e.id,exerciseId:e.id,stage:0,due:now.toISOString(),lastSession:'',missed:false,attempts:0});
 records.sort((a,b)=>Number(isDue(b,id,now)&&b.attempts>0)-Number(isDue(a,id,now)&&a.attempts>0)||a.attempts-b.attempts||a.due.localeCompare(b.due));
 const key=focus.split(':')[1],label=focus.startsWith('opening:')?modules.find(m=>m.id===key)!.title:focusGroups.find(g=>g.id===key)!.title;
 return {id,label,created:now.toISOString(),cursor:0,items:records.slice(0,6).map(record=>({record:structuredClone(record),topic:moduleTopics[exerciseFor(record)!.module],result:'pending',missed:false,revealed:false,hint:0}))};
}
export const practiceKey=(r:PracticeRecord)=>r.exerciseId?`lesson:${r.exerciseId}`:`position:${positionKey(r.moment!.fen)}:${r.moment!.best}`;
export function momentRecord(moment:LearningMoment):PracticeRecord{return {id:`moment:${moment.id}`,moment,stage:0,due:new Date().toISOString(),lastSession:'',missed:false,attempts:0};}
export function addPractice(records:PracticeRecord[],record:PracticeRecord){return records.some(r=>practiceKey(r)===practiceKey(record))?records:[...records,record];}
export function consumeSave(data:AppData,record:PracticeRecord):AppData{
 const key=practiceKey(record), a=data.academy;
 if(!a?.saved.includes(key))return data;
 return {...data,academy:{...a,saved:a.saved.filter(k=>k!==key)}};
}

// Repeated analyses and different instances of the same theme in one game
// cannot create a recurring recommendation by themselves.
export function recurringIdeas(findings:Finding[]):PracticeRecord[]{
 const themes=new Map<string,Map<string,LearningMoment>>();
 for(const {insight,game,moment} of findings){
  if(insight.outcome!=='miss'&&insight.outcome!=='opportunity')continue;
  const games=themes.get(insight.tag)??new Map<string,LearningMoment>();
  const old=games.get(game.id);
  if(!old||moment.loss>old.loss)games.set(game.id,moment);
  themes.set(insight.tag,games);
 }
 const buckets=[...themes.values()].filter(g=>g.size>=2).sort((a,b)=>b.size-a.size)
  .map(g=>[...g.values()].sort((a,b)=>b.loss-a.loss));
 return [...buckets.map(b=>b[0]),...buckets.flatMap(b=>b.slice(1))].map(m=>momentRecord(m));
}
export function exerciseFor(record:PracticeRecord):LessonExercise|undefined{
 if(record.exerciseId)return exercises.find(e=>e.id===record.exerciseId);
 const m=record.moment;if(!m)return;
 return {id:record.id,module:'review',title:'An idea from your game',fen:m.fen,accepted:[sanFor(m.fen,m.best)],prompt:'Find the saved candidate, then examine how the opponent can respond.',hint:'Check forcing moves and the safety of your pieces before choosing.',explanation:m.explanation,continuation:lineSan(m.fen,m.pv).slice(1),theme:'tactic'};
}
export function buildTraining(data:AppData,now=new Date()):TrainingSession{
 const id=crypto.randomUUID(),chosen:PracticeRecord[]=[],seen=new Set<string>();
 const add=(r:PracticeRecord)=>{if(chosen.length>=6||!exerciseFor(r)||seen.has(practiceKey(r)))return false;seen.add(practiceKey(r));chosen.push(structuredClone(r));return true;};
 const take=(rs:PracticeRecord[],n:number)=>{let count=0;for(const r of rs)if(add(r)&&++count>=n)break;};
 const records=new Map(data.practice.map(r=>[practiceKey(r),r]));
 const queued=data.academy?.saved??[];
 const priority=new Set(queued);
 const due=data.practice.filter(r=>!priority.has(practiceKey(r))&&isDue(r,id,now)).sort((a,b)=>a.due.localeCompare(b.due));take(due,2);
 const saved=queued.flatMap(key=>{const item=records.get(key);return item?[item]:[];});
 const previous=[data.current,...data.games].filter(g=>!g.imported&&!g.finish).flatMap(g=>g.moments);
 const findings=gameInsights(data);
 const opportunities=findings.filter(f=>f.insight.outcome==='miss'||f.insight.outcome==='opportunity').map(f=>f.moment);
 const own=[...recurringIdeas(findings),...[...previous,...opportunities].sort((a,b)=>b.loss-a.loss).map(m=>momentRecord(m))]
   .map(r=>records.get(practiceKey(r))??r).filter(r=>!records.has(practiceKey(r))||isDue(r,id,now));
 take([...saved,...own],2);
 const topics:LearningTopic[]=['opening','tactics','strategy','endgame'];
 const lessons:PracticeRecord[]=[];
 const buckets=topics.map(t=>exercises.filter(e=>(moduleTopics[e.module]??'opening')===t).sort((a,b)=>{
  const ar=data.practice.find(r=>r.exerciseId===a.id),br=data.practice.find(r=>r.exerciseId===b.id);return (ar?.attempts??0)-(br?.attempts??0);
 }));
 for(let i=0;i<exercises.length;i++)for(let t=0;t<4;t++){const e=buckets[(t+data.trainingRound)%4][i];if(e)lessons.push(data.practice.find(r=>r.exerciseId===e.id)??{id:e.id,exerciseId:e.id,stage:0,due:now.toISOString(),lastSession:'',missed:false,attempts:0});}
 take(lessons.filter(r=>!r.attempts),2);take(due,6);take(lessons.filter(r=>!r.attempts),6);take(lessons,6);
 return {id,created:now.toISOString(),cursor:0,items:chosen.map(record=>({record,topic:moduleTopics[exerciseFor(record)!.module]??'tactics',result:'pending',missed:false,revealed:false,hint:0}))};
}
export function answerTraining(data:AppData,uci:string):AppData{
 const s=data.training;if(!s||s.study||s.cursor>=s.items.length)return data;
 const item=s.items[s.cursor],e=exerciseFor(item.record);if(!e||item.answer||item.result!=='pending')return data;
 const san=new Chess(e.fen).move(uci).san,correct=e.accepted.includes(san);
 const next={...item,answer:uci,missed:item.missed||!correct,result:correct?(item.missed||item.revealed?'assisted':'solved') as 'assisted'|'solved':'pending' as const};
 const existing=data.practice.find(r=>practiceKey(r)===practiceKey(item.record))??item.record;
 const record=schedule(existing,correct&&!next.missed&&!next.revealed,s.id);
 return consumeSave({...data,practice:[...data.practice.filter(r=>practiceKey(r)!==practiceKey(record)),record],training:{...s,items:s.items.map((x,i)=>i===s.cursor?{...next,record}:x)}},record);
}
export function hintTraining(data:AppData):AppData{
 const s=data.training;if(!s||s.cursor>=s.items.length)return data;
 const item=s.items[s.cursor];
 // Studying a continuation after a completed answer must not change the earned result or schedule.
 if(item.result==='solved'||item.result==='assisted')return data;
 const hint=Math.min(3,item.hint+1),revealed=item.revealed||hint===3;
 let practice=data.practice,record=item.record;
 if(hint===3&&!item.revealed){const existing=practice.find(r=>practiceKey(r)===practiceKey(record))??record;record=schedule(existing,false,s.id);practice=[...practice.filter(r=>practiceKey(r)!==practiceKey(record)),record];}
 const changed={...data,practice,training:{...s,items:s.items.map((x,i)=>i===s.cursor?{...item,record,hint,revealed}:x)}};
 return revealed?consumeSave(changed,record):changed;
}
