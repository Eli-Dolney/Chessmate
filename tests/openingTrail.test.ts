import {describe,expect,it} from 'vitest';
import {Chess,DEFAULT_POSITION} from 'chess.js';
import rows from '../src/data/openings.json';
import {openingTrail} from '../src/openingTrail';
import {recognizeOpening} from '../src/openings';
import type {PositionHistory} from '../src/types';

function position(line:string,initialFen=DEFAULT_POSITION):PositionHistory{
 const board=new Chess(initialFen);
 const moves=line.split(' ').filter(Boolean).map(san=>board.move(san).lan);
 return {initialFen,moves};
}
const identify=(line:string)=>openingTrail(rows,position(line));

describe('live opening identification',()=>{
 it('leaves Black unassigned until the first reply and keeps a real unnamed reply',()=>{
  expect(identify('').pliesSinceMatch).toBeNull();
  expect(identify('e4')).toMatchObject({entry:{eco:'B00'},exact:true,white:{name:"King's Pawn Game"},black:{name:'Awaiting reply'}});
  expect(identify('e4 b5')).toMatchObject({entry:{eco:'B00'},exact:false,pliesSinceMatch:1,black:{name:'1…b5'}});
 });
 it.each([
  ['e4 c5',"King's Pawn Game",'Sicilian Defense'],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6','Italian Game','Two Knights Defense'],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5','Italian Game','Giuoco Piano'],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6','Ruy Lopez','Berlin Defense'],
  ['e4 e5 Nf3 Nc6 Bb5 a6','Ruy Lopez','Morphy Defense'],
  ['e4 e5 f4 exf4',"King's Gambit","King's Gambit Accepted"],
  ['c4 c5','English Opening','Symmetrical Variation'],
  ['e4 e6 d4 d5 Nc3 Bb4',"King's Pawn Game",'French · Winawer'],
  ['e4 c6 d4 d5 e5','Advance Variation','Caro-Kann Defense'],
  ['e4 e6 d4 d5 exd5','Exchange Variation','French Defense'],
  ['e4 c5 c3','Alapin Variation','Sicilian Defense'],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','Open Sicilian','Sicilian · Najdorf'],
  ['d4 Nf6',"Queen's Pawn Game",'Indian Defense'],
  ['d4 Nf6 c4 g6 Nc3',"Queen's Pawn Game","King's Indian Defense"],
  ['d4 d5 c4 e6',"Queen's Gambit","Queen's Gambit Declined"],
  ['d4 d5 c4 dxc4',"Queen's Gambit","Queen's Gambit Accepted"],
  ['d4 d5 c4 c6',"Queen's Gambit",'Slav Defense'],
  ['d4 Nf6 Bf4','London System','Indian Defense'],
  ['d4 d5 Bf4','London System','…d5'],
 ])('separates White and Black in %s',(line,w,b)=>{
  const trail=identify(line);
  expect(trail).toMatchObject({exact:true,pliesSinceMatch:0,white:{name:w},black:{name:b}});
  expect(trail.white.plan).toContain('White');
  expect(trail.black.plan).toContain('Black');
 });
 it('keeps the right match distance through a transposition and detour, then updates on a branch',()=>{
  const canonical=identify('d4 d5 Nf3 Nf6 Bf4');
  const line='Nf3 Nf6 Ng1 Ng8 Nf3 d5 d4 Nf6 Bf4';
  expect(identify(line)).toEqual(canonical);
  expect(identify(line+' h6 h3')).toMatchObject({...canonical,exact:false,pliesSinceMatch:2});
  expect(identify('d4 d5 c4 c6').black.name).toBe('Slav Defense');
  expect(identify(line).white.name).toBe('London System');
 });
 it('uses the starting position itself when a game begins inside a named opening',()=>{
  const entry=identify('e4 e5 Nf3 Nc6 Bc4 Nf6').entry!;
  const found=openingTrail(rows,position('',entry.fen));
  expect(found).toMatchObject({entry,exact:true,white:{name:'Italian Game'},black:{name:'Two Knights Defense'}});
  expect(openingTrail(rows,position('a3 h6',entry.fen))).toMatchObject({entry,exact:false,pliesSinceMatch:2});
 });
 it('does not assign a defense to a custom setup and respects castling availability',()=>{
  const fen=identify('d4 d5 c4 e6').entry!.fen.replace('KQkq','-');
  expect(openingTrail(rows,position('',fen))).toMatchObject({entry:undefined,exact:false,pliesSinceMatch:null,black:{name:'No named setup'}});
  expect(openingTrail(rows,position('Kh7','7k/8/8/8/8/8/8/7K b - - 0 45')).entry).toBeUndefined();
 });
 it('works without the catalog and preserves legacy coach recognition',()=>{
  const p=position('e4 e5 Nf3 Nc6 Bc4 Nf6 a3');
  expect(openingTrail([],p).entry).toBeUndefined();
  const {entry,exact}=openingTrail(rows,p);
  expect(recognizeOpening(rows,p)).toEqual({entry,exact});
 });
 it('recognizes every bundled position without assuming a game history or an unseen move',()=>{
  for(const entry of rows){
   const result=openingTrail(rows,{initialFen:entry.fen,moves:[]});
   expect(result.entry).toBe(entry);
   expect(result.pliesSinceMatch).toBe(0);
   expect(result.white.name+' '+result.black.name).not.toMatch(/undefined|^1\./);
   if(entry.moves.length>1)expect(result.black.name).not.toBe('Awaiting reply');
  }
 });
});
