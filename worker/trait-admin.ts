import { Hono } from 'hono';
import { stats } from '../src/arcadia';
import { traitCatalog, traits, type Trait, type TraitChange } from '../src/traits';
import { bad, clean, ownerOnly, type Bindings } from './lib';

export async function readTraits(db: D1Database): Promise<TraitChange[]> {
  const {results} = await db.prepare('SELECT id, definition FROM arcadia_traits ORDER BY id').all<{id:number;definition:string|null}>();
  return results.map(r => ({id:r.id, trait:r.definition === null ? null : JSON.parse(r.definition)}));
}

const route = new Hono<{Bindings:Bindings}>();
route.get('/', async c => c.json({changes:await readTraits(c.env.DB)}));
route.get('/owner', ownerOnly, c => c.json({ok:true}));
route.post('/owner', ownerOnly, async c => {
  const b = await c.req.json().catch(() => null);
  const db = c.env.DB;
  if (!b || !['save','delete'].includes(b.action)) return bad(c,'관리 작업을 확인해 주세요');
  const changes = await readTraits(db);
  const catalog = traitCatalog(changes);
  const id: number|undefined = b.id;
  const previous = id === undefined ? undefined : catalog[id];
  if (id !== undefined && (!Number.isInteger(id) || !previous)) return bad(c,'특성을 찾을 수 없어요',404);
  if (b.action === 'delete') {
    if (id === undefined || !previous) return bad(c,'삭제할 특성을 골라 주세요');
    const remaining = catalog.filter((t,i) => t && i !== id);
    if (remaining.length < 5 || !remaining.some(t => t?.positive)) return bad(c,'특성 5개 이상과 긍정 특성 1개 이상을 남겨 주세요');
    await db.prepare('INSERT INTO arcadia_traits (id, definition) VALUES (?, NULL) ON CONFLICT(id) DO UPDATE SET definition = NULL').bind(id).run();
  } else {
    const name = clean(b.name,40), description = clean(b.description,450);
    if (!name || !description) return bad(c,'이름과 설명을 입력해 주세요');
    if (catalog.some((t,i) => i !== id && t?.name === name)) return bad(c,'같은 이름의 특성이 있어요',409);
    const kind = previous?.kind ?? (b.kind === 'skill' ? 'skill' : 'passive');
    let next: Trait = {...previous, name, description, kind, stat:previous?.stat ?? 0, modifier:previous?.modifier ?? 0, positive:previous?.positive ?? true, rounds:[]};
    if (kind === 'passive') {
      if (!Number.isInteger(b.stat) || b.stat < 0 || b.stat >= stats.length || !Number.isInteger(b.modifier) || !b.modifier || Math.abs(b.modifier) > 20) return bad(c,'보정 대상을 고르고 −20~20 사이의 0이 아닌 정수를 입력해 주세요');
      const secondary = b.secondary;
      if (secondary && (!Number.isInteger(secondary.stat) || secondary.stat < 0 || secondary.stat >= stats.length || secondary.stat === b.stat || !Number.isInteger(secondary.modifier) || !secondary.modifier || Math.abs(secondary.modifier) > 20 || Math.sign(secondary.modifier) !== Math.sign(b.modifier))) return bad(c,'추가 보정은 다른 능력치에 같은 방향으로 입력해 주세요');
      next = {...next, stat:b.stat, modifier:b.modifier, positive:b.modifier > 0, secondary:secondary ? {stat:secondary.stat,modifier:secondary.modifier} : undefined};
    } else if (kind === 'skill') {
      if (!Number.isInteger(b.damage) || b.damage < 1 || b.damage > 30 || !['heavy','drain','restore','splash','critical'].includes(b.effect)) return bad(c,'공격 피해를 1~30 사이 정수로 입력하고 추가 효과를 골라 주세요');
      next.attack = {damage:b.damage, effect:b.effect};
    }
    if (!next.positive && !catalog.some((t,i) => i !== id && t?.positive)) return bad(c,'긍정 특성이 하나 이상 있어야 해요');
    if (id === undefined) {
      if (catalog.length >= 500) return bad(c,'사용자 추가 특성은 최대 300개까지 만들 수 있어요');
      await db.prepare('INSERT INTO arcadia_traits (id, definition) SELECT MAX(?, COALESCE(MAX(id), -1) + 1), ? FROM arcadia_traits').bind(traits.length, JSON.stringify(next)).run();
    } else await db.prepare('INSERT INTO arcadia_traits (id, definition) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET definition = excluded.definition').bind(id,JSON.stringify(next)).run();
  }
  return c.json({changes:await readTraits(db)});
});
export default route;
