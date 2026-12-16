import {useEffect, useMemo, useRef, useState} from 'react';
import {Chess} from 'chess.js';
import Board from './Board';
import Icon from './Icon';
import QuickReplay, {decisionLines, WatchButton, type ReplayRequest} from './QuickReplay';
import {lineSan, replay, sanFor, scoreLabel} from './chess';
import {explainMove} from './coach';
import {Engine} from './engine';
import {branchOf, createStudy, playInStudy, studyPosition} from './exploration';
import {exercises} from './lessons';
import {makeReviewMoment, reviewHighlights, reviewInsight, reviewTimeline, type ReviewInsight} from './review';
import type {GameReview, LearningMoment, LessonExercise} from './types';
import './review.css';

type Props = {
  review:GameReview;
  onChange:(fn:(r:GameReview)=>GameReview)=>void;
  onSave:(m:LearningMoment)=>void;
  onLesson:(e:LessonExercise)=>void;
  onExit:()=>void;
  exitLabel?:string;
  onBackToGame?:()=>void;
  onPracticeNow?:(m:LearningMoment)=>void;
  saved?:(m:LearningMoment)=>boolean;
};

function useReviewEngine({review,onChange}:Props, decisions:ReturnType<typeof reviewTimeline>['steps']){
  const [engine]=useState(()=>new Engine());
  const generation=useRef(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [status,setStatus]=useState('');
  function cancel(){
    generation.current++;
    engine.cancel();
    setBusy(false);
  }
  async function analyze(){
    cancel();
    const token=generation.current;
    setBusy(true);
    setError('');
    const analyzed=new Set(review.entries.map(e=>e.ply));
    try{
      for(const {ply,uci,number,before} of decisions){
        if(analyzed.has(ply))continue;
        const history={initialFen:review.position.initialFen,moves:review.position.moves.slice(0,ply)};
        const {time,skill}=review.search;
        setStatus(`Analyzing move ${number}…`);
        const a=await engine.analyze(before,time,3,skill,undefined,history);
        if(token!==generation.current)return;
        const best=a.lines[0];
        if(!best)throw new Error('Stockfish returned no comparison. Resume to retry.');
        const played=a.lines.find(l=>l.move===uci) ??
          (await engine.analyze(before,time,1,skill,[uci],history)).lines.find(l=>l.move===uci);
        if(token!==generation.current)return;
        if(!played)throw new Error('Stockfish returned no line for your move. Resume to retry.');
        const moment=makeReviewMoment(review,ply,best,played);
        onChange(r=>r.id!==review.id || r.entries.some(e=>e.ply===ply)?r:{
          ...r,
          entries:[...r.entries,{ply,moment}],
          selectedPly:r.selectedPly??(r.entries.length?undefined:ply)
        });
      }
    }catch(e){
      if(token===generation.current && (e as Error).name!=='AbortError')setError((e as Error).message);
    }finally{
      if(token===generation.current)setBusy(false);
    }
  }
  // The parent keys this view by review ID. Neither a saved comparison nor
  // moving through the timeline should restart a search that was cancelled.
  useEffect(()=>{
    if(!review.study && review.entries.length<decisions.length)void analyze();
    return ()=>{generation.current++;engine.dispose();};
  },[review.id]);
  return {busy,status,error,cancel,analyze};
}

const lessonIds:Partial<Record<ReviewInsight['tag'],string>>={
  fork:'forks-pins-1',pin:'forks-pins-4',mate:'mate-one-1',defense:'threats-3',
  promotion:'promotion-lab-3',capture:'calculation-1','king safety':'ruy-3',
  development:'activity-2',endgame:'endgames-2'
};

export default function ReviewView(props:Props){
  const {review,onChange,onExit,onBackToGame,onSave,onPracticeNow,onLesson,saved}=props;
  const [preview,setPreview]=useState<ReplayRequest|null>(null);
  const [attempt,setAttempt]=useState<string>();
  const [revealed,setRevealed]=useState(false);
  const position=review.position;
  const {steps,finished}=useMemo(()=>reviewTimeline(position),[position]);
  const decisions=useMemo(()=>steps.filter(s=>s.color===review.color),[steps,review.color]);
  const {busy,status,error,cancel,analyze}=useReviewEngine(props,decisions);
  const highlights=useMemo(()=>reviewHighlights(review),[review.entries]);
  const highlightIndex=Math.min(review.selected,highlights.length-1);
  const ply=review.selectedPly??highlights[highlightIndex]?.ply??decisions[0]?.ply??0;
  const current=steps[ply];
  const moment=review.entries.find(e=>e.ply===ply)?.moment;
  const insight=moment?reviewInsight(moment):undefined;
  const lessonId=insight && lessonIds[insight.tag];
  const related=lessonId && exercises.find(e=>e.id===lessonId);
  const own=current?.color===review.color;
  const complete=review.entries.length===decisions.length;
  const all=review.everyMove || !decisions.length;
  const study=review.study;
  const branch=study && branchOf(study);
  const root={initialFen:position.initialFen,moves:position.moves.slice(0,ply)};
  const board=study ? replay(studyPosition(study)) : new Chess(current?.before??position.initialFen);
  if(attempt && !study)board.move(attempt);
  const count=review.entries.length;
  const exitLabel=props.exitLabel??(finished?'Back to results':'Back to library');
  const showLines=!!moment && (revealed||!!study);
  const same=moment && moment.played===moment.best;
  const evidence=showLines?explainMove(moment.fen,moment.best):[];
  const original=moment && !same && !study && !attempt && revealed;
  const inTop=highlights.some(e=>e.ply===ply);

  // Pin the visible decision by move in the game, even if later analysis
  // changes its rank. This also upgrades older saves with just a card index.
  useEffect(()=>{
    if(current && review.selectedPly===undefined && (count>0||all)){
      onChange(r=>r.selectedPly===undefined?{...r,selectedPly:ply}:r);
    }
  },[review.selectedPly,ply,count,all]);

  function choose(next:number,everyMove=all){
    if(!steps[next])return;
    setAttempt(undefined);
    setRevealed(false);
    setPreview(null);
    const selected=Math.max(0,highlights.findIndex(h=>h.ply===next));
    onChange(r=>({...r,selectedPly:next,selected,everyMove,study:undefined}));
  }
  function explore(pv:string[],label:string,step=0){
    cancel();
    setRevealed(true);
    setAttempt(undefined);
    const next={...createStudy(root,label,pv),step};
    onChange(r=>({...r,selectedPly:ply,study:next}));
  }
  function reveal(){
    setAttempt(undefined);
    setRevealed(true);
  }
  function watch(move:string){
    if(!moment)return;
    const lines=decisionLines(moment);
    setPreview({position:root,lines,selected:lines.findIndex(l=>l.pv[0]===move),
      limit:Math.max(...lines.map(l=>l.pv.length)),onExplore:(pv,step)=>explore(pv,'Review line',step)});
  }
  function leave(action:()=>void){
    cancel();
    action();
  }
  function stepStudy(step:number){
    onChange(r=>({...r,study:{...r.study!,step}}));
  }
  return <div className="review-page">
    {preview && <QuickReplay request={preview} flipped={review.color==='b'} backTo="review"
      onBackToGame={onBackToGame && (()=>leave(onBackToGame))} onClose={()=>setPreview(null)}/>}
    <div className="return-dock">
      {onBackToGame && <button className="primary" onClick={()=>leave(onBackToGame)}><Icon name="back"/>Back to my game</button>}
      <button className={onBackToGame?'':'primary'} onClick={()=>leave(onExit)}>{!onBackToGame && <Icon name="back"/>}{exitLabel}</button>
      {study && <button onClick={()=>{setRevealed(true);onChange(r=>({...r,study:undefined}));}}>Return to review</button>}
    </div>
    <div className="review-tools">
      <div className="review-progress">
        <div>
          <strong>Review as {review.color==='w'?'White':'Black'}</strong>
          <span>{count} / {decisions.length} {decisions.length===1?'move':'moves'} analyzed</span>
        </div>
        <progress max={decisions.length||1} value={count} aria-label="Review progress"/>
        <small>{!decisions.length?'No moves by this side.':busy?status:complete?'All comparisons saved.':'Analysis paused. Completed comparisons are saved.'}</small>
      </div>
      <div className="review-actions">
        {busy && <button onClick={cancel}><Icon name="pause"/>Cancel analysis</button>}
        {!busy && !complete && !error && <button onClick={()=>void analyze()}>Resume analysis</button>}
        {error && <button onClick={()=>void analyze()}>Restart engine</button>}
        {complete && <small>Stockfish · Local</small>}
      </div>
    </div>
    {error && <p role="alert">{error}</p>}
    {current && <div className="study-layout">
      <section>
        {study && <p className="review-exploring">Exploring review · game unchanged</p>}
        <Board header={<strong className="review-board-label">{study?`Line · ${study.step} / ${branch!.moves.length}`:current.label}</strong>}
          fen={board.fen()} flipped={review.color==='b'}
          disabled={study?board.isGameOver():!own||!!attempt||revealed}
          last={study?branch!.moves[study.step-1]:attempt??position.moves[ply-1]}
          comparisonArrows={original?[{move:moment.played,kind:'original'},{move:moment.best,kind:'alternative'}]:[]}
          onMove={uci=>{
            if(study){
              onChange(r=>({...r,study:playInStudy(r.study!,uci)}));
            }else{
              setAttempt(uci);
              onChange(r=>({...r,selectedPly:ply}));
            }
          }}/>
        {study && <div className="review-actions">
          <button disabled={!study.step} onClick={()=>stepStudy(study.step-1)}>Previous</button>
          <button disabled={study.step>=branch!.moves.length} onClick={()=>stepStudy(study.step+1)}>Next</button>
          <button onClick={()=>stepStudy(0)}>Reset position</button>
          <select aria-label="Review alternatives" value={study.branchId} onChange={e=>{
            const branchId=e.target.value;
            onChange(r=>({...r,study:{...r.study!,branchId,step:0}}));
          }}>
            {study.branches.map(b=><option key={b.id} value={b.id}>{b.label}</option>)}
          </select>
        </div>}
      </section>
      <section className="review-content">
        {!study && <div className="review-picker">
          <div className="review-actions" role="group" aria-label="Review mode">
            <button aria-pressed={!all} disabled={!decisions.length} onClick={()=>choose(highlights[0]?.ply??decisions[0].ply,false)}>
              <Icon name="spark"/>Highlights
            </button>
            <button aria-pressed={!!all} onClick={()=>choose(all?ply:0,true)}><Icon name="book"/>Review every move</button>
          </div>
          {all ? <>
            <div className="review-timeline">
              <button aria-label="Previous game move" disabled={ply===0} onClick={()=>choose(ply-1)}><Icon name="previous"/></button>
              <select aria-label="Game move" value={ply} onChange={e=>choose(Number(e.target.value))}>
                {steps.map(s=><option key={s.ply} value={s.ply}>{s.label} · {s.color==='w'?'White':'Black'}</option>)}
              </select>
              <button aria-label="Next game move" disabled={ply===steps.length-1} onClick={()=>choose(ply+1)}><Icon name="next"/></button>
            </div>
            <WatchButton onClick={()=>setPreview({position:{initialFen:position.initialFen,moves:[]},
              lines:[{label:'Game',pv:position.moves}],limit:position.moves.length,pauseAt:ply})}>
              Replay game from here
            </WatchButton>
          </> : highlights.length ? <>
            <div className="review-choices" aria-label="Game highlights">
              {highlights.map(e=><button key={e.ply} aria-pressed={e.ply===ply} onClick={()=>choose(e.ply,false)}>
                <strong>{steps[e.ply].label}</strong><small>{reviewInsight(e.moment).title}</small>
              </button>)}
            </div>
            {!inTop && <small>Still on {current.label}. Choose a highlight above when ready.</small>}
          </> : <small>Highlights will appear as Stockfish finishes checking your moves.</small>}
        </div>}
        <div className="coach-card coach-content review-decision">
          <span className="tag calculated">{study?'Exploring a variation':insight?.title??(own?'Your decision':'Their reply')}</span>
          <h2>{own?'You played':'They played'} {current.san}</h2>
          {!own ? <>
            <p>{explainMove(current.before,current.uci)[0].text.replace(/\byour\b/gi,'their')}</p>
            <WatchButton onClick={()=>setPreview({position:root,lines:[{label:'Their move',pv:[current.uci]}]})}>Watch their move</WatchButton>
          </> : !showLines && <>
            <p>The board starts just before your move. Try a move for {review.color==='w'?'White':'Black'} or reveal the comparison.</p>
            {attempt && <div className="review-retry">
              <p role="status">You tried {sanFor(current.before,attempt)}. {moment ? attempt===moment.best?'That matches Stockfish’s choice.':'Compare the lines to see another idea. Other moves can also work.':'Keep exploring while this comparison is pending.'}</p>
              <button onClick={()=>setAttempt(undefined)}>Retry position</button>
            </div>}
            <button className="primary wide" onClick={reveal} disabled={!moment}>{moment?'Reveal comparison':'Waiting for analysis'}</button>
          </>}
          {showLines && <>
            <p>{insight!.detail}</p>
            {!study && <div className="review-actions">
              <button onClick={()=>setRevealed(false)}>Retry position</button>
              {onPracticeNow && <button className="primary" onClick={()=>leave(()=>onPracticeNow(moment))}>Practice now</button>}
              <button disabled={saved?.(moment)} onClick={()=>onSave(moment)}>{saved?.(moment)?'Saved for later':'Save for later'}</button>
            </div>}
            {!study && !same && <p className="review-key"><span>Gold · Your move</span><span>Aqua · Coach</span></p>}
            {([['Your move',moment.playedLine],['Engine candidate',moment.bestLine]] as const).map(([label,line],index)=>
              line && (!index || !same) && <div className="candidate" key={label}>
                <strong>{label} · {sanFor(moment.fen,line.move)}</strong>
                <small>{scoreLabel(line,review.color)} · Depth {line.depth}</small>
                <p>{lineSan(moment.fen,line.pv).join(' ')}</p>
                {!study && <div className="review-actions">
                  <WatchButton onClick={()=>watch(line.move)}>Watch line</WatchButton>
                  <button onClick={()=>explore(line.pv,label)}>Explore {label.toLowerCase()}</button>
                </div>}
              </div>)}
            <p className="review-caption">These are possible lines. The scores estimate the position at this search depth.</p>
            <details>
              <summary>Why {sanFor(moment.fen,moment.best)}?</summary>
              {evidence.map((e,i)=><p key={i}><span className={`tag ${e.kind}`}>{e.kind==='principle'?'Planning idea':'Board fact'}</span> {e.text}</p>)}
            </details>
            {related && !study && <button className="text-button" onClick={()=>leave(()=>onLesson(related))}>Related lesson · {related.title}</button>}
          </>}
        </div>
      </section>
    </div>}
  </div>;
}
