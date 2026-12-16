import {coachPreset,coachingMode,type CoachingPreset} from './coachingPreferences';
import type {CoachPreferences} from './types';

const modes:{id:CoachingPreset;label:string;summary:string}[]=[
 {id:'play',label:'Just play',summary:'Automatic replies, no pauses.'},
 {id:'opening',label:'Opening help',summary:'Opening ideas with automatic replies.'},
 {id:'full',label:'Full coaching',summary:'Review each move before the computer replies.'},
];
const options:[keyof Pick<CoachPreferences,'enabled'|'threats'|'openings'|'plans'|'suggestions'|'captures'|'lineCommentary'|'pauseAfterMove'>,string][]=[
 ['enabled','Show coach assistance'],['openings','Show opening help'],['threats','Show threat checks'],['plans','Show position plans'],['suggestions','Show suggested moves'],['captures','Show capture inspection'],['lineCommentary','Explain moves as they play'],['pauseAfterMove','Pause after my moves'],
];
export default function CoachingControls({prefs,onChange,exploring,showTracker,onTracker}:{showTracker:boolean;onTracker:(show:boolean)=>void;prefs:CoachPreferences;onChange:(prefs:CoachPreferences)=>void;exploring:boolean}){
 const mode=coachingMode(prefs);
 const change=(key:typeof options[number][0],checked:boolean)=>{
  const assistanceOption=['threats','openings','plans','suggestions','captures'].includes(key);
  onChange({...prefs,[key]:checked,...(checked&&assistanceOption?{enabled:true}:{})});
 };
 return <section className="coaching-controls" aria-label="Play & coaching">
  <div className="coaching-controls-heading"><strong>Play & coaching</strong></div>
  <div className="coaching-presets" role="group" aria-label="Coaching presets">{modes.map(item=><button key={item.id} aria-pressed={mode===item.id} onClick={()=>onChange(coachPreset(prefs,item.id))}>{item.label}</button>)}</div>
  <p className="coaching-mode-summary">{modes.find(item=>item.id===mode)?.summary??`${prefs.pauseAfterMove===false?'Automatic replies':'Pause after each move'}.`}</p>
  {exploring&&<p className="coaching-exploration-note">Your real game is paused while exploring. Use Return to game to resume it with these settings.</p>}
  <details className="coaching-customize"><summary>Customize help{mode==='custom'?' · Custom':''}</summary>
   <label className="coaching-detail-choice">Explanation length<select aria-label="Explanation length" value={prefs.detail??'detailed'} onChange={e=>onChange({...prefs,detail:e.target.value as 'brief'|'detailed'})}><option value="brief">Short explanations</option><option value="detailed">Longer explanations</option></select></label>
   <div className="coaching-option-grid"><label><input type="checkbox" checked={showTracker} onChange={e=>onTracker(e.target.checked)}/><span>Live opening names</span></label>{options.map(([key,label])=><label key={key}><input type="checkbox" checked={prefs[key]??true} onChange={e=>change(key,e.target.checked)}/><span>{label}</span></label>)}</div>
   <p>Turn on only the help you need. Suggested moves are optional; opening help can stay on without pausing play.</p>
  </details>
 </section>;
}
