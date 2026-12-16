import {beforeEach,describe,expect,it} from 'vitest';
import {IDBFactory} from 'fake-indexeddb';
import {finishGame} from '../src/records';
import {backupFile,defaults,loadData,saveData,StaleTabError,validateBackup,type SaveCursor} from '../src/storage';

describe('local saves across browser tabs',()=>{
 beforeEach(()=>{globalThis.indexedDB=new IDBFactory();});

 it('protects a completed result from an older tab, even after repeated edits',async()=>{
  const a:SaveCursor={},b:SaveCursor={};
  const first=await loadData(a),other=await loadData(b);
  expect(other.current.id).toBe(first.current.id);
  first.current=finishGame({...first.current,player:'b',moves:['f2f3','e7e5','g2g4','d8h4']});
  await saveData(first,a);
  await expect(saveData(other,b)).rejects.toBeInstanceOf(StaleTabError);
  other.settings.flipped=true;
  await expect(saveData(other,b)).rejects.toBeInstanceOf(StaleTabError);
  const reloaded=await loadData(b);
  expect(reloaded.current.finish?.outcome).toBe('win');
  expect(reloaded.settings.flipped).toBe(false);
  reloaded.settings.flipped=true;
  await saveData(reloaded,b);
  expect((await loadData(a)).settings.flipped).toBe(true);
 });

 it('accepts exactly one concurrent writer and allows the winning tab to keep playing',async()=>{
  const cursors:SaveCursor[]=[{},{}];
  const tabs=await Promise.all(cursors.map(c=>loadData(c)));
  tabs[0].current.moves=['e2e4'];
  tabs[1].current.moves=['d2d4'];
  const results=await Promise.allSettled(tabs.map((d,i)=>saveData(d,cursors[i])));
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  const i=results.findIndex(r=>r.status==='fulfilled');
  expect((await loadData({})).current.moves).toEqual(tabs[i].current.moves);
  tabs[i].current.moves.push('e7e5');
  await saveData(tabs[i],cursors[i]);
  expect((await loadData({})).current.moves).toEqual(tabs[i].current.moves);
 });

 it('lets an explicit restore replace progress while keeping revisions out of backups',async()=>{
  const a:SaveCursor={},b:SaveCursor={};
  const first=await loadData(a),other=await loadData(b);
  first.current.moves=['d2d4'];
  await saveData(first,a);
  await expect(saveData(other,b)).rejects.toBeInstanceOf(StaleTabError);
  const restored=validateBackup({...defaults(),version:3});
  await saveData(restored,b,true);
  expect(await loadData({})).toEqual(restored);
  expect(JSON.parse(backupFile(restored))).toEqual(expect.objectContaining({version:4}));
  expect(backupFile(restored)).not.toContain(b.revision);
  await expect(saveData(first,a)).rejects.toBeInstanceOf(StaleTabError);
  restored.current.moves=['e2e4'];
  await saveData(restored,b);
  expect((await loadData({})).current.moves).toEqual(['e2e4']);
 });
});
