import {memo} from 'react';
import type {PieceSymbol} from 'chess.js';
import type {PieceStyle} from './appearance';
import {carvings} from './pieceArmies';

type Palette = [edge: string, shade: string, midtone: string, gleam: string, accent: string];

// A dark keyline on pale pieces and a light rim on dark ones keep every
// material readable independently of the board colors or shadow preference.
const materials: Record<PieceStyle, [white: Palette, black: Palette]> = {
  galaxy: [
    ['#334a78', '#81a7e4', '#c2edff', '#ffffff', '#ac88ff'],
    ['#e0b6ff', '#150f3b', '#432486', '#9954d7', '#fd8be7'],
  ],
  crystal: [
    ['#2e5769', '#6abbc7', '#b4f6f2', '#ffffff', '#e9ffff'],
    ['#b8f8ff', '#071934', '#174a6a', '#4988a4', '#79f6ff'],
  ],
  classic: [
    ['#243d34', '#dfd6ba', '#fff8e4', '#fffcef', '#fff8e4'],
    ['#d4debd', '#0f2822', '#1e3b32', '#3a5c4d', '#c7d9b5'],
  ],
  porcelain: [
    ['#3b4c64', '#b4c8d2', '#f2f1e9', '#ffffff', '#fffbe6'],
    ['#d2e3ee', '#101825', '#243448', '#597082', '#aecbdc'],
  ],
  gilded: [
    ['#69411f', '#bb7525', '#f6bb48', '#fff8cd', '#fff4b6'],
    ['#ffdc8e', '#251715', '#553621', '#a77339', '#fac560'],
  ],
  neon: [
    ['#034057', '#37c4e5', '#8ff4fa', '#c9ffff', '#00efff'],
    ['#ffbaf2', '#210a37', '#44103e', '#77176e', '#ff54cb'],
  ],
  wood: [
    ['#583422', '#c3864a', '#efbd7c', '#ffdfaa', '#ffe4b5'],
    ['#ffd5a2', '#2d170f', '#59321f', '#93532c', '#f4b477'],
  ],
  frosted: [
    ['#345476', '#a5cbef', '#d8f4ff', '#ffffff', '#f9fdff'],
    ['#c8edff', '#142748', '#244e7a', '#4b8cbd', '#99d5ff'],
  ],
  metal: [
    ['#3c4a5f', '#78879d', '#c4d5e4', '#ffffff', '#eefcff'],
    ['#ffcca4', '#341b20', '#78422f', '#d27e56', '#ffbd89'],
  ],
  future: [
    ['#17535c', '#33bda9', '#8af5d5', '#f2fffd', '#00ffca'],
    ['#ded6ff', '#171338', '#3e2d77', '#8268c6', '#bb9eff'],
  ],
};

const crown = [[9, 15], [19.5, 10], [32, 6], [44.5, 10], [55, 15]];
const specks = 'M18 18h.1M24 19h.1M38 22h.1M33 15h.1M44 29h.1M30 36h.1M40 43h.1M21 43h.1M25 28h.1M35 46h.1M27 12h.1M24 47h.1M32 24h.1M47 34h.1';
type Props = {type: PieceSymbol; white: boolean; finish: PieceStyle; id: string};

