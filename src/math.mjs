export const CONFIG = Object.freeze({minSeconds:2, countdownMs:3000, levelDurationSeconds:60, intervalNumerator:72, initialSpeed:8.5, speedStep:0.5, misses:2, numerator:7n, denominator:5n, maxPrompt:196, maxDigits:48, maxNodes:39, tolerance:.12, attempts:1024, maxIssueMs:90, introSeconds:[16,15,15,14,14,13,13,12,11,10], introLevels:1, guidedLevels:16, difficultyOffset:13, paceAfterIntro:0.065});
export const VERSION = Object.freeze({rules:7, generator:7, score:1});
const logBase = Math.log(1.4);
export function timing(level, config=CONFIG){
  if(!Number.isSafeInteger(level)||level<1)throw new RangeError('Invalid level');
  if(!Number.isFinite(config.minSeconds)||config.minSeconds<=0)throw new RangeError('Invalid minimum');
  const opening=config.introSeconds||[];
  const after=opening.length&&config.paceAfterIntro?
    opening.at(-1)/(1+config.paceAfterIntro*Math.max(0,level-opening.length)):
    config.intervalNumerator/(config.initialSpeed+config.speedStep*(level-1));
  const seconds=Math.max(config.minSeconds,opening[level-1]??after);
  return {ms:seconds*1000, count:Math.max(1,Math.round(config.levelDurationSeconds/seconds))};
}
export function points(level){
  const p=BigInt(level)-1n;
  if(p<0n)throw new RangeError('Invalid level');
  const a=100n*CONFIG.numerator**p,b=CONFIG.denominator**p;
  return (2n*a+b)/(2n*b);
}
export function parseAnswer(s){
  let t=String(s).trim().normalize('NFKC').replace(/^−/,'-');
  return new RegExp('^-?\\d{1,'+CONFIG.maxDigits+'}$').test(t)?BigInt(t):null;
}
export function makeRandom(seed){
  let s=seed>>>0;
  return (a,b)=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return a+Math.floor(((t^t>>>14)>>>0)/4294967296*(b-a+1));};
}
const n=v=>({op:'n',v:BigInt(v)});
const o=(op,...xs)=>({op,xs});
const rank={'+':1,'−':1,'×':2,'÷':2};
export function value(e){
  if(e.op==='n')return e.v;
  const [a,b,c]=e.xs.map(value);
  switch(e.op){
    case '+':return a+b;case '−':return a-b;case '×':return a*b;
    case '÷':if(!b||a%b!==0n)throw new RangeError('Noninteger division');return a/b;
    case '²':return a*a;case '³':return a*a*a;
    case 'gcd':return gcd(a,b);case 'lcm':return a/gcd(a,b)*b;
    case 'percent':if(a*b%100n)throw new RangeError('Noninteger percent');return a*b/100n;
    case 'linear':if(!a||(c-b)%a)throw new RangeError('Invalid equation');return (c-b)/a;
    case 'rootsSum':return a+b;
    case 'system':if((a+b)%2n)throw new RangeError('Invalid system');return (a+b)/2n;
    case 'fraction':if(!b||a*c%b)throw new RangeError('Invalid fraction');return a*c/b;
    case 'decimal':if(a*b%10n)throw new RangeError('Invalid decimal');return a*b/10n;
    case 'sequence':return a+(c-1n)*b;
    case 'sumseq':return c*(2n*a+(c-1n)*b)/2n;
    case 'geom':return a*b**(c-1n);
    case 'sqrt':case 'cbrt':return a;
    case 'factorial':{let out=1n;for(let j=2n;j<=a;j++)out*=j;return out;}
    case 'divcount':return BigInt(divisors(a).length);
    case 'divsum':return divisors(a).reduce((x,y)=>x+y,0n);
    case 'prime':return factors(a);
    case 'direct':if(!a||b*c%a)throw new RangeError('Invalid proportion');return b*c/a;
    case 'inverse':if(!c||a*b%c)throw new RangeError('Invalid inverse');return a*b/c;
    case 'expo':return b-c;
    case 'expand':return a+b;
    case 'factor':return a*b;
    case 'substitute':return a*b*b+c*b;
    case 'remainder':if(!b)throw new RangeError('Invalid divisor');return a%b;
    default:throw new Error('Unknown expression');
  }
}
function divisors(a){const out=[];for(let i=1n;i*i<=a;i++)if(a%i===0n){out.push(i);if(i*i!==a)out.push(a/i);}return out;}
function factors(a){let total=0n;for(let d=2n;d*d<=a;d++)while(a%d===0n){a/=d;total++;}return total+(a>1n?1n:0n);}
export function gcd(a,b){while(b)[a,b]=[b,a%b];return a;}
export function format(e){
  if(e.op==='n')return e.v<0n?'('+e.v.toString().replace('-','−')+')':String(e.v);
  const [a,b,c]=e.xs.map(format);
  if(rank[e.op])return e.xs.map((x,i)=>rank[x.op]&&(rank[x.op]<rank[e.op]||(i===1&&rank[x.op]===rank[e.op]&&['−','÷'].includes(e.op))||(i===1&&e.op==='×'&&x.op==='÷'))?'('+format(x)+')':format(x)).join(' '+e.op+' ');
  switch(e.op){
    case '²':case '³':return (e.xs[0].op==='n'?a:'('+a+')')+e.op;
    case 'gcd':return '最大公約数('+a+', '+b+')';
    case 'lcm':return '最小公倍数('+a+', '+b+')';
    case 'percent':return b+' の '+a+'%';
    case 'linear':return a+'x'+(b==='0'?'':' + '+b)+' = '+c+' の x';
    case 'rootsSum':{let p=e.xs.map(value);let q=p[0]+p[1];return 'x² − '+q+'x + '+p[0]*p[1]+' = 0 の解の和';}
    case 'system':return 'x + y = '+a+'、x − y = '+b+' の x';
    case 'fraction':return '('+a+'/'+b+') × '+c;
    case 'decimal':return (a.slice(0,-1)||'0')+'.'+a.slice(-1)+' × '+b;
    case 'sequence':return '初項 '+a+'、公差 '+b+' の等差数列の第 '+c+' 項';
    case 'sumseq':return '初項 '+a+'、公差 '+b+' の等差数列の最初の '+c+' 項の和';
    case 'geom':return '初項 '+a+'、公比 '+b+' の等比数列の第 '+c+' 項';
    case 'remainder':return a+' ÷ '+b+' の余り';
    case 'sqrt':return '√'+value(e.xs[0])**2n;
    case 'cbrt':return '∛'+value(e.xs[0])**3n;
    case 'factorial':return a+'!';
    case 'divcount':return a+' の正の約数の個数';
    case 'divsum':return a+' の正の約数の和';
    case 'prime':return a+' を素因数分解したときの因数の個数（重複を含む）';
    case 'direct':return 'y は x に比例。x = '+a+' で y = '+b+' のとき、x = '+c+' の y';
    case 'inverse':return 'y は x に反比例。x = '+a+' で y = '+b+' のとき、x = '+c+' の y';
    case 'expo':return a+'^'+b+' ÷ '+a+'^'+c+' = '+a+'^n の n';
    case 'expand':return '(x + '+a+')(x + '+b+') を展開したときの x の係数';
    case 'factor':return '(x + '+a+')(x + '+b+') を展開したときの定数項';
    case 'substitute':return a+'x² + '+c+'x に x = '+b+' を代入した値';
  }
}
function degenerates(e){
  if(e.op==='n')return false;
  if(e.xs.some(degenerates))return true;
  const [x,y]=e.xs.map(value);
  if(e.op==='−'&&x===y)return true;
  if(e.op==='−'&&e.xs[0].op==='+'&&e.xs[0].xs.some(t=>signature(t)===signature(e.xs[1])))return true;
  if(e.op==='+'&&e.xs[0].op==='−'&&signature(e.xs[0].xs[1])===signature(e.xs[1]))return true;
  if(e.op==='×'&&[x,y].some(v=>v===0n||v===1n||v===-1n))return true;
  if(e.op==='÷'&&(y===1n||x===y))return true;
  return false;
}
function explain(e){
 const out=[];
 const walk=x=>{
   if(x.op==='n')return;
   x.xs.forEach(walk);
   const [a,b,c]=x.xs.map(value);
   if(rank[x.op])out.push(a+' '+x.op+' '+b+' = '+value(x));
   else if(x.op==='linear')out.push((b===0n?'':a+'x = '+c+' − '+b+' = '+(c-b)+' → ')+'x = '+(c-b)+' ÷ '+a+' = '+value(x));
   else if(x.op==='sqrt'||x.op==='cbrt')out.push(a+(x.op==='sqrt'?'²':'³')+' = '+a**(x.op==='sqrt'?2n:3n));
   else if(x.op==='gcd'||x.op==='lcm'){
       let f=a,g=b;
       while(g){out.push(f+' ÷ '+g+' = '+f/g+' 余り '+f%g);[f,g]=[g,f%g];}
       if(x.op==='lcm')out.push(a+' × '+b+' ÷ '+f+' = '+value(x));
   }else if(x.op==='percent')out.push(b+' × '+a+' ÷ 100 = '+value(x));
   else if(x.op==='fraction')out.push(a+' × '+c+' ÷ '+b+' = '+value(x));
   else if(x.op==='sequence')out.push(a+' ＋ ('+c+' − 1) × '+b+' = '+value(x));
   else if(x.op==='system')out.push('2x = '+a+' ＋ '+b+' = '+(a+b)+' → x = '+value(x));
   else out.push(format(x)+' → '+value(x));
 };
 walk(e);return out;
}
export function signature(e){
  if(e.op==='n')return String(e.v);
  const xs=e.xs.map(signature);
  if(['+','×','gcd','lcm','rootsSum','expand','factor'].includes(e.op))xs.sort();
  return e.op+'('+xs.join(',')+')';
}
export function work(e){
  if(e.op==='n')return .06*String(e.v).replace('-','').length;
  const xs=e.xs.map(value), digs=xs.map(x=>String(x).replace('-','').length), [a,b]=digs;
  const base=e.xs.reduce((s,x)=>s+work(x),0);
  const carry=(x,y)=>{let count=0,c=0;while(x||y){c=(x%10n+y%10n+BigInt(c)>=10n)?1:0;count+=c;x/=10n;y/=10n;}return count;};
  const z=e.op==='+'&&xs[0]>=0n&&xs[1]>=0n?carry(xs[0],xs[1]):0;
  let coeff;
  switch(e.op){
    case '+':case '−':coeff=.5+.16*Math.max(a,b)+.05*z;break;
    case '×':coeff=.65+.11*a*b;break;
    case '÷':coeff=.75+.11*a*b;break;
    case '²':case '³':coeff=.65+.14*a*a*(e.op==='³'?1.4:1);break;
    case 'gcd':case 'lcm':{let [x,y]=xs,steps=0;while(y){[x,y]=[y,x%y];steps++;}coeff=.38+.12*steps+.07*(a+b)+(e.op==='lcm'?.2:0);break;}
    default:coeff=({percent:.57,linear:.59,rootsSum:.66,system:.67,fraction:.62,decimal:.60,sequence:.68,sumseq:.98,geom:1.06,remainder:.58,sqrt:.89,cbrt:.92,factorial:.85,divcount:1.12,divsum:1.18,prime:1.10,direct:.80,inverse:.86,expo:.65,expand:.71,factor:.75,substitute:.93})[e.op]+.08*digs.reduce((s,x)=>s+x,0);
  }
  return base+coeff;
}
const keyOf=q=>q.sig;
const shapeCache=new Map(), guideCache=new Map();
export class Generator {
  constructor(seed,mode,clock=()=>performance.now()){this.pick=makeRandom(seed);this.mode=mode;this.clock=clock;this.used=new Set();this.count=new Map();this.last='';}
  intro(level){
    const basic=[],next=[];
    for(let a=1;a<=5;a++)for(let b=a;b<=5;b++){
      if(a+b<=4)basic.push([a,b]);
      else if(a+b<=8)next.push([a,b]);
    }
    const count=this.warmCount??0, unused=xs=>xs.map(([a,b])=>o('+',n(a),n(b))).filter(expr=>!this.used.has(signature(expr)));
    let pool=count<2?unused(basic):unused(next);
    if(!pool.length)pool=unused(next);
    if(!pool.length)return null;
    const expr=pool[this.pick(0,pool.length-1)],category='add',sig=signature(expr);
    this.warmCount=count+1;this.used.add(sig);this.last=category;this.lastForm=expr.op;
    this.count.set(category,(this.count.get(category)||0)+1);
    return {id:this.used.size,sig,expr,prompt:format(expr),answer:value(expr),work:work(expr),ratio:null,logDifficulty:null,logTarget:null,category,form:expr.op,level,steps:explain(expr)};
  }
  guided(level){
    const advanced=this.mode==='advanced', key=(advanced?'a':'n')+level;
    if(!guideCache.has(key)){
      const choices=new Map();
      const add=(category,expr)=>{if(degenerates(expr))return;const sig=signature(expr);if(!choices.has(sig))choices.set(sig,{category,expr,sig});};
      const sum=(a,b)=>add('add',o('+',n(a),n(b)));
      const sub=(a,b)=>a>b&&add('subtract',o('−',n(a),n(b)));
      const mul=(a,b)=>add('multiply',o('×',n(a),n(b)));
      const div=(a,b)=>add('divide',o('÷',n(a*b),n(b)));
      if(level===2){
        for(let a=2;a<=9;a++)for(let b=2;b<=9;b++){
          if(a+b>=7&&a+b<=(advanced?14:11))sum(a,b);
          if(a-b>=2)sub(a,b);
        }
      }else if(level===3||level===4){
        for(let a=12;a<=(advanced?48:36);a++)for(let b=2;b<=8;b++){
          const units=a%10;
          if(level===3){
            if(units+b<10)sum(a,b);if(units>=b)sub(a,b);
          }else{
            if(units+b>=10)sum(a,b);if(units<b)sub(a,b);
          }
        }
      }else if(level===5||level===6){
        for(let a=2;a<=(advanced?7:6);a++)for(let b=2;b<=(level===6?7:5);b++){
          if(level===5){mul(a,b);sum(10+a*2,b+2);sub(20+a*2,b+2);}
          else{div(a,b);mul(a,b);}
        }
      }else if(level===7){
        for(let a=21;a<=(advanced?67:48);a++)for(let b=12;b<=(advanced?39:28);b++){
          if(a%10+b%10>=10)sum(a,b);
          if(a%10<b%10)sub(a,b);
        }
        for(let a=5;a<=9;a++)for(let b=5;b<=9;b++){mul(a,b);div(a,b);}
      }else if(level>=11){
        // Control the operand sizes while adding another operation: do not
        // make digit count and number of steps jump in the same level.
        for(let a=11;a<=(advanced?43:36);a++)for(let b=3;b<=9;b++)for(let c=2;c<=7;c++){
          const prod=o('×',n(a),n(b)), extra=n(10+b+c), little=o('×',n(b),n(c));
          if(level<=12){
            add('mixed-add',o('+',prod,extra));
            add('mixed-subtract',o('−',prod,extra));
            add('mixed-divide',o('+',o('÷',n(a*b),n(b)),little));
          }
          if(level>=12){
            add('two-products',o('+',prod,little));
            add('two-products',o('−',prod,little));
            add('mixed-multiply',o('×',o('+',n(a),n(c+1)),n(b)));
          }
          if(level>=14){
            add('mixed-add',o('+',o('×',n(a),n(10+c)),extra));
            add('mixed-subtract',o('−',o('×',n(a),n(10+c)),extra));
            add('mixed-multiply',o('×',o('−',n(a+11),n(b)),o('+',n(c),n(3+b))));
          }
          if(level>=15){
            add('mixed-add',o('+',o('−',prod,extra),little));
            add('mixed-subtract',o('−',o('+',prod,extra),little));
          }
        }
      }else{
        for(let a=3;a<=(advanced?12:10);a++)for(let b=2;b<=(advanced?8:7);b++)for(let c=2;c<=(level===8?6:9);c++){
          if(level===8){
            add('mixed-multiply',o('×',o('+',n(a),n(b)),n(c)));
            add('mixed-add',o('+',o('×',n(a),n(b)),n(c)));
            if(a*b>c+2)add('mixed-subtract',o('−',o('×',n(a),n(b)),n(c)));
            add('mixed-divide',o('+',o('÷',n(a*b),n(b)),n(c)));
          }else{
            const d=10+a+b+(advanced?6:0);
            add('mixed-multiply',o('×',o('+',n(d),n(b)),n(c)));
            add('mixed-add',o('+',o('×',n(d),n(c)),n(a+b)));
            add('mixed-subtract',o('−',o('×',n(d),n(c)),n(a+b)));
            if(level===10){
              add('two-products',o('+',o('×',n(a),n(b)),o('×',n(c),n(2+a%5))));
              add('two-products',o('−',o('×',n(d),n(b)),o('×',n(c),n(2+a%5))));
            }else add('mixed-divide',o('−',n(d),o('÷',n(a*b),n(b))));
          }
        }
      }
      guideCache.set(key,[...choices.values()]);
    }
    const available=guideCache.get(key).filter(q=>!this.used.has(q.sig));
    const different=available.filter(q=>q.category!==this.last&&q.expr.op!==this.lastForm);
    const pool=different.length?different:available;if(!pool.length)return null;
    const min=Math.min(...new Set(pool.map(q=>this.count.get(q.category)||0)));
    const balanced=pool.filter(q=>(this.count.get(q.category)||0)===min);
    const {category,expr,sig}=balanced[this.pick(0,balanced.length-1)];
    this.used.add(sig);this.last=category;this.lastForm=expr.op;
    this.count.set(category,(this.count.get(category)||0)+1);
    return {id:this.used.size,sig,expr,prompt:format(expr),answer:value(expr),work:work(expr),ratio:null,logDifficulty:null,logTarget:null,category,form:expr.op,level,steps:explain(expr)};
  }
  issue(level){
    if(level>=1&&level<=CONFIG.introLevels)return this.intro(level);
    if(level<=CONFIG.guidedLevels)return this.guided(level);
    const r=this.pick, baseTarget=this.mode==='normal'?.87:1.02, logTarget=Math.log(baseTarget)+(level-1-CONFIG.difficultyOffset)*logBase;
    // A bounded display and AST budget, not a terminal game level.
    const scale=.43, targetWork=baseTarget+(level-1-CONFIG.difficultyOffset)*logBase/scale;
    const cap=Math.min(48,3+Math.max(0,Math.floor((level-17)/4)));
    const leafLimit=e=>e.op==="n"?String(e.v<0n?-e.v:e.v).length<=cap:e.xs.every(leafLimit);
    if(targetWork>CONFIG.maxNodes*(.8+.13*CONFIG.maxDigits**2))return null;
    const started=this.clock();
    const sizes=e=>e.op==='n'?[String(e.v<0n?-e.v:e.v).length]:e.xs.flatMap(sizes);

    const len=e=>e.op==='n'?1:1+e.xs.reduce((s,x)=>s+len(x),0);
    const R=(a,b)=>n(r(a,b));
    const basic=['add','subtract','multiply','divide','mixed'];
    const types=[...basic,'compound+','compound−','compound×','compound÷','compound-pair+','compound-pair−','compound-pair×'].filter(x=>x!==this.last);
    let prev=types.map(c=>({c,key:(this.count.get(c)||0)+r(0,999)/1000})).sort((a,b)=>a.key-b.key).map(x=>x.c);
    if(!prev.length)return null;
    const arithmetic=(cat,d,steps)=>{
      let max=10**Math.min(8,d)-1,min=d===1?2:10**(Math.min(8,d)-1);
      let a=R(min,max), b=R(min,max), c=R(min,max);
      if(level>2&&r(0,7)===0)a=n(-a.v);
      if(cat==='add')return o('+',a,b);
      if(cat==='subtract'){if(a.v===b.v)return null;return o('−',a,b);}
      if(cat==='multiply')return o('×',a,b);
      if(cat==='divide')return o('÷',n(a.v*b.v),b);
      let expr=o('×',o(r(0,1)?'+':'−',a,b),c);
      for(let j=0;j<steps;j++)expr=o(r(0,1)?'+':'−',expr,o('×',R(min,max),R(min,max)));
      return expr;
    };
    // Enumerate structures against the work estimate, then draw their actual operands.
    // Larger problems use longer multiplication and multi-step, non-cancelling expressions.
    const B=d=>{let s=String(r(2,9));for(let k=1;k<d;k++)s+=r(0,9);return n(BigInt(s));};
    const shape=(cat,a,b,k,make)=>{
      let x=make(a),y=make(b), expr;
      switch(cat){
        case 'compound+':expr=o('+',o('×',x,y),make(a));break;
        case 'compound−':expr=o('−',o('×',x,y),make(a));break;
        case 'compound×':expr=o('×',o('+',x,make(Math.min(2,a))),y);break;
        case 'compound÷':expr=o('÷',n(x.v*y.v),y);break;
        case 'compound-pair+':expr=o('+',o('×',x,make(1)),o('×',y,make(1)));break;
        case 'compound-pair−':expr=o('−',o('×',x,make(1)),o('×',y,make(1)));break;
        case 'compound-pair×':expr=o('×',o('+',x,make(1)),o('+',y,make(1)));break;
      }
      for(let j=0;j<k;j++)expr=o(j%2?'−':'+',expr,o('×',make(a),make(b)));
      return expr;
    };

    const thisMode=this.mode;
    function candidates(cat){
      const cacheKey=thisMode+':'+level+':'+cat;
      if(shapeCache.has(cacheKey))return shapeCache.get(cacheKey);
      let out=[];
      // An analytically chosen neighborhood avoids unbounded enumeration.
      const mid=Math.max(1,Math.min(22,Math.sqrt(targetWork/.11)));
      for(let k=0;k<7;k++){
        if(k&&['compound+','compound−'].includes(cat)&&k>5)continue;
        const base=Math.max(2,Math.min(22,Math.round(mid/Math.sqrt(k+1))));
        for(let a=Math.max(1,base-7);a<=Math.min(22,base+7);a++){
          let guess=Math.round((targetWork/(k+1)-1)/(.11*a));
          if(cat==='compound÷')guess=Math.round(guess*.67);
          for(let b=Math.max(1,guess-7);b<=Math.min(22,guess+7);b++){
            const e=shape(cat,a,b,k,d=>n(BigInt('6'.repeat(d))));
            const dist=Math.abs(work(e)-targetWork);
            if(dist<1&&leafLimit(e)&&format(e).length<=CONFIG.maxPrompt&&len(e)<=CONFIG.maxNodes)out.push({a,b,k,dist,form:e.op});
          }
        }
      }
      out.sort((x,y)=>x.dist-y.dist);
      if(shapeCache.size>512)shapeCache.delete(shapeCache.keys().next().value);
      shapeCache.set(cacheKey,out.slice(0,128));return shapeCache.get(cacheKey);
    }
    for(let i=0;i<CONFIG.attempts;i++){
      if(i>0&&this.clock()-started>CONFIG.maxIssueMs)break;
      let cat=prev[Math.floor(i/5)%prev.length],raw;
      if(cat.startsWith('compound')){
        const cs=candidates(cat).filter(w=>w.form!==this.lastForm);
        if(!cs.length)continue;
        const {a,b,k}=cs[r(0,cs.length-1)];
        raw=shape(cat,a,b,k,B);
      }else{
        const center=cat==='add'||cat==='subtract'?Math.round((targetWork-.5)/.28):Math.round(Math.sqrt(Math.max(1,(targetWork-.65)/.14)));
        const d=Math.max(1,Math.min(8,center+r(-2,2)));
        raw=arithmetic(cat,d,Math.max(0,Math.min(6,Math.round((targetWork-2)/(1+d*d*.13))-1)));
      }
      if(!raw)continue;
      let expr=raw.expr||raw;
      if(len(expr)>CONFIG.maxNodes||!leafLimit(expr)||degenerates(expr))continue;
      if(level<=19&&i<240&&sizes(expr).filter(n=>n>2).length>(level===17?0:1))continue;
      let prompt=raw.text||format(expr), sig=raw.sig||signature(expr), proxy=raw.eff||work(expr);
      const relative=Math.exp((proxy-targetWork)*scale);
      if(prompt.length>CONFIG.maxPrompt||Math.abs(relative-1)>CONFIG.tolerance||this.used.has(sig))continue;
      let answer;try{answer=value(expr);}catch{continue;}
      if(answer===0n&&level>=4||String(answer).replace('-','').length>CONFIG.maxDigits)continue;
      const method=({'linear':'定数項を移項し、x の係数で割る。','gcd':'余りが0になるまで割り算を繰り返す。','lcm':'2数の積を最大公約数で割る。','system':'2本の式を加えて y を消す。','rootsSum':'二次の係数が1なので、解の和は一次の係数の符号を反転した値。','percent':'百分率を100で割ってから元の数に掛ける。','fraction':'分子と残りの因数を掛け、分母で割る。','sequence':'初項に公差×(項番号−1)を足す。','sumseq':'初項と末項の平均に項数を掛ける。','geom':'初項に公比の (項番号−1) 乗を掛ける。','remainder':'指定の数で割った商を求め、割られる数から商×割る数を引く。','decimal':'小数を10倍して整数で掛け、積を10で割る。','sqrt':'二乗して根号内の値になる正の数を探す。','cbrt':'三乗して根号内の値になる整数を探す。','factorial':'1から指定の整数までを掛け合わせる。','divcount':'割り切れる数を、対になる数と数える。平方根は重複させない。','divsum':'割り切れる正の数だけを足す。','prime':'最小の素数から繰り返し割り、割れた回数を数える。','direct':'y÷x で比例定数を求め、指定された x に掛ける。','inverse':'最初の x と y の積を求め、指定された x で割る。','expo':'同じ底の割り算なので、分子の指数から分母の指数を引く。','expand':'2つの括弧の定数を足す。','factor':'2つの括弧の定数を掛ける。','substitute':'xを指定された値に置き換え、二乗の項と一次の項を足す。'})[expr.op]||'括弧、累乗、乗除、加減の順に計算する。';
      const q={id:this.used.size+1,sig,expr,prompt,answer,work:proxy,ratio:relative,logDifficulty:logTarget+Math.log(relative),logTarget,category:cat,form:raw.text?cat:expr.op,level,steps:[method,...explain(expr)]};
      if(q.form===this.lastForm)continue;
      this.used.add(keyOf(q));this.last=cat;this.lastForm=q.form;this.count.set(cat,(this.count.get(cat)||0)+1);return q;
    }
    return null;
  }
}
