import {Chess} from 'chess.js';
import {academyCatalog, type AcademyCategory, type AcademyExercise} from './academyCatalog';
import {positionKey, sanFor} from './chess';
import {exercises, modules} from './lessons';
import {reviewInsight, type ReviewTag} from './reviewInsight';
import type {LearningMoment} from './types';

export const categories:Record<AcademyCategory,string>={
  opening:'Openings', tactics:'Tactics', strategy:'Strategy', endgame:'Endgames', mate:'Checkmates', defense:'Defense',
};
const foundations:Record<string,AcademyCategory>={
  'mate-one':'mate', threats:'defense', 'check-responses':'defense',
  'forks-pins':'tactics', calculation:'tactics', activity:'strategy', 'pawn-king':'strategy',
  endgames:'endgame', 'promotion-lab':'endgame',
};

// Preserve authored lesson IDs. Multiple exercises can teach different ideas from the same board.
const legacy=exercises.map((e):AcademyExercise=>{
  const category=foundations[e.module]??'opening';
  const module=modules.find(m=>m.id===e.module);
  return {...e,category,tags:[module?.title??e.module,category,e.theme]};
});
export const allExercises=[...legacy,...academyCatalog];
export const positionsCount=new Set(allExercises.map(e=>positionKey(e.fen))).size;
export const byExerciseId=new Map(allExercises.map(e=>[e.id,e]));
export const oldLessonIds=new Set(legacy.map(e=>e.id));

const tagCategory:Record<ReviewTag,AcademyCategory>={
  mate:'mate', defense:'defense', endgame:'endgame', fork:'tactics', pin:'tactics', promotion:'endgame',
  'king safety':'strategy', development:'opening', center:'strategy', capture:'tactics', calculation:'tactics',
};
export function fromMoment(m:LearningMoment):AcademyExercise{
  const insight=reviewInsight(m);
  const board=new Chess(m.fen);
  const line=m.bestLine?.pv??m.pv;
  const sequence=line[0]===m.best ? line.slice(0,20).map(u=>board.move(u).san):[];
  return {
    id:'own',module:'review',title:'Try your position again',fen:m.fen,theme:'tactic',
    category:tagCategory[insight.tag],tags:[insight.tag],
    prompt:'You played '+sanFor(m.fen,m.played)+'. Find the coach’s candidate and compare the replies.',
    hint:'Look at the piece on '+m.best.slice(0,2)+' and check its strongest options.',
    accepted:[sanFor(m.fen,m.best)],continuation:sequence.slice(1),
    explanation:insight.detail,
  };
}

const aliases:Record<ReviewTag,RegExp>={
  mate:/\bmate\b|checkmate|mating/, fork:/\bfork|double attack/, pin:/\bpin(?:s|ned|ning)?\b/, defense:/defen|check response|escape/,
  endgame:/endgame|pawn ending/, promotion:/promot|passed pawn/, 'king safety':/king safety|castl|king shelter/,
  development:/develop|minor piece/, center:/cent(?:er|re|ral)/, capture:/captur|hanging/, calculation:/calculat|forcing move/,
};

export function similarExercises(m:LearningMoment, attempts:Map<string,number>):string[]{
  const {tag}=reviewInsight(m);
  const used=new Set([positionKey(m.fen)]);
  const options=allExercises.map(e=>{
    const related=aliases[tag].test([e.category,e.title,...e.tags].join(' ').toLowerCase());
    const sameCategory=e.category===tagCategory[tag];
    return {e,rank:related?2:sameCategory?1:0,tries:attempts.get(e.id)??0};
  }).filter(row=>row.rank>0).sort((a,b)=>b.rank-a.rank || a.tries-b.tries || a.e.id.localeCompare(b.e.id));
  const chosen:string[]=[];
  // Prefer a closely matched exercise over a generic example with the right format.
  for(const scenario of [false,true]){
    const pick=options.find(({e,rank})=>rank===options[0].rank && !!e.goal===scenario && !used.has(positionKey(e.fen))) ??
      options.find(({e})=>!used.has(positionKey(e.fen)));
    if(pick){
      used.add(positionKey(pick.e.fen));
      chosen.push(pick.e.id);
    }
  }
  return chosen;
}
