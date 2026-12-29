import { actions, type Board } from './arcadia';
import { goldervilleEvents, type GoldervilleEventId } from './story-golderville';

type LegacyEventId = 'seal' | 'archive' | 'ball' | 'pursuit' | 'vault' | 'witness' | 'passage' | 'tribunal' | 'crossing' | 'standoff';
type EventId = LegacyEventId | GoldervilleEventId;
type PathIndex = 0 | 1;
type Choice = {choice:number; label:string};
type Outcome = {label:string; detail:string; next?:EventId; ending?:string};
type Path = Choice & Outcome;
export type StoryEvent = {
  title:string; art:'library'|'hall'|'archive'|'gate'|'academy'|'factory'|'port'|'market'; description:string; objective:string;
  location?:string; cast?:readonly {name:string; role:string; direction:string}[];
  paths:readonly [Path,Path]; fallback:Outcome; extra:Choice;
};
type Decision = {selected:PathIndex|null; votes:[number,number]};
export type StoryState = {events:EventId[]; decisions:Decision[]; votes:[number,number]};
type Context = Pick<Board,'round'|'story'>;

const events: Record<EventId,StoryEvent> = {
  ...goldervilleEvents,
  seal: {
    title:'봉인된 장서관', art:'library', description:'입학식의 마지막 종이 멎자 장서관의 봉인이 빛나요. 문양 옆에는 수문장이 지키는 초대장 봉투가 놓여 있어요.',
    objective:'황실 원본을 찾을 첫 단서를 확보하세요.',
    paths:[
      {choice:5,label:'봉인 문양 해독하기',detail:'봉인에서 기록실의 숨은 표식을 읽어 냈어요.',next:'archive'},
      {choice:6,label:'수문장에게 초대장 받기',detail:'수문장이 가면무도회 초대장을 건넸어요.',next:'ball'},
    ],
    fallback:{label:'경비에게 발각',detail:'기록실 표식도 초대장도 얻지 못했어요. 발소리를 들은 경비가 뒤쫓아 와요.',next:'pursuit'},
    extra:{choice:2,label:'책장 뒤에서 망보기'},
  },
  archive: {
    title:'황실 기록실 잠입', art:'archive', description:'봉인에서 읽어 낸 표식이 황실 기록실의 입구를 열어요. 목록 한쪽에는 지워진 보관 번호가, 창가에는 전령의 서신이 남아 있어요.',
    objective:'원본의 보관 장소를 찾거나 서신을 남긴 전령을 만나세요.',
    paths:[
      {choice:5,label:'지워진 번호 복원하기',detail:'목록에서 원본을 옮긴 금고의 번호를 알아냈어요.',next:'vault'},
      {choice:1,label:'전령의 서신 찾기',detail:'서신에 전령이 기다리는 장소가 적혀 있었어요.',next:'witness'},
    ],
    fallback:{label:'기록실 문이 닫힘',detail:'복도에서 잠금쇠가 내려왔어요. 벽 뒤의 좁은 통로만 열려 있어요.',next:'passage'},
    extra:{choice:3,label:'흩어진 장부 정리하기'},
  },
  ball: {
    title:'가면무도회 잠입', art:'hall', description:'초대장을 보이자 황금 회랑의 문이 열려요. 가면을 쓴 전령이 기둥 곁에 서 있고, 한 손님은 금고 열쇠를 품고 있어요.',
    objective:'전령의 증언을 얻거나 금고 열쇠의 행방을 알아내세요.',
    paths:[
      {choice:6,label:'가면 쓴 전령과 이야기하기',detail:'전령이 음악이 닿지 않는 곳에서 증언하기로 했어요.',next:'witness'},
      {choice:4,label:'열쇠를 가진 손님 따라가기',detail:'열쇠를 가진 손님이 회랑 뒤 금고로 향했어요.',next:'vault'},
    ],
    fallback:{label:'초대장 신분이 들통남',detail:'초대장을 빌린 사실이 들켰어요. 무도회 뒤편의 통로로 물러났어요.',next:'passage'},
    extra:{choice:3,label:'무도회 소문 듣기'},
  },
  pursuit: {
    title:'경비의 추적', art:'gate', description:'아카데미 외벽을 따라 경비의 등불이 다가와요. 닫혀 가는 벽문 옆으로는 전령의 마차가 보이고, 아래에는 좁은 배수로가 나 있어요.',
    objective:'경비의 시야에서 벗어날 길을 확보하세요.',
    paths:[
      {choice:4,label:'배수로 입구로 빠져나가기',detail:'등불이 돌아선 사이 배수로 입구를 찾았어요.',next:'passage'},
      {choice:6,label:'전령에게 엄호 부탁하기',detail:'전령의 마차가 멈췄어요. 전령이 자신이 본 일을 알려 주려 해요.',next:'witness'},
    ],
    fallback:{label:'금고로 끌려감',detail:'붙잡힌 참가자들은 경비의 감시 아래 금고로 향했어요. 경비도 원본의 정체를 확인하려 해요.',next:'vault'},
    extra:{choice:2,label:'등불 사이의 빈틈 기다리기'},
  },
  vault: {
    title:'왕관 금고', art:'library', description:'철제 문 뒤로 왕관 인장이 찍힌 문서함이 보여요. 문서함 아래에는 증거를 공개할 종과 지상으로 향하는 비상 계단이 있어요.',
    objective:'문서함의 증거를 공개하거나 지상으로 나갈 길을 확보하세요.',
    paths:[
      {choice:5,label:'원본의 이중 인장 확인하기',detail:'인장이 두 번 찍힌 증거를 확보했어요. 황실이 공개 심문을 열어요.',next:'tribunal'},
      {choice:0,label:'비상 계단의 빗장 들어 올리기',detail:'금고에서 성문 바깥으로 이어지는 계단을 열었어요.',next:'crossing'},
    ],
    fallback:{label:'금고에 봉쇄령',detail:'금고가 봉쇄됐어요. 문 밖에서 경비대와 마주쳐요.',next:'standoff'},
    extra:{choice:2,label:'금고 입구 지키기'},
  },
  witness: {
    title:'전령의 증언', art:'hall', description:'전령은 회랑 끝에서 위조된 인장을 봤다고 말해요. 증언을 공개할 심문석과, 그를 밖으로 빼낼 마차가 모두 가까워요.',
    objective:'전령이 공개 증언을 하게 돕거나 그를 성문 밖으로 안내하세요.',
    paths:[
      {choice:6,label:'공개 증언을 부탁하기',detail:'전령이 사람들 앞에서 본 일을 말하기로 했어요.',next:'tribunal'},
      {choice:4,label:'전령을 마차로 안내하기',detail:'전령을 태운 마차가 성문으로 향했어요.',next:'crossing'},
    ],
    fallback:{label:'전령이 자취를 감춤',detail:'증언도 마차도 확보하지 못했어요. 빈 회랑에 경비대가 모여들어요.',next:'standoff'},
    extra:{choice:3,label:'전령의 말 받아 적기'},
  },
  passage: {
    title:'월광 지하통로', art:'archive', description:'벽 사이로 들어온 달빛이 두 출구를 비춰요. 한쪽은 성문 바깥으로, 다른 한쪽은 심문석 아래로 이어져요.',
    objective:'지도와 벽면 표식을 살펴 어느 출구를 열지 정하세요.',
    paths:[
      {choice:4,label:'바깥으로 통하는 사다리 오르기',detail:'사다리가 성문 바깥 초소로 이어졌어요.',next:'crossing'},
      {choice:5,label:'심문석 아래의 문양 해독하기',detail:'문양의 봉인이 풀렸어요. 황실 심문장 안쪽으로 들어가요.',next:'tribunal'},
    ],
    fallback:{label:'통로가 막힘',detail:'두 출구가 모두 막혔어요. 되돌아 나온 자리에서 경비대와 마주쳐요.',next:'standoff'},
    extra:{choice:2,label:'무너진 기둥 받치기'},
  },
  tribunal: {
    title:'황실 공개 심문', art:'hall', description:'회랑의 등불이 모두 켜지고 심문석 앞에 사람들이 모여요. 인장과 전령의 말 가운데 무엇을 믿을지 마지막으로 다퉈요.',
    objective:'공개 기록에 무엇을 남길지 마지막으로 결정하세요.',
    paths:[
      {choice:5,label:'인장의 흔적 대조하기',ending:'인장 조사',detail:'인장의 차이가 공개 기록에 남았어요. 심문석은 새 증거를 봉인해 보관해요.'},
      {choice:6,label:'증언을 공개 기록에 올리기',ending:'증언 채택',detail:'전령의 말이 공개 기록에 남았어요. 회랑에 모인 사람들이 그 말을 들었어요.'},
    ],
    fallback:{label:'증거 보류',detail:'인장도 증언도 입증되지 않았어요. 심문은 결론을 내리지 못한 채 닫혔어요.'},
    extra:{choice:3,label:'심문관의 질문에 답하기'},
  },
  crossing: {
    title:'새벽의 성문', art:'gate', description:'성문이 열리기 직전, 마차와 통행 명부가 나란히 멈춰 있어요. 안개가 걷히기 전에 마지막 선택을 해야 해요.',
    objective:'통행 허가를 얻거나 바깥 초소로 나갈 길을 확보하세요.',
    paths:[
      {choice:6,label:'수문장에게 통행 허가 받기',ending:'정문 통과',detail:'수문장이 새벽 명부에 허가를 남겼어요. 정문이 열리며 소동이 끝나요.'},
      {choice:4,label:'바깥 초소의 우회로 확인하기',ending:'초소 우회',detail:'초소 뒤 우회로가 확인됐어요. 정문이 닫히기 전에 마지막 일행이 길을 빠져나가요.'},
    ],
    fallback:{label:'성문 폐쇄',detail:'통행 허가도 우회로도 확보하지 못했어요. 새벽 성문이 닫히며 소동이 끝나요.'},
    extra:{choice:2,label:'초소를 지켜보기'},
  },
  standoff: {
    title:'경비대와의 대치', art:'gate', description:'경비대가 뜰을 둘러쌌어요. 대장은 손을 들어 모두를 멈춰 세우고, 기록 검토와 무사 통과 중 무엇을 요구할지 물어요.',
    objective:'대치를 어떻게 끝낼지 마지막 합의를 이끌어 내세요.',
    paths:[
      {choice:5,label:'기록 검토를 요구하기',ending:'기록 봉인',detail:'경비대가 기록 검토를 받아들였어요. 뜰에는 봉인된 증거 목록이 남아요.'},
      {choice:6,label:'무사 통과를 협상하기',ending:'평화로운 통과',detail:'대장이 한 걸음 물러서며 통과를 허락했어요. 뜰의 대치는 조용히 풀려요.'},
    ],
    fallback:{label:'황실 경비의 개입',detail:'어느 합의도 성사되지 않았어요. 경비대가 뜰을 비우고 오늘의 소동을 끝냈어요.'},
    extra:{choice:3,label:'경비대장의 질문에 답하기'},
  },
};

