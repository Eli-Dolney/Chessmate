import { Chess } from 'chess.js';
import { describe,expect,it } from 'vitest';
import { academyCatalog } from '../src/academyCatalog';
import { playExercise } from '../src/academyGoals';
import { exercises } from '../src/lessons';

const legacy = exercises.filter(e=>!e.id.startsWith('academy-'));
const placement = (e:{fen:string})=>e.fen.split(' ')[0];

describe('Academy catalog',()=>{
  it('counts distinct boards, preserving the original lessons and both practice formats',()=>{
    const positions=new Set(legacy.map(placement));
    const ids=new Set(legacy.map(e=>e.id));
    expect(legacy.length).toBeGreaterThanOrEqual(96);
    for(const e of academyCatalog){
      expect(ids.has(e.id),e.id).toBe(false);
      ids.add(e.id);
      expect(positions.has(placement(e)),e.id).toBe(false);
      positions.add(placement(e));
      expect(e.tags.length,e.id).toBeGreaterThan(1);
      expect([e.title,e.prompt,e.hint,e.explanation].every(s=>s.trim()&&!s.includes('undefined')),e.id).toBe(true);
    }
    expect(positions.size).toBeGreaterThanOrEqual(400);
    for(const topic of ['opening','strategy','tactics','endgame','defense','mate']){
      const lessons=academyCatalog.filter(e=>e.category===topic);
      expect(lessons.length,topic).toBeGreaterThanOrEqual(35);
      expect(lessons.some(e=>!!e.goal),topic).toBe(true);
      expect(lessons.some(e=>!e.goal),topic).toBe(true);
      expect(new Set(lessons.map(e=>new Chess(e.fen).turn())).size,topic).toBe(2);
    }
  });
  it('plays each offered solution legally and verifies the scenario route against the goal and bonus',()=>{
    for(const e of academyCatalog){
      const c=new Chess(e.fen);
      expect(c.isGameOver(),e.id).toBe(false);
      const them=c.turn()==='w'?'b':'w';
      const theirKing=c.findPiece({type:'k',color:them});
      expect(theirKing.length,e.id).toBe(1);
      expect(c.isAttacked(theirKing[0],c.turn()),e.id).toBe(false);
      expect(e.accepted.length,e.id).toBeGreaterThan(0);
      for(const answer of e.accepted){
        const first=new Chess(e.fen).move(answer,{strict:true});
        expect(first.san,e.id).toBe(answer);
        if(!e.goal)expect(playExercise(e,[first.lan]).result.state,e.id).toBe('solved');
      }
      const moves=[e.accepted[0],...e.continuation].map(san=>{
        expect(c.isGameOver(),e.id).toBe(false);
        const m=c.move(san,{strict:true});
        expect(m.san,e.id).toBe(san);
        return m.lan;
      });
      if(e.goal){
        const {result}=playExercise(e,moves);
        expect(result.state,e.id+' '+result.reason).toBe('solved');
        if(e.goal.bonusMoves)expect(result.bonus,e.id).toBe(true);
      }
    }
  },30000);
});
