/**
 * Canvas artwork for the Timeline Hall: event posters, wall labels, floor
 * month markings and the "today" beacon label. Everything is drawn locally so
 * the hall needs no remote images and stays in sync with the canonical events.
 */
import type { HallItem } from "./types";

export const FONT_DISPLAY = '"Cal Oswald", "Arial Narrow", sans-serif';
export const FONT_SERIF = '"Cal Newsreader", Georgia, serif';
export const FONT_MONO = '"Cal DM Mono", ui-monospace, monospace';

/** Poster canvas size: 1.5× the 567 × 763 print ratio used by the hall. */
export const POSTER_W = 850;
export const POSTER_H = 1144;

interface PosterPalette {
  top: string;
  bottom: string;
  accent: string;
  accentSoft: string;
  ink: string;
  muted: string;
  line: string;
}

function palette(item: HallItem): PosterPalette {
  if (item.past)
    return {
      top: "#090C20",
      bottom: "#1A1540",
      accent: "#C4B5FD",
      accentSoft: "rgba(196, 181, 253, 0.22)",
      ink: "#ECEBF5",
      muted: "rgba(196, 181, 253, 0.62)",
      line: "rgba(196, 181, 253, 0.11)",
    };
  if (item.kind === "guest")
    return {
      top: "#061520",
      bottom: "#06362A",
      accent: "#00D96E",
      accentSoft: "rgba(0, 217, 110, 0.30)",
      ink: "#FFFFFF",
      muted: "rgba(221, 251, 236, 0.72)",
      line: "rgba(0, 217, 110, 0.15)",
    };
  return {
    top: "#090C20",
    bottom: "#381CC4",
    accent: "#C4B5FD",
    accentSoft: "rgba(91, 46, 255, 0.58)",
    ink: "#FFFFFF",
    muted: "rgba(196, 181, 253, 0.76)",
    line: "rgba(196, 181, 253, 0.14)",
  };
}

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else line = test;
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ") !== lines.join(" ")) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(last + "…").width > maxWidth && last.length > 1)
      last = last.slice(0, -1);
    lines[maxLines - 1] = last.replace(/[\s,.:;–-]+$/, "") + "…";
  }
  return lines;
}

