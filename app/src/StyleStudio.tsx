import {lazy,Suspense,useEffect,useRef,useState,type CSSProperties} from 'react';
import type {PieceSymbol} from 'chess.js';
import {Piece} from './Board';
import {Collections,PieceGallery} from './StyleCollections';
import {presets,pieceStyles,defaultAppearance,roomFor,saveStylePreset,type Appearance,type RoomSettings,type SavedStylePreset} from './appearance';
import {enableSounds} from './sound';
const BoardScene=lazy(()=>import('./BoardScene'));
const back:PieceSymbol[]=['r','n','b','q','k','b','n','r'];
const previewFen='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const environments:{id:RoomSettings['environment'];name:string;description:string}[]=[
 {id:'studio',name:'Original room',description:'Your familiar board palette'},
 {id:'study',name:'Cozy study',description:'Warm timber and lamplight'},
 {id:'space',name:'Space platform',description:'Stars beyond a floating table'},
 {id:'rain',name:'Rainy window',description:'Cool glass and a quiet evening'},
 {id:'tournament',name:'Tournament room',description:'Clean lines and focused light'}
];
interface Props {ambientState?:'off'|'ready'|'playing'|'unavailable';value:Appearance;onChange:(value:Appearance)=>void;onClose:()=>void;savedPresets?:SavedStylePreset[];onPresetsChange?:(presets:SavedStylePreset[])=>void}
export default function StyleStudio({value,onChange,onClose,savedPresets=[],onPresetsChange,ambientState}:Props){
 const picker=useRef<HTMLDivElement>(null);
 const ref=useRef<HTMLDialogElement>(null),preset=presets.find(p=>p.id===value.board)!,room=roomFor(value);
 const [preview,setPreview]=useState<'2d'|'3d'>('2d'),[name,setName]=useState(''),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{ref.current?.showModal();return()=>ref.current?.close();},[]);
 const jump=(id:string)=>{
  const heading=picker.current?.querySelector<HTMLElement>('#'+id);
  if(!heading)return;
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  heading.closest('section')?.scrollIntoView({block:'start',behavior:'instant'});
 };
 const changeRoom=(change:Partial<RoomSettings>)=>onChange({...value,room:{...room,...change}});
 const audioState=ambientState??(room.ambient==='off'?'off':'ready');
 const startAmbient=(next=room)=>window.dispatchEvent(new CustomEvent('chessmate-ambient-start',{detail:next}));
 const save=()=>{try{onPresetsChange?.(saveStylePreset(savedPresets,value,name));setMessage(`Saved “${name.trim()}”.`);setName('');setError('');}catch(e){setError((e as Error).message);setMessage('');}};
 return <dialog ref={ref} className="style-studio room-studio" onCancel={onClose} aria-labelledby="studio-title">
  <div className="studio-heading"><div><span className="eyebrow">STYLE STUDIO</span><h2 id="studio-title">Make room for your next move.</h2></div><button className="studio-close" aria-label="Close style studio" onClick={onClose}>×</button></div>
  <div className="studio-workspace">
   <aside className={`studio-preview room-preview scene-${value.board}`} data-room={room.environment} data-material={room.material} data-shadows={room.shadows?'on':'off'} data-room-effects={room.effects&&value.animations?'on':'off'} style={{'--room-light':room.lightColor,'--room-brightness':room.brightness} as CSSProperties}>
    <div className="preview-caption"><span className="small-label">LIVE PREVIEW</span><h3>{environments.find(e=>e.id===room.environment)?.name}</h3><p>{preset.name} · {pieceStyles.find(p=>p.id===value.pieces)?.name} pieces</p></div>
    <div className="room-preview-switch" role="group" aria-label="Preview view"><button aria-pressed={preview==='2d'} onClick={()=>setPreview('2d')}>Preview 2D</button><button aria-pressed={preview==='3d'} onClick={()=>setPreview('3d')}>Preview 3D</button></div>
    {preview==='3d'?<div className="room-scene-preview" aria-label="Room scene preview"><Suspense fallback={<p>Preparing the local 3D preview…</p>}><BoardScene fen={previewFen} flipped={false} appearance={value} selected={null} targets={[]} marked={[]} arrows={[]} onSquare={()=>{}} onFallback={()=>setPreview('2d')}/></Suspense></div>:<div className="studio-live-board" data-material={room.material} role="img" aria-label={`${preset.name} board with ${value.pieces} pieces`}>{Array.from({length:64},(_,i)=>{const rank=Math.floor(i/8),file=i%8,type=rank===0||rank===7?back[file]:rank===1||rank===6?'p':null;return <span key={i} className={(rank+file)%2?'mini-dark':'mini-light'}>{type&&<Piece type={type} color={rank<2?'b':'w'} style={value.pieces}/>}</span>;})}</div>}
    <p className="preview-note">{preview==='3d'?'Drag to rotate the table.':'Preview shows the starting position.'}</p><button onClick={()=>onChange({...value,pieces:preset.pieces})}>Use matching pieces</button>
   </aside>
   <div className="studio-catalog">
    <div role="navigation" aria-label="Style sections" className="style-jump">
      {([['collection','Looks'],['armies','Pieces'],['board','Boards'],['room','Rooms'],['light','Lighting'],['feel','Motion'],['looks','Saved']] as const).map(([id,label])=>(
        (id!=='looks'||onPresetsChange)&&<button key={id} onClick={()=>jump(id+'-heading')}>{label}</button>
      ))}
    </div>
    <div className="studio-picker" ref={picker}>
    <Collections value={value} onChange={onChange}/>
    <PieceGallery value={value} onChange={onChange}/>
    <section aria-labelledby="board-heading"><div className="studio-section-heading"><div><h3 id="board-heading">Choose your board</h3><p>Keep your palette or add a different material.</p></div></div><div className="style-grid">{presets.map(p=><button key={p.id} className={`style-card ${p.id===value.board?'chosen':''}`} aria-label={p.name} aria-pressed={value.board===p.id} onClick={()=>onChange({...value,board:p.id})}><div className={`mini-scene scene-${p.id}`}><div className="mini-board">{Array.from({length:16},(_,i)=><span key={i} className={(Math.floor(i/4)+i%4)%2?'mini-dark':'mini-light'}>{i===5?<Piece type="n" color="b" style={value.pieces}/>:i===10?<Piece type="q" color="w" style={value.pieces}/>:null}</span>)}</div><span className="selected-style">{value.board===p.id?'✓':'↗'}</span></div><strong>{p.name}</strong><small>{p.subtitle}</small></button>)}</div>
     <label className="room-field">Board material<select aria-label="Board material" value={room.material} onChange={e=>changeRoom({material:e.target.value as RoomSettings['material']})}><option value="palette">Follow board palette</option><option value="smoked">Smoked glass</option><option value="marble">Marble</option><option value="wood">Walnut wood</option><option value="crystal">Glowing crystal</option></select></label>
    </section>
    <section aria-labelledby="room-heading"><div className="studio-section-heading"><div><h3 id="room-heading">Choose your environment</h3><p>A place to settle in and think.</p></div></div><div className="room-options">{environments.map(e=><button key={e.id} aria-label={e.name} aria-pressed={room.environment===e.id} className={`room-option room-option-${e.id}`} onClick={()=>changeRoom({environment:e.id})}><span className="room-swatch" aria-hidden="true"><i/><i/><i/></span><strong>{e.name}</strong><small>{e.description}</small></button>)}</div></section>
    <section className="room-lighting"><div className="studio-section-heading"><div><h3 id="light-heading">Lighting and atmosphere</h3><p>Set the glow and choose how much detail to show.</p></div></div><div className="room-control-grid"><label className="room-field">Light color<input type="color" aria-label="Light color" value={room.lightColor} onChange={e=>changeRoom({lightColor:e.target.value})}/></label><label className="room-field">Lighting brightness <output>{Math.round(room.brightness*100)}%</output><input type="range" aria-label="Lighting brightness" min="0.5" max="1.8" step="0.1" value={room.brightness} onChange={e=>changeRoom({brightness:Number(e.target.value)})}/></label></div><div className="room-checks"><label><input type="checkbox" checked={room.shadows} onChange={e=>changeRoom({shadows:e.target.checked})}/>Soft shadows</label><label><input type="checkbox" checked={room.effects} onChange={e=>changeRoom({effects:e.target.checked})}/>Atmospheric effects</label></div><p className="room-help">Light color adds a glow to the flat board and lights the 3D scene. Switch off shadows or effects for a quieter room and lighter graphics.</p>
     <div className="room-control-grid"><label className="room-field">Ambient sound<select aria-label="Ambient sound" value={room.ambient} onChange={e=>{const ambient=e.target.value as RoomSettings['ambient'];changeRoom({ambient});if(ambient!=='off')startAmbient({...room,ambient});}}><option value="off">Off</option><option value="rain">Gentle rain</option><option value="fire">Fireplace</option><option value="space">Space hum</option></select></label><label className="room-field">Ambient volume <output>{Math.round(room.volume/.3*100)}%</output><input type="range" aria-label="Ambient volume" min="0" max="0.3" step="0.01" value={room.volume} onChange={e=>changeRoom({volume:Number(e.target.value)})}/></label></div><div className="room-audio-actions"><button disabled={room.ambient==='off'||audioState==='playing'} onClick={()=>startAmbient()}>Resume ambience</button><button disabled={audioState!=='playing'} onClick={()=>window.dispatchEvent(new CustomEvent('chessmate-ambient-pause'))}>Pause ambience</button></div><p className="room-help" aria-label="Ambient playback" aria-live="polite">{audioState==='playing'?'Ambient sound is playing.':audioState==='unavailable'?'Ambient sound is unavailable in this browser.':audioState==='off'?'Ambient sound is off.':'Ambient sound is paused. Choose Resume ambience to listen.'}</p><p className="room-help">Sound is generated on this device. After reopening, choose Resume ambience when you want to listen.</p>
    </section>
    <section className="feel-options"><div className="studio-section-heading"><div><h3 id="feel-heading">The finishing touches</h3><p>A quiet board, or a little movement and sound.</p></div></div><label><span><strong>Smooth moves</strong><small>Let the pieces glide into place.</small></span><input type="checkbox" checked={value.animations} onChange={e=>onChange({...value,animations:e.target.checked})}/></label><label><span><strong>Move sounds</strong><small>Soft, locally generated tones. Off by default.</small></span><input type="checkbox" checked={value.sounds} onChange={e=>{if(e.target.checked)enableSounds();onChange({...value,sounds:e.target.checked});}}/></label><p className="muted">Your device’s reduced-motion preference is always respected.</p></section>
    {onPresetsChange&&<section aria-labelledby="looks-heading"><div className="studio-section-heading"><div><h3 id="looks-heading">Your saved looks</h3><p>Save up to 12 combinations, including lighting and sound choices.</p></div></div><div className="save-look-row"><label className="room-field">Saved look name<input aria-label="Saved look name" type="text" maxLength={40} value={name} placeholder="My rainy study" onChange={e=>{setName(e.target.value);setError('');}}/></label><button onClick={save}>Save current look</button></div>{error&&<p className="room-save-error" role="alert">{error}</p>}{message&&<p className="room-save-message" role="status">{message}</p>}<div className="saved-look-list">{savedPresets.map(p=><div className="saved-look" key={p.id}><span><strong>{p.name}</strong><small>{environments.find(e=>e.id===roomFor(p.appearance).environment)?.name} · {pieceStyles.find(s=>s.id===p.appearance.pieces)?.name}</small></span><button aria-label={`Load ${p.name}`} onClick={()=>{onChange(structuredClone(p.appearance));setMessage(`Loaded “${p.name}”.`);setError('');}}>Load</button><button aria-label={`Delete ${p.name}`} onClick={()=>{onPresetsChange(savedPresets.filter(s=>s.id!==p.id));setMessage(`Deleted “${p.name}”.`);setError('');}}>Delete</button></div>)}</div>{!savedPresets.length&&<p className="room-help">Your saved combinations will appear here and travel with your JSON backup.</p>}</section>}
    </div>
   </div>
  </div>
  <div className="studio-footer"><span><span className="local-dot"/> Saved automatically · entirely offline</span><button onClick={()=>onChange({...defaultAppearance})}>Reset appearance</button><button className="primary" onClick={onClose}>Back to the board →</button></div>
 </dialog>;
}
