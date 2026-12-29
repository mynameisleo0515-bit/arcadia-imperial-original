import type { Board } from '../arcadia';
import { destination, eventTitle, storyEvent } from '../story';

export function EventRoutes({board}: {board:Pick<Board,'round'|'story'>}) {
  const event = storyEvent(board);
  const story = board.story;
  if (!event || !story) return null;
  const finished = board.round === 5;
  return <section aria-labelledby="event-routes" className="space-y-3 border border-[#82735a] bg-[#1d273b] p-4">
    <h2 id="event-routes" className="text-xl">{finished ? '지나온 이야기' : board.round === 4 ? '이야기의 결말 분기' : '다음 막의 분기'}</h2>
    {!finished && <>
      <p className="text-sm text-[#d5cbbd]">세 사람의 차례가 끝나면 가장 많이 성공한 분기로 이어져요. 둘 다 성공 횟수가 같으면 1순위가 열려요.</p>
      <ol className="grid gap-2 sm:grid-cols-2" aria-label="분기 우선순위">
        {event.paths.map((path,i) => <li key={path.choice} className="min-w-0 border-l-2 border-[#b3976c] bg-[#171e30] px-3 py-2">
          <span className="text-sm text-[#e6be7c]">{i+1}순위 · 성공 {story.votes[i]}회</span>
          <p>{destination(path)}</p>
        </li>)}
      </ol>
      <p className="text-sm text-[#d5cbbd]">두 분기 모두 성공이 없으면 <strong className="text-[#f4e8d1]">{destination(event.fallback)}</strong>로 이어져요.</p>
    </>}
    {story.events.length > 1 && <ol aria-label="지나온 막" className="flex flex-wrap gap-2 text-sm text-[#e6be7c]">
      {story.events.map((id,i) => <li key={id} aria-current={!finished && i+1 === board.round ? 'step' : undefined} className="border border-[#82735a] px-2 py-1">{i+1}막 · {eventTitle(id)}</li>)}
    </ol>}
  </section>;
}
