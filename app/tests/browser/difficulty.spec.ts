import {test,expect} from '@playwright/test';
import {levels,opponents} from '../../src/difficulty';
import {defaults} from '../../src/storage';

test('all levels play a legal opening move and the selected opponent survives reload',async({page},info)=>{
  await page.goto('/');
  const header=page.locator('.board-head .player-row');
  const dialog=page.getByRole('dialog',{name:'New practice game'});
  const partner=dialog.getByLabel('Practice partner');
  for(const level of levels){
    await page.getByRole('button',{name:'New game',exact:true}).click();
    await expect(partner.locator('option')).toHaveCount(levels.length);
    await partner.selectOption(level);
    await expect(dialog.locator('.opponent-details')).toContainText('Stockfish skill '+opponents[level].skill+'/20');
    await dialog.getByLabel('Play as').selectOption('b');
    if(level==='Starter')await expect(dialog.getByRole('button',{name:'Easier opponent'})).toBeDisabled();
    if(level==='Maximum')await expect(dialog.getByRole('button',{name:'Harder opponent'})).toBeDisabled();
    if(level==='Gentle')await dialog.screenshot({path:info.outputPath('opponent.png')});
    await dialog.getByRole('button',{name:'Start practicing'}).click();
    await expect(header).toContainText(level+' · Stockfish');
    await expect(page.locator('.move-pair button')).toHaveCount(1,{timeout:15000});
    await expect(header).toContainText('Your turn');
  }
  await page.reload();
  await expect(header).toContainText('Maximum · Stockfish');
  await expect(page.locator('.move-pair button')).toHaveCount(1);
  await page.getByRole('button',{name:'Try moves'}).click();
  await page.getByRole('button',{name:'Computer reply once'}).click();
  await expect(page.locator('.line-timeline button')).toHaveCount(2,{timeout:15000});
  await page.getByRole('button',{name:'Back to my game'}).click();
  await expect(page.locator('.move-pair button')).toHaveCount(1);
});

test('a win offers one step up without changing the saved game or committing canceled choices',async({page},info)=>{
  await page.goto('/');
  const d=defaults();
  d.current.player='b';d.current.moves=['f2f3','e7e5','g2g4','d8h4'];
  await page.getByRole('button',{name:'Restore a backup',exact:true}).click();
  await page.locator('input[type=file]').setInputFiles({name:'win.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Try Casual'}).click();
  const dialog=page.getByRole('dialog',{name:'New practice game'});
  const partner=dialog.getByLabel('Practice partner');
  await expect(partner).toHaveValue('Casual');
  await dialog.getByRole('button',{name:'Easier opponent'}).click();
  await expect(dialog).toContainText('Your record on Gentle · 1 W · 0 L · 0 D');
  expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  await dialog.screenshot({path:info.outputPath('mobile-opponent.png')});
  await dialog.getByRole('button',{name:'Harder opponent'}).click();
  await dialog.getByRole('button',{name:'Cancel'}).click();
  await page.getByRole('button',{name:'Play another game'}).click();
  await expect(partner).toHaveValue('Gentle');
  await partner.selectOption('Casual');
  await dialog.getByRole('button',{name:'Start practicing'}).click();
  await expect(page.locator('.board-head .player-row')).toContainText('Casual · Stockfish');
  await page.getByRole('button',{name:'My Stats'}).click();
  await page.getByRole('button',{name:'Casual',exact:true}).click();
  await expect(page.locator('.record-figures')).toContainText('0 completed games');
  await page.getByRole('button',{name:'Gentle',exact:true}).click();
  await expect(page.locator('.record-figures')).toContainText('1 completed game');
  await expect(page.locator('.score-ring')).toContainText('100%');
});
