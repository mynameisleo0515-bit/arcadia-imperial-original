import { useState } from 'react';
import { Link } from 'react-router';
import { stats } from '../arcadia';
import { traitCatalog, traitTier, traitTiers, type Trait, type TraitChange } from '../traits';

const input = 'min-h-11 w-full border border-[#82735a] bg-[#151b2c] px-3 py-2 text-[#f4e8d1]';
const button = 'min-h-11 border border-[#a38c65] px-4 py-2 hover:bg-[#333d55] disabled:opacity-50';
const effects = {heavy:'추가 효과 없음',drain:'대상 MP 감소',restore:'내 HP 회복',splash:'다른 상대에게 추가 피해',critical:'높은 주사위에서 추가 피해'};
const empty = {name:'',description:'',kind:'passive',stat:0,modifier:1,secondaryStat:-1,secondaryModifier:1,damage:6,effect:'heavy'};

export default function TraitAdmin() {
  const [secret,setSecret] = useState('');
  const [key,setKey] = useState('');
  const [changes,setChanges] = useState<TraitChange[]>([]);
  const [query,setQuery] = useState('');
  const [id,setId] = useState<number>();
  const [draft,setDraft] = useState(empty);
  const [confirm,setConfirm] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const catalog = traitCatalog(changes);

  async function run(action: 'open'|'save'|'delete') {
    setBusy(true); setError(''); setMessage('');
    try {
      const headers = {authorization:`Bearer ${encodeURIComponent(action === 'open' ? secret : key)}`,'content-type':'application/json'};
      const res = await fetch('/api/traits/owner', action === 'open' ? {headers} : {method:'POST',headers,body:JSON.stringify({action,id,...draft,secondary:draft.secondaryStat < 0 ? undefined : {stat:draft.secondaryStat,modifier:draft.secondaryModifier}})});
      if (!res.ok) { const result = await res.json(); throw Error(res.status === 404 ? '관리자 비밀번호 또는 선택한 특성을 확인해 주세요.' : result.error); }
      if (action === 'open') {
        const list = await fetch('/api/traits');
        if (!list.ok) throw Error('특성 목록을 불러오지 못했어요.');
        setChanges((await list.json()).changes); setKey(secret); setSecret('');
      } else {
        setChanges((await res.json()).changes);
        setMessage(action === 'delete' ? '특성을 삭제했어요. 새 방에서부터 제외돼요.' : '특성을 저장했어요. 새 방에서부터 적용돼요.');
        if (action === 'delete' || id === undefined) {setId(undefined); setDraft(empty);}
        setConfirm(false);
      }
    } catch(e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }
  function select(id?:number,t?:Trait) {
    setId(id); setConfirm(false); setMessage(''); setError('');
    setDraft(t ? {name:t.name, description:t.description, kind:t.kind, stat:t.stat, modifier:t.modifier, secondaryStat:t.secondary?.stat ?? -1,secondaryModifier:t.secondary?.modifier ?? 1,damage:t.attack?.damage ?? 6,effect:t.attack?.effect ?? 'heavy'} : empty);
  }
  const change = (name:keyof typeof empty,value:string|number) => setDraft(d => ({...d,[name]:value}));

  return <main className="min-h-screen bg-[#151b2c] text-[#f4e8d1] [word-break:keep-all]">
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <Link to="/" className="inline-flex min-h-11 items-center text-[#e6be7c] underline">아르카디아로 돌아가기</Link>
      <header className="border-b border-[#82735a] pb-5"><h1 className="font-serif text-4xl">특성 관리</h1><p className="mt-2">특성을 추가하거나 수정하고, 쓰지 않을 특성은 삭제하세요. 변경은 새로 만드는 방에만 적용돼요.</p></header>
      {error && <p role="alert" className="text-[#ffb9ad]">{error}</p>}{message && <p role="status" className="text-[#e6be7c]">{message}</p>}
      {!key ? <form onSubmit={e => {e.preventDefault(); void run('open');}} className="grid max-w-sm gap-3"><label>관리자 비밀번호<input className={input} type="password" autoComplete="current-password" required value={secret} onChange={e => setSecret(e.target.value)}/></label><button className={button} disabled={busy}>관리 열기</button></form> : <div className="grid gap-6 md:grid-cols-[1fr_1.5fr]">
        <section className="space-y-3"><h2 className="font-serif text-2xl">특성 목록</h2><button type="button" className={button} disabled={busy} onClick={() => select()}>새 특성 작성</button><label className="block">이름 검색<input type="search" className={input} value={query} onChange={e => setQuery(e.target.value)}/></label><ul className="max-h-96 overflow-y-auto border-y border-[#82735a]">{catalog.map((t,i) => t && t.name.toLowerCase().includes(query.trim().toLowerCase()) ? <li key={i}><button type="button" disabled={busy} aria-pressed={id === i} className="w-full border-b border-[#82735a]/50 p-3 text-left hover:bg-[#333d55] aria-pressed:bg-[#333d55]" onClick={() => select(i,t)}>{t.name} <span className="text-sm text-[#e6be7c]">{t.positive ? '긍정' : '부정'}</span></button></li> : null)}</ul>{!catalog.some(t => t?.name.toLowerCase().includes(query.trim().toLowerCase())) && <p>검색 결과가 없어요.</p>}</section>
        <form onSubmit={e => {e.preventDefault(); void run('save');}} className="grid gap-4 border border-[#82735a] bg-[#222a40] p-5">
          <h2 className="font-serif text-2xl">{id === undefined ? '새 특성' : '특성 수정'}</h2>
          {id !== undefined && catalog[id] && (() => {const t = traitTiers[traitTier(catalog[id]!)]; return <p className="text-sm">저장된 주사위 구간: {t.min}–{t.max} · {t.label}</p>;})()}
          <p className="text-sm">주사위 구간은 특성 종류와 보정 수치에 따라 자동으로 정해져요.</p>
          {id === undefined && <label>종류<select className={input} value={draft.kind} onChange={e => change('kind',e.target.value)}><option value="passive">상시 보정</option><option value="skill">공격 스킬</option></select></label>}
          <label>이름<input className={input} required maxLength={40} value={draft.name} onChange={e => change('name',e.target.value)}/></label>
          <label>설명<textarea className={input} required rows={3} maxLength={450} value={draft.description} onChange={e => change('description',e.target.value)}/></label>
          {draft.kind === 'passive' && <><p className="text-sm">양수는 긍정, 음수는 부정이에요. 매력 보정은 호감도 획득률에 적용돼요.</p><div className="grid grid-cols-2 gap-3"><label>보정 대상<select className={input} value={draft.stat} onChange={e => change('stat',Number(e.target.value))}>{stats.map((s,i) => <option value={i} key={s}>{s}</option>)}</select></label><label>보정 수치<input className={input} type="number" required min={-20} max={20} value={draft.modifier} onChange={e => change('modifier',Number(e.target.value))}/></label><label>추가 보정 대상<select className={input} value={draft.secondaryStat} onChange={e => change('secondaryStat',Number(e.target.value))}><option value={-1}>없음</option>{stats.map((s,i) => <option value={i} key={s}>{s}</option>)}</select></label>{draft.secondaryStat >= 0 && <label>추가 보정 수치<input className={input} type="number" required min={-20} max={20} value={draft.secondaryModifier} onChange={e => change('secondaryModifier',Number(e.target.value))}/></label>}</div></>}
          {draft.kind === 'skill' && <><label>기본 피해<input className={input} type="number" required min={1} max={30} value={draft.damage} onChange={e => change('damage',Number(e.target.value))}/></label><label>추가 효과<select className={input} value={draft.effect} onChange={e => change('effect',e.target.value)}>{Object.entries(effects).map(([e,label]) => <option key={e} value={e}>{label}</option>)}</select></label></>}
          {!['passive','skill'].includes(draft.kind) && <p className="text-sm">봉인 등 고유 규칙은 유지하고 이름과 설명을 바꿀 수 있어요.</p>}
          <div className="flex flex-wrap gap-3"><button className={button} disabled={busy}>{id === undefined ? '특성 추가' : '변경 저장'}</button>{id !== undefined && !confirm && <button type="button" className={button+' text-[#ffb9ad]'} disabled={busy} onClick={() => setConfirm(true)}>특성 삭제</button>}</div>
          {confirm && <div className="space-y-2 border border-[#a38c65] p-3"><p>이 특성을 도감과 새 방에서 제외할까요?</p><button type="button" className={button+' mr-2'} disabled={busy} onClick={() => setConfirm(false)}>취소</button><button type="button" className={button+' text-[#ffb9ad]'} disabled={busy} onClick={() => void run('delete')}>삭제하기</button></div>}
        </form>
      </div>}
    </div>
  </main>;
}
