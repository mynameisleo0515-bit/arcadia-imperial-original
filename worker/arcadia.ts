import { Hono } from 'hono';
import { actionStat, charmIndex, genders, isFinished, lastScene, maxHp, origins, skillCost, startingBackgrounds, stats as statNames, successTarget, type Board, type Player } from '../src/arcadia';
import { availableActions, concludeEvent, decisionReason, destination, favorLabel, newStory } from '../src/story';
import { finalMission } from '../src/missions';
import { charmLocked, favorRate, fixedLuck, maxMp, traitCatalog, traitBonus, traitTier, traitTiers } from '../src/traits';
import { readTraits } from './trait-admin';
import { bad, rateLimited, type Bindings } from './lib';
import { chooseBotTurn, narrateScene, trainBot } from './arcadia-ai';
import { actionsFor, beginCouncil, campaignView, finishCouncil, longScene, newCampaign, offersFor, resolveInvestigation, SEAT_NOTE_LIMIT, type Campaign } from './campaign';
import { chapterNumber, NOTE_LENGTH } from '../src/campaign/types';

type Room = Omit<Board,'me'|'role'|'players'|'aiPending'|'gmStatus'|'mission'|'missionDone'|'achievements'|'campaign'> & { players: (Player & { token?:string; role:number; score:number })[]; aiLock?:{kind:'turn'|'scene'; until:number}; missionsDone?:number[]; campaign?:Campaign };
type GmEntry = {round:number;attempt:number;status:'pending'|'ready'|'failed';narration:string|null};
const game = new Hono<{ Bindings: Bindings }>();
const random = (n: number) => {
  const value = new Uint32Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= 2**32 - 2**32 % n);
  return value[0] % n;
};
const GM_TIMEOUT = 18_000;
const view = (r: Room, me: number, entries: GmEntry[] = []): Board => {
  const gmScenes = {...r.gmScenes};
  for (const entry of entries) if (entry.narration) gmScenes[entry.round] = entry.narration;
  const job = entries.find(x=>x.round === r.round);
  const gmStatus = gmScenes[r.round] || !job ? undefined : job.status === 'pending' && Date.now()-job.attempt < GM_TIMEOUT ? 'pending' : 'failed';
  return {code:r.code,round:r.round,turn:r.turn,log:r.log,winners:r.winners,traitChanges:r.traitChanges,story:r.story,campaign:r.campaign && campaignView(r.campaign,r.round,me),
    gmEnabled:true,gmScenes,gmStatus,aiPending:r.aiLock?.kind === 'turn' && r.aiLock.until > Date.now() ? 'turn' : undefined,
    me,role:r.round ? r.players[me].role : null,missionRules:r.missionRules,
    mission:r.missionRules ? finalMission(r,r.players[me].role) : undefined,
    missionDone:r.missionRules && r.round >= lastScene(r) ? !!r.missionsDone?.includes(me) : undefined,
    achievements:r.missionRules && isFinished(r) ? r.winners.flatMap(seat=>{
      const role = r.players[seat].role;
      const result = finalMission(r,role);
      return result ? [{seat,role,text:result.achievement}] : [];
    }) : undefined,
    players:r.players.map(({name,bot,identity,stats,ready,score,traits,traitRolls,traitCount,rerolledSlot,level,points,hp,mp,favor}) => ({name,bot,identity,stats,ready,score:r.missionRules ? undefined : score,traits,traitRolls,traitCount,rerolledSlot,level,points,hp,mp,favor}))};
};

function hit(room: Room, target: number, damage: number) {
  const victim = room.players[target];
  victim.hp -= damage;
  if (victim.hp > 0) return;
  const lost = room.missionRules ? 0 : Math.min(2, victim.score);
  if (!room.missionRules) victim.score -= lost;
  victim.hp = maxHp;
  room.log.push(`${victim.name} · 쓰러졌지만${room.missionRules ? '' : ` 승점 ${lost}점을 잃고`} HP ${maxHp}로 복귀했어요.`);
}

function rollStats() {
  const values = Array<number>(statNames.length).fill(3);
  for (let i = statNames.length * 3; i < 36; i++) {
    const available = values.flatMap((x,j) => x < 12 ? [j] : []);
    values[available[random(available.length)]]++;
  }
  return values;
}

