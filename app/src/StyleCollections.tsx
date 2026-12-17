import {useState} from 'react';
import type {Color,PieceSymbol} from 'chess.js';
import {pieceStyles,roomFor,type Appearance,type RoomSettings} from './appearance';
import {Piece} from './Board';

interface Look {
  title:string;
  board:Appearance['board'];
  pieces:Appearance['pieces'];
  environment:RoomSettings['environment'];
  material:RoomSettings['material'];
  lightColor:string;
}

const looks:Look[]=[
  {title:'Orbital',board:'nebula',pieces:'galaxy',environment:'space',material:'palette',lightColor:'#d6e6ff'},
  {title:'Hearthside',board:'walnut',pieces:'wood',environment:'study',material:'wood',lightColor:'#ffe1ad'},
  {title:'Imperial',board:'sakura',pieces:'gilded',environment:'studio',material:'palette',lightColor:'#ffe1d4'},
  {title:'Blue hour',board:'royal',pieces:'porcelain',environment:'rain',material:'palette',lightColor:'#cce0ff'},
  {title:'Jade garden',board:'jade',pieces:'classic',environment:'tournament',material:'palette',lightColor:'#e6ffde'},
  {title:'Afterglow',board:'neon',pieces:'neon',environment:'space',material:'smoked',lightColor:'#accfff'},
];

type Props={value:Appearance;onChange:(next:Appearance)=>void};
export function Collections({value,onChange}:Props){
  const room=roomFor(value);
  return <section aria-labelledby="collection-heading">
    <div className="studio-section-heading"><div><h3 id="collection-heading">Complete looks</h3>
      <p>Switch the room, board, light and pieces together. Your sound and motion settings stay as they are.</p></div></div>
    <div className="collection-gallery">{looks.map(({title,board,pieces,environment,material,lightColor})=>
      <button key={title} aria-label={'Apply '+title} aria-pressed={value.board===board&&value.pieces===pieces&&room.environment===environment&&room.material===material&&room.lightColor===lightColor}
        onClick={()=>onChange({...value,board,pieces,room:{...room,environment,material,lightColor}})}>
        <span className={'look-scene scene-'+board}>
          <span className="look-floor"/><Piece type="n" color="b" style={pieces}/><Piece type="q" color="w" style={pieces}/>
        </span>
        <strong>{title}</strong>
      </button>
    )}</div>
  </section>;
}

const army:PieceSymbol[]=['p','n','b','r','q','k'];
export function PieceGallery({value,onChange}:Props) {
  const [color,setColor]=useState<Color>('w');
  return <section aria-labelledby="armies-heading">
    <div className="studio-section-heading"><div><h3 id="armies-heading">Your pieces</h3><p>Compare the full set, from pawn to king.</p></div>
      <div role="group" aria-label="Gallery color" className="gallery-color">{(['w','b'] as const).map(c=>
        <button key={c} aria-pressed={color===c} onClick={()=>setColor(c)}>{c==='w'?'White':'Black'}</button>)}</div>
    </div>
    <div className="piece-options army-gallery">{pieceStyles.map(p=>
      <button key={p.id} aria-label={p.id+' pieces'} aria-pressed={value.pieces===p.id} className={value.pieces===p.id?'chosen':''} onClick={()=>onChange({...value,pieces:p.id})}>
        <div className="army-row" data-color={color}>{army.map(type=><Piece key={type} type={type} color={color} style={p.id}/>)}</div>
        <strong>{p.name}</strong><small>{p.description}</small>
      </button>
    )}</div>
  </section>;
}