function Surface({finish, id, white, palette}: Omit<Props, 'type'> & {palette: Palette}) {
  const [, shade, mid, gleam, accent] = palette;
  const polished = finish === 'metal' || finish === 'gilded';
  const bands = polished
    ? [shade, mid, gleam, mid, shade, mid, gleam, mid, shade]
    : [mid, gleam, mid, shade, mid];
  return <defs>
    <linearGradient id={id+'-body'} x1="0" y1="0" x2="1" y2={polished ? '.25' : '.5'}>
      {bands.map((color, i) => <stop key={i} offset={i/(bands.length-1)} stopColor={color}/>)}
    </linearGradient>
    {finish === 'galaxy' && <radialGradient id={id+'-cloud'}>
      <stop stopColor={accent} stopOpacity=".92"/>
      <stop offset=".46" stopColor={white ? '#8ab9ff' : '#9256f6'} stopOpacity=".72"/>
      <stop offset="1" stopColor={shade} stopOpacity="0"/>
    </radialGradient>}
    {(finish === 'galaxy' || finish === 'wood' || finish === 'crystal' || finish === 'frosted') &&
      <pattern id={id+'-surface'} width="64" height="64" patternUnits="userSpaceOnUse">
        <rect width="64" height="64" fill={'url(#'+id+'-body)'}/>
        {finish === 'galaxy' && <>
          <ellipse cx="31" cy="30" rx="34" ry="11" fill={'url(#'+id+'-cloud)'} transform="rotate(-43 31 30)"/>
          <path d="M10 43Q38 32 49 8Q39 29 10 43" fill={white ? '#7f82ed' : '#f8c7ff'} opacity=".55"/>
          <path d={specks} stroke="#fff" strokeWidth="1.65" strokeLinecap="round"/>
          <path d="M29 16l.8 2.3 2.7.7-2.7.7L29 22l-.8-2.3-2.7-.7 2.7-.7ZM34 37l.7 2 2.3.7-2.3.7L34 43l-.7-2.6-2.3-.7 2.3-.7Z" fill="#fff"/>
        </>}
        {finish === 'wood' && <g fill="none" stroke={white ? '#894b28' : '#ffbd77'} opacity=".34">
          <path d="M8 12Q24 19 18 31T14 60M12 8Q30 18 22 32T20 60M22 5Q32 12 30 30T27 64M29 4Q38 14 34 33T34 64M39 5Q45 12 40 26T46 55M48 10Q41 26 49 32T54 48" strokeWidth=".92"/>
          <path d="M27 11Q33 21 26 34T25 60M42 8Q48 24 43 27T51 57" strokeWidth=".48"/>
        </g>}
        {finish === 'crystal' && <>
          <path d="M7 9L32 27L19 48ZM25 6L42 22L34 32ZM35 33L58 14L44 48ZM19 51L32 27L37 49Z" fill={gleam} opacity=".55"/>
          <path d="M16 8L29 40L32 27ZM42 22L33 33L44 48ZM18 47L31 35L30 50Z" fill={shade} opacity=".7"/>
          <path d="M13 13L32 27L19 48L41 36L49 14L32 27L26 7M32 27L44 48" fill="none" stroke={accent} strokeWidth=".85" opacity=".85"/>
        </>}
        {finish === 'frosted' && <path d="M6 30Q35 30 55 7V21Q32 39 6 37ZM9 42Q33 42 52 25V28Q34 44 9 45Z" fill={accent} opacity=".37"/>}
      </pattern>}
  </defs>;
}

