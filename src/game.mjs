import {CONFIG,VERSION,Generator,timing,points,parseAnswer} from './math.mjs?v=r5';
export class Game {
  constructor({seed,mode,clock=()=>performance.now(),config=CONFIG,emit=()=>{},generator=new Generator(seed,mode),startLevel=1}){
    Object.assign(this,{seed,mode,clock,config,emit,generator,startLevel});
    this.state='idle';this.rows=[];this.score=0n;this.misses=0;this.level=startLevel;this.index=0;this.lastSkip=-Infinity;
  }
  start(now=this.clock()){
    if(this.state!=='idle')return false;
    this.ready=now+this.config.countdownMs;this.state='countdown';this.emit('countdown');return true;
  }
  issue(at){
    if(this.index>=timing(this.level,this.config).count){this.level++;this.index=0;this.emit('level');}
    const q=this.generator.issue(this.level);
    if(!q){this.end('aborted','generator-limit',at);return;}
    this.from=at;this.deadline=at+timing(this.level,this.config).ms;
    this.q=q;this.index++;this.state='playing';
    this.row={q,answers:[],scored:0n,hit:false,outcome:'open',elapsed:null};
    this.rows.push(this.row);this.emit('question');
  }
  tick(now=this.clock()){
    if(this.state==='countdown'&&now>=this.ready){this.started=this.ready;this.issue(this.ready);}
    while((this.state==='playing'||this.state==='waiting')&&now>=this.deadline){
      const at=this.deadline;
      if(this.state==='playing'){this.row.outcome='timeout';this.misses++;if(this.misses>=this.config.misses){this.end('gameOver',this.rows.at(-2)?.outcome==='skipped'?'consecutive-misses':'consecutive-timeouts',at);break;}}
      this.issue(at);
    }
  }
  input(raw,now=this.clock()){
    // Tie the attempt to the displayed item, never to the next prompt.
    if(this.state!=='playing')return 'closed';
    if(now>=this.deadline){this.tick(now);return 'late';}
    const val=parseAnswer(raw);if(val===null)return 'invalid';
    const hit=val===this.q.answer;this.row.answers.push({value:String(val),ms:Math.max(0,now-this.from),hit});
    if(!hit)return 'wrong';
    this.row.hit=true;this.row.elapsed=Math.max(0,now-this.from);this.row.outcome='correct';
    this.row.scored=points(this.level);this.score+=this.row.scored;this.state='waiting';this.misses=0;
    return 'correct';
  }
  skip(now=this.clock()){
    if(this.state!=='playing'&&this.state!=='waiting')return 'closed';
    if(now>=this.deadline){this.tick(now);return 'late';}
    if(now-this.lastSkip<300)return 'ignored';
    this.lastSkip=now;
    if(this.state==='playing'){
      this.row.outcome='skipped';this.misses++;
      if(this.misses>=this.config.misses){this.end('gameOver','consecutive-misses',now);return 'gameOver';}
    }
    this.issue(now);
    return 'skipped';
  }
  stop(now=this.clock()){
    if(!['countdown','playing','waiting'].includes(this.state))return;
    this.tick(now);
    if(['countdown','playing','waiting'].includes(this.state))this.end('aborted','user',now);
  }
  end(state,cause,at){
    if(this.row?.outcome==='open')this.row.outcome='aborted';
    this.state=state;this.cause=cause;this.ended=at;this.emit(state);
  }
  result(date=new Date()){
    const full=this.rows, category={}, levels={};
    let correct=0, attempts=0,wrong=0,failed=0,skipped=0,timeouts=0,maxStreak=0,streak=0,sumMs=0,minMs=null;
    for(const z of full){
      let c=category[z.q.category]??={issued:0,correct:0,sumMs:0},l=levels[z.q.level]??={issued:0,correct:0,score:0n};
      c.issued++;l.issued++;attempts+=z.answers.length;wrong+=z.answers.filter(a=>!a.hit).length;
      if(z.hit){correct++;c.correct++;c.sumMs+=z.elapsed;l.correct++;l.score+=z.scored;sumMs+=z.elapsed;minMs=minMs===null?z.elapsed:Math.min(minMs,z.elapsed);maxStreak=Math.max(maxStreak,++streak);}
      else{streak=0;if(z.outcome==='timeout'){failed++;timeouts++;}if(z.outcome==='skipped'){failed++;skipped++;}}
    }
    return {date:date.toISOString(),mode:this.mode,seed:this.seed,version:VERSION,state:this.state,cause:this.cause,
      score:String(this.score),level:this.level,correct,issued:full.length,attempts,wrong,failed,skipped,timeouts,
      accuracy:full.length?correct/full.length:0,elapsed:Math.max(0,(this.ended??this.clock())-(this.started??this.ready??0)),average:correct?sumMs/correct:null,fastest:minMs,maxStreak,
      categories:Object.fromEntries(Object.entries(category).map(([k,v])=>[k,{...v,average:v.correct?v.sumMs/v.correct:null,accuracy:v.correct/v.issued}])),
      levels:Object.fromEntries(Object.entries(levels).map(([k,v])=>[k,{...v,score:String(v.score)}])),
      history:full.map(z=>({prompt:z.q.prompt,answer:String(z.q.answer),steps:z.q.steps,category:z.q.category,level:z.q.level,answers:z.answers,elapsed:z.elapsed,outcome:z.outcome,score:String(z.scored)}))};
  }
}
