import { actions, actionStat, charmIndex, scenes, skillCost, type Board, type Player } from '../src/arcadia';
import { availableActions, outcomeFor, storyEvent } from '../src/story';
import { charmLocked, traitBonus, type Trait } from '../src/traits';
import type { Bindings } from './lib';

type Catalog = (Trait|undefined)[];
type Turn = { action:'roll'; choice:number } | { action:'attack'; skill:number; target:number };

async function complete(env:Bindings, instruction:string, data:object, label:string) {
  if (!env.BAZE_API_BASE || !env.BAZE_API_KEY) return null;
  try {
    const response = await fetch(`${env.BAZE_API_BASE.replace(/\/+$/,'')}/chat/completions/`, {
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(9_000),
      headers:{authorization:`Bearer ${env.BAZE_API_KEY}`,'content-type':'application/json'},
      body:JSON.stringify({model:'gpt-6-luna',reasoning_effort:'low',messages:[{role:'system',content:instruction},{role:'user',content:JSON.stringify(data)}]}),
    });
    if (!response.ok) {
      console.warn('arcadia AI',label,response.status);
      return null;
    }
    const result = await response.json<{choices?:{message?:{content?:unknown}}[]}>();
    const text = result.choices?.[0]?.message?.content;
    return typeof text === 'string' ? text.trim() : null;
  } catch {
    console.warn('arcadia AI',label,'request failed');
    return null;
  }
}

const checkBonus = (p:Player,choice:number,catalog:Catalog) => {
  const stat = actionStat(choice);
  return (stat === null ? 0 : p.stats[stat]-6)+traitBonus(p.traits,stat,catalog);
};

export function trainBot(p:Player,catalog:Catalog) {
  if (!p.points) return;
  const candidates = [0,2,3,4,5];
  if (!charmLocked(p.traits,catalog)) candidates.push(charmIndex);
  const weakest = candidates.reduce((a,b)=>p.stats[a] <= p.stats[b] ? a : b);
  p.stats[weakest] += p.points;
  p.points = 0;
}

export async function chooseBotTurn(env:Bindings,room:Pick<Board,'players'|'round'|'turn'|'story'|'missionRules'>,catalog:Catalog, useModel:boolean) {
  const p = room.players[room.turn];
  const options: {turn:Turn; label:string; bonus?:number; damage?:number; targetHp?:number; effect?:string}[] = availableActions(room).map(({label,choice,effect})=>({turn:{action:'roll',choice},label,effect,bonus:checkBonus(p,choice,catalog)}));
  const fallback = options.reduce((best, item) => (item.bonus ?? -Infinity) > (best.bonus ?? -Infinity) ? item : best).turn;
  if (!useModel) return fallback;
  if (p.mp >= skillCost) for (const skill of p.traits) {
    const t = catalog[skill];
    if (!t?.attack) continue;
    const damage = t.attack.damage;
    room.players.forEach((other,target)=>{
      if (target !== room.turn) options.push({turn:{action:'attack',skill,target},label:`${target+1}번 자리 공격`,damage,targetHp:other.hp});
    });
  }
  const objective = room.missionRules ? '공통 사건의 진행에 유리한 판정 행동이나 상황에 유리한 공격을 고른다.' : '승점 획득 기회와 상대 공격 중 유리한 행동을 고른다.';
  const pick = await complete(env,`너는 게임의 AI 참가자다. 공개 능력과 선택지만 참고한다. ${objective} 주사위는 네가 정하지 않는다. 선택지의 번호만 한 줄에 적고 설명하지 마라.`,{
    chapter:room.round, goal:10+room.round, hp:p.hp, mp:p.mp, score:room.missionRules ? undefined : p.score,
    options:options.map(({turn:_turn,...item},i)=>({number:i+1,...item})),
  },'bot');
  return pick && /^\d{1,2}$/.test(pick) ? options[Number(pick)-1]?.turn ?? fallback : fallback;
}

export async function narrateScene(env:Bindings,room:Pick<Board,'players'|'round'|'log'|'story'>,authoredScene?:object) {
  const recentActions = actions.filter(action=>room.log.slice(-6).some(line=>line.includes(` · ${action}:`)));
  const event = storyEvent(room);
  const previous = storyEvent({...room,round:room.round-1});
  const decision = room.story?.decisions[room.round-2];
  const arrival = previous && decision ? outcomeFor(previous,decision.selected).detail : undefined;
  const text = await complete(env,'아르카디아 판타지 TRPG 진행자다. 주어진 현재 사건과 공개 상황만 한국어 장면 묘사와 조연 대사로 총 2~3문장, 200자 안팎으로 그려라. 현재 장소와 목표를 유지하고, 조연이 지정됐으면 주어진 인물의 역할과 말투를 지켜라. 주인공의 이름이나 과거, 미정인 경지나 성물의 이름, 미공개 증거, 다음 사건이나 결과를 지어내지 마라. 플레이어의 행동을 대신하거나 주사위, 피해, 승점, 승패, 비밀 목표를 정하거나 언급하지 마라. 제목, 목록, 마크다운 없이 평문만 작성해라.',{
    scene:authoredScene ?? (event ? {title:event.title,location:event.location,description:event.description,objective:event.objective,cast:event.cast,arrival} : scenes[room.round-1]),
    recentActions:event || authoredScene ? undefined : recentActions,
    seats:room.players.map((p,i)=>({seat:i+1,hp:p.hp,mp:p.mp})),
  },'gm');
  return text?.replace(/[*_#`]/g,'').replace(/^\s*[-•]\s+/gm,'').trim().slice(0,400) || null;
}
