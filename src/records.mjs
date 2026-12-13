import {VERSION} from './math.mjs?v=r3b';
export const BLANK=()=>({runs:[],badges:{},sound:true,total:0,correct:0,byCategory:{}});
const KEY='math-shuttle-run:records:1';
export function load(storage){try{
  const data=JSON.parse(storage.getItem(KEY));
  return data&&Array.isArray(data.runs)&&data.badges&&data.byCategory?{...BLANK(),...data}:BLANK();
}catch{return BLANK();}}
export function persist(storage,data){try{storage.setItem(KEY,JSON.stringify(data));return true;}catch{return false;}}
export const bucket=(x)=>[x.mode,x.version.rules,x.version.generator,x.version.score].join(':');
export function compare(a,b,field='score'){
  if(field==='date')return Date.parse(b.date)-Date.parse(a.date);
  if(field==='correct')return b.correct-a.correct||b.level-a.level;
  if(field==='level')return b.level-a.level||b.correct-a.correct;
  let x=BigInt(a.score),y=BigInt(b.score);
  return x===y?b.level-a.level||b.correct-a.correct:(x>y?-1:1);
}
export function addRun(data,result){
  data.total++;data.correct+=result.correct;
  for(const [k,v] of Object.entries(result.categories)){
    let c=data.byCategory[k]??={issued:0,correct:0,sumMs:0};
    for(const f of ['issued','correct','sumMs'])c[f]+=v[f];
  }
  const k=bucket(result), old=data.badges[k]??{}, eligible=result.state==='gameOver';
  result.newBest=eligible&&(!old.score||compare(result,old.score)<0);
  if(eligible){
    for(const f of ['score','level','correct'])if(!old[f]||compare(result,old[f],f)<0)old[f]={score:result.score,level:result.level,correct:result.correct,date:result.date};
    data.badges[k]=old;
  }
  result.best=data.badges[k]?.score?.score??null;
  // Bound browser space, while retaining lifetime totals and bests.
  data.runs.unshift(result);data.runs=data.runs.slice(0,60);return data;
}
export const modeLabel=m=>m==='normal'?'通常':'発展';
export const exact=s=>BigInt(s).toLocaleString('ja-JP');
export const percent=x=>(x*100).toFixed(1)+'%';
export const secs=n=>n==null?'—':(n/1000).toFixed(2)+'秒';
export function sharedText(r,url=''){
  return ['計算シャトルラン','SCORE：'+exact(r.score),'LEVEL：'+r.level,'正解：'+r.correct+' / '+r.issued+'問','正答率：'+percent(r.accuracy),'モード：'+modeLabel(r.mode),r.newBest?'自己ベスト更新！':'','あなたはどこまで到達できる？',url,'#計算シャトルラン'].filter(Boolean).join('\n');
}
export function challengeURL(result,base){
  if(!base||result.state!=='gameOver')return null;
  const u=new URL(base);
  if(u.protocol!=='https:'&&u.hostname!=='localhost')return null;
  for(const [key,val] of Object.entries({challenge:1,m:result.mode,r:result.version.rules,g:result.version.generator,v:result.version.score,s:result.seed,p:result.score,l:result.level,c:result.correct}))u.searchParams.set(key,val);
  return u.toString();
}
export function readChallenge(url){
  const p=new URL(url).searchParams;
  if(!p.has('challenge'))return null;
  if(p.get('challenge')!=='1')return {error:'未対応のチャレンジです。'};
  if(['r','g','v'].some((k,i)=>p.get(k)!==String([VERSION.rules,VERSION.generator,VERSION.score][i])))return {error:'ルールの版が異なるため、この記録とは比較できません。'};
  if(['m','r','g','v','s','p','l','c'].some(k=>p.getAll(k).length!==1))return {error:'チャレンジの内容を読み込めません。'};
  const mode=p.get('m'),score=p.get('p');
  const small=s=>s!==null&&/^\d{1,10}$/.test(s)?Number(s):NaN;
  const seed=small(p.get('s')),level=small(p.get('l')),correct=small(p.get('c'));
  if(!['normal','advanced'].includes(mode)||!/^\d{1,240}$/.test(score??'')||!(seed>=0&&seed<=0xffffffff&&level>=1&&correct>=0))return {error:'チャレンジの内容を読み込めません。'};
  return {mode,score,seed,level,correct};
}
export function difference(r,c){return {score:String(BigInt(r.score)-BigInt(c.score)),level:r.level-c.level,correct:r.correct-c.correct};}
