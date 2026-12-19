import assert from 'node:assert/strict';
import {test} from 'node:test';
import {VERSION} from '../src/math.mjs?v=r7';
import {rankRuns} from '../src/ranking.mjs';
const run = (score, opts={}) => ({ mode:'normal', state:'gameOver', version:VERSION,
  date:'2026-12-01T12:30:00Z', level:1, correct:0, score:String(score), ...opts });

test('ranking compares exact score, level and correct count in that order without mutating history',()=>{
  const rows = [run(1),run(9007199254740992n,{level:9}),run(9007199254740993n),
    run(1,{level:2}),run(1,{level:2,correct:1})];
  const snapshot=[...rows];
  assert.deepEqual(rankRuns(rows).map(({run})=>run),[rows[2],rows[1],rows[4],rows[3],rows[0]]);
  assert.deepEqual(rows,snapshot);
});

test('ranking separates mode and ruleset and does not show unfinished games',()=>{
  const rows = [run(80),run(100,{state:'aborted'}),run(120,{mode:'advanced'}),
    run(140,{version:{...VERSION,generator:VERSION.generator-1}}),run('unreadable'),null];
  assert.deepEqual(rankRuns(rows).map(({run})=>run.score),['80']);
  assert.deepEqual(rankRuns(rows,{mode:'advanced'}).map(({run})=>run.score),['120']);
  assert.deepEqual(rankRuns(rows,{version:{...VERSION,generator:VERSION.generator-1}}).map(({run})=>run.score),['140']);
});

test('standings give tied performances equal ranks and order same ranks by latest date',()=>{
  const rows = [run(20), run(20,{date:'2026-12-02T12:30:00Z'}),run(8)];
  assert.deepEqual(rankRuns(rows).map(({rank,run})=>[rank,run]),[[1,rows[1]],[1,rows[0]],[3,rows[2]]]);
  assert.deepEqual(rankRuns([]),[]);
});
