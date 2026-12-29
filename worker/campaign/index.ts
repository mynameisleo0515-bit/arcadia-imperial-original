import { LONG_LENGTH, type CampaignView, type Decision, type Lead, type Remark } from '../../src/campaign/types';
import { academy } from './academy';
import { south } from './south';
import { church } from './church';

export type Campaign = {
  version:1; phase:CampaignView['phase']; evidence:string[]; contacts:string[];
  decisions:Decision[]; ballots:(number|null)[]; remarks:Remark[];
};
export const SEAT_NOTE_LIMIT = 4;
export const longScenes = [...academy,...south,...church];
export const longScene = (round:number) => longScenes[round-1];
const leads = new Map<string,Lead>(longScenes.flatMap(scene=>scene.actions.map(action=>[action.lead.id,action.lead])));
const finalSupport = new Map([[3,['mandate','chain','original']],[5,['edit','broker-book','original']],[6,['charter','redacted','parallel']]]);
const hasAny = (state:Campaign, list:readonly string[]) => list.some(id=>state.evidence.includes(id));
export const newCampaign = ():Campaign => ({version:1,phase:'investigate',evidence:[],contacts:[],decisions:[],ballots:[null,null,null],remarks:[]});

export function actionsFor(state:Campaign,round:number) {
  return longScene(round)?.actions.map(({choice,label,method,lead,requires})=>{
    const supported = !requires || (!!requires.clue && state.evidence.includes(requires.clue)) || (!!requires.contact && state.contacts.includes(requires.contact));
    const bonus = supported && (requires || (round === LONG_LENGTH && hasAny(state,finalSupport.get(choice) ?? []))) ? 2 : undefined;
    return {choice,label,method,effect:lead.title,locked:supported ? undefined : requires?.hint,bonus};
  }) ?? [];
}

export function offersFor(state:Campaign, round:number) {
  return longScene(round)?.routes.map(({label,effect,proof},id)=>({id,label,effect,
    locked:!proof.length || hasAny(state,proof) ? undefined : `필요한 증거: ${proof.map(key=>leads.get(key)?.title).join(' 또는 ')}`,
  })) ?? [];
}

export function campaignView(state:Campaign,round:number,seat:number):CampaignView {
  const current = longScene(round);
  const scene = current && {title:current.title,art:current.art,location:current.location,description:current.description,
    objective:current.objective,lore:current.lore,cast:current.cast.map(({name,role,line})=>({name,role,line})),question:current.question};
  return {scene,phase:state.phase,options:actionsFor(state,round),offers:offersFor(state,round),
    voteCount:state.ballots.filter(v=>v !== null).length,voted:state.ballots[seat] !== null,
    clues:state.evidence.flatMap(id=>{const lead=leads.get(id);return lead ? [lead] : [];}), contacts:state.contacts,
    decisions:state.decisions,remarks:state.remarks,noteLimit:SEAT_NOTE_LIMIT};
}

export function resolveInvestigation(state:Campaign,round:number,choice:number,passed:boolean) {
  const action = longScene(round)?.actions.find(item=>item.choice === choice);
  if (!action) return;
  if (passed && !state.evidence.includes(action.lead.id)) state.evidence.push(action.lead.id);
  return passed ? `증거 · ${action.lead.title}: ${action.lead.detail}` : `조사 난항 · ${action.setback}`;
}

export function beginCouncil(state:Campaign,round:number, bots:boolean[]) {
  state.phase = 'council';
  const choices = offersFor(state,round).filter(option=>!option.locked);
  state.ballots = bots.map((isBot,seat)=>isBot ? choices[(round+seat)%choices.length].id : null);
}

export function finishCouncil(state:Campaign,round:number) {
  const scene = longScene(round);
  if (!scene || state.ballots.some(b=>b === null)) return;
  const votes:[number,number,number] = [0,0,0];
  state.ballots.forEach(v=>{if (v !== null) votes[v]++;});
  // On a three-way tie, preserve the evidence without granting new authority.
  const selected = votes.every(v=>v === 1) ? 2 : votes.indexOf(Math.max(...votes));
  const route = scene.routes[selected];
  const decision = {round,title:scene.title,label:route.label,detail:route.detail,votes,remarks:state.remarks};
  state.decisions.push(decision);
  if (route.contact && !state.contacts.includes(route.contact)) state.contacts.push(route.contact);
  state.phase = 'investigate'; state.ballots = [null,null,null]; state.remarks = [];
  return decision;
}
