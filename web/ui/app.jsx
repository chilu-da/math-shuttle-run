import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ChevronRight, Delete, History, House, Minus, RotateCcw, Share2, Volume2, VolumeX } from 'lucide-react'
import { Button } from './shadcn/button'
import { Card } from './shadcn/card'
import { Input } from './shadcn/input'
import { Kbd } from './shadcn/kbd'
import { NativeSelect, NativeSelectOption } from './shadcn/native-select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './shadcn/table'
import { Game } from '../../src/game.mjs'
import { rankRuns } from '../../src/ranking.mjs'
import { CONFIG, VERSION, timing } from '../../src/math.mjs?v=r7'
import { load, persist, addRun, bucket, compare, exact, percent, secs, modeLabel, sharedText, readChallenge, difference } from '../../src/records.mjs'

const publicSite = location.protocol === 'https:' && location.hostname === 'chilu-da.github.io'
const debug = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URL(location.href).searchParams : null
const challenge = readChallenge(location.href)
const normalUrl = new URL(location.href)
normalUrl.search = ''
normalUrl.hash = ''
let storage
try { storage = localStorage } catch {}
const data = load(storage)
let audio

const categoryLabels = {add:'足し算',subtract:'引き算',multiply:'掛け算',divide:'割り算',mixed:'四則混合',square:'累乗',root:'平方根',cubeRoot:'立方根',linear:'一次方程式',rootsSum:'二次方程式',system:'連立方程式',gcd:'最大公約数',lcm:'最小公倍数',percent:'百分率',fraction:'分数',decimal:'小数',sequence:'等差数列',sumseq:'等差数列の和',geom:'等比数列',remainder:'余り','mixed-add':'加算を含む計算','mixed-subtract':'減算を含む計算','mixed-multiply':'乗算を含む計算','mixed-divide':'除算を含む計算','two-products':'積を2つ使う計算','compound+':'加算の複合計算','compound−':'減算の複合計算','compound×':'乗算の複合計算','compound÷':'除算の複合計算','compound²':'平方の複合計算','compound³':'立方の複合計算','compound-pair+':'積の和','compound-pair−':'積の差','compound-pair×':'括弧を含む乗算'}
const outcomeLabels = { correct:'正解', timeout:'時間切れ', skipped:'スキップ', aborted:'途中終了' }

function initAudio() {
  if (!data.sound) return
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    audio ??= new AC()
    audio.resume().catch(() => {})
  } catch {}
}
function beep(kind) {
  if (!data.sound || !audio || audio.state !== 'running') return
  try {
    const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime
    const [f, time] = ({ countdown:[410,.07], question:[640,.06], level:[900,.11], gameOver:[245,.16] })[kind] || [0,0]
    if (!f) return
    osc.frequency.setValueAtTime(f, now)
    gain.gain.setValueAtTime(.08, now)
    gain.gain.exponentialRampToValueAtTime(.001, now + time)
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.start(now)
    osc.stop(now + time + .02)
  } catch {}
}
const best = mode => data.badges[bucket({mode, version: VERSION})]?.score?.score
const formattedScore = value => value == null ? '—' : exact(value) + '点'

