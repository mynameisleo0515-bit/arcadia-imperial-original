import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useMatch } from 'react-router';
import { BookOpen, Dices, Landmark, Swords } from 'lucide-react';
import { actionStat, charmIndex, goals, isFinished, lastScene, maxHp, roles, skillCost, stats, successTarget, type Board } from '../arcadia';
import { availableActions, favorLabel, storyEvent } from '../story';
import { missionBriefs } from '../missions';
import { charmLocked, favorRate, fixedLuck, traitCatalog, traitBonus, traitTier, traitTiers, type TraitChange } from '../traits';
import { Arena, CharacterHud } from './PlayHud';
import { D20, rollMs, type DieState } from './D20';
import { TraitCodex, TraitSeal, traitKindName } from './TraitCodex';
import { AiLobby, GmHistory } from './ArcadiaAI';
import { ChapterStage, PlayDock, playSection } from './ChapterStage';
import { EventRoutes } from './EventRoutes';
import { CheckResult, latestCheck, type CheckOutcome } from './CheckResult';
import { CampaignArchive, CampaignClues, SceneDeliberation } from './CampaignPanels';
import { LONG_LENGTH, type Option } from '../campaign/types';
import './arcadia-theme.css';

const key = 'arcadia-seat';
const btn = 'min-h-11 rounded-sm border border-[#a38c65] px-4 py-2 text-[#f4e8d1] hover:bg-[#333d55] disabled:opacity-45';
const field = 'mt-1 w-full rounded-sm border border-[#82735a] bg-[#151b2c] p-3 text-[#f4e8d1]';
const emptyGrowth = () => stats.map(() => 0);
class ArcadiaConnectionError extends Error {
  constructor() { super('방에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
}
async function request<T = {board:Board;token?:string;dieRoll?:number}>(data: object, signal?:AbortSignal): Promise<T> {
  const response = await fetch('/api/arcadia', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(data),signal}).catch(() => { throw new ArcadiaConnectionError(); });
  const json = await response.json().catch(() => { throw new ArcadiaConnectionError(); });
  if (!response.ok) throw Error(json.error || '잠시 뒤 다시 시도해 주세요');
  return json;
}

export default function Home() {
  const onPlayScreen = !!useMatch('/play');
  const activePanel = playSection(useLocation().hash);
  const [seat, setSeat] = useState<{code:string;token:string} | null>(() => {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
  });
  const [board, setBoard] = useState<Board>();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState(emptyGrowth);
  const [busy, setBusy] = useState(false);
  const [pendingMove,setPendingMove] = useState('');
  const [botThinking,setBotThinking] = useState(false);
  const [error, setError] = useState('');
  const [syncIssue,setSyncIssue] = useState<'reconnecting'|string>('');
  const [secret, setSecret] = useState(false);
  const [target, setTarget] = useState('');
  const [traitInfo,setTraitInfo] = useState<number>();
  const [die,setDie] = useState<DieState|null>(null);
  const [checkNotice,setCheckNotice] = useState<CheckOutcome>();
  const [lastConfirmed,setLastConfirmed] = useState<{code:string;result:CheckOutcome}>();
  const [gmRequest,setGmRequest] = useState<{id:string;state:'pending'|'sent'|'failed'}>();
  const gmRound = board?.round ?? 0;
  const gmLastScene = board ? lastScene(board) : 4;
  const gmId = `${board?.code}:${gmRound}`;
  const hasScene = !!board?.gmScenes?.[gmRound];
  const remoteGm = board?.gmStatus;
  const localGm = gmRequest?.id === gmId ? gmRequest.state : undefined;
  const gmStatus = localGm === 'pending' ? 'pending' : remoteGm ?? (localGm === 'failed' ? 'failed' : undefined);
  useEffect(() => {
    if (!seat || !onPlayScreen || gmRound < 1 || gmRound > gmLastScene || hasScene || remoteGm || localGm) return;
    void generateScene(seat,gmRound,gmId,false);
  },[seat,onPlayScreen,gmRound,gmLastScene,gmId,hasScene,localGm,remoteGm]);

  async function generateScene(entry:NonNullable<typeof seat>, round:number, id:string, retry:boolean) {
    setGmRequest({id,state:'pending'});
    try {
      await request<{ok:true}>({...entry,action:'gm-scene',round,retry},AbortSignal.timeout(15_000));
      // The regular room sync reads the shared narration and server status.
      setGmRequest(current=>current?.id === id ? {id,state:'sent'} : current);
    } catch {
      setGmRequest(current=>current?.id === id ? {id,state:'failed'} : current);
    }
  }
  useEffect(() => {
    if (!checkNotice) return;
    const timer = window.setTimeout(() => setCheckNotice(undefined),4800);
    return () => window.clearTimeout(timer);
  },[checkNotice]);
  const [catalogChanges,setCatalogChanges] = useState<TraitChange[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/traits',{signal:controller.signal}).then(r => r.ok ? r.json() : null).then(r => {if (r) setCatalogChanges(r.changes);}).catch(() => {});
    return () => controller.abort();
  }, []);
  const total = draft.reduce((a,b) => a+b, 0);
  useEffect(() => {
    if (!seat || busy) return;
    let alive = true;
    let pending = false;
    async function sync() {
      if (pending) return;
      pending = true;
      try {
        const {board:latest} = await request({...seat, action:'state'},AbortSignal.timeout(8_000));
        if (!alive) return;
        setBoard(latest);
        if (latest.me === 0 && latest.round > 0 && !isFinished(latest) && latest.campaign?.phase !== 'council' && latest.players[latest.turn]?.bot && !latest.aiPending) {
          setBotThinking(true);
          const next = await request({...seat,action:'bot-turn',round:latest.round,turn:latest.turn});
          if (alive) setBoard(next.board);
        }
        if (alive) setSyncIssue('');
      } catch (e) { if (alive) setSyncIssue(e instanceof ArcadiaConnectionError ? 'reconnecting' : (e as Error).message); }
      finally { pending = false; if (alive) setBotThinking(false); }
    }
    void sync();
    const timer = setInterval(sync, 2200);
    return () => { alive = false; clearInterval(timer); };
  }, [seat, busy]);

