import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.mjs';
import {Generator,CONFIG,timing,points,parseAnswer,signature,format,value} from '../src/math.mjs';
import {addRun,BLANK,bucket,challengeURL,compare,difference,load,persist,readChallenge,sharedText} from '../src/records.mjs';
function fixture(mode='advanced',startLevel=1,config={...CONFIG,introSeconds:[],paceOffset:0}){
 let now=0;let i=0;
 const generator={issue:L=>({answer:1n,prompt:'1',category:'test',id:++i,level:L,steps:['1']})};
 let game=new Game({seed:23,mode,clock:()=>now,startLevel,generator,config});game.start();
 const at=t=>{now=t;game.tick(now);};const guess=x=>game.input(x,now);return {game,at,guess};
}
test('timing, rounding, input normalization and exact scores',()=>{
 assert.equal(timing(1).count,4);assert.equal(timing(2).count,4);
 assert.equal(timing(1).ms,16000);assert.equal(timing(2).ms,15000);assert.equal(timing(3).ms,15000);assert.equal(timing(72).ms,2000);assert.equal(timing(1000).ms,2000);assert.equal(timing(1000,{...CONFIG,minSeconds:3}).ms,3000);
 assert.deepEqual([1,2,3,4,5,10,15,20,30].map(x=>points(x)),[100n,140n,196n,274n,384n,2066n,11112n,59763n,1728674n]);
 assert.ok(points(1000)>10n**100n);assert.equal(parseAnswer(' −１２ '),-12n);assert.equal(parseAnswer('-'),null);
});
test('correct retries wait until original schedule; two misses then no more issues',()=>{
 const {game:g,at,guess}=fixture();assert.equal(g.start(),false);at(2999);assert.equal(g.state,'countdown');
 at(3000);const d=g.deadline;assert.equal(guess('2'),'wrong');assert.equal(guess('1'),'correct');assert.equal(guess('1'),'closed');assert.equal(g.score,100n);
 at(d-1);assert.equal(g.state,'waiting');at(d);assert.equal(g.state,'playing');assert.equal(g.rows.length,2);
 at(g.deadline);assert.equal(g.misses,1);assert.equal(guess('1'),'correct');assert.equal(g.misses,0);
 at(g.deadline);at(g.deadline);assert.equal(g.misses,1);at(g.deadline);assert.equal(g.state,'gameOver');
 const count=g.rows.length;at(1000000000);assert.equal(g.rows.length,count);
});
test('2,212, 17 correct in 19, replays can compare identical seed',()=>{
 const {game:g,at,guess}=fixture();at(3000);
 for(let i=0;i<17;i++){assert.equal(guess('1'),'correct');at(g.deadline);}
 at(g.deadline+timing(3,g.config).ms+1);
 const r=g.result(new Date('2026-12-13'));
 assert.equal(r.score,'2212');assert.equal(r.level,3);assert.equal(r.correct,17);assert.equal(r.issued,19);assert.equal(r.failed,2);
 const db=addRun(BLANK(),r);assert.equal(db.badges[bucket(r)].score.score,'2212');assert.ok(r.newBest);
 const url=challengeURL(r,'https://chilu-da.github.io/math-shuttle-run/');const c=readChallenge(url);
 assert.equal(c.seed,23);assert.equal(c.score,'2212');assert.deepEqual(difference(r,c),{score:'0',level:0,correct:0});
 assert.match(sharedText(r),/2,212/);assert.match(sharedText(r),/89.5%/);
 assert.ok(readChallenge(url.replace('&g=7','&g=9')).error);assert.ok(readChallenge(url+'&p=2').error);
 assert.equal(challengeURL(r,''),null);
 const storage={setItem(_,v){this.v=v;},getItem(){return this.v;}};assert.equal(persist(storage,db),true);
 assert.equal(load(storage).badges[bucket(r)].score.score,'2212');
 const aborted={...r,state:'aborted',score:'999999',mode:'normal'};
 addRun(db,aborted);assert.equal(db.badges[bucket(aborted)],undefined);assert.equal(challengeURL(aborted,'https://example.com/'),null);
 assert.equal(compare({...r,score:'9'.repeat(160)},r),-1);
});
test('time jumps do not grant extra time; late input cannot hit next question',()=>{
 const t=fixture();t.at(3000);assert.equal(t.game.input('1',t.game.deadline),'late');assert.equal(t.game.misses,1);
 t.at(5000000);assert.equal(t.game.state,'gameOver');assert.equal(t.game.result().score,'0');assert.deepEqual(t.game.rows.map(x=>x.outcome),['timeout','timeout']);
});
test('continues past level 24 and 100; abort is not a clear or a score',()=>{
 for(const L of [24,100,1000]){const t=fixture('normal',L);t.at(3000);for(let i=0;i<timing(L,t.game.config).count;i++){assert.equal(t.guess('1'),'correct');t.at(t.game.deadline);}assert.equal(t.game.level,L+1);t.game.stop();assert.equal(t.game.state,'aborted');}
});
test('explicit generation failure is not a completed game',()=>{
 const g=new Game({seed:0,mode:'advanced',generator:{issue:()=>null}});
 g.start(0);g.tick(3000);assert.equal(g.state,'aborted');assert.equal(g.cause,'generator-limit');
});
test('seeded generation, representative progression and canonical math',()=>{
 const run=()=>{const g=new Generator(234,'advanced',()=>0);return [1,1,1,2,2,3,5,10,20,30,50,100].map(l=>g.issue(l));};
 const a=run(), b=run();assert.deepEqual(a,b);assert.ok(a.every(Boolean));assert.equal(new Set(a.map(q=>q.sig)).size,a.length);
 for(const q of a){assert.equal(value(q.expr),q.answer);assert.equal(format(q.expr),q.prompt);assert.equal(signature(q.expr),q.sig);if(q.level>CONFIG.guidedLevels)assert.ok(Math.abs(q.ratio-1)<=.12);assert.doesNotMatch(q.prompt,/絶対値|\|/);}
 for(let i=1;i<a.length;i++)if(a[i].level>CONFIG.guidedLevels){assert.notEqual(a[i].category,a[i-1].category);assert.notEqual(a[i].form,a[i-1].form);}
 let x={op:'n',v:3n},y={op:'n',v:4n};assert.equal(signature({op:'+',xs:[x,y]}),signature({op:'+',xs:[y,x]}));
});

