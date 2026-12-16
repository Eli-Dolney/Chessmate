import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {Chess,type Color} from 'chess.js';
import Board,{Piece} from './Board';
import StyleStudio from './StyleStudio';
import Modal from './Modal';
import QuickReplay,{WatchButton,candidates,type ReplayRequest} from './QuickReplay';
import MoveFeedback from './MoveFeedback';
import {useAmbient} from './ambient';
import ExplorationControls from './ExplorationControls';
import MoveComparison,{comparisonArrows} from './MoveComparison';
import LinePlayer from './LinePlayer';
import LineCoach from './LineCoachPanel';
import CoachingControls from './CoachingControls';
import {isQuietPlay} from './coachingPreferences';
import {buildContinuation} from './linePlayback';
import CoachAssistance from './CoachAssistance';
import OpeningLibrary from './OpeningLibrary';
import OpeningLab from './OpeningLab';
import LiveOpening from './LiveOpening';
import Icon from './Icon';
import TrainingView from './TrainingView';
import FocusPractice from './FocusPractice';
import ReviewView from './ReviewView';
import {GameResults} from './GameResults';
import Statistics from './Statistics';
import {finishGame,retryPosition,sameHistory,type Finding} from './records';
import {AcademyBrowser,AcademyView} from './Academy';
import {practiceNow,saveForLater,isSavedForLater,consumeSave} from './academyPractice';
import {buildTraining,buildFocusedTraining,addPractice,momentRecord} from './training';
import {createReview} from './review';
import {createStudy,rememberOriginal,decisionKey,branchOf,studyPosition,playInStudy,addStudyLine,applicableMove} from './exploration';
import {AppearanceContext,BoardViewContext,presets,roomFor} from './appearance';
import {Engine} from './engine';
import {defaults,loadData,saveData,StaleTabError,validateBackup,backupFile,importPgn,schedule,isDue} from './storage';
import {newGame,replay,uciMove,sanFor,lineSan,score,scoreLabel,resultLabel} from './chess';
import {inspectPosition,explainMove,progressiveHint} from './coach';
import {modules,exercises,recognizedLessons} from './lessons';
import type {Analysis,AppData,CoachPreferences,CandidateLine,CoachingEvidence,Difficulty,LessonExercise,LearningMoment,PracticeRecord,Exploration,PositionHistory,GameSession} from './types';


