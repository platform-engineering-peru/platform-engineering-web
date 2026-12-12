import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { impactTarget, advanceDrop, selectTools } from './fabric-interaction';
import { FABRIC_PERIOD, fabricPoint, coinPose } from './fabric-motion';
import { fabricFrame } from './fabric-frame';

/** Project the approved raster's top face onto a decal without redrawing its contours. */
function approvedFace(image: HTMLImageElement) {
  const source=document.createElement('canvas');
  source.width=image.naturalWidth;source.height=image.naturalHeight;
  const context=source.getContext('2d',{willReadFrequently:true})!;
  context.drawImage(image,0,0);
  const pixels=context.getImageData(0,0,source.width,source.height).data;
  const output=document.createElement('canvas');output.width=output.height=768;
  const destination=output.getContext('2d')!;
  const mask=destination.createImageData(768,768);
  // Corners of the approved top slab: left, top, right, bottom. Undo its projection.
  for(let y=0;y<768;y++) for(let x=0;x<768;x++) {
    const u=.09+x/767*.84,v=.03+y/767*.94;
    const px=((1-u)*(1-v)*200+u*(1-v)*653+u*v*1108+(1-u)*v*657)/1254*(source.width-1);
    const py=((1-u)*(1-v)*439+u*(1-v)*175+u*v*437+(1-u)*v*697)/1254*(source.height-1);
    const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
    const green=(dx:number,dy:number)=>pixels[((iy+dy)*source.width+ix+dx)*4+1]/255;
    const g=green(0,0)*(1-fx)*(1-fy)+green(1,0)*fx*(1-fy)+green(0,1)*(1-fx)*fy+green(1,1)*fx*fy;
    const a=THREE.MathUtils.smoothstep(g,.66,.91),index=(y*768+x)*4;
    mask.data[index]=255;mask.data[index+1]=253;mask.data[index+2]=250;mask.data[index+3]=Math.round(a*255);
  }
  destination.putImageData(mask,0,0);
  return new THREE.CanvasTexture(output);
}

