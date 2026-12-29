import { useState } from 'react';
import { BookOpen, FileText, MessagesSquare, Scale } from 'lucide-react';
import type { Board } from '../arcadia';
import { chapterNumber, chapterScene, NOTE_LENGTH, SCENE_MINUTES, type CampaignView } from '../campaign/types';

const btn = 'min-h-11 border border-[#a38c65] px-3 py-2 text-left hover:bg-[#493442] disabled:opacity-60';

export function SceneDeliberation({campaign, players, me, busy, vote, post}: {
  campaign:CampaignView;players:Board['players'];me:number;busy:boolean;
  vote:(offer:number)=>void;post:(text:string)=>Promise<boolean>;
}) {
  const [draft,setDraft] = useState('');
  const [postFailed,setPostFailed] = useState(false);
  const council = campaign.phase === 'council';
  const remaining = campaign.noteLimit-campaign.remarks.filter(note=>note.seat === me).length;
  return <section aria-labelledby="council-title" className="campaign-page arcadia-panel space-y-4 border p-4 sm:p-5">
    <div className="space-y-2">
      <h2 id="council-title" className="flex items-center gap-2 text-xl text-[#f5d49c]"><Scale size={20} aria-hidden="true"/>장면 회의</h2>
      <p className="campaign-prose">{campaign.scene?.question}</p>
      <details className="text-sm text-[#e4d1bb]">
        <summary className="min-h-11 cursor-pointer py-2 underline underline-offset-4">3인 진행 안내 · 장면당 약 {SCENE_MINUTES.join('~')}분</summary>
        <ol className="space-y-1 border-l border-[#a38c65] pl-3">
          <li>5~7분 · 장면과 조연의 말을 읽고, 서로 무엇을 먼저 확인할지 말해요.</li>
          <li>12~14분 · 한 명씩 행동을 판정하고, 나온 사실과 밝혀지지 않은 점을 함께 비교해요.</li>
          <li>8~9분 · 누가 무엇을 잃거나 얻게 되는지 토론한 뒤 각자 후속 조치를 골라요.</li>
        </ol>
        <p className="mt-2 text-sm">권장 시간이에요. 기다리지 않고 진행할 수 있어요.</p>
      </details>
    </div>
    {council ? <div className="space-y-3 border-t border-[#8d714d] pt-3">
      <p role="status" className="text-[#f5d49c]">{campaign.voted ? '내 선택을 기록했어요. ' : ''}참가자 {campaign.voteCount}/3명 선택</p>
      <p className="text-sm text-[#e4d1bb]">세 사람의 선택을 모두 받으면 다수 의견으로 진행해요. 세 선택이 모두 다르면 아래 마지막 조치를 따라가요.</p>
      <div className="grid gap-2 sm:grid-cols-3" aria-label="후속 조치">
        {campaign.offers.map(offer=><button key={offer.id} type="button" className={`${btn} grid content-start gap-1 bg-[#201924]`} disabled={busy || campaign.voted || !!offer.locked} onClick={()=>vote(offer.id)}>
          <strong>{offer.label}</strong><span className="text-sm text-[#e4d1bb]">{offer.effect}</span>{offer.locked && <span className="text-sm text-[#ffb9ad]">{offer.locked}</span>}
        </button>)}
      </div>
    </div> : <p className="text-sm text-[#e4d1bb]">아래에 의견을 남길 수 있어요. 세 사람이 모두 행동하면 후속 조치를 선택해요.</p>}
    <section aria-labelledby="remarks-title" className="space-y-2 border-t border-[#8d714d] pt-3">
      <h3 id="remarks-title" className="flex items-center gap-2 text-[#f5d49c]"><MessagesSquare size={18} aria-hidden="true"/>공개 의견</h3>
      {campaign.remarks.length ? <ol className="space-y-1" aria-live="polite">{campaign.remarks.map(({seat,text},i)=><li key={i} className="campaign-prose border-l border-[#987747] py-1 pl-3"><strong className="mr-2 text-[#f5d49c] [overflow-wrap:anywhere]">{players[seat].name}</strong><span className="[overflow-wrap:anywhere]">{text}</span></li>)}</ol> : <p className="text-sm text-[#e4d1bb]">아직 의견이 없어요.</p>}
      {remaining > 0 && <form className="grid gap-2" onSubmit={async e=>{
        e.preventDefault();
        const opinion = draft.trim();
        if (!opinion) return;
        const saved = await post(opinion);
        setPostFailed(!saved);
        if (saved) setDraft('');
      }}>
        <label className="grid gap-1 text-sm">내 의견<textarea name="scene-remark" autoComplete="off" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={NOTE_LENGTH} rows={2} className="rounded-none border border-[#a38c65] bg-[#17131c] p-2 text-[#f4e8d1]" aria-describedby="scene-remark-help"/></label>
        {postFailed && <p role="alert" className="text-sm text-[#ffb9ad]">의견을 남기지 못했어요. 다시 시도해 주세요.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2"><p id="scene-remark-help" className="text-sm text-[#e4d1bb]">방 전체에 공개돼요. 밀명은 쓰지 마세요. · {remaining}회 남음</p><button className={btn} disabled={busy || !draft.trim()}>의견 남기기</button></div>
      </form>}
    </section>
  </section>;
}

export function CampaignClues({campaign}: {campaign:CampaignView}) {
  const scene = campaign.scene;
  return <div className="campaign-page space-y-5">
    {scene && <div className="space-y-3">
      <p className="campaign-prose">{scene.objective}</p>
      <div className="border-l-2 border-[#a38c65] bg-[#191621] p-3">
        <h3 className="flex items-center gap-2 text-[#f5d49c]"><BookOpen size={16} aria-hidden="true"/>지역·세력 설정</h3>
        <p className="campaign-prose mt-1">{scene.lore}</p>
      </div>
      <div>
        <h3 className="mb-2 text-[#f5d49c]">등장인물의 말</h3>
        <ul className="grid gap-2 sm:grid-cols-2">{scene.cast.map(person=><li key={person.name} className="border border-[#725941] bg-[#211923] p-3">
          <p className="text-[#f5d49c]">{person.name} <span className="text-sm text-[#e4d1bb]">· {person.role}</span></p>
          <blockquote className="campaign-prose mt-1">“{person.line}”</blockquote>
        </li>)}</ul>
      </div>
      <div><h3 className="mb-1 text-[#f5d49c]">지금 해결할 질문</h3><p className="campaign-prose">{scene.question}</p></div>
    </div>}
    <div className="border-t border-[#8d714d] pt-3">
      <h3 className="text-[#f5d49c]">협조를 약속한 인물·세력</h3>
      {campaign.contacts.length ? <ul className="mt-2 flex flex-wrap gap-2">{campaign.contacts.map(name=><li key={name} className="border border-[#725941] px-2 py-1 text-sm">{name}</li>)}</ul> : <p className="mt-1 text-sm text-[#e4d1bb]">아직 협조를 얻지 못했어요. 장면 회의에서 후속 조치를 정하면 이곳에 남아요.</p>}
    </div>
    <div className="border-t border-[#8d714d] pt-3">
      <h3 className="flex items-center gap-2 text-[#f5d49c]"><FileText size={16} aria-hidden="true"/>확보한 증거 {campaign.clues.length}건</h3>
      {campaign.clues.length ? <ol aria-label="최근 확보한 증거부터" className="mt-2 grid gap-2 sm:grid-cols-2">{[...campaign.clues].reverse().map(clue=><li key={clue.id} className="campaign-record border-l border-[#987747] bg-[#201924] px-3 py-2"><strong className="text-[#f5d49c]">{clue.title}</strong><p className="campaign-prose text-sm text-[#e4d1bb]">{clue.detail}</p></li>)}</ol> : <p className="mt-1 text-sm text-[#e4d1bb]">아직 확보한 증거가 없어요. 조사 행동에 성공하면 세 사람의 단서 화면에 기록돼요.</p>}
    </div>
  </div>;
}

export function CampaignArchive({campaign,players}: {campaign:CampaignView;players:Board['players']}) {
  if (!campaign.decisions.length) return null;
  return <section aria-labelledby="campaign-archive" className="arcadia-panel space-y-2 border p-4">
    <h2 id="campaign-archive" className="text-xl text-[#f5d49c]">지난 장면과 결정</h2>
    <ol className="space-y-2">{[...campaign.decisions].reverse().map(d=><li key={d.round} className="campaign-record"><details className="border border-[#725941] bg-[#201924] px-3">
      <summary className="min-h-11 cursor-pointer py-2.5 text-[#f5d49c]">{chapterNumber(d.round)}장 {chapterScene(d.round)}번째 장면 · {d.title}</summary>
      <div className="space-y-2 pb-3"><p>{d.label}</p><p className="campaign-prose text-sm text-[#e4d1bb]">{d.detail}</p><p className="text-sm text-[#e4d1bb]">선택 순서별 득표: {d.votes.join(' / ')}</p>
        {!!d.remarks.length && <ul className="space-y-1 border-l border-[#987747] pl-3 text-sm [overflow-wrap:anywhere]" aria-label="당시 공개 의견">{d.remarks.map(({seat,text},i)=><li key={i}><strong className="mr-2 text-[#f5d49c]">{players[seat].name}</strong>{text}</li>)}</ul>}
      </div>
    </details></li>)}</ol>
  </section>;
}
