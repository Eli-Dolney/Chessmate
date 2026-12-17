import {useMemo} from 'react';
import Board,{Piece} from './Board';
import Icon from './Icon';
import {replay,resultLabel} from './chess';
import {lastOpeningMatch,useOpenings} from './openings';
import {finishedGames,recordFor,gameInsights} from './records';
import type {AppData,GameSession,Difficulty} from './types';
import {levels,levelLabel} from './difficulty';

interface Props {
  data:AppData; game:GameSession; onReview:()=>void; onStats:()=>void;
  onRetry:()=>void; onNew:(level:Difficulty)=>void; onExport:()=>void;
}

export function GameResults({data,game,onReview,onStats,onRetry,onNew,onExport}:Props){
  const board=useMemo(()=>replay(game),[game]);
  const games=finishedGames(data);
  const {rows}=useOpenings();
  const opening=useMemo(()=>lastOpeningMatch(rows,game).entry,[rows,game]);
  const last=board.history({verbose:true}).at(-1);
  const result=game.finish?.outcome;
  const next=result==='win'?levels[levels.indexOf(game.difficulty)+1]:undefined;
  const reviewed=useMemo(()=>gameInsights({...data,current:game,games:[]}).length,[data.reviews,game]);
  const record=recordFor(games.filter(g=>g.difficulty===game.difficulty));
  const overall=recordFor(games);
  return <div className="final-layout">
    <section className="final-board">
      <Board header={<div className="final-board-heading"><strong>Final position</strong><span>{last&&'Last move · '+last.san}</span></div>}
        fen={board.fen()} last={last?.lan} flipped={game.id===data.current.id?data.settings.flipped:game.player==='b'} disabled onMove={()=>{}}/>
    </section>
    <div className="result-details">
      <section className="record-panel final-summary">
        <div className="result-title">
          <div className="result-emblem"><Piece color={game.player} type={result==='win'?'q':'k'}/></div>
          <div><span className="record-kicker">{game.imported?'Imported game':result==='win'?'You won':result==='loss'?'You lost':result==='draw'?'Draw':'Game complete'}</span>
          <h2>{resultLabel(board)}</h2></div>
        </div>
        <p>{game.imported?'PGN':game.difficulty+' Stockfish · '+levelLabel(game.difficulty)+' · You played '+(game.player==='w'?'White':'Black')} · {Math.ceil(game.moves.length/2)} {game.moves.length<=2?'move':'moves'}</p>
        {opening&&<p className="opening-name">{opening.name}</p>}
        <button className="primary wide" onClick={onReview}><Icon name="watch"/>Review this game</button>
        <p className="record-note">{reviewed?reviewed+(reviewed===1?' decision':' decisions')+' analyzed. Open highlights or walk through every move.':'Stockfish checks your moves when you open the review. Try a highlight or walk through the whole game.'}</p>
      </section>
      {result&&<section className="record-panel">
        <div className="record-heading"><h2>Your record</h2><button onClick={onStats}>View stats <Icon name="next"/></button></div>
        <table className="record-table"><thead><tr><th>Opponent</th><th>Wins</th><th>Losses</th><th>Draws</th></tr></thead>
        <tbody>{([[game.difficulty,record],['Overall',overall]] as const).map(([label,r])=>
          <tr key={String(label)}><th>{String(label)}</th><td>{r.win}</td><td>{r.loss}</td><td>{r.draw}</td></tr>)}</tbody></table>
        <p className="record-note">First result saved. You can retry the ending without changing your record.</p>
      </section>}
      <div className="final-actions">
        {game.moves.length>0&&<button onClick={onRetry}><Icon name="replay"/>Undo / retry ending</button>}
        <button onClick={()=>onNew(game.difficulty)}><Icon name="add"/>Play another game</button>
        {next&&<button onClick={()=>onNew(next)}>Try {next}<Icon name="next"/></button>}
        <button onClick={onExport}>Export PGN</button>
      </div>
    </div>
  </div>;
}
