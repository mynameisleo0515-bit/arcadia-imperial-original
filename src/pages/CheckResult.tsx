import { CircleCheck, CircleX, X } from 'lucide-react';
import type { Board } from '../arcadia';

export type CheckOutcome = {action:string; roll:number; total:number; target:number; passed:boolean; points:number};

// Use the confirmed roll already saved in the room, including for rooms started on older versions.
export function latestCheck(board:Board, justRolled = false): CheckOutcome | undefined {
  const name = board.players[board.me]?.name;
  if (!justRolled && board.players.filter(player=>player.name === name).length !== 1) return;
  for (let i=board.log.length-1;i>=0;i--) {
    const match = /^(.+) · ([^:]+): 주사위 (\d+), 능력치 보정 (-?\d+), 특성 보정 (-?\d+)(?:, 증거 보정 (\d+))?, 목표 (\d+) → (성공|실패)(?: \(\+(\d+)\))?(?: · |$)/u.exec(board.log[i]);
    if (!match || match[1] !== name) continue;
    const [, ,action,roll,base,trait,support,target,result,points] = match;
    return {action,roll:+roll,total:+roll + +base + +trait + Number(support ?? 0),target:+target,passed:result === '성공',points:board.missionRules ? 0 : Number(points ?? 0)};
  }
}

export function CheckResult({result, onDismiss}: {result:CheckOutcome; onDismiss?:()=>void}) {
  const passed = result.passed;
  const Icon = passed ? CircleCheck : CircleX;
  return <div className={onDismiss ? 'check-banner check-banner-pop' : 'check-banner'} data-verdict={passed ? 'pass' : 'fail'}>
    <div role={onDismiss ? 'status' : undefined} className="check-banner-content">
      <Icon aria-hidden="true"/>
      <div><p className="check-action">{result.action}</p><strong className="check-verdict">판정 {passed ? '성공' : '실패'}</strong>
      <p className="check-tally">주사위 {result.roll} · 합계 {result.total} / 기준 {result.target}{result.points ? ` · 승점 +${result.points}` : ''}</p></div>
    </div>
    {onDismiss && <button type="button" onClick={onDismiss} aria-label="판정 알림 닫기"><X aria-hidden="true" size={19}/></button>}
  </div>;
}
