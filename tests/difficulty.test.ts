import {describe,it,expect} from 'vitest';
import {newGame} from '../src/chess';
import {opponents,levels,isDifficulty} from '../src/difficulty';
import {backupFile,defaults,validateBackup} from '../src/storage';
import {finishedGames} from '../src/records';

describe('Stockfish practice partners',()=>{
  it('preserves prior levels, saved preferences and results for every partner',()=>{
    expect(defaults().current.difficulty).toBe('Gentle');
    expect(levels.map(l=>opponents[l].skill)).toEqual([0,0,2,5,8,12,15,18,20]);
    expect(opponents.Gentle).toEqual({skill:0,time:650,multi:1,tip:expect.any(String)});
    expect(opponents.Steady.skill).toBe(5);
    expect(opponents.Challenging.skill).toBe(12);
    const d=defaults();
    d.games=levels.map(l=>({...newGame('b',l),archived:true,moves:['f2f3','e7e5','g2g4','d8h4']}));
    for(const level of levels){
      d.settings.difficulty=level;
      d.current=newGame('w',level);
      const restored=validateBackup(JSON.parse(backupFile(d)));
      expect(restored.current.difficulty).toBe(level);
      expect(restored.settings.difficulty).toBe(level);
      expect(new Set(finishedGames(restored).map(g=>g.difficulty))).toEqual(new Set(levels));
    }
  });

  it.each(['constructor','__proto__','Impossible',20,null,[['Starter']]])('rejects unknown or malformed levels %j',value=>{
    const d=defaults();
    expect(isDifficulty(value)).toBe(false);
    expect(()=>validateBackup({...d,settings:{...d.settings,difficulty:value}})).toThrow('Invalid settings');
    expect(()=>validateBackup({...d,games:[{...newGame(),difficulty:value}]})).toThrow('Invalid game record');
  });
});