test('both modes use randomized easy first questions and introduce topics progressively',()=>{
 const starts=new Set();
 for(let seed=0;seed<50;seed++)for(const m of ['normal','advanced']){
  const g=new Generator(seed,m,()=>0);
  for(let l=1;l<=CONFIG.introLevels;l++){
   const qs=Array.from({length:timing(l).count},()=>g.issue(l));
   assert.equal(new Set(qs.map(q=>q.sig)).size,qs.length);
   if(l===1){starts.add(qs[0].prompt);assert.ok(qs[0].answer>=2n&&qs[0].answer<=4n);}
   for(const q of qs){
    if(l===1){assert.match(q.prompt,/^\d \+ \d$/);assert.ok(q.answer>=2n&&q.answer<=9n);}
    if(l<=4)assert.match(q.prompt,/^[0-9]+ [+−] [0-9]+$/);
    if(l<=5)assert.doesNotMatch(q.prompt,/√|x|²|%/);
   }
   if(l>1)assert.ok(timing(l).ms<timing(l-1).ms);
  }
 }
 assert.ok(starts.size>=4);
 assert.ok(timing(11).ms<timing(10).ms);
 for(const m of ['normal','advanced']){const g=new Generator(29,m,()=>0);const a=g.issue(17),b=g.issue(18);assert.ok(a&&b);assert.ok(Math.abs(Math.exp(b.logTarget-a.logTarget)-1.4)<1e-8);}
});

test('only a correct answer unlocks Next, which keeps score and begins a fresh timer',()=>{
 const t=fixture(),g=t.game;
 assert.equal(g.skip(0),'closed');t.at(3000);assert.equal(g.skip(3050),'closed');
 assert.equal(t.guess('2'),'wrong');assert.equal(g.skip(3200),'closed');
 assert.equal(g.rows.length,1);assert.equal(g.misses,0);
 assert.equal(t.guess('1'),'correct');const old=g.deadline;
 assert.equal(g.skip(3400),'skipped');assert.equal(g.rows[0].outcome,'correct');
 assert.equal(g.score,100n);assert.equal(g.misses,0);assert.equal(g.from,3400);assert.ok(g.deadline>old);
 assert.equal(g.skip(3450),'closed');assert.equal(g.rows.length,2);assert.equal(g.result().skipped,0);
});
test('Next at the deadline never silently consumes the following problem',()=>{
 const t=fixture(),g=t.game;t.at(3000);const original=g.deadline;
 assert.equal(t.guess('1'),'correct');assert.equal(g.skip(original),'late');
 assert.equal(g.misses,0);assert.equal(g.rows[1].outcome,'open');assert.equal(g.skip(original+1),'closed');
});
test('four warm-up questions reach one-step Level 2 arithmetic',()=>{
 for(const mode of ['normal','advanced']){
  const generator=new Generator(31,mode,()=>0);const g=new Game({seed:31,mode,generator});
  g.start(0);g.tick(3000);
  for(let i=0;i<timing(1).count;i++){assert.equal(g.q.level,1);assert.equal(g.q.ratio,null);assert.equal(g.input(String(g.q.answer),g.from+100),'correct');assert.equal(g.skip(g.from+400),'skipped');}
  assert.equal(g.q.level,2);assert.match(g.q.prompt,/^\d [ +−] \d$/);
 }
});

test('both modes teach one operation at a time and use arithmetic only',()=>{
 for(const mode of ['normal','advanced'])for(const seed of [1,4,8,26,43]){
  const g=new Generator(seed,mode,()=>0);
  for(let l=1;l<=24;l++)for(let i=0;i<timing(l).count;i++){
   const q=g.issue(l);assert.ok(q,mode+' '+l+' '+i);
   assert.match(q.prompt,/^[0-9()+−×÷ ]+$/);
   if(l<=7)assert.equal(q.expr.xs?.filter(x=>x.op!=='n').length,0);
   if(l===2)assert.match(q.prompt,/^\d [+−] \d$/);
   if(l===3)assert.ok(q.expr.xs[0].v<100n&&q.expr.xs[1].v<10n);
   if(l<=4)assert.ok(q.expr.op==='+'||q.expr.op==='−');
   if(l===5)assert.notEqual(q.expr.op,'÷');
  }
 }
});