export async function mountFabricScene(root: HTMLElement) {
  const stage=root.querySelector<HTMLElement>('[data-fabric-stage]')!;
  const button=root.querySelector<HTMLButtonElement>('[data-fabric-pause]')!;
  const label=button.querySelector<HTMLElement>('[data-fabric-label]')!;
  const icon=button.querySelector<HTMLElement>('[data-fabric-icon]')!;
  const hit=root.querySelector<HTMLButtonElement>('[data-fabric-hit]')!;
  const particles=root.querySelector<HTMLElement>('[data-fabric-particles]')!;
  const status=root.querySelector<HTMLElement>('[data-fabric-status]')!;
  const tools: {name:string;src:string}[]=JSON.parse(root.dataset.tools || '[]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const controller=new AbortController(),{signal}=controller;
  let renderer:THREE.WebGLRenderer;
  try {renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});} catch {return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.65;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.className='fabric-scene__canvas';
  renderer.domElement.setAttribute('aria-hidden','true');
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-3,3,3.2,-3.2,.1,30);
  camera.position.set(0,6.45,9);camera.lookAt(0,.45,0);
  const resources:{dispose:()=>void}[]=[];
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();
  // Keep the approved studio exposure across RoomEnvironment version changes.
  room.traverse(object=>{if(object instanceof THREE.PointLight)object.intensity=5;});
  const environment=pmrem.fromScene(room,.04);
  scene.environment=environment.texture;
  room.dispose();pmrem.dispose();resources.push(environment);
  scene.add(new THREE.HemisphereLight(0xffffff,0x594a7b,1.2));
  const key=new THREE.DirectionalLight(0xffffff,2);
  key.position.set(-3,7,4);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=4;key.shadow.camera.bottom=-4;key.shadow.bias=-.001;key.shadow.normalBias=.025;key.shadow.radius=3;scene.add(key);
  const rim=new THREE.DirectionalLight(0xffffff,.7);rim.position.set(4,2,1);scene.add(rim);
  let clothTexture:THREE.Texture,master:THREE.Texture;
  try {
    const loader=new THREE.TextureLoader();
    [clothTexture,master]=await Promise.all([loader.loadAsync(root.dataset.cloth!),loader.loadAsync(root.dataset.face!)]);
  } catch {resources.forEach(r=>r.dispose());renderer.dispose();return;}
  clothTexture.colorSpace=THREE.SRGBColorSpace;
  clothTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  resources.push(clothTexture,master);
  if(!(master.image instanceof HTMLImageElement)){resources.forEach(r=>r.dispose());renderer.dispose();return;}
  const logo=approvedFace(master.image);logo.colorSpace=THREE.SRGBColorSpace;
  logo.anisotropy=clothTexture.anisotropy;resources.push(logo);

  // Real geometry and normals give broad satin-matte folds their depth.
  // The shared profile prevents adjacent layers intersecting during impact.
  const shadowHeight={value:1};
  const cloths=[0x5b2eff,0x00d96e,0xc4b5fd].map((color)=>{
    const geometry=new THREE.PlaneGeometry(2,2,80,80);
    const original=new Float32Array(geometry.attributes.position.array);
    const material=new THREE.MeshStandardMaterial({color,roughness:.87,metalness:0,side:THREE.DoubleSide,envMapIntensity:.18});
    // A broad, height-aware penumbra avoids jagged shadow-map edges on moving cloth.
    material.onBeforeCompile=shader=>{
      shader.uniforms.uCoinHeight=shadowHeight;
      shader.vertexShader='varying vec3 vFabricWorld;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFabricWorld=(modelMatrix*vec4(position,1.0)).xyz;');
      shader.fragmentShader='uniform float uCoinHeight; varying vec3 vFabricWorld;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float gap=max(0.0,uCoinHeight-0.71-vFabricWorld.y);
        vec2 center=vec2(0.30,-0.40)*(gap+0.35);
        vec2 footprint=(vFabricWorld.xz-center)/vec2(0.42+gap*0.21,0.28+gap*0.17);
        float shade=exp(-dot(footprint,footprint)*1.5)*(0.24/(1.0+gap*0.75));
        diffuseColor.rgb*=1.0-shade;
      `);
    };
    const mesh=new THREE.Mesh(geometry,material);
    mesh.rotation.y=Math.PI/4;
    mesh.castShadow=true;mesh.receiveShadow=true;
    scene.add(mesh);resources.push(geometry,material);
    return {mesh,original};
  });

  const badge=new THREE.Group();
  // Rounded ceramic rim, rather than a sharp cylinder edge.
  const profile=[new THREE.Vector2(0,-.075)];
  for(let i=0;i<=24;i++) {
    const angle=-Math.PI/2+i*Math.PI/24;
    profile.push(new THREE.Vector2(.65+.06*Math.cos(angle),.075*Math.sin(angle)));
  }
  profile.push(new THREE.Vector2(0,.075));
  const discGeometry=new THREE.LatheGeometry(profile,192);
  const ceramic=new THREE.MeshPhysicalMaterial({color:0x5b2eff,roughness:.22,metalness:.32,
    clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.9,
    iridescence:.65,iridescenceIOR:1.38,iridescenceThicknessRange:[180,360]});
  const shimmer={value:0};
  ceramic.onBeforeCompile=shader=>{
    shader.uniforms.uShimmer=shimmer;
    shader.vertexShader='varying vec3 vCoinPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCoinPosition=position;');
    shader.fragmentShader='uniform float uShimmer; varying vec3 vCoinPosition;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float sweep=0.5+0.5*sin(vCoinPosition.x*3.5+vCoinPosition.z*2.0-uShimmer*0.8);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.546,0.462,0.982),0.55*sweep);
      float edgeBand=pow(0.5+0.5*sin(vCoinPosition.x*4.0-vCoinPosition.z*3.0+uShimmer*0.65),10.0);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.0,0.695,0.157),0.16*edgeBand*sweep);
      float grain=fract(sin(dot(floor(vCoinPosition.xz*380.0),vec2(12.9898,78.233)))*43758.5453);
      float frost=smoothstep(0.985,1.0,grain)*pow(sweep,12.0);
      diffuseColor.rgb+=vec3(0.16)*frost;
    `);
  };
  ceramic.customProgramCacheKey=()=> 'ukuku-frost-v1';
  const disc=new THREE.Mesh(discGeometry,ceramic);disc.castShadow=false;badge.add(disc);
  // Preserve Ukuku on the obverse and show the Peruvian flag on the reverse.
  const faceGeometry=new THREE.PlaneGeometry(1.27,1.27);
  const faceMaterial=new THREE.MeshPhysicalMaterial({map:logo,transparent:true,depthWrite:false,
    roughness:.28,metalness:.12,clearcoat:.8,envMapIntensity:.4,polygonOffset:true,polygonOffsetFactor:-1});
  const flagCanvas=document.createElement('canvas');flagCanvas.width=flagCanvas.height=768;
  const flagContext=flagCanvas.getContext('2d')!;
  flagContext.fillStyle='#E61530';flagContext.fillRect(0,0,768,768);
  flagContext.fillStyle='#FFFFFF';flagContext.fillRect(256,0,256,768);
  // Enamel inset with a restrained pearl highlight, leaving the violet coin visible.
  const pearl=flagContext.createLinearGradient(0,0,768,768);
  pearl.addColorStop(0,'rgba(255,255,255,.32)');pearl.addColorStop(.45,'rgba(255,255,255,0)');pearl.addColorStop(1,'rgba(55,15,85,.16)');
  flagContext.fillStyle=pearl;flagContext.fillRect(0,0,768,768);
  const flagTexture=new THREE.CanvasTexture(flagCanvas);flagTexture.colorSpace=THREE.SRGBColorSpace;
  flagTexture.anisotropy=logo.anisotropy;
  const flagGeometry=new THREE.CircleGeometry(.565,160);
  const flagMaterial=new THREE.MeshPhysicalMaterial({map:flagTexture,roughness:.22,metalness:.18,iridescence:.22,iridescenceIOR:1.38,iridescenceThicknessRange:[180,360],
    clearcoat:.8,clearcoatRoughness:.15,envMapIntensity:.4,polygonOffset:true,polygonOffsetFactor:-1});
  resources.push(flagTexture,flagGeometry,flagMaterial);
  for(const side of [1,-1]) {
    const face=side===1?new THREE.Mesh(faceGeometry,faceMaterial):new THREE.Mesh(flagGeometry,flagMaterial);
    face.rotation.x=-side*Math.PI/2;face.rotation.z=side<0?Math.PI:0;face.position.y=side*.076;
    badge.add(face);
  }
  const rimGeometry=new THREE.TorusGeometry(.648,.008,12,160);
  const rimMaterial=new THREE.MeshPhysicalMaterial({color:0xc4b5fd,metalness:.7,roughness:.18,envMapIntensity:1});
  for(const side of [1,-1]) {
    const ring=new THREE.Mesh(rimGeometry,rimMaterial);
    ring.rotation.x=Math.PI/2;ring.position.y=side*.076;badge.add(ring);
  }
  scene.add(badge);
  resources.push(discGeometry,ceramic,faceGeometry,faceMaterial,rimGeometry,rimMaterial);

  let frame=0,last=0,time=0,visible=false,paused=false,disposed=false;
  let dropTarget:number|null=null, previousTools:string[]=[];
  type Particle={element:HTMLElement;age:number;side:number;level:number;speed:number;rise:number;offset:number;logo:boolean};
  const dust:Particle[]=[];
  const project=(x:number,y:number,z:number)=>{
    const point=new THREE.Vector3(x,y,z).project(camera);
    return {x:(point.x+1)*stage.clientWidth/2,y:(1-point.y)*stage.clientHeight/2};
  };
  const clearDust=()=>{dust.forEach(p=>p.element.remove());dust.length=0;};
  const burst=()=>{
    clearDust();
    previousTools=selectTools(tools.map(tool=>tool.name),previousTools);
    const selected=previousTools.map(name=>tools.find(tool=>tool.name===name)!);
    status.textContent=selected.map(tool=>tool.name).join(', ');
    for(let i=0;i<32;i++) {
      const logo=i<selected.length;
      const element=document.createElement('span');element.className=logo?'tool-bubble':'tool-dust';
      if(logo){const img=document.createElement('img');img.src=selected[i].src;img.alt='';element.append(img);}
      particles.append(element);
      dust.push({element,age:reduced.matches||paused?.5:0,side:i%2?1:-1,level:i%4<2?-.45:-1.25,speed:.6+Math.random()*.8,rise:.4+Math.random()*.7,offset:logo&&i>=4?.65:0,logo});
    }
  };
  const paintDust=()=>{
    for(const p of dust) {
      const progress=Math.min(1,p.age/1.8);
      const pos=project(p.side*(1.65+p.offset+progress*p.speed),p.level+Math.sin(progress*Math.PI)*p.rise,.6);
      p.element.style.left=`${pos.x}px`;p.element.style.top=`${pos.y}px`;
      const fade=reduced.matches?1:Math.min(1,progress*10)*(1-Math.pow(progress,3));
      p.element.style.opacity=String(fade);
      p.element.style.transform=`translate(-50%,-50%) scale(${p.logo?.65+.35*Math.sin(progress*Math.PI):1})`;
    }
  };
  const paint=()=>{
    const pose=coinPose(time);
    cloths.forEach(({mesh,original},layer)=>{
      const position=mesh.geometry.attributes.position;
      for(let i=0;i<position.count;i++) {
        const point=fabricPoint(original[i*3],original[i*3+1],time,layer);
        position.setXYZ(i,point.x,point.y,point.z);
      }
      position.needsUpdate=true;mesh.geometry.computeVertexNormals();
    });
    badge.position.y=pose.height;
    badge.rotation.set(Math.PI/2,pose.yaw,pose.bank,'YXZ');
    shimmer.value=time;shadowHeight.value=pose.height;
    const center=project(0,pose.height,0);
    hit.style.left=`${center.x}px`;hit.style.top=`${center.y}px`;
    const diameter=Math.max(44,stage.clientWidth*.78/camera.right);
    hit.style.width=hit.style.height=`${diameter}px`;
    paintDust();
    renderer.render(scene,camera);
  };
  const running=()=>visible&&!paused&&!reduced.matches&&!document.hidden&&!disposed;
  const tick=(now:number)=>{
    frame=0;if(!running()){last=0;return;}
    const delta=last?Math.min((now-last)/1000,.04):0;last=now;
    if(dropTarget!==null){
      const drop=advanceDrop(time,delta,dropTarget);time=drop.time;
      if(drop.impacted){dropTarget=null;hit.setAttribute('aria-busy','false');burst();}
    } else time+=delta;
    dust.forEach(p=>p.age+=delta);
    if(dust.length && dust.every(p=>p.age>=1.8))clearDust();
    paint();frame=requestAnimationFrame(tick);
  };
  const update=()=>{
    cancelAnimationFrame(frame);frame=0;last=0;
    button.hidden=reduced.matches;button.setAttribute('aria-pressed',String(paused));
    label.textContent=(paused?button.dataset.resumeLabel:button.dataset.pauseLabel)!;icon.textContent=paused?'▷':'Ⅱ';
    if(reduced.matches){dropTarget=null;hit.setAttribute('aria-busy','false');time=FABRIC_PERIOD/2;clearDust();paint();}
    if(running())frame=requestAnimationFrame(tick);
  };
  const resize=()=>{
    if(disposed)return;
    const width=stage.clientWidth,height=stage.clientHeight;if(!width||!height)return;
    renderer.setSize(width,height,false);
    const {halfHeight,halfWidth}=fabricFrame(width/height);
    camera.left=-halfWidth;camera.right=halfWidth;camera.top=halfHeight;camera.bottom=-halfHeight;camera.updateProjectionMatrix();paint();
  };
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();},{threshold:.05});
  const size=new ResizeObserver(resize);
  const cleanup=()=>{if(disposed)return;disposed=true;cancelAnimationFrame(frame);observer.disconnect();size.disconnect();controller.abort();clearDust();hit.hidden=true;resources.forEach(r=>r.dispose());renderer.dispose();renderer.domElement.remove();root.classList.remove('is-rendered');button.hidden=true;};
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();cleanup();},{signal});
  hit.addEventListener('click',()=>{
    if(dropTarget!==null)return;
    if(reduced.matches || paused){time=impactTarget(time);burst();paint();return;}
    dropTarget=impactTarget(time);hit.setAttribute('aria-busy','true');update();
  },{signal});
  button.addEventListener('click',()=>{paused=!paused;update();},{signal});
  reduced.addEventListener('change',update,{signal});document.addEventListener('visibilitychange',update,{signal});
  document.addEventListener('astro:before-swap',cleanup,{once:true,signal});
  stage.append(renderer.domElement);resize();root.classList.add('is-rendered');hit.hidden=false;size.observe(stage);observer.observe(root);update();
}