/** Seeded pseudo-random so every poster keeps the same grain and motif. */
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Platform layers: three isometric slabs, the community's own symbol. */
function motifStack(ctx: CanvasRenderingContext2D, p: PosterPalette, cx: number, cy: number) {
  const w = 250;
  const h = 125;
  for (let i = 2; i >= 0; i--) {
    const y = cy + (i - 1) * 92;
    ctx.beginPath();
    ctx.moveTo(cx, y - h / 2);
    ctx.lineTo(cx + w / 2, y);
    ctx.lineTo(cx, y + h / 2);
    ctx.lineTo(cx - w / 2, y);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? p.accentSoft : "rgba(255,255,255,0.04)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha = 0.9 - i * 0.22;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** Orbits: an orchestrated cluster of nodes. */
function motifOrbit(ctx: CanvasRenderingContext2D, p: PosterPalette, cx: number, cy: number, rnd: () => number) {
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha = 0.75 - i * 0.15;
    ctx.ellipse(cx, cy, 70 + i * 52, (70 + i * 52) * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    const a = rnd() * Math.PI * 2;
    ctx.beginPath();
    ctx.fillStyle = i % 2 ? p.ink : p.accent;
    ctx.globalAlpha = 1;
    const rx = (70 + i * 52) * Math.cos(a);
    const ry = (70 + i * 52) * 0.42 * Math.sin(a);
    const c = Math.cos(-0.35);
    const s = Math.sin(-0.35);
    ctx.arc(cx + rx * c - ry * s, cy + rx * s + ry * c, 9 - i, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.fillStyle = p.accent;
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
}

/** Andes: layered ridgelines drawn like a contour map. */
function motifAndes(ctx: CanvasRenderingContext2D, p: PosterPalette, cx: number, cy: number, rnd: () => number) {
  ctx.lineWidth = 3;
  for (let layer = 0; layer < 6; layer++) {
    ctx.beginPath();
    const baseY = cy - 90 + layer * 42;
    ctx.moveTo(cx - 300, baseY + 80);
    let x = cx - 300;
    while (x < cx + 300) {
      x += 40 + rnd() * 50;
      const peak = baseY - rnd() * (120 - layer * 14);
      ctx.lineTo(Math.min(x, cx + 300), peak);
      x += 30 + rnd() * 40;
      ctx.lineTo(Math.min(x, cx + 300), baseY + 40);
    }
    ctx.strokeStyle = layer === 0 ? p.accent : p.ink;
    ctx.globalAlpha = layer === 0 ? 0.95 : 0.12 + layer * 0.05;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.fillStyle = p.accent;
  ctx.arc(cx + 150, cy - 150, 34, 0, Math.PI * 2);
  ctx.fill();
}

/** Signal: a striped half sun, the "golden path" horizon. */
function motifHorizon(ctx: CanvasRenderingContext2D, p: PosterPalette, cx: number, cy: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 90, 220, Math.PI, 0);
  ctx.closePath();
  ctx.clip();
  const g = ctx.createLinearGradient(0, cy - 130, 0, cy + 90);
  g.addColorStop(0, p.accent);
  g.addColorStop(1, p.accentSoft);
  ctx.fillStyle = g;
  ctx.fillRect(cx - 230, cy - 140, 460, 240);
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  for (let i = 0; i < 7; i++) ctx.fillRect(cx - 230, cy - 10 + i * 15, 460, 4 + i * 1.6);
  ctx.restore();
  ctx.strokeStyle = p.ink;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 300, cy + 92);
  ctx.lineTo(cx + 300, cy + 92);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Draw a full event poster. `mark` is the official Ukuku mark (optional). */
export function drawPoster(item: HallItem, index: number, total: number, mark: HTMLImageElement | null): HTMLCanvasElement {
  const W = POSTER_W;
  const H = POSTER_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const p = palette(item);
  const rnd = seeded(hash(item.id));

  if (item.isCta) return drawCtaPoster(canvas, item);

  const bg = ctx.createLinearGradient(0, 0, W * 0.3, H);
  bg.addColorStop(0, p.top);
  bg.addColorStop(1, p.bottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.62, H * 0.3, 20, W * 0.62, H * 0.3, W * 0.75);
  glow.addColorStop(0, p.accentSoft);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Blueprint grid.
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 53) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 53) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }

  // Motif.
  const cx = W * 0.56;
  const cy = H * 0.34;
  const motif = hash(item.id + "m") % 4;
  if (motif === 0) motifStack(ctx, p, cx, cy);
  else if (motif === 1) motifOrbit(ctx, p, cx, cy, rnd);
  else if (motif === 2) motifAndes(ctx, p, cx, cy, rnd);
  else motifHorizon(ctx, p, cx, cy);

  // Official mark, as a quiet signature.
  if (mark && mark.complete && mark.naturalWidth) {
    ctx.globalAlpha = 0.92;
    const mw = 92;
    const mh = (mark.naturalHeight / mark.naturalWidth) * mw;
    ctx.drawImage(mark, W - 54 - mw, H - 54 - mh - 64, mw, mh);
    ctx.globalAlpha = 1;
  }

  // Header row.
  ctx.fillStyle = p.accent;
  ctx.font = `500 24px ${FONT_MONO}`;
  ctx.textBaseline = "alphabetic";
  const kicker = (item.community || "Platform Engineering Perú").toUpperCase();
  ctx.fillText(kicker.length > 34 ? kicker.slice(0, 33) + "…" : kicker, 54, 84);
  ctx.textAlign = "right";
  ctx.fillStyle = p.muted;
  ctx.fillText(`№ ${String(index + 1).padStart(2, "0")}/${String(total).padStart(2, "0")}`, W - 54, 84);
  ctx.textAlign = "left";

  // Giant date.
  ctx.fillStyle = p.ink;
  ctx.font = `600 300px ${FONT_DISPLAY}`;
  ctx.fillText(item.dayNum, 42, 760);
  const dayWidth = ctx.measureText(item.dayNum).width;
  ctx.font = `600 96px ${FONT_DISPLAY}`;
  ctx.fillStyle = p.accent;
  ctx.fillText(item.monthShort, 62 + dayWidth, 654);
  ctx.font = `500 30px ${FONT_MONO}`;
  ctx.fillStyle = p.muted;
  ctx.fillText(`${item.weekdayShort} · ${item.year}`, 66 + dayWidth, 706);
  ctx.fillText(item.timeShort, 66 + dayWidth, 750);

  // Title.
  ctx.fillStyle = p.ink;
  ctx.font = `600 64px ${FONT_DISPLAY}`;
  const lines = wrap(ctx, item.title.toUpperCase(), W - 108, 3);
  lines.forEach((line, i) => ctx.fillText(line, 54, 846 + i * 70));

  // Footer.
  ctx.strokeStyle = p.muted;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(54, H - 102);
  ctx.lineTo(W - 54, H - 102);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.font = `500 25px ${FONT_MONO}`;
  ctx.fillStyle = p.ink;
  const venue = `${item.venue.toUpperCase()} · ${item.city.toUpperCase()}`;
  ctx.fillText(venue.length > 40 ? venue.slice(0, 39) + "…" : venue, 54, H - 56);

  // Status stamp.
  const stamp = item.statusLabel.toUpperCase();
  ctx.font = `500 22px ${FONT_MONO}`;
  const sw = ctx.measureText(stamp).width + 36;
  const isSoldOut = item.status === "soldout";
  ctx.fillStyle = item.past
    ? "rgba(196, 181, 253, 0.16)"
    : isSoldOut
      ? "#E61530"
      : item.kind === "guest"
        ? "#00D96E"
        : "#5B2EFF";
  roundRect(ctx, W - 54 - sw, 112, sw, 44, 22);
  ctx.fill();
  ctx.fillStyle = item.past
    ? "#C4B5FD"
    : item.kind === "guest" && !isSoldOut
      ? "#090C20"
      : "#FFFFFF";
  ctx.fillText(stamp, W - 54 - sw + 18, 142);

  // Grain.
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.05)";
    ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
  }

  // Passe-partout hairline.
  ctx.strokeStyle = "rgba(196,181,253,0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  return canvas;
}

