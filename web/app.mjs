import {Game} from '../src/game.mjs';
import {timing,VERSION,CONFIG} from '../src/math.mjs';
import {load,persist,addRun,bucket,compare,exact,percent,secs,modeLabel,sharedText,challengeURL,readChallenge,difference} from '../src/records.mjs';
const app=document.querySelector('#app');
const base=location.protocol==='https:'&&location.hostname==='chilu-da.github.io'?new URL('./',location.href).href.split(/[?#]/)[0]:'';
const seedQuery=location.hostname==='localhost'||location.hostname==='127.0.0.1'?new URL(location.href).searchParams:null;
const challenge=readChallenge(location.href);
let storage;try{storage=localStorage;}catch{}
let data=load(storage),game=null,loop=0,rendered=null,knownRow=null,audio,playedAt,mode=challenge?.mode||'advanced',countBeep=0;
const categories={add:'足し算',subtract:'引き算',multiply:'掛け算',divide:'割り算',mixed:'四則混合',square:'累乗',root:'平方根',cubeRoot:'立方根',linear:'一次方程式',rootsSum:'二次方程式',system:'連立方程式',gcd:'最大公約数',lcm:'最小公倍数',percent:'百分率',fraction:'分数',decimal:'小数',sequence:'等差数列',sumseq:'等差数列の和',geom:'等比数列',remainder:'余り'};
const label=k=>categories[k]??({'compound+':'加算の複合計算','compound−':'減算の複合計算','compound×':'乗算の複合計算','compound÷':'除算の複合計算','compound²':'平方の複合計算','compound³':'立方の複合計算'})[k]??k;
function e(tag,text,parent=app,props={}){
  const x=document.createElement(tag);
  for(const [k,v] of Object.entries(props)){if(k.startsWith('aria-'))x.setAttribute(k,v);else x[k]=v;}
  if(text!=null)x.textContent=text;parent.append(x);return x;
}
function button(text,fn,parent=app){let b=e('button',text,parent,{type:'button'});b.addEventListener('click',fn);return b;}
function nav(parent=app){return e('div',null,parent,{className:'controls'});}
function head(title='計算シャトルラン'){app.replaceChildren();e('h1',title);}
function settings(parent=app){
  const l=e('label',null,parent),b=e('input',null,l,{type:'checkbox',checked:data.sound});
  l.append(' 音を鳴らす');b.addEventListener('change',()=>{data.sound=b.checked;persist(storage,data);if(data.sound)initAudio();});
}
function initAudio(){if(!data.sound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio??=new AC();audio.resume().catch(()=>{});}catch{}}
function beep(kind){if(!data.sound||!audio||audio.state!=='running')return;try{
  const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
  const [f,time]=({countdown:[410,.07],question:[640,.06],level:[900,.11],gameOver:[245,.16]})[kind]||[0,0];
  if(!f)return;osc.frequency.setValueAtTime(f,now);gain.gain.setValueAtTime(.08,now);gain.gain.exponentialRampToValueAtTime(.001,now+time);osc.connect(gain);gain.connect(audio.destination);osc.start(now);osc.stop(now+time+.02);
}catch{}}
function best(m){return data.badges[bucket({mode:m,version:VERSION})]?.score?.score;}
function home(){
 cancelAnimationFrame(loop);rendered=null;head();
 e('p','合図に合わせて1問ずつ。2問連続で時間切れになるまで続きます。');
 if(challenge?.error)e('p',challenge.error);
 if(challenge?.mode)e('p','挑戦する記録：'+modeLabel(challenge.mode)+'・'+exact(challenge.score)+'点・Lv. '+challenge.level+'・'+challenge.correct+'問正解（申告記録）');
 const group=e('fieldset',null);e('legend','モード',group);
 const bestLine=e('p','');
 const sync=()=>{let b=best(mode);bestLine.textContent='自己ベスト：'+(b==null?'未記録':exact(b)+'点');};
 for(const key of ['advanced','normal']){
   const l=e('label',null,group);e('input',null,l,{type:'radio',name:'mode',value:key,checked:mode===key,disabled:!!challenge?.mode}).addEventListener('change',()=>{mode=key;sync();});
   l.append(modeLabel(key));
 }
 sync();settings();
 const menu=nav();button(challenge?.mode?'チャレンジ開始':'スタート',start,menu);button('記録',records,menu);
 if(challenge?.mode){const u=new URL(location.href);u.search='';u.hash='';e('a','通常プレイに戻る',menu,{href:u.href});}
}
function start(){
 initAudio();playedAt=new Date();knownRow=null;countBeep=0;
 const dSeed=seedQuery?.get('seed'),dLevel=seedQuery?.get('level');
 const validSeed=/^\d{1,10}$/.test(dSeed||'')&&Number(dSeed)<=0xffffffff;
 const startLevel=/^[1-9]\d{0,5}$/.test(dLevel||'')?Number(dLevel):1;
 const seed=challenge?.mode?challenge.seed:validSeed?Number(dSeed):crypto.getRandomValues(new Uint32Array(1))[0];
 game=new Game({seed,mode,startLevel,emit:kind=>{if(kind==='countdown')return;beep(kind);if(kind==='gameOver'||kind==='aborted'){cancelAnimationFrame(loop);let result=game.result(playedAt);addRun(data,result);result.saved=persist(storage,data);showResult(result);}}});
 game.start();active();frame();
}
function active(){
 head();const stats=e('div',null,app,{className:'stats'});
 const level=e('p',null,stats), hits=e('p',null,stats),chain=e('p',null,stats), score=e('p',null,stats), pb=e('p','自己ベスト：'+(best(mode)==null?'—':exact(best(mode))),stats);
 const q=e('p','',app,{className:'question','aria-live':'polite','data-test':'question'}),timer=e('div',null,app,{className:'ticks'});
 const p=e('progress',null,app,{max:1,value:1,'aria-label':'残り時間'});const msg=e('p','',app,{className:'message','aria-live':'polite'});
 const form=e('form',null,app,{className:'answer'}), l=e('label','答え',form);
 const field=e('input',null,l,{type:'text',disabled:true,inputMode:'none',autocomplete:'off',maxLength:CONFIG.maxDigits+1,'aria-label':'答え'});
 const submit=e('button','解答',form,{type:'submit',disabled:true});
 const pad=e('div',null,app,{className:'pad','aria-label':'画面キーボード'});
 const keys=['1','2','3','4','5','6','7','8','9','−','0','⌫'].map(key=>button(key,()=>{
   if(field.disabled)return;
   let s=field.value;
   if(key==='⌫')field.value=s.slice(0,-1);
   else if(key==='−')field.value=s.startsWith('-')||s.startsWith('−')?s.slice(1):('-'+s).slice(0,field.maxLength);
   else if(s.length<field.maxLength)field.value=s+key;
   field.focus({preventScroll:true});
 },pad));
 keys.forEach(x=>x.disabled=true);
 form.addEventListener('submit',ev=>{ev.preventDefault();let result=game.input(field.value);if(result==='correct')msg.textContent='正解。次の合図まで待機';if(result==='wrong'){msg.textContent='不正解。時間内なら答え直せます';field.select();}if(result==='invalid')msg.textContent='整数を入力してください';frame(false);});
 const ctrl=nav();settings(ctrl);button('終了',()=>game.stop(),ctrl);
 rendered={level,hits,chain,score,q,timer,p,msg,field,submit,keys};
}
function frame(recur=true){
 if(!rendered||!game)return;
 const now=performance.now();game.tick(now);if(!rendered||['gameOver','aborted'].includes(game.state))return;
 const u=rendered;
 if(game.state==='countdown'){
   const n=Math.max(1,Math.ceil((game.ready-now)/1000));if(n!==countBeep){countBeep=n;beep('countdown');}
   u.q.textContent=String(n);u.timer.textContent='開始まで';
 }else{
   if(game.q!==knownRow){
     knownRow=game.q;u.q.textContent=game.q.prompt;u.field.value='';
     u.msg.textContent=game.misses?'時間切れ。次の問題':'';
   }
   const ms=Math.max(0,game.deadline-now),t=timing(game.level,game.config);
   u.timer.textContent=(ms/1000).toFixed(1)+'秒';u.p.value=Math.min(1,ms/t.ms);
   u.level.textContent=modeLabel(mode)+' / Lv. '+game.level+'（'+game.index+'/'+t.count+'）';
   u.hits.textContent='正解 '+game.rows.filter(x=>x.hit).length+' / '+game.rows.length;
   u.chain.textContent='連続ミス '+game.misses;u.score.textContent='得点 '+exact(game.score);
 }
 const disabled=game.state!=='playing';
 if(u.field.disabled!==disabled||u.submit.disabled!==disabled){u.field.disabled=disabled;u.submit.disabled=disabled;u.keys.forEach(x=>x.disabled=disabled);if(!disabled)u.field.focus({preventScroll:true});}
 if(recur)loop=requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&rendered)frame(false);});
