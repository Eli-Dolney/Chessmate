import {describe,it,expect,vi,afterEach} from 'vitest';
import {Engine,type WorkerLike} from '../src/engine';
class FakeWorker implements WorkerLike {onmessage:WorkerLike['onmessage']=null;onerror:WorkerLike['onerror']=null;sent:string[]=[];terminated=false;postMessage(m:string){this.sent.push(m);}terminate(){this.terminated=true;}emit(data:string){this.onmessage?.({data} as MessageEvent);}}
afterEach(()=>vi.useRealTimers());
describe('worker queue and cancellation',()=>{
 it('uses the handicapped move and resets skill and candidate count for coaching',async()=>{
  const worker=new FakeWorker(),engine=new Engine(()=>worker);
  const history={initialFen:'root',moves:['e2e4']};
  const reply=engine.reply('current','Starter',history);
  const coach=engine.analyze('current');
  worker.emit('uciok');worker.emit('readyok');
  expect(worker.sent.slice(-4)).toEqual(['setoption name Skill Level value 0','setoption name MultiPV value 16','position fen root moves e2e4','go movetime 650']);
  worker.emit('info depth 8 multipv 1 score cp 22 pv e7e5');
  worker.emit('bestmove c7c5');
  expect((await reply).bestmove).toBe('c7c5');
  expect(worker.sent.slice(-4)).toEqual(['setoption name Skill Level value 20','setoption name MultiPV value 3','position fen current','go movetime 1000']);
  worker.emit('bestmove e7e5');
  expect((await coach).bestmove).toBe('e7e5');
  engine.dispose();
 });
 it('sends the initial position and complete history for repetition-aware searches',async()=>{const w=new FakeWorker(),e=new Engine(()=>w);const a=e.analyze('current',1000,3,20,undefined,{initialFen:'root',moves:['g1f3','g8f6']});w.emit('uciok');w.emit('readyok');expect(w.sent).toContain('position fen root moves g1f3 g8f6');w.emit('bestmove d2d4');expect((await a).fen).toBe('current');e.dispose();});
 it('serializes requests and parses all three candidates',async()=>{const w=new FakeWorker(),e=new Engine(()=>w);const a=e.analyze('first'),b=e.analyze('second');w.emit('uciok');w.emit('readyok');expect(w.sent).toContain('position fen first');expect(w.sent).not.toContain('position fen second');for(let i=1;i<=3;i++)w.emit(`info depth 12 multipv ${i} score cp ${40-i} pv e2e4 e7e5`);w.emit('bestmove e2e4');expect((await a).lines).toHaveLength(3);expect(w.sent).toContain('position fen second');w.emit('info depth 12 score mate -2 pv d2d4');w.emit('bestmove d2d4');expect((await b).lines[0].mate).toBe(-2);e.dispose();});
 it('cancels active and queued work; stale messages cannot complete new work',async()=>{const workers:FakeWorker[]=[];const e=new Engine(()=>{const w=new FakeWorker();workers.push(w);return w;});const a=e.analyze('old').catch(x=>x),b=e.analyze('queued').catch(x=>x);workers[0].emit('uciok');workers[0].emit('readyok');e.cancel();expect((await a).name).toBe('AbortError');expect((await b).name).toBe('AbortError');const fresh=e.analyze('new');workers[0].emit('bestmove a2a3');workers[1].emit('uciok');workers[1].emit('readyok');workers[0].emit('bestmove a2a3');workers[1].emit('bestmove e2e4');const result=await fresh;expect(result.fen).toBe('new');expect(result.bestmove).toBe('e2e4');e.dispose();});
 it('recovers after a loading error',async()=>{const w=new FakeWorker(),e=new Engine(()=>w);const a=e.analyze('x').catch(x=>x);w.onerror?.({} as ErrorEvent);expect((await a).message).toContain('could not start');expect(w.terminated).toBe(true);});
 it('times out a stalled worker',async()=>{vi.useFakeTimers();const e=new Engine(()=>new FakeWorker());const a=e.analyze('x').catch(x=>x);vi.advanceTimersByTime(20001);expect((await a).message).toContain('timed out');});
});
