export const CONFIG = Object.freeze({minSeconds:2, countdownMs:3000, levelDurationSeconds:60, intervalNumerator:72, initialSpeed:8.5, speedStep:0.5, misses:2, numerator:7n, denominator:5n, maxPrompt:196, maxDigits:48, maxNodes:39, tolerance:.12, attempts:1024, maxIssueMs:90, introSeconds:[16,15,14,13,12,11,10,9,8,7], introLevels:5, paceOffset:4, difficultyOffset:3});
export const VERSION = Object.freeze({rules:5, generator:5, score:1});
const logBase = Math.log(1.4);
export function timing(level, config=CONFIG){
  if(!Number.isSafeInteger(level)||level<1)throw new RangeError('Invalid level');
  if(!Number.isFinite(config.minSeconds)||config.minSeconds<=0)throw new RangeError('Invalid minimum');
  const seconds=Math.max(config.minSeconds,(config.introSeconds||[])[level-1]??config.intervalNumerator/(config.initialSpeed+config.speedStep*(Math.max(1,level-(config.paceOffset||0))-1)));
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
const shapeCache=new Map(), introPoolCache=new Map();
export class Generator {
  constructor(seed,mode,clock=()=>performance.now()){this.pick=makeRandom(seed);this.mode=mode;this.clock=clock;this.used=new Set();this.count=new Map();this.last='';}
  intro(level){
    const r=this.pick, normal=this.mode==='normal';
    let options=[];
    const put=(category,expr)=>options.push({category,expr});
    const poolKey=(normal?'n':'a')+level;
    if(level!==1&&introPoolCache.has(poolKey)){options=introPoolCache.get(poolKey);}
    else if(level===1){
      // A deliberate warm-up in both modes. The next subset opens only after
      // all simpler questions in its preceding subset have been asked.
      const opening=[];
      const next=[];
      for(let a=1;a<=5;a++)for(let b=a;b<=5;b++){
        if(a+b<=4)opening.push([a,b]);
        else if(a+b<=8)next.push([a,b]);
      }
      const countInStage=this.warmCount??0;
      if(countInStage<2)options=opening.map(([a,b])=>({category:'add',expr:o('+',n(a),n(b))})).filter(x=>!this.used.has(signature(x.expr)));
      if(!options.length)options=next.map(([a,b])=>({category:'add',expr:o('+',n(a),n(b))})).filter(x=>!this.used.has(signature(x.expr)));
      this.warmCount=countInStage+1;

    }else if(level===2){
      for(let a=2;a<=9;a++)for(let b=1;b<=9;b++){
        if(a+b<=10)put('add',o('+',n(a),n(b)));
        if(a>b)put('subtract',o('−',n(a),n(b)));
      }
    }else if(level===4){
      for(let a=5;a<=14;a++)for(let b=3;b<=9;b++){
        if(a<10&&a+b>10)put('add',o('+',n(a),n(b)));
        if(a>=10&&a-b>1&&a-b<10)put('subtract',o('−',n(a),n(b)));
      }
    }else if(level===3){
      for(let a=11;a<=38;a++)for(let b=2;b<=8;b++){
        if(a%10+b<=9)put('add',o('+',n(a),n(b)));
        if(a%10>=b)put('subtract',o('−',n(a),n(b)));
      }
    }else if(level>=11){
      // Keep 2-digit operands through the bridge: grow the number of
      // steps first, then let the main generator increase the numeric range.
      for(let a=11;a<=Math.min(55,20+(level-11)*6);a++)for(let b=2;b<=9;b++){
        if(level<=13){
          put('multiply',o('×',n(a),n(b)));
          if(a*b<=150)put('divide',o('÷',n(a*b),n(b)));
          put('add',o('+',n(a*2),n(b*3+15)));
        }
        put('mixed',o('+',o('×',n(a),n(2+b%4)),n(b+3)));
        if(level>=12)put('mixed',o('−',o('×',n(a),n(2+b%4)),n(b+3)));
        if(level>=13)put('multiply',o('×',n(a),n(11+b)));
        if(level>=14)put('mixed',o('×',o('+',n(a),n(10+b)),n(2+b%4)));
        if(level>=15){
          put('mixed',o('+',o('×',n(a),n(11+b)),n(11+b*2)));
          put('mixed',o('−',o('×',n(a),n(11+b)),n(12+b*2)));
        }
        if(level>=17){
          put('mixed',o('+',o('×',n(a),n(2+b%6)),o('×',n(3+b),n(2+a%8))));
          put('mixed',o('−',o('×',n(a),n(10+b)),o('×',n(3+b),n(2+a%8))));
        }
        if(level>=20){
          put('multiply',o('×',n(a+level*2),n(10+b)));
          put('mixed',o('×',o('−',n(a+level*2),n(10+b)),o('+',n(3+b),n(2+a%8))));
        }
        if(!normal){
          put('linear',o('linear',n(b),n(10+a),n(b*(a%12+4)+10+a)));
          if(level>=12)put('sequence',o('sequence',n(a),n(b),n(4+b)));
          if(level>=13)put('gcd',o('gcd',n(a*b),n((a+1)*b)));
          if(level>=14)put('decimal',o('decimal',n(a*10+b),n(10+b*10)));
          if(level>=15)put('substitute',o('substitute',n(2+a%6),n(3+b),n(2+a%9)));
        }
      }
    }else{
      for(let a=2;a<=(level>=9?12:level===8?9:6);a++)for(let b=2;b<=(level>=8?9:6);b++){
        if(normal||level<=7)put('multiply',o('×',n(a),n(b)));
        if(level>=6)put('divide',o('÷',n(a*b),n(b)));
        if(level>=7){
          if(level===7){
            put('add',o('+',n(a*10+2),n(b*10+3)));
            if(a>b)put('subtract',o('−',n(a*10+7),n(b*10+3)));
          }else{
            put('add',o('+',n(a*10+b),n(b*10+9)));
            if(a>b)put('subtract',o('−',n(a*10+2),n(b*10+8)));
          }
        }
        if(level>=8&&normal){
          put('multiply',o('×',n(a*10+b),n(level===8?2+b%3:2+b%5)));
          if(level>=9)put('mixed',o('+',o('×',n(a),n(b)),n(a+2)));
          if(level>=10)put('mixed',o('×',o('+',n(a),n(b)),n(a+2)));
        }
        if(!normal&&level>=6){
          put('root',o('sqrt',n(a)));
          put('square',o('²',n(a)));
          if(level>=7)put('linear',o('linear',n(a),n(0),n(a*b)));
          if(level>=8){
            for(let num=1;num<a&&num<=3;num++)if(gcd(BigInt(num),BigInt(a))===1n)put('fraction',o('fraction',n(num),n(a),n(a*b)));
            for(const [pct,unit] of [[5,20],[10,10],[20,5],[25,4],[50,2]])put('percent',o('percent',n(pct),n(a*b*unit)));
          }
          if(level>=9){
            put('linear',o('linear',n(a),n(b),n(a*3+b)));
            put('mixed',o('+',o('²',n(a)),n(b)));
          }
          if(level>=10)put('mixed',o('×',o('+',n(a),n(b)),n(a+2)));
        }
        if(level===5){
          put('add',o('+',n(11+a),n(3+b)));
          put('subtract',o('−',n(15+a),n(3+b)));
        }
      }
      // After the multiplication tables, retire the smallest standalone
      // facts from the regular rotation rather than restarting the curve.
      if(level>=7)options=options.filter(x=>!(x.category==='multiply'&&x.expr.xs.every(y=>y.v<7n)));
      if(level>=9)options=options.filter(x=>!['root','square','divide'].includes(x.category)||work(x.expr)>=1.18);
    }
    if(level!==1&&!introPoolCache.has(poolKey)){
      const unique=new Map();
      for(const {expr,category} of options){if(!degenerates(expr)){
        const sig=signature(expr);if(!unique.has(sig))unique.set(sig,{expr,category,sig});
      }}
      options=[...unique.values()];introPoolCache.set(poolKey,options);
    }
    const unused=options.filter(x=>!this.used.has(x.sig??signature(x.expr)));
    const distinct=unused.filter(({expr,category})=>category!==this.last&&expr.op!==this.lastForm);
    options=distinct.length?distinct:unused;
    if(!options.length)return null;
    const min=Math.min(...options.map(x=>this.count.get(x.category)||0));
    const pool=options.filter(x=>(this.count.get(x.category)||0)===min);
    const {expr,category}=pool[r(0,pool.length-1)], sig=signature(expr), prompt=format(expr), answer=value(expr);
    this.used.add(sig);this.last=category;this.lastForm=expr.op;this.count.set(category,(this.count.get(category)||0)+1);
    const logTarget=Math.log(normal?.87:1.02)+(level-1)*logBase;
    return {id:this.used.size,sig,expr,prompt,answer,work:work(expr),ratio:null,logDifficulty:null,logTarget,category,form:expr.op,level,steps:explain(expr)};
  }
  issue(level){
    if(level>=1&&level<=CONFIG.introLevels)return this.intro(level);
    const r=this.pick, baseTarget=this.mode==='normal'?.87:1.02, logTarget=Math.log(baseTarget)+(level-1-CONFIG.difficultyOffset)*logBase;
    // A bounded display and AST budget, not a terminal game level.
    const scale=.43, targetWork=baseTarget+(level-1-CONFIG.difficultyOffset)*logBase/scale;
    const cap=level===6?2:Math.min(48,3+Math.floor((level-7)/3));
    const leafLimit=e=>e.op==="n"?String(e.v<0n?-e.v:e.v).length<=cap:e.xs.every(leafLimit);
    if(targetWork>CONFIG.maxNodes*(.8+.13*CONFIG.maxDigits**2))return null;
    const started=this.clock();
    const len=e=>e.op==='n'?1:1+e.xs.reduce((s,x)=>s+len(x),0);
    const R=(a,b)=>n(r(a,b));
    const low={
      square:()=>o(r(0,3)?'²':'³',R(4,53)),
      root:()=>o('sqrt',R(4,38)),
      cubeRoot:()=>o('cbrt',R(4,27)),
      linear:()=>{let a=r(2,13),b=r(3,97),x=r(2,37);return o('linear',n(a),n(b),n(a*x+b));},
      rootsSum:()=>o('rootsSum',R(2,29),R(3,29)),
      system:()=>{let x=r(9,35),y=r(2,8);return o('system',n(x+y),n(x-y));},
      gcd:()=>{let g=r(2,15),a=r(2,13),b=r(3,17);return o('gcd',n(g*a),n(g*b));},
      lcm:()=>{let g=r(2,9);return o('lcm',n(g*r(2,9)),n(g*r(10,17)));},
      percent:()=>o('percent',R(11,95),n(100*r(2,11))),
      fraction:()=>{let b=r(4,17),a=r(2,b-1);return o('fraction',n(a),n(b),n(b*r(2,37)));},
      decimal:()=>o('decimal',n(r(31,139)),n(10*r(2,9))),
      sequence:()=>o('sequence',R(4,43),R(2,13),R(7,37)),
      sumseq:()=>o('sumseq',R(4,23),R(2,9),R(6,30)),
      geom:()=>o('geom',R(2,9),R(2,6),R(4,9)),
      remainder:()=>{let b=r(3,26);return o('remainder',n(b*r(5,31)+r(1,b-1)),n(b));},
      factorial:()=>o('factorial',R(4,15)),
      divisors:()=>o(r(0,1)?'divcount':'divsum',n(r(4,23)*r(3,17))),
      prime:()=>o('prime',n(r(3,19)*r(4,21)*r(3,17))),
      proportion:()=>{let a=r(2,13),k=r(2,15);return o('direct',n(a),n(a*k),R(14,37));},
      inverse:()=>{let a=r(3,18),c=r(4,23);return o('inverse',n(a),n(c*r(2,13)),n(c));},
      exponent:()=>{let c=r(2,19);return o('expo',R(2,17),n(c+r(2,19)),n(c));},
      polynomial:()=>o(r(0,1)?'expand':'factor',R(2,17),R(3,19)),
      substitute:()=>o('substitute',R(2,17),R(2,12),R(3,19))
    };
    const basic=['add','subtract','multiply','divide','mixed'];
    let types=this.mode==='normal'?basic:[...Object.keys(low),...(level>1?basic:[])];
    types=types.filter(c=>c!==this.last);
    if(level>=3)types.push(...['compound+','compound−','compound×','compound÷','compound-pair+','compound-pair−','compound-pair×',...(this.mode==='advanced'?(level>=21?['compound²','compound³']:['compound²']):[])].filter(x=>x!==this.last));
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
        case 'compound²':expr=o('²',o('+',x,make(b)));break;
        case 'compound³':expr=o('³',o('−',x,make(b)));break;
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
          if(cat==='compound²'&&k===0)guess=a; if(cat==='compound³'&&k===0)guess=Math.max(1,a-1);
          if(cat==='compound÷')guess=Math.round(guess*.67);
          for(let b=Math.max(1,guess-7);b<=Math.min(22,guess+7);b++){
            if(cat==='compound³'&&b>=a)continue;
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
      if(cat.startsWith('compound')){const cs=candidates(cat).filter(w=>w.form!==this.lastForm);if(!cs.length)continue;const {a,b,k}=cs[r(0,cs.length-1)];raw=shape(cat,a,b,k,B);}
      else if(basic.includes(cat)){
        const target=targetWork;
        const center=cat==='add'||cat==='subtract'?Math.round((target-.5)/.28):Math.round(Math.sqrt(Math.max(1,(target-.65)/.14)));
        const d=Math.max(1,Math.min(8,center+r(-2,2)));
        if(this.mode==='advanced'&&d===1)continue;
        raw=arithmetic(cat,d,Math.max(0,Math.min(6,Math.round((target-2)/(1+d*d*.13))-1)));
      }else{
        raw=low[cat]();
        // Wider target bands use a computed inner expression, not just a large literal.
        if(targetWork>1.55&&raw.op&&['²','³','gcd','lcm','sequence','remainder','linear','percent','fraction','decimal'].includes(raw.op)){
          // Render readable value-queries verbatim; combine only arithmetic-shaped expressions.
          if(['²','³'].includes(raw.op)){
            const d=Math.max(1,Math.min(8,Math.round(Math.sqrt(targetWork*3))-1+r(-1,1)));
            raw=o(raw.op,o('+',R(10**(d-1)+1,10**d-1),R(2,12)));
          }
        }
      }
      if(!raw)continue;
      let expr=raw.expr||raw;
      if(len(expr)>CONFIG.maxNodes||!leafLimit(expr)||degenerates(expr))continue;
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