// Keep the profiles consistent across the back rank, while allowing pawns
// and the narrower pieces to use proportionally smaller plinths.
function Plinth({finish, foot, body, rail}: {finish:PieceStyle; foot:number; body:string; rail:string}) {
  const x = 32-foot, r = 32+foot;
  switch(finish) {
    case 'galaxy': return <>
      <path d={`M${x+3} 49Q32 57 ${r-3} 49L${r} 54Q32 64 ${x} 54Z`} fill={body}/>
      <path d={`M${x+4} 53Q32 59 ${r-4} 53`} stroke={rail} strokeWidth="1.6" fill="none"/>
      <path d="M32 48L37 54L32 60L27 54Z" fill={body} strokeWidth="1.7"/>
    </>;
    case 'crystal': return <>
      <path d={`M${x+5} 49L32 51L${r-5} 49L${r} 55L${r-9} 59H${x+9}L${x} 55Z`} fill={body}/>
      <path d={`M${x+5} 49L${x+9} 59L32 51L${r-9} 59L${r-5} 49`} strokeWidth="1.25" fill="none"/>
    </>;
    case 'wood': return <>
      <path d={`M${x+6} 48C${x-3} 48 ${x-4} 59 ${x+5} 59Q32 61 ${r-5} 59C${r+4} 59 ${r+3} 48 ${r-6} 48Q32 51 ${x+6} 48Z`} fill={body}/>
      <path d={`M${x} 55Q32 58 ${r} 55`} strokeWidth="1.4" fill="none"/>
      <path d={`M${x+5} 52L29 53`} stroke={rail} strokeWidth="1.85"/>
    </>;
    case 'frosted': return <path d={`M${x} 49C${x-10} 64 ${r+10} 64 ${r} 49Q32 55 ${x} 49Z`} fill={body}/>;
    case 'porcelain': return <>
      <path d={`M${x+5} 49Q32 52 ${r-5} 49Q${r-8} 55 ${r} 56L${r-2} 59H${x+2}L${x} 56Q${x+8} 55 ${x+5} 49Z`} fill={body}/>
      <path d={`M${x+4} 55H${r-4}`} strokeWidth="1.8" fill="none"/>
    </>;
    case 'gilded': return <>
      <path d={`M${x+6} 48H${r-6}L${r} 52L${r-3} 55L${r+1} 59H${x-1}L${x+3} 55L${x} 52Z`} fill={body}/>
      <path d={`M${x+3} 55H${r-3}`} strokeWidth="1.45" fill="none"/>
      <path d={`M${x+3} 52H${r-3}`} stroke={rail} strokeWidth="1.8" fill="none"/>
      <path d="M32 48L37 53L32 58L27 53Z" fill={rail} strokeWidth="1.4"/>
    </>;
    case 'metal': return <>
      <path d={`M${x+4} 49H${r-4}V53H${r}V59H${x}V53H${x+4}Z`} fill={body}/>
      <path d={`M${x+4} 53H${r-4}`} fill="none" strokeWidth="1.5"/>
      <path d={`M${x+4} 56H${x+7}M${r-7} 56H${r-4}`} strokeWidth="2"/>
    </>;
    case 'neon': return <>
      <rect x={x} y="53.5" width={2*foot} height="6" rx="3" fill={body}/>
      <path d={`M${x+3} 56.5H${r-3}`} stroke={rail} strokeWidth="2.3"/>
    </>;
    default: {
      const base = finish === 'future'
        ? `M${x+4} 49H${r-4}L${r} 54V59H${x}V54Z`
        : `M${x+4} 49H${r-4}Q${r} 50 ${r} 55V58Q32 61 ${x} 58V55Q${x} 50 ${x+4} 49Z`;
      return <>
        <path d={base} fill={body}/>
        <path d={`M${x+1} 55H${r-1}`} fill="none" strokeWidth="1.65" opacity=".78"/>
        {finish === 'future' && <path d={`M${x+5} 52H${r-5}`} stroke={rail} strokeWidth="2.5"/>}
      </>;
    }
  }
}

const eyes: Record<PieceStyle, string> = {
  galaxy: 'M22 17L28 14L26 18L22 19Z',
  wood: 'M20 19Q21 14 27 17Q25 21 20 19Z',
  crystal: 'M20 18L27 15L24 20Z',
  porcelain: 'M21 18Q22 15 27 17Q24 20 21 18Z',
  gilded: 'M22 16L27 14L27 18Z',
  frosted: 'M20 19Q21 15 26 17Q25 21 20 19Z',
  neon: 'M24 19L29 16V19L25 21Z',
  metal: 'M21 19L28 16V20H21Z',
  future: 'M23 17L31 15L26 20H23Z',
  classic: 'M22 18Q23 14 28 16Q27 20 22 18Z',
};
const slits: Partial<Record<PieceStyle,string>> = {
  galaxy: 'M40 14L32 24', wood: 'M42 14L30 24', porcelain: 'M38 10L31 17',
  gilded: 'M40 13L30 22', neon: 'M43 12L35 19', metal: 'M40 12L28 23',
  future: 'M38 12L28 24',
};

