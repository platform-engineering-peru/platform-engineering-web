/**
 * Timeline Hall — a first-person walk along a curved gallery where every
 * community gathering hangs in chronological order. Inspired by curved
 * gallery passages: unlit materials, gradient walls, picture lights from
 * above, eased camera glides. The corridor is a real timeline: a light rail
 * runs along the floor, month names are painted across it and a beacon marks
 * today. Walking forward moves into the future.
 */
import * as THREE from "three";
import type { HallCopy, HallItem } from "./types";
import {
  drawFloorMonth,
  drawLabel,
  drawPictureLight,
  drawPoster,
  drawTodayLabel,
} from "./posters";

const R = 18;
const RIN = 12.2;
const H = 6.2;
const PW = 1.36;
const PH = (1.36 * 763) / 567;
const PY = 1.95;
const RAIL = 15.1;

const easeQuad = (t: number) => 1 - (1 - t) ** 2;
const easeCubic = (t: number) => 1 - (1 - t) ** 3;
const easeQuart = (t: number) => 1 - (1 - t) ** 4;
const easeExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

interface Pose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

interface Station {
  index: number;
  item: HallItem;
  th: number;
  wall: "outer" | "inner";
  group: THREE.Group;
  poster: THREE.Mesh;
  frame: THREE.Mesh;
  glow: THREE.Mesh;
  shadow: THREE.Mesh;
  label: THREE.Mesh;
  canvas: HTMLCanvasElement;
}

interface Palette {
  bg: string;
  outer: Array<[number, string]>;
  inner: Array<[number, string]>;
  floor: Array<[number, string]>;
  ceiling: string;
  ink: string;
  rail: string;
  railGlow: string;
  floorInk: string;
  shadow: string;
  frames: Record<"own" | "guest" | "past" | "cta", string>;
  lights: Record<"own" | "guest" | "past" | "cta", [number, number, number]>;
  lightStrength: number;
  additive: boolean;
}

const NIGHT: Palette = {
  bg: "#090C20",
  outer: [
    [0, "#050714"],
    [0.2, "#0D112C"],
    [0.6, "#0F1434"],
    [0.86, "#0A0E26"],
    [1, "#040610"],
  ],
  inner: [
    [0, "#07091A"],
    [0.3, "#12183E"],
    [0.8, "#0D1230"],
    [1, "#050714"],
  ],
  floor: [
    [0, "#050713"],
    [0.55, "#0B0F2A"],
    [1, "#07091C"],
  ],
  ceiling: "#090C22",
  ink: "#FFFFFF",
  rail: "#5B2EFF",
  railGlow: "#7B61FF",
  floorInk: "rgba(196, 181, 253, 0.16)",
  shadow: "rgba(3, 4, 14, 0.62)",
  frames: { own: "#5B2EFF", guest: "#00D96E", past: "#6C67A0", cta: "#C4B5FD" },
  lights: {
    own: [123, 97, 255],
    guest: [0, 217, 110],
    past: [196, 181, 253],
    cta: [196, 181, 253],
  },
  lightStrength: 1,
  additive: true,
};

const DAY: Palette = {
  bg: "#F0EEFA",
  outer: [
    [0, "#E2DEF4"],
    [0.2, "#F2F0FB"],
    [0.6, "#F7F6FC"],
    [0.86, "#EBE8F7"],
    [1, "#DCD6F0"],
  ],
  inner: [
    [0, "#E6E2F6"],
    [0.3, "#FFFFFF"],
    [0.8, "#F5F3FC"],
    [1, "#DFDAF2"],
  ],
  floor: [
    [0, "#DAD4F0"],
    [0.55, "#E8E4F7"],
    [1, "#DFDAF2"],
  ],
  ceiling: "#EFEDF9",
  ink: "#090C20",
  rail: "#5B2EFF",
  railGlow: "#7B61FF",
  floorInk: "rgba(91, 46, 255, 0.18)",
  shadow: "rgba(9, 12, 32, 0.28)",
  frames: { own: "#5B2EFF", guest: "#00D96E", past: "#918DB8", cta: "#7B61FF" },
  lights: {
    own: [236, 232, 255],
    guest: [221, 251, 236],
    past: [236, 235, 245],
    cta: [255, 255, 255],
  },
  lightStrength: 1,
  additive: false,
};

