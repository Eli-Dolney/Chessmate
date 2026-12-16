import {useEffect,useMemo,useState,type Dispatch,type SetStateAction} from 'react';
import {Chess} from 'chess.js';
import {Engine} from './engine';
import Board from './Board';
import Icon from './Icon';
import QuickReplay,{WatchButton,type ReplayRequest} from './QuickReplay';
import {allExercises,byExerciseId,categories,positionsCount} from './academyExercises';
import {playExercise} from './academyGoals';
import {
  academyRecords,academyStats,closeAcademy,exerciseAt,hintAcademy,moveAcademy,
  nextAcademy,practiceNow,retryAcademy,startAcademy,type Drill,
} from './academyPractice';
import {practiceKey} from './training';
import {isDue} from './storage';
import {sanFor} from './chess';
import type {AppData} from './types';
import type {AcademyExercise} from './academyCatalog';
import './academy.css';

type Props={data:AppData;setData:Dispatch<SetStateAction<AppData>>};
type BrowserProps=Props&{onOpen:()=>void};
type ViewProps=Props&{onExit:()=>void;onReview:(reviewId:string,ply:number)=>void};
const perPage=6;
const bonusLabel=(n:number)=>n+(n===1?' bonus':' bonuses')+' earned';
const colorOf=(e:AcademyExercise)=>e.fen.split(' ')[1]==='w'?'White':'Black';
const lower=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,'');
const searchable=new Map(allExercises.map(e=>[e.id,lower([e.title,categories[e.category],e.prompt,e.goal?.kind??'',...e.tags].join(' '))]));

export function AcademyBrowser({data,setData,onOpen}:BrowserProps){
  const [expanded,setExpanded]=useState(false);
  const [query,setQuery]=useState(''),[category,setCategory]=useState(''),[kind,setKind]=useState('');
  const [page,setPage]=useState(0);
  const active=data.academy?.active;
  const resume=active&&exerciseAt(active);
  const stats=academyStats(data);
  const records=academyRecords(data);
  const due=[...records.values()].filter(row=>isDue(row,'next-academy')).sort((a,b)=>a.due.localeCompare(b.due));
  const savedKeys=data.academy?.saved??[];
  const available=allExercises.filter(e=>{
    if(category&&e.category!==category)return false;
    if(kind==='goal'&&!e.goal || kind==='quick'&&e.goal || kind==='due'&&!due.some(r=>r.exerciseId===e.id))return false;
    return lower(query.trim()).split(/\s+/).every(word=>searchable.get(e.id)!.includes(word));
  });
  const pages=Math.ceil(available.length/perPage),current=Math.max(0,Math.min(page,pages-1));
  function start(ids:string[]){setData(d=>startAcademy(d,ids));onOpen();}
  function reset(){setQuery('');setCategory('');setKind('');setPage(0);}
  return <section className="academy-shelf" aria-label="Chess Academy">
    <div className="academy-intro">
      <div>
        <span className="eyebrow">CHESS ACADEMY · {positionsCount} POSITIONS</span>
        <h2>What would you like to practice?</h2>
        <p>{stats.solved} solved · {stats.goals} {stats.goals===1?'goal':'goals'} met · {bonusLabel(stats.bonuses)}</p>
      </div>
      <div className="academy-actions">
        {resume&&<button onClick={onOpen}>Resume drill · {active.cursor+1}/{active.ids.length}</button>}
        {!!due.length&&<button onClick={()=>start(due.slice(0,6).map(r=>r.exerciseId!))}>Revisit due · {due.length}</button>}
        <button className="primary" aria-expanded={expanded} aria-controls="academy-browser" onClick={()=>setExpanded(v=>!v)}>
          <Icon name="learn"/>{expanded?'Close catalog':'Browse academy'}</button>
      </div>
    </div>
    {!!savedKeys.length&&<details className="academy-saved">
      <summary>Saved for guided practice · {savedKeys.length}</summary>
      <p>Saved positions get first choice of the two game slots in your next guided session. Extra saves stay here.</p>
      <div className="academy-actions">{savedKeys.map((key,i)=>{
        const m=data.practice.find(r=>practiceKey(r)===key)?.moment;
        return m&&<button key={key} onClick={()=>{setData(d=>practiceNow(d,m));onOpen();}}>Retry {i+1} · {sanFor(m.fen,m.played)}</button>;
      })}</div>
    </details>}
    {expanded&&<div id="academy-browser">
      <div className="academy-search">
        <input type="search" aria-label="Search academy" placeholder="Search openings, forks, pawn endings…" value={query} onChange={ev=>{setQuery(ev.target.value);setPage(0);}}/>
        <select aria-label="Practice format" value={kind} onChange={ev=>{setKind(ev.target.value);setPage(0);}}>
          <option value="">All formats</option><option value="quick">Quick puzzles</option>
          <option value="goal">Playable scenarios</option><option value="due">Due for review</option>
        </select>
      </div>
      <div role="group" aria-label="Academy topics" className="academy-actions academy-topics">
        {[['','All topics'],...Object.entries(categories)].map(([key,label])=><button key={key} aria-pressed={category===key}
          onClick={()=>{setCategory(key);setPage(0);}}>{label}</button>)}
      </div>
      <div className="academy-match"><span aria-live="polite">{available.length} {available.length===1?'exercise':'exercises'}</span>
        {(query||category||kind)&&<button className="text-button" onClick={reset}>Clear filters</button>}</div>
      {resume&&<p className="academy-note">A new drill replaces the paused drill. Your guided session and earned results stay saved.</p>}
      <div className="academy-list">{available.slice(current*perPage,(current+1)*perPage).map(e=>{
        const record=records.get(e.id);
        const score=data.academy?.progress[e.id];
        return <button className="academy-pick" key={e.id} onClick={()=>start([e.id])}>
          <span className="academy-label"><Icon name={e.goal?'play':'target'}/>{e.goal?'Scenario':'Quick puzzle'} · {colorOf(e)}</span>
          <strong>{e.title}</strong><span>{e.prompt}</span>
          <small>{score?.bonus?'★ Bonus earned':record?.missed?'Revisit':record?.attempts?'Completed':categories[e.category]}<Icon name="next"/></small>
        </button>;
      })}</div>
      {available.length===0&&<p>Try a different chess term or clear the filters.</p>}
      {pages>1&&<div className="academy-pages">
        <button disabled={!current} onClick={()=>setPage(current-1)} aria-label="Previous exercises"><Icon name="previous"/></button>
        <span>Page {current+1} of {pages}</span>
        <button disabled={current+1===pages} onClick={()=>setPage(current+1)} aria-label="Next exercises"><Icon name="next"/></button>
      </div>}
    </div>}
  </section>;
}