  async function move(action: string, extra = {}) {
    setBusy(true); setPendingMove(action); setBotThinking(false); setError(''); setTraitInfo(undefined);
    const isTrait = action === 'trait-roll' || action === 'trait-reroll';
    const showDie = isTrait || action === 'attack' || action === 'roll';
    const kind = isTrait ? 'trait' : 'combat';
    const caption = isTrait ? action === 'trait-reroll' ? '특성 다시 굴리기' : '특성 배정' : action === 'attack' ? '공격 피해 판정' : '행동 판정';
    const started = performance.now();
    if (showDie) {
      setCheckNotice(undefined);
      setDie({kind,phase:'waiting',caption,started});
    }
    try {
      const r = await request({ ...seat, action, ...(action === 'create' || action === 'join' ? { name, code:code.trim().toUpperCase() } : {}), ...extra });
      if (showDie) {
        const value = isTrait ? r.board.players[r.board.me].traitRolls?.[(extra as {slot:number}).slot] : r.dieRoll;
        const result = {kind,value:Number.isInteger(value) ? value : undefined,caption,started} as const;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setDie({...result,phase:'rolling'});
          await new Promise(resolve => setTimeout(resolve,rollMs+35));
        }
        setDie({...result,phase:'landed'});
        if (action === 'roll') {
          const result = latestCheck(r.board,true);
          if (result) {
            setLastConfirmed({code:r.board.code,result});
            setCheckNotice(result);
          }
        }
      }
      if (r.token) {
        const entry = {code:r.board.code, token:r.token};
        localStorage.setItem(key, JSON.stringify(entry)); setSeat(entry);
      }
      if (action === 'train') setDraft(emptyGrowth());
      setBoard(r.board);
      return true;
    } catch (e) { if (showDie) setDie(null); setError((e as Error).message); return false; }
    finally { setBusy(false); setPendingMove(''); }
  }
  const self = board?.players[board.me];
  const catalog = traitCatalog(board ? board.traitChanges : catalogChanges);
  const listed = catalog.flatMap((t,i) => t ? [{...t,id:i}] : []);
  const owned = self?.traits.flatMap(i => catalog[i] ? [{...catalog[i]!,id:i}] : []) ?? [];
  const skills = owned.filter(t => t.kind === 'skill');
  const charmSeal = self ? charmLocked(self.traits,catalog) : false;
  const luck = self ? fixedLuck(self.traits,catalog) : undefined;
  const finished = !!board && isFinished(board);
  const council = board?.campaign?.phase === 'council';
  const campaign = board?.campaign;
  const options: (Pick<Option,'label'|'choice'> & Partial<Option>)[] = board ? campaign?.options ?? availableActions(board) : [];
  const checkTarget = board ? successTarget(board) : 0;
  const myTurn = board?.turn === board?.me;
  const actionDisabled = busy || !!board?.aiPending || botThinking || !myTurn || !!self?.points;
  const pendingTraits = self ? (self.traitCount ?? self.traits.length) - self.traits.length : 0;
  const lastCheck = onPlayScreen && board ? latestCheck(board) ?? (lastConfirmed?.code === board.code ? lastConfirmed.result : undefined) : undefined;
  const missionAction = board && board.round === lastScene(board) ? options.find(option=>option.choice === board.mission?.choice) : undefined;
  if (board?.round && !onPlayScreen) return <Navigate to="/play" replace />;
  if (onPlayScreen && (!seat || board?.round === 0)) return <Navigate to="/" replace />;
  return <main className={'arcadia-world min-h-screen [word-break:keep-all]'+(onPlayScreen ? ' arcadia-play' : '')}>
    <header className="arcadia-header"><div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6"><span className="flex items-center gap-2 font-serif text-xl"><span className="arcadia-mark" aria-hidden="true"><Landmark size={21}/></span>아르카디아</span>{seat ? <button className={btn+' text-sm'} disabled={busy} onClick={() => { localStorage.removeItem(key); setSeat(null); setBoard(undefined); setSecret(false); setDraft(emptyGrowth()); setDie(null); setError(''); }}>참가 정보 지우기</button> : <span className="hidden text-sm text-[#e8cfaa] sm:block">황립 아카데미 · 3인 경쟁 TRPG</span>}</div></header>
    {(error || (seat && syncIssue && syncIssue !== 'reconnecting')) && <p role="alert" className="mx-auto mt-4 max-w-5xl px-6 text-[#ffb9ad]">{error || syncIssue}</p>}
    {seat && syncIssue === 'reconnecting' && <p role="status" className="mx-auto mt-4 max-w-5xl px-6 text-[#e6be7c]">방 연결이 잠시 끊겼어요. 다시 연결하는 중이에요.</p>}
    {!seat && <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 md:py-9"><section className="academy-gate grid gap-6 px-5 py-7 sm:px-8 md:min-h-[31rem] md:grid-cols-[minmax(0,1fr)_minmax(17rem,.62fr)] md:items-center md:px-12">
      <div className="academy-title py-5 md:py-12"><p className="mb-3 text-sm text-[#eccc97]">황립 아카데미의 입학식</p><h1 className="text-5xl leading-[1.14] lg:text-[4.6rem]">아르카디아<br/><span>황실 원본</span></h1><p className="mt-5 max-w-[24rem] text-base leading-[1.75] text-[#fff2db]">입학식의 종이 울리면 세 신입생에게 각기 다른 밀명이 내려와요. 아카데미에서 골더빌름과 교단까지, 인장이 지나간 자리를 추적하세요.</p><div className="mt-6 flex items-center gap-3 text-sm text-[#eccc97]"><span className="h-px w-8 bg-[#d9b782]"/>장편 8장 · {LONG_LENGTH}개 장면 · 3인 기준 약 10~12시간</div></div>
      <form onSubmit={e => {e.preventDefault(); void move('join');}} className="academy-ledger grid gap-3 p-5 sm:p-7">
        <div className="mb-1 flex items-center gap-2 border-b border-[#8f7757] pb-3"><BookOpen aria-hidden="true" size={21}/><h2 className="text-2xl">입학 명부</h2></div>
        <label className="text-sm font-semibold">캐릭터 이름<input className={field+' font-display text-base font-normal'} placeholder="캐릭터 이름을 적어 주세요" value={name} maxLength={16} required autoComplete="off" spellCheck={false} aria-describedby="character-name-guide" onChange={e => setName(e.target.value)} /></label>
        <p id="character-name-guide" className="text-sm">방을 만들거나 참가하려면 이름이 필요해요.</p>
        <button type="button" className="academy-primary min-h-11 rounded-sm px-4 font-semibold disabled:opacity-55" disabled={busy || !name.trim()} onClick={() => void move('create')}>새 방 만들기</button>
        <label className="mt-1 border-t border-[#9c886a] pt-3 text-sm font-semibold">초대 코드<input className={field} placeholder="10자리 코드" value={code} maxLength={10} autoComplete="off" spellCheck={false} aria-describedby="invite-code-guide" onChange={e => setCode(e.target.value.toUpperCase())} /></label>
        <p id="invite-code-guide" className="text-sm">친구의 방에 참가할 때만 10자리 코드를 입력해요.</p>
        <button className="academy-secondary min-h-11 rounded-sm px-4 font-semibold disabled:opacity-60" disabled={busy || !name.trim() || code.trim().length !== 10}>코드로 참가하기</button>
      </form>
    </section></div>}
    {seat && !board && !syncIssue && <p className="p-6" role="status">방을 불러오는 중이에요.</p>}
    {onPlayScreen && board && <><ChapterStage board={board} gmStatus={gmStatus} retry={()=>{if (seat) void generateScene(seat,gmRound,gmId,true);}}/><PlayDock active={activePanel} finished={finished}/></>}
    {onPlayScreen && board && checkNotice && <CheckResult result={checkNotice} onDismiss={()=>setCheckNotice(undefined)}/>}
    {board && self && <section className={onPlayScreen ? 'play-console mx-auto max-w-5xl px-4 py-5 sm:px-6' : 'mx-auto grid max-w-6xl items-start gap-4 px-4 py-6 md:grid-cols-[minmax(245px,1fr)_minmax(0,2.25fr)] md:gap-6 md:px-6'}>
      {(!onPlayScreen || activePanel === 'character-status') && <aside className={onPlayScreen ? 'grid items-start gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]' : 'order-2 min-w-0 space-y-3 md:order-1'}>
        {!board.round && <section className="space-y-3 border border-[#82735a] bg-[#222a40] p-4"><p>초대 코드 <strong className="text-[#e6be7c]">{board.code}</strong></p><h2 className="font-serif text-xl">참가자 {board.players.length}/3</h2>
        <ol className="grid gap-2">{board.players.map((p,i) => <li key={i} className="border-b border-[#82735a] pb-2 break-words"><span className="font-display">{p.name}</span>{p.bot ? ' (AI)' : i === board.me ? ' (나)' : ''} · {p.ready ? '준비 완료' : '준비 중'}{p.identity && <p className="text-sm text-[#e6be7c]">{p.identity.gender} · {p.identity.origin} 출신</p>}</li>)}</ol></section>}
        <CharacterHud player={self} favorName={campaign ? '설득 호감도' : favorLabel(board.story)} rate={board.round ? favorRate(self.stats[charmIndex],self.traits,catalog) : null} seal={board.round ? [charmSeal ? '매력 0 봉인' : '',luck !== undefined ? `행운 ${luck} 봉인` : ''].filter(Boolean).join(' · ') : ''}/>
        <div className="min-w-0 space-y-3">
        {board.role !== null && <section className="arcadia-panel border border-[#82735a] bg-[#222a40] p-3" aria-label="내 밀명"><button className={btn+' w-full'} aria-expanded={secret} onClick={() => setSecret(!secret)}>{secret ? '밀명 숨기기' : '내 밀명 보기'}</button>{secret && <div className="mt-3 space-y-2"><p><strong className="text-[#e6be7c]">{roles[board.role]}</strong><br/>{board.missionRules ? missionBriefs[board.role] : goals[board.role]}</p>{board.mission && <p>{board.mission.description}</p>}{missionAction && <p className="text-[#e6be7c]">달성 조건 · ‘{missionAction.label}’ 판정 성공</p>}{board.missionRules && !board.mission && <p className="text-sm text-[#d5cbbd]">마지막 막에 들어가면 정확한 행동이 표시돼요.</p>}{board.missionDone !== undefined && <p className="text-sm text-[#d5cbbd]">{board.missionDone ? '밀명을 달성했어요.' : finished ? '밀명을 달성하지 못했어요.' : '아직 밀명을 달성하지 않았어요.'}</p>}</div>}</section>}
        <details className="space-y-3 border border-[#82735a] bg-[#222a40] p-4"><summary className="cursor-pointer font-serif text-xl">내 특성 {self.traits.length}개</summary>
        <ul className="grid gap-4">{owned.map(t => { const die = self.traitRolls?.[self.traits.indexOf(t.id)]; return <li key={t.id} className="flex items-start gap-2.5"><TraitSeal tier={traitTier(t)} skill={t.kind === 'skill'}/><div className="min-w-0"><strong className={t.positive ? 'text-[#e6be7c]' : 'text-[#ffb9ad]'}>{t.name}</strong><p className="text-sm">{die !== undefined ? `${die} · ${traitTiers[traitTier(t)].label}` : t.positive ? '긍정 특성' : '부정 특성'} · {traitKindName[t.kind]}</p><p className="mt-1 text-sm">{t.description}</p></div></li>; })}</ul>
        </details>
        </div>
      </aside>}
      <div className="order-1 min-w-0 space-y-4 md:order-2">
        {board.round > 0 && !finished && !council && board.players[board.turn]?.bot && <div className="flex flex-wrap items-center justify-between gap-2 border border-[#82735a] px-3 py-2"><p role="status" className="text-sm text-[#e6be7c]">{board.aiPending === 'turn' || botThinking || pendingMove === 'bot-turn' ? 'AI 참가자가 행동을 고르는 중이에요…' : 'AI 참가자의 차례예요.'}</p>{board.me !== 0 && <button type="button" className={btn} disabled={busy || !!board.aiPending} onClick={()=>void move('bot-turn',{round:board.round,turn:board.turn})}>AI 차례 진행</button>}</div>}
        {!board.round && <section className="space-y-4 border border-[#82735a] bg-[#222a40] p-5">
           <h1 className="font-serif text-3xl">입학 준비</h1><p>지금은 특성만 굴려요. 입학식이 시작되면 성별과 출신을 무작위로 정하고, 능력치 7개에 36점을 무작위로 배분해요. 그전에는 행운을 포함한 모든 능력치가 0이에요.</p>
           {campaign && <p className="border-l-2 border-[#a38c65] pl-3 text-[#f3d59f]">인장이 지나간 자리 · 8장 {LONG_LENGTH}개 장면. 방을 닫아도 지금까지의 장면과 증거가 남아요.</p>}
          <AiLobby board={board} busy={busy} move={(action,detail)=>void move(action,detail)}/>
          {self.traitCount !== undefined && <section className="space-y-3" aria-labelledby="draw-title">
            <h2 id="draw-title" className="font-serif text-xl">특성 굴리기 · {self.traits.length}/{self.traitCount}</h2>
            <D20 roll={die?.kind === 'trait' ? die : null}/>
            <p className="text-sm text-[#d5cbbd]">특성은 한 칸씩 굴려요. 모두 뽑은 뒤, 준비하기 전에 원하는 한 칸만 다시 굴릴 수 있어요. 새 결과가 기존 특성을 대신해요.</p>
            {pendingTraits > 0 && <button className={btn+' bg-[#e6be7c] font-semibold !text-[#151b2c] hover:bg-[#f1cd94]'} disabled={busy} onClick={() => void move('trait-roll',{slot:self.traits.length})}>{self.traits.length+1}번째 특성 굴리기</button>}
            <ol className="grid gap-2" aria-label="특성 주사위 결과">{Array.from({length:self.traitCount},(_,i) => {
              const t = catalog[self.traits[i]];
              const info = `trait-roll-info-${i}`;
              const tone = !t ? 'border-[#5d5870] bg-[#171e30]' : t.positive ? 'border-[#5b9278] bg-[#182f2d]' : 'border-[#a86b77] bg-[#372532]';
              return <li key={i} className={`group relative flex flex-wrap items-center justify-between gap-2 border px-3 py-2 ${tone}`}>
                <div className="min-w-0 break-words"><div className="flex flex-wrap items-center gap-2"><strong className="text-[#e6be7c]">{t ? self.traitRolls?.[i] : `${i+1}칸`}</strong>{t && <span className={'rounded-sm border px-1.5 text-xs '+(t.positive ? 'border-[#5b9278] text-[#b8f1cf]' : 'border-[#a86b77] text-[#ffccd1]')}>{t.positive ? '긍정 특성' : '부정 특성'}</span>}<span>{t ? t.name : '아직 굴리지 않았어요'}</span>{self.rerolledSlot === i && <span className="text-sm text-[#e6be7c]">리롤함</span>}</div></div>
                {t && <><div className="flex flex-wrap gap-2">
                  <button type="button" className={btn+' text-sm'} aria-label={`${t.name} 설명`} aria-controls={info} aria-expanded={traitInfo === i} onClick={() => setTraitInfo(traitInfo === i ? undefined : i)}>설명</button>
                  {pendingTraits === 0 && !self.ready && self.rerolledSlot === undefined && <button type="button" className={btn+' text-sm'} aria-describedby={info} disabled={busy} onClick={() => void move('trait-reroll',{slot:i})}>{i+1}번 특성 리롤</button>}
                </div><div id={info} className={'border border-[#a38c65] bg-[#111827] px-3 py-2 text-sm leading-relaxed text-[#f4e8d1] shadow-lg '+(traitInfo === i ? 'block basis-full' : 'absolute inset-x-0 top-full z-20 hidden group-hover:block group-has-[:focus-visible]:block')}><strong className="mr-2 text-[#e6be7c]">{traitKindName[t.kind]}</strong>{t.description}</div></>}
              </li>;
            })}</ol>
            {pendingTraits === 0 && <p className="text-sm text-[#e6be7c]">{self.rerolledSlot === undefined ? '남은 리롤 1회' : '리롤 기회를 사용했어요.'}</p>}
          </section>}
          <div className="flex flex-wrap gap-3"><button className={btn} disabled={busy || pendingTraits > 0} onClick={() => void move('ready')}>{self.ready ? '준비 취소' : '준비하기'}</button>{board.me === 0 && <button className={btn} disabled={busy || board.players.length !== 3 || !board.players.every(p => p.ready)} onClick={() => void move('start')}>입학식 시작</button>}</div>
        </section>}
          {onPlayScreen && activePanel === 'play-actions' && <div id="play-actions" className="space-y-4">
         {lastCheck && <CheckResult result={lastCheck}/>}
         {!!self.points && !finished && <section className="space-y-3 border border-[#82735a] p-4">
          <h2 className="font-serif text-xl">레벨업 · 남은 성장 점수 {self.points-total}점</h2>
          <p>성장 점수 3점을 배분하고 저장해야 이번 장에서 행동할 수 있어요.</p>
          <div className="grid gap-1.5 sm:grid-cols-2">{stats.map((s,i) => { const locked = i === 1 || (i === charmIndex && charmSeal); return <div className="growth-row" key={s}><p>{s}{locked ? ' · 배분 불가' : ` +${draft[i]}`}</p>{!locked && <div className="flex gap-1"><button aria-label={`${s} 성장 점수 줄이기`} className={btn} disabled={busy || draft[i] === 0} onClick={() => setDraft(d => d.map((x,j) => j === i ? x-1 : x))}>−</button><button aria-label={`${s} 성장 점수 올리기`} className={btn} disabled={busy || total >= self.points} onClick={() => setDraft(d => d.map((x,j) => j === i ? x+1 : x))}>+</button></div>}</div>; })}</div>
          <button className={btn} disabled={busy || !!board.aiPending || botThinking || total !== self.points} onClick={() => void move('train',{gains:draft,round:board.round})}>성장 점수 저장</button>
        </section>}
        {board.round > 0 && <>
           {finished ? <section className="arcadia-panel space-y-3 border border-[#a38c65] bg-[#e6be7c]/10 p-4"><h2 className="text-xl text-[#e6be7c]">{!board.winners.length ? '승자 없음' : `${board.winners.map(i => board.players[i].name).join(', ')} ${board.winners.length > 1 ? '공동 승리' : '승리'}`}</h2>{!board.winners.length && <p>{board.missionRules ? '아무도 밀명을 달성하지 못했어요.' : '승점을 얻은 참가자가 없어요.'}</p>}{!!board.achievements?.length && <ul className="space-y-2">{board.achievements.map(({seat,role,text})=><li key={seat} className="border-l-2 border-[#a38c65] pl-3"><strong className="text-[#e6be7c]">{board.players[seat].name} · {roles[role]}</strong><p>{text}</p></li>)}</ul>}</section> : <>
            {die?.kind === 'combat' && <D20 roll={die}/>}
             {!council && <section className="arcadia-panel space-y-3 border border-[#82735a] bg-[#1d273b] p-4">
               <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 font-serif text-xl"><Dices aria-hidden="true" size={19} className="text-[#e6be7c]"/>{campaign ? '조사 행동' : '행동 판정'}</h2><span className="border border-[#82735a] px-2 py-1 text-sm text-[#e6be7c]">성공 기준 {checkTarget}점{!board.missionRules && ` · 성공 시 승점 +${board.round === 4 ? 2 : 1}`}</span></div>
              <details className="text-sm text-[#d5cbbd]"><summary className="cursor-pointer py-2">판정 방법</summary><p>행동을 고르면 20면 주사위를 굴려요. 주사위 눈에 보정을 더한 값이 성공 기준 이상이면 성공해요.</p></details>
              <div className="grid gap-2 sm:grid-cols-2">{options.map(({label,choice,effect,method,locked,bonus}) => {
                const stat = actionStat(choice);
                const mod = (stat === null ? 0 : self.stats[stat]-6)+traitBonus(self.traits,stat,catalog)+(bonus ?? 0);
                const required = checkTarget - mod;
                return <button key={choice} className={btn+' grid gap-0.5 bg-[#171e30] text-left text-sm'} disabled={actionDisabled || !!locked} onClick={() => void move('roll',{choice,round:board.round})}>
                   <span className="text-base">{label}</span>
                  {missionAction?.choice === choice && <span className="text-[#ffdd99]">{board.missionDone ? '내 밀명 달성' : '내 밀명 · 이 행동에 성공하기'}</span>}
                  {method && <span className="campaign-prose text-[#e4d1bb]">{method}</span>}
                  <span className="text-[#e6be7c]">{stat === null ? '능력치 미사용' : stats[stat]+' 사용'} · 보정 {mod >= 0 ? '+' : '−'}{Math.abs(mod)}</span>
                  <span className="text-[#d5cbbd]">{required <= 1 ? '어떤 눈이 나와도 성공' : required > 20 ? '어떤 눈이 나와도 실패' : `주사위 ${required} 이상이면 성공`}</span>
                   {campaign && <span className="text-[#e6be7c]">{locked ?? `성공 시 증거 · ${effect}`}{bonus ? ` · 확보한 자료로 보정 +${bonus}` : ''}</span>}
                   {board.story && <span className="mt-1 border-t border-[#82735a]/70 pt-1 text-[#e6be7c]">{effect ? `성공 시 분기에 반영 · ${effect}` : board.missionRules ? '공통 분기에 영향 없음' : '성공 시 승점 획득 · 분기에는 영향 없음'}</span>}
                </button>;
              })}</div>
             </section>}
             {campaign && <SceneDeliberation key={board.round} campaign={campaign} players={board.players} me={board.me} busy={busy || !!board.aiPending} vote={offer=>void move('scene-vote',{round:board.round,offer})} post={text=>move('scene-note',{round:board.round,text})}/>}
             {!council && skills.length > 0 && <section className="arcadia-panel space-y-3 border border-[#875f5b] bg-[#2a2333] p-4">
              <h2 className="flex items-center gap-2 font-serif text-xl"><Swords aria-hidden="true" size={19} className="text-[#f2a99e]"/>공격 스킬</h2>
               <p className="text-sm text-[#e4c6c1]">공격은 이번 차례의 행동을 대신해요. HP가 0이면 {board.missionRules ? '' : '승점을 최대 2점 잃고 '}HP {maxHp}로 복귀해요.</p>
              <label className="block">공격 대상<select className={field} value={target === String(board.me) ? '' : target} onChange={e => setTarget(e.target.value)}><option value="">상대를 골라 주세요</option>{board.players.map((p,i) => i === board.me ? null : <option key={i} value={i}>{p.name} · HP {p.hp}/{maxHp}</option>)}</select></label>
              <div className="grid gap-2">{skills.map(t => <button key={t.id} className={btn+' flex flex-wrap items-center justify-between gap-1 border-[#dc928a] bg-[#3a293d] text-left'} disabled={actionDisabled || self.mp < skillCost || !target || Number(target) === board.me} onClick={() => void move('attack',{target:Number(target),round:board.round,skill:t.id})}><span>{t.name}</span><span className="text-sm text-[#f2a99e]">기본 피해 {t.attack?.damage} · {self.mp < skillCost ? 'MP 부족' : `MP ${skillCost}`}</span></button>)}</div>
            </section>}
          </>}
         </>}
         </div>}
          {onPlayScreen && activePanel === 'combat-overview' && <div id="combat-overview"><Arena board={board}/></div>}
          {onPlayScreen && activePanel === 'story-details' && <section id="story-details" aria-labelledby="clues-title" className="arcadia-panel space-y-3 border p-4">
              <h2 id="clues-title" className="text-xl text-[#e6be7c]">사건 단서</h2>
              {campaign ? <CampaignClues campaign={campaign}/> : <>{board.story ? !finished && <p>{storyEvent(board)?.objective}</p> : <p className="text-sm text-[#d5cbbd]">이 방은 기존 이야기 순서로 진행하며 별도의 분기는 없어요.</p>}<EventRoutes board={board}/></>}
          </section>}
          {onPlayScreen && activePanel === 'event-log' && <div id="event-log" className="space-y-3">{campaign && <CampaignArchive campaign={campaign} players={board.players}/>}<section aria-labelledby="log-title" className="arcadia-panel space-y-3 border p-4"><h2 id="log-title" className="text-xl text-[#e6be7c]">사건 기록 <span className="text-sm">{board.log.length}건</span></h2><ol aria-label="최신 사건부터" className="space-y-2">{[...board.log].reverse().map((entry,i) => <li key={board.log.length-i} className={'campaign-record break-words border-l-2 py-1 pl-3 text-sm '+(i ? 'border-[#5e5c5e] text-[#d5cbbd]' : 'border-[#e6be7c] text-[#f4e8d1]')}>{entry}</li>)}</ol></section><GmHistory board={board}/></div>}
      </div>
    </section>}
    {!onPlayScreen && <><TraitCodex catalog={listed}/>
    <footer className="mx-auto max-w-6xl px-6 pb-8"><div className="academy-tools flex flex-wrap items-center justify-between gap-x-4 px-4"><span className="text-sm text-[#d9c8ae]">아르카디아 기록실</span><Link className="inline-flex min-h-11 items-center text-[#e6be7c] underline" to="/traits-admin">특성 관리</Link></div></footer></>}
  </main>;
}
