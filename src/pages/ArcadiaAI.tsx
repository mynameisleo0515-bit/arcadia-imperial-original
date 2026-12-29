import { BookOpen, Bot } from 'lucide-react';
import { scenes, type Board } from '../arcadia';
import { storyEvent } from '../story';
import { chapterNumber, chapterScene } from '../campaign/types';

const panel = 'arcadia-panel space-y-3 border border-[#82735a] bg-[#1d273b] p-4';
const button = 'min-h-11 rounded-sm border border-[#a38c65] px-3 py-2 text-[#f4e8d1] hover:bg-[#333d55] disabled:opacity-55';
type Move = (action:string,detail?:object)=>void;

export function AiLobby({board,busy,move}: {board:Board;busy:boolean;move:Move}) {
  const bots = board.players.flatMap((p,slot)=>p.bot ? [{name:p.name,slot}] : []);
  return <div className="grid gap-3 sm:grid-cols-2">
    <section className={panel} aria-labelledby="ai-seats-title">
      <h2 id="ai-seats-title" className="flex items-center gap-2 text-lg"><Bot size={19} aria-hidden="true" className="text-[#e6be7c]"/>AI 참가자 · {bots.length}명</h2>
      <p className="text-sm leading-relaxed text-[#d5cbbd]">빈자리를 채우고 자기 차례에 행동해요.</p>
      {board.me === 0 && <div className="flex flex-wrap gap-2"><button className={button} type="button" disabled={busy || board.players.length >= 3} onClick={()=>move('add-bot')}>AI 참가자 추가</button>{bots.map(({name,slot})=><button className={button} key={name} type="button" disabled={busy} onClick={()=>move('remove-bot',{slot})}>{name} 빼기</button>)}</div>}
    </section>
    <section className={panel} aria-labelledby="gm-setting-title">
      <h2 id="gm-setting-title" className="flex items-center gap-2 text-lg"><BookOpen size={19} aria-hidden="true" className="text-[#e6be7c]"/>AI GM · 항상 켜짐</h2>
      <p className="text-sm leading-relaxed text-[#d5cbbd]">새 장면을 자동으로 묘사해요. 판정과 승패에는 관여하지 않아요.</p>
    </section>
  </div>;
}

export function GmHistory({board}: {board:Board}) {
  const history = Object.entries(board.gmScenes ?? {});
  if (!history.length) return null;
  return <section className={panel} aria-labelledby="gm-scene-title">
    <h2 id="gm-scene-title" className="flex items-center gap-2 text-xl"><BookOpen size={19} aria-hidden="true" className="text-[#e6be7c]"/>AI GM 장면 기록</h2>
    <ol className="space-y-3">{history.map(([round,story])=>{
      const number = Number(round);
      const title = board.campaign ? board.campaign.decisions[number-1]?.title ?? board.campaign.scene?.title : storyEvent({round:number,story:board.story})?.title ?? scenes[number-1];
      return <li key={round} className="campaign-record"><h3 className="mb-1 text-sm text-[#e6be7c]">{board.campaign ? `${chapterNumber(number)}장 ${chapterScene(number)}번째 장면` : `${round}${board.story ? '막' : '장'}`} · {title}</h3><p className="whitespace-pre-line break-words text-sm leading-relaxed">{story}</p></li>;
    })}</ol>
  </section>;
}
