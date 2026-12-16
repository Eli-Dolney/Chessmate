import {useMemo, useState} from 'react';
import {DEFAULT_POSITION, type Color} from 'chess.js';
import {Piece} from './Board';
import {positionKey} from './chess';
import {openingTrail} from './openingTrail';
import {useOpenings} from './openings';
import type {PositionHistory} from './types';

interface Props {
  position: PositionHistory;
  player: Color;
  exploring: boolean;
  onExplore?: () => void;
  onReplay?: (ply: number) => void;
}

export default function LiveOpening({position, player, exploring, onExplore, onReplay}: Props) {
  const {rows, error} = useOpenings();
  const [expanded, setExpanded] = useState(false);
  const trail = useMemo(() => openingTrail(rows, position), [rows, position.initialFen, position.moves.join(' ')]);
  const {entry, exact, pliesSinceMatch} = trail;
  const first = !position.moves.length && positionKey(position.initialFen) === positionKey(DEFAULT_POSITION);
  const label = first ? 'Starting position' : error ? 'Opening unavailable' : !rows.length ? 'Finding the opening…' :
    entry?.name ?? 'No named position yet';
  const matchedPly = position.moves.length - (pliesSinceMatch ?? 0);

  return <section className="live-opening" aria-label="Opening tracker">
    <div className="opening-now" aria-live="polite" aria-atomic="true">
      <div className="opening-kicker">
        <span className="opening-signal"/>{exploring ? 'Exploring' : 'Live opening'}
        {entry && !exact && <span className="earlier-match">Last named position</span>}
        {entry && <abbr title="Encyclopaedia of Chess Openings code">{entry.eco}</abbr>}
      </div>
      <h2>{label}</h2>
      {error ? <p>{error}</p> : first ? <p>Play a move to identify White’s opening and Black’s reply.</p> :
        <div className="opening-sides">{(['w','b'] as const).map(color => {
          const side = color === 'w' ? trail.white : trail.black;
          return <div key={color} data-side={color}>
            <span className="opening-emblem"><Piece type="k" color={color}/></span>
            <div><small>{color === 'w' ? 'White' : 'Black'}{!exploring && player === color ? ' · You' : ''}</small>
            <strong>{side.name}</strong></div>
          </div>;
        })}</div>}
    </div>
    {!error && !!rows.length && !first && <>
      <button className="plan-disclosure" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
        {expanded?'Hide opening plans':'What are both sides setting up?'}<span aria-hidden="true">{expanded?'−':'+'}</span>
      </button>
      {expanded && <div className="opening-plans">
        {entry && !exact && <p className="match-context">The last match was {pliesSinceMatch} {pliesSinceMatch===1?'half-move':'half-moves'} ago. These ideas describe the opening. Check what’s changed since then.</p>}
        {!entry && <p className="match-context">This position has no match in the local catalog. These are general opening ideas.</p>}
        <p><b>White</b>{trail.white.plan}</p>
        <p><b>Black</b>{trail.black.plan}</p>
        {(onExplore || (entry && onReplay && matchedPly>0)) && <div className="opening-actions">
          {onExplore && <button onClick={onExplore}>Explore replies here</button>}
          {entry && onReplay && matchedPly>0 && <button onClick={()=>onReplay(matchedPly)}>Replay this opening</button>}
        </div>}
      </div>}
    </>}
  </section>;
}