// A drill has a private worker. A paused computer turn can be resumed after a
// reload. An obsolete response cannot play into another drill, review or game.
function useReply(s:Drill,e:AcademyExercise,shouldReply:boolean,fen:string,{data,setData}:Props){
  const [error,setError]=useState('');
  const [generation,restart]=useState(0);
  const difficulty=data.current.difficulty;
  useEffect(()=>{
    setError('');
    if(!shouldReply)return;
    let current=true;
    const engine=new Engine();
    const skill={Gentle:2,Steady:9,Challenging:18}[difficulty];
    engine.analyze(fen,550,1,skill,undefined,{initialFen:e.fen,moves:s.moves})
      .then(analysis=>{
        if(!current||analysis.fen!==fen)return;
        const reply=analysis.bestmove??analysis.lines[0]?.move;
        if(!reply||!new Chess(fen).moves({verbose:true}).some(m=>m.lan===reply))throw new Error('No legal reply. Restart to continue.');
        setData(d=>moveAcademy(d,reply,s));
      }).catch(error=>{if(current)setError(error instanceof Error?error.message:'Unable to load the local engine.');});
    return ()=>{current=false;engine.dispose();};
  },[s,e.fen,fen,shouldReply,generation,difficulty,setData]);
  return {error,restart:()=>restart(n=>n+1),difficulty};
}

function lineRequest(e:AcademyExercise):ReplayRequest{
  const board=new Chess(e.fen);
  const pv=[e.accepted[0],...e.continuation].map(m=>board.move(m).lan);
  return {position:{initialFen:e.fen,moves:[]},lines:[{label:'Example',pv}],limit:pv.length};
}
export function AcademyView(props:ViewProps){
  const {data,setData,onExit,onReview}=props;
  const s=data.academy?.active;
  if(!s)return <button onClick={onExit}>Back to academy</button>;
  const e=exerciseAt(s);
  function exit(){
    setData(closeAcademy);
    if(s?.reviewId&&s.ply!==undefined)onReview(s.reviewId,s.ply);
    else onExit();
  }
  const back=<button onClick={exit}><Icon name="back"/> {s.reviewId?'Back to review':'Back to academy'}</button>;
  if(!e)return <section className="session-summary"><span className="eyebrow">DRILL COMPLETE</span>
    <h2>{s.completed} of {s.ids.length} completed</h2>
    <p>{bonusLabel(s.bonuses)}. Missed and revealed ideas stay due. Skips keep their schedule.</p>{back}</section>;
  return <DrillBoard key={s.id+'-'+s.cursor} {...props} s={s} e={e} back={back}/>;
}

