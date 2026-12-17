import {useState} from 'react';
import type {Color} from 'chess.js';
import Modal from './Modal';
import Icon from './Icon';
import {Piece} from './Board';
import {levels,levelLabel,opponents,type Difficulty} from './difficulty';
import {finishedGames,recordFor} from './records';
import type {AppData} from './types';

type Props={
  data:AppData;
  initial:Difficulty;
  onClose:()=>void;
  onStart:(color:Color,level:Difficulty)=>void;
};

export default function NewGame({data,initial,onClose,onStart}:Props){
  const [color,setColor]=useState(data.settings.color);
  const [level,setLevel]=useState(initial);
  const index=levels.indexOf(level);
  const {skill,tip}=opponents[level];
  const games=finishedGames(data).filter(g=>g.difficulty===level);
  const record=recordFor(games);
  return <Modal label="New practice game" className="modal new-match" onClose={onClose}>
    <div className="opponent-heading">
      <div>
        <span className="record-kicker">New game</span>
        <h2>Play Stockfish</h2>
      </div>
      <div className="opponent-piece" aria-hidden="true"><Piece color={color==='w'?'b':'w'} type="n"/></div>
    </div>
    <label>Play as
      <select value={color} onChange={e=>setColor(e.target.value as Color)}>
        <option value="w">White — you move first</option>
        <option value="b">Black — Stockfish moves first</option>
      </select>
    </label>
    <div className="opponent-title">
      <label htmlFor="opponent-choice">Practice partner</label>
      <span>{levelLabel(level)}</span>
    </div>
    <div className="opponent-controls">
      <button aria-label="Easier opponent" disabled={!index} onClick={()=>setLevel(levels[index-1])}><Icon name="previous"/></button>
      <select id="opponent-choice" value={level} onChange={e=>setLevel(e.target.value as Difficulty)} aria-describedby="opponent-details">
        {levels.map((name,i)=><option key={name} value={name}>{i+1} · {name}</option>)}
      </select>
      <button aria-label="Harder opponent" disabled={index===levels.length-1} onClick={()=>setLevel(levels[index+1])}><Icon name="next"/></button>
    </div>
    <div className="opponent-meter" aria-hidden="true">{levels.map((l,i)=><span key={l} className={i<=index?'filled':''}/>)}</div>
    <div className="opponent-details" id="opponent-details" aria-live="polite" aria-atomic="true">
      <strong>Stockfish skill {skill}/20{level==='Starter'?' · Wider move choice':''}</strong>
      <p>{tip}</p>
      <span>{record.total?`Your record on ${level} · ${record.win} W · ${record.loss} L · ${record.draw} D`:`No finished games on ${level} yet`}</span>
    </div>
    <p className="opponent-note">There’s no direct conversion to human Elo. Your coach always uses full skill.
      {!!data.current.moves.length&&!data.current.finish&&' Your current game will be saved in your library.'}</p>
    <div className="button-row">
      <button onClick={onClose}>Cancel</button>
      <button className="primary" onClick={()=>onStart(color,level)}>Start practicing →</button>
    </div>
  </Modal>;
}
