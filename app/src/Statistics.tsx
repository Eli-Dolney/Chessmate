import {useMemo,useState} from 'react';
import type {Color} from 'chess.js';
import {lastOpeningMatch,useOpenings} from './openings';
import Icon from './Icon';
import {finishedGames,gameInsights,groupFindings,recordFor,type CompletedGame,type Finding} from './records';
import {academyStats} from './academyPractice';
import type {AppData,Difficulty} from './types';
import {levels} from './difficulty';

const titles={win:'Win',loss:'Loss',draw:'Draw'};
const date=(g:CompletedGame)=>new Date(g.finish.at).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
const percent=(n:number|null)=>n===null?'—':n+'%';
const wld=(r:ReturnType<typeof recordFor>)=>r.win+' W · '+r.loss+' L · '+r.draw+' D';
const movesPlayed=(g:CompletedGame)=>Math.floor((g.moves.length+(g.initialFen.split(' ')[1]===g.player?1:0))/2);
type Props={
  data:AppData;
  onResults:(g:CompletedGame)=>void;
  onReview:(g:CompletedGame,ply?:number)=>void;
  onPractice:(entry:Finding)=>void;
  onLearn:()=>void;
  onPlay:()=>void;
};

function Breakdown({name,rows}:{name:string;rows:[string,CompletedGame[]][]}){
  return <section className="record-panel">
    <h2>{name}</h2>
    <table className="record-table">
      <thead><tr><th>Played</th><th>W</th><th>L</th><th>D</th><th>Win rate</th></tr></thead>
      <tbody>{rows.map(([label,list])=>{
        const r=recordFor(list);
        return <tr key={label}><th>{label} <small>({r.total})</small></th><td>{r.win}</td><td>{r.loss}</td><td>{r.draw}</td><td>{percent(r.rate)}</td></tr>;
      })}</tbody>
    </table>
  </section>;
}

function Patterns({findings,onReview,onPractice,kind,title}:Pick<Props,'onReview'|'onPractice'>&{findings:Finding[];kind:'miss'|'strength'|'opportunity';title:string}){
  const groups=groupFindings(findings,kind);
  return <section className="record-panel">
    <h2>{title}</h2>
    {!groups.length&&<p className="record-note">{kind==='strength'?'Examples of strong moves will appear here as you review games.':kind==='miss'?'No missed ideas identified in the moves checked so far.':'Look here for shorter mates and simpler winning lines.'}</p>}
    {groups.map(({tag,examples},i)=><details key={tag} className="record-pattern" open={i===0}>
      <summary><span>{tag}</span><small>{examples.length>1&&kind==='miss'?'Recurring · ':''}{examples.length} game{examples.length===1?'':'s'}</small></summary>
      {examples.map(f=><div key={f.game.id}>
        <strong>{f.insight.title}</strong>
        <p>{f.insight.detail}</p>
        <div className="record-tools">
          <button onClick={()=>onReview(f.game,f.ply)}>Review move {f.moment.fen.split(' ')[5]} · {date(f.game)}</button>
          {kind!=='strength'&&<button onClick={()=>onPractice(f)}>Practice this idea</button>}
        </div>
      </div>)}
    </details>)}
  </section>;
}

