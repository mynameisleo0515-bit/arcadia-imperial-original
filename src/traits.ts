import { stats } from './arcadia';

const groups = [
  ['괴력','들어올리기 명수','문짝 해결사','씨름부 주장','단련된 악력','마지막 한 번','균형 잡힌 힘','짐꾼의 요령','완력의 달인','가느다란 팔','굳은 어깨','약한 악력','힘 조절 미숙','손목 후유증','뻣뻣한 팔꿈치','무거운 짐 공포','근육통'],
  ['행운아','뜻밖의 횡재','길조의 부적','동전의 미소','운 좋은 망설임','막판의 기적','우연한 발견','별의 인도','숨은 네잎클로버','불운','깨진 거울','뒤집힌 동전','까마귀의 징조','엇갈린 우연','새벽의 악운','빈 상자 징크스','찢긴 부적'],
  ['강골','긴 호흡','야간 근무 체질','철인','피로를 모르는 발','새벽형 체질','단련된 폐','회복력','뿌리 깊은 인내','병약','얕은 호흡','야간 피로','체력 저하','무거운 다리','새벽 탈진','잔병치레','휴식 부족'],
  ['강철 의지','차분한 첫인사','소음 차단','냉정한 판단','흔들리지 않는 눈','최후의 결심','감정 정리','호흡 명상','결단의 순간','예민함','낯가림','군중 불안','의심 과잉','집중력 기복','결말 공포','압박 민감','수면 부족'],
  ['고양이 걸음','재빠른 첫발','무도회의 발놀림','그림자 보행','가벼운 몸','새벽 질주','균형 감각','순간 반응','굼뜬 발','느린 출발','좁은 발걸음','어설픈 착지','뒤늦은 반응','휘청이는 발','급회전 미숙','요란한 발소리'],
  ['명석함','빠른 독해','문서 감별','암호 연구생','추론의 고리','새벽의 통찰','기억 궁전','단서 연결','건망증','초반 혼란','글씨 오독','복잡한 암호 기피','논리 비약','새벽의 멍함','엇갈린 기억','성급한 결론'],
];
const strengths = [1, 2, 2, 2, 1, 2, 1, 1, 1];

export type Trait = {name:string; stat:number; positive:boolean; rounds:readonly number[]; modifier:number; description:string; kind:'passive'|'skill'|'curse'|'doom'|'charmLock'; fixedLuck?:0|1; secondary?:{stat:number; modifier:number}; attack?:{damage:number; effect:'heavy'|'drain'|'restore'|'splash'|'critical'}};
export type TraitChange = {id:number; trait:Trait|null};
export const traitTiers = [
  {min:1,max:4,label:'매우 부정적'},
  {min:5,max:8,label:'보통 부정적'},
  {min:9,max:11,label:'약간 부정적·약간 긍정적'},
  {min:12,max:16,label:'보통 긍정적'},
  {min:17,max:20,label:'매우 긍정적'},
] as const;

export function traitTier(t: Trait): number {
  if (t.kind === 'curse' || t.kind === 'charmLock' || t.kind === 'doom') return 0;
  if (t.kind === 'skill') return 4;
  const strength = Math.abs(t.modifier) + Math.abs(t.secondary?.modifier ?? 0);
  if (strength <= 3) return 2;
  return t.positive ? (strength >= 6 ? 4 : 3) : 1;
}
const originals: Trait[] = groups.flatMap((names, stat) => {
  const positives = names.length - 8;
  return names.map((name, index) => {
    const positive = index < positives;
    const size = strengths[positive ? index : index - positives];
    const modifier = positive ? size : -size;
    return { name, stat, positive, rounds: [], modifier, kind:'passive',
      description: passiveDescription(stat, positive, size) };
  });
});

function passiveDescription(stat: number, positive: boolean, size: number) {
  const sign = positive ? '+' : '−';
  if (stat === 1) return '행운 관련 효과는 주사위 확률 규칙이 정해질 때까지 적용하지 않아요.';
  return stat === 6 ? `호감도 획득률에 항상 ${sign}${size}%p 보정을 받아요.` : `${stats[stat]} 판정에 항상 ${sign}${size} 보정을 받아요.`;
}

const motifs = ['강철','별빛','여명','은빛','바람','황혼','달빛','유리'];
const gifts = ['완력','행운','지구력','의지','발놀림','통찰','설득력'];
const flaws = ['악력 저하','엇박자 행운','잦은 피로','압박감','둔한 발걸음','생각의 공백','말실수'];

function extras(positive:boolean): Trait[] {
  return Array.from({length:95-originals.filter(t => t.positive === positive).length}, (_,i) => {
    const stat = i % stats.length;
    const band = Math.floor(i/stats.length);
    const size = strengths[(band+stat+1)%strengths.length];
    return { name:`${motifs[band]}의 ${(positive ? gifts : flaws)[stat]}`, stat, positive, rounds:[], modifier:positive ? size : -size, kind:'passive', description:passiveDescription(stat,positive,size) };
  });
}