function isDark(): boolean {
  return document.documentElement.dataset.theme !== "light";
}

function gradientTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function floorTexture(stops: Array<[number, string]>): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(512, 512, (512 * RIN) / R, 512, 512, 512);
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function radialTexture(color: string, solidTo: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 128 * solidTo, 128, 128, 128);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function beamTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const h = ctx.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, "rgba(0,217,110,0)");
  h.addColorStop(0.42, "rgba(0,217,110,0.55)");
  h.addColorStop(0.5, "rgba(210,255,232,1)");
  h.addColorStop(0.58, "rgba(0,217,110,0.55)");
  h.addColorStop(1, "rgba(0,217,110,0)");
  ctx.fillStyle = h;
  ctx.fillRect(0, 0, 64, 512);
  ctx.globalCompositeOperation = "destination-in";
  const v = ctx.createLinearGradient(0, 0, 0, 512);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(0.45, "rgba(0,0,0,0.65)");
  v.addColorStop(1, "rgba(0,0,0,1)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 64, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Quad lying on the floor between two radii along one angle. */
function floorStrip(r1: number, r2: number, th: number, half: number, y = 0.006): THREE.BufferGeometry {
  const n = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
  const t = new THREE.Vector3(Math.sin(th), 0, -Math.cos(th));
  const a = n.clone().multiplyScalar(r1);
  const b = n.clone().multiplyScalar(r2);
  const pts = [
    a.clone().addScaledVector(t, -half),
    b.clone().addScaledVector(t, -half),
    b.clone().addScaledVector(t, half),
    a.clone().addScaledVector(t, half),
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, y, p.z]), 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

export interface HallSceneOptions {
  host: HTMLElement;
  items: HallItem[];
  startIndex: number;
  todayIndex: number;
  copy: HallCopy;
  mark: HTMLImageElement | null;
  reducedMotion: boolean;
  small: () => boolean;
  onHint: (state: "walk" | "focus") => void;
  onPill: (show: boolean, x?: number, y?: number) => void;
  onOpen: (index: number, rect: DOMRect) => void;
  onProgress: (position: number, atToday: boolean) => void;
  canCaptureWheel: () => boolean;
}

export interface HallScene {
  goTo: (index: number) => void;
  goToToday: () => void;
  step: (dir: 1 | -1) => void;
  focus: (index: number, instant?: boolean) => void;
  stepBack: () => void;
  setActive: (active: boolean) => void;
  posterCanvas: (index: number) => HTMLCanvasElement;
  focusedIndex: () => number | null;
  destroy: () => void;
}

export function createHallScene(opts: HallSceneOptions): HallScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  opts.host.prepend(renderer.domElement);

  let pal = isDark() ? NIGHT : DAY;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(pal.bg);
  scene.fog = new THREE.Fog(pal.bg, 10, 46);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.05, 100);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(o: T) => (disposables.push(o), o);

  // Architecture.
  const outerMat = new THREE.MeshBasicMaterial({ map: gradientTexture(pal.outer), side: THREE.BackSide });
  const outer = new THREE.Mesh(track(new THREE.CylinderGeometry(R, R, H, 160, 1, true)), outerMat);
  outer.position.y = H / 2;
  const innerMat = new THREE.MeshBasicMaterial({ map: gradientTexture(pal.inner), side: THREE.FrontSide });
  const inner = new THREE.Mesh(track(new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true)), innerMat);
  inner.position.y = H / 2;
  const floorMat = new THREE.MeshBasicMaterial({ map: floorTexture(pal.floor) });
  const floor = new THREE.Mesh(track(new THREE.CircleGeometry(R, 160)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  const ceilMat = new THREE.MeshBasicMaterial({ color: pal.ceiling, side: THREE.BackSide });
  const ceiling = new THREE.Mesh(track(new THREE.CircleGeometry(R, 160)), ceilMat);
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.y = H;
  scene.add(outer, inner, floor, ceiling);

  // Timeline layout: alternate walls, extra breathing room at month changes & Today threshold.
  const items = opts.items;
  const firstUpIdx = items.findIndex((it) => !it.isCta && !it.past);
  let step = (Math.PI * 2) / 40;
  const gates: Array<{ th: number; month: string; year: string }> = [];
  const raw: number[] = [];
  let rawToday = 0;
  let th = 0;
  items.forEach((item, i) => {
    const prev = items[i - 1];
    const monthKey = item.day.slice(0, 7);
    if (i === firstUpIdx && i > 0) {
      th -= step * 0.85;
      rawToday = th;
      th -= step * 0.55;
    }
    if (!item.isCta && (!prev || prev.day.slice(0, 7) !== monthKey)) {
      th -= i === 0 ? 0 : step * 0.75;
      gates.push({ th: th + step * 0.45, month: item.monthLong, year: item.year });
      th -= step * 0.45;
    } else if (i > 0) th -= step;
    raw.push(th);
  });
  if (firstUpIdx === 0) rawToday = (raw[0] ?? 0) + step * 0.9;
  else if (firstUpIdx < 0) rawToday = (raw[raw.length - 1] ?? 0) - step * 0.9;

  const span = Math.abs((raw[0] ?? 0) - (raw[raw.length - 1] ?? 0)) + step * 2;
  const scale = span > Math.PI * 1.75 ? (Math.PI * 1.75) / span : 1;
  step *= scale;
  const angles = raw.map((a) => a * scale);
  const thToday = rawToday * scale;
  gates.forEach((g) => (g.th *= scale));
  const D = () => (opts.small() && window.innerHeight > window.innerWidth ? 0.14 + 0.9 * step : 0.14);
  const thMax = () => Math.max(angles[0], thToday) + D() + step * 0.6;
  const thMin = () => Math.min(angles[angles.length - 1], thToday) + D() - step * 0.4;

  // Floor rail, LED baselines, ticks.
  const railGroup = new THREE.Group();
  scene.add(railGroup);
  const railMats: THREE.MeshBasicMaterial[] = [];
  const glowMats: THREE.MeshBasicMaterial[] = [];
  const arcStart = angles[0] + step * 2.2;
  const arcEnd = angles[angles.length - 1] - step * 1.2;
  const ring = (r1: number, r2: number, mat: THREE.Material, y: number, full = false) => {
    const g = full
      ? new THREE.RingGeometry(r1, r2, 256, 1)
      : new THREE.RingGeometry(r1, r2, 256, 1, -arcStart, arcStart - arcEnd);
    const m = new THREE.Mesh(track(g), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    railGroup.add(m);
    return m;
  };
  const coreMat = new THREE.MeshBasicMaterial({ color: pal.rail, transparent: true, opacity: 0.95, depthWrite: false });
  railMats.push(coreMat);
  ring(RAIL - 0.025, RAIL + 0.025, coreMat, 0.01);
  [0.09, 0.18, 0.32, 0.5].forEach((w, k) => {
    const m = new THREE.MeshBasicMaterial({
      color: pal.railGlow,
      transparent: true,
      opacity: 0.16 - k * 0.032,
      depthWrite: false,
      blending: pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    glowMats.push(m);
    ring(RAIL - w, RAIL + w, m, 0.008 - k * 0.001);
  });
  const ledMat = new THREE.MeshBasicMaterial({ color: pal.railGlow, transparent: true, opacity: 0.35, depthWrite: false });
  glowMats.push(ledMat);
  ring(R - 0.08, R - 0.03, ledMat, 0.012, true);
  ring(RIN + 0.03, RIN + 0.08, ledMat, 0.012, true);

  const tickMat = new THREE.MeshBasicMaterial({ color: pal.rail, transparent: true, opacity: 0.4, depthWrite: false });
  const nodeMat = new THREE.MeshBasicMaterial({ color: pal.rail, transparent: true, opacity: 1, depthWrite: false });
  railMats.push(tickMat, nodeMat);
  const nodeGeo = track(new THREE.CircleGeometry(0.1, 32));

  // Stations.
  const lightTextures = new Map<string, THREE.CanvasTexture>();
  const lightTexture = (key: "own" | "guest" | "past" | "cta") => {
    const id = `${key}-${pal === NIGHT ? "n" : "d"}`;
    if (!lightTextures.has(id)) {
      const t = new THREE.CanvasTexture(drawPictureLight(pal.lights[key], pal.lightStrength));
      t.colorSpace = THREE.SRGBColorSpace;
      lightTextures.set(id, t);
    }
    return lightTextures.get(id)!;
  };
  const shadowTexNight = track(radialTexture(NIGHT.shadow, 0.25));
  const shadowTexDay = track(radialTexture(DAY.shadow, 0.25));
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const posterGeo = track(new THREE.PlaneGeometry(PW, PH));
  const frameGeo = track(new THREE.BoxGeometry(PW + 0.07, PH + 0.07, 0.06));
  const shadowGeo = track(new THREE.PlaneGeometry(PW * 1.25, PH * 1.18));
  const labelGeo = track(new THREE.PlaneGeometry(0.92, (0.92 * 260) / 640));
  const realCount = items.filter((i) => !i.isCta).length;

  const keyOf = (item: HallItem) => (item.isCta ? "cta" : item.past ? "past" : item.kind);

  const stations: Station[] = items.map((item, index) => {
    const wall: "outer" | "inner" = index % 2 === 0 ? "outer" : "inner";
    const a = angles[index];
    const group = new THREE.Group();
    if (wall === "outer") {
      group.position.set((R - 0.02) * Math.cos(a), 0, (R - 0.02) * Math.sin(a));
      group.lookAt(0, 0, 0);
    } else {
      group.position.set((RIN + 0.02) * Math.cos(a), 0, (RIN + 0.02) * Math.sin(a));
      group.lookAt(group.position.x * 2, 0, group.position.z * 2);
    }
    // Picture light bent flush to the wall curve.
    const glowGeo = track(new THREE.PlaneGeometry(1.75 * PW, 1.6 * PH, 32, 1));
    const rr = wall === "outer" ? R - 0.02 : RIN + 0.02;
    const sign = wall === "outer" ? 1 : -1;
    const pos = glowGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v);
      pos.setZ(v, sign * (rr - Math.sqrt(rr * rr - x * x)));
    }
    pos.needsUpdate = true;
    const glow = new THREE.Mesh(
      glowGeo,
      new THREE.MeshBasicMaterial({ map: lightTexture(keyOf(item)), transparent: true, depthWrite: false }),
    );
    glow.position.set(0, PY + 0.276 * PH, 0.005);
    const shadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({ map: pal === NIGHT ? shadowTexNight : shadowTexDay, transparent: true, depthWrite: false }),
    );
    shadow.position.set(0.05, PY - 0.06, 0.01);
    const frame = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ color: pal.frames[keyOf(item)] }));
    frame.position.set(0, PY, 0.045);
    const canvas = drawPoster(item, index, realCount, opts.mark);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    track(tex);
    const poster = new THREE.Mesh(posterGeo, new THREE.MeshBasicMaterial({ map: tex }));
    poster.position.set(0, PY, 0.077);
    const labelTex = new THREE.CanvasTexture(drawLabel(item, pal.ink));
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false }));
    label.position.set(-PW / 2 + 0.46, PY - PH / 2 - 0.42, 0.02);
    group.add(glow, shadow, frame, poster, label);
    scene.add(group);

    // Rail node + strip towards the wall it belongs to.
    if (!item.isCta) {
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.rotation.x = -Math.PI / 2;
      node.position.set(RAIL * Math.cos(a), 0.014, RAIL * Math.sin(a));
      railGroup.add(node);
      const strip = new THREE.Mesh(
        track(floorStrip(RAIL, wall === "outer" ? R - 0.1 : RIN + 0.1, a, 0.012)),
        tickMat,
      );
      railGroup.add(strip);
    }
    return { index, item, th: a, wall, group, poster, frame, glow, shadow, label, canvas };
  });

  // Month names painted on the floor.
  const monthMeshes: Array<{ mesh: THREE.Mesh; month: string; year: string }> = [];
  const monthGeo = track(new THREE.PlaneGeometry(5, (5 * 520) / 2048));
  gates.forEach((g) => {
    const tex = new THREE.CanvasTexture(drawFloorMonth(g.month, g.year, pal.floorInk));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const mesh = new THREE.Mesh(monthGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    const n = new THREE.Vector3(Math.cos(g.th), 0, Math.sin(g.th));
    const f = new THREE.Vector3(Math.sin(g.th), 0, -Math.cos(g.th));
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(n, f, new THREE.Vector3(0, 1, 0)));
    mesh.position.set(RAIL * Math.cos(g.th), 0.016, RAIL * Math.sin(g.th));
    scene.add(mesh);
    monthMeshes.push({ mesh, month: g.month, year: g.year });
  });

  // Today beacon.
  const beamMat = new THREE.SpriteMaterial({
    map: track(beamTexture()),
    transparent: true,
    depthWrite: false,
    blending: pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const beam = new THREE.Sprite(beamMat);
  beam.center.set(0.5, 0);
  beam.scale.set(0.24, 1.15, 1);
  beamMat.opacity = 0.55;
  beam.position.set(RAIL * Math.cos(thToday), 0, RAIL * Math.sin(thToday));
  const todayTex = new THREE.CanvasTexture(drawTodayLabel(opts.copy.todayLabel, opts.copy.todaySub));
  todayTex.colorSpace = THREE.SRGBColorSpace;
  track(todayTex);
  const todayLabel = new THREE.Sprite(new THREE.SpriteMaterial({ map: todayTex, transparent: true, depthWrite: false }));
  todayLabel.scale.set(0.96, 0.36, 1);
  todayLabel.position.set(beam.position.x, 0.64, beam.position.z);
  const pulseMat = new THREE.MeshBasicMaterial({ color: "#00D96E", transparent: true, opacity: 0.8, depthWrite: false });
  const pulse = new THREE.Mesh(track(new THREE.RingGeometry(0.16, 0.2, 64)), pulseMat);
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.set(beam.position.x, 0.02, beam.position.z);
  const todayDot = new THREE.Mesh(nodeGeo, new THREE.MeshBasicMaterial({ color: "#00D96E" }));
  todayDot.rotation.x = -Math.PI / 2;
  todayDot.scale.setScalar(1.5);
  todayDot.position.set(beam.position.x, 0.018, beam.position.z);
  scene.add(beam, todayLabel, pulse, todayDot);

  // Camera model.
  const portrait = () => opts.small() && window.innerHeight > window.innerWidth;
  const walkPose = (t: number): Pose =>
    portrait()
      ? { th: t, r: 15.4, yaw: -0.42, y: 1.9, pitch: -0.1 }
      : { th: t, r: 15.6, yaw: -0.3, y: 1.92, pitch: -0.12 };
  const nearestCopy = (a: number, ref: number) => {
    let x = a;
    while (x - ref > Math.PI) x -= Math.PI * 2;
    while (x - ref < -Math.PI) x += Math.PI * 2;
    return x;
  };
  const focusPose = (s: Station, ref: number): Pose => {
    const p = portrait();
    return s.wall === "outer"
      ? { th: nearestCopy(s.th, ref), r: R - (p ? 5.2 : 4.26), yaw: Math.PI / 2, y: PY - (p ? 1.05 : 0.52), pitch: 0 }
      : { th: nearestCopy(s.th, ref), r: RIN + (p ? 5.2 : 4.26), yaw: -Math.PI / 2, y: PY - (p ? 1.05 : 0.52), pitch: 0 };
  };

  const clamp = (t: number) => Math.min(thMax(), Math.max(thMin(), t));
  const todayCamTh = () => clamp(thToday + D() + 0.04);
  // Start the animation right at TODAY so the user can advance into future or rewind into past.
  let target = todayCamTh();
  const pose: Pose = walkPose(target);
  let focused: Station | null = null;
  let glide: { from: Pose; to: Pose; start: number; dur: number } | null = null;
  const motion = (ms: number) => (opts.reducedMotion ? 0 : ms);
  const introFrom: Pose = { ...walkPose(target + 0.16), r: walkPose(target).r - 0.35 };
  let introStart = performance.now();
  let introDone = opts.reducedMotion;
  if (!introDone) Object.assign(pose, introFrom);

  const setGlide = (to: Pose) => {
    glide = { from: { ...pose }, to, start: performance.now(), dur: motion(950) };
    introDone = true;
  };

  function stepBack() {
    if (!focused) return;
    focused = null;
    target = clamp(pose.th + D());
    opts.onPill(false);
    opts.onHint("walk");
    setGlide(walkPose(target));
  }

  function focusStation(s: Station, instant = false) {
    focused = s;
    opts.onHint("focus");
    const to = focusPose(s, pose.th);
    if (instant) {
      Object.assign(pose, to);
      glide = null;
      introDone = true;
    } else setGlide(to);
  }

  function buildStops(): Array<{ kind: "event" | "today"; eventIndex: number; camTh: number }> {
    const list: Array<{ kind: "event" | "today"; eventIndex: number; camTh: number }> = [];
    let addedToday = false;
    angles.forEach((a, i) => {
      if (!addedToday && i === firstUpIdx) {
        addedToday = true;
        list.push({ kind: "today", eventIndex: -1, camTh: todayCamTh() });
      }
      list.push({ kind: "event", eventIndex: i, camTh: clamp(a + D()) });
    });
    if (!addedToday) {
      list.push({ kind: "today", eventIndex: -1, camTh: todayCamTh() });
    }
    return list;
  }

  function goTo(index: number) {
    if (focused) stepBack();
    target = clamp(angles[Math.max(0, Math.min(angles.length - 1, index))] + D());
  }

  function goToToday() {
    if (focused) stepBack();
    target = todayCamTh();
  }

  // Input.
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const el = renderer.domElement;
  const posters = stations.map((s) => s.poster);
  let down: { x: number; y: number; th: number; id: number } | null = null;
  let dragged = false;
  let hovered: Station | null = null;
  let active = true;

  const pick = (cx: number, cy: number): Station | null => {
    const r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(posters, false)[0];
    return hit ? stations.find((s) => s.poster === hit.object) ?? null : null;
  };

  const onWheel = (e: WheelEvent) => {
    if (!active || !opts.canCaptureWheel()) return;
    e.preventDefault();
    if (focused) {
      stepBack();
      return;
    }
    const rawDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const dy = e.deltaMode === 1 ? rawDelta * 33 : rawDelta;
    target = clamp(target - dy * 0.0016);
  };

  const onDown = (e: PointerEvent) => {
    if (!active || e.button > 0) return;
    down = { x: e.clientX, y: e.clientY, th: target, id: e.pointerId };
    dragged = false;
  };

  const onMove = (e: PointerEvent) => {
    if (!active) return;
    if (down && e.pointerId === down.id) {
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      const touch = e.pointerType === "touch";
      if (!dragged && Math.hypot(dx, dy) > 6 && (!touch || Math.abs(dx) > Math.abs(dy))) {
        dragged = true;
        el.setPointerCapture?.(e.pointerId);
        el.classList.add("is-dragging");
        if (focused) stepBack();
        down.th = target;
        down.x = e.clientX;
        down.y = e.clientY;
      }
      if (dragged) {
        const delta = touch || Math.abs(dx) > Math.abs(dy) ? dx : dy;
        target = clamp(down.th + delta * (opts.small() ? 0.0042 : 0.0022));
      }
      return;
    }
    if (e.pointerType !== "mouse") return;
    hovered = pick(e.clientX, e.clientY);
    el.style.cursor = hovered ? "pointer" : "";
    if (hovered && focused === hovered) opts.onPill(true, e.clientX, e.clientY);
    else if (!opts.small()) opts.onPill(false);
  };

  const onUp = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const wasDrag = dragged;
    down = null;
    dragged = false;
    el.classList.remove("is-dragging");
    if (!active || wasDrag) return;
    const hit = pick(e.clientX, e.clientY);
    if (hit) {
      if (focused === hit) opts.onOpen(hit.index, projectedRect(hit));
      else focusStation(hit);
    } else if (focused) stepBack();
  };

  const onLeave = () => {
    if (!opts.small()) opts.onPill(false);
  };

  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  el.addEventListener("pointerleave", onLeave);

  function projectedRect(s: Station): DOMRect {
    const r = el.getBoundingClientRect();
    const corners = [
      [-PW / 2, PY - PH / 2],
      [PW / 2, PY - PH / 2],
      [PW / 2, PY + PH / 2],
      [-PW / 2, PY + PH / 2],
    ].map(([x, y]) => {
      const v = new THREE.Vector3(x, y, 0.077);
      s.group.localToWorld(v);
      v.project(camera);
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    });
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    return new DOMRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  }

  // Theme.
  function applyTheme() {
    const next = isDark() ? NIGHT : DAY;
    if (next === pal) return;
    pal = next;
    scene.background = new THREE.Color(pal.bg);
    (scene.fog as THREE.Fog).color.set(pal.bg);
    const swap = (m: THREE.MeshBasicMaterial, t: THREE.Texture) => {
      m.map?.dispose();
      m.map = t;
      m.needsUpdate = true;
    };
    swap(outerMat, gradientTexture(pal.outer));
    swap(innerMat, gradientTexture(pal.inner));
    swap(floorMat, floorTexture(pal.floor));
    ceilMat.color.set(pal.ceiling);
    railMats.forEach((m) => m.color.set(pal.rail));
    glowMats.forEach((m) => {
      m.color.set(pal.railGlow);
      m.blending = pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      m.needsUpdate = true;
    });
    beamMat.blending = pal.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    beamMat.needsUpdate = true;
    stations.forEach((s) => {
      const key = keyOf(s.item);
      (s.frame.material as THREE.MeshBasicMaterial).color.set(pal.frames[key]);
      const gm = s.glow.material as THREE.MeshBasicMaterial;
      gm.map = lightTexture(key);
      gm.needsUpdate = true;
      const sm = s.shadow.material as THREE.MeshBasicMaterial;
      sm.map = pal === NIGHT ? shadowTexNight : shadowTexDay;
      sm.needsUpdate = true;
      const lt = new THREE.CanvasTexture(drawLabel(s.item, pal.ink));
      lt.colorSpace = THREE.SRGBColorSpace;
      swap(s.label.material as THREE.MeshBasicMaterial, lt);
    });
    monthMeshes.forEach(({ mesh, month, year }) => {
      const t = new THREE.CanvasTexture(drawFloorMonth(month, year, pal.floorInk));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      swap(mesh.material as THREE.MeshBasicMaterial, t);
    });
  }
  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // Size.
  const resize = () => {
    const w = opts.host.clientWidth || 1;
    const h = opts.host.clientHeight || 1;
    camera.fov = w >= h ? 56 : 70;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(opts.host);

  // Visibility: only render while the hall is on screen.
  let visible = true;
  const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0 });
  io.observe(opts.host);

  const applyCamera = (p: Pose) => {
    const pos = new THREE.Vector3(p.r * Math.cos(p.th), p.y, p.r * Math.sin(p.th));
    const tan = new THREE.Vector3(Math.sin(p.th), 0, -Math.cos(p.th));
    const nor = new THREE.Vector3(Math.cos(p.th), 0, Math.sin(p.th));
    const dir = tan.multiplyScalar(Math.cos(p.yaw)).add(nor.multiplyScalar(Math.sin(p.yaw)));
    camera.position.copy(pos);
    camera.lookAt(pos.x + dir.x, pos.y + dir.y + p.pitch, pos.z + dir.z);
  };

  const positionOf = (t: number) => {
    const local = t - D();
    if (local >= angles[0]) return 0;
    for (let i = 0; i < angles.length - 1; i++) {
      if (local <= angles[i] && local >= angles[i + 1])
        return i + (angles[i] - local) / (angles[i] - angles[i + 1]);
    }
    return angles.length - 1;
  };

  let raf = 0;
  let last = performance.now();
  let lastProgress = -1;
  let lastAtToday: boolean | null = null;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!active || !visible || document.hidden) return;

    if (!introDone) {
      const k = easeExpo(Math.min(1, (now - introStart) / 1400));
      const to = walkPose(target);
      pose.th = introFrom.th + (to.th - introFrom.th) * k;
      pose.r = introFrom.r + (to.r - introFrom.r) * k;
      pose.yaw = to.yaw;
      pose.y = to.y;
      pose.pitch = to.pitch;
      if (k >= 1) introDone = true;
    } else if (glide) {
      const t = glide.dur <= 0 ? 1 : Math.min(1, (now - glide.start) / glide.dur);
      const { from, to } = glide;
      pose.th = from.th + (to.th - from.th) * easeQuart(t);
      pose.yaw = from.yaw + (to.yaw - from.yaw) * easeQuad(t);
      const c = easeCubic(t);
      pose.r = from.r + (to.r - from.r) * c;
      pose.y = from.y + (to.y - from.y) * c;
      pose.pitch = from.pitch + (to.pitch - from.pitch) * c;
      if (t >= 1) glide = null;
    } else if (!focused) {
      const k = opts.reducedMotion ? 1 : 1 - Math.exp(-dt / 0.36);
      const to = walkPose(target);
      pose.th += (to.th - pose.th) * k;
      pose.r += (to.r - pose.r) * k;
      pose.yaw += (to.yaw - pose.yaw) * k;
      pose.y += (to.y - pose.y) * k;
      pose.pitch += (to.pitch - pose.pitch) * k;
    }

    if (!opts.reducedMotion) {
      const cycle = ((now / 2400) % 1 + 1) % 1;
      pulse.scale.setScalar(1 + cycle * 7);
      pulseMat.opacity = 0.75 * (1 - cycle);
    }

    applyCamera(pose);
    renderer.render(scene, camera);

    const progress = focused ? focused.index : positionOf(pose.th);
    const atToday = !focused && Math.abs(pose.th - todayCamTh()) < step * 0.42;
    if (Math.abs(progress - lastProgress) > 0.002 || atToday !== lastAtToday) {
      lastProgress = progress;
      lastAtToday = atToday;
      opts.onProgress(progress, atToday);
    }
    if (focused && opts.small() && !glide) {
      const r = projectedRect(focused);
      opts.onPill(true, r.left + r.width / 2, r.top + r.height * 0.55);
    }
  };
  raf = requestAnimationFrame(tick);

  return {
    goTo,
    goToToday,
    step(dir) {
      const stops = buildStops();
      let curIdx = 0;
      if (focused) {
        curIdx = stops.findIndex((s) => s.kind === "event" && s.eventIndex === focused!.index);
      } else {
        let bestDist = Infinity;
        stops.forEach((s, idx) => {
          const d = Math.abs(s.camTh - target);
          if (d < bestDist) {
            bestDist = d;
            curIdx = idx;
          }
        });
      }
      if (focused) stepBack();
      const nextStop = stops[Math.max(0, Math.min(stops.length - 1, curIdx + dir))];
      if (nextStop) target = nextStop.camTh;
    },
    focus(index, instant) {
      const s = stations[index];
      if (!s) return;
      if (instant) {
        target = clamp(s.th + D());
        Object.assign(pose, walkPose(target));
      }
      focusStation(s, instant);
    },
    stepBack,
    setActive(next) {
      active = next;
      if (!next) opts.onPill(false);
      last = performance.now();
    },
    posterCanvas: (index) => stations[index].canvas,
    focusedIndex: () => (focused ? focused.index : null),
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      themeObserver.disconnect();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      disposables.forEach((d) => d.dispose());
      lightTextures.forEach((t) => t.dispose());
      renderer.dispose();
      el.remove();
    },
  };
}
