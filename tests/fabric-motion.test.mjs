import test from 'node:test';
import assert from 'node:assert/strict';
import {FABRIC_PERIOD, fabricHeight, fabricMotion} from '../src/modules/home/fabric-motion.ts';
import * as THREE from 'three';
import {fabricPoint} from '../src/modules/home/fabric-motion.ts';
import {fabricFrame} from '../src/modules/home/fabric-frame.ts';

test('the complete animated sheets stay inside the viewport with a visible margin', () => {
  for (const aspect of [.5, .75, 1/1.12, 1/1.08, 1.5, 2]) {
    const {halfWidth, halfHeight} = fabricFrame(aspect);
    const camera=new THREE.OrthographicCamera(-halfWidth,halfWidth,halfHeight,-halfHeight,.1,30);
    camera.position.set(0,6.45,9);camera.lookAt(0,.45,0);camera.updateMatrixWorld();
    for (let time=0;time<FABRIC_PERIOD;time+=.2) {
      for (let layer=0;layer<3;layer++) {
        for (let u=-1;u<=1;u+=.2) for (let v=-1;v<=1;v+=.2) {
          const p=fabricPoint(u,v,time,layer);
          const projected=new THREE.Vector3(p.x,p.y,p.z).applyAxisAngle(new THREE.Vector3(0,1,0),Math.PI/4).project(camera);
          assert.ok(Math.abs(projected.x)<.95 && Math.abs(projected.y)<.95, `visible hem at aspect ${aspect}`);
        }
      }
    }
  }
});

test('the emblem falls, compresses the textile, and rises again', () => {
  const apex = fabricMotion(0), contact = fabricMotion(FABRIC_PERIOD/2);
  assert.ok(apex.height > 1 && apex.pressure === 0);
  assert.ok(contact.height < -.25 && contact.pressure === 1);
  assert.ok(fabricMotion(FABRIC_PERIOD*.7).height > contact.height);
  assert.ok(fabricHeight(0,0,FABRIC_PERIOD/2,0) < -.25);
  assert.ok(Math.abs(fabricHeight(0,0,0,0)) < .001);
});

test('fabric motion and velocity are continuous at cycle boundaries', () => {
  for(let layer=0;layer<3;layer++) for(const [x,y] of [[0,0],[2,1],[-1,1]]) {
    const f=t=>fabricHeight(x,y,t,layer), h=.0001;
    assert.ok(Math.abs(f(0)-f(FABRIC_PERIOD))<1e-10);
    assert.ok(Math.abs((f(h)-f(0))/h-(f(FABRIC_PERIOD)-f(FABRIC_PERIOD-h))/h)<.001);
  }
  assert.ok(Math.abs(fabricMotion(0).height-fabricMotion(FABRIC_PERIOD).height)<1e-10);
});

test('the three fabric planes retain clearance throughout impact', () => {
  for(let t=0;t<FABRIC_PERIOD;t+=.025) for(let x=-2;x<=2;x+=.5) {
    const a=fabricHeight(x,0,t,0);
    const b=fabricHeight(x,0,t,1)-.48;
    const c=fabricHeight(x,0,t,2)-.96;
    assert.ok(a-b>.25 && b-c>.25);
  }
});

test('rounded cloth geometry is three-dimensional and the coin meets its center', async () => {
  const {fabricPoint, coinCenter} = await import('../src/modules/home/fabric-motion.ts');
  for(let t=0;t<FABRIC_PERIOD;t+=.05) {
    const center=fabricPoint(0,0,t,0);
    assert.ok(coinCenter(t)-.71 >= center.y-1e-8, 'coin never penetrates cloth');
    for(const [u,v] of [[1,1],[-1,1],[1,-1],[-1,-1]]) {
      const p=fabricPoint(u,v,t,0);
      assert.ok(Math.abs(p.x)<2.3 && Math.abs(p.z)<2, 'rounded corners');
      const below=fabricPoint(u,v,t,1);
      assert.ok(p.y-below.y>.25, 'layers remain separated');
    }
  }
  const contact=FABRIC_PERIOD/2;
  assert.ok(Math.abs(coinCenter(contact)-.71-fabricPoint(0,0,contact,0).y)<1e-8);
  assert.ok(Math.abs(fabricPoint(1,0,0,0).y-fabricPoint(-1,0,0,0).y)>.1, 'broad sculpted folds');
});

test('longer sheets retain generous air between every layer', () => {
  assert.ok(fabricPoint(1,0,0,0).x >= 2.25);
  for(let t=0;t<FABRIC_PERIOD;t+=.1) for(let u=-1;u<=1;u+=.25) for(let v=-1;v<=1;v+=.25) {
    for(let layer=0;layer<2;layer++) {
      assert.ok(fabricPoint(u,v,t,layer).y-fabricPoint(u,v,t,layer+1).y>.55);
    }
  }
});

test('coin completes a smooth turn, settles facing forward at contact and stays above cloth', async () => {
  const {coinPose}=await import('../src/modules/home/fabric-motion.ts');
  const contact=FABRIC_PERIOD/2;
  assert.ok(Math.abs(coinPose(FABRIC_PERIOD).yaw-coinPose(0).yaw-2*Math.PI)<1e-9);
  assert.ok(Math.abs(coinPose(contact).yaw)<1e-9);
  assert.ok(Math.abs(coinPose(contact+.0001).yaw-coinPose(contact-.0001).yaw)<1e-8);
  for(let t=0;t<FABRIC_PERIOD;t+=.05) {
    const pose=coinPose(t);
    const rotation=new THREE.Euler(Math.PI/2,pose.yaw,pose.bank,'YXZ');
    for(let a=0;a<2*Math.PI;a+=.1) for(const depth of [-.075,.075]) {
      const vertex=new THREE.Vector3(.71*Math.cos(a),depth,.71*Math.sin(a)).applyEuler(rotation);
      assert.ok(vertex.y+pose.height>=fabricPoint(0,0,t,0).y-1e-6);
    }
  }
});
