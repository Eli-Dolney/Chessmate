import {test,expect,type Page} from '@playwright/test';
import {defaults} from '../../src/storage';
import {coachPreset} from '../../src/coachingPreferences';
import type {AppData} from '../../src/types';

const tracker = (page:Page)=>page.getByRole('region',{name:'Opening tracker'});
const move = async(page:Page,from:string,to:string)=>{
  await page.locator('[data-square='+from+']').click();
  await page.locator('[data-square='+to+']').click();
};
async function restore(page:Page,data:AppData){
  await page.getByRole('button',{name:'Restore a backup',exact:true}).click();
  await page.locator('input[type=file]').setInputFiles({name:'tracker.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await expect(page.getByRole('status')).toContainText('Backup restored');
}

test('Just play identifies both sides, replays the actual opening and never changes the game or assistance',async({page})=>{
  const remote:string[]=[];
  page.on('request',request=>{if(new URL(request.url()).hostname!=='127.0.0.1')remote.push(request.url());});
  await page.goto('/');
  const d=defaults();
  d.settings.coach=coachPreset(d.settings.coach,'play');
  d.current.moves=['e2e4','e7e5','g1f3','b8c6','f1c4','g8f6'];
  await restore(page,d);
  await expect(tracker(page).locator('[data-side=w]')).toContainText('Italian Game');
  await expect(tracker(page).locator('[data-side=b]')).toContainText('Two Knights Defense');
  await expect(tracker(page).locator('.opening-plans')).toHaveCount(0);
  await tracker(page).getByRole('button',{name:/What are both/}).click();
  await expect(tracker(page)).toContainText('f7');
  await tracker(page).getByRole('button',{name:'Replay this opening'}).click();
  await expect(tracker(page)).toContainText('Starting position');
  await page.getByRole('button',{name:'Next →',exact:true}).click();
  await expect(tracker(page)).toContainText("King's Pawn Game");
  await move(page,'c7','c5');
  await expect(tracker(page)).toContainText('Sicilian Defense');
  await page.getByRole('button',{name:'Back to my game'}).click();
  await expect(tracker(page)).toContainText('Two Knights Defense');
  await expect(page.locator('.move-pair button')).toHaveCount(6);
  await expect(page.getByRole('button',{name:'Just play',exact:true})).toHaveAttribute('aria-pressed','true');
  await tracker(page).getByRole('button',{name:/What are both/}).click();
  await tracker(page).getByRole('button',{name:'Explore replies here'}).click();
  await expect(page.getByRole('region',{name:'Opening defense lab'})).toBeVisible();
  await page.getByRole('button',{name:'Back to my game'}).click();
  await expect(page.locator('.coach-card,.assistance-card,.line-coach-card')).toHaveCount(0);
  await page.getByRole('button',{name:'Undo / retry'}).click();
  await expect(tracker(page)).not.toContainText('Two Knights Defense');
  await expect(page.locator('.move-pair button')).toHaveCount(4);
  expect(remote).toEqual([]);
});

test('tracker follows Black and distinguishes a previous match, independent of preset and reload',async({page})=>{
  await page.goto('/');
  const d=defaults();d.current.player='b';d.current.moves=['e2e4'];d.settings.flipped=true;
  await restore(page,d);
  await expect(tracker(page).locator('[data-side=b]')).toContainText('Black · You');
  await move(page,'b7','b5');
  await expect(tracker(page)).toContainText('Last named position');
  await expect(tracker(page).locator('[data-side=b]')).toContainText('1…b5');
  await page.getByText('Customize help',{exact:false}).click();
  await page.getByLabel('Live opening names').uncheck();
  await expect(tracker(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-square=b5]')).toHaveAttribute('aria-label','b5 Black pawn');
  await expect(tracker(page)).toHaveCount(0);
  await page.getByText('Customize help',{exact:false}).click();
  await page.getByLabel('Live opening names').check();
  await expect(tracker(page)).toContainText('Last named position');
  await page.getByRole('button',{name:'Undo / retry'}).click();
  await expect(tracker(page)).toContainText('Awaiting reply');
  await expect(tracker(page)).not.toContainText('Last named position');
});

test('complete looks change all six silhouettes, retain audio choices and persist the board',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:/Style studio/}).click();
  const dialog=page.getByRole('dialog');
  const pieces=dialog.locator('.army-gallery button');
  await expect(pieces).toHaveCount(10);
  const distinct=await pieces.evaluateAll(cards=>Array.from({length:6},(_,i)=>new Set(cards.map(card=>card.querySelectorAll('.army-row .piece')[i].querySelector(':scope > g > path')?.getAttribute('d'))).size));
  expect(distinct).toEqual([10,10,10,10,10,10]);
  await dialog.getByRole('button',{name:'Pieces',exact:true}).click();
  await dialog.getByRole('button',{name:'Black',exact:true}).click();
  await expect(dialog.locator('.army-row .piece.b')).toHaveCount(60);
  await dialog.getByLabel('Smooth moves').uncheck();
  for(const [look,board] of [['Orbital','nebula'],['Imperial','sakura'],['Blue hour','royal'],['Jade garden','jade'],['Afterglow','neon'],['Hearthside','walnut']]){
    await dialog.getByRole('button',{name:'Apply '+look}).click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-skin',board);
    await expect(dialog.getByLabel('Smooth moves')).not.toBeChecked();
    await expect(dialog.getByLabel('Ambient sound',{exact:true})).toHaveValue('off');
  }
  await page.keyboard.press('Escape');await page.reload();
  await expect(page.locator('.chessboard .finish-wood')).toHaveCount(32);
  await expect(page.locator('.app-shell')).toHaveAttribute('data-room','study');
  await expect(page.locator('.app-shell')).toHaveAttribute('data-material','wood');
});