function download(name:string,text:string,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function Evidence({items,onShow}:{items:CoachingEvidence[];onShow?:(squares:string[])=>void}){return <div className="evidence">{items.map((e,i)=><div key={i}><span className={`tag ${e.kind}`}>{e.kind==='principle'?'Planning idea':e.kind==='calculated'?'Engine line':'Board fact'}</span><p>{e.text}</p>{e.squares?.length&&onShow?<button className="show-squares" onClick={()=>onShow(e.squares!)}>◎ Show on board</button>:null}</div>)}</div>;}
export default function App(){
 const [data,setData]=useState<AppData>(defaults),[loaded,setLoaded]=useState(false),[tab,setTab]=useState<'play'|'learn'|'library'|'training'|'review'|'results'|'stats'|'academy'>('play');
 const [status,setStatus]=useState('Engine ready to start'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [dataIssue,setDataIssue]=useState<{message:string;kind:'load'|'save'|'import'|'conflict';detail?:string}|null>(null);
 const [preview,setPreview]=useState<ReplayRequest|null>(null),[expanded,setExpanded]=useState(false),[analysis,setAnalysis]=useState<Analysis|null>(null),[hint,setHint]=useState(0),[coachMode,setCoachMode]=useState<'default'|'threats'|'compare'|'why'>('default');
 const [exercise,setExercise]=useState<LessonExercise|null>(null),[answer,setAnswer]=useState<{uci:string;correct:boolean}|null>(null);
 const [lessonFlipped,setLessonFlipped]=useState(false);
 const [lineProgress,setLineProgress]=useState<{done:number;total:number}|null>(null),[playbackSpeed,setPlaybackSpeed]=useState(6000);
 const [studio,setStudio]=useState(false),[autoPlay,setAutoPlay]=useState(false),[boardHighlights,setBoardHighlights]=useState<{fen:string;squares:string[]}|null>(null);
 const appearance=data.settings.appearance,quietPlay=isQuietPlay(data.settings.coach);
 const room=roomFor(appearance),ambientState=useAmbient(room);
 const storedExplore=data.explorations.find(s=>s.id===data.activeExplorationId);
 const explore=useMemo(()=>storedExplore?{...storedExplore,fen:replay(storedExplore.root).fen(),pv:branchOf(storedExplore).moves}:null,[storedExplore]);
 const [reviewId,setReviewId]=useState<string|null>(null),[reviewChoice,setReviewChoice]=useState<GameSession|null>(null);
 const [resultId,setResultId]=useState<string|null>(null);
 const [lessonOrigin,setLessonOrigin]=useState<string|null>(null);
 const [endingOrigin,setEndingOrigin]=useState<string|null>(null);
 const [captureAnalysis,setCaptureAnalysis]=useState<Analysis|null>(null);
 function chooseModule(id:string){setSelectedModule(id);requestAnimationFrame(()=>{const heading=lessonHeading.current;if(!heading)return;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});}
 function navigate(next:typeof tab){
   cancelSearch();setAutoPlay(false);setTab(next);setPreview(null);setNotice('');
   window.scrollTo(0,0);
 }
 function openReview(g:GameSession,color=g.player,ply?:number,drill?:LearningMoment){
   const existing=data.reviews.find(r=>r.gameId===g.id&&r.color===color&&sameHistory(r.position,g));
   const r=existing??createReview(g,color,data.reviews);
   const next=ply===undefined?r:{...r,selectedPly:ply,everyMove:false,study:undefined};
   setData(d=>{
     const base={...d,reviews:existing?d.reviews.map(v=>v.id===r.id?next:v):[...d.reviews,next]};
     return drill?practiceNow(base,drill,r.id,ply):base;
   });
   setReviewId(r.id);setReviewChoice(null);
   navigate(drill?'academy':'review');
 }
 function backToReview(id:string,ply?:number){
   const saved=data.reviews.find(r=>r.id===id);
   if(!saved){navigate('learn');return;}
   if(ply!==undefined && saved.selectedPly!==ply)setData(d=>({...d,reviews:d.reviews.map(r=>r.id===id?{...r,selectedPly:ply,study:undefined}:r)}));
   setReviewId(id);navigate('review');
 }
 function showResults(g:GameSession){
   setResultId(g.id);navigate('results');
 }
 function retryEnding(g:GameSession){
   setExercise(null);setAnswer(null);
   const root=retryPosition(g);
   const study=createStudy(root,'Retry ending',g.moves.slice(root.moves.length));
   setEndingOrigin(g.id);setExplore(study);navigate('play');
 }
 function practiceFinding(f:Finding){openReview(f.game,f.game.player,f.ply,f.moment);}
 function requestReview(g:GameSession){if(g.imported)setReviewChoice(g);else openReview(g);}
 function startFocus(focus:string){cancelSearch();setAutoPlay(false);setData(d=>({...d,training:buildFocusedTraining(d,focus)}));setTab('training');}
 function guidedPractice(){cancelSearch();setAutoPlay(false);setData(d=>d.training&&d.training.cursor<d.training.items.length?d:{...d,training:buildTraining(d),trainingRound:d.trainingRound+1});setTab('training');}
 const [decisionAnalysis,setDecisionAnalysis]=useState<{key:string;analysis:Analysis}|null>(null);
 const decisionResult=explore&&decisionAnalysis?.key===decisionKey(explore)&&decisionAnalysis.analysis.lines.some(l=>l.move===branchOf(explore).moves[0])?decisionAnalysis.analysis:null;
 const [comparison,setComparison]=useState<Analysis|null>(null),[assistArrow,setAssistArrow]=useState<string|undefined>();
 const [learningFilter,setLearningFilter]=useState<'all'|'opening'|'foundation'>('all');
 useEffect(()=>{if(!autoPlay||!explore){if(!explore)setAutoPlay(false);return;}if(explore.step>=explore.pv.length){setAutoPlay(false);return;}const timer=setTimeout(()=>setExplore(current=>current?{...current,step:Math.min(current.step+1,branchOf(current).moves.length)}:null),playbackSpeed);return()=>clearTimeout(timer);},[autoPlay,explore,playbackSpeed]);
 const [selectedModule,setSelectedModule]=useState('italian'),[practiceSession,setPracticeSession]=useState(()=>crypto.randomUUID()),[newDialog,setNewDialog]=useState(false),[newColor,setNewColor]=useState<Color>('w'),[newDifficulty,setNewDifficulty]=useState<Difficulty>('Gentle');
 const moveList=useRef<HTMLDivElement>(null);
 useEffect(()=>{const list=moveList.current;if(tab==='play'&&list)list.scrollTop=list.scrollHeight;},[data.current.moves,tab,exercise,explore?.id]);
 const [pgnText,setPgnText]=useState(''),[fileKind,setFileKind]=useState<'backup'|'pgn'>('pgn');
 const lessonHeading=useRef<HTMLHeadingElement>(null);
 const fileRef=useRef<HTMLInputElement>(null),engineRef=useRef<Engine|null>(null),generation=useRef(0),saveChain=useRef(Promise.resolve()),botKey=useRef('');
 if(!engineRef.current)engineRef.current=new Engine(); const engine=engineRef.current;
 const loadedSnapshot=useRef<AppData|null>(null),restoredSnapshot=useRef<AppData|null>(null);
 useEffect(()=>{engine.onStatus=setStatus;loadData().then(d=>{loadedSnapshot.current=d;setData(d);setLoaded(true);setNewColor(d.settings.color);setNewDifficulty(d.settings.difficulty);}).catch(e=>setDataIssue({kind:'load',message:`Saved data could not be opened: ${e.message}. Restore a backup before continuing; existing storage has not been overwritten.`}));return()=>{engine.dispose();};},[]);
 useEffect(()=>{
  if(!loaded||data===loadedSnapshot.current)return;
  loadedSnapshot.current=null;
  const restore=data===restoredSnapshot.current;
  restoredSnapshot.current=null;
  saveChain.current=saveChain.current.then(()=>saveData(data,undefined,restore))
   .then(()=>setDataIssue(issue=>issue?.kind==='save'||issue?.kind==='conflict'?null:issue))
   .catch(e=>setDataIssue(e instanceof StaleTabError?{kind:'conflict',message:e.message}:{kind:'save',message:`Could not save progress: ${e.message}. Export a backup now.`}));
 },[data,loaded]);
 const game=useMemo(()=>replay(data.current),[data.current]);
 const lessonBoard=useMemo(()=>{if(!exercise)return null;const c=new Chess(exercise.fen);if(answer)uciMove(c,answer.uci);return c;},[exercise,answer]);
 const active=lessonBoard??game,activeFen=active.fen();
 const visiblePosition:PositionHistory=explore?studyPosition(explore):exercise?{initialFen:exercise.fen,moves:answer?[answer.uci]:[]}:data.current;
 const visible=useMemo(()=>replay(visiblePosition),[visiblePosition.initialFen,visiblePosition.moves.join(' ')]),visibleFen=visible.fen();
 const player=exercise?new Chess(exercise.fen).turn():data.current.player;
 const flipped=exercise?lessonFlipped:data.settings.flipped;
 const gameOver=game.isGameOver(),due=data.practice.filter(r=>isDue(r,practiceSession));
 const relevant=analysis?.fen===visibleFen?analysis:null;
 const recognized=recognizedLessons(activeFen);
 const liveCommentary:Exploration=useMemo(()=>({id:'live-commentary',root:{initialFen:data.current.initialFen,moves:[]},branches:[{id:'live',label:'Current game',moves:data.current.moves}],branchId:'live',step:data.current.moves.length,label:'Current game'}),[data.current]);
 const showCoachCard=!!exercise||gameOver||data.current.pending||(!quietPlay&&(!data.settings.coach.enabled||data.settings.coach.pauseAfterMove!==false||data.settings.coach.lineCommentary!==false||data.settings.coach.threats||data.settings.coach.plans||data.settings.coach.suggestions||!!explore));
 function changeCoach(coach:CoachPreferences){
  const old=data.settings.coach;
  const onlyDetail=Object.keys({...old,...coach}).every(k=>k==='detail'||old[k as keyof CoachPreferences]===coach[k as keyof CoachPreferences]);
  setExpanded(coach.detail==='detailed');
  if(!onlyDetail){setAutoPlay(false);cancelSearch();setCoachMode('default');}
  setData(d=>({...d,settings:{...d.settings,coach},current:onlyDetail?d.current:{...d.current,pending:!d.activeExplorationId&&!exercise&&coach.pauseAfterMove===false?false:d.current.pending}}));
 }
 function cancelSearch(){setLineProgress(null);generation.current++;engine.cancel();setBusy(false);setAnalysis(null);setComparison(null);setCaptureAnalysis(null);setHint(0);setBoardHighlights(null);setAssistArrow(undefined);setError('');botKey.current='';}
 function setExplore(value:Exploration|null|((s:Exploration|null)=>Exploration|null)){
  cancelSearch();setData(d=>{const current=d.explorations.find(s=>s.id===d.activeExplorationId)??null;
   const next=typeof value==='function'?value(current):value;
   if(!next)return {...d,activeExplorationId:null};
   const {id,root,branches,branchId,step,label,source,originalMove,kind}=next;
   const saved={id,root,branches,branchId,step,label,source,originalMove,kind};
   return {...d,activeExplorationId:id,explorations:d.explorations.some(s=>s.id===id)?d.explorations.map(s=>s.id===id?saved:s):[...d.explorations,saved]};
  });
 }
 function invalidate(){setAutoPlay(false);cancelSearch();setData(d=>({...d,activeExplorationId:null}));setCoachMode('default');setExpanded(false);}
 function beginStudy(root:PositionHistory,pv:string[],label:string,source?:Exploration['source']){setAutoPlay(false);let study=createStudy(root,label,pv,source);if(data.current.pending&&source?.gameId===data.current.id&&root.initialFen===data.current.initialFen&&root.moves.join(' ')===data.current.moves.slice(0,-1).join(' '))study=rememberOriginal(study,data.current.moves.at(-1)!);setExplore(study);setTab('play');}
 function tryMoves(){if(exercise){beginStudy(visiblePosition,[],'Practice position');return;}const prefix=data.current.moves.slice(0,data.current.moves.length-(data.current.pending?1:0));beginStudy({initialFen:data.current.initialFen,moves:prefix},[],data.current.pending?'Try another move':'Your experiment',{gameId:data.current.id,prefix});}
 function beginOpeningLab(previousReply=false,keepCoach=false){
  if(visible.isGameOver()&&!previousReply)return;
  const root=previousReply?{initialFen:data.current.initialFen,moves:data.current.moves.slice(0,-1)}:{initialFen:visiblePosition.initialFen,moves:[...visiblePosition.moves]};
  const source=!previousReply&&!explore&&!exercise&&!data.current.pending&&visible.turn()===data.current.player?{gameId:data.current.id,prefix:[...root.moves]}:undefined;
  const study:Exploration={...createStudy(root,'Opening defenses and setups',previousReply?[data.current.moves.at(-1)!]:[],source),kind:'opening'};
  if(previousReply)study.branches[0].label=`Played reply · ${sanFor(replay(root).fen(),data.current.moves.at(-1)!)}`;
  setAutoPlay(false);setExplore(study);
  if(!keepCoach)setData(d=>({...d,settings:{...d.settings,coach:{...d.settings.coach,lineCommentary:true,detail:'detailed'}}}));
 }
 function chooseOpeningLine(line:string[],label:string){
  if(!explore||!line.length)return;
  try{const next=addStudyLine(explore,line.slice(0,20),label);setAutoPlay(false);setExplore({...next,step:explore.step+1});}catch(e){setError((e as Error).message);}
 }
 function closeStudy(){
  setAutoPlay(false);setExplore(null);setCoachMode('default');
  if(endingOrigin){setResultId(endingOrigin);setEndingOrigin(null);navigate('results');}
  window.scrollTo(0,0);
 }
 function resumeStudy(study:Exploration){setEndingOrigin(null);setAutoPlay(false);setExercise(null);setAnswer(null);setExplore(study);setTab('play');}
 function useStudyMove(){if(!explore)return;const uci=applicableMove(explore,data.current);if(!uci)return;const prefix=explore.source!.prefix;const valid=new Set<string>();const c=new Chess(data.current.initialFen);for(const m of prefix){valid.add(c.fen());uciMove(c,m);}const base={...data.current,moves:[...prefix],pending:false,moments:data.current.moments.filter(m=>valid.has(m.fen))};void move(uci,base);}
 async function replyInStudy(){setAutoPlay(false);if(!explore||visible.isGameOver())return;const study=explore;cancelSearch();const token=generation.current;setBusy(true);try{const a=await engine.analyze(visibleFen,650,1,{Gentle:0,Steady:5,Challenging:12}[data.current.difficulty],undefined,visiblePosition);if(token!==generation.current)return;if(!a.bestmove)throw new Error('No reply returned. Restart the engine and try again.');setExplore(playInStudy(study,a.bestmove));}catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}finally{if(token===generation.current)setBusy(false);}}
 async function compareMoves(moves:string[]){setAutoPlay(false);cancelSearch();const token=generation.current,fen=visibleFen;setBusy(true);try{const lines:CandidateLine[]=[];for(const move of moves.slice(0,3)){const a=await engine.analyze(fen,1000,1,20,[move],visiblePosition);if(token!==generation.current)return;if(a.lines[0])lines.push(a.lines[0]);}setComparison({fen,lines:lines.sort((a,b)=>score(b)-score(a)),elapsed:0});}catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}finally{if(token===generation.current)setBusy(false);}}
 async function playOutLine(rounds:5|10,first?:string){
  if(!explore)return;const study=explore,selected=branchOf(study);
  const existing=first?(selected.moves[0]===first?selected:study.branches.find(b=>b.moves[0]===first)):selected;
  const seed=existing?.moves.length?existing.moves:first?[first]:[];
  setAutoPlay(false);cancelSearch();const token=generation.current,total=(rounds*2) as 10|20;setBusy(true);setLineProgress({done:0,total});
  try{const moves=await buildContinuation(study.root,seed,total,position=>engine.analyze(replay(position).fen(),1000,1,20,undefined,position),()=>token===generation.current,done=>{if(token===generation.current)setLineProgress({done,total});});
   if(token!==generation.current)return;
   if(!moves.length){setNotice('This position has already ended. Step back to explore another line.');return;}
   const label=`${moves[0]===study.originalMove?'Original':'Possible'} ${sanFor(replay(study.root).fen(),moves[0])} · ${rounds} moves`;
   const next=addStudyLine({...study,step:0},moves,label);setExplore({...next,step:0});setAutoPlay(true);
  }catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}finally{if(token===generation.current){setBusy(false);setLineProgress(null);}}
 }
 function toggleLinePlayback(){if(!explore)return;if(autoPlay){setAutoPlay(false);return;}cancelSearch();if(explore.step===explore.pv.length)setExplore({...explore,step:0});setAutoPlay(true);}
 async function compareOriginal(){setAutoPlay(false);
  if(!explore?.originalMove)return;const study=explore,first=branchOf(study).moves[0];if(!first||first===study.originalMove)return;
  cancelSearch();setDecisionAnalysis(null);const token=generation.current,fen=replay(study.root).fen();setBusy(true);
  try{const lines:CandidateLine[]=[];for(const choice of [study.originalMove!,first]){const a=await engine.analyze(fen,1000,1,20,[choice],study.root);if(token!==generation.current)return;const line=a.lines.find(l=>l.move===choice);if(!line)throw new Error('No comparison line returned. Restart the engine and compare again.');lines.push(line);}setDecisionAnalysis({key:decisionKey(study),analysis:{fen,lines,elapsed:2000}});}
  catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}finally{if(token===generation.current)setBusy(false);}
 }
 async function checkCapture(move:string){setAutoPlay(false);cancelSearch();const token=generation.current,fen=visibleFen;setBusy(true);try{const a=await engine.analyze(fen,1000,1,20,[move],visiblePosition);if(token===generation.current)setCaptureAnalysis(a);}catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}finally{if(token===generation.current)setBusy(false);}}
 async function practiceVisible(){const a=relevant??await runAnalysis();if(!a?.lines[0])return;const best=a.lines[0];saveMoment({id:crypto.randomUUID(),fen:a.fen,played:best.move,best:best.move,loss:0,explanation:'Revisit this saved position and compare your candidate with the local engine’s suggestion.',pv:best.pv.slice(0,20)});}
 function updateGame(fn:(g:GameSession)=>GameSession){
   setData(d=>{
     if(d.current.finish)return d;
     const next=fn(d.current);
     return {...d,current:next.moves===d.current.moves?next:finishGame(next)};
   });
 }
 function archiveInto(d:AppData){return d.current.moves.length?[...d.games.filter(g=>g.id!==d.current.id),{...d.current,archived:true}]:d.games;}
 function startGame(){setEndingOrigin(null);setLessonOrigin(null);setResultId(null);invalidate();setExercise(null);setAnswer(null);setTab('play');setData(d=>({...d,settings:{...d.settings,color:newColor,difficulty:newDifficulty,flipped:newColor==='b'},games:archiveInto(d),current:newGame(newColor,newDifficulty)}));setNewDialog(false);setNotice('A fresh board. Take your time.');}
 async function runAnalysis(time=1000){setAutoPlay(false);if(visible.isGameOver())return null;cancelSearch();const token=generation.current,fen=visibleFen;setBusy(true);setError('');try{const a=await engine.analyze(fen,time,3,20,undefined,visiblePosition);if(token!==generation.current)return null;setAnalysis(a);return a;}catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);return null;}finally{if(token===generation.current)setBusy(false);}}
 async function showMode(mode:typeof coachMode){setCoachMode(mode);if(mode==='compare'&&!relevant)await runAnalysis();}
 async function requestHint(){setAutoPlay(false);setCoachMode('default');if(exercise&&!answer&&!explore){setHint(h=>Math.min(h+1,3));return;}const a=relevant??await runAnalysis();if(a?.lines.length)setHint(h=>Math.min(h+1,3));}
 function recordPractice(id:string,correct:boolean,exerciseId?:string,moment?:LearningMoment){setData(d=>{const previous=d.practice.find(p=>p.id===id)??{id,exerciseId,moment,stage:0,due:new Date().toISOString(),lastSession:'',missed:false,attempts:0};const updated=schedule(previous,correct,practiceSession);return consumeSave({...d,practice:[...d.practice.filter(p=>p.id!==id),updated]},updated);});}
 async function move(uci:string,base?:GameSession){
  if(!loaded)return;
  if(explore&&!base){try{setAutoPlay(false);setExplore(playInStudy(explore,uci));}catch(e){setError((e as Error).message);}return;}
  cancelSearch();
  if(base){setAutoPlay(false);setData(d=>({...d,activeExplorationId:null}));}
  if(exercise&&!base){if(answer)return;let san;try{san=uciMove(new Chess(exercise.fen),uci).san;}catch{return;}const correct=exercise.accepted.includes(san);setAnswer({uci,correct});setHint(0);setAnalysis(null);recordPractice(exercise.id,correct,exercise.id.startsWith('moment:')?undefined:exercise.id,data.practice.find(p=>p.id===exercise.id)?.moment);return;}
  const session=base??data.current,board=replay(session);
  if(data.current.finish)return;
  if(board.isGameOver()||session.pending||session.archived||board.turn()!==session.player)return;
  const before=board.fen();try{uciMove(board,uci);}catch{return;}
  if(board.isGameOver()||data.settings.coach.pauseAfterMove===false){setCoachMode('default');updateGame(()=>({...session,moves:[...session.moves,uci],updated:new Date().toISOString(),pending:false}));return;}
  setCoachMode('default');setExpanded(false);
  updateGame(()=>({...session,moves:[...session.moves,uci],updated:new Date().toISOString(),pending:true}));
  await analyzeDecision(session,uci,before);
 }
 async function analyzeDecision(session:PositionHistory,uci:string,before:string){
  const token=generation.current;
  setBusy(true);setError('');
  try{
   const a=await engine.analyze(before,1000,3,20,undefined,session);const best=a.lines[0];
   if(token!==generation.current)return;
   if(!best)throw new Error('No continuation was returned. Try analyzing this move again.');
   const played=a.lines.find(l=>l.move===uci)??(await engine.analyze(before,1000,1,20,[uci],session)).lines.find(l=>l.move===uci);
   if(token!==generation.current)return;
   if(!played)throw new Error('No line was found for your move. Try analyzing it again.');
   const loss=Math.max(0,score(best)-score(played));
   const text=best.move===uci?'Your move is the coach’s top choice in this search.':
    loss<50?`Your move and ${sanFor(before,best.move)} scored about the same in this search.`:
    `The coach prefers ${sanFor(before,best.move)}. Watch how the replies differ.`;
   const moment:LearningMoment={id:crypto.randomUUID(),fen:before,played:uci,best:best.move,loss,explanation:text,pv:best.pv.slice(0,20),position:{initialFen:session.initialFen,moves:[...session.moves]},bestLine:best,playedLine:played};
   updateGame(g=>({...g,moments:[...g.moments.filter(m=>m.fen!==before||m.played!==uci),moment]}));
  }catch(e){if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}finally{if(token===generation.current)setBusy(false);}
 }
 useEffect(()=>{
  if(!loaded||preview||tab!=='play'||exercise||data.activeExplorationId||data.current.pending||data.current.archived||gameOver||game.turn()===data.current.player)return;
  const key=`${data.current.id}:${data.current.moves.join(',')}`;if(botKey.current===key)return;botKey.current=key;
  const token=generation.current;setBusy(true);
  engine.analyze(game.fen(),650,1,{Gentle:0,Steady:5,Challenging:12}[data.current.difficulty],undefined,data.current).then(a=>{
   if(token!==generation.current)return;if(!a.bestmove)throw new Error('Engine returned no legal reply. Restart it to try again.');uciMove(new Chess(game.fen()),a.bestmove);
   updateGame(g=>({...g,moves:[...g.moves,a.bestmove!],updated:new Date().toISOString()}));setAnalysis(null);setHint(0);setCoachMode('default');
  }).catch(e=>{if(token===generation.current&&(e as Error).name!=='AbortError')setError((e as Error).message);}).finally(()=>{if(token===generation.current)setBusy(false);});
 },[loaded,preview,tab,exercise,data.current,gameOver,data.activeExplorationId]);
 useEffect(()=>{if(!loaded||!gameOver||data.current.archived||data.current.imported)return;const moments=data.current.moments.filter(m=>m.played!==m.best&&m.loss>=80).sort((a,b)=>b.loss-a.loss).slice(0,3);setData(d=>{const practice=moments.reduce((records,m)=>addPractice(records,momentRecord(m)),d.practice);return practice===d.practice?d:{...d,practice};});},[gameOver,data.current.moments,loaded]);
 function undo(){if(!exercise&&data.current.finish){retryEnding(data.current);return;}invalidate();if(exercise){setAnswer(null);return;}updateGame(g=>{const count=g.pending?1:g.moves.length>=2&&replay(g).turn()===g.player?2:1;const moves=g.moves.slice(0,Math.max(0,g.moves.length-count));const validPositions=new Set<string>();const c=new Chess(g.initialFen);for(const m of moves){validPositions.add(c.fen());uciMove(c,m);}return {...g,moves,pending:false,moments:g.moments.filter(m=>validPositions.has(m.fen)),updated:new Date().toISOString()};});}
 function startExercise(e:LessonExercise,origin?:string){setLessonOrigin(origin??null);setEndingOrigin(null);invalidate();setExercise(e);setLessonFlipped(new Chess(e.fen).turn()==='b');setAnswer(null);setTab('play');}
 function returnGame(){invalidate();setExercise(null);setAnswer(null);setPreview(null);setLessonOrigin(null);setEndingOrigin(null);setNotice('');setTab('play');window.scrollTo(0,0);}
 function openPractice(r:PracticeRecord){if(r.exerciseId){const e=exercises.find(e=>e.id===r.exerciseId);if(e)startExercise(e);}else if(r.moment){const m=r.moment;startExercise({id:r.id,module:'review',title:'A position from your game',fen:m.fen,accepted:[sanFor(m.fen,m.best)],prompt:'Find the candidate we saved from this position. Compare its consequences with your original move.',hint:explainMove(m.fen,m.best)[0].text,explanation:m.explanation,continuation:lineSan(m.fen,m.pv).slice(1),theme:'tactic'});}}
 function exploreLine(fen:string,pv:string[],label:string){setAutoPlay(false);if(explore&&fen===visibleFen){setExplore(addStudyLine(explore,pv.slice(0,20),label));return;}const c=new Chess(data.current.initialFen),prefix:string[]=[];let matched=c.fen()===fen;for(const m of data.current.moves){if(matched)break;uciMove(c,m);prefix.push(m);matched=c.fen()===fen;}if(matched&&!exercise)beginStudy({initialFen:data.current.initialFen,moves:prefix},pv.slice(0,20),label,{gameId:data.current.id,prefix});else beginStudy({initialFen:fen,moves:[]},pv.slice(0,20),label);}
 function saveMoment(m:LearningMoment){setData(d=>({...d,practice:addPractice(d.practice,momentRecord(m))}));setNotice('Position added to your practice queue (existing positions are kept once).');}
 function importFailure(message:string){setDataIssue(issue=>issue&&issue.kind!=='import'?{...issue,detail:message}:{kind:'import',message});}
 function clearImportIssue(){setDataIssue(issue=>issue?.kind==='import'?null:issue?{...issue,detail:undefined}:null);}
 async function handleFile(file:File){try{if(file.size>100_000_000)throw new Error('Please use a file smaller than 100 MB.');const text=await file.text();if(fileKind==='backup'){const restored=validateBackup(JSON.parse(text));invalidate();setExercise(null);restoredSnapshot.current=restored;setData(restored);setNewColor(restored.settings.color);setNewDifficulty(restored.settings.difficulty);setReviewId(null);setResultId(null);setEndingOrigin(null);setLessonOrigin(null);setPreview(null);setReviewChoice(null);setTab('play');setLoaded(true);setDataIssue(null);setNotice('Backup restored. Games and practice progress are ready.');}else{if(!loaded)throw new Error('Restore a valid backup before importing games.');const g=importPgn(text);setData(d=>({...d,games:[...d.games,g]}));setNotice('Game imported into your library.');setTab('library');clearImportIssue();}}catch(e){importFailure((e as Error).message);}finally{if(fileRef.current)fileRef.current.value='';}}
 function pickFile(kind:'backup'|'pgn'){setFileKind(kind);setTimeout(()=>fileRef.current?.click(),0);}
 function importText(){try{if(!loaded)throw new Error('Restore a valid backup before importing games.');const g=importPgn(pgnText);setData(d=>({...d,games:[...d.games,g]}));setPgnText('');setNotice('Game imported.');clearImportIssue();}catch(e){importFailure((e as Error).message);}}

 function watchLine(request:ReplayRequest){
  setAutoPlay(false);
  setPreview(request);
 }
 function exploreDecision(pv:string[],step:number){
  const prefix=data.current.moves.slice(0,-1);
  const root={initialFen:data.current.initialFen,moves:prefix};
  const study=createStudy(root,'Move comparison',pv,{gameId:data.current.id,prefix});
  setExplore({...rememberOriginal(study,data.current.moves.at(-1)!),step});
  setCoachMode('default');
 }
 const pending=!exercise&&!explore&&!gameOver&&data.current.pending;
 const history=game.history({verbose:true});const lastOpponentMove=history.slice().reverse().find(m=>m.color!==player);const lastMove=exercise?answer?.uci:data.current.moves.at(-1);
 const allGames=[data.current,...data.games];
 const selectedReview=data.reviews.find(r=>r.id===reviewId);
 const reviewedGame=selectedReview&&allGames.find(g=>g.id===selectedReview.gameId&&sameHistory(g,selectedReview.position));
 const resultGame=tab==='results'?allGames.find(g=>g.id===resultId):tab==='play'&&gameOver&&!exercise&&!explore?data.current:undefined;
 const hasLive=!!data.current.moves.length&&!gameOver&&!data.current.archived;
 const playScreen=tab==='play'&&!resultGame;
 const backHome=tab!=='review'&&(tab!=='play'||!!exercise||!!explore)&&(!resultGame||resultGame.id!==data.current.id);
 const backLabel=gameOver?'Back to results':'Back to my game';
 const moveDisabled=!loaded||(explore?visible.isGameOver():exercise?!!answer:gameOver||data.current.pending||!!data.current.archived||game.turn()!==player);
 const hintText=exercise&&!answer&&!explore?(hint===1?exercise.prompt:hint===2?exercise.hint:`Try ${exercise.accepted[0]}.`):relevant?.lines[0]?progressiveHint(visibleFen,relevant.lines[0],hint):'';
 const visualHintMove=hint>0?(exercise&&!answer&&!explore?new Chess(exercise.fen).move(exercise.accepted[0]).lan:relevant?.lines[0]?.move):undefined;
 const showSquares=(squares:string[])=>setBoardHighlights({fen:visibleFen,squares});
 const pageTitle=resultGame?'Game Results':tab==='stats'?'My Stats':tab==='academy'?'Practice the idea.':tab==='training'?'Your next six ideas.':tab==='review'?'Learn from your game.':tab==='learn'?'A little practice. A stronger game.':tab==='library'?'Your chess, kept here.':exercise?exercise.title:'Learn the idea behind the move.';
 return <AppearanceContext.Provider value={appearance}><BoardViewContext.Provider value={view=>setData(d=>({...d,settings:{...d.settings,appearance:{...d.settings.appearance,view}}}))}><div className="app-shell" data-skin={appearance.board} data-effects={appearance.animations?'on':'off'} data-room-custom={appearance.room?'on':'off'} data-room={room.environment} data-material={room.material} data-room-effects={room.effects?'on':'off'} data-shadows={room.shadows?'on':'off'} data-ambient-state={ambientState} style={{'--room-light':room.lightColor,'--room-brightness':room.brightness} as CSSProperties}><div className="room-atmosphere" aria-hidden="true"><span/><span/><span/></div>
 <aside className="sidebar"><a className="brand" href="#" onClick={e=>{e.preventDefault();returnGame();}}><div className="brand-icon"><Piece type="n" color="w"/></div><span className="brand-wordmark">Chessmate<span className="brand-sub">PLAY · LEARN · EXPLORE</span></span></a><div className="sidebar-label">YOUR PRACTICE ROOM</div><nav>{([['play','Play & learn'],['learn','Opening practice'],['stats','My Stats'],['library','Your library']] as const).map(([id,label])=><button key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} title={label} onClick={()=>id==='play'?returnGame():navigate(id)}><span aria-hidden="true"><Icon name={id}/></span>{label}{id==='learn'&&due.length>0&&<b>{due.length}</b>}</button>)}</nav><div className="sidebar-bottom"><span className="local-dot"/> Offline ready<p>Saved in this browser</p><button className="text-button" onClick={()=>pickFile('backup')}>Restore a backup</button><button className="text-button" onClick={()=>download('Chessmate-backup.json',backupFile(data))}>Back up your progress ↗</button></div></aside>
 <main data-page={resultGame?'results':tab}><header><div>{(tab!=='play'||exercise)&&<div className="eyebrow">{exercise&&tab==='play'?'GUIDED PRACTICE':tab==='learn'?'LEARNING LIBRARY':tab==='training'?'GUIDED PRACTICE':tab==='review'?'GAME REVIEW':tab==='stats'?'YOUR PROGRESS':tab==='academy'?'CHESS ACADEMY':resultGame?'GAME COMPLETE':'YOUR PRIVATE COLLECTION'}</div>}<h1>{pageTitle}</h1>{['learn','library','training'].includes(tab)&&<p className="subtitle">{tab==='learn'?'Openings, tactics, plans, and endgames. One useful idea at a time.':'Saved games and progress stay in this browser.'}</p>}</div><div className="header-tools"><button className="style-launcher" onClick={()=>setStudio(true)}><span className="style-launcher-icon"><Icon name="style"/></span><span>Style studio<small>{presets.find(p=>p.id===appearance.board)?.name}</small></span></button>{playScreen&&!exercise&&<button className="new-game primary" onClick={()=>setNewDialog(true)}><Icon name="add"/>New game</button>}<div className="offline-badge"><span className="local-dot"/> Offline ready</div></div></header>
 {dataIssue&&<div className="banner error" role="alert" style={dataIssue.kind==='conflict'?{position:'sticky',top:0,zIndex:20}:undefined}>{dataIssue.message}{dataIssue.detail&&<p>{dataIssue.detail}</p>}<div className="banner-actions">{dataIssue.kind==='load'?<button onClick={()=>pickFile('backup')}>Restore saved data</button>:dataIssue.kind==='save'||dataIssue.kind==='conflict'?<><button onClick={()=>download('Chessmate-backup.json',backupFile(data))}>Download recovery backup</button>{dataIssue.kind==='conflict'&&<button onClick={()=>window.location.reload()}>Reload latest</button>}</>:<button onClick={()=>setDataIssue(null)}>Dismiss import error</button>}</div></div>}{error&&<div className="banner error" role="alert">{error}<button onClick={()=>{setAutoPlay(false);cancelSearch();engine.restart();setData(d=>({...d,current:{...d.current}}));}}>Restart engine</button></div>}{notice&&<div className="banner" role="status">{notice}<button aria-label="Dismiss notification" onClick={()=>setNotice('')}>×</button></div>}
 {backHome&&<div className="return-dock">
   <button className="primary" onClick={gameOver&&tab==='play'&&explore&&endingOrigin?closeStudy:returnGame}><Icon name="back"/>{backLabel}</button>
   {lessonOrigin&&exercise&&tab==='play'&&<button onClick={()=>backToReview(lessonOrigin)}>Back to review</button>}
   {tab==='play'&&explore&&<span>{endingOrigin?'Practice only · your result is saved':data.current.pending?'Original move paused':'Game paused'}</span>}
 </div>}
 <input ref={fileRef} type="file" hidden accept={fileKind==='backup'?'.json':'.pgn,.txt'} onChange={e=>{const f=e.target.files?.[0];if(f)void handleFile(f);}}/>
 {tab==='training'&&<TrainingView data={data} setData={setData} onExit={()=>navigate('learn')}/>}
 {resultGame&&<GameResults data={data} game={resultGame}
    onReview={()=>requestReview(resultGame)} onStats={()=>navigate('stats')} onRetry={()=>retryEnding(resultGame)}
    onNew={()=>setNewDialog(true)} onExport={()=>download('Chessmate-game.pgn',replay(resultGame).pgn(),'application/x-chess-pgn')}/>}
 {tab==='stats'&&<Statistics data={data} onReview={(g,ply)=>openReview(g,g.player,ply)} onResults={showResults}
    onPractice={practiceFinding} onLearn={()=>navigate('learn')} onPlay={returnGame}/>}
 {tab==='academy'&&<AcademyView data={data} setData={setData} onExit={()=>navigate('learn')} onReview={backToReview}/>}
 {tab==='review'&&selectedReview&&<ReviewView key={selectedReview.id} review={selectedReview}
    onChange={fn=>setData(d=>({...d,reviews:d.reviews.map(r=>r.id===reviewId?fn(r):r)}))}
    onSave={m=>{setData(d=>saveForLater(d,m));setNotice('Saved for guided practice.');}}
    saved={m=>isSavedForLater(data,m)}
    onPracticeNow={m=>{
       const ply=m.position?.moves.length??selectedReview.selectedPly;
       setData(d=>practiceNow(d,m,selectedReview.id,ply));navigate('academy');
    }}
    onLesson={e=>startExercise(e,selectedReview.id)}
    onBackToGame={hasLive?returnGame:undefined}
    onExit={()=>reviewedGame&&replay(reviewedGame).isGameOver()?showResults(reviewedGame):navigate('library')}/>}
 {playScreen&&<><CoachingControls showTracker={data.settings.showOpeningTracker!==false} onTracker={showOpeningTracker=>setData(d=>({...d,settings:{...d.settings,showOpeningTracker}}))} prefs={data.settings.coach} onChange={changeCoach} exploring={!!explore&&!gameOver}/><div className="play-layout" data-quiet={quietPlay} data-exploring={!!explore}><section className="board-section">
 {explore&&<div className="explore-banner"><span>Exploring · {explore.label}</span>{(exercise||endingOrigin&&!gameOver)&&<button onClick={closeStudy}>{endingOrigin?'Back to results':'Return to exercise'} ↩</button>}</div>}
 {explore&&<LinePlayer study={explore} playing={autoPlay} speed={playbackSpeed} busy={busy} progress={lineProgress} onChange={next=>{setAutoPlay(false);setExplore(next);}} onPlay={toggleLinePlayback} onSpeed={setPlaybackSpeed} onGenerate={rounds=>void playOutLine(rounds)} onCancel={()=>{setAutoPlay(false);cancelSearch();}}/>}
 <Board header={<div className="player-row"><div className="avatar"><Piece type="k" color={player==='w'?'b':'w'}/></div><div><strong>{exercise?'Practice position':'Computer · '+(player==='w'?'Black':'White')}</strong><span>{exercise?modules.find(m=>m.id===exercise.module)?.title??'Game review':`${data.current.difficulty} · Stockfish`}</span></div><div className="turn-pill">{visible.isGameOver()?'Game over':explore?(visible.turn()==='w'?'White to move':'Black to move'):!exercise&&data.current.pending?'Review move':active.turn()===player?'Your turn':'Their turn'}</div></div>} fen={visible.fen()} flipped={flipped} onMove={m=>void move(m)} disabled={moveDisabled} last={explore?explore.pv[explore.step-1]:lastMove} hintMove={autoPlay&&explore?explore.pv[explore.step]:assistArrow??visualHintMove} hintLevel={autoPlay&&explore?3:assistArrow?3:hint} comparisonArrows={explore?comparisonArrows(explore,decisionResult):[]} marked={boardHighlights?.fen===visible.fen()?boardHighlights.squares:[]}/>

 {explore&&<ExplorationControls onWatch={watchLine} study={explore} onChange={next=>{setAutoPlay(false);setExplore(next);}} onReply={()=>void replyInStudy()} onCompare={moves=>void compareMoves(moves)} comparison={comparison} busy={busy} onLine={(pv,label)=>exploreLine(visibleFen,pv,label)} onApply={useStudyMove} canApply={!!applicableMove(explore,data.current)} onPractice={()=>void practiceVisible()}/>}
 <div className="player-row bottom"><div className="avatar you"><Piece type="k" color={player}/></div><div><strong>You’re playing {player==='w'?'White':'Black'}</strong><span>{exercise?'Try the idea on the board':explore?'Live game paused':data.current.pending?'Waiting for your decision':quietPlay?'Automatic replies':data.settings.coach.pauseAfterMove===false?'Automatic replies':'Pause after each move'}</span></div>{!explore&&<button className="try-moves" onClick={tryMoves} disabled={!loaded} title="Pause the game and play either side"><Icon name="branch"/>Try moves</button>}</div>
 <div className="board-toolbar"><button onClick={()=>{setAutoPlay(false);if(explore)setExplore({...explore,step:Math.max(0,explore.step-1)});else undo();}} disabled={explore?!explore.step:!exercise&&!data.current.moves.length}>↶ {exercise?'Retry exercise':'Undo / retry'}</button><button onClick={()=>{if(exercise)setLessonFlipped(f=>!f);else setData(d=>({...d,settings:{...d.settings,flipped:!d.settings.flipped}}));}}>⇅ Flip board</button></div>
 <div className="engine-status"><span className={busy?'pulse local-dot':'local-dot'}/>{status}{busy&&<span className="thinking"> Thinking…</span>}<button onClick={()=>{setAutoPlay(false);cancelSearch();engine.restart();setData(d=>({...d,current:{...d.current}}));}}>Restart</button></div>
 </section><aside className="coach-column">
 {!exercise&&data.settings.showOpeningTracker!==false&&<LiveOpening key={explore?.id??data.current.id} position={visiblePosition} player={player} exploring={!!explore}
   onExplore={explore||visible.isGameOver()?undefined:()=>beginOpeningLab(false,true)}
   onReplay={explore?undefined:ply=>beginStudy({initialFen:data.current.initialFen,moves:[]},data.current.moves.slice(0,ply),'Opening replay')}/>}
 {explore?.kind==='opening'&&<OpeningLab position={visiblePosition} atStart={explore.step===0} onChoose={chooseOpeningLine} onReset={()=>{setAutoPlay(false);setExplore({...explore,step:0});}} onAnalyze={()=>void runAnalysis()} analysis={relevant} busy={busy}/>}{!quietPlay&&(explore||(!exercise&&(data.settings.coach.lineCommentary===true||(data.settings.coach.enabled&&data.settings.coach.lineCommentary!==false))))&&<LineCoach study={explore??liveCommentary} live={!explore} detail={data.settings.coach.detail??'detailed'} onDetail={detail=>changeCoach({...data.settings.coach,detail})} enabled={data.settings.coach.lineCommentary!==false} playing={autoPlay} speed={playbackSpeed} onToggle={lineCommentary=>{if(!lineCommentary){setBoardHighlights(null);setAssistArrow(undefined);}setData(d=>({...d,settings:{...d.settings,coach:{...d.settings.coach,lineCommentary}}}));}} onPause={()=>setAutoPlay(false)} onPace={()=>setPlaybackSpeed(6000)} onShow={(fen,squares)=>{setAssistArrow(undefined);setBoardHighlights({fen,squares});}} onClear={()=>{setBoardHighlights(null);setAssistArrow(undefined);}}/>}{!quietPlay&&<CoachAssistance onWatch={watchLine} onTryDefenses={explore?.kind==='opening'?undefined:()=>beginOpeningLab()} onTryOpponentReply={!explore&&!exercise&&game.history({verbose:true}).at(-1)?.color===(data.current.player==='w'?'b':'w')?()=>beginOpeningLab(true):undefined} captureAnalysis={captureAnalysis} onCapture={m=>void checkCapture(m)} position={visiblePosition} prefs={data.settings.coach} onChange={changeCoach} analysis={relevant} busy={busy} allowAuto={!preview&&!autoPlay&&!lineProgress&&loaded&&!!(explore||exercise||data.current.pending||game.turn()===player)} onAnalyze={time=>{if(!busy)void runAnalysis(time);}} onShow={showSquares} onArrow={setAssistArrow} onLine={(pv,label)=>exploreLine(visibleFen,pv,label)}/>} {showCoachCard&&<section className="coach-card"><div className="section-title"><Icon name="spark"/><h2>Your coach</h2><span className="small-label">ON YOUR SIDE</span></div>
 {explore?(explore.originalMove?<MoveComparison onWatch={watchLine} study={explore} analysis={decisionResult} busy={busy} onAnalyze={()=>void compareOriginal()} onStart={()=>{setAutoPlay(false);setExplore({...explore,step:0});}} onLine={(pv,step)=>{const next=addStudyLine({...explore,step:0},pv.slice(0,20),'Compared continuation');setAutoPlay(false);setExplore({...next,step});}} onApply={useStudyMove} onOriginal={closeStudy} onGenerate={(first,rounds)=>void playOutLine(rounds,first)} canApply={!!applicableMove(explore,data.current)}/>:<div className="coach-content"><span className="tag calculated">Exploring · game paused</span><h3>What happens if…?</h3><p>Move either side, ask for one computer reply, or compare your own candidates. The assistance panel explains this board.</p><button className="secondary wide" disabled={busy||visible.isGameOver()} onClick={()=>void showMode('compare')}>Find candidates here</button></div>):exercise?<div className="coach-content"><span className="tag principle">{exercise.theme==='plan'?'A useful plan':exercise.theme==='defense'?'Spot the danger':'Calculate the tactic'}</span><h3>{answer?(answer.correct?'You found the idea.':'Let’s try another idea.'):'Find the idea, then the move.'}</h3><p>{answer?(answer.correct?exercise.explanation:`${sanFor(exercise.fen,answer.uci)} is legal, but this exercise asks for ${exercise.prompt.toLowerCase()} This is not a claim that every other move loses.`):exercise.prompt}</p>{answer&&<><button className="primary wide" onClick={()=>{const group=exercises.filter(e=>e.module===exercise.module),index=group.findIndex(e=>e.id===exercise.id);if(answer.correct&&index>=0&&index<group.length-1)startExercise(group[index+1],lessonOrigin??undefined);else if(!answer.correct){setAnswer(null);setAnalysis(null);}else{setExercise(null);setAnswer(null);setTab('learn');}}}>{answer.correct?'Continue learning →':'Try again ↶'}</button><button className="secondary wide" onClick={()=>{const c=new Chess(exercise.fen),pv:string[]=[];for(const san of [exercise.accepted[0],...exercise.continuation])pv.push(c.move(san).lan);exploreLine(exercise.fen,pv,'lesson continuation');}}>Explore the lesson line</button></>}</div>
 :pending&&history.length?<MoveFeedback game={data.current} move={history.at(-1)!} busy={busy}
    expanded={expanded} onToggle={()=>setExpanded(!expanded)} onWatch={watchLine}
    onContinue={()=>{setExplore(null);setCoachMode('default');updateGame(g=>({...g,pending:false}));}}
    onRetry={tryMoves} onSave={saveMoment} onExplore={exploreDecision}
    onCalculate={()=>{cancelSearch();void analyzeDecision({initialFen:data.current.initialFen,moves:data.current.moves.slice(0,-1)},history.at(-1)!.lan,history.at(-1)!.before);}}/>
 :<div className="coach-content"><span className="tag principle">{data.current.archived?'Saved game':'A moment to think'}</span><h3>{busy?'Let’s look at the position.':game.isCheck()?'Your king needs attention.':history.length?'What changed on the board?':'Start with a useful idea.'}</h3><p>{data.current.archived?'Use the move list to revisit positions. You can also continue playing from this board.':history.length?'Check their threats, look at your least active piece, and choose a move with a purpose.':'Put a pawn in the center, develop your pieces, and make a safe home for your king. There’s no need to know every opening.'}</p>{data.current.archived&&<button className="primary wide" onClick={()=>updateGame(g=>({...g,id:crypto.randomUUID(),archived:false,pending:false,player:game.turn()}))}>Practice from here</button>}</div>}
 {(!gameOver||exercise)&&<details className="coach-tools" key={pending?'decision':'turn'} open={!pending}>
 <summary hidden={!pending}>More coaching tools</summary>
 <div className="coach-actions"><button disabled={busy||(!explore&&!!answer)} onClick={()=>void requestHint()}><Icon name="hint"/> {hint?'Another hint':'Give me a hint'}</button><button disabled={busy||visible.isGameOver()} onClick={()=>void showMode('compare')}><Icon name="compare"/> {pending?'Compare their replies':'Compare my options'}</button><button onClick={()=>void showMode('threats')}><Icon name="target"/> What did their move change?</button><button onClick={()=>void showMode('why')}><Icon name="question"/> Why this move?</button></div></details>}
 {hint>0&&hintText&&<div className="hint-box"><span className="small-label">HINT {hint} OF 3</span><p>{hintText}</p></div>}
 {coachMode==='threats'&&<div className="coach-detail"><h3>Read the position</h3>{!explore&&lastOpponentMove&&!exercise&&<Evidence items={explainMove(lastOpponentMove.before,lastOpponentMove.lan)}/>}<Evidence items={inspectPosition(visibleFen,explore?visible.turn():player)} onShow={showSquares}/></div>}
 {coachMode==='why'&&<div className="coach-detail"><h3>The last move</h3>{visible.history({verbose:true}).at(-1)?<Evidence items={explainMove(visible.history({verbose:true}).at(-1)!.before,visible.history({verbose:true}).at(-1)!.lan)} onShow={showSquares}/>:<p>Make a move first, or compare your options to explore a candidate.</p>}</div>}
 {coachMode==='compare'&&<div className="coach-detail"><div className="detail-heading"><h3>Possible continuations</h3><button disabled={busy||visible.isGameOver()} onClick={()=>void runAnalysis(5000)}>Go deeper · 5s</button></div><p className="muted">These are possibilities, not predictions. Scores favor White when positive.</p>{relevant?.lines.map((l,i)=><Candidate key={l.move} onWatch={()=>watchLine(candidates(visiblePosition,relevant.lines,i))} line={l} fen={visibleFen} index={i} onExplore={()=>exploreLine(visibleFen,l.pv,sanFor(visibleFen,l.move))}/>)}{!relevant&&<p>{busy?'Calculating locally…':'Choose Compare my options to analyze this position.'}</p>}</div>}
 </section>}
 <section className="moves-card"><div className="section-title"><Icon name="book"/><h2>{exercise?'Lesson notebook':explore?'Live game moves':'Move notebook'}</h2><span className="small-label">{exercise?'THE WHY':`${Math.ceil(history.length/2)} MOVE${history.length===1||history.length===2?'':'S'}`}</span></div>{exercise?<div className="lesson-note"><p>{exercise.hint}</p><p className="muted">Other moves can be playable. This exercise practices one specific idea.</p></div>:<div className="move-list" ref={moveList}><div className="move-head"><span>#</span><span>White</span><span>Black</span></div>{history.length?Array.from({length:Math.ceil(history.length/2)},(_,i)=><div className="move-pair" key={i}><span>{i+1}.</span>{[0,1].map(j=>{const m=history[i*2+j];return m?<button key={j} aria-current={!explore&&i*2+j===history.length-1?'step':undefined} onClick={()=>{const prefix=data.current.moves.slice(0,i*2+j+1);beginStudy({initialFen:data.current.initialFen,moves:prefix},data.current.moves.slice(prefix.length),`After ${m.san}`,{gameId:data.current.id,prefix});}}>{m.san}</button>:<span key={j}>—</span>;})}</div>):<div className="empty-moves">Your story starts with the first move.</div>}</div>}{!exercise&&<button className="text-button export-link" onClick={()=>download('Chessmate-game.pgn',game.pgn(),'application/x-chess-pgn')}>Export this game ↗</button>}</section>
 </aside></div><section className="under-board"><span className="tip-number">01 / THE HABIT</span><p>Before your next move, ask: <strong>“What would they play if I did nothing?”</strong></p>{recognized[0]&&<button onClick={()=>startExercise(recognized[0])}>Study this opening position →</button>}</section></>}
 {tab==='learn'&&<div className="learning-page"><AcademyBrowser data={data} setData={setData} onOpen={()=>navigate('academy')}/><section className="practice-strip"><div><span className="eyebrow">YOUR NEXT SIX IDEAS</span><h2>A balanced practice session.</h2><p>Revisit due positions, learn from your games, and discover new ideas.</p></div><button className="primary" onClick={guidedPractice}>{data.training&&data.training.cursor<data.training.items.length?'Resume guided practice':'Start guided practice'}</button></section><FocusPractice hasSession={!!data.training&&data.training.cursor<data.training.items.length} onStart={startFocus}/><section className="practice-strip"><div><span className="eyebrow">A LITTLE, OFTEN</span><h2>{due.length?`${due.length} position${due.length===1?'':'s'} ready to revisit`:'Build a habit, one position at a time.'}</h2><p>Missed ideas return next session. Successful ideas return after 1, 3, 7, then 14 days.</p></div><button className="primary" onClick={()=>{if(due[0])openPractice(due[0]);else{setPracticeSession(crypto.randomUUID());setNotice('A new practice session has started. Missed positions are ready to revisit.');}}}>{due.length?'Practice next position →':'Start a new practice session'}</button></section><OpeningLibrary onExplore={(root,pv,label)=>{setExercise(null);setAnswer(null);beginStudy(root,pv,label);}}/><div className="learning-filters" aria-label="Lesson categories">{(['all','opening','foundation'] as const).map(f=><button key={f} aria-pressed={learningFilter===f} onClick={()=>{setLearningFilter(f);if(f!=="all")setSelectedModule(modules.find(m=>(m.category??"opening")===f)!.id);}}>{f==='all'?'All lessons':f==='opening'?'Openings':'Chess foundations'}</button>)}</div><div className="module-grid">{modules.filter(m=>learningFilter==='all'||(m.category??'opening')===learningFilter).map((m,i)=><button key={m.id} className={`module-card ${selectedModule===m.id?'chosen':''}`} aria-pressed={selectedModule===m.id} onClick={()=>chooseModule(m.id)}><span className="module-number">{String(i+1).padStart(2,"0")}</span><span className="small-label">{m.subtitle}</span><h2>{m.title}</h2><p>{m.description}</p><div className="module-progress"><span>{exercises.filter(e=>e.module===m.id&&data.practice.some(p=>p.exerciseId===e.id&&!p.missed&&p.attempts>0)).length} / {exercises.filter(e=>e.module===m.id).length} practiced</span><span>Explore →</span></div></button>)}</div><section className="exercise-list"><div className="section-title"><h2 ref={lessonHeading} className="lesson-heading" tabIndex={-1}>{modules.find(m=>m.id===selectedModule)?.title} · {exercises.filter(e=>e.module===selectedModule).length} useful ideas</h2></div>{exercises.filter(e=>e.module===selectedModule).map((e,i)=>{const r=data.practice.find(p=>p.exerciseId===e.id);return <button className="exercise-row" key={e.id} onClick={()=>startExercise(e)}><span className="exercise-index">{String(i+1).padStart(2,'0')}</span><div><strong>{e.title}</strong><span>{e.prompt}</span></div><span className={`tag ${r&&!r.missed?'calculated':'principle'}`}>{r?r.missed?'Revisit':'Practiced':e.theme}</span><span>→</span></button>;})}</section>{data.practice.some(p=>p.moment)&&<section className="exercise-list"><div className="section-title"><h2>From your own games</h2></div>{data.practice.filter(p=>p.moment).map(r=><button className="exercise-row" key={r.id} onClick={()=>openPractice(r)}><div><strong>Instead of {sanFor(r.moment!.fen,r.moment!.played)}</strong><span>{r.moment!.explanation}</span></div><span className="tag principle">{isDue(r,practiceSession)?'Ready':`Due ${new Date(r.due).toLocaleDateString()}`}</span><span>→</span></button>)}</section>}</div>}
 {tab==='library'&&<div className="library-page">
 {data.current.finish&&<div className="record-panel record-heading"><div><span className="record-kicker">Latest game · {data.current.difficulty}</span><h2>{data.current.finish.reason}</h2></div><button className="primary" onClick={()=>showResults(data.current)}>Game Results</button></div>}
 <section className="library-actions"><div><h2>Bring a game to your practice room.</h2><p>Import a single game in PGN format, or paste it below. Nothing is uploaded.</p><textarea aria-label="PGN text" placeholder={'[Event "My game"]\n\n1. e4 e5 2. Nf3 Nc6 *'} value={pgnText} onChange={e=>setPgnText(e.target.value)}/><div className="button-row"><button className="primary" onClick={importText} disabled={!loaded||!pgnText.trim()}>Import pasted PGN</button><button disabled={!loaded} onClick={()=>pickFile('pgn')}>Choose PGN file</button></div></div><div className="backup-card"><span className="tag principle">Your data, your copy</span><h2>Keep a backup.</h2><p>Browser storage can be cleared. A backup preserves your games, preferences, and practice schedule.</p><button className="primary" onClick={()=>download('Chessmate-backup.json',backupFile(data))}>Download backup</button><button className="text-button" onClick={()=>pickFile('backup')}>Restore backup (replaces current data)</button></div></section><section className="exercise-list"><div className="section-title"><h2>Saved games</h2><button onClick={()=>requestReview(data.current)} disabled={!data.current.moves.length}>Review current game</button><span className="small-label">{data.games.length} GAMES</span></div>{data.games.length?data.games.slice().reverse().map(g=><div className="exercise-row" key={g.id}><div><strong>{new Date(g.created).toLocaleDateString()} · {Math.ceil(g.moves.length/2)} moves</strong><span>{resultLabel(replay(g))||'Practice game'} · You played {g.player==='w'?'White':'Black'}</span></div>{g.finish&&<button onClick={()=>showResults(g)}>Results</button>}<button onClick={()=>requestReview(g)}>Review →</button><button onClick={()=>download(`Chessmate-game-${g.id.slice(0,8)}.pgn`,replay(g).pgn(),'application/x-chess-pgn')}>PGN ↗</button></div>):<p className="empty-state">Start a new game to archive the current one, or import a game above.</p>}</section><section className="exercise-list"><div className="section-title"><h2>Saved explorations</h2><span className="small-label">{data.explorations.length} STUDIES</span></div>{data.explorations.length?data.explorations.slice().reverse().map(s=><div className="exercise-row" key={s.id}><div><strong>{s.label}</strong><span>{s.branches.length} saved alternative{s.branches.length===1?'':'s'}</span></div><button onClick={()=>resumeStudy(s)}>Resume exploration</button></div>):<p className="empty-state">Use Try moves to start an exploration. Your alternatives will be kept here.</p>}</section><footer>Chessmate · GPL-3.0 · Built with React, chess.js, and Stockfish 18.<br/>Original lesson text and piece artwork. Third-party licenses and engine source details are included in your app folder.</footer></div>}
 </main>
 {preview&&<QuickReplay request={preview} flipped={flipped} backTo={explore?'exploration':exercise?'exercise':'my game'} onBackToGame={explore||exercise?returnGame:undefined} onClose={()=>setPreview(null)}/>}
 {reviewChoice&&<Modal label="Choose review color" onClose={()=>setReviewChoice(null)}><h2>Which side did you play?</h2><p>Review the decisions made by White or Black in this imported game.</p><div className="button-row"><button onClick={()=>openReview(reviewChoice,'w')}>Review White</button><button onClick={()=>openReview(reviewChoice,'b')}>Review Black</button><button onClick={()=>setReviewChoice(null)}>Cancel</button></div></Modal>}{studio&&<StyleStudio ambientState={ambientState} savedPresets={data.settings.stylePresets??[]} onPresetsChange={stylePresets=>setData(d=>({...d,settings:{...d.settings,stylePresets}}))} value={appearance} onChange={value=>setData(d=>({...d,settings:{...d.settings,appearance:value}}))} onClose={()=>setStudio(false)}/>} {newDialog&&<Modal label="New practice game" onClose={()=>setNewDialog(false)}><span className="eyebrow">A FRESH START</span><h2>Make room for a new idea.</h2><p>Your current game will be saved in your library.</p><label>Play as<select value={newColor} onChange={e=>setNewColor(e.target.value as Color)}><option value="w">White — you move first</option><option value="b">Black — practice your defense</option></select></label><label>Practice partner<select value={newDifficulty} onChange={e=>setNewDifficulty(e.target.value as Difficulty)}><option>Gentle</option><option>Steady</option><option>Challenging</option></select></label><p className="muted">Difficulty changes the opponent. Your coach always uses full-strength analysis. These levels are not human ratings.</p><div className="button-row"><button onClick={()=>setNewDialog(false)}>Cancel</button><button className="primary" onClick={startGame}>Start practicing →</button></div></Modal>}
 </div></BoardViewContext.Provider></AppearanceContext.Provider>;
}
function Candidate({line,fen,index,onExplore,onWatch}:{onWatch:()=>void;line:CandidateLine;fen:string;index:number;onExplore:()=>void}){return <div className="candidate"><div><strong>{index+1}. {sanFor(fen,line.move)}</strong><span>{scoreLabel(line,new Chess(fen).turn())}</span></div><p>{lineSan(fen,line.pv).join('  ')}</p><Evidence items={explainMove(fen,line.move).slice(0,1)}/><WatchButton onClick={onWatch}>Watch line</WatchButton> <button onClick={onExplore}>Play through this line →</button><small>Depth {line.depth}</small></div>;}
