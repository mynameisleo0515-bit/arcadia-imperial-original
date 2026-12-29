import { BookOpen, Dices, HeartPulse, ScrollText, Shield, Sparkles, Swords, Trophy } from 'lucide-react';
import { Link } from 'react-router';
import { isFinished, maxHp, scenes, type Board } from '../arcadia';
import { CHAPTER_NAMES, chapterNumber, chapterScene, LONG_LENGTH, LONG_TITLE } from '../campaign/types';
import { campaignTitle, decisionReason, destination, outcomeFor, storyEvent } from '../story';
import { maxMp } from '../traits';
import './play-stage.css';

const chapters = [
  ['library','입학식의 종소리가 멎자, 봉인된 장서관 안쪽에서 희미한 빛이 새어 나와요. 금빛 문양 아래, 첫 단서가 숨어 있어요.'],
  ['hall','황금 회랑에 가면무도회의 음악이 울려요. 샹들리에 아래로 가면들이 스쳐 가고, 속삭임은 춤추는 발소리에 묻혀요.'],
  ['archive','달빛이 희미해지자 황실 기록실의 그림자가 길어져요. 책상 위에는 펼쳐진 기록과 아직 마르지 않은 잉크가 남아 있어요.'],
  ['gate','새벽빛이 아르카디아 성문 너머로 번져요. 수문장이 안개 속에서 길을 살피고, 황실 원본의 행방이 곧 드러나요.'],
  ['gate','성문 위로 해가 떠올라요. 사건 기록을 따라 네 장의 이야기와 황실 원본의 행방을 되짚어 보세요.'],
] as const;

const shortcuts = [
  {id:'character-status',label:'내 상태',Icon:Shield},
  {id:'combat-overview',label:'전투 현황',Icon:Swords},
  {id:'play-actions',label:'행동 판정',Icon:Dices},
  {id:'story-details',label:'사건 단서',Icon:BookOpen},
  {id:'event-log',label:'사건 기록',Icon:ScrollText},
] as const;
export type PlaySection = typeof shortcuts[number]['id'];
export function playSection(hash:string):PlaySection {
  return shortcuts.find(item=>`#${item.id}` === hash)?.id ?? 'play-actions';
}

export function PlayDock({active,finished}: {active:PlaySection;finished:boolean}) {
  return <div id="play-dock" className="play-dock">
    <nav className="play-orbit" aria-label="게임 바로가기">
      {shortcuts.map(({id,label,Icon})=><Link key={id} to={{hash:`#${id}`}} aria-current={active === id ? 'page' : undefined} className={id === 'play-actions' ? 'play-orbit-primary' : undefined}><span><Icon aria-hidden="true"/></span><strong>{finished && id === 'play-actions' ? '승리 결과' : label}</strong></Link>)}
    </nav>
  </div>;
}

export function ChapterStage({board,gmStatus,retry}: {board:Board;gmStatus:Board['gmStatus'];retry:()=>void}) {
  const {round,story} = board;
  const long = board.campaign;
  const campaign = long ? LONG_TITLE : campaignTitle(story);
  const player = board.players[board.me];
  const [legacyArt,legacyDescription] = chapters[round-1] ?? chapters[0];
  const finished = isFinished(board);
  const event = long?.scene ?? storyEvent(board);
  const resolvedRound = round-1;
  const lastEvent = storyEvent({round:resolvedRound,story});
  const decision = story?.decisions[resolvedRound-1];
  const outcome = lastEvent && decision ? outcomeFor(lastEvent,decision.selected) : null;
  const lastDecision = long?.decisions.at(-1);
  const title = finished ? (long ? lastDecision?.label ?? '이야기의 끝' : event ? `${event.title} — ${outcome ? destination(outcome) : '이야기의 끝'}` : '황실 원본의 행방') : event?.title ?? scenes[round-1];
  const narration = !finished ? board.gmScenes?.[round] : undefined;
  return <section id="play-stage" aria-labelledby="scene-title" className={`play-stage chapter-stage${long ? ' campaign-stage' : ''}`} data-art={event?.art ?? (long && finished ? 'hall' : legacyArt)}>
    <div className="play-stage-inner">
      <div className="play-stage-top">
        <Link to={{hash:'#character-status'}} className="play-identity"><span className="play-crest"><Shield size={30} aria-hidden="true"/></span><span><strong>{player.name}</strong><small>레벨 {player.level}{player.identity && ` · ${player.identity.origin} 출신`}</small></span></Link>
        <ul className="play-resources" aria-label="내 전투 자원">
          <li><HeartPulse aria-hidden="true"/><span>HP {player.hp}/{maxHp}</span></li>
          <li><Sparkles aria-hidden="true"/><span>MP {player.mp}/{maxMp}</span></li>
          {!board.missionRules && <li><Trophy aria-hidden="true"/><span>승점 {player.score}</span></li>}
        </ul>
      </div>
      <p className="play-turn" role="status">{finished ? '이야기 완료' : long?.phase === 'council' ? `장면 회의 · ${long.voteCount}/3명 선택` : board.turn === board.me ? (player.points ? '성장 점수를 먼저 배분하세요' : '내 차례 · 행동을 선택하세요') : `${board.players[board.turn]?.name ?? '다른 참가자'}의 차례`}</p>
      <div className="play-scene-card" aria-live="polite" aria-atomic="true">
        <div className="play-scene-art" aria-hidden="true"/>
        <div className="play-scene-heading">
          <p className="chapter-stage-label">{campaign ?? '아르카디아: 황실 원본'} · {finished ? '결말' : long ? `${chapterNumber(round)}장 · ${chapterScene(round)}/3번째 장면` : `${round}${event ? '막' : '장'} / 4`}</p>
          {long && !finished && <p className="play-location">{CHAPTER_NAMES[chapterNumber(round)-1]} · 전체 {round}/{LONG_LENGTH}</p>}
          <h1 id="scene-title">{title}</h1>
          {event?.location && <p className="play-location">{event.location}</p>}
        </div>
      </div>
      <div className="play-stage-bottom">
        <div className="play-narration"><Sparkles aria-hidden="true"/><div><p>{finished && lastDecision ? lastDecision.detail : finished && outcome ? outcome.detail : event?.description ?? legacyDescription}</p>
          {!finished && <div className="play-gm"><p role="status"><strong>AI GM</strong> {narration ?? (gmStatus === 'failed' ? '장면을 만들지 못했어요. 기본 이야기로 계속 진행할 수 있어요.' : '장면을 쓰는 중이에요…')}</p>
          {!narration && gmStatus === 'failed' && <button type="button" onClick={retry}>GM 장면 다시 시도</button>}</div>}
        </div></div>
      </div>
    </div>
    {(event || outcome || lastDecision) && <div className="play-brief">
      {event && !finished && <p><strong>{long ? '이번 장면 목표' : '이번 막 목표'}</strong> · {event.objective}</p>}
      {event?.cast && !finished && <ul aria-label="등장인물">{event.cast.map(({name,role}) => <li key={name}><strong>{name}</strong> · {role}</li>)}</ul>}
      {outcome && decision && <p>{finished ? `결말 조건 · ${decisionReason(decision)}` : `이전 막 분기 · ${outcome.detail} (${decisionReason(decision)})`}</p>}
      {long && lastDecision && !finished && <p className="campaign-prose"><strong>이전 장면 · {lastDecision.label}</strong><br/>{lastDecision.detail}</p>}
    </div>}
  </section>;
}