function table(headers,rows,parent=app){
 const sc=e('div',null,parent,{className:'table-scroll'}),t=e('table',null,sc);
 const tr=e('tr',null,e('thead',null,t));headers.forEach(x=>e('th',x,tr,{scope:'col'}));
 const body=e('tbody',null,t);
 for(const r of rows){const line=e('tr',null,body);for(const x of r){const td=e('td',typeof x==='string'?x:null,line);if(x instanceof Node)td.append(x);}}
}
function showResult(r,fromRecords=false){
 rendered=null;head(r.state==='gameOver'?'ゲームオーバー':r.cause==='generator-limit'?'プレイを中断しました':'プレイ終了');
 if(r.cause==='generator-limit')e('p','この難易度に合う問題を生成できませんでした。クリア扱いにはならず、自己ベストにも反映されません。');
 if(r.cause==='consecutive-timeouts')e('p','2問連続で時間切れになりました。');
 if(r.saved===false)e('p','端末に記録を保存できませんでした。');
 e('h2',exact(r.score)+'点',app,{className:'score'});
 e('p',modeLabel(r.mode)+'・Lv. '+r.level+'・'+r.correct+'/'+r.issued+'問正解（'+percent(r.accuracy)+'）'+(r.newBest?'・自己ベスト更新！':''));
 e('p','自己ベスト：'+(r.best==null?'—':exact(r.best)+'点'));
 if(challenge?.mode===r.mode&&challenge?.seed===r.seed&&r.version.rules===VERSION.rules&&r.version.generator===VERSION.generator&&r.version.score===VERSION.score){
  const d=difference(r,challenge),sign=v=>BigInt(v)>0n?'+'+exact(v):exact(v);
  e('p','チャレンジとの差：'+sign(d.score)+'点 / '+sign(d.level)+'レベル / '+sign(d.correct)+'問。URLの成績は認証されていません。');
 }
 const c=nav();button('もう一度',()=>{mode=r.mode;start();},c);button(fromRecords?'記録に戻る':'ホーム',fromRecords?records:home,c);
 const stats=e('details');e('summary','成績の詳細',stats);
 const p=e('p','時間切れ '+r.failed+'問 / 誤答 '+r.wrong+'回 / プレイ '+secs(r.elapsed)+' / 平均 '+secs(r.average)+' / 最短 '+secs(r.fastest)+' / 最長連続正解 '+r.maxStreak,stats);
 table(['分野','正答率','平均時間'],Object.entries(r.categories).map(([k,v])=>[label(k),percent(v.accuracy),secs(v.average)]),stats);
 table(['レベル','正解数','得点'],Object.entries(r.levels).map(([k,v])=>[k,v.correct+' / '+v.issued,exact(v.score)]),stats);
 const review=e('details');e('summary','問題を復習（'+r.history.length+'問）',review);
 const list=e('ol',null,review);
 for(const h of r.history){const li=e('li',null,list),d=e('details',null,li);e('summary','Lv. '+h.level+' / '+h.prompt+' / '+({'correct':'正解',timeout:'時間切れ',aborted:'途中終了'})[h.outcome],d);e('p','正解：'+h.answer+' / 得点：'+exact(h.score)+' / 解答時間：'+secs(h.elapsed),d);e('p','回答：'+(h.answers.map(a=>a.value+'（'+secs(a.ms)+'）').join('、')||'なし'),d);h.steps.forEach(s=>e('p',s,d));}
 share(r);
}
function records(){
 head('プレイ記録');button('ホーム',home);e('p','端末内の記録：累計 '+data.total+'回、'+data.correct+'問正解（プレイ履歴は直近60件）');
 const controls=nav();let order=e('select',null,controls,{'aria-label':'並び替え'}),filter=e('select',null,controls,{'aria-label':'モードとルール'});
 for(const [v,name] of [['date','新しい順'],['score','スコア順'],['level','到達レベル順'],['correct','正解数順']])e('option',name,order,{value:v});
 const a=Object.keys(Object.fromEntries(data.runs.map(r=>[bucket(r),r])));e('option','すべて',filter,{value:''});
 for(const key of a)e('option',modeLabel(key.split(':')[0])+' / '+key.split(':').slice(1).join('.'),filter,{value:key});
 const content=e('section');
 function list(){content.replaceChildren();let xs=data.runs.filter(r=>!filter.value||bucket(r)===filter.value).sort((a,b)=>filter.value?compare(a,b,order.value):bucket(a).localeCompare(bucket(b))||compare(a,b,order.value));if(!xs.length)e('p','まだ記録がありません。',content);else for(const r of xs){let d=nav(content);button(new Date(r.date).toLocaleString('ja-JP')+' / '+modeLabel(r.mode)+' / '+exact(r.score)+'点 / Lv. '+r.level+(r.state==='aborted'?'（途中終了）':''),()=>showResult(r,true),d);}}
 order.addEventListener('change',list);filter.addEventListener('change',list);list();
}
async function copy(text,notice){
 try{await navigator.clipboard.writeText(text);notice.textContent='コピーしました。';}
 catch{notice.textContent='自動コピーできません。下の文章を選んでコピーしてください。';e('pre',text,notice);}
}
async function image(r,size){
 await document.fonts.ready;const [w,h]=({square:[1080,1080],wide:[1280,720],story:[1080,1920]})[size];
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
 g.fillStyle='white';g.fillRect(0,0,w,h);g.fillStyle='black';g.textBaseline='middle';
 let lines=[['計算シャトルラン',42],['SCORE',30],[exact(r.score),84],['Lv. '+r.level+'　正解 '+r.correct+'/'+r.issued+'問',34],[modeLabel(r.mode)+'　正答率 '+percent(r.accuracy),30],[new Date(r.date).toLocaleString('ja-JP'),24],r.newBest?['自己ベスト更新',25]:null,base?[base,22]:null].filter(Boolean);
 let lineHeight=Math.min(99,(h-130)/lines.length),top=(h-(lines.length-1)*lineHeight)/2;
 lines.forEach(([str,size],i)=>{g.font=size+'px sans-serif';g.fillText(str,56,top+i*lineHeight,w-112);});
 return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('canvas')),'image/png'));
}
function share(r){
 const d=e('details');e('summary','成績を共有',d);
 const url=challengeURL(r,base);
 const txt=sharedText(r,base), c=nav(d), notice=e('div',null,d,{'aria-live':'polite'});
 button('結果をコピー',()=>copy(txt,notice),c);
 if(base){button('アプリURLをコピー',()=>copy(base,notice),c);const x=new URL('https://x.com/intent/tweet');x.searchParams.set('text',txt);e('a','Xで共有',c,{href:x.href,target:'_blank',rel:'noopener noreferrer'});const line='https://line.me/R/share?text='+encodeURIComponent(txt);e('a','LINEで共有',c,{href:line,target:'_blank',rel:'noopener noreferrer'});}
 if(url)button('チャレンジURLをコピー',()=>copy('この記録を超えられる？\n'+txt.replace(base,url),notice),c);
 if(navigator.share)button('端末の共有',async()=>{try{await navigator.share({title:'計算シャトルラン',text:txt});}catch(err){if(err.name!=='AbortError')await copy(txt,notice);}},c);
 const sizes=e('select',null,c,{'aria-label':'共有画像の比率'});
 for(const [key,label] of [['square','正方形 1:1'],['wide','横長 16:9'],['story','縦長 9:16']])e('option',label,sizes,{value:key});
 const save=async()=>{try{const blob=await image(r,sizes.value);const object=URL.createObjectURL(blob),a=document.createElement('a');a.href=object;a.download='math-shuttle-run.png';a.click();setTimeout(()=>URL.revokeObjectURL(object),10000);}catch{notice.textContent='画像を作れませんでした。';}};
 button('結果画像を保存',save,c);
 if(navigator.canShare&&navigator.share)button('結果画像を共有',async()=>{try{const file=new File([await image(r,sizes.value)],'math-shuttle-run.png',{type:'image/png'});if(navigator.canShare({files:[file]}))await navigator.share({files:[file],title:'計算シャトルラン'});else await save();}catch(err){if(err.name!=='AbortError')await save();}},c);
}
home();
