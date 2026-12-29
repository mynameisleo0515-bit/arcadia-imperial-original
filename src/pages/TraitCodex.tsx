import { useState } from 'react';
import { BookOpen, CircleMinus, Compass, Flame, LockKeyhole, Sparkles, Swords } from 'lucide-react';
import { traitTier, traitTiers, type Trait } from '../traits';
import './trait-codex.css';

const emblems = [LockKeyhole,CircleMinus,Compass,Sparkles,Flame];
export const traitKindName = {passive:'상시',skill:'발동 스킬',curse:'행운 봉인',doom:'극악 특성',charmLock:'매력 봉인'};

export function TraitSeal({tier,skill=false}: {tier:number;skill?:boolean}) {
  const Icon = skill ? Swords : emblems[tier];
  return <span className="trait-seal" aria-hidden="true"><Icon strokeWidth={1.35}/></span>;
}

export function TraitCodex({catalog}: {catalog:(Trait & {id:number})[]}) {
  const [tier,setTier] = useState(4);
  const [selected,setSelected] = useState<number>();
  const group = catalog.filter(t => traitTier(t) === tier).sort((a,b) => Number(b.kind === 'skill')-Number(a.kind === 'skill'));
  const active = group.find(t => t.id === selected) ?? group[0];
  return <details className="mx-auto max-w-6xl px-4 sm:px-6">
    <summary className="trait-codex-heading"><BookOpen size={20} aria-hidden="true"/><span>특성 도감</span><span className="text-sm text-[#e6be7c]">{catalog.length}종</span></summary>
    <div className="trait-codex">
      <nav aria-label="주사위 특성 구간" className="trait-path">
        {traitTiers.map(({min,max,label},i) => <button key={min} type="button" aria-label={`${min}–${max} ${label}`} aria-pressed={i===tier} onClick={() => {setTier(i);setSelected(undefined);}}><TraitSeal tier={i}/><span><strong>{min}–{max}</strong><small>{label}</small></span></button>)}
      </nav>
      <div className="min-w-0 space-y-4">
        <section className="trait-entry" aria-label="선택한 특성" aria-live="polite">
          {active ? <><div className="trait-emblem"><TraitSeal tier={tier} skill={active.kind==='skill'}/></div><p className="text-sm text-[#e6be7c]">{active.positive ? '긍정 특성' : '부정 특성'} · {traitKindName[active.kind]}</p><h2 className="mt-1 text-3xl">{active.name}</h2><p className="trait-description">{active.description}</p></> : <p>이 구간에 배정된 특성이 없어요.</p>}
        </section>
        {group.length > 0 && <label className="mx-auto block max-w-sm text-sm text-[#e6be7c]">특성 선택 · {group.length}종<select className="mt-1 min-h-11 w-full border border-[#907852] bg-[#1e1c1b] px-3 text-[#fff0d6]" value={active?.id ?? ''} onChange={e => setSelected(Number(e.target.value))}>{group.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
      </div>
      <p className="trait-codex-note">뽑을 특성이 없는 구간은 다시 굴려요. 앞에서 긍정 특성이 나오지 않으면 마지막에 긍정 특성을 뽑아요.</p>
    </div>
  </details>;
}