function Sound({ on, toggle }) {
  return <Button type="button" variant="ghost" size="icon" className="sound-btn" aria-label="合図音" aria-pressed={on} title={on ? '合図音を消す' : '合図音を鳴らす'} onClick={toggle}>
    {on ? <Volume2 /> : <VolumeX />}
  </Button>
}
function Header({ view, go, sound, toggle, stop }) {
  return <header className="masthead">
    <div className="flex shrink-0 items-center gap-1 sm:gap-2">
      <Sound on={sound} toggle={toggle} />
      {view === 'play' ? <Button variant="outline" type="button" className="end-button" onClick={stop}>終了</Button> :
        view === 'records' ? <Button variant="outline" type="button" onClick={() => go('home')}><House />ホーム</Button> :
        <Button variant="outline" type="button" onClick={() => go('records')}><History />記録</Button>}
    </div>
  </header>
}
function Home({ mode, setMode, start }) {
  return <div className="home-layout">
    <section className="hero">
      <h1><span>計算</span><span>シャトルラン</span></h1>
      <dl className="rules">
        <div><dt>最初の制限時間</dt><dd>{CONFIG.introSeconds[0]}<small>秒</small></dd></div>
        <div><dt>連続で時間切れになると終了</dt><dd>{CONFIG.misses}<small>問</small></dd></div>
      </dl>
    </section>
    <Card className="setup-card">
      {challenge?.error && <p className="notice" role="status">{challenge.error}</p>}
      {challenge?.mode && <p className="notice">挑戦する記録：{modeLabel(challenge.mode)}・{exact(challenge.score)}点・Lv. {challenge.level}・{challenge.correct}問正解（申告記録）</p>}
      <fieldset>
        <legend>モードを選ぶ</legend>
        <div className="mode-list">
          {[
            ['normal', '小さい数から始める四則計算'],
            ['advanced', '数が早めに大きくなる四則計算'],
          ].map(([key, label]) => <label key={key} className="mode-option">
            <input type="radio" name="mode" value={key} checked={mode === key} disabled={!!challenge?.mode} onChange={() => setMode(key)} />
            <span className="mode-copy"><strong>{modeLabel(key)}</strong><small>{label}</small></span>
          </label>)}
        </div>
      </fieldset>
      <div className="setup-start">
        <div className="best-line"><span>自己ベスト</span><strong>{formattedScore(best(mode))}</strong></div>
        <Button size="lg" className="cta" type="button" onClick={start}>{challenge?.mode ? 'チャレンジ開始' : 'スタート'}<ArrowRight /></Button>
        {!!challenge?.mode && <a className="back-link" href={normalUrl.href}>通常プレイに戻る</a>}
      </div>
    </Card>
  </div>
}

