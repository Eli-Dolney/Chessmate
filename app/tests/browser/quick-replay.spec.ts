import {test,expect,type Locator,type Page} from '@playwright/test';
import {Chess} from 'chess.js';
import {defaults} from '../../src/storage';
import {names} from '../../src/chess';
import type {AppData} from '../../src/types';

const button=(scope:Page|Locator,name:string)=>scope.getByRole('button',{name,exact:true});
const replayDialog=(page:Page)=>page.getByRole('dialog',{name:'Quick replay'});

async function restore(page:Page,data:AppData){
  await page.goto('/');
  await button(page,'Restore a backup').click();
  await page.locator('input[type=file]').setInputFiles({
    name:'saved-game.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data)),
  });
  await expect(page.getByRole('status')).toContainText('Backup restored');
}

async function saved(page:Page):Promise<AppData>{
  return page.evaluate(()=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('ltw-chess',1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result,query=db.transaction('state').objectStore('state').get('app');
      query.onsuccess=()=>resolve(query.result);
      query.onerror=()=>reject(query.error);
      db.close();
    };
  }));
}

// Check every square regardless of which color is sitting at the bottom.
async function expectBoard(scope:Page|Locator,board:Chess){
  const labels=board.board().flat().filter(p=>p!==null)
    .map(p=>p.square+' '+(p.color==='w'?'White':'Black')+' '+names[p.type]).sort();
  const squares=scope.locator('[data-square]');
  await expect(squares).toHaveCount(64);
  await expect.poll(()=>squares.evaluateAll(items=>items.map(el=>el.getAttribute('aria-label')!)
    .filter(label=>label.length>2).sort())).toEqual(labels);
}

function savedDecision(){
  const data=defaults(),board=new Chess();
  const prefix='d4 e6 Nf3 Ne7 Bf4 Ng6 g3 d5 Nc3 Be7 Ne5 Nxe5 Bxe5 O-O f4 c5 dxc5 Qa5 Bd6 Re8';
  const moves=prefix.split(' ').map(s=>board.move(s,{strict:true}).lan);
  const fen=board.fen();
  function line(san:string,cp:number){
    const position=new Chess(fen);
    const pv=san.split(' ').map(s=>position.move(s,{strict:true}).lan);
    return {move:pv[0],pv,depth:22,cp};
  }
  const playedLine=line('b4 Qxb4 Be5 Nc6 Rb1 Qxc5 Rb5 Qe3 Qd2 Qxd2+',-130);
  const bestLine=line('e4 Bxd6 cxd6 e5',20);
  data.current.moves=[...moves,playedLine.move];
  data.current.pending=true;
  data.current.moments=[{
    id:'move-11',fen,position:{initialFen:data.current.initialFen,moves},
    played:playedLine.move,best:bestLine.move,loss:150,explanation:'Compare b4 and e4.',
    pv:bestLine.pv,playedLine,bestLine,
  }];
  return {data,fen};
}

test('watch the saved b4 line through check, replay, step and compare e4 without touching the game',async({page})=>{
  const {data,fen}=savedDecision();
  const searches:string[]=[];
  page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/engine/'))searches.push(r.url());});
  await restore(page,data);
  const live=new Chess(fen);
  live.move('b4');
  await expectBoard(page,live);
  await button(page,'Watch my line').click();
  const dialog=replayDialog(page),step=dialog.locator('[aria-current=step]');
  await expect(button(dialog,'Pause')).toBeVisible();
  await expect(step).toContainText('Qxb4',{timeout:8000});
  await expect(button(dialog,'Replay')).toBeVisible({timeout:22000});
  await expect(step).toContainText('Qxd2+');
  await expect(dialog).toContainText('White is in check but can take the queen back with Kxd2.');
  await expectBoard(dialog,new Chess('r1b1r1k1/pp2bppp/2n1p3/1R1pB3/5P2/2N3P1/P1PqP2P/4KB1R w K - 0 16'));

  await button(dialog,'Replay').click();
  await button(dialog,'Pause').click();
  const previous=button(dialog,'Previous move');
  if(await previous.isEnabled())await previous.click();
  await expectBoard(dialog,new Chess(fen));
  await button(dialog,'Next move').click();
  await expect(step).toContainText('b4');
  await expectBoard(dialog,live);
  await page.keyboard.press('ArrowRight');
  await expect(step).toContainText('Qxb4');
  await expect(dialog.locator('[data-square=b4]')).toHaveAttribute('aria-label','b4 Black queen');
  await page.keyboard.press('ArrowLeft');
  await expectBoard(dialog,live);
  await button(dialog,'Play').click();
  await expect(step).toContainText('Qxb4');

  await button(dialog,'Coach · e4').click();
  await expect(step).toContainText('e4');
  await expect(step).toContainText('Bxd6');
  await expect(dialog.locator('[data-square=b2]')).toHaveAttribute('aria-label','b2 White pawn');
  await button(dialog,'My move · b4').click();
  await expect(step).toContainText('b4');
  await button(dialog,'Back to my game').click();
  await expect(dialog).toHaveCount(0);
  await expectBoard(page,live);
  await expect(page.getByRole('button',{name:/Let the computer reply/})).toBeEnabled();
  expect(await saved(page)).toEqual(data);
  expect(searches).toEqual([]);
});