type Catalog = ReturnType<typeof traitCatalog>;
function drawTrait(catalog: Catalog, kept:number[], requirePositive:boolean, exclude?:number) {
  const locked = fixedLuck(kept,catalog) !== undefined;
  const needPositive = requirePositive && !kept.some(id => catalog[id]?.positive);
  const buckets: number[][] = traitTiers.map(() => []);
  catalog.forEach((t,id) => {
    if (t && !kept.includes(id) && id !== exclude && (!locked || t.kind !== 'curse') && (!needPositive || t.positive)) buckets[traitTier(t)].push(id);
  });
  const faces = traitTiers.flatMap(({min,max},i) => buckets[i].length ? Array.from({length:max-min+1},(_,j) => ({die:min+j,tier:i})) : []);
  if (!faces.length) return undefined;
  const {die,tier} = faces[random(faces.length)];
  return {die,id:buckets[tier][random(buckets[tier].length)]};
}

function traitSlots(catalog: Catalog) {
  const active = catalog.filter(Boolean).length;
  const locks = catalog.filter(t => t?.kind === 'curse').length;
  return Math.min(3+random(3),active-Math.max(0,locks-1));
}

function drawStartingTraits(p:Player,catalog:Catalog,slots:number) {
  p.traitRolls = [];
  for (let i=0;i<slots;i++) {
    const draw = drawTrait(catalog,p.traits,i===slots-1);
    if (!draw) break;
    p.traits.push(draw.id); p.traitRolls.push(draw.die);
  }
}

const saveRoom = (db:D1Database,r:Room,version:number) => db.prepare('UPDATE arcadia_rooms SET board = ?, version = version + 1 WHERE code = ? AND version = ?')
  .bind(JSON.stringify(r),r.code,version).run();

const pendingCharacter = () => ({stats:Array<number>(statNames.length).fill(0),identity:undefined,hp:0,mp:0,level:0,points:0,favor:0,score:0});

function assignCharacter(p:Player, catalog:Catalog) {
  p.stats = rollStats();
  p.stats[1] = fixedLuck(p.traits,catalog) ?? p.stats[1];
  if (charmLocked(p.traits,catalog)) p.stats[charmIndex] = 0;
  p.identity = {gender:genders[random(genders.length)], origin:origins[random(origins.length)], background:startingBackgrounds.length ? startingBackgrounds[random(startingBackgrounds.length)] : null};
  p.hp = maxHp;
  p.mp = maxMp;
  p.level = 1;
}