const skillStats = [0,2,3,4,5];
const attacks = [
  {name:'거인의 한 수', damage:9, effect:'heavy', detail:'추가 효과 없이 대상 한 명에게 가장 높은 기본 피해를 줘요.'},
  {name:'공허의 맥박', damage:6, effect:'drain', detail:'대상의 MP도 1 줄여요.'},
  {name:'황금의 맹세', damage:6, effect:'restore', detail:'내 HP를 3 회복해요.'},
  {name:'갈라지는 그림자', damage:5, effect:'splash', detail:'대상 외 다른 상대에게도 피해 3을 줘요.'},
  {name:'별빛 파열', damage:6, effect:'critical', detail:'주사위가 16 이상이면 피해 4를 더 줘요.'},
] as const;
const skills: Trait[] = attacks.map(({name, damage, effect, detail}) => ({name, stat:-1, positive:true, rounds:[], modifier:0, kind:'skill', attack:{damage,effect}, description:`MP 3을 써서 기본 피해 ${damage}와 20면체 피해 보너스(0~3)를 줘요. ${detail}`}));

const curseNames = ['행운을 빼앗긴 자','별이 외면한 자','운명을 잃은 자','검은 주사위','텅 빈 행운의 자리'];
const curses: Trait[] = curseNames.map((name,i) => {
  const stat = skillStats[i];
  if (i >= 2) return {name, stat, positive:false, rounds:[], modifier:-4, kind:'doom', description:`${stats[stat]} 판정에 항상 −4를 받아요. 행운을 봉인하지는 않아요.`};
  const fixedLuck = i === 0 ? 0 : 1;
  return {name, stat, positive:false, rounds:[], modifier:-1, kind:'curse', fixedLuck, description:`입학식이 시작되면 행운이 ${fixedLuck}에 영구 고정돼요. 빠진 점수는 돌려받지 않고 특성으로도 올릴 수 없어요. ${stats[stat]} 판정에 항상 −1을 받아요.`};
});

const dooms: Trait[] = [
  {name:'아르카디아의 추방령', stat:-1, positive:false, kind:'doom', rounds:[1,2,3,4], modifier:-4, description:'추방령이 따라다녀 모든 판정에 −4를 받아요.'},
  {name:'불신의 낙인', stat:6, positive:false, kind:'doom', rounds:[], modifier:-8, description:'호감도 획득률이 항상 8%p 낮아요.'},
  {name:'잊힌 얼굴', stat:6, positive:false, kind:'charmLock', rounds:[], modifier:0, description:'매력이 영구적으로 0에 고정돼요. 빠진 점수는 돌려받지 않으며 레벨업으로도 올릴 수 없어요.'},
];

const profileCounts = new Map<string, number>();
export const traits = [...originals, ...extras(true), ...extras(false).slice(0,-dooms.length), ...dooms, ...skills, ...curses].map(t => {
  if (t.kind !== 'passive') return t;
  const key = `${t.positive}:${t.stat}`;
  const ordinal = profileCounts.get(key) ?? 0;
  profileCounts.set(key, ordinal + 1);
  const alt = stats.flatMap((_,i) => i === t.stat ? [] : [i]);
  const secondary = alt[ordinal % alt.length];
  const variant = Math.floor(ordinal / alt.length);
  const mainSize = 2 + Math.floor((variant + 1) / 2);
  const sideSize = 1 + (variant > 0 && variant % 2 === 0 ? 1 : 0);
  const sign = t.positive ? 1 : -1;
  return {...t, modifier:mainSize*sign, secondary:{stat:secondary,modifier:sideSize*sign}, description:`${passiveDescription(t.stat,t.positive,mainSize)} ${passiveDescription(secondary,t.positive,sideSize)}`};
});
export function traitCatalog(changes: TraitChange[] = []): (Trait|undefined)[] {
  const result: (Trait|undefined)[] = [...traits];
  for (const {id,trait} of changes) result[id] = trait ?? undefined;
  return result;
}
export const fixedLuck = (ids: number[], catalog = traitCatalog()): 0|1|undefined => {
  const locks = ids.map(id => catalog[id]?.fixedLuck);
  return locks.includes(0) ? 0 : locks.includes(1) ? 1 : undefined;
};
export const charmLocked = (ids: number[], catalog = traitCatalog()) => ids.some(id => catalog[id]?.kind === 'charmLock');
export const maxMp = 6;
export const favorRate = (charm:number, ids:number[], catalog = traitCatalog()) => Math.max(0, 100 + charm * 10 + traitBonus(ids, 6, catalog));

export function traitBonus(ids: number[], stat: number | null, catalog = traitCatalog()) {
  const sealed = (stat === 1 && fixedLuck(ids,catalog) !== undefined) || (stat === 6 && charmLocked(ids,catalog));
  return ids.reduce((sum, id) => {
    const t = catalog[id];
    if (t?.kind === 'doom' && t.stat === -1 && stat !== 6) return sum + t.modifier;
    if (!t || t.kind === 'skill') return sum;
    const primary = t.stat === stat ? t.modifier : 0;
    const secondary = t.secondary?.stat === stat ? t.secondary.modifier : 0;
    return sum + (sealed ? Math.min(0,primary) + Math.min(0,secondary) : primary + secondary);
  }, 0);
}
