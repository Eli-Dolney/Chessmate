import {useEffect,useRef,useState} from 'react';
import {Chess,type Square,type PieceSymbol} from 'chess.js';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {roomFor,type Appearance} from './appearance';
import {makeRoom,surfaceTexture,tileMaterials,makeFrame,contactShadows} from './sceneRoom';
import {sculpt,type Sculpture} from './pieceSculpture';

type CameraView='player'|'overhead'|'angle';
type Arrow={move:string;kind:'original'|'alternative'|'reply'};
interface Props {fen:string;flipped:boolean;appearance:Appearance;selected:Square|null;targets:string[];marked:string[];last?:string;arrows:Arrow[];onSquare:(s:Square)=>void;onFallback:()=>void}
const palettes:Record<Appearance['board'],[number,number,number]>={nebula:[0x8888b2,0x302348,0x181227],aurora:[0x8ac5b9,0x254f4d,0x112e30],obsidian:[0x87909f,0x252932,0x15171f],classic:[0xe6dfbb,0x71845c,0x293c30],ember:[0xd7ac79,0x693e35,0x261d23],ocean:[0x91b9c7,0x214d66,0x112d40],walnut:[0xd0a77e,0x6b4029,0x38261d],neon:[0x8284ae,0x27203f,0x131326],royal:[0xbacbee,0x28478c,0x172953],sakura:[0xf2c9c2,0x873e5a,0x442339],jade:[0xc4dbc2,0x236951,0x183d34]};
function point(square:string,y=.13){return new T.Vector3(square.charCodeAt(0)-100.5,y,4.5-Number(square[1]));}
function dispose(group:T.Object3D){
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
 group.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.Line){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);}}if(o instanceof T.Light&&(o as T.DirectionalLight).shadow)(o as T.DirectionalLight).shadow.dispose();});
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
function galaxy(white:boolean){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const c=canvas.getContext('2d')!,mist=c.createLinearGradient(0,30,90,255);
 const stops=white?['#c1f6ff','#5178b7','#a4dfff','#828deb']:['#141532','#6b3599','#341759','#14103c'];
 stops.forEach((color,i)=>mist.addColorStop(i/3,color));c.fillStyle=mist;c.fillRect(0,0,256,256);
 // The diagonal nebula follows the turned surface around each figure.
 for(let i=0;i<18;i++){
  const x=(i*73)%256,y=76+Math.sin(x*.024)*38+i*6;
  const glow=c.createRadialGradient(x,y,0,x,y,48);
  glow.addColorStop(0,white?'#f8ffff67':'#dc86ff4a');glow.addColorStop(1,'#aaaaff00');
  c.fillStyle=glow;c.fillRect(x-48,y-48,96,96);
 }
 for(let i=0;i<95;i++){
  const x=(i*73)%256,y=(i*i*53+31)%251,r=i%8===0?3.6:1.6;
  c.fillStyle=i%3?'#ffffffdd':'#fff';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  if(i%8===0){
   c.fillRect(x-6,y-1,12,2);c.fillRect(x-1,y-8,2,16);
  }
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 return texture;
}
// A tiny, original studio reflection gives metal readable highlights even without a room texture.
function metalReflection(){
 const faces=Array.from({length:6},(_,side)=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d')!,g=c.createLinearGradient(0,0,64,64);g.addColorStop(0,side===2?'#f7f0de':'#7e8b9d');g.addColorStop(.4,'#354352');g.addColorStop(.48,'#d3dce1');g.addColorStop(.6,'#5c6a7b');g.addColorStop(1,side===3?'#2e3440':'#8795aa');c.fillStyle=g;c.fillRect(0,0,64,64);return canvas;});
 const texture=new T.CubeTexture(faces);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;return texture;
}
function finishes(white:boolean,appearance:Appearance,reflection:T.CubeTexture|null){
 const style=appearance.pieces,room=roomFor(appearance),faceted=style==='crystal'||style==='future';
 const luminous=style==='future'||style==='neon',metal=style==='metal'||style==='gilded';
 const [color,trim]=({
  galaxy:white?[0xffffff,0x285c95]:[0xffffff,0xe3adff],
  crystal:white?[0xb7edff,0x418596]:[0x3d356e,0xa1edff],
  classic:white?[0xe9ddba,0x926539]:[0x234034,0xddb876],
  porcelain:white?[0xfff8e9,0x476291]:[0x192d46,0xd8c19b],
  gilded:white?[0xf6ce75,0x93672e]:[0x7e462b,0xffda93],
  neon:white?[0x8deaf9,0x177c91]:[0x57215e,0xff5bc5],
  wood:white?[0xffffff,0x814728]:[0xffffff,0xe7b575],
  frosted:white?[0xc4edf8,0x659bac]:[0x305581,0x9be9f8],
  metal:white?[0xd2e3f4,0x465b73]:[0x7d4936,0xfad196],
  future:white?[0xadedde,0x118c83]:[0x463366,0xc39cff]
 })[style];
 const body=new T.MeshPhysicalMaterial({
  color,map:style==='galaxy'?galaxy(white):style==='wood'?surfaceTexture('carved',white):null,
  envMap:reflection,envMapIntensity:metal?.95:.46,
  metalness:metal?.72:style==='future'?.32:style==='wood'||style==='frosted'?0:.1,
  roughness:style==='frosted'?.65:style==='wood'?.49:style==='porcelain'?.18:style==='metal'?.25:.31,
  clearcoat:style==='frosted'?.18:style==='wood'?.32:.65,clearcoatRoughness:.23,flatShading:faceted,
  emissive:luminous?color:0,emissiveIntensity:room.effects?.13:0
 });
 const inlay=new T.MeshStandardMaterial({
  color:trim,roughness:.3,metalness:luminous?.06:.35,envMap:reflection,envMapIntensity:.55,
  emissive:trim,emissiveIntensity:room.effects&&luminous?.55:.04
 });
 const carving=new T.MeshStandardMaterial({color:white?0x132536:0xffe3bc,roughness:.68});
 return {body,inlay,carving};
}

// The detached library owns the GPU resources for each figure, including
// captured pieces. Clones on the board share the same geometry and finishes.
function pieceLibrary(appearance:Appearance){
 const library=new T.Group();
 const reflection=['metal','gilded','future'].includes(appearance.pieces)?metalReflection():null;
 const materials={w:finishes(true,appearance,reflection),b:finishes(false,appearance,reflection)};
 for(const type of ['p','r','n','b','q','k'] satisfies PieceSymbol[]){
  const geometry=sculpt(type,appearance.pieces);
  for(const color of ['w','b'] as const){
   const model=new T.Group();
   model.name=color+type;
   if(type==='n')model.rotation.y=color==='w'?Math.PI/3:-2*Math.PI/3;
   for(const layer of Object.keys(geometry) as (keyof Sculpture)[]){
    const mesh=new T.Mesh(geometry[layer],materials[color][layer]);
    mesh.castShadow=true;mesh.receiveShadow=true;
    model.add(mesh);
   }
   library.add(model);
  }
 }
 return library;
}
export default function BoardScene(props:Props){
 const host=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;
 const cameraPose=useRef<{position:number[];target:number[];flipped:boolean}|null>(null);
 const room=roomFor(props.appearance);
 const api=useRef<{update:()=>void;reset:(view?:CameraView)=>void;orbit:(angle:number)=>void;zoom:(factor:number)=>void;lighting:()=>void}|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  const container=host.current!;setError('');let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});}catch{setError('3D graphics are unavailable in this browser. Your flat board is still ready.');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.shadowMap.enabled=room.shadows;renderer.shadowMap.type=T.PCFShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','3D chess board. Drag to orbit, scroll to zoom. Arrow keys rotate, plus and minus zoom, Home resets.');container.appendChild(canvas);
  canvas.dataset.environment=room.environment;canvas.dataset.material=room.material;canvas.dataset.light=room.lightColor;canvas.dataset.brightness=String(room.brightness);canvas.dataset.shadows=String(room.shadows);canvas.dataset.effects=String(room.effects);canvas.dataset.pieceStyle=props.appearance.pieces;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,80),controls=new OrbitControls(camera,canvas);controls.enablePan=false;controls.enableDamping=false;controls.minDistance=9;controls.maxDistance=24;controls.minPolarAngle=.08;controls.maxPolarAngle=1.35;
  const [light,dark,frame]=palettes[props.appearance.board];
  scene.add(makeRoom(room));if(room.environment!=='studio')scene.background=new T.Color(room.environment==='space'?0x090e21:room.environment==='study'?0x25352e:room.environment==='rain'?0x263b4d:0x6c7b83);
  const ambientLight=new T.HemisphereLight(0xf1f5ff,0x73647c);
  const sun=new T.DirectionalLight(room.lightColor);
  sun.position.set(-4,9,5);sun.castShadow=room.shadows;
  sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-6.3,right:6.3,top:6.3,bottom:-6.3,near:.5,far:22});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00045;sun.shadow.normalBias=.015;sun.shadow.radius=2;
  const rim=new T.DirectionalLight(room.environment==='study'?0xffe3bf:0xb2d8ff);
  rim.position.set(4,3,-6);
  scene.add(ambientLight,sun,rim,makeFrame(room,frame));
  const table=new T.Mesh(new T.CylinderGeometry(7.7,8,.22,80),new T.MeshStandardMaterial({color:room.environment==='study'?0xffffff:room.environment==='tournament'?0xbfc7c8:0x191d29,map:room.environment==='study'?surfaceTexture('wood',false):null,roughness:.85}));table.position.y=-.5;table.receiveShadow=true;scene.add(table);
  const tileFinishes=tileMaterials(room,light,dark);
  // Sample different regions of one stone or wood slab for neighboring tiles.
  const tileShapes=Array.from({length:tileFinishes[0].map?16:1},(_,index)=>{
   const geometry=new T.BoxGeometry(.995,.1,.995);
   if(tileFinishes[0].map){
    const uv=geometry.getAttribute('uv');
    const scale=room.material==='wood'?.67:.46;
    const u=((index*7)%16)/15*(1-scale),v=((index*11)%16)/15*(1-scale);
    for(let i=0;i<uv.count;i++){
     uv.setXY(i,u+uv.getX(i)*scale,v+uv.getY(i)*scale);
    }
   }
   return geometry;
  });
  const tiles=new T.Group();scene.add(tiles);
  for(let rank=1;rank<=8;rank++)for(let file=0;file<8;file++){
   const square=String.fromCharCode(97+file)+rank;
   const shape=tileShapes[(file*3+rank*7+file*rank)%tileShapes.length];
   const tile=new T.Mesh(shape,tileFinishes[(file+rank)%2===1?1:0]);
   tile.position.copy(point(square,.07));tile.userData.square=square;tile.receiveShadow=true;tiles.add(tile);
  }
  const library=pieceLibrary(props.appearance);
  const contacts=contactShadows();contacts.mesh.visible=room.shadows;
  const pieces=new T.Group(),marks=new T.Group();scene.add(pieces,marks,contacts.mesh);let frameId=0;
  const render=()=>{cancelAnimationFrame(frameId);frameId=requestAnimationFrame(()=>{renderer.render(scene,camera);canvas.dataset.camera=camera.position.toArray().map(v=>v.toFixed(2)).join(',');});};
  const reset=(view:CameraView='angle')=>{
   const side=latest.current.flipped?-1:1;
   if(view==='overhead')camera.position.set(0,13.6,side*1.12);
   else if(view==='player')camera.position.set(0,9.4,side*13.4);
   else camera.position.set(side*6.4,12.35,side*12.1);
   controls.target.set(0,.1,0);controls.update();render();
  };
  const orbit=(angle:number)=>{const offset=camera.position.clone().sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),angle);camera.position.copy(controls.target).add(offset);controls.update();render();};
  const zoom=(factor:number)=>{const offset=camera.position.clone().sub(controls.target);offset.setLength(T.MathUtils.clamp(offset.length()*factor,9,24));camera.position.copy(controls.target).add(offset);controls.update();render();};
  const update=()=>{
   dispose(marks);marks.clear();
   const p=latest.current,board=new Chess(p.fen);
   if(canvas.dataset.position!==p.fen){
    pieces.clear();
    for(const entry of board.board().flat()){
     if(!entry)continue;
     const model=library.getObjectByName(entry.color+entry.type)!.clone();
     model.position.copy(point(entry.square));model.traverse(o=>o.userData.square=entry.square);
     pieces.add(model);
    }
    contacts.paint(pieces.children);
   }
   const ring=(square:string,color:number,solid=false)=>{const m=new T.Mesh(solid?new T.CircleGeometry(.13,24):new T.RingGeometry(.36,.41,32),new T.MeshBasicMaterial({color,side:T.DoubleSide,depthTest:false,transparent:true,opacity:.92}));m.rotation.x=-Math.PI/2;m.position.copy(point(square,.14));m.renderOrder=2;marks.add(m);};
   if(p.last){ring(p.last.slice(0,2),0xe6ca80);ring(p.last.slice(2,4),0xe6ca80);}if(p.selected)ring(p.selected,0x63e6dc);p.targets.forEach(s=>ring(s,0x63e6dc,!board.get(s as Square)));p.marked.forEach(s=>ring(s,0xf3a0dc));
   for(const a of p.arrows){const from=point(a.move.slice(0,2),.2),to=point(a.move.slice(2,4),.2),direction=to.clone().sub(from),length=direction.length(),color=a.kind==='original'?0xffc777:a.kind==='alternative'?0x63e6dc:0xf3a0dc;direction.normalize();const material=new T.MeshBasicMaterial({color,depthTest:false,transparent:true,opacity:.9});const shaft=new T.Mesh(new T.CylinderGeometry(.045,.045,Math.max(.01,length-.25),10),material);shaft.position.copy(from).addScaledVector(direction,(length-.25)/2);shaft.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction);shaft.renderOrder=5;const tip=new T.Mesh(new T.ConeGeometry(.17,.35,16),material);tip.position.copy(to).addScaledVector(direction,-.1);tip.quaternion.copy(shaft.quaternion);tip.renderOrder=5;marks.add(shaft,tip);}
   canvas.dataset.position=p.fen;canvas.dataset.pieces=String(pieces.children.length);canvas.dataset.arrows=String(p.arrows.length);render();
  };
  const lighting=()=>{const settings=roomFor(latest.current.appearance);renderer.shadowMap.enabled=settings.shadows;sun.castShadow=settings.shadows;sun.color.set(settings.lightColor);contacts.mesh.visible=settings.shadows;sun.intensity=3.5*settings.brightness;ambientLight.intensity=2.1*settings.brightness;rim.intensity=2.6*settings.brightness;canvas.dataset.light=settings.lightColor;canvas.dataset.brightness=String(settings.brightness);canvas.dataset.shadows=String(settings.shadows);render();};
  lighting();
  api.current={update,reset,orbit,zoom,lighting};controls.addEventListener('change',render);
  const resize=new ResizeObserver(()=>{const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();render();});resize.observe(container);
  let down:{x:number;y:number}|null=null,moved=false;const pointerDown=(e:PointerEvent)=>{down=e.button===0?{x:e.clientX,y:e.clientY}:null;moved=false;};const pointerMove=(e:PointerEvent)=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)moved=true;};
  const pointerUp=(e:PointerEvent)=>{if(!down||moved){down=null;return;}down=null;const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const hit=ray.intersectObjects([pieces,tiles],true).find(h=>h.object.userData.square);if(hit)latest.current.onSquare(hit.object.userData.square as Square);};
  const key=(e:KeyboardEvent)=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')reset();else if(e.key==='ArrowLeft'||e.key==='ArrowRight')orbit(e.key==='ArrowLeft'?.15:-.15);else if(e.key==='ArrowUp'||e.key==='ArrowDown'){const s=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));s.phi=T.MathUtils.clamp(s.phi+(e.key==='ArrowUp'?-.1:.1),.08,1.35);camera.position.copy(controls.target).add(new T.Vector3().setFromSpherical(s));controls.update();render();}else zoom(e.key==='-'?1.1:.9);};
  const lost=(e:Event)=>{e.preventDefault();setError('The 3D graphics context was interrupted. Switch to the flat board, then try 3D again.');};
  canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('keydown',key);canvas.addEventListener('webglcontextlost',lost);
  const pose=cameraPose.current;if(pose&&pose.flipped===props.flipped){camera.position.fromArray(pose.position);controls.target.fromArray(pose.target);controls.update();render();}else reset();update();
  return()=>{cameraPose.current={position:camera.position.toArray(),target:controls.target.toArray(),flipped:latest.current.flipped};api.current=null;resize.disconnect();controls.dispose();cancelAnimationFrame(frameId);canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('keydown',key);canvas.removeEventListener('webglcontextlost',lost);pieces.clear();dispose(library);dispose(scene);renderer.dispose();renderer.forceContextLoss();canvas.remove();};
 },[props.appearance.board,props.appearance.pieces,room.environment,room.material,room.effects]);
 useEffect(()=>{api.current?.update();},[props.fen,props.selected,props.targets.join(','),props.marked.join(','),props.last,JSON.stringify(props.arrows)]);
 useEffect(()=>{api.current?.reset();},[props.flipped]);
 useEffect(()=>{api.current?.lighting();},[room.lightColor,room.brightness,room.shadows]);
 return <div className="scene-shell"><div ref={host} className="board-scene"/>{error&&<div className="scene-error" role="alert"><p>{error}</p><button onClick={props.onFallback}>Use flat board</button></div>}<div className="scene-controls"><button aria-label="Rotate board left" onClick={()=>api.current?.orbit(.3)}>↶ Rotate</button><button aria-label="Rotate board right" onClick={()=>api.current?.orbit(-.3)}>Rotate ↷</button><button aria-label="Zoom in" onClick={()=>api.current?.zoom(.9)}>＋</button><button aria-label="Zoom out" onClick={()=>api.current?.zoom(1.1)}>−</button><button onClick={()=>api.current?.reset('player')}>Player view</button><button onClick={()=>api.current?.reset('overhead')}>Overhead</button><button onClick={()=>api.current?.reset()}>Reset camera</button></div><p className="scene-help">Drag to look around · scroll or pinch to zoom · click a piece, then its destination. Switch to 2D for square-by-square keyboard play and drawing arrows.</p></div>;
}
