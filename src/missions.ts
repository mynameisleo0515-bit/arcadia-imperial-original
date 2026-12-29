import { lastScene, type Board, type Mission, type SceneContext } from './arcadia';

export const missionBriefs = [
  '황위 계승의 근거가 될 증거를 확보하세요.',
  '누군가 감추려 한 위조와 거래의 증거를 확보하세요.',
  '원본이나 운송 정보의 행방을 바깥으로 전달할 단서를 확보하세요.',
];

const mission = (choice:number, description:string, achievement:string):Mission => ({choice,description,achievement});
const finalMissions: Record<string,readonly [Mission,Mission,Mission]> = {
  long:[
    mission(3,'참관인의 서명을 받아 계승 심사에 제출할 인장 확인서를 확보하세요.','계승 심사에 제출할 인장 확인서를 확보했어요.'),
    mission(5,'출고·시험·인수 기록을 맞춰 위조 항목을 입증하세요.','조작된 운송 항목에 대한 확인서를 남겼어요.'),
    mission(6,'원본의 실제 행방을 확인하고 외부 참관인에게 보호된 사본을 전달하세요.','원본의 행방을 외부 참관인에게 전달했어요.'),
  ],
  ledger:[
    mission(3,'공개 전 기록 사본에서 계승 심사에 쓸 인장 기록을 확보하세요.','계승 심사에 제출할 인장 기록을 확보했어요.'),
    mission(5,'위조 각인을 입증해 조작의 증거를 확보하세요.','운송표의 위조를 입증할 증거를 확보했어요.'),
    mission(6,'공개용 증언을 접수하는 동안 운송 경로가 담긴 증언 사본을 얻으세요.','운송 경로가 담긴 증언 사본을 확보했어요.'),
  ],
  recovery:[
    mission(5,'상자의 각인을 대조해 계승의 근거가 될 원본을 확인하세요.','원본의 정당한 인장을 확인했어요.'),
    mission(2,'검사대를 지키면서 섞이기 전의 두 인수표를 확보하세요.','인수표 조작의 증거를 확보했어요.'),
    mission(6,'선장에게 보관 조치를 요청하며 출항 기록 사본을 얻으세요.','선박의 출항 기록 사본을 확보했어요.'),
  ],
  exchange:[
    mission(5,'거래품과 진짜 인수표를 대조해 황실 운송 인장을 확인하세요.','거래 현장에서 황실 운송 인장을 확인했어요.'),
    mission(6,'중개인의 장부를 받아 위조 거래를 입증할 대목을 확보하세요.','중개인 장부에서 위조 거래의 증거를 확보했어요.'),
    mission(3,'거래장 진술에서 다음 운송 경로를 기록하세요.','다음 운송 경로를 알려 주는 진술을 확보했어요.'),
  ],
  tribunal:[
    mission(3,'심문에 답하며 계승 근거가 될 확인서를 확보하세요.','심문에서 계승 근거를 확보했어요.'),
    mission(5,'인장의 흔적을 대조해 위조 증거를 확보하세요.','인장 위조의 증거를 확보했어요.'),
    mission(6,'증언을 기록하며 원본의 소재가 담긴 사본을 얻으세요.','원본의 소재가 담긴 증언 사본을 확보했어요.'),
  ],
  crossing:[
    mission(6,'수문장의 통행 허가에서 계승 인장의 기록을 확보하세요.','계승 인장이 담긴 통행 허가를 확보했어요.'),
    mission(2,'초소를 지켜보며 허위 통행 기록의 단서를 찾으세요.','허위 통행 기록의 단서를 확보했어요.'),
    mission(4,'원본의 정보를 성문 밖에 전달할 우회로를 확인하세요.','성문 밖에 정보를 전달할 길을 확인했어요.'),
  ],
  standoff:[
    mission(3,'질문에 답하며 계승 근거가 될 대장의 확인을 얻으세요.','경비대장에게서 계승 근거를 확인받았어요.'),
    mission(5,'기록 검토를 요구해 위조 증거를 확보하세요.','기록 검토에서 위조 증거를 확보했어요.'),
    mission(6,'무사 통과를 협상해 원본 정보를 전할 길을 확보하세요.','원본 정보를 전할 통과 허가를 받았어요.'),
  ],
  legacy:[
    mission(6,'수문장을 설득해 계승 인장의 행방을 확인하세요.','계승 인장의 행방을 확인했어요.'),
    mission(5,'기록을 해독해 원본의 위조 증거를 확보하세요.','원본의 위조 증거를 확보했어요.'),
    mission(4,'감시망을 지나 원본 정보를 성문 밖으로 전달하세요.','원본 정보를 성문 밖으로 전달했어요.'),
  ],
};

export function finalMission(board:SceneContext & Pick<Board,'story'>, role:number):Mission | undefined {
  if (board.round < lastScene(board)) return;
  return (finalMissions[board.campaign ? 'long' : board.story?.events[3] ?? 'legacy'] ?? finalMissions.legacy)[role];
}