game.post('/', async c => {
  if (!c.req.header('content-type')?.startsWith('application/json')) return bad(c, '요청 형식을 확인해 주세요');
  const raw = await c.req.raw.text();
  if (raw.length > 4096) return c.json({error:'입력이 너무 길어요'}, 413);
  let b;
  try { b = JSON.parse(raw || '{}') ?? {}; }
  catch { return bad(c, '요청 형식을 확인해 주세요'); }
  const db = c.env.DB;
  const a = b.action;
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const newPlayer = (catalog: Catalog) => ({name, ...pendingCharacter(), traits:[], traitRolls:[], traitCount:traitSlots(catalog), ready:false, token:crypto.randomUUID(), role:-1});
  if (a === 'create' || a === 'join') {
    if (name.length < 1 || name.length > 16) return bad(c, '이름을 1~16자로 입력해 주세요');
    if (await rateLimited(c, 'arcadia-entry', 40, 600)) return bad(c, '잠시 뒤 다시 시도해 주세요', 429);
  }
  if (a === 'create') {
    const code = [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    const traitChanges = await readTraits(db);
    const r: Room = {code, traitChanges, players: [newPlayer(traitCatalog(traitChanges))], round: 0, turn: 0, log: [], winners: [], missionRules:true, campaign:newCampaign()};
    await db.prepare('INSERT INTO arcadia_rooms (code, board) VALUES (?, ?)').bind(code, JSON.stringify(r)).run();
    return c.json({ board: view(r, 0), token: r.players[0].token });
  }
  if (typeof b.code !== 'string' || !/^[0-9A-F]{10}$/.test(b.code)) return bad(c, '초대 코드를 확인해 주세요');
  const row = await db.prepare('SELECT board, version FROM arcadia_rooms WHERE code = ?').bind(b.code).first<{board: string; version: number}>();
  if (!row) return bad(c, '방을 찾을 수 없어요', 404);
  const r: Room = JSON.parse(row.board);
  if (r.round < 4) r.missionRules = true;
  const catalog = traitCatalog(r.traitChanges);
  // Rooms created before growth rules retain their original stats and turn order.
  for (const p of r.players) {
    if (!r.round) {
      Object.assign(p,pendingCharacter());
      p.traits ??= [];
      continue;
    }
    if (!p.traits) {
      p.stats = [0,4,3,5,1,2].map(i => p.stats[i]);
      p.traits = [];
      p.level = Math.max(1, Math.min(r.round, 4));
      p.points = 0;
    }
    if (p.stats.length === statNames.length - 1) p.stats.push(3);
    p.stats[1] = fixedLuck(p.traits,catalog) ?? p.stats[1];
    if (charmLocked(p.traits,catalog)) p.stats[charmIndex] = 0;
    p.mp = Math.min(p.mp ?? maxMp, maxMp);
    p.favor ??= 0;
    p.hp ??= maxHp;
  }
  let me = typeof b.token === 'string' ? r.players.findIndex(p => !p.bot && p.token === b.token) : -1;
  if (a === 'join') {
    if (r.round || r.players.length >= 3) return bad(c, '이미 세 자리가 찼거나 게임이 시작됐어요', 409);
    me = r.players.push(newPlayer(catalog)) - 1;
  } else if (me < 0) return bad(c, '이 브라우저의 참가 정보를 찾을 수 없어요', 403);
  const openedRound = r.round;
  async function generateScene(retry = false) {
    if (r.round < 1 || isFinished(r) || r.gmScenes?.[r.round]) return;
    const now = Date.now();
    const round = r.round;
    const reserved = await db.prepare(`INSERT INTO arcadia_gm_scenes (code,round,attempt,status) VALUES (?,?,?,'pending')
      ON CONFLICT(code,round) DO UPDATE SET attempt=excluded.attempt,status='pending'
      WHERE (arcadia_gm_scenes.status='pending' AND arcadia_gm_scenes.attempt <= ?) OR (arcadia_gm_scenes.status='failed' AND ?=1)`)
      .bind(r.code,round,now,now-GM_TIMEOUT,retry ? 1 : 0).run();
    if (!reserved.meta.changes) return;
    const canGenerate = c.env.BAZE_API_KEY && c.env.BAZE_API_BASE && !await rateLimited(c,'arcadia-gm-scene',48,3600);
    const authored = r.campaign && longScene(round);
    const campaignScene = authored && { title:authored.title, location:authored.location, description:authored.description,
      objective:authored.objective, lore:authored.lore, cast:authored.cast, arrival:r.campaign?.decisions.at(-1)?.detail };
    const text = canGenerate ? await narrateScene(c.env,r,campaignScene) : null;
    await db.prepare('UPDATE arcadia_gm_scenes SET status=?,narration=? WHERE code=? AND round=? AND attempt=?')
      .bind(text ? 'ready' : 'failed',text,r.code,round,now).run();
  }
  if (a === 'gm-scene') {
    if (b.round === r.round) await generateScene(b.retry === true);
    return c.json({ok:true});
  }
  const entries = r.round ? (await db.prepare('SELECT round,attempt,status,narration FROM arcadia_gm_scenes WHERE code=?').bind(r.code).all<GmEntry>()).results : [];
  if (a === 'state') return c.json({board: view(r, me, entries)});
  if (r.aiLock?.kind === 'turn' && r.aiLock.until > Date.now()) {
    if (a === 'bot-turn') return c.json({board:view(r,me,entries)});
    return bad(c,'AI가 진행 중이에요. 잠시 뒤 다시 시도해 주세요.',409);
  }
  delete r.aiLock;
  let version = row.version;
  async function reserveTurn() {
    r.aiLock = {kind:'turn',until:Date.now()+18_000};
    const reserved = await saveRoom(db,r,version);
    delete r.aiLock;
    if (reserved.meta.changes) version++;
    return !!reserved.meta.changes;
  }

  let command = b;
  let actor = me;
  let dieRoll:number|undefined;
  if (a === 'bot-turn') {
    if (r.round < 1 || isFinished(r) || r.campaign?.phase === 'council' || !r.players[r.turn]?.bot || b.round !== r.round || b.turn !== r.turn) return c.json({board:view(r,me,entries)});
    if (!await reserveTurn()) return c.json({board:view(r,me,entries)});
    actor = r.turn;
    trainBot(r.players[actor],catalog);
    const objective = r.missionRules ? finalMission(r,r.players[actor].role) : undefined;
    if (objective) command = {action:'roll',choice:objective.choice};
    else if (r.campaign) {
      const alreadyFound = r.campaign.evidence;
      const scene = longScene(r.round);
      const options = actionsFor(r.campaign,r.round).filter(option=>!option.locked).map(option=>{
        const stat = actionStat(option.choice);
        const found = alreadyFound.includes(scene.actions.find(action=>action.choice === option.choice)!.lead.id);
        return {...option, value:(stat === null ? 0 : r.players[actor].stats[stat]-6)+traitBonus(r.players[actor].traits,stat,catalog)+(option.bonus ?? 0)-(found ? 8 : 0)};
      });
      command = {action:'roll',choice:options.sort((x,y)=>y.value-x.value)[0].choice};
    }
    else {
      const useModel = !!(c.env.BAZE_API_BASE && c.env.BAZE_API_KEY) && !await rateLimited(c,'arcadia-bot-turn',48,3600);
      command = await chooseBotTurn(c.env,r,catalog,useModel);
    }
  }
  const p = r.players[actor];

  if (me === 0 && !r.round && a === 'add-bot' && r.players.length < 3) {
    const name = ['별빛 견습생','은빛 기록관'].find(candidate=>!r.players.some(x=>x.bot && x.name===candidate)) ?? '아카데미 견습생';
    const bot:Room['players'][number] = {name,bot:true,...pendingCharacter(),ready:true,traits:[],role:-1,traitCount:traitSlots(catalog)};
    drawStartingTraits(bot,catalog,bot.traitCount ?? 0);
    r.players.push(bot);
  } else if (me === 0 && !r.round && a === 'remove-bot' && Number.isInteger(b.slot) && r.players[b.slot]?.bot) {
    r.players.splice(b.slot,1);
  } else if ((a === 'trait-roll' || a === 'trait-reroll') && !r.round && !p.ready && p.traitCount) {
    const reroll = a === 'trait-reroll';
    const slot = reroll ? b.slot : p.traits.length;
    if (reroll && (p.rerolledSlot !== undefined || p.traits.length !== p.traitCount || !Number.isInteger(slot) || slot < 0 || slot >= p.traits.length)) return bad(c, '모든 특성을 뽑은 뒤 한 칸만 다시 굴릴 수 있어요',409);
    if (!reroll && (slot >= p.traitCount || b.slot !== slot)) return bad(c, '이미 굴린 칸이에요',409);
    const kept = reroll ? p.traits.filter((_,i) => i !== slot) : p.traits;
    const draw = drawTrait(catalog,kept,reroll || slot === p.traitCount-1,reroll ? p.traits[slot] : undefined);
    if (!draw) return bad(c,'이 칸을 대신할 특성이 없어요',409);
    if (reroll) p.rerolledSlot = slot;
    p.traits[slot] = draw.id;
    (p.traitRolls ??= [])[slot] = draw.die;
  } else if (a === 'ready' && r.round === 0) {
    if (p.traitCount && p.traits.length !== p.traitCount) return bad(c,'모든 특성의 주사위를 굴려 주세요',409);
    if (!p.traits.length) drawStartingTraits(p,catalog,traitSlots(catalog));
    p.ready = !p.ready;
  } else if (a === 'start' && me === 0 && !r.round && r.players.length === 3 && r.players.every(x => x.ready)) {
    const pool = [0, 1, 2];
    r.players.forEach(x => {
      assignCharacter(x,catalog);
      x.role = pool.splice(random(pool.length), 1)[0];
    });
    r.round = 1;
    if (!r.campaign) r.story = newStory();
    r.log.push('입학식의 종이 울렸어요. 각자의 밀명을 확인하세요.');
  } else if (a === 'scene-note' && r.campaign && r.round >= 1 && !isFinished(r) && b.round === r.round) {
    const text = typeof b.text === 'string' ? b.text.replace(/\s+/gu,' ').trim() : '';
    if (!text || text.length > NOTE_LENGTH) return bad(c,`의견은 1~${NOTE_LENGTH}자로 적어 주세요.`);
    if (r.campaign.remarks.filter(note=>note.seat === me).length >= SEAT_NOTE_LIMIT) return bad(c,'이번 장면에 남길 수 있는 의견을 모두 사용했어요.',409);
    r.campaign.remarks.push({seat:me,text});
  } else if (a === 'scene-vote' && r.campaign && r.campaign.phase === 'council' && r.round >= 1 && !isFinished(r) && b.round === r.round) {
    const offer = offersFor(r.campaign,r.round).find(option=>option.id === b.offer && !option.locked);
    if (!offer || r.campaign.ballots[me] !== null) return bad(c,'아직 열리지 않은 선택지이거나 이미 선택했어요.',409);
    r.campaign.ballots[me] = offer.id;
    const decision = finishCouncil(r.campaign,r.round);
    if (decision) {
      r.log.push(`${r.round}번째 장면 결정 · ${decision.label}. ${decision.detail}`);
      r.round++;
      if (isFinished(r)) r.winners = [...new Set(r.missionsDone ?? [])];
      else if (chapterNumber(r.round) !== chapterNumber(r.round-1)) {
        r.players.forEach(x=>{x.level++;x.points=3;x.mp=Math.min(maxMp,x.mp+1);});
      }
    }
  } else if (a === 'train' && r.round >= 2 && !isFinished(r) && p.points === 3 && b.round === r.round) {
    const gains: unknown = b.gains;
    if (!Array.isArray(gains) || gains.length !== statNames.length || !gains.every(x => Number.isInteger(x) && x >= 0 && x <= 3) || gains.reduce((x,y) => x+y, 0) !== 3) return bad(c, '성장 점수 3점을 배분해 주세요');
    if (gains[1] !== 0) return bad(c, '선천적 능력치인 행운에는 성장 점수를 배분할 수 없어요');
    if (charmLocked(p.traits,catalog) && gains[charmIndex] !== 0) return bad(c, '봉인된 매력에는 성장 점수를 배분할 수 없어요');
    p.stats = p.stats.map((x,i) => x + gains[i]);
    p.stats[1] = fixedLuck(p.traits,catalog) ?? p.stats[1];
    p.points = 0;
  } else if ((a === 'roll' || a === 'attack' || a === 'bot-turn') && r.round >= 1 && !isFinished(r) && r.campaign?.phase !== 'council' && !p.points && actor === r.turn && b.round === r.round) {
    const roll = random(20) + 1;
    dieRoll = roll;
    if (command.action === 'attack') {
      const {skill:skillId,target:targetId} = command;
      const skill = catalog[skillId];
      const attack = skill?.attack;
      if (!Number.isInteger(skillId) || !p.traits.includes(skillId) || !attack) return bad(c, '보유한 공격 스킬을 골라 주세요');
      if (!Number.isInteger(targetId) || targetId < 0 || targetId >= r.players.length || targetId === actor) return bad(c, '다른 참가자를 대상으로 골라 주세요');
      if (p.mp < skillCost) return bad(c, '스킬을 쓰려면 MP가 3 이상 필요해요');
      const target = r.players[targetId];
      const damage = attack.damage + Math.floor((roll-1)/5) + (attack.effect === 'critical' && roll >= 16 ? 4 : 0);
      p.mp -= skillCost;
      r.log.push(`${p.name} · ${skill.name} → ${target.name}, 주사위 ${roll}, 피해 ${damage}`);
      hit(r, targetId, damage);
      if (attack.effect === 'drain') {
        const lost = Math.min(1, target.mp); target.mp -= lost;
        r.log.push(`${target.name} · MP ${lost} 감소`);
      } else if (attack.effect === 'restore') {
        const restored = Math.min(3, maxHp-p.hp); p.hp += restored;
        r.log.push(`${p.name} · HP ${restored} 회복`);
      } else if (attack.effect === 'splash') {
        const other = r.players.findIndex((_,i) => i !== actor && i !== targetId);
        r.log.push(`${r.players[other].name} · 추가 피해 3`);
        hit(r, other, 3);
      }
    } else {
      const {choice} = command;
      const campaignOption = r.campaign ? actionsFor(r.campaign,r.round).find(item=>item.choice === choice && !item.locked) : undefined;
      const storyOption = !r.campaign ? availableActions(r).find(item=>item.choice === choice) : undefined;
      const option = campaignOption ?? storyOption;
      if (!option) return bad(c, '이번 장면에서 할 수 있는 행동을 골라 주세요');
      const stat = actionStat(choice);
      const trait = traitBonus(p.traits,stat,catalog);
      const base = stat === null ? 0 : p.stats[stat]-6;
      const support = campaignOption?.bonus ?? 0;
      const target = successTarget(r);
      const passed = roll + base + trait + support >= target;
      const earned = passed && !r.missionRules ? (r.round === 4 ? 2 : 1) : 0;
      if (!r.missionRules) p.score += earned;
      if (passed && r.story && storyOption?.path !== undefined) r.story.votes[storyOption.path]++;
      if (passed && r.missionRules && finalMission(r,p.role)?.choice === choice) (r.missionsDone ??= []).push(actor);
      const gainedFavor = passed && choice === charmIndex ? favorRate(p.stats[charmIndex],p.traits,catalog) / 10 : 0;
      p.favor = Math.round((p.favor + gainedFavor) * 10) / 10;
      const discovery = r.campaign ? resolveInvestigation(r.campaign,r.round,choice,passed) : undefined;
      r.log.push(`${p.name} · ${option.label}: 주사위 ${roll}, 능력치 보정 ${base}, 특성 보정 ${trait}${support ? `, 증거 보정 ${support}` : ''}, 목표 ${target} → ${passed ? earned ? `성공 (+${earned})` : '성공' : '실패'}${gainedFavor ? ` · ${r.campaign ? '설득 호감도' : favorLabel(r.story)} +${gainedFavor}` : ''}${discovery ? ` · ${discovery}` : ''}`);
    }
    r.turn = (r.turn + 1) % 3;
    if (r.campaign) {
      if (r.turn === 0) beginCouncil(r.campaign,r.round,r.players.map(player=>!!player.bot));
    } else if (r.turn === 0) {
      if (r.story) {
        const result = concludeEvent(r.story,r.round);
        if (result) r.log.push(`${r.round}막 분기 · ${destination(result.outcome)} (${decisionReason(result.decision)}). ${result.outcome.detail}`);
      }
      if (++r.round === 5) {
        if (r.missionRules) r.winners = [...new Set(r.missionsDone ?? [])];
        else {
          const best = Math.max(...r.players.map(x => x.score));
          r.winners = best ? r.players.flatMap((x,i) => x.score === best ? [i] : []) : [];
          r.winners.forEach(i => r.log.push(`${r.players[i].name} · ${['계승 인장을 받았어요.','위조 흔적을 공개했어요.','황실 원본을 국경 밖으로 반출했어요.'][r.players[i].role]}`));
        }
      } else {
        r.players.forEach(x => { x.level++; x.points = 3; x.mp = Math.min(maxMp, x.mp + 1); });
      }
    }
  } else if (a !== 'join') return bad(c, '지금은 할 수 없는 행동이에요', 409);
  const saved = await saveRoom(db,r,version);
  if (!saved.meta.changes) return bad(c, '다른 참가자가 먼저 행동했어요. 다시 시도해 주세요', 409);
  if (openedRound !== r.round && !isFinished(r)) {
    c.executionCtx.waitUntil(generateScene().catch(()=>console.warn('arcadia GM scene could not be saved')));
  }
  return c.json({board:view(r,me,entries),dieRoll,...(a === 'join' ? {token:p.token} : {})});
});

export default game;