function Orbit({type, white}: Pick<Props,'type'|'white'>) {
  const color = white ? '#588ccb' : '#f399ff';
  const ring = type === 'p'
    ? 'M17 17C-4 33 46 22 54 11Q58 6 45 8'
    : 'M17 40C-5 53 32 51 53 39Q64 32 51 32';
  return <>
    <path d={ring} strokeWidth="4" stroke="currentColor" fill="none"/>
    <path d={ring} stroke={white ? '#e9ffff' : '#fadaff'} strokeWidth="1.85" fill="none"/>
    {type === 'q' && <circle cx="32" cy="5.5" r="3.9" fill={white ? '#fff' : '#cf76fb'} strokeWidth="1.55"/>}
    {type === 'n' && <path d="M43 19L45 25L51 27L45 29L43 35L41 29L35 27L41 25Z" fill="#fff" stroke={color} strokeWidth="1.1"/>}
    {type === 'r' && <path d="M32 17L34 23L39 24L34 26L32 31L30 26L25 24L30 23Z" fill="#fff" stroke={color} strokeWidth="1.1"/>}
    <path d="M10 6L11 9L14 10L11 11L10 14L9 11L6 10L9 9Z" fill={white ? '#d9fcff' : '#fff'} stroke={color} strokeWidth="1"/>
  </>;
}

function RoomPiece({type, white, finish, id}: Props) {
  const palette = materials[finish][white ? 0 : 1];
  const [edge, shade, mid, gleam, accent] = palette;
  const future = finish === 'future';
  const flat = finish === 'classic';
  const neon = finish === 'neon';
  const {outline, cuts, relief, light, foot} = carvings[finish][type];
  const patterned = ['galaxy', 'wood', 'frosted', 'crystal'].includes(finish);
  const surface = flat ? mid : 'url(#'+id+(patterned ? '-surface)' : '-body)');
  const rail = future || neon || finish === 'gilded' || finish === 'metal' ? accent : gleam;
  const body = flat ? mid : 'url(#'+id+'-body)';
  return <svg viewBox="0 0 64 64" aria-hidden="true" className={`piece ${white ? 'w' : 'b'} finish-${finish}`} style={{color: edge}}>
    {!flat && <Surface {...{finish, id, white, palette}}/>}
    <g strokeLinejoin="round" strokeLinecap="round" stroke={edge} strokeWidth={flat ? 2.55 : 2.15}
       fill={surface} transform={type === 'p' ? 'translate(4.48 8.26) scale(.86)' : undefined}>
      <path d={outline} fillRule="evenodd"/>
      {!flat && <path d={relief} fill={white ? shade : '#050b1e'} stroke="none" opacity={white ? .64 : .46}/>}
      <path d={cuts} fill="none" strokeWidth={flat ? 2.1 : 1.7} opacity={white || flat ? .92 : .8}/>
      {!flat && <path d={light} stroke={white ? '#fff' : rail} strokeWidth="1.65" opacity=".77" fill="none"/>}
      {type === 'n' && <path d={eyes[finish]} fill={edge} strokeWidth=".9"/>}
      {type === 'b' && finish !== 'crystal' && <path d={slits[finish] ?? 'M39.5 13L29 24.5'} fill="none" strokeWidth="3.4"/>}
      {type === 'q' && flat && crown.map(([cx,cy], i) =>
        <circle key={i} cx={cx} cy={cy} r={i === 2 ? 3.8 : 3.25} fill={mid} strokeWidth="1.9"/>)}
      {finish === 'porcelain' && <path d="M27 44Q32 37 37 44Q32 41 27 44Z" stroke={white ? '#2757ac' : '#bedffe'} strokeWidth="1.35" fill="none"/>}
      {finish === 'galaxy' && <Orbit type={type} white={white}/>}
      <Plinth {...{finish, foot, body, rail}}/>
      {(neon || future) && <path d={outline} fill="none" stroke={white ? '#edffff' : accent} strokeWidth=".9"/>}
    </g>
  </svg>;
}

export default memo(RoomPiece);