export default function Statistics({data,onReview,onResults,onLearn,onPlay,onPractice}:Props){
  const [level,setLevel]=useState<Difficulty|'all'>('all');
  const [color,setColor]=useState<Color|'all'>('all');
  const [opening,setOpening]=useState('');
  const {rows,error}=useOpenings();
  const all=useMemo(()=>finishedGames(data),[data.games,data.current]);
  const findings=useMemo(()=>gameInsights(data),[data.games,data.current,data.reviews]);
  const names=useMemo(()=>new Map(all.map(g=>[g.id,lastOpeningMatch(rows,g).entry?.name??'Unclassified'])),[all,rows]);
  const games=all.filter(g=>(level==='all'||g.difficulty===level)&&(color==='all'||g.player===color));
  const shownLevels=level==='all'?levels.filter(l=>l===data.current.difficulty||games.some(g=>g.difficulty===l)):[level];
  const ids=new Set(games.map(g=>g.id));
  const examples=findings.filter(f=>ids.has(f.game.id));
  const stats=recordFor(games);
  const practice=academyStats(data);
  const moves=games.reduce((n,g)=>n+movesPlayed(g),0);
  const openings=new Map<string,CompletedGame[]>();
  for(const g of games){
    const key=names.get(g.id)!;
    const list=openings.get(key)??[];
    list.push(g);openings.set(key,list);
  }
  const recent=games.slice(0,10),previous=games.slice(10,20);
  const short=recordFor(recent),prior=recordFor(previous);
  const visible=games.filter(g=>!opening||opening===names.get(g.id));
  return <div className="records">
    <div className="record-filters">
      <div className="record-tabs" role="group" aria-label="Stockfish difficulty">
        {(['all',...levels] as const).map(v=><button key={v} aria-pressed={level===v} onClick={()=>{setLevel(v);setOpening('');}}>{v==='all'?'All levels':v}</button>)}
      </div>
      <select aria-label="Your color" value={color} onChange={e=>{setColor(e.target.value as typeof color);setOpening('');}}>
        <option value="all">Both colors</option><option value="w">White</option><option value="b">Black</option>
      </select>
    </div>
    <section className="record-panel record-overview">
      <div className="score-ring" role="img" aria-label={stats.total?wld(stats):'No completed games'}
        style={stats.total?{background:'conic-gradient(var(--won) 0 '+stats.win*100/stats.total+'%, var(--lost) 0 '+(stats.win+stats.loss)*100/stats.total+'%, var(--drawn) 0)'}:{}}>
        <div><strong>{percent(stats.rate)}</strong><small>Win rate</small></div>
      </div>
      <div className="record-figures">
        <span className="record-kicker">{stats.total} completed game{stats.total===1?'':'s'}</span>
        <div>{(['win','loss','draw'] as const).map((k,i)=><span key={k} className={'outcome-'+k}><strong>{stats[k]}</strong><span>{['Wins','Losses','Draws'][i]}</span></span>)}</div>
      </div>
      <div className="recent-results">
        <h2>Recent form</h2>
        {recent.length?<><div className="recent-track">{recent.slice().reverse().map(g=>
          <button key={g.id} title={date(g)+' · '+g.difficulty} aria-label={titles[g.finish.outcome]+' on '+date(g)+' · Open results'} className={'outcome-'+g.finish.outcome} onClick={()=>onResults(g)}>{titles[g.finish.outcome][0]}</button>)}</div>
          <p>Last {short.total} · {percent(short.rate)} wins{previous.length?'  /  Previous '+prior.total+' · '+percent(prior.rate):''}</p>
          <p>Win streak <b>{stats.streak}</b> · Longest <b>{stats.longest}</b></p></>:<p>Finish a local game to get started.</p>}
      </div>
    </section>
    {!games.length&&<section className="record-panel record-heading"><div><h2>{all.length?'No games match these filters.':'Your first result starts here.'}</h2><p>Only completed local games against Stockfish count. Retries and imported games stay separate.</p></div><button className="primary" onClick={onPlay}>Go to board</button></section>}
    <div className="record-columns">
      <Breakdown name="By opponent" rows={shownLevels.map(l=>[l,games.filter(g=>g.difficulty===l)])}/>
      <Breakdown name="By color" rows={['White','Black'].map(c=>[c,games.filter(g=>g.player===c[0].toLowerCase())])}/>
    </div>
    {!!games.length&&<>
      <section className="record-panel">
        <div className="record-heading"><h2>Openings</h2><small>Choose an opening to filter the games below.</small></div>
        {error?<p>{error}</p>:<div className="opening-records">{[...openings].sort((a,b)=>b[1].length-a[1].length).map(([name,played])=>{
          const r=recordFor(played);
          return <button key={name} aria-pressed={opening===name} onClick={()=>setOpening(opening===name?'':name)}>
            <strong>{name}</strong><span>{wld(r)}</span><b>{percent(r.rate)}</b>
          </button>;
        })}</div>}
      </section>
      <section className="record-panel">
        <div className="record-heading"><h2>{opening||'Game history'} · {visible.length}</h2>{opening&&<button onClick={()=>setOpening('')}>Show all games</button>}</div>
        <div className="record-history">{visible.map(g=>{
          const n=examples.filter(f=>f.game.id===g.id).length;
          return <div className="record-game" key={g.id}>
            <span className={'outcome-chip outcome-'+g.finish.outcome}>{titles[g.finish.outcome]}</span>
            <div><strong>{names.get(g.id)}</strong><small>{date(g)} · {g.difficulty} · {g.player==='w'?'White':'Black'}</small></div>
            <small>{n} / {movesPlayed(g)} moves checked</small>
            <div className="record-tools"><button onClick={()=>onResults(g)}>Results</button><button onClick={()=>onReview(g)}>Review <Icon name="next"/></button></div>
          </div>;
        })}</div>
      </section>
      <div className="record-heading">
        <h2>What your games show</h2>
        <small>{examples.length} of {moves} decisions checked · Open a review to check missing moves.</small>
      </div>
      <div className="record-columns">
        <Patterns {...{onPractice,onReview}} findings={examples} kind="strength" title="Strong moves"/>
        <Patterns {...{onPractice,onReview}} findings={examples} kind="miss" title="Ideas to revisit"/>
        <Patterns {...{onPractice,onReview}} findings={examples} kind="opportunity" title="Finishing the game"/>
      </div>
    </>}
    <section className="record-panel record-heading"><div><span className="record-kicker">All practice · separate from games</span><h2>Academy progress</h2>
      <p>{practice.solved} solved · {practice.goals} {practice.goals===1?'goal':'goals'} met · {practice.bonuses} {practice.bonuses===1?'bonus':'bonuses'} earned</p></div>
      <button className="primary" onClick={onLearn}>Open academy <Icon name="next"/></button>
    </section>
  </div>;
}
