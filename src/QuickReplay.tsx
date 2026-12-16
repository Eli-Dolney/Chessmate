import {useContext, useEffect, useMemo, useRef, useState} from 'react';
import Board from './Board';
import Icon from './Icon';
import Modal from './Modal';
import {AppearanceContext, BoardViewContext} from './appearance';
import {replay} from './chess';
import {lineTakeaway, quickSteps, type QuickStep} from './quickLine';
import type {CandidateLine, LearningMoment, PositionHistory} from './types';

export interface ReplayRequest {
  position: PositionHistory;
  lines: {label:string; pv:string[]}[];
  selected?: number;
  pauseAt?: number;
  limit?: number;
  onExplore?: (pv:string[], step:number)=>void;
}
export type Watch = (request:ReplayRequest)=>void;

export function candidates(position:PositionHistory, lines:CandidateLine[], selected:number):ReplayRequest {
  return {position, lines:lines.map((line,i)=>({label:'Line '+(i+1),pv:line.pv})), selected};
}

export function decisionLines(moment:LearningMoment) {
  const lines:ReplayRequest['lines']=[];
  const played=moment.playedLine?.pv;
  const best=moment.bestLine?.pv??moment.pv;
  if(played?.[0]===moment.played)lines.push({label:'My move',pv:played});
  if(best[0]===moment.best && (!lines.length||moment.best!==moment.played))lines.push({label:'Coach',pv:best});
  return lines;
}

export function WatchButton({onClick,children}:{onClick:()=>void;children:React.ReactNode}) {
  return <button className="watch-line" aria-haspopup="dialog" onClick={onClick}><Icon name="watch"/>{children}</button>;
}

function notation(step: QuickStep) {
  return step.number+(step.color==='w'?'. ':'… ')+step.san;
}

