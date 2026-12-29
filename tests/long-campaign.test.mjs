import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { build } from 'esbuild';

const bundle = await build({stdin:{contents:`export {default as game} from './worker/arcadia';
export * from './worker/campaign/index'; export * from './src/campaign/types';`,resolveDir:process.cwd()}, bundle:true, format:'esm', platform:'node',write:false});
const {game,LONG_LENGTH,SCENE_MINUTES,longScenes} = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].contents).toString('base64')}`);

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync('schema.sql','utf8'));
  const statement = (sql,args=[])=>({
      bind(...values){return statement(sql,values);},
      async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};},
      async all(){return {results:db.prepare(sql).all(...args)};},
      async first(){return db.prepare(sql).get(...args) ?? null;},
  });
  const env = {DB:{prepare(sql){return statement(sql);}}};
  const background = [];
  return {db, async drain(){await Promise.all(background.splice(0));}, async send(action,body={},status=200){
    const res = await game.fetch(new Request('http://app/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,...body})}),env,{waitUntil(promise){background.push(promise);}});
    const text = await res.text();
    assert.equal(res.status,status,`${action}: ${text.slice(0,250)}`);
    return JSON.parse(text);
  }};
}

test('24 unique scenes: each proof exists, follows its source and allows a no-proof choice',()=>{
  assert.equal(longScenes.length,LONG_LENGTH);
  assert.equal(new Set(longScenes.map(s=>s.title)).size,LONG_LENGTH);
  assert.equal(LONG_LENGTH*SCENE_MINUTES[0],600);
  assert.equal(LONG_LENGTH*SCENE_MINUTES[1],720);
  const evidence = new Set();
  const contacts = new Set();
  for (const s of longScenes) {
    assert.equal(new Set(s.actions.map(a=>a.choice)).size,3);
    assert(s.lore.length > 40 && s.cast.length && s.question.length > 30);
    for (const a of s.actions) {
      if (a.requires?.clue) assert(evidence.has(a.requires.clue),a.requires.clue);
      if (a.requires?.contact) assert(contacts.has(a.requires.contact),a.requires.contact);
    }
    for (const a of s.actions) {assert(!evidence.has(a.lead.id));evidence.add(a.lead.id);}
    assert.deepEqual(s.routes[2].proof,[]);
    for (const r of s.routes) {
      assert(r.proof.every(id=>evidence.has(id)),r.label);
      if (r.contact) contacts.add(r.contact);
    }
  }
});

for (const strategy of ['official','witness','all-fail']) {
  test(`three-player worker replay, scenes 1–24: ${strategy}`,async()=>{
    const t = setup();
    const host = await t.send('create',{name:'테스트 진행자'});
    const {code} = host.board;
    const seats = [host,await t.send('join',{code,name:'테스트 둘'}),await t.send('join',{code,name:'테스트 셋'})];
    const move = async (i,action,body={},status=200)=>(await t.send(action,{code,token:seats[i].token,...body},status)).board;
    assert(host.board.campaign);
    for (let i=0;i<3;i++) {
      for (let j=0;j<seats[i].board.players[i].traitCount;j++) await move(i,'trait-roll',{slot:j});
      await move(i,'ready');
    }
    await move(0,'start');
    await t.drain();
    // Fixed check margins exercise the real roll rules without relying on random draws.
    const loaded = t.db.prepare('SELECT board FROM arcadia_rooms WHERE code=?').get(code);
    const room = JSON.parse(loaded.board);
    room.players.forEach((p,i)=>{
      p.traits=[];
      p.stats.fill(strategy === 'all-fail' || (strategy === 'witness' && i > 0) ? -40 : 40);
    });
    t.db.prepare('UPDATE arcadia_rooms SET board=? WHERE code=?').run(JSON.stringify(room),code);
    const namedStages = new Set();
    for (let round=1;round<=LONG_LENGTH;round++) {
      const start = await move(0,'state');
      assert.equal(start.round,round);
      assert.equal(start.gmStatus,'failed'); // no model key in the test environment
      assert.equal(start.campaign.decisions.length,round-1);
      namedStages.add(start.campaign.scene.title);
      if (round % 3 === 1 && round > 1) {
        for (let i=0;i<3;i++) await move(i,'train',{round,gains:[3,0,0,0,0,0,0]});
      } else {
        assert(start.players.every(p=>!p.points));
      }
      if (round === 1) {
        await move(0,'scene-vote',{round,offer:2},409);
        await move(0,'scene-note',{round,text:'실물과 원부를 따로 확인할까요?'});
        assert.equal((await move(2,'state')).campaign.remarks[0].seat,0);
      }
      if (round === 2 && strategy === 'official') {
        assert(!start.campaign.options[2].locked);
        assert(start.campaign.contacts.includes('품위부'));
      }
      if (round === 2 && strategy === 'all-fail') assert(start.campaign.options[2].locked);
      if (round === 2) {
        assert.equal(start.campaign.decisions[0].remarks[0].text,'실물과 원부를 따로 확인할까요?');
        await move(2,'roll',{round,choice:start.campaign.options[0].choice},409);
      }
      for (let i=0;i<3;i++) {
        const b = await move(i,'state');
        assert(b.players.every(p=>!('role' in p) && !('token' in p) && !('score' in p)));
        assert.equal(b.achievements,undefined);
        assert.equal(!!b.mission,round === LONG_LENGTH);
        const options = b.campaign.options.filter(x=>!x.locked);
        const choice = b.mission?.choice ?? options[strategy === 'official' ? (i % options.length) : Math.min(1,options.length-1)].choice;
        await move(i,'roll',{round,choice});
      }
      const council = await move(0,'state');
      assert.equal(council.campaign.phase,'council');
      const preferred = strategy === 'official' ? 0 : strategy === 'witness' ? 1 : 2;
      const choice = council.campaign.offers[preferred].locked ? 2 : preferred;
      if (strategy === 'all-fail') {
        assert(council.campaign.offers[0].locked && council.campaign.offers[1].locked);
        await move(0,'scene-vote',{round,offer:0},409);
      }
      const picked = await move(0,'scene-vote',{round,offer:choice});
      assert.equal(picked.campaign.voted,true);
      assert.equal((await move(1,'state')).campaign.voted,false);
      await move(0,'scene-vote',{round,offer:choice},409);
      await move(1,'scene-vote',{round,offer:choice});
      await move(2,'scene-vote',{round,offer:choice});
      await t.drain();
    }
    const finished = await move(0,'state');
    assert.equal(namedStages.size,LONG_LENGTH);
    assert.equal(finished.round,LONG_LENGTH+1);
    assert.deepEqual(finished.winners,strategy === 'all-fail' ? [] : strategy === 'witness' ? [0] : [0,1,2]);
    assert.deepEqual(finished.achievements.map(a=>a.seat),finished.winners);
    assert.equal(finished.campaign.decisions.length,LONG_LENGTH);
    assert.equal(finished.campaign.decisions.at(-1).label,longScenes.at(-1).routes[strategy === 'official' ? 0 : strategy === 'witness' ? 1 : 2].label);
    assert.equal(finished.campaign.clues.length === 0,strategy === 'all-fail');
    assert.deepEqual(finished.players.map(p=>p.level),[8,8,8]);
  });
}

test('two bot seats take investigation turns and vote without blocking the next scene',async()=>{
  const t = setup();
  const {board:host,token} = await t.send('create',{name:'테스트 방장'});
  const move = async (action,body={})=>(await t.send(action,{code:host.code,token,...body})).board;
  for (let slot=0;slot<host.players[0].traitCount;slot++) await move('trait-roll',{slot});
  await move('ready');
  await move('add-bot');
  await move('add-bot');
  await move('start');
  await move('roll',{round:1,choice:5});
  await move('bot-turn',{round:1,turn:1});
  const council = await move('bot-turn',{round:1,turn:2});
  assert.equal(council.campaign.phase,'council');
  assert.equal(council.campaign.voteCount,2);
  const next = await move('scene-vote',{round:1,offer:2});
  assert.equal(next.round,2);
  assert.equal(next.campaign.decisions[0].votes.reduce((a,b)=>a+b,0),3);
  await t.drain();
});

test('legacy final chapter still uses its prior rule',async()=>{
  const t = setup();
  const code = 'AAAAAAAAAA';
  const room = {code,round:4,turn:0,winners:[],log:[],players:[0,1,2].map(i=>({name:`구판 ${i}`,token:`old-${i}`,role:i,stats:Array(7).fill(-30),traits:[],score:i,level:4,hp:14,mp:6,favor:0,points:0}))};
  t.db.prepare('INSERT INTO arcadia_rooms (code,board) VALUES (?,?)').run(code,JSON.stringify(room));
  for (let i=0;i<3;i++) await t.send('roll',{code,token:`old-${i}`,choice:5,round:4});
  const {board} = await t.send('state',{code,token:'old-0'});
  assert.equal(board.campaign,undefined);
  assert.equal(board.round,5);
  assert.deepEqual(board.winners,[2]);
});
