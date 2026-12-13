import {Game} from '../src/game.mjs';
import {timing,VERSION,CONFIG} from '../src/math.mjs';
import {load,persist,addRun,bucket,compare,exact,percent,secs,modeLabel,sharedText,challengeURL,readChallenge,difference} from '../src/records.mjs';
const app=document.querySelector('#app');
const base=location.protocol==='https:'&&location.hostname==='chilu-da.github.io'?new URL('./',location.href).href.split(/[?#]/)[0]:'';
const seedQuery=location.hostname==='localhost'||location.hostname==='127.0.0.1'?new URL(location.href).searchParams:null;
const challenge=readChallenge(location.href);
let storage;try{storage=localStorage;}catch{}
let data=load(storage),game=null,loop=0,rendered=null,knownRow=null,audio,playedAt,mode=challenge?.mode||'normal',countBeep=0;
const categories={add:'足し算',subtract:'引き算',multiply:'掛け算',divide:'割り算',mixed:'四則混合',square:'累乗',root:'平方根',cubeRoot:'立方根',linear:'一次方程式',rootsSum:'二次方程式',system:'連立方程式',gcd:'最大公約数',lcm:'最小公倍数',percent:'百分率',fraction:'分数',decimal:'小数',sequence:'等差数列',sumseq:'等差数列の和',geom:'等比数列',remainder:'余り'};
const label=k=>categories[k]??({'compound+':'加算の複合計算','compound−':'減算の複合計算','compound×':'乗算の複合計算','compound÷':'除算の複合計算','compound²':'平方の複合計算','compound³':'立方の複合計算'})[k]??k;
function e(tag,text,parent=app,props={}){
  const x=document.createElement(tag);
  for(const [k,v] of Object.entries(props)){if(k.startsWith('aria-'))x.setAttribute(k,v);else x[k]=v;}
  if(text!=null)x.textContent=text;parent.append(x);return x;
}
function button(text,fn,parent=app,className='btn'){let b=e('button',text,parent,{type:'button',className});b.addEventListener('click',fn);return b;}
function nav(parent=app){return e('div',null,parent,{className:'controls'});}
function head(title='計算シャトルラン',view='inner'){
  app.replaceChildren();app.dataset.view=view;
  const bar=e('header',null,app,{className:'masthead flex items-center justify-between gap-3'});
  const brand=e('div',null,bar,{className:'brand flex items-center gap-2'});
  e('span',null,brand,{className:'brand-symbol','aria-hidden':'true'});
  e('span','計算シャトルラン',brand,{className:'brand-label'});
  if(view!=='play')button(view==='records'?'ホーム':'記録',view==='records'?home:records,bar,'btn btn--ghost btn--small');
  const main=e('section',null,app,{className:'view-content'});
  if(view==='play')e('h1','プレイ中',main,{className:'sr-only'});
  else if(view!=='home')e('h1',title,main,{className:'page-title'});
  return main;
}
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
 cancelAnimationFrame(loop);rendered=null;
 const v=head(undefined,'home');
 const hero=e('section',null,v,{className:'hero'});
 const copy=e('div',null,hero,{className:'hero-copy'});
 e('p','20M SHUTTLE RUN  /  MATH',copy,{className:'eyebrow'});
 const h=e('h1',null,copy);e('span','計算',h);e('span','シャトルラン',h);
 e('p','合図に合わせて、1問ずつ。',copy,{className:'hero-caption'});
 const meters=e('div',null,hero,{className:'hero-track','aria-hidden':'true'});
 for(const x of ['01','02','03'])e('span',x,meters);
 const rules=e('ul',null,v,{className:'rule-strip grid grid-cols-3'});
 for(const [n,t] of [['12秒','最初の制限時間'],['2問','連続ミスで終了'],['∞','クリアなし']]){
   const item=e('li',null,rules);e('strong',n,item);e('span',t,item);
 }
 const setup=e('section',null,v,{className:'setup panel'});
 if(challenge?.error)e('p',challenge.error,setup,{className:'notice'});
 if(challenge?.mode)e('p','挑戦する記録：'+modeLabel(challenge.mode)+'・'+exact(challenge.score)+'点・Lv. '+challenge.level+'・'+challenge.correct+'問正解（申告記録）',setup,{className:'notice'});
 const group=e('fieldset',null,setup);e('legend','モードを選ぶ',group);
 const cards=e('div',null,group,{className:'modes grid gap-2 sm:grid-cols-2'});
 let bestLine;
 const sync=()=>{let b=best(mode);bestLine.textContent='自己ベスト '+(b==null?'—':exact(b)+'点');};
 for(const [key,tag,detail] of [['normal','01','1桁の足し算・引き算から'],['advanced','02','平方根やかんたんな方程式から']]){
   const l=e('label',null,cards,{className:'mode-card'});
   e('input',null,l,{type:'radio',name:'mode',value:key,checked:mode===key,disabled:!!challenge?.mode}).addEventListener('change',()=>{mode=key;sync();});
   const a=e('span',null,l);e('strong',modeLabel(key),a);e('small',detail,a);
   e('span',tag,l,{className:'mode-index','aria-hidden':'true'});
 }
 const footer=e('div',null,setup,{className:'setup-foot flex items-center justify-between gap-2'});
 bestLine=e('p','',footer,{className:'subtle'});sync();settings(footer);
 button(challenge?.mode?'チャレンジ開始':'スタート',start,setup,'btn btn--primary btn--start');
 if(challenge?.mode){const u=new URL(location.href);u.search='';u.hash='';e('a','通常プレイに戻る',setup,{href:u.href,className:'back-link'});}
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
 const v=head(undefined,'play');
 const ctrl=e('div',null,v,{className:'play-tools flex items-center justify-between gap-2'});
 const level=e('p',null,ctrl,{className:'run-tag'});const actions=nav(ctrl);settings(actions);button('終了',()=>game.stop(),actions,'btn btn--ghost btn--small');
 const surface=e('section',null,v,{className:'arena'});
 const top=e('div',null,surface,{className:'timer-head flex items-center justify-between'});
 e('span','残り時間',top,{className:'eyebrow'});const timer=e('span',null,top,{className:'ticks'});
 const p=e('progress',null,surface,{max:1,value:1,'aria-label':'残り時間'});
 const q=e('p','',surface,{className:'question','aria-live':'polite','data-test':'question'});
 const msg=e('p','',surface,{className:'message','aria-live':'polite'});
 const stats=e('div',null,surface,{className:'stats grid grid-cols-3'});
 const score=e('p',null,stats),hits=e('p',null,stats),chain=e('p',null,stats);
 const entry=e('section',null,v,{className:'entry panel'});
 const form=e('form',null,entry,{className:'answer flex items-end gap-2'}),l=e('label',null,form);
 e('span','答え',l,{className:'sr-only'});
 const field=e('input',null,l,{type:'text',placeholder:'答えを入力',disabled:true,inputMode:'none',autocomplete:'off',maxLength:CONFIG.maxDigits+1,'aria-label':'答え'});
 const submit=e('button','解答',form,{type:'submit',disabled:true,className:'btn btn--primary'});
 const pad=e('div',null,entry,{className:'pad grid grid-cols-3 gap-2','aria-label':'画面キーボード'});
 const keys=['1','2','3','4','5','6','7','8','9','−','0','⌫'].map(key=>button(key,()=>{
   if(field.disabled)return;
   let s=field.value;
   if(key==='⌫')field.value=s.slice(0,-1);
   else if(key==='−')field.value=s.startsWith('-')||s.startsWith('−')?s.slice(1):('-'+s).slice(0,field.maxLength);
   else if(s.length<field.maxLength)field.value=s+key;
   field.focus({preventScroll:true});
 },pad,'btn btn--key'));
 keys.forEach(x=>x.disabled=true);
 form.addEventListener('submit',ev=>{ev.preventDefault();let result=game.input(field.value);if(result==='correct'){msg.textContent='正解。次の合図まで待機';surface.dataset.state='correct';}if(result==='wrong'){msg.textContent='不正解。時間内なら答え直せます';surface.dataset.state='wrong';field.select();}if(result==='invalid')msg.textContent='整数を入力してください';frame(false);});
 rendered={level,hits,chain,score,q,timer,p,msg,field,submit,keys,surface};
}
function frame(recur=true){
 if(!rendered||!game)return;
 const now=performance.now();game.tick(now);if(!rendered||['gameOver','aborted'].includes(game.state))return;
 const u=rendered;
 if(game.state==='countdown'){
   const n=Math.max(1,Math.ceil((game.ready-now)/1000));if(n!==countBeep){countBeep=n;beep('countdown');}
   u.q.textContent=String(n);u.timer.textContent='開始前';u.level.textContent=modeLabel(mode)+' / Lv. '+game.level;
 }else{
   if(game.q!==knownRow){
     knownRow=game.q;u.surface.dataset.state='playing';u.q.textContent=game.q.prompt;u.field.value='';
     u.msg.textContent=game.misses?'時間切れ。次の問題':'';
   }
   const ms=Math.max(0,game.deadline-now),t=timing(game.level,game.config);
   u.timer.textContent=(ms/1000).toFixed(1);u.p.value=Math.min(1,ms/t.ms);u.surface.dataset.urgent=String(ms<=2500&&game.state==='playing');
   u.level.textContent=modeLabel(mode)+' / Lv. '+game.level+'（'+game.index+'/'+t.count+'）';
   const put=(node,key,val)=>{if(node.dataset.value===val)return;node.dataset.value=val;node.replaceChildren();e('span',key,node);e('strong',val,node);};
   put(u.hits,'正解',game.rows.filter(x=>x.hit).length+' / '+game.rows.length);
   put(u.chain,'連続ミス',String(game.misses));put(u.score,'得点',exact(game.score));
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
 rendered=null;const v=head(r.state==='gameOver'?'ゲームオーバー':r.cause==='generator-limit'?'プレイを中断しました':'プレイ終了','result');
 if(r.cause==='generator-limit')e('p','この難易度に合う問題を生成できませんでした。クリア扱いにはならず、自己ベストにも反映されません。',v,{className:'notice'});
 if(r.cause==='consecutive-timeouts')e('p','2問連続で時間切れになりました。',v,{className:'subtle'});
 if(r.saved===false)e('p','端末に記録を保存できませんでした。',v,{className:'notice'});
 const summary=e('section',null,v,{className:'result-score'});e('p','SCORE',summary,{className:'eyebrow'});e('h2',exact(r.score)+'点',summary,{className:'score'});
 e('p',modeLabel(r.mode)+'・Lv. '+r.level+'・'+r.correct+'/'+r.issued+'問正解（'+percent(r.accuracy)+'）'+(r.newBest?'・自己ベスト更新！':''),summary);
 e('p','自己ベスト：'+(r.best==null?'—':exact(r.best)+'点'),summary,{className:'subtle'});
 if(challenge?.mode===r.mode&&challenge?.seed===r.seed&&r.version.rules===VERSION.rules&&r.version.generator===VERSION.generator&&r.version.score===VERSION.score){
  const d=difference(r,challenge),sign=v=>BigInt(v)>0n?'+'+exact(v):exact(v);
  e('p','チャレンジとの差：'+sign(d.score)+'点 / '+sign(d.level)+'レベル / '+sign(d.correct)+'問。URLの成績は認証されていません。',v,{className:'notice'});
 }
 share(r,v);
 const c=nav(v);button('もう一度',()=>{mode=r.mode;start();},c);button(fromRecords?'記録に戻る':'ホーム',fromRecords?records:home,c,'btn btn--ghost');
 const stats=e('details',null,v,{className:'fold'});e('summary','成績の詳細',stats);
 const p=e('p','時間切れ '+r.failed+'問 / 誤答 '+r.wrong+'回 / プレイ '+secs(r.elapsed)+' / 平均 '+secs(r.average)+' / 最短 '+secs(r.fastest)+' / 最長連続正解 '+r.maxStreak,stats);
 table(['分野','正答率','平均時間'],Object.entries(r.categories).map(([k,v])=>[label(k),percent(v.accuracy),secs(v.average)]),stats);
 table(['レベル','正解数','得点'],Object.entries(r.levels).map(([k,v])=>[k,v.correct+' / '+v.issued,exact(v.score)]),stats);
 const review=e('details',null,v,{className:'fold'});e('summary','問題を復習（'+r.history.length+'問）',review);
 const list=e('ol',null,review);
 for(const h of r.history){const li=e('li',null,list),d=e('details',null,li);e('summary','Lv. '+h.level+' / '+h.prompt+' / '+({'correct':'正解',timeout:'時間切れ',aborted:'途中終了'})[h.outcome],d);e('p','正解：'+h.answer+' / 得点：'+exact(h.score)+' / 解答時間：'+secs(h.elapsed),d);e('p','回答：'+(h.answers.map(a=>a.value+'（'+secs(a.ms)+'）').join('、')||'なし'),d);h.steps.forEach(s=>e('p',s,d));}
}
function records(){
 const v=head('プレイ記録','records');e('p','端末内の記録：累計 '+data.total+'回、'+data.correct+'問正解（直近60件）',v,{className:'subtle'});
 const controls=nav(v);let order=e('select',null,controls,{'aria-label':'並び替え'}),filter=e('select',null,controls,{'aria-label':'モードとルール'});
 for(const [v,name] of [['date','新しい順'],['score','スコア順'],['level','到達レベル順'],['correct','正解数順']])e('option',name,order,{value:v});
 const a=Object.keys(Object.fromEntries(data.runs.map(r=>[bucket(r),r])));e('option','すべて',filter,{value:''});
 for(const key of a)e('option',modeLabel(key.split(':')[0])+' / '+key.split(':').slice(1).join('.'),filter,{value:key});
 const content=e('section',null,v,{className:'record-list'});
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
 g.fillStyle='#122b25';g.fillRect(0,0,w,h);g.fillStyle='#f0faf3';g.textBaseline='middle';
 let lines=[['計算シャトルラン',42],['SCORE',30],[exact(r.score),84],['Lv. '+r.level+'　正解 '+r.correct+'/'+r.issued+'問',34],[modeLabel(r.mode)+'　正答率 '+percent(r.accuracy),30],[new Date(r.date).toLocaleString('ja-JP'),24],r.newBest?['自己ベスト更新',25]:null,base?[base,22]:null].filter(Boolean);
 let lineHeight=Math.min(99,(h-130)/lines.length),top=(h-(lines.length-1)*lineHeight)/2;
 lines.forEach(([str,size],i)=>{g.font=size+'px sans-serif';g.fillText(str,56,top+i*lineHeight,w-112);});
 return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('canvas')),'image/png'));
}
function share(r,parent){
 const url=challengeURL(r,base), txt=sharedText(r,base);
 const main=nav(parent);main.classList.add('share-primary');
 const notice=e('div',null,parent,{'aria-live':'polite',className:'share-notice'});
 button('結果を共有',async()=>{if(!navigator.share)return copy(txt,notice);try{await navigator.share({title:'計算シャトルラン',text:txt});}catch(err){if(err.name!=='AbortError')await copy(txt,notice);}},main,'btn btn--primary');
 if(base){const x=new URL('https://x.com/intent/tweet');x.searchParams.set('text',txt);e('a','Xにポスト',main,{className:'btn',href:x.href,target:'_blank',rel:'noopener noreferrer'});}
 const d=e('details',null,parent,{className:'fold'});e('summary','画像・リンクなど',d);
 const c=nav(d);
 button('結果をコピー',()=>copy(txt,notice),c);
 if(base){button('アプリURLをコピー',()=>copy(base,notice),c);const line='https://line.me/R/share?text='+encodeURIComponent(txt);e('a','LINEで共有',c,{href:line,target:'_blank',rel:'noopener noreferrer'});}
 if(url)button('チャレンジURLをコピー',()=>copy('この記録を超えられる？\n'+txt.replace(base,url),notice),c);
 const sizes=e('select',null,c,{'aria-label':'共有画像の比率'});
 for(const [key,label] of [['square','正方形 1:1'],['wide','横長 16:9'],['story','縦長 9:16']])e('option',label,sizes,{value:key});
 const save=async()=>{try{const blob=await image(r,sizes.value);const object=URL.createObjectURL(blob),a=document.createElement('a');a.href=object;a.download='math-shuttle-run.png';a.click();setTimeout(()=>URL.revokeObjectURL(object),10000);}catch{notice.textContent='画像を作れませんでした。';}};
 button('結果画像を保存',save,c);
 if(navigator.canShare&&navigator.share)button('結果画像を共有',async()=>{try{const file=new File([await image(r,sizes.value)],'math-shuttle-run.png',{type:'image/png'});if(navigator.canShare({files:[file]}))await navigator.share({files:[file],title:'計算シャトルラン'});else await save();}catch(err){if(err.name!=='AbortError')await save();}},c);
}
home();