test('a fresh Black move opens its own line directly on mobile and Escape preserves the pending move',async({page})=>{
  const data=defaults();
  data.current.moves=['e2e4'];
  data.current.player=data.settings.color='b';
  data.settings.flipped=true;
  await restore(page,data);
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-square=e7]').click();
  await page.locator('[data-square=e5]').click();
  const watch=button(page,'Watch my line');
  await expect(watch).toBeEnabled({timeout:25000});
  await expect.poll(async()=>(await saved(page)).current.moments.length).toBe(1);
  const before=await saved(page);
  expect(before.current.pending).toBe(true);
  expect(before.current.moves).toEqual(['e2e4','e7e5']);
  const line=before.current.moments[0].playedLine!;
  expect(line.move).toBe('e7e5');
  await watch.click();
  const dialog=replayDialog(page);
  await expect(dialog.locator('[aria-current=step]')).toContainText('e5');
  await expect(dialog.locator('[data-square=e5]')).toHaveAttribute('aria-label','e5 Black pawn');
  expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(watch).toBeFocused();
  await expect(page.locator('.move-pair button')).toHaveCount(2);
  expect(await saved(page)).toEqual(before);
});

test('jump from notation, compare in 3D, then explore only on request',async({page})=>{
  const {data,fen}=savedDecision();
  data.settings.appearance.view='3d';
  await restore(page,data);
  await button(page,'Why this move? ↓').click();
  await page.locator('.feedback-moves').getByRole('button',{name:'Qxb4',exact:true}).click();
  const dialog=replayDialog(page),canvas=dialog.locator('.board-scene canvas');
  const position=new Chess(fen);position.move('b4');position.move('Qxb4');
  await expect(canvas).toHaveAttribute('data-position',position.fen());
  await expect(button(dialog,'Play')).toBeVisible();
  await dialog.getByLabel('Replay speed').selectOption('550');
  await button(dialog,'Back to my game').click();
  await button(page,'Compare with e4').click();
  await expect(dialog.locator('[aria-current=step]')).toContainText('e4');
  await button(dialog,'Pause').click();
  await page.keyboard.press('End');
  await expect(dialog.locator('[aria-current=step]')).toContainText('e5');
  expect((await saved(page)).explorations).toHaveLength(0);
  await button(dialog,'Explore this line').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.explore-banner')).toBeVisible();
  await expect.poll(async()=> (await saved(page)).explorations[0]?.step).toBe(4);
  await page.getByRole('button',{name:/Back to my game/}).click();
  await expect(button(page,'Watch my line')).toBeVisible();
  expect((await saved(page)).current).toEqual(data.current);
});

test('watch calculated candidates without creating a study or changing the board',async({page})=>{
  await restore(page,defaults());
  await button(page,'Compare my options').click();
  const cards=page.locator('.coach-detail .candidate');
  await expect(cards).toHaveCount(3,{timeout:15000});
  const before=await saved(page);
  await button(cards.nth(1),'Watch line').click();
  const dialog=replayDialog(page);
  await expect(dialog.getByRole('button',{name:/^Line 2 ·/})).toHaveAttribute('aria-pressed','true');
  await dialog.getByRole('button',{name:/^Line 3 ·/}).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expectBoard(page,new Chess());
  expect(await saved(page)).toEqual(before);
  await expect(cards).toHaveCount(3);
});