function drawCtaPoster(canvas: HTMLCanvasElement, item: HallItem): HTMLCanvasElement {
  const ctx = canvas.getContext("2d")!;
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = "#090C20";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(196,181,253,0.6)";
  ctx.setLineDash([18, 14]);
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.setLineDash([]);
  ctx.fillStyle = "#C4B5FD";
  ctx.font = `500 26px ${FONT_MONO}`;
  ctx.fillText(item.community?.toUpperCase() ?? "", 84, 130);
  ctx.fillStyle = "#F6F3FF";
  ctx.font = `600 112px ${FONT_DISPLAY}`;
  wrap(ctx, item.title.toUpperCase(), W - 168, 4).forEach((line, i) => ctx.fillText(line, 80, 330 + i * 118));
  ctx.font = `400 34px ${FONT_SERIF}`;
  ctx.fillStyle = "rgba(246,243,255,0.72)";
  wrap(ctx, item.description, W - 168, 5).forEach((line, i) => ctx.fillText(line, 84, 820 + i * 46));
  ctx.fillStyle = "#00D96E";
  ctx.beginPath();
  ctx.arc(W - 120, H - 120, 26, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Wall label under each poster, 640 × 260 as in the reference hall. */
export function drawLabel(item: HallItem, ink: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 260;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = ink;
  ctx.font = `500 54px ${FONT_SERIF}`;
  const lines = wrap(ctx, item.community || "Platform Engineering Perú", 600, 1);
  ctx.fillText(lines[0] ?? "", 30, 82);
  ctx.font = `italic 400 50px ${FONT_SERIF}`;
  ctx.fillText(wrap(ctx, item.title, 600, 1)[0] ?? "", 30, 150);
  ctx.globalAlpha = 0.7;
  ctx.font = `400 30px ${FONT_MONO}`;
  ctx.fillText(item.isCta ? item.statusLabel.toUpperCase() : `${item.dayNum} ${item.monthShort} ${item.year} · ${item.timeShort}`, 30, 215);
  ctx.globalAlpha = 1;
  return c;
}

/** Month name painted across the floor, read while walking forward. */
export function drawFloorMonth(month: string, year: string, ink: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 520;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = `600 360px ${FONT_DISPLAY}`;
  ctx.save();
  ctx.translate(1024, 0);
  ctx.scale(0.86, 1);
  ctx.fillText(month.toUpperCase(), 0, 380);
  ctx.restore();
  ctx.font = `500 64px ${FONT_MONO}`;
  ctx.fillText(year, 1024, 490);
  return c;
}

/** Floating label above the "today" beacon. */
export function drawTodayLabel(text: string, sub: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#00D96E";
  roundRect(ctx, 96, 18, 320, 88, 44);
  ctx.fill();
  ctx.fillStyle = "#04140D";
  ctx.font = `600 54px ${FONT_DISPLAY}`;
  ctx.textAlign = "center";
  ctx.fillText(text, 256, 82);
  ctx.fillStyle = "#00D96E";
  ctx.font = `500 34px ${FONT_MONO}`;
  ctx.fillText(sub, 256, 160);
  return c;
}

/** Soft picture-light from above, per the reference: elliptical, masked. */
export function drawPictureLight(rgb: [number, number, number], strength = 1): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.save();
  ctx.translate(128, 186);
  ctx.scale(1, 1.3);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
  const [r, gg, b] = rgb;
  g.addColorStop(0, `rgba(${r},${gg},${b},${0.95 * strength})`);
  g.addColorStop(0.32, `rgba(${r},${gg},${b},${0.59 * strength})`);
  g.addColorStop(0.66, `rgba(${r},${gg},${b},${0.19 * strength})`);
  g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-128, -186 / 1.3, 256, 512 / 1.3);
  ctx.restore();
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createLinearGradient(0, 0, 0, 512);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.4, "rgba(0,0,0,1)");
  mask.addColorStop(0.7, "rgba(0,0,0,0.16)");
  mask.addColorStop(0.9, "rgba(0,0,0,0)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 256, 512);
  return c;
}
