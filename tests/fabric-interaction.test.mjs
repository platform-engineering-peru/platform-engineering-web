import test from 'node:test';
import assert from 'node:assert/strict';
import {FABRIC_PERIOD} from '../src/modules/home/fabric-motion.ts';
import {impactTarget, advanceDrop, selectTools} from '../src/modules/home/fabric-interaction.ts';

test('a click reaches contact within 300ms from either half of the jump, without teleporting',()=>{
 for(let start=0;start<FABRIC_PERIOD*3;start+=.13){
  const target=impactTarget(start);let time=start,hits=0;
  for(let elapsed=0;elapsed<.3;elapsed+=.01){
   const step=advanceDrop(time,.01,target);assert.ok(Math.abs(step.time-time)<=.101);
   time=step.time;if(step.impacted){hits++;break;}
  }
  assert.equal(hits,1);assert.equal(time,target);
 }
});

test('every burst selects several distinct tools and changes its selection even with constant randomness',()=>{
 let previous=[];
 for(let i=0;i<20;i++){
  const next=selectTools(['argo','kubernetes','github','gitlab','backstage','port'],previous,()=>.5);
  assert.ok(next.length>=3 && next.length<=6);assert.equal(new Set(next).size,next.length);assert.notEqual(next.length,previous.length);assert.notDeepEqual([...next].sort(),[...previous].sort());previous=next;
 }
});

test('burst sizes cover three through seven logos while respecting small catalogs',()=>{
 const catalog=Array.from({length:12},(_,i)=>String(i));
 const sizes=new Set([0,.2,.4,.6,.8].map(value=>selectTools(catalog,[],()=>value).length));
 assert.deepEqual([...sizes].sort(),[3,4,5,6,7]);
 assert.deepEqual(selectTools([],[]),[]);
 assert.equal(selectTools(['a','b'],[]).length,2);
});