function DrillBoard(props:ViewProps&{s:Drill;e:AcademyExercise;back:React.ReactNode}){
  const {data,setData,e,s,back}=props;
  const [preview,setPreview]=useState<ReplayRequest>();
  const {board,result,player,count}=playExercise(e,s.moves);
  const done=result.state!=='playing';
  const opponent=!done&&board.turn()!==player;
  const {error,restart,difficulty}=useReply(s,e,opponent,board.fen(),props);
  const solution=useMemo(()=>lineRequest(e),[e.id,e.fen]);
  const first=solution.lines[0].pv[0];
  const hint=s.hint===1?(board.isCheck()?'Your king is in check. Consider captures, blocks and escapes.':'Check forcing moves and look at what your opponent could do next.')
    :s.hint===2?e.hint:'Try '+e.accepted[0]+' as your first move.';
  const priorBonus=data.academy?.progress[e.id]?.bonus;
  const canBonus=e.goal?.bonusMoves&&s.credited&&!priorBonus;
  const complete=s.cursor+1===s.ids.length;
  return <div className="study-layout academy-drill">
    {preview&&<QuickReplay request={preview} flipped={player==='b'} backTo="practice" onClose={()=>setPreview(undefined)}/>}
    <section>
      <div className="session-banner"><strong>{s.moment?'From your game':'Chess Academy'} · {s.cursor+1} of {s.ids.length}</strong>{back}</div>
      <Board fen={board.fen()} flipped={player==='b'} disabled={done||opponent||!!preview} last={s.moves.at(-1)}
         hintMove={s.moves.length?undefined:first} hintLevel={s.hint} onMove={u=>setData(d=>moveAcademy(d,u,s))}
         header={<span className="academy-turn">{done?'Attempt complete':opponent?'Stockfish · '+difficulty:colorOf(e)+' · Your move'}</span>}/>
    </section>
    <section className="coach-card coach-content academy-coach">
      <span className="academy-label"><Icon name={e.goal?'play':'target'}/>{categories[e.category]} · {e.goal?'Scenario':'Quick puzzle'}</span>
      <h2>{e.title}</h2><p>{e.prompt}</p>
      {e.goal&&<div className="academy-counter">
        <progress value={count} max={e.goal.moves} aria-label="Moves used"/>
        <span>{count} / {e.goal.moves} moves</span>
      </div>}
      {!!s.moves.length&&<p className="academy-moves">{board.history().join('  ')}</p>}
      {opponent&&<div role="status">{error?<><p>{error}</p><button onClick={restart}>Restart engine</button></>:'Stockfish is choosing a reply…'}</div>}
      {done&&<div className="academy-outcome" role="status">
        <strong>{result.bonus?'★ Bonus earned':result.state==='solved'?(e.goal?'Goal met':'Solved'):s.bonusMode?'Goal kept · Try the bonus again':'Try again'}</strong>
        <p>{result.reason}</p>
      </div>}
      {s.credited&&done&&<p className="academy-note"><strong>Coach’s example · </strong>{e.explanation}</p>}
      {!!s.hint&&!s.credited&&s.moves.length===0&&<p className="hint-box">Hint {s.hint} of 3 · {hint}</p>}
      <div className="academy-actions">
        {!done&&!opponent&&!s.credited&&!s.moves.length&&<button disabled={s.hint===3} onClick={()=>setData(d=>hintAcademy(d))}>
          <Icon name="hint"/>{s.hint===2?'Reveal first move':'Give me a hint'}</button>}
        {!!s.moves.length&&(!s.credited||!!canBonus)&&<button className={done?'primary':''} onClick={()=>setData(retryAcademy)}>
          <Icon name="replay"/>{canBonus?'Try the bonus':done?'Retry position':'Start over'}</button>}
        <button className={s.credited?'primary':''} onClick={()=>setData(nextAcademy)}>{s.credited?complete?'Finish drill':'Next position':'Skip position'}</button>
      </div>
      {!opponent&&<WatchButton onClick={()=>{setData(d=>hintAcademy(d,true));setPreview(solution);}}>
        {s.credited||s.hint===3?'Watch example':'Reveal and watch example'}
      </WatchButton>}
      {s.recorded&&!s.credited&&<p className="muted">This idea stays due, even after a successful retry.</p>}
      {s.bonusMode&&<p className="muted">Your completed goal is safe. Bonus attempts leave your practice schedule untouched.</p>}
      <p className="muted">{e.goal?'Your opponent may choose a different reply than the example. ':''}Progress saves here. Your game stays paused.</p>
      {s.ids.length>1&&<div className="academy-track" aria-label="Drill positions">
        {s.ids.map((id,i)=><div key={id} aria-current={i===s.cursor?'step':undefined}><span>{i+1}</span>{byExerciseId.get(id)?.title??'Your original position'}</div>)}
      </div>}
    </section>
  </div>;
}
