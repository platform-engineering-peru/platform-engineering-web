/** One continuous fall / compression / release cycle, shared by all visual layers. */
export const FABRIC_PERIOD = 3.6;
export function fabricMotion(time: number) {
  const phase = time * Math.PI * 2 / FABRIC_PERIOD;
  const lift = (1 + Math.cos(phase)) / 2;
  const pressure = Math.pow((1 - Math.cos(phase)) / 2, 12);
  return { lift, pressure, height: lift * 1.05 - pressure * .28, tilt: Math.sin(phase) * .12 };
}

/** Displacement in the illustrated fabric plane, with an impact travelling outward. */
export function fabricHeight(x: number, y: number, time: number, layer: number) {
  const radius = Math.hypot(x, y);
  const delayed = time - layer * .16;
  const contact = fabricMotion(delayed).pressure;
  const travelling = fabricMotion(delayed - radius * .23).pressure;
  const phase = delayed * Math.PI * 2 / FABRIC_PERIOD;
  const depression = -.28 * contact * Math.exp(-radius * radius * 1.65);
  const wave = .075 * travelling * Math.sin(radius * 5 - phase * 2) * Math.min(1, radius);
  const breath = .012 * Math.sin(phase - x * 1.5 + y) * Math.min(1, radius);
  return (depression + wave + breath) * Math.pow(.82, layer);
}

/** Rounded square in world space; broad folds share a profile across layers. */
export function fabricPoint(u: number, v: number, time: number, layer: number) {
  const radius = Math.max(Math.abs(u), Math.abs(v));
  const scale = radius ? radius / Math.pow(u ** 8 + v ** 8, 1 / 8) : 1;
  const x = u * scale * 2.3, z = v * scale * 2.0;
  const folds = .19 * Math.sin(x * 2.1 + z * .7) + .12 * (Math.cos(z * 2.4 - x * .6) - 1);
  return { x, y: folds + fabricHeight(x, z, time, layer) - layer * .8, z };
}

/** The bottom of the upright coin touches the depressed center at impact. */
export function coinCenter(time: number) {
  return .71 + fabricMotion(time).height;
}

/** A complete airborne turn slows to a front-facing landing, without a loop seam. */
export function coinPose(time: number) {
  const phase = time * Math.PI * 2 / FABRIC_PERIOD;
  const motion = fabricMotion(time);
  return {
    yaw: phase + Math.sin(phase) - Math.PI,
    bank: .18 * Math.sin(phase) * motion.lift,
    height: coinCenter(time),
  };
}
