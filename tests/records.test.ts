import {describe,it,expect} from 'vitest';
import {Chess} from 'chess.js';
import {defaults,validateBackup,backupFile,importPgn} from '../src/storage';
import {finishGame,recordFor,finishedGames,retryPosition,gameInsights,groupFindings} from '../src/records';
import {newGame,replay} from '../src/chess';
import {createReview,makeReviewMoment} from '../src/review';
import {createStudy,playInStudy,applicableMove} from '../src/exploration';
import type {CandidateLine} from '../src/types';

const match=['f2f3','e7e5','g2g4','d8h4'];
const win=()=>({...newGame('b'),moves:[...match],pending:true});
const line=(move:string,cp:number):CandidateLine=>({move,pv:[move],cp,depth:17});

describe('first result and game record',()=>{
  it.each([1,2,3,4])('restores v%i and deduplicates current/archive copies without counting imports or partial games',version=>{
    const current=win();
    const copy={...current,archived:true};
    const d=validateBackup({...defaults(),version,current,games:[copy,{...newGame(),moves:['e2e4']},importPgn('1. f3 e5 2. g4 Qh4# 0-1')]});
    expect(d.version).toBe(4);
    expect(d.current.pending).toBe(false);
    expect(d.current.finish).toMatchObject({outcome:'win',reason:'Black wins by checkmate'});
    for(const backup of [d,validateBackup(JSON.parse(backupFile(d)))]) {
      expect(recordFor(finishedGames(backup))).toMatchObject({total:1,win:1,loss:0,rate:100});
      expect(backup.games).toHaveLength(2);
    }
  });
  it('recognizes legacy PGNs saved without an import flag without excluding a played game',()=>{
    const pgn=importPgn('1. f3 e5 2. g4 Qh4# 0-1');
    delete pgn.imported;
    pgn.updated=pgn.created;
    const local={...pgn,id:'local',updated:new Date(Date.parse(pgn.created)+20000).toISOString()};
    const data=validateBackup({...defaults(),version:2,games:[pgn,local]});
    expect(finishedGames(data).map(g=>g.id)).toEqual(['local']);
    expect(data.games[0].imported).toBe(true);
  });
  it('keeps a finished loss while trying a different move from the last player decision',()=>{
    const g=finishGame({...win(),player:'w'});
    const snapshot=structuredClone(g);
    const root=retryPosition(g);
    expect(root.moves).toEqual(match.slice(0,2));
    const variation=playInStudy(createStudy(root,'retry',match.slice(2)),'e2e4');
    expect(applicableMove(variation,g)).toBeUndefined();
    expect(g).toEqual(snapshot);
    expect(g.finish?.outcome).toBe('loss');
    expect(replay(g).isCheckmate()).toBe(true);
  });
  it('recognizes repetition from history and never trusts an edited outcome',()=>{
    const draw=finishGame({...newGame(),moves:Array(2).fill(['g1f3','g8f6','f3g1','f6g8']).flat()});
    expect(draw.finish?.reason).toBe('Draw by repetition');
    const item={...draw,finish:{...draw.finish,outcome:'win'}};
    expect(()=>validateBackup({...defaults(),current:item})).toThrow(/result/);
    expect(()=>validateBackup({...defaults(),current:{...draw,moves:[]}})).toThrow(/result/);
  });
  it('counts only one example per game and exact history with one record for reanalysis',()=>{
    const d=defaults();
    for(let n=0;n<2;n++){
      const g=finishGame({...newGame(),moves:match});
      const r=createReview(g);
      const moment=makeReviewMoment(r,0,line('e2e4',100),line('f2f3',-100));
      g.moments=[moment];
      r.entries=[{ply:0,moment}];
      d.games.push(g);
      d.reviews.push(r,{...r,id:crypto.randomUUID()});
      const findings=gameInsights(validateBackup(d));
      expect(findings).toHaveLength(n+1);
      expect(groupFindings(findings,'miss')[0].examples).toHaveLength(n+1);
    }
    const r=d.reviews[0];
    r.selectedPly=r.position.moves.length;
    expect(()=>validateBackup(d)).toThrow(/review move/);
  });
  it('uses the player’s color for percentages and streaks even with a draw in the middle',()=>{
    const g=finishGame(win());
    const d=defaults();
    const begin=new Chess('7k/5K2/8/6Q1/8/8/8/8 w - - 0 1');
    const draw=finishGame({...newGame(),initialFen:begin.fen(),moves:['g5g6']});
    expect(draw.finish?.outcome).toBe('draw');
    d.games=[g,draw,finishGame(win()),finishGame(win()),finishGame({...win(),player:'w'})];
    const rows=finishedGames(d);
    const ordered=d.games.map(x=>rows.find(r=>r.id===x.id)!);
    expect(recordFor(ordered)).toEqual({total:5,win:3,draw:1,loss:1,rate:60,streak:1,longest:2});
    expect(recordFor([]).rate).toBeNull();
  });
});
