import {useMemo} from 'react';
import type {Move} from 'chess.js';
import {lineSan,sanFor} from './chess';
import {decisionLines,WatchButton,type Watch} from './QuickReplay';
import {quickSteps} from './quickLine';
import type {GameSession,LearningMoment} from './types';
import {explainMove} from './coach';

interface Props {
  game:GameSession;
  move:Move;
  busy:boolean;
  expanded:boolean;
  onToggle:()=>void;
  onWatch:Watch;
  onContinue:()=>void;
  onRetry:()=>void;
  onSave:(moment:LearningMoment)=>void;
  onExplore:(pv:string[],step:number)=>void;
  onCalculate:()=>void;
}

export default function MoveFeedback({game,move,busy,expanded,onToggle,onWatch,onContinue,onRetry,onSave,onExplore,onCalculate}:Props) {
  // Reopening a pending move should show the same results. A similar board
  // reached by a different move order can have a different repetition history.
  const {position,moment,lines,reply,notes}=useMemo(()=>{
    const position={initialFen:game.initialFen,moves:game.moves.slice(0,-1)};
    const moment=[...game.moments].reverse().find(m=>m.played===move.lan&&m.fen===move.before&&
      (!m.position||(m.position.initialFen===position.initialFen&&m.position.moves.join(' ')===position.moves.join(' '))));
    const lines=moment?decisionLines(moment):[];
    const reply=moment?.playedLine&&quickSteps(position,moment.playedLine.pv,2)[1];
    const notes=explainMove(move.before,move.lan);
    return {position,moment,lines,reply,notes};
  },[game,move.before,move.lan]);
  const played=moment?.playedLine,alternative=moment&&moment.best!==moment.played?sanFor(moment.fen,moment.best):null;
  const watch=(selected:number,pauseAt?:number)=>onWatch({position,lines,selected,pauseAt,onExplore});
  return <div className="coach-content move-feedback">
    <span className="tag calculated">Your move · {move.san}</span>
    <h3>{moment?moment.loss>=150?'A useful moment to revisit':'The idea behind your move':busy?'Checking your move…':'Pause and reflect.'}</h3>
    <p>{moment?.explanation??notes[0].text}</p>
    {played?<div className="watch-box">
      <div className="watch-box-label">What could happen next?</div>
      {reply&&<p>One possible reply is <strong>{reply.san}</strong>. {reply.caption}</p>}
      <div className="watch-choices">
        <WatchButton onClick={()=>watch(0)}>Watch my line</WatchButton>
        {alternative&&lines.length>1&&<WatchButton onClick={()=>watch(1)}>Compare with {alternative}</WatchButton>}
      </div>
    </div>:!busy&&<button className="secondary wide" onClick={onCalculate}>Analyze my move</button>}
    <button className="text-button why-toggle" aria-expanded={expanded} onClick={onToggle}>{expanded?'Less detail ↑':'Why this move? ↓'}</button>
    {expanded&&<div className="evidence">
      {moment&&notes.map((item,i)=><div key={i}><span className={'tag '+item.kind}>{item.kind==='principle'?'Planning idea':'Board fact'}</span><p>{item.text}</p></div>)}
      {played&&<div>
        <small>Possible line · depth {played.depth} · select any move to pause there</small>
        <div className="feedback-moves">{lineSan(move.before,played.pv).map((san,i)=>
          <button key={i} onClick={()=>watch(0,i+1)}>{san}</button>)}</div>
      </div>}
      {!played&&<p>{busy?'Checking possible replies…':'Analyze this position to see possible replies.'}</p>}
      {moment&&<button className="text-button" onClick={()=>onSave(moment)}>Save this position for practice</button>}
    </div>}
    <button className="primary wide" disabled={busy} onClick={onContinue}>Let the computer reply →</button>
    <button className="secondary wide" onClick={onRetry}>Try a different move</button>
  </div>;
}
