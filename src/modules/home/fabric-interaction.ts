import { FABRIC_PERIOD } from './fabric-motion';

/** Choose the nearest landing, reversing ascent smoothly instead of teleporting. */
export function impactTarget(time: number) {
  return Math.floor(time / FABRIC_PERIOD) * FABRIC_PERIOD + FABRIC_PERIOD / 2;
}
export function advanceDrop(time: number, delta: number, target: number) {
  const distance = target - time;
  const step = Math.min(Math.abs(distance), delta * 10);
  return { time: time + Math.sign(distance) * step, impacted: Math.abs(distance) <= step };
}
export function selectTools(tools: string[], previous: string[], random = Math.random) {
  const minimum=Math.min(3,tools.length),maximum=Math.min(7,tools.length);
  let count=minimum+Math.floor(random()*(maximum-minimum+1));
  if(count===previous.length && maximum>minimum) count=count===maximum?minimum:count+1;
  const shuffled = [...tools];
  for (let i=shuffled.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  const selected=shuffled.slice(0,count);
  if(selected.every(tool=>previous.includes(tool))) {
    const alternative=tools.find(tool=>!previous.includes(tool));
    if(alternative)selected[0]=alternative;
  }
  return selected;
}