export const newStory = ():StoryState => ({events:['artifact'],decisions:[],votes:[0,0]});
export const campaignTitle = (story?:StoryState) => story?.events[0] === 'artifact' ? '골더빌름의 사라진 화물' : undefined;
export const favorLabel = (story?:StoryState) => campaignTitle(story) ? '설득 호감도' : '수문장 호감도';
export const storyEvent = ({round,story}:Context) => story && events[story.events[Math.min(round,4)-1]];
export const eventTitle = (id:EventId) => events[id].title;
export const outcomeFor = (event:StoryEvent, selected:PathIndex|null) => selected === null ? event.fallback : event.paths[selected];
export const destination = (outcome:Outcome) => outcome.next ? eventTitle(outcome.next) : outcome.ending ?? outcome.label;
export const decisionReason = ({selected,votes}:Decision) => selected === null ? '성공한 분기 없음' : votes[0] === votes[1] ? `동률 ${votes[0]} 대 ${votes[1]} · 우선 분기 적용` : `성공 ${votes[selected]}회 · 가장 많은 성공`;
export function availableActions(board:Context): (Choice & {path?:PathIndex; effect?:string})[] {
  const event = storyEvent(board);
  return event ? [
    {...event.paths[0], path:0, effect:destination(event.paths[0])},
    {...event.paths[1], path:1, effect:destination(event.paths[1])},
    event.extra,
  ] : actions.map((label,choice)=>({label,choice}));
}

export function concludeEvent(story:StoryState,round:number) {
  const event = storyEvent({story,round});
  if (!event) return null;
  const votes = story.votes;
  const selected = votes[0] === 0 && votes[1] === 0 ? null : votes[0] >= votes[1] ? 0 : 1;
  const decision = {selected,votes} satisfies Decision;
  const outcome = outcomeFor(event,selected);
  story.decisions.push(decision);
  if (outcome.next) story.events.push(outcome.next);
  story.votes = [0,0];
  return {decision,outcome};
}
