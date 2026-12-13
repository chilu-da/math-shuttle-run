import assert from 'node:assert/strict';
import {Generator,CONFIG,timing,format,value} from '../src/math.mjs';
const report=[];
for(const mode of ['normal','advanced'])for(const level of [...Array.from({length:30},(_,i)=>i+1),50,100,500,1000]){
 const limit=level<=30?1000:level<500?120:12;
 let success=0,sum=0,sumSq=0,elapsed=0;const counts={};let g;
 const group=Math.max(2,timing(level).count);
 for(let i=0;i<limit;i++){
  if(i%group===0)g=new Generator((1299827+i+level*131)>>>0,mode);
  let start=performance.now(),q=g.issue(level);elapsed+=performance.now()-start;
  if(!q)continue;
  success++;assert.equal(value(q.expr),q.answer);assert.equal(format(q.expr),q.prompt);if(q.ratio!==null)assert.ok(Math.abs(q.ratio-1)<=CONFIG.tolerance);
  assert.match(q.prompt,/^[0-9()+−×÷ ]+$/);assert.ok(q.prompt.length<=CONFIG.maxPrompt);
  sum+=q.ratio;sumSq+=q.ratio*q.ratio;counts[q.category]=(counts[q.category]||0)+1;
 }
 const avg=success&&level>CONFIG.guidedLevels?sum/success:null;
 report.push({mode,level,success,limit,meanRatio:avg?.toFixed(3),stdRatio:success&&level>CONFIG.guidedLevels?Math.sqrt(Math.max(0,sumSq/success-avg*avg)).toFixed(3):null,avgMs:(elapsed/limit).toFixed(3),counts});
}
console.log(JSON.stringify(report,null,2));
const failures=report.filter(r=>r.level<=30&&r.success!==r.limit);
if(failures.length){console.error('Generation failure below or at level 30:',failures.map(({mode,level,success})=>[mode,level,success]));process.exitCode=1;}
