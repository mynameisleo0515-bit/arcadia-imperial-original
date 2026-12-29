import type { Art, Cast, Lead } from '../../src/campaign/types';

export type Investigation = {choice:number;label:string;method:string;lead:Lead;setback:string;requires?:{clue?:string;contact?:string;hint:string}};
export type Route = {label:string;effect:string;proof:string[];contact?:string;detail:string};
export type Scene = {
  title:string;art:Art;location:string;description:string;objective:string;lore:string;cast:readonly Cast[];question:string;
  actions:readonly [Investigation,Investigation,Investigation]; routes:readonly [Route,Route,Route];
};

export const clue = (id:string,title:string,detail:string):Lead => ({id,title,detail});
export const check = (choice:number,label:string,method:string,lead:Lead,setback:string,requires?:Investigation['requires']):Investigation => ({choice,label,method,lead,setback,requires});
export const deal = (label:string,effect:string,proof:string[],detail:string,contact?:string):Route => ({label,effect,proof,detail,contact});
export const say = (name:string,role:string,direction:string,line:string):Cast => ({name,role,direction,line});

export const casey = (line:string) => say('케이시 클로버','스팀포그 보안관 · 마도공학과 각인술','원리원칙을 지키는 실용주의자. 짧고 무뚝뚝한 –ㅂ니다 경어체.',line);
export const dorothy = (line:string) => say('도로시 클로버','스팀포그 부관 · 치유학과 약학','항상 미소를 띠고 해요체에 –여, –져 어미를 섞는다. 권선징악은 직접 실천한다.',line);
export const jason = (line:string) => say('제이슨 클로버','스팀포그 부관 · 정보대장','감정 표현이 적고, 단답 존칭을 쓴다. 미정인 경지는 말하지 않는다.',line);
export const alpha = (line:string) => say('알파','레지스탕스 리더 · 북부 출신 6서클 상위 마법사','연구에는 열정적이다. 동부에 위조 신분으로 논문을 내는 일은 함부로 드러내지 않는다.',line);
export const gamma = (line:string) => say('감마','레지스탕스 검사 · 북부 익스퍼트 중급','알파를 따라 동부로 망명했다. 걱정을 직설적으로 말한다.',line);
export const delta = (line:string) => say('델타','레지스탕스 전략가 · 남부 출신','마력은 없으나 5서클 수준의 이론을 갖췄다. 관찰, 가정, 결론을 나누어 말한다.',line);