export default function QuickReplay({request,flipped,onClose,onBackToGame,backTo='game'}:{
  request:ReplayRequest;flipped:boolean;onClose:()=>void;onBackToGame?:()=>void;backTo?:string;
}) {
  const appearance=useContext(AppearanceContext);
  const [view,setView]=useState(appearance.view);
  const lines=useMemo(()=>request.lines.map(line=>({
    label:line.label,steps:quickSteps(request.position,line.pv,request.limit)
  })),[request]);
  const [choice,setChoice]=useState(request.selected??0);
  const [cursor,setCursor]=useState(request.pauseAt??0);
  const [running,setRunning]=useState(request.pauseAt===undefined);
  const [interval,setIntervalMs]=useState(1000);
  const strip=useRef<HTMLDivElement>(null);
  const toggleButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{toggleButton.current?.focus({preventScroll:true});},[choice]);
  const steps=lines[choice]?.steps??[];
  const total=steps.length;
  const step=Math.min(cursor,total);
  const current=steps[step-1];
  const done=step===total;
  const playing=running&&!done;
  const initial=useMemo(()=>total?replay(request.position).fen():'',[request.position,total]);

  // Timer lifetime belongs only to this preview. Choosing a different line, scrubbing,
  // hiding the window or closing the dialog cannot advance the original board.
  useEffect(()=>{
    if(!playing)return;
    const timer=window.setTimeout(()=>setCursor(step+1),step===0?380:interval);
    return ()=>window.clearTimeout(timer);
  },[choice,step,playing,interval]);
  useEffect(()=>{
    const hide=()=>{if(document.hidden)setRunning(false);};
    document.addEventListener('visibilitychange',hide);
    return ()=>document.removeEventListener('visibilitychange',hide);
  },[]);
  useEffect(()=>{
    const list=strip.current;
    if(!list)return;
    const active=list.querySelector<HTMLElement>('[aria-current=step]');
    if(active)list.scrollTop=active.offsetTop+active.offsetHeight/2-list.clientHeight/2;
    else list.scrollTop=0;
  },[choice,step]);

  function seek(next:number) {
    setRunning(false);
    setCursor(Math.min(total,Math.max(0,next)));
  }
  function toggle() {
    if(done)setCursor(0);
    setRunning(!playing);
  }
  const action=done?'Replay':playing?'Pause':'Play';
  const takeAway=done?lineTakeaway(steps):'';
  const next=steps[step];
  return <Modal className="quick-replay" label="Quick replay" onClose={onClose}>
    <div className="replay-frame" onKeyDown={event=>{
      if(event.target instanceof HTMLSelectElement || event.target instanceof HTMLCanvasElement)return;
      if(event.key==='ArrowLeft')seek(step-1);
      else if(event.key==='ArrowRight')seek(step+1);
      else if(event.key==='Home')seek(0);
      else if(event.key==='End')seek(total);
      else if(event.key===' '&&!(event.target instanceof HTMLButtonElement))toggle();
      else return;
      toggleButton.current?.focus({preventScroll:true});
      event.preventDefault();
    }}>
      <div className="replay-header">
        <h2><Icon name="watch"/>Quick replay</h2>
        <div className="replay-exits">
          <button className="replay-back" onClick={onClose}><Icon name="back"/>Back to {backTo}</button>
          {onBackToGame&&<button className="primary" onClick={onBackToGame}>Back to my game</button>}
        </div>
      </div>
      {!total?<p>This line has no playable moves from the selected position.</p>:
      <div className="replay-layout">
        <div className="replay-board">
          <AppearanceContext.Provider value={{...appearance,view}}>
            <BoardViewContext.Provider value={setView}>
              <Board preview fen={current?.fen??initial} flipped={flipped} last={current?.uci} disabled onMove={()=>{}}/>
            </BoardViewContext.Provider>
          </AppearanceContext.Provider>
        </div>
        <div className="replay-options" role="group" aria-label="Possible lines">
          {lines.map(({label,steps},i)=><button key={i} disabled={!steps.length} aria-pressed={choice===i}
            onClick={()=>{if(choice!==i){setChoice(i);setCursor(0);setRunning(true);}}}>
            {label} · {steps[0]?.san??'Unavailable'}
          </button>)}
        </div>
        <section className="replay-info">
          <div className="replay-count"><span>{done?'End of line':playing?'Playing both sides':'Paused'}</span><span>{step} / {total}</span></div>
          <progress value={step} max={total} aria-label="Replay progress"/>
          <div className="replay-caption" aria-live="polite" aria-atomic="true">
            <h3>{current?notation(current):'Starting position'}</h3>
            <p>{current?.caption??(lines.length>1?'Compare the moves from here.':'Watch both sides from here.')}</p>
          </div>
          <div className="replay-transport">
            <button aria-label="Previous move" title="Previous move (←)" disabled={!step} onClick={()=>seek(step-1)}><Icon name="previous"/></button>
            <button ref={toggleButton} className="primary replay-toggle" onClick={toggle}><Icon name={done?'replay':playing?'pause':'watch'}/>{action}</button>
            <button aria-label="Next move" title="Next move (→)" disabled={done} onClick={()=>seek(step+1)}><Icon name="next"/></button>
            <select aria-label="Replay speed" value={interval} onChange={e=>setIntervalMs(Number(e.target.value))}>
              <option value="2500">Slow</option><option value="1000">Quick</option><option value="550">Fast</option>
            </select>
          </div>
          <div className="replay-sequence" ref={strip} role="group" aria-label="Jump to a move">
            {steps.map((item,i)=><button key={i} aria-current={step===i+1?'step':undefined} data-past={step>i+1}
              aria-label={notation(item)+' · '+item.caption} onClick={()=>seek(i+1)} title={item.caption}>
              {(item.color==='w'||i===0)&&<span>{item.number}{item.color==='w'?'.':'…'}</span>}{item.san}
            </button>)}
          </div>
          {!playing&&next&&<div className="replay-up-next"><strong>Next in this line · {notation(next)}</strong><p>{next.caption}</p></div>}
          <div className="replay-foot">
            <p>{takeAway||'One possible continuation. Your game stays paused.'}</p>
            {request.onExplore&&<button onClick={()=>{onClose();request.onExplore!(steps.map(s=>s.uci),step);}}><Icon name="branch"/>Explore this line</button>}
          </div>
        </section>
      </div>}
    </div>
  </Modal>;
}