function Play({ game }) {
  const field = useRef(null)
  const submitButton = useRef(null)
  const nextButton = useRef(null)
  const lastQuestion = useRef(null)
  const lastCount = useRef(0)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('')
  const [tone, setTone] = useState('')
  const [clock, setClock] = useState(() => performance.now())
  const next = useCallback(() => {
    game.skip()
    setClock(performance.now())
  }, [game])
  useEffect(() => {
    function enter(ev) {
      if (ev.key !== 'Enter' || ev.defaultPrevented || ev.isComposing || ev.keyCode === 229 ||
          ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return
      const target = ev.target
      // Once the answer is disabled, browsers usually send the next Enter to the document body.
      // Leave untouched Enter on the sound or exit buttons.
      if (target !== document.body && target !== document.documentElement &&
          target !== field.current && target !== submitButton.current && target !== nextButton.current) return
      if (ev.repeat) {
        if (game.state === 'waiting' || target === field.current || target === submitButton.current || target === nextButton.current) ev.preventDefault()
        return
      }
      if (game.state !== 'waiting') return
      ev.preventDefault()
      next()
    }
    document.addEventListener('keydown', enter)
    return () => document.removeEventListener('keydown', enter)
  }, [game, next])
  useEffect(() => {
    let raf
    const tick = (now) => {
      game.tick(now)
      if (game.state !== 'playing' && game.state !== 'countdown' && game.state !== 'waiting') return
      if (game.state === 'countdown') {
        const count = Math.max(1, Math.ceil((game.ready - now) / 1000))
        if (count !== lastCount.current) { lastCount.current = count; beep('countdown') }
      }
      if (game.q && lastQuestion.current !== game.q) {
        lastQuestion.current = game.q
        setAnswer('')
        setFeedback(game.misses ? '時間切れ。次の問題' : '')
        setTone(game.misses ? 'timeout' : '')
      }
      setClock(now)
    }
    const paint = (now) => {
      tick(now)
      if (game.state === 'playing' || game.state === 'countdown' || game.state === 'waiting') raf = requestAnimationFrame(paint)
    }
    const visibility = () => { if (!document.hidden) tick(performance.now()) }
    raf = requestAnimationFrame(paint)
    document.addEventListener('visibilitychange', visibility)
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', visibility) }
  }, [game])
  const running = game.state === 'playing'
  const countdown = game.state === 'countdown'
  const choices = timing(game.level, game.config)
  const remaining = countdown ? game.ready - clock : game.deadline - clock
  const ms = Math.max(0, remaining)
  const number = Math.max(1, Math.ceil(ms/1000))
  const ratio = countdown ? Math.min(1, ms / game.config.countdownMs) : Math.min(1, ms / choices.ms)
  const prompt = countdown ? String(number) : game.q?.prompt
  const correct = game.rows.filter(row => row.hit).length
  useEffect(() => { if (running) field.current?.focus({ preventScroll: true }) }, [running, game.q])
  function submit(ev) {
    ev.preventDefault()
    const result = game.input(answer)
    if (result === 'correct') { setFeedback('正解'); setTone('correct') }
    if (result === 'wrong') {
      setFeedback('不正解。時間内なら答え直せます')
      setTone('wrong')
      setAnswer('')
      field.current?.focus({ preventScroll: true })
    }
    if (result === 'invalid') { setFeedback('整数を入力してください'); setTone('wrong') }
    setClock(performance.now())
  }
  function press(key) {
    if (!running) return
    setAnswer(value => {
      if (key === '⌫') return value.slice(0,-1)
      if (key === '−') return /^[-−]/.test(value) ? value.slice(1) : ('-'+value).slice(0,CONFIG.maxDigits+1)
      return value.length < CONFIG.maxDigits+1 ? value+key : value
    })
    field.current?.focus({ preventScroll: true })
  }
  const stats = [['得点',exact(game.score)], ['正解',correct + ' / ' + game.rows.length], ['連続ミス',String(game.misses)]]
  return <>
    <h1 className="sr-only">プレイ中</h1>
    <div className="play-layout">
      <section className="arena" data-tone={tone} data-countdown={countdown} data-urgent={ms <= 2500 && running} aria-label="問題">
        <div className="run-head"><span>{modeLabel(game.mode)}<span className="run-level">Lv. {game.level}</span></span>{!countdown && <span>{game.index} / {choices.count}</span>}</div>
        <div className="clock-head"><span>{countdown ? '開始まで' : '残り時間'}</span><span className="timer-number">{countdown ? number : (ms / 1000).toFixed(1)}<small>秒</small></span></div>
        <progress className="timer-bar" aria-label={countdown ? '開始まで' : '残り時間'} max={1} value={ratio} />
        <div className="equation-wrap">
          <p className="equation" data-long={prompt?.length > 17} aria-live="polite" data-test="question">{prompt}</p>
          <p className="feedback" role="status">{feedback}</p>
        </div>
        <dl className="run-stats">{stats.map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      </section>
      <Card className="answer-card">
        <form className="answer-form" onSubmit={submit}>
          <label htmlFor="answer">答え</label>
          <Input id="answer" className="answer-input" type="text" ref={field} inputMode="none" autoComplete="off" maxLength={CONFIG.maxDigits+1} disabled={!running} value={answer} onChange={ev => setAnswer(ev.target.value)} />
          <div className="keypad" role="group" aria-label="テンキー">
            {['1','2','3','4','5','6','7','8','9','−','0','⌫'].map(key => <Button key={key} type="button" variant="outline" className="number-key" aria-label={key === '⌫' ? '1文字消す' : key === '−' ? '符号を切り替える' : undefined} disabled={!running} onClick={() => press(key)}>{key === '⌫' ? <Delete /> : key === '−' ? <Minus /> : key}</Button>)}
          </div>
          <div className="answer-actions">
            <Button ref={submitButton} type="submit" disabled={!running} className="cta">解答{<Kbd className="enter-key hidden sm:inline-flex">Enter</Kbd>}</Button>
            <Button ref={nextButton} type="button" variant="outline" aria-keyshortcuts="Enter" disabled={game.state !== 'waiting' || clock-game.lastSkip<300} onClick={next}>次の問題へ<ChevronRight /></Button>
          </div>
        </form>
      </Card>
    </div>
  </>
}

function ResultTable({ headers, rows }) {
  if (!rows.length) return null
  return <Table><TableHeader><TableRow>{headers.map(h => <TableHead key={h} scope="col">{h}</TableHead>)}</TableRow></TableHeader><TableBody>
    {rows.map(([name,...cols]) => <TableRow key={name}><TableCell>{name}</TableCell>{cols.map((value,index) => <TableCell key={index}>{value}</TableCell>)}</TableRow>)}
  </TableBody></Table>
}
function Fold({ title, children }) {
  return <details className="result-fold"><summary>{title}<ChevronRight aria-hidden="true" /></summary><div className="fold-body">{children}</div></details>
}
function Share({ result }) {
  const [status, setStatus] = useState('')
  const txt = sharedText(result)
  const x = new URL('https://x.com/intent/tweet')
  x.searchParams.set('text', txt)
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title:'計算シャトルラン', text:txt }); return }
      catch (err) { if (err.name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(txt); setStatus('copied') }
    catch { setStatus('failed') }
  }
  return <div>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" type="button" onClick={share}><Share2 />結果を共有</Button>
      {publicSite && <Button asChild variant="outline"><a href={x.href} target="_blank" rel="noopener noreferrer">Xにポスト</a></Button>}
    </div>
    <div role="status" className="share-status">
      {status === 'copied' && <p>結果をコピーしました。</p>}
      {status === 'failed' && <><p>下の結果を選んでコピーしてください。</p><pre>{txt}</pre></>}
    </div>
  </div>
}
function Results({ result: r, fromRecords, go, start }) {
  const title = r.state === 'gameOver' ? 'ゲームオーバー' : r.cause === 'generator-limit' ? 'プレイを中断しました' : 'プレイ終了'
  const cause = { 'generator-limit':'この難易度の問題を生成できませんでした。自己ベストには反映されません。', 'consecutive-timeouts':'2問連続で時間切れになりました。', 'consecutive-misses':'2問連続でミスしました。' }[r.cause]
  const sameChallenge = challenge?.mode === r.mode && challenge?.seed === r.seed && r.version.rules === VERSION.rules && r.version.generator === VERSION.generator && r.version.score === VERSION.score
  const d = sameChallenge ? difference(r, challenge) : null
  const sign = value => BigInt(value) > 0n ? '+' + exact(value) : exact(value)
  return <div className="results-layout">
    <header className="result-heading">
      <h1>{title}</h1>
      {cause && <p>{cause}</p>}
    </header>
    <section className="result-score">
      <dl className="result-points"><dt>得点</dt><dd>{exact(r.score)}<small>点</small></dd></dl>
      <dl className="result-meta">
        <div><dt>モード</dt><dd>{modeLabel(r.mode)}</dd></div>
        <div><dt>到達レベル</dt><dd>{r.level}</dd></div>
        <div><dt>正解</dt><dd>{r.correct}/{r.issued}問（{percent(r.accuracy)}）</dd></div>
        <div><dt>自己ベスト</dt><dd>{formattedScore(r.best)}</dd>{r.newBest && <dd className="new-best">更新</dd>}</div>
      </dl>
    </section>
    <div className="result-details">
      <div className="flex flex-wrap gap-2">
        <Button type="button" className="cta" onClick={() => start(r.mode)}><RotateCcw />もう一度</Button>
        <Button type="button" variant="outline" onClick={() => go(fromRecords ? 'records' : 'home')}>{fromRecords ? '記録に戻る' : 'ホーム'}</Button>
      </div>
      {r.saved === false && <p className="notice" role="status">端末に記録を保存できませんでした。</p>}
      {d && <p className="notice">チャレンジとの差：{sign(d.score)}点 / {sign(d.level)}レベル / {sign(d.correct)}問。共有リンクに記載された成績です。</p>}
      <div className="result-folds">
      <Fold title="成績の詳細">
        <dl className="detail-stats">{[
          ['時間切れ',(r.timeouts??r.failed)+'問'], ['スキップ',(r.skipped??0)+'問'], ['誤答',r.wrong+'回'], ['プレイ時間',secs(r.elapsed)], ['平均解答時間',secs(r.average)], ['最短解答時間',secs(r.fastest)], ['最長連続正解',r.maxStreak+'問'],
        ].map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <ResultTable headers={['分野','正答率','平均時間']} rows={Object.entries(r.categories).map(([k,v]) => [categoryLabels[k] ?? k,percent(v.accuracy),secs(v.average)])} />
        <ResultTable headers={['レベル','正解数','得点']} rows={Object.entries(r.levels).map(([k,v]) => [k, v.correct+' / '+v.issued, exact(v.score)])} />
      </Fold>
      <Fold title={'問題を復習（' + r.history.length + '問）'}>
        {r.history.length ? <ol className="review-list">{r.history.map((h,i) => <li key={i}><details>
          <summary><span>{i+1}.</span><span>{h.prompt}</span><small>{outcomeLabels[h.outcome] ?? h.outcome}</small></summary>
          <div><p>Lv. {h.level} / 正解：{h.answer} / 得点：{exact(h.score)} / 解答時間：{secs(h.elapsed)}</p><p>解答：{h.answers.map(a => a.value+'（'+secs(a.ms)+'）').join('、') || 'なし'}</p>{h.steps.map((s,j) => <p key={j}>{s}</p>)}</div>
        </details></li>)}</ol> : <p>出題前に終了しました。</p>}
      </Fold>
      </div>
      <Share result={r} />
    </div>
  </div>
}
function RecordRow({ run, rank, select }) {
  return <li>
    <button type="button" className={rank == null ? 'record-row' : 'record-row ranking-row'} onClick={() => select(run)}>
      {rank != null && <span className="ranking-place">{rank}<small>位</small></span>}
      <span><time dateTime={run.date}>{new Date(run.date).toLocaleString('ja-JP')}</time><small>{modeLabel(run.mode)} · Lv. {run.level}{rank == null ? (run.state === 'aborted' ? ' · 途中終了' : '') : ' · ' + run.correct + '問正解'}</small></span>
      <strong>{exact(run.score)}<small>点</small></strong><ChevronRight aria-hidden="true" />
    </button>
  </li>
}
function Ranking({ select, mode, setMode }) {
  const rows = rankRuns(data.runs, { mode })
  return <Card className="record-card">
    <p className="text-sm text-muted-foreground">この端末の直近60件から、現行ルールでゲームオーバーまでプレイした記録を表示します。</p>
    <div className="record-filters">
      <label>モード<NativeSelect value={mode} onChange={ev => setMode(ev.target.value)}>
        {['normal','advanced'].map(key => <NativeSelectOption key={key} value={key}>{modeLabel(key)}</NativeSelectOption>)}
      </NativeSelect></label>
    </div>
    {rows.length ? <ol className="record-list ranking-list">{rows.map(({rank,run},index) =>
      <RecordRow key={run.date+'-'+index} run={run} rank={rank} select={select} />
    )}</ol> : <p className="empty-records">{modeLabel(mode)}モードの対象記録はまだありません。</p>}
  </Card>
}
function Records({ select, view, setView, rankingMode, setRankingMode }) {
  const [sort, setSort] = useState('date'), [filter, setFilter] = useState('')
  const filters = [...new Set(data.runs.map(bucket))]
  const visible = data.runs.filter(r => !filter || bucket(r) === filter).sort((a,b) => filter ? compare(a,b,sort) : bucket(a).localeCompare(bucket(b)) || compare(a,b,sort))
  return <div className="record-layout">
    <header className="record-heading">
      <h1>プレイ記録</h1>
      {view === 'history' && <p className="text-sm text-muted-foreground">累計 {data.total}回・{data.correct}問正解（この端末の直近60件を表示）</p>}
    </header>
    <nav className="record-nav" aria-label="プレイ記録の表示">
      {[['history','履歴'],['ranking','ランキング']].map(([key,label]) =>
        <Button key={key} type="button" variant="ghost" aria-pressed={view === key} onClick={() => setView(key)}>{label}</Button>
      )}
    </nav>
    {view === 'ranking' ? <Ranking select={select} mode={rankingMode} setMode={setRankingMode} /> : data.runs.length ? <Card className="record-card">
      <div className="record-filters">
        <label>並び替え<NativeSelect value={sort} onChange={ev => setSort(ev.target.value)}>{[['date','新しい順'],['score','得点順'],['level','到達レベル順'],['correct','正解数順']].map(([v,l]) => <NativeSelectOption key={v} value={v}>{l}</NativeSelectOption>)}</NativeSelect></label>
        <label>モードとルール<NativeSelect value={filter} onChange={ev => setFilter(ev.target.value)}><NativeSelectOption value="">すべて</NativeSelectOption>{filters.map(v => <NativeSelectOption key={v} value={v}>{modeLabel(v.split(':')[0])} / {v.split(':').slice(1).join('.')}</NativeSelectOption>)}</NativeSelect></label>
      </div>
      {visible.length ? <ul className="record-list">{visible.map((run,i) => <RecordRow key={run.date+'-'+i} run={run} select={select} />)}</ul> : <p>この条件の記録はありません。</p>}
    </Card> : <Card className="record-card"><p className="empty-records">プレイ記録はまだありません。</p></Card>}
  </div>
}

function App() {
  const [page, setPage] = useState({ view:'home' })
  const [sound, setSound] = useState(data.sound)
  const [mode, setMode] = useState(challenge?.mode || 'normal')
  const [recordsView, setRecordsView] = useState('history')
  const [rankingMode, setRankingMode] = useState('normal')
  const go = view => { setPage({view}); window.scrollTo(0,0) }
  function toggle() {
    data.sound = !data.sound
    persist(storage, data)
    if (data.sound) initAudio()
    setSound(data.sound)
  }
  function start(playMode = mode) {
    initAudio()
    setMode(playMode)
    const when = new Date()
    const dSeed = debug?.get('seed'), dLevel = debug?.get('level')
    const validSeed = /^\d{1,10}$/.test(dSeed || '') && Number(dSeed) <= 0xffffffff
    const startLevel = /^[1-9]\d{0,5}$/.test(dLevel || '') ? Number(dLevel) : 1
    const seed = challenge?.mode ? challenge.seed : validSeed ? Number(dSeed) : crypto.getRandomValues(new Uint32Array(1))[0]
    const game = new Game({seed, mode:playMode, startLevel, emit:kind => {
      if (kind === 'countdown') return
      beep(kind)
      if (kind === 'gameOver' || kind === 'aborted') {
        const result = game.result(when)
        addRun(data,result)
        result.saved = persist(storage,data)
        setPage({view:'result', result})
        window.scrollTo(0,0)
      }
    }})
    game.start()
    setPage({view:'play', game})
    window.scrollTo(0,0)
  }
  return <div className="shell">
    <Header view={page.view} go={go} sound={sound} toggle={toggle} stop={() => page.game.stop()} />
    <main className="content">
      {page.view === 'home' && <Home mode={mode} setMode={setMode} start={() => start()} />}
      {page.view === 'play' && <Play game={page.game} />}
      {page.view === 'result' && <Results {...page} go={go} start={start} />}
      {page.view === 'records' && <Records view={recordsView} setView={setRecordsView} rankingMode={rankingMode} setRankingMode={setRankingMode} select={result => {setPage({view:'result', result, fromRecords:true});window.scrollTo(0,0)}} />}
    </main>
  </div>
}
createRoot(document.getElementById('app')).render(<App />)
