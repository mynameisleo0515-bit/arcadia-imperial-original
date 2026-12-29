import { useEffect, useRef } from 'react';
import { dieHeight, dieWidth, faceForward, forwardRoll, paintDie, spin } from './d20Mesh';
import './d20.css';

export type DieState = { kind:'trait'|'combat'; phase:'waiting'|'rolling'|'landed'; value?:number; caption:string; started:number };
export const rollMs = 800;

const resting = {orientation:faceForward(20),x:0,lift:0};
const easeOut = (t:number) => 1-(1-t)**2;
const hop = (t:number,start:number,end:number,height:number) => {
  const p = (t-start)/(end-start);
  return p > 0 && p < 1 ? 4*p*(1-p)*height : 0;
};

export function D20({roll}: {roll:DieState | null}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pose = useRef(resting);
  const phase = roll?.phase;
  const started = roll?.started;
  const motion = phase === 'landed' ? 'rolling' : phase;
  const value = roll?.value && roll.value >= 1 && roll.value <= 20 ? roll.value : 20;
  useEffect(() => {
    let mounted = true;
    void document.fonts.load('16px Jua','0123456789').then(() => {
      const ctx = mounted ? canvas.current?.getContext('2d') : null;
      if (!ctx) return;
      const {orientation,x,lift} = pose.current;
      paintDie(ctx,orientation,x,lift);
    }).catch(() => {});
    return () => { mounted = false; };
  },[]);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2,0,0,2,0,0);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!motion || still) {
      pose.current = motion === 'waiting' ? pose.current : motion ? {...resting,orientation:faceForward(value)} : resting;
      paintDie(ctx,pose.current.orientation,0,0);
      return;
    }
    if (motion === 'waiting') return;
    const start = performance.now();
    const from = pose.current;
    const sign = from.x > 0 ? -1 : 1;
    const {axis,angle} = forwardRoll(from.orientation,value,sign);
    let frame = 0;
    function tick(now:number) {
      if (!ctx) return;
      const t = Math.max(0,Math.min(1,(now-start)/rollMs));
      const ease = easeOut(t);
      pose.current = {
        orientation:spin(from.orientation,axis,angle*ease),
        x:from.x+(sign*16-from.x)*ease,
        lift:hop(t,0,.43,13)+hop(t,.43,.70,4)+hop(t,.70,.86,1.3),
      };
      paintDie(ctx,pose.current.orientation,pose.current.x,pose.current.lift);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  },[motion,value,started]);
  return <div className="die-stage flex min-h-32 items-center gap-2 rounded-sm border border-[#857353] bg-[#171e30] p-3 sm:gap-4 sm:px-5">
    <div className="die-plinth" aria-hidden="true">
      <canvas ref={canvas} width={dieWidth*2} height={dieHeight*2} className="die-object"/>
    </div>
    <div role="status" className="min-w-0 space-y-1"><p className="text-sm text-[#e6be7c]">{roll?.caption ?? '20면체 주사위'}</p><p className="font-serif text-xl">{phase === 'waiting' || phase === 'rolling' ? '주사위를 굴리는 중…' : roll?.value !== undefined ? `결과 ${roll.value}` : '굴릴 준비가 됐어요'}</p></div>
  </div>;
}
