import type { StoryEvent } from './story';

export type GoldervilleEventId = 'artifact' | 'workshop' | 'contact' | 'commission' | 'factory' | 'port' | 'market' | 'ledger' | 'recovery' | 'exchange';

const casey = {name:'케이시 클로버',role:'스팀포그 보안관',direction:'원리원칙을 중시하는 과묵한 마도공학·각인술 전문가. 짧은 격식체(–ㅂ니다)를 쓴다.'};
const dorothy = {name:'도로시 클로버',role:'스팀포그 부관',direction:'해맑고 친절하지만 권선징악에 단호하다. 치유학과 약학을 공부했으며 밝은 해요체(–여, –져)를 쓴다.'};
const jason = {name:'제이슨 클로버',role:'스팀포그 부관 겸 정보대장',direction:'표정 변화가 적고 추적과 정보 수집에 능하다. 단답형 존칭을 쓴다.'};

export const goldervilleEvents: Record<GoldervilleEventId,StoryEvent> = {
  artifact: {
    title:'입학식의 오작동', location:'아카데미 · 입학식장', art:'academy',
    description:'남부 교환학생이 시연하던 실습용 아티팩트가 떨리더니, 바닥에 불완전한 운송 인장을 비춰요. 입학 명부 옆에 놓인 운송 사본에도 같은 표식이 있어요. 황실 원본이 실렸던 화물의 기록이에요.',
    objective:'각인을 읽거나 시연을 맡은 교환학생의 이야기를 들어 보세요.',
    paths:[
      {choice:5,label:'아티팩트의 각인 해독하기',detail:'남부제 각인의 제작 표식을 복원했어요. 대조할 설계도가 마도공학 실습실에 있어요.',next:'workshop'},
      {choice:6,label:'교환학생에게 운송 경위 묻기',detail:'교환학생이 운송 사본을 건넨 학생의 자리를 알려 줬어요. 레지스탕스의 접촉선이에요.',next:'contact'},
    ],
    fallback:{label:'남부에서 다시 시작',detail:'각인과 증언을 확보하지 못했어요. 남은 건 발송지 골더빌름뿐이에요. 현지 식당 겸 여관에서 케이시가 여러분을 기다려요.',next:'commission'},
    extra:{choice:2,label:'과열이 가라앉을 때까지 실습대 지키기'},
  },
  workshop: {
    title:'각인과 다른 설계도', location:'아카데미 · 마도공학 실습실', art:'academy',
    description:'제작 설계도와 오작동한 각인이 한 획만 달라요. 원래 각인은 증기 공장의 생산대를 가리키지만, 덧새긴 표식은 남쪽 항구의 화물표와 닮았어요.',
    objective:'제작 번호나 항구 표식 중 하나를 확실한 단서로 삼으세요.',
    paths:[
      {choice:5,label:'제작 번호와 공장 설계도 대조하기',detail:'제작 번호가 골더빌름 제1도시의 증기 공장 생산대와 일치했어요.',next:'factory'},
      {choice:1,label:'설계도 사이에서 항구 화물표 찾기',detail:'덧새긴 표식과 같은 화물표를 찾았어요. 제2도시 항구에 정박한 증기 무역선의 표예요.',next:'port'},
    ],
    fallback:{label:'장인구역의 수리 영수증',detail:'제작지와 선박은 특정하지 못했어요. 하지만 아티팩트 상자에 남은 수리 영수증이 제3도시의 암시장 입구로 이어져요.',next:'market'},
    extra:{choice:3,label:'오작동 시연의 경위를 기록하기'},
  },
  contact: {
    title:'레지스탕스의 접촉선', location:'아카데미 · 교환학생 대기실', art:'hall',
    description:'교환학생이 소개한 연락책은 남부 운송 기록의 사본을 펼쳐요. 누군가 증기 무역선에서 내린 짐의 행선지를 바꿨고, 제5도시 중개인이 그 변경에 연루돼 있어요.',
    objective:'항구 하역 명부나 암시장 중개인의 신원을 확보하세요.',
    paths:[
      {choice:6,label:'연락책에게 하역 명부 사본 받기',detail:'명부에 남은 마지막 정박지가 제2도시 항구였어요.',next:'port'},
      {choice:5,label:'중개인의 거래 표식 읽기',detail:'거래 표식이 제3도시 출입구와 제5도시의 거래장을 가리켜요.',next:'market'},
    ],
    fallback:{label:'공장 반품표',detail:'연락이 끊겼어요. 대기실에 남은 반품표의 발행처는 제1도시 증기 공장이에요.',next:'factory'},
    extra:{choice:3,label:'운송 사본의 서로 다른 진술 비교하기'},
  },
  commission: {
    title:'보안관의 첫 의뢰', location:'골더빌름 제2도시 · 식당 겸 여관', art:'port', cast:[casey],
    description:'식당 단골인 케이시가 식지 않은 찻잔 곁에 운송표를 내려놓아요. “화물이 사라졌습니다. 원본보다 먼저, 화물표부터 확인합니다.” 공장 출고 기록과 장인구역의 인수표가 서로 맞지 않아요.',
    objective:'케이시와 운송표를 검토해 공장이나 암시장으로 이어지는 증거를 찾으세요.',
    paths:[
      {choice:5,label:'공장 출고 기록의 각인 대조하기',detail:'케이시가 일치하는 각인을 확인하고 제1도시 공장에 조사 협조를 요청했어요.',next:'factory'},
      {choice:6,label:'식당 주인에게 인수표를 맡긴 사람 묻기',detail:'식당 주인이 인수표를 맡긴 중개인의 행선지를 알려 줬어요. 제3도시에서 제5도시로 이어지는 입구예요.',next:'market'},
    ],
    fallback:{label:'항구의 미인수 화물',detail:'두 장부의 차이를 밝혀내지 못했어요. 케이시가 마지막으로 확인된 인수 장소인 제2도시 항구를 조사해 달라고 해요.',next:'port'},
    extra:{choice:3,label:'화물이 사라진 시각을 정리하기'},
  },
  factory: {
    title:'증기 공장의 이중 장부', location:'골더빌름 제1도시 · 증기 공장', art:'factory', cast:[casey],
    description:'증기 골렘이 작업대 사이를 지나갈 때마다 바닥이 울려요. 케이시는 같은 제작 번호가 서로 다른 출고표에 찍힌 걸 짚어요. 하나는 관청 보관용이고, 다른 하나는 제5도시 인수표와 맞물려요.',
    objective:'두 장부의 차이를 입증하거나 인수표의 거래 장소를 찾아내세요.',
    paths:[
      {choice:5,label:'중복된 출고 각인의 원본 가려내기',detail:'케이시가 이중 기록임을 확인했어요. 대조한 기록을 공개할 자리가 열려요.',next:'ledger'},
      {choice:1,label:'폐기된 인수표에서 거래 장소 찾기',detail:'인수표에 암시장의 거래 시간이 남아 있어요.',next:'exchange'},
    ],
    fallback:{label:'공장 출고 중단',detail:'공장 장부는 확보하지 못했어요. 항만에 화물과 같은 번호의 상자가 남았다는 제보가 들어와요.',next:'recovery'},
    extra:{choice:2,label:'골렘이 지나갈 때까지 출고대 지키기'},
  },
  port: {
    title:'안개 속 증기 무역선', location:'골더빌름 제2도시 · 남쪽 항구', art:'port', cast:[dorothy,jason],
    description:'뱃고동이 울리자 강경파와 스팀포그 사이의 말다툼도 잠시 잦아들어요. 도로시는 하역 인부를 안심시키고, 제이슨은 같은 번호가 붙은 상자의 행방을 좁혀요.',
    objective:'인부의 증언을 확보하거나 제이슨과 화물의 흔적을 확인하세요.',
    paths:[
      {choice:4,label:'제이슨과 마지막 하역 위치 확인하기',detail:'제이슨이 마지막으로 옮겨진 상자를 찾아냈어요. 출항 전 화물 대조가 가능해요.',next:'recovery'},
      {choice:6,label:'도로시와 하역 인부의 증언 받기',detail:'인부가 도로시에게 허위 인수 기록을 증언했어요. 증언과 명부를 공개할 수 있어요.',next:'ledger'},
    ],
    fallback:{label:'부두에 남은 인수표',detail:'상자와 증언을 놓쳤지만 비워진 부두에 제5도시 인수표가 떨어져 있어요.',next:'exchange'},
    extra:{choice:2,label:'안개가 걷힐 때까지 하역 장부 지키기'},
  },
  market: {
    title:'제5도시의 뒤바뀐 인수표', location:'골더빌름 제5도시 · 제2도시 지하', art:'market', cast:[jason],
    description:'제3도시에서 내려온 길 끝에 수로와 닫힌 상점들이 보여요. 제이슨이 게시판의 인수표를 가리켜요. 같은 번호가 오늘 밤의 거래 목록과 항구 반송 기록에 동시에 적혀 있어요.',
    objective:'거래 현장을 찾아가거나 반송 화물의 소재를 확인하세요.',
    paths:[
      {choice:5,label:'인수표와 오늘 밤 거래 목록 대조하기',detail:'가짜 인수표를 쓰는 중개인의 약속 장소를 확인했어요.',next:'exchange'},
      {choice:4,label:'제이슨과 반송 화물의 흔적 확인하기',detail:'반송 처리된 화물이 아직 항만에 있어요. 선박의 출항 전에 확인할 수 있어요.',next:'recovery'},
    ],
    fallback:{label:'흩어진 거래 목록',detail:'거래 장소와 반송 위치를 놓쳤어요. 남은 두 인수표를 도로시에게 넘겨 운송 기록으로 진위를 가려요.',next:'ledger'},
    extra:{choice:3,label:'인수표의 필체와 시각 받아 적기'},
  },
  ledger: {
    title:'운송 기록 공개', location:'골더빌름 제2도시 · 스팀포그 접수처', art:'port', cast:[casey,dorothy],
    description:'케이시는 원본 기록과 덧쓴 인수표를 나란히 펼쳐요. 도로시는 증언이 증거보다 먼저 소문이 되어 버리지 않도록 공개 범위를 확인해요.',
    objective:'뒤바뀐 운송 기록을 입증하거나 증언을 보호하며 공개하세요.',
    paths:[
      {choice:5,label:'황실 원본 운송표의 위조 각인 입증하기',ending:'위조 운송 기록 공개',detail:'가짜 인수표가 화물의 행선지를 바꿨다는 사실이 공개돼요. 스팀포그가 진짜 운송 기록을 등록해요.'},
      {choice:6,label:'도로시와 증언을 공개 기록에 올리기',ending:'증언으로 되찾은 기록',detail:'도로시가 증인의 신원을 보호하며 진술을 접수해요. 위조된 인수 기록은 정정되지만 화물 수색은 계속돼요.'},
    ],
    fallback:{label:'공개 보류',detail:'기록의 차이도 증언의 근거도 충분히 입증하지 못했어요. 케이시는 기록을 보존하고 공개를 보류해요.'},
    extra:{choice:3,label:'공개 전 기록의 사본 정리하기'},
  },
  recovery: {
    title:'출항 전 마지막 대조', location:'골더빌름 제2도시 · 증기 무역선 부두', art:'port', cast:[casey,jason],
    description:'출항 안내 종이 울려요. 제이슨이 지목한 상자에는 황실 운송표와 닮은 인장이 찍혀 있고, 케이시는 확인 전에는 누구도 상자를 인수할 수 없다고 못 박아요.',
    objective:'운송표와 상자를 대조해 화물을 회수하거나 출항 전에 보관 조치하세요.',
    paths:[
      {choice:5,label:'황실 운송표와 상자의 각인 대조하기',ending:'사라진 화물 회수',detail:'각인 대조로 진짜 화물을 확인했어요. 케이시가 황실 원본이 담긴 상자를 정식으로 인수해요.'},
      {choice:6,label:'선장에게 출항 전 보관 조치 요청하기',ending:'부두에 남은 화물',detail:'선장이 보관 조치를 받아들여요. 의심 화물은 출항하지 않고 스팀포그의 정식 확인을 기다려요.'},
    ],
    fallback:{label:'떠나 버린 무역선',detail:'종이 울리고 배가 떠나요. 상자를 붙잡지는 못했지만 제이슨의 운송 기록은 다음 항구로 이어져요.'},
    extra:{choice:2,label:'인수표가 섞이지 않도록 검사대 지키기'},
  },
  exchange: {
    title:'제5도시의 마지막 거래', location:'골더빌름 제5도시 · 지하 거래장', art:'market', cast:[dorothy,jason],
    description:'수로 건너 거래장에 램프 하나만 켜져 있어요. 제이슨이 거래품의 인수표 번호를 확인하고, 도로시는 중개인에게 직접 장부를 내놓을 마지막 기회를 줘요.',
    objective:'중개인의 장부를 확보하거나 인수표로 거래품의 정체를 확인하세요.',
    paths:[
      {choice:6,label:'도로시와 중개인에게 장부 제출 요구하기',ending:'드러난 거래망',detail:'중개인이 장부를 넘겨요. 위조 인수표가 오간 경로가 드러나고 스팀포그가 후속 조사를 맡아요.'},
      {choice:5,label:'거래품과 진짜 인수표 대조하기',ending:'암시장에서 멈춘 거래',detail:'진짜 인수표의 번호가 거래품과 일치해요. 거래가 중단되고 황실 원본을 실었던 화물이 증거로 남아요.'},
    ],
    fallback:{label:'꺼진 거래장의 램프',detail:'램프가 꺼지고 거래장에는 빈 자리만 남아요. 참가자들이 모은 인수표는 보안관의 미해결 기록에 남아요.'},
    extra:{choice:3,label:'거래장에 모인 사람들의 진술 기록하기'},
  },
};
