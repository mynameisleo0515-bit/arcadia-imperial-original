import { BookOpen, CircleUserRound, Dices, HeartPulse, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { isFinished, maxHp, scenes, stats, type Board, type Player } from '../arcadia';
import { CHAPTER_NAMES, chapterNumber } from '../campaign/types';
import { maxMp } from '../traits';

const icons = [Swords, Dices, HeartPulse, Shield, Zap, BookOpen, Sparkles];

export function Meter({label,value,max}: {label:'HP'|'MP';value:number;max:number}) {
  return <div className="min-w-0">
    <div className="mb-1 flex justify-between gap-2 text-xs tabular-nums"><strong className={label === 'HP' ? 'text-[#f2a99e]' : 'text-[#a9c9f7]'}>{label}</strong><span>{value}/{max}</span></div>
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-1.5 overflow-hidden rounded-full bg-[#0e1422]"><div className={'h-full rounded-full '+(label === 'HP' ? 'bg-[#dc8277]' : 'bg-[#7aa8ea]')} style={{width:`${Math.min(100,Math.max(0,value/max*100))}%`}} /></div>
  </div>;
}

export function CharacterHud({player,rate,seal,favorName}: {player:Player;rate:number|null;seal:string;favorName:string}) {
  return <section id="character-status" tabIndex={-1} className="arcadia-panel space-y-4 border border-[#72664f] bg-[#222a40] p-4" aria-labelledby="character-title">
    <div className="flex items-start gap-3"><CircleUserRound aria-hidden="true" className="mt-1 shrink-0 text-[#e6be7c]"/><div className="min-w-0"><h2 id="character-title" className="text-sm text-[#e6be7c]">내 상태창</h2><p className="break-words font-serif text-2xl">{player.name}</p><p className="text-sm text-[#d5cbbd]">레벨 {player.level} · {player.identity ? `${player.identity.gender} · ${player.identity.origin} 출신` : '성별 미정 · 출신 미정'}</p></div></div>
    <div className="grid grid-cols-2 gap-3"><Meter label="HP" value={player.hp} max={maxHp}/><Meter label="MP" value={player.mp} max={maxMp}/></div>
    <dl className="grid grid-cols-2 gap-px overflow-hidden border border-[#514a45] bg-[#514a45]" aria-label="능력치">{stats.map((label,i) => { const Icon = icons[i]; return <div key={label} className="flex items-center justify-between gap-1 bg-[#171e30] px-2 py-2.5 text-sm"><dt className="flex items-center gap-1"><Icon aria-hidden="true" size={13} className="text-[#d8b67d]"/>{label}</dt><dd className="font-semibold tabular-nums">{player.stats[i]}</dd></div>; })}<div className="flex items-center justify-between gap-1 bg-[#171e30] px-2 py-2.5 text-sm"><dt>합계</dt><dd className="tabular-nums">{player.stats.reduce((a,b) => a+b,0)}</dd></div></dl>
    <dl className="space-y-1.5 text-sm"><div className="flex justify-between gap-2"><dt>시작 신분</dt><dd>{player.identity?.background ?? '미정'}</dd></div><div className="flex justify-between gap-2"><dt>{favorName}</dt><dd>{player.favor} · 획득률 {rate === null ? '미정' : `${rate}%`}</dd></div></dl>
    {seal && <p className="border-l border-[#dd887d] pl-2 text-sm text-[#ffb9ad]">{seal}</p>}
    <details className="text-sm text-[#d5cbbd]"><summary className="cursor-pointer">능력치와 회복 규칙</summary><p className="mt-2">행운은 주사위 확률 조정에만 쓰며, 확률 규칙이 정해질 때까지는 굴림에 영향을 주지 않아요. 성장 점수로도 올릴 수 없어요. 설득 성공 시 기본 호감도 10에 획득률을 곱해요. 새 장이 시작되면 MP를 1 회복해요.</p></details>
  </section>;
}

export function Arena({board}: {board:Board}) {
  const done = isFinished(board);
  const mine = board.turn === board.me;
  const chapter = board.campaign ? chapterNumber(board.round) : board.round;
  const track = board.campaign ? CHAPTER_NAMES : scenes;
  return <section id="arena" tabIndex={-1} aria-labelledby="arena-title" className="overflow-hidden border border-[#82735a] bg-[#1e283e]">
    <div className="border-b border-[#82735a] bg-[#202d45] p-4">
      <h2 id="arena-title" className="flex items-center gap-2 text-lg text-[#f4e8d1]"><Swords aria-hidden="true" size={17} className="text-[#e6be7c]"/>{done ? '최종 전투 현황' : '전투 현황'}</h2>
      <ol aria-label={board.story ? '막 진행 상황' : '장 진행 상황'} className={'mt-4 grid grid-cols-4 gap-1.5 text-center text-xs '+(board.campaign ? 'sm:grid-cols-8' : '')}>{track.map((name,i) => <li key={name} aria-current={!done && chapter === i+1 ? 'step' : undefined} title={name} className={'border px-1 py-1.5 '+(!done && chapter === i+1 ? 'border-[#e6be7c] bg-[#e6be7c] font-bold text-[#151b2c]' : done || chapter > i+1 ? 'border-[#82735a] text-[#e6be7c]' : 'border-[#66718a] text-[#d5cbbd]')}>{i+1}{board.story ? '막' : '장'}</li>)}</ol>
    </div>
    <div className="space-y-3 p-4">
      {!done && <p role="status" className={'border-l-2 px-3 py-2 font-semibold '+(mine ? 'border-[#e6be7c] bg-[#e6be7c]/10 text-[#f5d69f]' : 'border-[#8497b4] bg-[#111827]')}>{board.campaign?.phase === 'council' ? '장면 회의 · 각자 후속 조치를 선택하세요.' : mine ? '내 차례 · 행동을 선택하세요' : `${board.players[board.turn].name} 님의 차례예요.`}</p>}
      <ol aria-label="참가자와 행동 순서" className="grid gap-2 sm:grid-cols-3">{board.players.map((p,i) => <li key={i} aria-current={!done && i === board.turn ? 'true' : undefined} className={'min-w-0 space-y-2 border p-2.5 '+(!done && i === board.turn ? 'border-[#e6be7c] bg-[#e6be7c]/10' : 'border-[#58647a] bg-[#171e30]')}><div className="flex items-baseline justify-between gap-1"><p className="break-all font-display text-sm">{p.name}{p.bot ? ' (AI)' : i === board.me ? ' (나)' : ''}</p>{!board.missionRules && <span className="shrink-0 text-xs text-[#e6be7c]">{p.score}점</span>}</div><div className="grid grid-cols-2 gap-2 sm:grid-cols-1"><Meter label="HP" value={p.hp} max={maxHp}/><Meter label="MP" value={p.mp} max={maxMp}/></div></li>)}</ol>
    </div>
  </section>;
}
