import { Fragment, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type SVGProps } from "react";
import Bento from "../Bento";
import Maps from "../Maps";
import { PORTFOLIO } from "../portfolio";
import { SIGNATURE } from "../signature";

export function meta() {
  return [{ title: "dnhn canvas" }];
}

export function links() {
  return [
    { rel: "icon", href: "/favicon.ico", sizes: "any" },
    { rel: "icon", type: "image/png", href: "/favicon.png" },
  ];
}

// ---- Greeting text (top-left) ----
// Right-click the text on the page to edit it (edits last until the page is reloaded).
// To change what everyone sees by default, change this line:
const DEFAULT_GREETING = "Hello. My Name is Donghoon! :D";

// Small link in the top-right corner, next to the light / dark button.
// Put your PDF in public/pdfs/ and set its path here. Use "" to hide the link.
const RESUME_URL = "/pdfs/my_resume_2026.pdf";
const RESUME_LABEL = "Résumé";
// More text links like Resume ("Behance ↗", "Contact ↗"...). Add or remove lines freely. Use [] for none.
// For an email, use url: "mailto:you@example.com".
const TEXT_LINKS: { label: string; url: string }[] = [];

// Small icon links next to the Resume link. Add, remove or reorder lines freely.
// icon: "instagram" or "link". url: where it goes. Use [] to hide them all.
const ICON_LINKS: { icon: "instagram" | "link" | "email" | "linkedin"; url: string; label: string }[] = [
  { icon: "instagram", url: "https://www.instagram.com/dnhn.design/", label: "Instagram" },
  { icon: "email", url: "mailto:donghoon.yi.portfolio@gmail.com", label: "Email" },
  { icon: "linkedin", url: "https://www.linkedin.com/in/donghoon-yi/", label: "LinkedIn" },

];

// Saved pictures are named dnhn-canvas-1.png, dnhn-canvas-2.png ... (the number restarts each time the page is opened).
const SHOT_PREFIX = "dnhn-canvas-";
const GREETING_MAX_LENGTH = 120;

// ---- Text physics (tweak the feel here) ----
const RADIUS = 140;
const PUSH = 1.4;
const SPRING = 0.07;
const DAMPING = 0.84;
const MAX_OFFSET = 28;

// ---- Scroll thickness feel ----
const WHEEL_STEP = 40; // scroll distance needed per 1px change (bigger = slower)
const WHEEL_COOLDOWN = 45; // min ms between changes (bigger = less momentum)
const TAB_BAR_H = 38;

// ---- Signature (signs itself in the bottom-right corner when the page opens) ----
const SIGNATURE_ON = true; // false = no signature at all
const SIGNATURE_DELAY = 350; // ms to wait after the page opens before it starts signing
const SIGNATURE_DURATION = 1500; // ms the signing animation takes
const SPIRO_ON = true; // false = no spirograph intro
const SPIRO_DURATION = 6000; // ms the spirograph takes to draw itself (it starts right after the signature)
const SPIRO_RADIUS_VH = 0.54; // outer radius as a fraction of the window height (0.5 = exactly as tall as the window)
const SIGNATURE_WIDTH_VW = 13; // signature width as a % of the window width...
const SIGNATURE_MIN_W = 104; // ...but never smaller than this (px)...
const SIGNATURE_MAX_W = 200; // ...or bigger than this (px)
const PHONE_MAX = 700; // screens this wide (px) or narrower get the phone layout: the link / theme buttons sit in a row at the bottom
const SIGNATURE_MARGIN = 36; // gap from the right and bottom edges (px). Matches the greeting's 36px side padding
const SIGNATURE_GONE_BELOW = 0.5; // erasing it until less than this fraction of it is left counts as "deleted" (shows the joke popup)
const SIGNATURE_JOKE = "Hey... that was my signature!";
const SIGNATURE_JOKE_BUTTON = "Sign it again";
const SIGNATURE_JOKE_MS = 7000; // how long the popup stays before it slides away by itself

// ---- Hints for first-time visitors (small bars that slide up from the bottom) ----
// 1) Right after the signature: a bar tells them the whole page is a canvas they can draw on.
// 2) After a visitor draws their first stroke: a bar tells them how to change tools.
const DRAW_TIP_ON = true; // false = no "draw anything" bar
const DRAW_TIP_DELAY = 600; // ms after the signature finishes before the bar slides up
const DRAW_TIP_MS = 10000; // how long it stays before it slides away by itself
const DRAW_TIP_TEXT = "Go ahead, draw anything on this canvas";
const TIP_ON = true; // false = no tools bar
const TIP_DELAY = 700; // ms after the first stroke before the bar slides up
const TIP_MS = 10000; // how long the bar stays before it slides away by itself
const TIP_TEXT = "Right-click for tools";
const TIP_TEXT_TOUCH = "Long-press for tools";
const TIP_BUTTON = "Show menu";
// Once someone has drawn (or opened the menu), reloading that same tab skips the hints. A new tab or session starts fresh.
const HINTS_KEY = "dnhn-drew-before";

// ---- Brush options ----
// Calligraphy brush: a flat, broad nib held at a fixed angle.
const CALLIGRAPHY_ANGLE = 30; // degrees of the nib edge above horizontal (30 is the classic broad-edge pen angle)
const CALLIGRAPHY_NIB = 2; // nib width = brush size x this. Bigger = broader nib.

const STYLES = [
  { id: "solid", label: "Solid" },
  { id: "neon", label: "Neon" },
  { id: "pencil", label: "Pencil" },
  { id: "dotted", label: "Dotted" },
  { id: "dashed", label: "Dashed" },
  { id: "double", label: "Double" },
  { id: "calligraphy", label: "Calligraphy" },
  { id: "line", label: "Line" },
  { id: "eraser", label: "Eraser" },
] as const;

type StyleId = (typeof STYLES)[number]["id"];

// "ink" is a special color that follows the theme (white in dark mode, near-black in light mode)
const COLORS = [
  "ink",
  "#ff5a5f",
  "#ff9f43",
  "#feca57",
  "#1dd1a1",
  "#48dbfb",
  "#5f7cff",
  "#b46bff",
  "#ff6bd6",
];

// Background guide for the canvas (the toolbar's grid button)
const GRIDS = [
  { id: "none", label: "No grid" },
  { id: "dots", label: "Dots" },
  { id: "lines", label: "Ruled lines" },
  { id: "squares", label: "Squares" },
] as const;
type GridId = (typeof GRIDS)[number]["id"];
const GRID_STEP = 24; // px between dots / lines
const GRID_RGB: Record<"dark" | "light", string> = { dark: "245,245,247", light: "22,22,29" };
const GRID_ALPHA = 0.16; // how visible the guide is (0 - 1)

function drawGrid(c: CanvasRenderingContext2D, mode: GridId, w: number, h: number, theme: "dark" | "light") {
  if (mode === "none") return;
  c.fillStyle = "rgba(" + GRID_RGB[theme] + "," + GRID_ALPHA + ")";
  if (mode === "dots") {
    for (let y = GRID_STEP / 2; y < h; y += GRID_STEP)
      for (let x = GRID_STEP / 2; x < w; x += GRID_STEP) {
        c.beginPath();
        c.arc(x, y, 1.1, 0, Math.PI * 2);
        c.fill();
      }
    return;
  }
  if (mode === "squares") for (let x = GRID_STEP; x < w; x += GRID_STEP) c.fillRect(x, 0, 1, h);
  for (let y = GRID_STEP; y < h; y += GRID_STEP) c.fillRect(0, y, w, 1);
}

type Theme = "dark" | "light";
const inkFor = (t: Theme) => (t === "dark" ? "#f5f5f7" : "#16161d");

type Brush = { color: string; style: StyleId; size: number };
type Pt = { x: number; y: number; w?: number }; // w (optional): thickness of the pen at this point, as a fraction of the brush size (the signature uses it)
type Rect = { x0: number; y0: number; x1: number; y1: number };
// A filled outline (the signature). `d` is SVG path data; (x, y) is where the outline's bounding box sits on the canvas,
// k = canvas pixels per path unit, (ox, oy) = where that bounding box starts inside the path's own coordinates.
type ShapeFill = { d: string; x: number; y: number; k: number; ox: number; oy: number };
// With `fill` set, the shape is what gets painted and `pts` (the pen's route) is only used to select / move it.
// A bezier anchor. (ix, iy) / (ox, oy) are the in / out handles, relative to the anchor. s = smooth (the handles stay in line).
type Anchor = { x: number; y: number; ix: number; iy: number; ox: number; oy: number; s?: boolean };
type PenPath = { anchors: Anchor[]; closed: boolean };
// For pen paths, `path` is the editable curve and `pts` is that curve flattened into short segments (so painting, selecting and erasing work like any other stroke).
type StrokeOp = { kind: "stroke"; id: number; brush: Brush; seed: number; pts: Pt[]; fill?: ShapeFill; path?: PenPath };
type MoveOp = { kind: "move"; ids: number[]; dx: number; dy: number };
type DeleteOp = { kind: "delete"; ids: number[] };
type ReshapeOp = { kind: "reshape"; id: number; path: PenPath }; // pen path edited with the direct select tool
// keep: strokes that survive the clear (the corner signature, and the erasing done on it)
type Op = StrokeOp | MoveOp | DeleteOp | ReshapeOp | { kind: "clear"; keep?: number[] };
// "draw" = brush / eraser (the eraser is the brush with the "eraser" style), "pen" = bezier pen, "direct" = node select for pen paths
type Tool = "draw" | "pen" | "select" | "direct";
type Selection = { ids: number[]; x: number; y: number; w: number; h: number };
type TabData = { ops: Op[]; cursor: number };
type CanvasTab = { id: string; name: string };

type Particle = {
  el: HTMLElement;
  restX: number;
  restY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

// How far a stroke's paint reaches beyond its center line (used for selecting + the selection box)
function strokePad(b: Brush) {
  let r = b.size / 2;
  if (b.style === "eraser") r = b.size * 0.75;
  if (b.style === "double") r = b.size * 0.8 + Math.max(1, b.size / 3) / 2;
  if (b.style === "neon") r = b.size;
  if (b.style === "calligraphy") r = (b.size * CALLIGRAPHY_NIB) / 2;
  return r + 1;
}

// Does the line segment a-b touch the rectangle r? (Liang-Barsky clipping)
function segHitsRect(a: Pt, b: Pt, r: Rect) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - r.x0, r.x1 - a.x, a.y - r.y0, r.y1 - a.y];
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

// ---- Pie menu geometry ----
const PIE_R = 160; // outer radius of the whole menu (px)
const RING1 = { r0: 36, r1: 92 };
const RING2 = { r0: 98, r1: 152 };

// ---- Pie menu on touch screens: one ring at a time, centre = back, slider below for thickness ----
const PIE_R_TOUCH = 160;
const TOUCH_RING = { r0: 44, r1: 114 };
const TOUCH_CENTER_R = 34;
const TOUCH_SLIDER_R = 132;
const LONG_PRESS_MS = 450; // how long to hold a finger to open the menu
const LONG_PRESS_SLOP = 10; // moving further than this (px) means it's a drawing stroke instead

type Slice = {
  id: string;
  label: string;
  icon?: string;
  iconPath?: string[]; // draw an icon from these SVG paths (24x24 box) instead of a text glyph
  iconColor?: string;
  fill?: string;
  active?: boolean;
  disabled?: boolean;
  sizeCtl?: boolean; // the thickness slice: scroll or drag on it to change the brush size
  onSelect: () => void;
};

const rad = (deg: number) => (deg * Math.PI) / 180;

function wedge(r0: number, r1: number, a0: number, a1: number) {
  const pt = (r: number, a: number) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
  const [x0, y0] = pt(r1, a0);
  const [x1, y1] = pt(r1, a1);
  const [x2, y2] = pt(r0, a1);
  const [x3, y3] = pt(r0, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return (
    "M" + x0 + " " + y0 +
    " A" + r1 + " " + r1 + " 0 " + large + " 1 " + x1 + " " + y1 +
    " L" + x2 + " " + y2 +
    " A" + r0 + " " + r0 + " 0 " + large + " 0 " + x3 + " " + y3 +
    " Z"
  );
}

function Ring(props: { slices: Slice[]; r0: number; r1: number; sizeProps?: SVGProps<SVGGElement> }) {
  const { slices, r0, r1, sizeProps } = props;
  const n = slices.length;
  const step = 360 / n;
  const gap = 2.5;
  const rm = (r0 + r1) / 2;

  return (
    <g>
      {slices.map((s, i) => {
        const mid = -90 + i * step; // first slice sits at the top
        const a0 = mid - step / 2 + gap / 2;
        const a1 = mid + step / 2 - gap / 2;
        const tx = rm * Math.cos(rad(mid));
        const ty = rm * Math.sin(rad(mid));
        const hasIcon = !!s.icon || !!s.iconPath;
        const hasLabel = s.label !== "";
        return (
          <g
            key={s.id}
            className="clickable"
            onClick={s.onSelect}
            {...(s.sizeCtl ? { ...sizeProps, "data-size-ctl": "" } : {})}
            style={{
              opacity: s.disabled ? 0.35 : 1,
              pointerEvents: s.disabled ? "none" : "auto",
            }}
          >
            <path
              className={(s.fill ? "pie-color" : "pie-dark") + (s.active ? " pie-active" : "")}
              d={wedge(r0, r1, a0, a1)}
              fill={s.fill}
            />
            {s.iconPath && (
              <svg
                x={tx - 10}
                y={ty - (hasLabel ? 8 : 0) - 10}
                width={20}
                height={20}
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--fg)"
                strokeWidth={1.9}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ pointerEvents: "none" }}
              >
                {s.iconPath.map((d) => (
                  <path key={d} d={d} />
                ))}
              </svg>
            )}
            {s.icon && (
              <text
                x={tx}
                y={ty - (hasLabel ? 8 : 0)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={18}
                className={s.iconColor ? undefined : "pie-text"}
                style={{ fill: s.iconColor, pointerEvents: "none", userSelect: "none" }}
              >
                {s.icon}
              </text>
            )}
            {hasLabel && (
              <text
                x={tx}
                y={ty + (hasIcon ? 11 : 0)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={11}
                className="pie-text"
                style={{ pointerEvents: "none", userSelect: "none" }}
              >
                {s.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

// Small seeded random so pencil strokes look identical when redrawn (undo/redo, move, resize)
function mulberry32(seed: number) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Painting one whole stroke ----------
// Every stroke is drawn from its full list of points, the same way live and on replay
// (undo / redo / move / resize). That keeps joints clean: no per-segment artifacts.

const NEON_GLOW = 2.5; // glow size = brush size x this

// Calls fn at evenly spaced distances along the polyline (first call at the very start)
function walkPath(pts: Pt[], spacing: number, fn: (x: number, y: number) => void) {
  fn(pts[0].x, pts[0].y);
  let next = spacing;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0) continue;
    while (next <= acc + len) {
      const t = (next - acc) / len;
      fn(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      next += spacing;
    }
    acc += len;
  }
}

// Round-capped line whose thickness changes along the way (each point's `w` x the brush size)
function strokeVariable(ctx: CanvasRenderingContext2D, pts: Pt[], size: number) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, (size * (pts[0].w ?? 1)) / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = 1; i < pts.length; i++) {
    ctx.lineWidth = Math.max(0.5, (size * ((pts[i - 1].w ?? 1) + (pts[i].w ?? 1))) / 2);
    ctx.beginPath();
    ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
    ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
}

// Round-capped line through the points (a dot if there is only one point)
function strokeRound(ctx: CanvasRenderingContext2D, pts: Pt[], width: number) {
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

// Dashes with flat (butt) ends, including the very first and last dash
function strokeDashes(ctx: CanvasRenderingContext2D, pts: Pt[], width: number, on: number, period: number) {
  ctx.lineWidth = width;
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.miterLimit = 2;
  ctx.beginPath();
  let pos = 0;
  let lastK = -1;
  let lastEnd = -1;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0) continue;
    const segStart = pos;
    const segEnd = pos + len;
    for (let k = Math.floor(segStart / period); ; k++) {
      const d0 = k * period;
      if (d0 >= segEnd) break;
      const s = Math.max(d0, segStart);
      const e = Math.min(d0 + on, segEnd);
      if (e <= s) continue;
      const ta = (s - segStart) / len;
      const tb = (e - segStart) / len;
      const x1 = a.x + (b.x - a.x) * tb;
      const y1 = a.y + (b.y - a.y) * tb;
      if (lastK === k && Math.abs(lastEnd - s) < 1e-6) {
        ctx.lineTo(x1, y1); // the dash keeps going around a corner
      } else {
        ctx.moveTo(a.x + (b.x - a.x) * ta, a.y + (b.y - a.y) * ta);
        ctx.lineTo(x1, y1);
      }
      lastK = k;
      lastEnd = e;
    }
    pos = segEnd;
  }
  ctx.stroke();
}

// Two parallel copies of the path, `off` px either side of it
function offsetPaths(pts: Pt[], off: number) {
  const p: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const q = p[p.length - 1];
    if (Math.hypot(pts[i].x - q.x, pts[i].y - q.y) > 0.01) p.push(pts[i]);
  }
  const left: Pt[] = [];
  const right: Pt[] = [];
  if (p.length < 2) return { left, right };

  const n: Pt[] = []; // normal of each segment
  for (let i = 1; i < p.length; i++) {
    const dx = p[i].x - p[i - 1].x;
    const dy = p[i].y - p[i - 1].y;
    const len = Math.hypot(dx, dy);
    n.push({ x: -dy / len, y: dx / len });
  }
  for (let i = 0; i < p.length; i++) {
    let nx: number;
    let ny: number;
    let k = 1;
    if (i === 0) {
      nx = n[0].x;
      ny = n[0].y;
    } else if (i === p.length - 1) {
      nx = n[n.length - 1].x;
      ny = n[n.length - 1].y;
    } else {
      const ax = n[i - 1].x + n[i].x;
      const ay = n[i - 1].y + n[i].y;
      const al = Math.hypot(ax, ay);
      if (al < 1e-6) {
        nx = n[i].x;
        ny = n[i].y;
      } else {
        nx = ax / al;
        ny = ay / al;
        k = 1 / Math.max(0.5, nx * n[i].x + ny * n[i].y); // keeps the gap even around corners
      }
    }
    left.push({ x: p[i].x + nx * off * k, y: p[i].y + ny * off * k });
    right.push({ x: p[i].x - nx * off * k, y: p[i].y - ny * off * k });
  }
  return { left, right };
}

function strokeFlat(ctx: CanvasRenderingContext2D, pts: Pt[], width: number) {
  ctx.lineWidth = width;
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.miterLimit = 2;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

// Pen animation shared by the signature and the hint. Longer strokes get more of the time; a short pause lifts the pen between strokes.
function planPen(strokes: StrokeOp[], totalMs: number, gap: number) {
  const weight = (st: StrokeOp) => Math.max(st.pts.length, 8);
  const sum = strokes.reduce((n, st) => n + weight(st), 0);
  const drawMs = totalMs - gap * (strokes.length - 1);
  const spans: [number, number][] = [];
  let t0 = 0;
  for (const st of strokes) {
    const dur = (drawMs * weight(st)) / sum;
    spans.push([t0, t0 + dur]);
    t0 += dur + gap;
  }
  return spans;
}

// How far each stroke has been drawn at time t (ms since the start)
function penAt(strokes: StrokeOp[], spans: [number, number][], t: number) {
  let done = true;
  const partial: StrokeOp[] = [];
  strokes.forEach((st, i) => {
    const [a, b] = spans[i];
    if (t <= a) {
      done = false;
      return;
    }
    const f = Math.min(1, (t - a) / (b - a));
    if (f < 1) done = false;
    const e = 0.5 * f + 0.5 * f * f * (3 - 2 * f); // pen speeds up, then eases off
    const pos = e * (st.pts.length - 1);
    const i0 = Math.floor(pos);
    const pts = st.pts.slice(0, i0 + 1);
    if (i0 < st.pts.length - 1) {
      const fr = pos - i0;
      const p0 = st.pts[i0];
      const p1 = st.pts[i0 + 1];
      pts.push({ x: p0.x + (p1.x - p0.x) * fr, y: p0.y + (p1.y - p0.y) * fr, w: (p0.w ?? 1) + ((p1.w ?? 1) - (p0.w ?? 1)) * fr });
    }
    partial.push({ ...st, pts });
  });
  return { partial, done };
}

function hintsSeen() {
  try {
    return window.sessionStorage.getItem(HINTS_KEY) === "1";
  } catch {
    return false;
  }
}
function rememberHints() {
  try {
    window.sessionStorage.setItem(HINTS_KEY, "1");
  } catch {
    /* storage blocked: the hints just show again after a reload */
  }
}

const shapeCache = new Map<string, Path2D>();
function fillShape(ctx: CanvasRenderingContext2D, f: ShapeFill, color: string) {
  let path = shapeCache.get(f.d);
  if (!path) {
    path = new Path2D(f.d);
    shapeCache.set(f.d, path);
  }
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(f.x - f.ox * f.k, f.y - f.oy * f.k);
  ctx.scale(f.k, f.k);
  ctx.fill(path);
  ctx.restore();
}

// Paints one recorded stroke (or filled shape)
function paintOp(ctx: CanvasRenderingContext2D, st: StrokeOp, ink: string) {
  if (st.fill) fillShape(ctx, st.fill, st.brush.color === "ink" ? ink : st.brush.color);
  else paintStroke(ctx, st.brush, st.pts, st.seed, ink);
}

function paintStroke(ctx: CanvasRenderingContext2D, b: Brush, pts: Pt[], seed: number, ink: string) {
  if (pts.length === 0) return;
  const color = b.color === "ink" ? ink : b.color;
  const dpr = window.devicePixelRatio || 1;

  ctx.save();
  ctx.globalCompositeOperation = b.style === "eraser" ? "destination-out" : "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.shadowBlur = 0;

  switch (b.style) {
    case "solid":
      strokeRound(ctx, pts, b.size);
      break;

    case "eraser":
      strokeRound(ctx, pts, b.size * 1.5);
      break;

    case "line":
      strokeRound(ctx, pts, b.size);
      break;

      case "calligraphy": {
        // The nib is a short straight edge at a fixed angle. Dragging it sweeps a parallelogram per step:
        // strokes along the nib's direction turn into hairlines, strokes across it are thick.
        const a = (-CALLIGRAPHY_ANGLE * Math.PI) / 180;
        const hx = (Math.cos(a) * b.size * CALLIGRAPHY_NIB) / 2;
        const hy = (Math.sin(a) * b.size * CALLIGRAPHY_NIB) / 2;
        ctx.lineWidth = 1; // keeps hairlines visible
        ctx.lineJoin = "round";
        const quad = (p: Pt, q: Pt) => {
          ctx.beginPath();
          ctx.moveTo(p.x + hx, p.y + hy);
          ctx.lineTo(q.x + hx, q.y + hy);
          ctx.lineTo(q.x - hx, q.y - hy);
          ctx.lineTo(p.x - hx, p.y - hy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        };
        if (pts.length === 1) quad(pts[0], pts[0]);
        for (let i = 1; i < pts.length; i++) quad(pts[i - 1], pts[i]);
        break;
      }

    case "neon": {
      // One glow pass for the whole path, then a bright core on top: always solid
      ctx.shadowColor = color;
      ctx.shadowBlur = b.size * NEON_GLOW * dpr;
      strokeRound(ctx, pts, b.size);
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      strokeRound(ctx, pts, Math.max(1, b.size * 0.35));
      break;
    }

    case "pencil": {
      // Dense, fine grain packed into a thin line
      const r = Math.max(b.size / 2, 0.6);
      const dots = Math.ceil(r * 2) + 3;
      const rnd = mulberry32(seed);
      const reps = pts.length === 1 ? 5 : 1;
      walkPath(pts, 1, (x, y) => {
        for (let rep = 0; rep < reps; rep++) {
          for (let i = 0; i < dots; i++) {
            const a = rnd() * Math.PI * 2;
            const d = Math.sqrt(rnd()) * r;
            ctx.fillRect(x + Math.cos(a) * d - 0.5, y + Math.sin(a) * d - 0.5, 1, 1);
          }
        }
      });
      break;
    }

    case "dotted": {
      const r = b.size / 2;
      ctx.beginPath();
      walkPath(pts, Math.max(b.size * 2, 4), (x, y) => {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      });
      ctx.fill();
      break;
    }

    case "dashed":
      if (pts.length >= 2) strokeDashes(ctx, pts, b.size, b.size * 1.5, b.size * 3.5);
      break;

    case "double": {
      // Two parallel lines with flat ends: no round brush tip anywhere
      if (pts.length >= 2) {
        const { left, right } = offsetPaths(pts, b.size * 0.8);
        const w = Math.max(1, b.size / 3);
        if (left.length >= 2) {
          strokeFlat(ctx, left, w);
          strokeFlat(ctx, right, w);
        }
      }
      break;
    }
  }
  ctx.restore();
}

// Straight-line brush: snaps the angle (from horizontal) to the nearest 5 degrees
const SNAP_DEG = 5;
function snapLine(o: Pt, p: Pt) {
  const dx = p.x - o.x;
  const dy = p.y - o.y;
  const len = Math.hypot(dx, dy);
  const step = (SNAP_DEG * Math.PI) / 180;
  const a = Math.round(Math.atan2(dy, dx) / step) * step;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  return { pt: { x: o.x + ux * len, y: o.y + uy * len }, len, ux, uy };
}

// ---- Bezier pen paths ----
const flatCache = new WeakMap<PenPath, Pt[]>();
function flattenPath(path: PenPath): Pt[] {
  const hit = flatCache.get(path);
  if (hit) return hit;
  const A = path.anchors;
  const out: Pt[] = [{ x: A[0].x, y: A[0].y }];
  const segs = path.closed ? A.length : A.length - 1;
  for (let i = 0; i < segs; i++) {
    const a = A[i];
    const b = A[(i + 1) % A.length];
    const x1 = a.x + a.ox, y1 = a.y + a.oy, x2 = b.x + b.ix, y2 = b.y + b.iy;
    const len = Math.hypot(x1 - a.x, y1 - a.y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(b.x - x2, b.y - y2);
    const n = Math.max(2, Math.ceil(len / 3));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const u = 1 - t;
      out.push({
        x: u * u * u * a.x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * b.x,
        y: u * u * u * a.y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * b.y,
      });
    }
  }
  flatCache.set(path, out);
  return out;
}

// SVG path data for the anchors (used by the on-screen overlay while drawing / editing)
function anchorsToD(A: Anchor[], closed: boolean, ox = 0, oy = 0) {
  if (A.length === 0) return "";
  let d = "M" + (A[0].x + ox) + " " + (A[0].y + oy);
  const segs = closed ? A.length : A.length - 1;
  for (let i = 0; i < segs; i++) {
    const a = A[i];
    const b = A[(i + 1) % A.length];
    d +=
      " C" + (a.x + a.ox + ox) + " " + (a.y + a.oy + oy) + " " + (b.x + b.ix + ox) + " " + (b.y + b.iy + oy) + " " + (b.x + ox) + " " + (b.y + oy);
  }
  return closed ? d + " Z" : d;
}

// Distance from (x, y) to the polyline pts (shifted by ox, oy)
function distToPoly(x: number, y: number, pts: Pt[], ox: number, oy: number) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1].x + ox, ay = pts[i - 1].y + oy;
    const dx = pts[i].x + ox - ax, dy = pts[i].y + oy - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}

// The intro drawing: a dense spirograph (hypotrochoid) around (cx, cy), as evenly spaced points
function spirographPts(cx: number, cy: number, radius: number): Pt[] {
  const R = 29, r = 11, d = 9, turns = 11;
  const k = R - r;
  const sc = radius / (k + d);
  const raw: Pt[] = [];
  const N = 40000;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2 * turns;
    raw.push({ x: cx + (k * Math.cos(t) + d * Math.cos((k / r) * t)) * sc, y: cy + (k * Math.sin(t) - d * Math.sin((k / r) * t)) * sc });
  }
  const out: Pt[] = [raw[0]];
  let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    acc += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    if (acc >= 3) {
      out.push(raw[i]);
      acc = 0;
    }
  }
  out.push(raw[raw.length - 1]);
  return out;
}

// Shift while dragging a handle: lock its angle to the nearest 45 degrees (so horizontal / vertical / diagonal)
function lockAngle(hx: number, hy: number) {
  const len = Math.hypot(hx, hy);
  const a = Math.round(Math.atan2(hy, hx) / (Math.PI / 4)) * (Math.PI / 4);
  return { hx: Math.cos(a) * len, hy: Math.sin(a) * len };
}

const UNDO_PATH = ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"];
const REDO_PATH = ["m15 14 5-5-5-5", "M20 9H9.5a5.5 5.5 0 0 0 0 11H13"];
const SVG_ICON = { width: 17, height: 17, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export default function Home() {
  const textRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const openGestureRef = useRef(false); // true while the finger that opened the menu is still down (its release must not click the menu)
  const tabBarRef = useRef<HTMLDivElement>(null);
  const [barH, setBarH] = useState(TAB_BAR_H); // real height of the tab bar (grows when tabs wrap onto a second line on phones)
  useEffect(() => {
    const el = tabBarRef.current;
    if (!el) return;
    const measure = () => setBarH(Math.max(TAB_BAR_H, Math.round(el.getBoundingClientRect().height)));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const selBoxRef = useRef<HTMLDivElement>(null);
  const gizmoRef = useRef<SVGSVGElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const actionsRef = useRef({
    undo: () => {},
    redo: () => {},
    clear: () => {},
    refresh: () => {},
    deselect: () => {},
    finishPen: () => {},
    clearNode: () => {},
    deleteSelection: () => {},
    resign: () => {},
    openMenuCenter: () => {},
  });

  // ---- Select tool ----
  const [tool, setTool] = useState<Tool>("draw");
  const toolRef = useRef<Tool>(tool);
  toolRef.current = tool;
  const [sel, setSel] = useState<Selection | null>(null);
  const selRef = useRef<Selection | null>(null); // written by the drawing handlers
  const strokeIdRef = useRef(0);
  // On-screen helpers for the pen tool: the path being drawn, and the anchors of the path being edited with direct select
  const [penUI, setPenUI] = useState<{ anchors: Anchor[]; cursor: Pt | null } | null>(null);
  const [nodeUI, setNodeUI] = useState<{ id: number; path: PenPath; ox: number; oy: number; idx: number } | null>(null);
  const [tbPop, setTbPop] = useState<{ kind: "brush" | "color" | "shot" | "grid"; x: number; b: number } | null>(null); // toolbar drop-ups (x = centre, b = distance from the bottom of the window)
  const [grid, setGrid] = useState<GridId>("none"); // dotted / ruled background
  const gridRef = useRef<GridId>("none");
  gridRef.current = grid;
  const [barOpen, setBarOpen] = useState(true); // the bottom toolbar can be hidden
  const [palette, setPalette] = useState<string[]>(COLORS); // the color slots; the "+" button swaps one out
  const lastStyleRef = useRef<StyleId>("solid"); // brush style to come back to after the eraser
  const pickRef = useRef<(t: "brush" | "pen" | "eraser" | "select") => void>(() => {});

  // ---- Signature (see the SIGNATURE_* knobs at the top of the file) ----
  const sigRef = useRef({ ids: new Set<number>(), signed: false, present: false }); // which strokes are the signature, and is it still there
  const sigStartedRef = useRef(false); // the page-open signing only happens once
  // The little bar at the bottom: "that was my signature" joke, or the tools tip
  const [toast, setToast] = useState<"sig" | "tips" | "draw" | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), toast === "sig" ? SIGNATURE_JOKE_MS : toast === "draw" ? DRAW_TIP_MS : TIP_MS);
    return () => window.clearTimeout(id);
  }, [toast]);
  const touchedRef = useRef(false); // the visitor already put a finger / pen on the canvas
  const firstDrawRef = useRef(false); // the visitor already drew a stroke
  const menuSeenRef = useRef(false); // the visitor already opened the tools menu
  const hintsOffRef = useRef(false); // this browser has seen the hints before
  const drawTipShownRef = useRef(false); // the "draw anything" bar only shows once per page load

  // ---- Greeting text (right-click it, or long-press on a phone, to edit) ----
  const [greeting, setGreeting] = useState(DEFAULT_GREETING);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const editingRef = useRef(false);
  editingRef.current = editing;
  const shown = editing ? draft : greeting;
  const startEditRef = useRef<() => void>(() => {});

  const startEdit = () => {
    if (editingRef.current) return;
    setDraft(greeting);
    setEditing(true);
    setMenu(null);
  };
  startEditRef.current = startEdit;

  const finishEdit = (save: boolean) => {
    if (!editingRef.current) return;
    const v = draft.trim();
    if (save && v) setGreeting(v); // an empty box keeps the old text
    setEditing(false);
  };

  // Focus the text box and select everything when editing starts
  useEffect(() => {
    if (!editing) return;
    const id = window.setTimeout(() => {
      const ta = taRef.current;
      if (ta) {
        ta.focus();
        ta.select();
      }
    }, 40);
    return () => window.clearTimeout(id);
  }, [editing]);

  // ---- Theme ----
  const [theme, setTheme] = useState<Theme>("dark");
  const themeRef = useRef<Theme>(theme);
  themeRef.current = theme;
  const cssColor = (c: string) => (c === "ink" ? inkFor(theme) : c);

  // ---- Tabs ----
  // Canvas tabs are session-only (drawings live in memory). The first one is permanent.
  // Portfolio tabs come from portfolio.ts and can't be closed.
  const [canvases, setCanvases] = useState<CanvasTab[]>([{ id: "c1", name: "Canvas" }]);
  const [activeTab, setActiveTab] = useState("c1");
  const dataRef = useRef<Map<string, TabData>>(new Map([["c1", { ops: [], cursor: 0 }]]));
  const activeCanvasRef = useRef("c1"); // which canvas the drawing surface is showing
  const nextIdRef = useRef(2);
  const counterRef = useRef(1);
  const onCanvas = !activeTab.startsWith("p:");

            // ---------- Save / copy the canvas as a picture ----------
            const shotCountRef = useRef(1);
            const shotTimerRef = useRef(0);
            const [shotMode, setShotMode] = useState<"download" | "clipboard">("download");
            const [shotMenu, setShotMenu] = useState(false);
            const [shotNote, setShotNote] = useState("");
            const flashNote = (t: string) => {
              setShotNote(t);
              window.clearTimeout(shotTimerRef.current);
              shotTimerRef.current = window.setTimeout(() => setShotNote(""), 2200);
            };
            // Builds the picture: page background, then your drawing, then the greeting letters where they are right now.
            const makeShot = (): Promise<Blob | null> => {
              const canvas = canvasRef.current;
              if (!canvas) return Promise.resolve(null);
              const dpr = canvas.width / window.innerWidth;
              const top = Math.round(barH * dpr); // leave out the strip under the tab bar
              const out = document.createElement("canvas");
              out.width = canvas.width;
              out.height = canvas.height - top;
              const c = out.getContext("2d");
              if (!c) return Promise.resolve(null);
              const bg = getComputedStyle(canvas.closest("main") ?? document.body).getPropertyValue("--bg").trim() || "#0b0b0f";
              c.fillStyle = bg;
              c.fillRect(0, 0, out.width, out.height);
              c.save();
              c.scale(dpr, dpr);
              c.translate(0, -barH);
              drawGrid(c, gridRef.current, window.innerWidth, window.innerHeight, themeRef.current);
              c.restore();
              c.drawImage(canvas, 0, top, canvas.width, canvas.height - top, 0, 0, out.width, out.height);
              c.save();
              c.scale(dpr, dpr);
              c.translate(0, -barH);
              textRef.current?.querySelectorAll<HTMLElement>("[data-char]").forEach((el) => {
                const r = el.getBoundingClientRect();
                const st = getComputedStyle(el);
                const m = new DOMMatrix(st.transform === "none" ? undefined : st.transform);
                c.save();
                c.translate(r.left + r.width / 2, r.top + r.height / 2);
                c.rotate(Math.atan2(m.b, m.a));
                c.font = st.fontWeight + " " + st.fontSize + " " + st.fontFamily;
                c.fillStyle = st.color;
                c.textAlign = "center";
                c.textBaseline = "middle";
                c.fillText(el.textContent ?? "", 0, 0);
                c.restore();
              });
              c.restore();
              return new Promise((res) => out.toBlob(res, "image/png"));
            };
            const takeShot = async () => {
              setShotMenu(false);
              try {
                if (shotMode === "clipboard") {
                  const item = new ClipboardItem({ "image/png": makeShot().then((b) => b as Blob) });
                  await navigator.clipboard.write([item]);
                  flashNote("Copied to clipboard");
                  return;
                }
                const blob = await makeShot();
                if (!blob) throw new Error("no picture");
                const name = SHOT_PREFIX + shotCountRef.current + ".png";
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = name;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
                shotCountRef.current += 1;
                flashNote("Saved " + name);
              } catch {
                flashNote(shotMode === "clipboard" ? "Copy was blocked. Try Download." : "Couldn't save the picture");
              }
            };

  const onCanvasRef = useRef(true);
  onCanvasRef.current = onCanvas;

  const [brush, setBrush] = useState<Brush>({ color: "#48dbfb", style: "solid", size: 8 });
  const [menu, setMenu] = useState<{ x: number; y: number; touch: boolean } | null>(null);
  const [sub, setSub] = useState<"brush" | "color" | null>(null);
  const [touchUI, setTouchUI] = useState(false); // true once the last tap came from a finger
  const [hist, setHist] = useState({ undo: false, redo: false });

  const brushRef = useRef(brush);
  brushRef.current = brush;
  const menuOpenRef = useRef(false);
  menuOpenRef.current = menu !== null;
  // Opening the tools menu means they found it: drop the tip and don't show it again
  useEffect(() => {
    if (!menu) return;
    menuSeenRef.current = true;
    rememberHints();
    setToast((t) => (t === "tips" || t === "draw" ? null : t));
  }, [menu]);

  // Load saved theme (or follow the system setting the first time)
  useEffect(() => {
    try {
      const saved = localStorage.getItem("dnhn-theme");
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        return;
      }
    } catch {
      // storage unavailable, ignore
    }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      setTheme("light");
    }
  }, []);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("dnhn-theme", next);
    } catch {
      // ignore
    }
  };

  // Keep the cursor ring in sync with brush settings
  useEffect(() => {
    const ring = ringRef.current;
    if (!ring) return;
    const d = Math.max(brush.size * (brush.style === "eraser" ? 1.5 : 1), 6);
    ring.style.width = d + "px";
    ring.style.height = d + "px";
    ring.style.borderColor = brush.style === "eraser" ? inkFor(theme) : cssColor(brush.color);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brush, theme]);

  // Hide the cursor ring while the pie menu is open
  useEffect(() => {
    if (menu && ringRef.current) ringRef.current.style.opacity = "0";
  }, [menu]);

  // ---------- Text physics ----------
  useEffect(() => {
    const container = textRef.current;
    if (!container) return;

    const particles: Particle[] = Array.from(
      container.querySelectorAll<HTMLElement>("[data-char]")
    ).map((el) => ({ el, restX: 0, restY: 0, x: 0, y: 0, vx: 0, vy: 0 }));

    const mouse = { x: -9999, y: -9999 };

    const measure = () => {
      for (const p of particles) {
        const r = p.el.getBoundingClientRect();
        p.restX = r.left + r.width / 2 - p.x;
        p.restY = r.top + r.height / 2 - p.y;
      }
    };
    measure();
    if (document.fonts) {
      document.fonts.ready.then(measure);
    }
    window.addEventListener("resize", measure);

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") onLeave();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onMove);
    window.addEventListener("pointerup", onUp);
    document.addEventListener("pointerleave", onLeave);

    let raf = 0;
    const tick = () => {
      for (const p of particles) {
        const cx = p.restX + p.x;
        const cy = p.restY + p.y;
        const dx = cx - mouse.x;
        const dy = cy - mouse.y;
        const dist = Math.hypot(dx, dy);

        if (dist < RADIUS && dist > 0.001) {
          const falloff = 1 - dist / RADIUS;
          const force = falloff * falloff * PUSH;
          p.vx += (dx / dist) * force;
          p.vy += (dy / dist) * force;
        }

        p.vx += -p.x * SPRING;
        p.vy += -p.y * SPRING;
        p.vx *= DAMPING;
        p.vy *= DAMPING;
        p.x += p.vx;
        p.y += p.vy;

        const mag = Math.hypot(p.x, p.y);
        if (mag > MAX_OFFSET) {
          p.x = (p.x / mag) * MAX_OFFSET;
          p.y = (p.y / mag) * MAX_OFFSET;
        }

        const rot = p.x * 0.4;
        p.el.style.transform =
          "translate3d(" + p.x + "px, " + p.y + "px, 0) rotate(" + rot + "deg)";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
    };
    // Re-run whenever the text changes so every letter gets its own physics
  }, [shown]);

  // ---------- Drawing, selection, undo / redo ----------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const ink = () => inkFor(themeRef.current);

    let current: StrokeOp | null = null;
    let drawing = false;
    let marquee: Rect | null = null;
    let moving: { x0: number; y0: number; dx: number; dy: number } | null = null;
    let liveRaf = 0;
    let snap: HTMLCanvasElement | null = null; // the canvas as it was before the current stroke
    // The signature while it is being written: `op` is the finished shape, `strokes` the pen's route, `partial` how far the pen got
    let signing: { op: StrokeOp; strokes: StrokeOp[]; partial: StrokeOp[]; left: number; top: number; pw: number; ph: number; raf: number } | null = null;
    let revealLayer: HTMLCanvasElement | null = null;
    // The spirograph intro while it is being drawn: `op` is the finished stroke, `n` how many of its points are painted so far
    let spiro: { op: StrokeOp; n: number; raf: number } | null = null;
    let introPending = false; // the spirograph is still to come after the signature
    // Pen tool: the path being drawn (drag = the anchor whose handles are being pulled), and direct select's chosen path
    let penDraft: { anchors: Anchor[]; drag: number | null; cursor: Pt | null } | null = null;
    let node: { id: number; ox: number; oy: number; path: PenPath; idx: number } | null = null;
    let nodeDrag: { kind: "anchor" | "in" | "out"; idx: number; moved: boolean } | null = null;
    let drawTipTimer = 0;
    let tipTimer = 0;
    let sigTimer = 0;
    let lpTimer = 0; // long-press timer (touch)
    let lpStart: Pt | null = null;
    let lastPtype = "mouse";

    const setSelection = (s: Selection | null) => {
      selRef.current = s;
      setSel(s);
    };
    const clearSel = () => setSelection(null);

    // History of the canvas tab being shown. Stored as strokes, so it survives resizing.
    const cur = (): TabData => {
      let d = dataRef.current.get(activeCanvasRef.current);
      if (!d) {
        d = { ops: [], cursor: 0 };
        dataRef.current.set(activeCanvasRef.current, d);
      }
      return d;
    };

    const sync = () => {
      const d = cur();
      setHist({ undo: d.cursor > 0, redo: d.cursor < d.ops.length });
      checkSignature();
    };

    const wipe = () => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    };

    // Replays history up to the cursor: which strokes exist, and where they are now.
    const liveShape = new Map<number, PenPath>(); // pen paths being reshaped right now (before the edit is committed)
    const resolve = (d: TabData = cur()) => {
      let strokes: StrokeOp[] = [];
      const offsets = new Map<number, Pt>();
      const gone = new Set<number>();
      const shapes = new Map<number, PenPath>();
      for (let i = 0; i < d.cursor; i++) {
        const op = d.ops[i];
        if (op.kind === "clear") {
          const keep = new Set(op.keep ?? []);
          strokes = strokes.filter((st) => keep.has(st.id));
          for (const id of [...offsets.keys()]) if (!keep.has(id)) offsets.delete(id);
          for (const id of [...shapes.keys()]) if (!keep.has(id)) shapes.delete(id);
        } else if (op.kind === "stroke") {
          strokes.push(op);
        } else if (op.kind === "reshape") {
          shapes.set(op.id, op.path);
        } else if (op.kind === "move") {
          for (const id of op.ids) {
            const o = offsets.get(id) ?? { x: 0, y: 0 };
            offsets.set(id, { x: o.x + op.dx, y: o.y + op.dy });
          }
        } else if (op.kind === "delete") {
          for (const id of op.ids) gone.add(id);
        }
      }
      const out: { s: StrokeOp; ox: number; oy: number }[] = [];
      for (const s0 of strokes) {
        if (gone.has(s0.id)) continue;
        const o = offsets.get(s0.id);
        const np = liveShape.get(s0.id) ?? shapes.get(s0.id);
        const s = np ? { ...s0, path: np, pts: flattenPath(np) } : s0;
        out.push({ s, ox: o ? o.x : 0, oy: o ? o.y : 0 });
      }
      return out;
    };

    const redraw = (live?: { ids: Set<number>; dx: number; dy: number }) => {
      wipe();
      const col = ink();
      for (const { s, ox, oy } of resolve()) {
        const moved = !!live && live.ids.has(s.id);
        const X = ox + (moved && live ? live.dx : 0);
        const Y = oy + (moved && live ? live.dy : 0);
        if (X !== 0 || Y !== 0) {
          ctx.save();
          ctx.translate(X, Y);
          paintOp(ctx, s, col);
          ctx.restore();
        } else {
          paintOp(ctx, s, col);
        }
      }
      // The signature while it is still being written (it joins the history once it is finished)
      if (signing && activeCanvasRef.current === "c1") {
        drawReveal(ctx, signing, col);
      }
      if (spiro && activeCanvasRef.current === "c1") {
        paintStroke(ctx, spiro.op.brush, spiro.op.pts.slice(0, spiro.n), spiro.op.seed, col);
      }
    };

    // Live drawing: put back the picture from before the stroke, then paint the whole stroke
    const takeSnapshot = () => {
      if (!snap) snap = document.createElement("canvas");
      if (snap.width !== canvas.width || snap.height !== canvas.height) {
        snap.width = canvas.width;
        snap.height = canvas.height;
      }
      const sctx = snap.getContext("2d");
      if (!sctx) return;
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, snap.width, snap.height);
      sctx.drawImage(canvas, 0, 0);
    };

    const paintLive = () => {
      if (!current || !snap) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(snap, 0, 0);
      ctx.restore();
      paintStroke(ctx, current.brush, current.pts, current.seed, ink());
    };

    // Strokes that would draw nothing (e.g. a click with the line brush) aren't kept
    const strokeIsEmpty = (st: StrokeOp) => {
      const n = st.pts.length;
      const s = st.brush.style;
      if (s === "line") {
        return n < 2 || Math.hypot(st.pts[1].x - st.pts[0].x, st.pts[1].y - st.pts[0].y) < 1;
      }
      if (s === "dashed" || s === "double") return n < 2;
      return false;
    };

    const commit = (op: Op) => {
      const d = cur();
      d.ops.length = d.cursor; // drop any redo history
      d.ops.push(op);
      d.cursor = d.ops.length;
      sync();
    };

    // ----- Signature -----
    // The outline is revealed along the pen's route: paint the route thick, then keep the outline only where the route was
    function drawReveal(target: CanvasRenderingContext2D, sg: NonNullable<typeof signing>, color: string) {
      const dpr = window.devicePixelRatio || 1;
      const pad = 12;
      const x0 = Math.floor(sg.left) - pad;
      const y0 = Math.floor(sg.top) - pad;
      if (!revealLayer) revealLayer = document.createElement("canvas");
      const w = Math.ceil((sg.pw + pad * 2) * dpr);
      const h = Math.ceil((sg.ph + pad * 2) * dpr);
      if (revealLayer.width !== w || revealLayer.height !== h) {
        revealLayer.width = w;
        revealLayer.height = h;
      }
      const lc = revealLayer.getContext("2d");
      if (!lc || !sg.op.fill) return;
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, w, h);
      lc.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
      lc.globalCompositeOperation = "source-over";
      lc.fillStyle = "#000";
      lc.strokeStyle = "#000";
      for (const st of sg.partial) strokeVariable(lc, st.pts, st.brush.size);
      lc.globalCompositeOperation = "source-in";
      fillShape(lc, sg.op.fill, color);
      lc.globalCompositeOperation = "source-over";
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.drawImage(revealLayer, x0 * dpr, y0 * dpr);
      target.restore();
    }

    // Strokes of the signature: they go into the history like any drawn stroke, so they can be
    // selected, moved, erased and undone. The popup joke fires when (almost) none of it is left.
    const SIG_SCALE = 0.25; // the "is it still there?" check runs on a quarter-size copy
    let sigCanvas: HTMLCanvasElement | null = null;

    function checkSignature() {
      const sg = sigRef.current;
      if (!sg.signed) return;
      const d = dataRef.current.get("c1");
      if (!d) return;
      const items = resolve(d);
      let last = -1;
      items.forEach((it, i) => {
        if (sg.ids.has(it.s.id)) last = i;
      });
      let gone = last < 0; // deleted, cleared, or undone away
      if (!gone) {
        // Paint just the signature, then only the erasers used after it, and see how much is left
        if (!sigCanvas) sigCanvas = document.createElement("canvas");
        const w = Math.max(1, Math.ceil(window.innerWidth * SIG_SCALE));
        const h = Math.max(1, Math.ceil(window.innerHeight * SIG_SCALE));
        if (sigCanvas.width !== w || sigCanvas.height !== h) {
          sigCanvas.width = w;
          sigCanvas.height = h;
        }
        const c = sigCanvas.getContext("2d", { willReadFrequently: true });
        if (!c) return;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, w, h);
        const count = () => {
          const px = c.getImageData(0, 0, w, h).data;
          let n = 0;
          for (let i = 3; i < px.length; i += 4) if (px[i] > 64) n++;
          return n;
        };
        const paint = (it: { s: StrokeOp; ox: number; oy: number }) => {
          c.save();
          c.setTransform(SIG_SCALE, 0, 0, SIG_SCALE, it.ox * SIG_SCALE, it.oy * SIG_SCALE);
          paintOp(c, it.s, "#000");
          c.restore();
        };
        items.forEach((it) => {
          if (sg.ids.has(it.s.id)) paint(it);
        });
        const before = count();
        if (before > 0) {
          items.forEach((it, i) => {
            if (i > last && it.s.brush.style === "eraser") paint(it);
          });
          gone = count() < before * SIGNATURE_GONE_BELOW;
        }
      }
      if (gone && sg.present) {
        sg.present = false;
        setToast("sig");
      } else if (!gone && !sg.present) {
        sg.present = true;
        setToast((t) => (t === "sig" ? null : t));
      }
    }

    // Stop the animation (if it is running) and put the finished signature into the history
    function finishSigning() {
      const sg = signing;
      if (!sg) return;
      cancelAnimationFrame(sg.raf);
      signing = null;
      const d = dataRef.current.get("c1");
      if (!d) return;
      const sr = sigRef.current;
      const oldIds = [...sr.ids];
      sr.ids = new Set([sg.op.id]);
      sr.signed = true;
      sr.present = true;
      setToast((t) => (t === "sig" ? null : t));
      d.ops.length = d.cursor; // drop any redo history, like a normal stroke would
      if (oldIds.length) d.ops.push({ kind: "delete", ids: oldIds }); // signing again replaces what is left of the old one
      d.ops.push(sg.op);
      d.cursor = d.ops.length;
      redraw();
      sync();
      if (!introPending && !spiro) scheduleDrawTip(DRAW_TIP_DELAY); // the "draw anything" bar comes after the intro
    }

    // ----- Spirograph intro: drawn with the visitor's current brush right after the signature -----
    function finishSpiro() {
      const sp = spiro;
      if (!sp) return;
      cancelAnimationFrame(sp.raf);
      spiro = null;
      const d = dataRef.current.get("c1");
      if (!d) return;
      d.ops.length = d.cursor;
      d.ops.push(sp.op);
      d.cursor = d.ops.length;
      redraw();
      sync();
      scheduleDrawTip(DRAW_TIP_DELAY);
    }

    function startSpiro() {
      introPending = false;
      if (!SPIRO_ON) {
        scheduleDrawTip(DRAW_TIP_DELAY);
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const radius = vw >= vh ? vh * SPIRO_RADIUS_VH : vw * 0.62;
      const b = { ...brushRef.current };
      if (b.style === "eraser") b.style = "solid";
      strokeIdRef.current += 1;
      const op: StrokeOp = { kind: "stroke", id: strokeIdRef.current, brush: b, seed: 7, pts: spirographPts(vw / 2, vh / 2, radius) };
      spiro = { op, n: 1, raf: 0 };
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        spiro.n = op.pts.length;
        finishSpiro();
        return;
      }
      const startAt = performance.now();
      const frame = (now: number) => {
        const sp = spiro;
        if (!sp) return;
        if (current || moving || penDraft) {
          sp.raf = requestAnimationFrame(frame);
          return;
        }
        const f = Math.min(1, (now - startAt) / SPIRO_DURATION);
        const e = 0.72 * f + 0.28 * f * f * (3 - 2 * f);
        sp.n = Math.max(2, Math.ceil(e * (op.pts.length - 1)) + 1);
        if (f >= 1) {
          finishSpiro();
        } else {
          redraw();
          sp.raf = requestAnimationFrame(frame);
        }
      };
      spiro.raf = requestAnimationFrame(frame);
    }

    // Touching the canvas (or undo / clear...) while the intro plays: it finishes instantly
    function finishIntro() {
      if (signing) finishSigning();
      if (introPending) startSpiro();
      if (spiro) finishSpiro();
    }

    // ----- "Draw anything" bar -----
    function scheduleDrawTip(ms: number) {
      if (!DRAW_TIP_ON || drawTipShownRef.current || touchedRef.current || hintsOffRef.current) return;
      window.clearTimeout(drawTipTimer);
      drawTipTimer = window.setTimeout(() => {
        if (drawTipShownRef.current || touchedRef.current) return;
        drawTipShownRef.current = true;
        setToast((t) => (t === null ? "draw" : t)); // never cover the signature joke
      }, ms);
    }

    // The visitor's first real stroke: remember it, and a moment later show the tools tip
    function onFirstDraw() {
      if (firstDrawRef.current) return;
      firstDrawRef.current = true;
      rememberHints();
      if (!TIP_ON || hintsOffRef.current || menuSeenRef.current) return;
      window.clearTimeout(tipTimer);
      tipTimer = window.setTimeout(() => setToast((t) => (t === null ? "tips" : t)), TIP_DELAY);
    }

    // Writes the signature in the bottom-right corner, stroke by stroke
    function startSigning(intro = false) {
      if (!SIGNATURE_ON) {
        if (intro) startSpiro();
        return;
      }
      finishSigning();
      introPending = intro;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const W = Math.min(SIGNATURE_MAX_W, Math.max(SIGNATURE_MIN_W, (vw * SIGNATURE_WIDTH_VW) / 100));
      const k = W / SIGNATURE.w;
      const left = vw - SIGNATURE_MARGIN - W;
      const top = vh - SIGNATURE_MARGIN - SIGNATURE.h * k;
      const routeBrush: Brush = { color: "ink", style: "solid", size: SIGNATURE.maxWidth * k }; // the thickest part of the route; each point says how much of it to use
      const strokes: StrokeOp[] = SIGNATURE.strokes.map((flat) => {
        const pts: Pt[] = [];
        for (let i = 0; i < flat.length; i += 3) {
          pts.push({ x: left + flat[i] * k, y: top + flat[i + 1] * k, w: flat[i + 2] / SIGNATURE.maxWidth });
        }
        return { kind: "stroke", id: 0, brush: routeBrush, seed: 1, pts };
      });
      strokeIdRef.current += 1;
      const op: StrokeOp = {
        kind: "stroke",
        id: strokeIdRef.current,
        brush: { color: "ink", style: "solid", size: SIGNATURE.maxWidth * k },
        seed: 1,
        pts: strokes.flatMap((st) => st.pts), // the pen's route: this is what the select tool finds
        fill: { d: SIGNATURE.path, x: left, y: top, k, ox: SIGNATURE.ox, oy: SIGNATURE.oy },
      };

      signing = { op, strokes, partial: [], left, top, pw: SIGNATURE.w * k, ph: SIGNATURE.h * k, raf: 0 };
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finishSigning(); // no animation for people who asked for less motion
        if (introPending) startSpiro();
        return;
      }

      const spans = planPen(strokes, SIGNATURE_DURATION, 80);
      const startAt = performance.now();
      const frame = (now: number) => {
        const sg = signing;
        if (!sg) return;
        if (current || moving) {
          sg.raf = requestAnimationFrame(frame); // someone is drawing right now: wait, don't repaint under their pen
          return;
        }
        const r = penAt(strokes, spans, now - startAt);
        sg.partial = r.partial;
        if (r.done) {
          finishSigning();
          if (introPending) startSpiro();
        } else {
          redraw();
          sg.raf = requestAnimationFrame(frame);
        }
      };
      signing.raf = requestAnimationFrame(frame);
    }

    // ----- Angle gizmo for the straight-line brush -----
    const GZ_LEN = 96;
    const GZ_R = 28;
    const gz = (name: string) =>
      gizmoRef.current ? gizmoRef.current.querySelector('[data-gz="' + name + '"]') : null;

    const hideGizmo = () => {
      if (gizmoRef.current) gizmoRef.current.style.display = "none";
    };

    const showGizmo = (o: Pt, s: { len: number; ux: number; uy: number }) => {
      const g = gizmoRef.current;
      if (!g) return;
      g.style.display = "block";
      const bx = s.ux >= 0 ? 1 : -1; // which way the horizontal reference points
      const phi = Math.round((Math.acos(Math.min(1, Math.abs(s.ux))) * 180) / Math.PI);
      const r = Math.min(GZ_R, Math.max(10, s.len * 0.45));

      const base = gz("base");
      const grad = gz("grad");
      const dot = gz("dot");
      const arc = gz("arc");
      const label = gz("label");
      if (!base || !grad || !dot || !arc || !label) return;

      const x2 = o.x + bx * GZ_LEN;
      base.setAttribute("x1", String(o.x));
      base.setAttribute("y1", String(o.y));
      base.setAttribute("x2", String(x2));
      base.setAttribute("y2", String(o.y));
      grad.setAttribute("x1", String(o.x));
      grad.setAttribute("y1", String(o.y));
      grad.setAttribute("x2", String(x2));
      grad.setAttribute("y2", String(o.y));
      dot.setAttribute("cx", String(o.x));
      dot.setAttribute("cy", String(o.y));

      if (phi === 0) {
        arc.setAttribute("d", "");
      } else {
        const sweep = bx * s.uy > 0 ? 1 : 0;
        arc.setAttribute(
          "d",
          "M" + (o.x + bx * r) + " " + o.y + " A" + r + " " + r + " 0 0 " + sweep + " " + (o.x + s.ux * r) + " " + (o.y + s.uy * r)
        );
      }

      // Put the number on the far side of the reference line from the drawn line, so the
      // two never overlap
      const side = s.uy > 0 ? -1 : 1;
      label.setAttribute("x", String(o.x + bx * (r + 22)));
      label.setAttribute("y", String(o.y + side * 13));
      label.textContent = phi + "°";
    };

    // ----- Selection helpers -----
    // Strokes that touch the rectangle. Erasers ride along (so erased gaps move with the
    // drawing) but never count as a selection on their own.
    const pickIn = (r: Rect) => {
      const ids: number[] = [];
      let anyInk = false;
      for (const { s, ox, oy } of resolve()) {
        const pad = strokePad(s.brush);
        const box = { x0: r.x0 - pad, y0: r.y0 - pad, x1: r.x1 + pad, y1: r.y1 + pad };
        let hit = false;
        const first = { x: s.pts[0].x + ox, y: s.pts[0].y + oy };
        if (s.pts.length === 1) hit = segHitsRect(first, first, box);
        for (let j = 1; j < s.pts.length && !hit; j++) {
          const a = { x: s.pts[j - 1].x + ox, y: s.pts[j - 1].y + oy };
          const b = { x: s.pts[j].x + ox, y: s.pts[j].y + oy };
          hit = segHitsRect(a, b, box);
        }
        if (hit) {
          ids.push(s.id);
          if (s.brush.style !== "eraser") anyInk = true;
        }
      }
      return anyInk ? ids : [];
    };

    // Box around the selected strokes (based on visible ink, not invisible eraser paths)
    const boundsFor = (ids: number[]) => {
      const want = new Set(ids);
      const items = resolve().filter(({ s }) => want.has(s.id));
      const inkItems = items.filter(({ s }) => s.brush.style !== "eraser");
      const use = inkItems.length ? inkItems : items;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const { s, ox, oy } of use) {
        const pad = strokePad(s.brush);
        for (const p of s.pts) {
          x0 = Math.min(x0, p.x + ox - pad);
          y0 = Math.min(y0, p.y + oy - pad);
          x1 = Math.max(x1, p.x + ox + pad);
          y1 = Math.max(y1, p.y + oy + pad);
        }
      }
      if (!isFinite(x0)) return null;
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };

    const showMarquee = () => {
      const el = marqueeRef.current;
      if (!el) return;
      if (!marquee) {
        el.style.display = "none";
        return;
      }
      const x = Math.min(marquee.x0, marquee.x1);
      const y = Math.min(marquee.y0, marquee.y1);
      el.style.display = "block";
      el.style.transform = "translate(" + x + "px, " + y + "px)";
      el.style.width = Math.abs(marquee.x1 - marquee.x0) + "px";
      el.style.height = Math.abs(marquee.y1 - marquee.y0) + "px";
    };

    // While dragging a selection, repaint with a temporary offset (committed on release)
    const scheduleLive = () => {
      if (liveRaf) return;
      liveRaf = requestAnimationFrame(() => {
        liveRaf = 0;
        const s = selRef.current;
        if (!moving || !s) return;
        redraw({ ids: new Set(s.ids), dx: moving.dx, dy: moving.dy });
        const box = selBoxRef.current;
        if (box) box.style.transform = "translate(" + moving.dx + "px, " + moving.dy + "px)";
      });
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw();
    };
    resize();
    window.addEventListener("resize", resize);

    // ----- Pen tool -----
    const pushPenUI = () => setPenUI(penDraft ? { anchors: penDraft.anchors.map((a) => ({ ...a })), cursor: penDraft.cursor } : null);
    const pushNodeUI = () => setNodeUI(node ? { id: node.id, path: node.path, ox: node.ox, oy: node.oy, idx: node.idx } : null);
    let nodeRaf = 0;

    function commitPath(path: PenPath) {
      strokeIdRef.current += 1;
      const b: Brush = { ...brushRef.current, style: "solid" };
      commit({ kind: "stroke", id: strokeIdRef.current, brush: b, seed: 1, pts: flattenPath(path), path });
      redraw();
      onFirstDraw();
    }

    // Ends the path being drawn: kept as an open path (or thrown away if `discard`, or if it has fewer than 2 anchors)
    function finishPen(discard = false) {
      const dr = penDraft;
      if (!dr) return;
      penDraft = null;
      pushPenUI();
      if (!discard && dr.anchors.length >= 2) commitPath({ anchors: dr.anchors, closed: false });
    }

    function clearNode() {
      if (!node && !nodeDrag) return;
      cancelAnimationFrame(nodeRaf);
      node = null;
      nodeDrag = null;
      if (liveShape.size) {
        liveShape.clear();
        redraw();
      }
      pushNodeUI();
    }

    function deleteAnchor() {
      const nd = node;
      if (!nd || nd.idx < 0) return;
      const A = nd.path.anchors.filter((_, i) => i !== nd.idx);
      if (A.length < 2) {
        commit({ kind: "delete", ids: [nd.id] });
        node = null;
      } else {
        const path: PenPath = { anchors: A, closed: nd.path.closed && A.length > 2 };
        commit({ kind: "reshape", id: nd.id, path });
        node = { ...nd, path, idx: -1 };
      }
      pushNodeUI();
      redraw();
    }

    let lastNodeTap: { id: number; idx: number; t: number } | null = null;

    // Double click on a node: equal-length handles pointing opposite ways. A corner point (no handles) gets handles along its neighbours.
    function symmetrizeAnchor(idx: number) {
      const nd = node;
      if (!nd) return;
      const A = nd.path.anchors.map((a) => ({ ...a }));
      const a = A[idx];
      const n = A.length;
      const closed = nd.path.closed;
      const lo = Math.hypot(a.ox, a.oy);
      const li = Math.hypot(a.ix, a.iy);
      let ux: number, uy: number, len: number;
      if (lo || li) {
        ux = lo ? a.ox / lo : -a.ix / li;
        uy = lo ? a.oy / lo : -a.iy / li;
        len = lo && li ? (lo + li) / 2 : lo || li;
      } else {
        const prev = idx > 0 ? A[idx - 1] : closed ? A[n - 1] : a;
        const next = idx < n - 1 ? A[idx + 1] : closed ? A[0] : a;
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const l = Math.hypot(dx, dy);
        if (l < 1) return;
        ux = dx / l;
        uy = dy / l;
        len = Math.min(Math.hypot(next.x - a.x, next.y - a.y) || l, Math.hypot(a.x - prev.x, a.y - prev.y) || l) / 3;
      }
      a.ox = ux * len;
      a.oy = uy * len;
      a.ix = -ux * len;
      a.iy = -uy * len;
      a.s = true;
      const path: PenPath = { anchors: A, closed };
      commit({ kind: "reshape", id: nd.id, path });
      node = { ...nd, path, idx };
      pushNodeUI();
      redraw();
    }

    // Which anchor / handle of the chosen path is under the pointer?
    function nodeHit(p: Pt, tol: number): { kind: "anchor" | "in" | "out"; idx: number } | null {
      if (!node) return null;
      const A = node.path.anchors;
      for (let i = 0; i < A.length; i++) {
        if (Math.hypot(p.x - (A[i].x + node.ox), p.y - (A[i].y + node.oy)) <= tol) return { kind: "anchor", idx: i };
      }
      for (let i = 0; i < A.length; i++) {
        const a = A[i];
        if ((a.ox || a.oy) && Math.hypot(p.x - (a.x + a.ox + node.ox), p.y - (a.y + a.oy + node.oy)) <= tol) return { kind: "out", idx: i };
        if ((a.ix || a.iy) && Math.hypot(p.x - (a.x + a.ix + node.ox), p.y - (a.y + a.iy + node.oy)) <= tol) return { kind: "in", idx: i };
      }
      return null;
    }

    // The topmost pen path near the pointer
    function pathAt(p: Pt, tol: number) {
      const items = resolve();
      for (let i = items.length - 1; i >= 0; i--) {
        const { s, ox, oy } = items[i];
        if (!s.path) continue;
        if (distToPoly(p.x, p.y, s.pts, ox, oy) <= Math.max(tol, s.brush.size / 2 + 3)) return items[i];
      }
      return null;
    }

    actionsRef.current = {
      undo: () => {
        finishIntro();
        finishPen();
        const d = cur();
        if (current || moving || d.cursor === 0) return;
        d.cursor -= 1;
        setSelection(null);
        clearNode();
        redraw();
        sync();
      },
      redo: () => {
        finishIntro();
        finishPen();
        const d = cur();
        if (current || moving || d.cursor >= d.ops.length) return;
        d.cursor += 1;
        setSelection(null);
        clearNode();
        redraw();
        sync();
      },
      clear: () => {
        finishIntro();
        finishPen(true);
        if (current || moving) return;
        // Clear leaves the corner signature alone (and any erasing done on it). It can still be erased or selected by hand.
        const keep: number[] = [];
        const sg = sigRef.current;
        if (cur() === dataRef.current.get("c1") && sg.signed) {
          const items = resolve();
          let first = -1;
          items.forEach((it, i) => {
            if (sg.ids.has(it.s.id)) {
              keep.push(it.s.id);
              if (first < 0) first = i;
            }
          });
          if (first >= 0) items.forEach((it, i) => i > first && it.s.brush.style === "eraser" && keep.push(it.s.id));
        }
        commit({ kind: "clear", keep });
        setSelection(null);
        clearNode();
        redraw();
      },
      finishPen: () => finishPen(),
      clearNode: () => clearNode(),
      refresh: () => {
        redraw();
        sync();
      },
      deselect: () => {
        setSelection(null);
        clearNode();
      },
      resign: () => startSigning(false),
      openMenuCenter: () => {
        const touch = lastPtype === "touch";
        const R = touch ? PIE_R_TOUCH : PIE_R;
        const x = Math.min(Math.max(window.innerWidth / 2, R), Math.max(window.innerWidth - R, R));
        const y = Math.min(Math.max(window.innerHeight / 2, R), Math.max(window.innerHeight - R, R));
        setSub(null);
        setMenu({ x, y, touch });
        setToast(null);
      },
      deleteSelection: () => {
        finishIntro();
        if (node && node.idx >= 0) {
          deleteAnchor();
          return;
        }
        const s = selRef.current;
        if (!s || current || moving) return;
        commit({ kind: "delete", ids: s.ids });
        setSelection(null);
        redraw();
      },
    };

    // ----- Opening the pie menu / the text editor -----
    const textHit = (x: number, y: number) => {
      const box = textRef.current ? textRef.current.getBoundingClientRect() : null;
      const slack = 10;
      return (
        !!box &&
        x >= box.left - slack &&
        x <= box.right + slack &&
        y >= box.top - slack &&
        y <= box.bottom + slack
      );
    };

    const openAt = (x: number, y: number, touch: boolean) => {
      if (textHit(x, y)) {
        startEditRef.current(); // right-click / long-press on the greeting edits it
        return;
      }
      const R = touch ? PIE_R_TOUCH : PIE_R;
      const mx = Math.min(Math.max(x, R), Math.max(window.innerWidth - R, R));
      const my = Math.min(Math.max(y, R), Math.max(window.innerHeight - R, R));
      setSub(null);
      setMenu({ x: mx, y: my, touch });
    };

    // Abandon whatever stroke / drag is in progress without keeping it
    const discardInteraction = () => {
      const had = drawing || !!current || !!moving || !!marquee || !!nodeDrag;
      drawing = false;
      current = null;
      moving = null;
      marquee = null;
      if (penDraft && penDraft.drag !== null) {
        // the tap that started a long press isn't an anchor
        penDraft.anchors.pop();
        penDraft.drag = null;
        if (penDraft.anchors.length === 0) penDraft = null;
        pushPenUI();
      }
      if (nodeDrag) {
        nodeDrag = null;
        liveShape.clear();
        pushNodeUI();
      }
      showMarquee();
      hideGizmo();
      const box = selBoxRef.current;
      if (box) box.style.transform = "";
      if (had) redraw();
    };

    const cancelLongPress = () => {
      if (lpTimer) window.clearTimeout(lpTimer);
      lpTimer = 0;
    };

    const fireLongPress = () => {
      lpTimer = 0;
      const p = lpStart;
      lpStart = null;
      if (!p) return;
      discardInteraction(); // the tap that started the long press isn't a stroke
      if (editingRef.current) return;
      openGestureRef.current = true;
      openAt(p.x, p.y, true);
    };

    // ----- Pointer handlers -----
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || e.ctrlKey || menuOpenRef.current || !onCanvasRef.current) return;
      if (editingRef.current) return; // first click while editing text just finishes the edit
      touchedRef.current = true; // they found the canvas on their own: no need for the "draw anything" bar
      window.clearTimeout(drawTipTimer);
      setToast((t) => (t === "draw" ? null : t));
      finishIntro(); // touching the canvas during the intro: it finishes instantly, then your stroke starts
      const p = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);

      if (e.pointerType === "touch") {
        cancelLongPress();
        lpStart = p;
        lpTimer = window.setTimeout(fireLongPress, LONG_PRESS_MS);
      }

      const touchTol = e.pointerType === "touch" ? 16 : 9;
      if (toolRef.current === "pen") {
        const dr = penDraft;
        if (dr && dr.anchors.length >= 2 && Math.hypot(p.x - dr.anchors[0].x, p.y - dr.anchors[0].y) <= touchTol) {
          penDraft = null; // clicking the first anchor closes the path
          pushPenUI();
          commitPath({ anchors: dr.anchors, closed: true });
          return;
        }
        const a: Anchor = { x: p.x, y: p.y, ix: 0, iy: 0, ox: 0, oy: 0 };
        if (!penDraft) penDraft = { anchors: [a], drag: 0, cursor: p };
        else {
          penDraft.anchors.push(a);
          penDraft.drag = penDraft.anchors.length - 1;
          penDraft.cursor = p;
        }
        pushPenUI();
        return;
      }

      if (toolRef.current === "direct") {
        const hit = nodeHit(p, touchTol);
        if (hit && node) {
          nodeDrag = { kind: hit.kind, idx: hit.idx, moved: false };
          if (hit.kind === "anchor") {
            const now = performance.now();
            if (lastNodeTap && lastNodeTap.id === node.id && lastNodeTap.idx === hit.idx && now - lastNodeTap.t < 350) {
              lastNodeTap = null;
              nodeDrag = null;
              symmetrizeAnchor(hit.idx); // double click a node: make its handles symmetrical
              return;
            }
            lastNodeTap = { id: node.id, idx: hit.idx, t: now };
            node = { ...node, idx: hit.idx };
            pushNodeUI();
          }
          return;
        }
        const found = pathAt(p, touchTol);
        if (found && found.s.path) {
          clearSel();
          node = { id: found.s.id, ox: found.ox, oy: found.oy, path: found.s.path, idx: -1 };
          pushNodeUI();
          return;
        }
        if (node) {
          node = null;
          pushNodeUI();
        }
      }

      if (toolRef.current === "select" || toolRef.current === "direct") {
        const s = selRef.current;
        if (s && p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h) {
          moving = { x0: p.x, y0: p.y, dx: 0, dy: 0 };
        } else {
          setSelection(null);
          marquee = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
          showMarquee();
        }
        return;
      }

      drawing = true;
      const seed = Math.floor(Math.random() * 2147483647);
      const b = { ...brushRef.current };
      strokeIdRef.current += 1;
      current = { kind: "stroke", id: strokeIdRef.current, brush: b, seed, pts: [p] };
      takeSnapshot();
      paintLive();
    };

    const onMove = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      const p = { x: e.clientX, y: e.clientY };
      const isSelect = toolRef.current === "select" || toolRef.current === "direct";
      const notBrush = toolRef.current !== "draw";
      if (lpTimer && lpStart && Math.hypot(p.x - lpStart.x, p.y - lpStart.y) > LONG_PRESS_SLOP) {
        cancelLongPress(); // finger moved: it's a stroke, not a long press
      }

      const ring = ringRef.current;
      if (ring) {
        ring.style.transform = "translate(" + p.x + "px, " + p.y + "px) translate(-50%, -50%)";
        const overBar = !!(e.target as HTMLElement | null)?.closest?.("[data-chrome]");
        const hide =
          menuOpenRef.current ||
          overBar ||
          !onCanvasRef.current ||
          notBrush ||
          editingRef.current ||
          e.pointerType === "touch";
        ring.style.opacity = hide ? "0" : "1";
      }

      if (nodeDrag && node) {
        // direct select: pulling an anchor or one of its handles
        const base = { x: p.x - node.ox, y: p.y - node.oy };
        const A = node.path.anchors.map((a) => ({ ...a }));
        const a = A[nodeDrag.idx];
        if (nodeDrag.kind === "anchor") {
          a.x = base.x;
          a.y = base.y;
        } else {
          const out = nodeDrag.kind === "out";
          let hx = base.x - a.x;
          let hy = base.y - a.y;
          if (e.shiftKey) ({ hx, hy } = lockAngle(hx, hy));
          if (out) {
            a.ox = hx;
            a.oy = hy;
          } else {
            a.ix = hx;
            a.iy = hy;
          }
          if (e.altKey) a.s = false;
          else if (a.s) {
            const l = Math.hypot(hx, hy) || 1;
            const other = (out ? Math.hypot(a.ix, a.iy) : Math.hypot(a.ox, a.oy)) || l; // the other handle keeps its length, mirrors the direction
            if (out) {
              a.ix = (-hx / l) * other;
              a.iy = (-hy / l) * other;
            } else {
              a.ox = (-hx / l) * other;
              a.oy = (-hy / l) * other;
            }
          }
        }
        node.path = { anchors: A, closed: node.path.closed };
        liveShape.set(node.id, node.path);
        nodeDrag.moved = true;
        if (!nodeRaf)
          nodeRaf = requestAnimationFrame(() => {
            nodeRaf = 0;
            redraw();
          });
        pushNodeUI();
        return;
      }
      if (toolRef.current === "pen") {
        if (penDraft) {
          penDraft.cursor = p;
          const di = penDraft.drag;
          if (di !== null) {
            // pulling out the handles of the anchor just placed: the two handles stay opposite each other
            const a = penDraft.anchors[di];
            let hx = p.x - a.x;
            let hy = p.y - a.y;
            if (e.shiftKey) ({ hx, hy } = lockAngle(hx, hy)); // Shift: lock the handle to 45 degree steps
            if (Math.hypot(hx, hy) >= 4) {
              a.ox = hx;
              a.oy = hy;
              if (e.altKey) a.s = false; // Alt / Option: only the outgoing handle moves (asymmetric)
              else {
                a.ix = -hx;
                a.iy = -hy;
                a.s = true;
              }
            }
          }
          pushPenUI();
        }
        return;
      }
      if (moving) {
        moving.dx = p.x - moving.x0;
        moving.dy = p.y - moving.y0;
        scheduleLive();
        return;
      }
      if (marquee) {
        marquee.x1 = p.x;
        marquee.y1 = p.y;
        showMarquee();
        return;
      }
      if (isSelect) {
        const s = selRef.current;
        const inside = !!s && p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h;
        canvas.style.cursor = inside ? "move" : "crosshair";
        return;
      }

      if (!drawing || !current) return;
      if (current.brush.style === "line") {
        const o = current.pts[0];
        const s = snapLine(o, p);
        current.pts = [o, s.pt];
        showGizmo(o, s);
        paintLive();
        return;
      }
      const last = current.pts[current.pts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) >= 0.5) {
        current.pts.push(p);
        paintLive();
      }
    };

    const onUp = () => {
      cancelLongPress();
      lpStart = null;
      drawing = false;
      hideGizmo();
      if (penDraft && penDraft.drag !== null) {
        penDraft.drag = null;
        pushPenUI();
      }
      if (nodeDrag) {
        const nd = nodeDrag;
        nodeDrag = null;
        cancelAnimationFrame(nodeRaf);
        nodeRaf = 0;
        if (node && nd.moved) commit({ kind: "reshape", id: node.id, path: node.path });
        liveShape.clear();
        redraw();
        pushNodeUI();
      }
      if (current) {
        const st = current;
        current = null;
        if (strokeIsEmpty(st)) redraw();
        else {
          commit(st);
          if (st.brush.style !== "eraser") onFirstDraw();
        }
      }

      if (moving) {
        const m = moving;
        moving = null;
        const s = selRef.current;
        const box = selBoxRef.current;
        if (box) box.style.transform = "";
        if (s && Math.hypot(m.dx, m.dy) >= 1) {
          commit({ kind: "move", ids: s.ids, dx: m.dx, dy: m.dy });
          setSelection({ ...s, x: s.x + m.dx, y: s.y + m.dy });
        }
        redraw();
      }

      if (marquee) {
        const r = marquee;
        marquee = null;
        showMarquee();
        const rect = {
          x0: Math.min(r.x0, r.x1),
          y0: Math.min(r.y0, r.y1),
          x1: Math.max(r.x0, r.x1),
          y1: Math.max(r.y0, r.y1),
        };
        // A tiny drag is just a click: it only clears the selection
        if (rect.x1 - rect.x0 >= 3 || rect.y1 - rect.y0 >= 3) {
          const ids = pickIn(rect);
          const b = ids.length ? boundsFor(ids) : null;
          if (b) setSelection({ ids, x: b.x, y: b.y, w: b.w, h: b.h });
        }
      }
    };

    // Scroll ON a brush size button (the toolbar one, or the pie menu's) to change thickness: 1px per step, with a
    // cooldown so trackpad momentum can't run away. Tune WHEEL_STEP / WHEEL_COOLDOWN at the top of the file.
    let wheelAcc = 0;
    let lastStepAt = 0;
    const onWheel = (e: WheelEvent) => {
      if (!onCanvasRef.current) return; // let portfolio tabs scroll normally
      if (tabBarRef.current && tabBarRef.current.contains(e.target as Node)) return;
      e.preventDefault();
      if (editingRef.current) return;
      if (!(e.target as HTMLElement | null)?.closest?.("[data-size-ctl]")) return; // only the size button reacts to scrolling
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      wheelAcc += e.deltaY * unit;
      if (Math.abs(wheelAcc) < WHEEL_STEP) return;
      const now = performance.now();
      if (now - lastStepAt < WHEEL_COOLDOWN) {
        wheelAcc = 0; // throw away extra distance instead of banking it
        return;
      }
      lastStepAt = now;
      const dir = wheelAcc < 0 ? 1 : -1; // scroll up = thicker
      wheelAcc = 0;
      setBrush((b) => ({ ...b, size: Math.min(80, Math.max(1, b.size + dir)) }));
    };

    const onContext = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === "TEXTAREA") return; // normal browser menu while typing
      if (tabBarRef.current && tabBarRef.current.contains(target as Node)) {
        e.preventDefault();
        return;
      }
      if (!onCanvasRef.current) return; // normal browser menu on portfolio tabs
      e.preventDefault();

      if (lastPtype === "touch") {
        // Some phones also send a context-menu event after a long press. Our own
        // long-press timer normally got there first, so only act if it hasn't.
        if (!menuOpenRef.current && !editingRef.current) {
          cancelLongPress();
          discardInteraction();
          openAt(e.clientX, e.clientY, true);
        }
        return;
      }

      onUp(); // finish any stroke / selection drag in progress
      openAt(e.clientX, e.clientY, false);
    };

    const onGlobalUp = () => {
      if (!openGestureRef.current) return;
      // the browser fires a click right after the release; let it pass before the menu is live
      window.setTimeout(() => {
        openGestureRef.current = false;
      }, 150);
    };

    const onGlobalDown = (e: PointerEvent) => {
      lastPtype = e.pointerType;
      setTouchUI(e.pointerType === "touch");
      const m = menuRef.current;
      if (m && !m.contains(e.target as Node)) setMenu(null);
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        !!t &&
        (t.tagName === "TEXTAREA" ||
          (t.tagName === "INPUT" && (t as HTMLInputElement).type !== "color") ||
          t.isContentEditable);
      if (typing) return; // let the text box handle its own keys

      if (e.key === "Escape") {
        setTbPop(null);
        if (menuOpenRef.current) setMenu(null);
        else if (penDraft) finishPen();
        else if (node) clearNode();
        else if (selRef.current) setSelection(null);
        else if (toolRef.current === "select") setTool("draw");
        else if (toolRef.current === "direct") setTool("pen");
        return;
      }
      if (!onCanvasRef.current) return;

      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === "z") {
          e.preventDefault();
          if (e.shiftKey) actionsRef.current.redo();
          else actionsRef.current.undo();
        } else if (k === "y") {
          e.preventDefault();
          actionsRef.current.redo();
        }
        return;
      }

      if (e.key === "Enter" && penDraft) {
        e.preventDefault();
        finishPen();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (penDraft) {
          e.preventDefault();
          penDraft.anchors.pop(); // takes back the last anchor
          penDraft.drag = null;
          if (penDraft.anchors.length === 0) penDraft = null;
          pushPenUI();
          return;
        }
        if (node && node.idx >= 0) {
          e.preventDefault();
          deleteAnchor();
          return;
        }
        if (selRef.current) {
          e.preventDefault();
          actionsRef.current.deleteSelection();
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (k === "v") pickRef.current("select"); // V = select tool (direct select while the pen is active)
      else if (k === "b") pickRef.current("brush"); // B = brush
      else if (k === "p") pickRef.current("pen"); // P = pen
      else if (k === "e") pickRef.current("eraser"); // E = eraser
      else if (e.key === "[") setBrush((b) => ({ ...b, size: Math.max(1, b.size - 1) }));
      else if (e.key === "]") setBrush((b) => ({ ...b, size: Math.min(80, b.size + 1) }));
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("contextmenu", onContext);
    window.addEventListener("pointerdown", onGlobalDown);
    window.addEventListener("pointerup", onGlobalUp);
    window.addEventListener("pointercancel", onGlobalUp);
    window.addEventListener("keydown", onKey);

    // Sign the canvas a beat after the page opens (once per visit). The "draw anything" bar follows the signature.
    hintsOffRef.current = hintsSeen();
    if (!sigStartedRef.current) {
      sigTimer = window.setTimeout(() => {
        sigStartedRef.current = true;
        startSigning(true); // signature first, then the spirograph (and every refresh plays it again)
      }, SIGNATURE_DELAY);
    }

    return () => {
      window.clearTimeout(sigTimer);
      window.clearTimeout(drawTipTimer);
      window.clearTimeout(tipTimer);
      if (signing) cancelAnimationFrame(signing.raf);
      signing = null;
      if (spiro) cancelAnimationFrame(spiro.raf);
      spiro = null;
      cancelAnimationFrame(nodeRaf);
      cancelAnimationFrame(liveRaf);
      cancelLongPress();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("contextmenu", onContext);
      window.removeEventListener("pointerdown", onGlobalDown);
      window.removeEventListener("pointerup", onGlobalUp);
      window.removeEventListener("pointercancel", onGlobalUp);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Repaint when the theme changes so "ink" strokes switch color
  useEffect(() => {
    actionsRef.current.refresh();
  }, [theme]);

  // Switching tools: crosshair + no brush ring for everything but the brush / eraser; leaving select drops the selection
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) canvas.style.cursor = tool === "draw" || tool === "pen" ? "" : "crosshair"; // brush and pen use your custom cursor
    if (tool !== "draw" && ringRef.current) ringRef.current.style.opacity = "0";
    if (tool !== "pen") actionsRef.current.finishPen(); // leaving the pen keeps the path drawn so far
    if (tool !== "direct") actionsRef.current.clearNode();
    if (tool === "draw" || tool === "pen") actionsRef.current.deselect();
  }, [tool]);

  // The brush style to come back to after using the eraser
  useEffect(() => {
    if (brush.style !== "eraser") lastStyleRef.current = brush.style;
  }, [brush.style]);

  // Toolbar / keyboard tool switching. Select while the pen is active becomes direct select (edit a pen path's anchors).
  pickRef.current = (t) => {
    setTbPop(null);
    const cur = toolRef.current;
    if (t === "select") {
      setTool(cur === "pen" || cur === "direct" ? "direct" : "select");
      return;
    }
    if (t === "eraser") {
      if (brushRef.current.style !== "eraser") setBrush((b) => ({ ...b, style: "eraser" }));
      setTool("draw");
      return;
    }
    if (brushRef.current.style === "eraser") setBrush((b) => ({ ...b, style: lastStyleRef.current }));
    setTool(t === "pen" ? "pen" : "draw");
  };

  // The toolbar can be hidden; remember it
  useEffect(() => {
    try {
      if (localStorage.getItem("dnhn-toolbar") === "hidden") setBarOpen(false);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    try {
      const g = localStorage.getItem("dnhn-grid");
      if (GRIDS.some((x) => x.id === g)) setGrid(g as GridId);
    } catch {
      /* ignore */
    }
  }, []);
  const chooseGrid = (g: GridId) => {
    setGrid(g);
    setTbPop(null);
    try {
      localStorage.setItem("dnhn-grid", g);
    } catch {
      /* ignore */
    }
  };
  const toggleBar = () => {
    setTbPop(null);
    setBarOpen((o) => {
      try {
        localStorage.setItem("dnhn-toolbar", o ? "hidden" : "shown");
      } catch {
        /* ignore */
      }
      return !o;
    });
  };

  // ---------- Tab actions ----------
  const selectTab = (id: string) => {
    actionsRef.current.finishPen();
    setTbPop(null);
    setActiveTab(id);
    setMenu(null);
    actionsRef.current.deselect();
    if (!id.startsWith("p:")) {
      activeCanvasRef.current = id;
      actionsRef.current.refresh();
    }
  };

  const addCanvas = () => {
    const id = "c" + nextIdRef.current;
    nextIdRef.current += 1;
    counterRef.current += 1;
    dataRef.current.set(id, { ops: [], cursor: 0 });
    setCanvases((list) => [...list, { id, name: "Canvas " + counterRef.current }]);
    selectTab(id);
  };

  const closeCanvas = (id: string) => {
    if (id === "c1") return;
    const d = dataRef.current.get(id);
    if (d && d.cursor > 0 && !window.confirm("Close this canvas? Its drawing will be lost.")) {
      return;
    }
    const idx = canvases.findIndex((c) => c.id === id);
    if (idx < 1) return;
    const fallback = canvases[idx - 1].id;
    dataRef.current.delete(id);
    setCanvases(canvases.filter((c) => c.id !== id));
    if (activeTab === id) {
      selectTab(fallback);
    } else if (activeCanvasRef.current === id) {
      activeCanvasRef.current = fallback;
      actionsRef.current.deselect();
      actionsRef.current.refresh();
    }
  };

  // ---------- Pie menu content ----------
  const close = () => setMenu(null);

  // Which tool is active in the toolbar (the eraser is the brush with the "eraser" style)
  const isEraser = brush.style === "eraser";
  const actTool: "brush" | "eraser" | "pen" | "select" | "direct" = tool === "draw" ? (isEraser ? "eraser" : "brush") : tool;

  // Scroll on a size button (handled in the canvas effect) or press and drag sideways on it to change the thickness
  const sizeDragRef = useRef<{ x: number; size: number } | null>(null);
  const sizeProps = {
    onPointerDown: (e: ReactPointerEvent<Element>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      sizeDragRef.current = { x: e.clientX, size: brushRef.current.size };
    },
    onPointerMove: (e: ReactPointerEvent<Element>) => {
      const d = sizeDragRef.current;
      if (!d) return;
      const size = Math.min(80, Math.max(1, Math.round(d.size + (e.clientX - d.x) / 3)));
      setBrush((b) => (b.size === size ? b : { ...b, size }));
    },
    onPointerUp: () => {
      sizeDragRef.current = null;
    },
    onPointerCancel: () => {
      sizeDragRef.current = null;
    },
  };

  // The pie menu follows the active tool: what it offers depends on what the toolbar has selected
  const brushSlice: Slice = {
    id: "brush",
    icon: "✎",
    label: "Brush",
    active: sub === "brush",
    onSelect: () => setSub((s) => (s === "brush" ? null : "brush")),
  };
  const colorSlice: Slice = {
    id: "color",
    icon: "●",
    iconColor: cssColor(brush.color),
    label: "Color",
    active: sub === "color",
    onSelect: () => setSub((s) => (s === "color" ? null : "color")),
  };
  const sizeSlice: Slice = { id: "size", icon: String(brush.size), label: "Size", sizeCtl: true, onSelect: () => {} };
  const selectSlice: Slice = {
    id: "select",
    icon: tool === "direct" ? "▷" : "⬚",
    label: tool === "pen" || tool === "direct" ? "Nodes" : "Select",
    active: tool === "select" || tool === "direct",
    onSelect: () => {
      if (tool === "select") setTool("draw");
      else if (tool === "direct") setTool("pen");
      else pickRef.current("select");
      close();
    },
  };
  const deleteSlice: Slice = {
    id: "delete",
    icon: "⌫",
    label: "Delete",
    disabled: !sel && !(nodeUI && nodeUI.idx >= 0),
    onSelect: () => {
      actionsRef.current.deleteSelection();
      close();
    },
  };
  const undoSlice: Slice = { id: "undo", iconPath: UNDO_PATH, label: "Undo", disabled: !hist.undo, onSelect: () => actionsRef.current.undo() };
  const redoSlice: Slice = { id: "redo", iconPath: REDO_PATH, label: "Redo", disabled: !hist.redo, onSelect: () => actionsRef.current.redo() };
  const clearSlice: Slice = {
    id: "clear",
    icon: "✕",
    label: "Clear",
    onSelect: () => {
      actionsRef.current.clear();
      close();
    },
  };
  // On desktop the color picker is the middle of the pie, so the main ring has no Color slice there (touch keeps it: its middle is the back button)
  const hasColor = actTool === "brush" || actTool === "pen";
  const mainFor = (withColor: boolean): Slice[] => {
    const col = withColor && hasColor ? [colorSlice] : [];
    return actTool === "eraser"
      ? [sizeSlice, brushSlice, selectSlice, undoSlice, redoSlice, clearSlice] // no color for the eraser
      : actTool === "pen"
        ? [...col, sizeSlice, brushSlice, selectSlice, undoSlice, redoSlice, clearSlice]
        : actTool === "select" || actTool === "direct"
          ? [selectSlice, deleteSlice, brushSlice, undoSlice, redoSlice, clearSlice]
          : [brushSlice, ...col, sizeSlice, selectSlice, undoSlice, redoSlice, clearSlice];
  };
  const mainSlices = mainFor(false);
  const touchSlices = mainFor(true);

  const brushSlices: Slice[] = STYLES.map((s) => ({
    id: s.id,
    label: s.label,
    active: brush.style === s.id,
    onSelect: () => {
      setBrush((b) => ({ ...b, style: s.id }));
      setTool("draw");
      close();
    },
  }));

  const colorSlices: Slice[] = [
    ...palette.map((c) => ({
      id: c,
      label: "",
      fill: cssColor(c),
      active: brush.color === c,
      onSelect: () => {
        setBrush((b) => ({ ...b, color: c, style: b.style === "eraser" ? "solid" : b.style }));
        setTool((t) => (t === "pen" || t === "direct" ? t : "draw"));
        close();
      },
    })),
    {
      id: "custom",
      label: "+",
      onSelect: () => {
        const input = colorInputRef.current;
        if (input && menu) {
          input.style.left = menu.x + "px";
          input.style.top = menu.y + "px";
          input.click();
        }
        close();
      },
    },
  ];

  const previewR = Math.min(Math.max(brush.size / 2, 2), 20);
  const portfolioTab = PORTFOLIO.find((p) => "p:" + p.id === activeTab);

  // Pie menu helpers
  const pieR = menu && menu.touch ? PIE_R_TOUCH : PIE_R;
  const centerPreview =
    brush.style === "eraser" ? (
      <circle
        className="pie-text"
        r={previewR}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeDasharray="3 3"
        style={{ pointerEvents: "none", stroke: "var(--fg)", fill: "none" }}
      />
    ) : (
      <circle r={previewR} style={{ pointerEvents: "none", fill: cssColor(brush.color) }} />
    );

  // Thickness slider (touch): thin on the left end of the half circle, thick on the right end
  const sliderAng = Math.PI * (1 - (brush.size - 1) / 79);
  const thumbX = TOUCH_SLIDER_R * Math.cos(sliderAng);
  const thumbY = TOUCH_SLIDER_R * Math.sin(sliderAng);
  const setSizeFromPointer = (e: { clientX: number; clientY: number }) => {
    if (!menu) return;
    const dx = e.clientX - menu.x;
    const dy = e.clientY - menu.y;
    let a = Math.atan2(dy, dx); // the lower half of the circle is 0 .. PI
    if (a < 0) a = dx < 0 ? Math.PI : 0; // finger above the middle: snap to the nearer end
    const t = 1 - a / Math.PI;
    const size = Math.min(80, Math.max(1, Math.round(1 + t * 79)));
    setBrush((b) => ({ ...b, size }));
  };

  const canvasTabEl = (c: CanvasTab) => {
    const permanent = c.id === "c1";
    return (
      <div
        key={c.id}
        className={
          "tab-item clickable" + (activeTab === c.id ? " active" : "") + (permanent ? "" : " closable")
        }
        onClick={() => selectTab(c.id)}
      >
        <span className="tab-label">{c.name}</span>
        {!permanent && (
          <span
            className="tab-x clickable"
            title="Close canvas"
            onClick={(e) => {
              e.stopPropagation();
              closeCanvas(c.id);
            }}
          >
            ×
          </span>
        )}
      </div>
    );
  };

  return (
    <main
      data-theme={theme}
      style={{
        position: "fixed",
        inset: 0,
        background: "var(--bg)",
        color: "var(--fg)",
        overflow: "hidden",
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        touchAction: "none",
        colorScheme: theme,
      }}
    >
      <style>{`
        main[data-theme="dark"] {
          --bg: #0b0b0f; --fg: #f5f5f7; --muted: rgba(245,245,247,0.6);
          --panel: rgba(255,255,255,0.06); --border: rgba(255,255,255,0.13);
          --bar: rgba(16,16,22,0.96); --ph: #26262d; --grid: rgba(${GRID_RGB.dark},${GRID_ALPHA});
          --pie-bg: rgba(28,28,36,0.95); --pie-hover: rgba(78,78,104,0.98);
        }
        main[data-theme="light"] {
          --bg: #f4f4f1; --fg: #16161d; --muted: rgba(22,22,29,0.6);
          --panel: rgba(0,0,0,0.05); --border: rgba(0,0,0,0.14);
          --bar: rgba(250,250,247,0.96); --ph: #d9d9d6; --grid: rgba(${GRID_RGB.light},${GRID_ALPHA});
          --pie-bg: rgba(255,255,255,0.96); --pie-hover: rgba(222,222,232,0.98);
        }

        /* Custom cursors (files live in public/cursors). Numbers = hotspot x y. */
        main {
          --cursor-default: url("/cursors/cursor.png") 3 28, auto;
          --cursor-hover: url("/cursors/cursor-hover.png") 4 28, pointer;
          --cursor-pressed: url("/cursors/cursor-pressed.png") 3 28, pointer;
          cursor: var(--cursor-default);
        }
        main * { cursor: inherit; }
        main .clickable { cursor: var(--cursor-hover); }
        main .clickable:active { cursor: var(--cursor-pressed); }

        @keyframes pieIn {
          from { opacity: 0; transform: scale(0.7); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes sigToastIn {
          from { opacity: 0; transform: translate(-50%, 28px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .sig-toast {
          position: fixed; left: 50%; bottom: calc(76px + env(safe-area-inset-bottom, 0px)); z-index: 7;
          display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 18px; border-radius: 999px;
          background: var(--bar); border: 1px solid var(--border); color: var(--fg);
          backdrop-filter: blur(10px); box-shadow: 0 10px 30px rgba(0,0,0,0.3);
          font-size: 14px; white-space: nowrap; user-select: none;
          animation: sigToastIn 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
        }
        .sig-toast button {
          border: 0; border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px;
          background: var(--fg); color: var(--bg);
        }
        .sig-toast button.sig-x { background: transparent; color: var(--muted); padding: 6px 9px; }
        .sig-toast button.sig-x:hover { color: var(--fg); }
        @media (max-width: 600px) {
          .sig-toast { bottom: calc(190px + env(safe-area-inset-bottom, 0px)); font-size: 13px; } /* sits above the toolbar */
        }
        .pie-dark { fill: var(--pie-bg); stroke: var(--border); stroke-width: 1; transition: fill 0.12s; }
        .pie-dark:hover { fill: var(--pie-hover); }
        .pie-color { stroke: var(--border); stroke-width: 1; transition: filter 0.12s; }
        .pie-color:hover { filter: brightness(1.18); }
        .pie-active { stroke: var(--fg) !important; stroke-width: 2.5 !important; }
        .pie-text { fill: var(--fg); }
        .pie-center { fill: var(--pie-bg); stroke: var(--border); stroke-width: 1; }

        .tabbar { display: flex; align-items: flex-end; height: ${TAB_BAR_H}px; padding: 0 10px; }
        .tab-scroll { display: flex; align-items: flex-end; gap: 3px; flex: 1; min-width: 0; height: 100%; overflow-x: auto; scrollbar-width: none; }
        .tab-scroll::-webkit-scrollbar { display: none; }
        
        .theme-btn { align-self: center; }
        .tab-tools { display: flex; align-items: center; justify-content: flex-end; gap: 6px; margin-left: 10px; flex: none; align-self: center; }
        .tl-icon { order: 0; }
        .tl-main { order: 1; }

        /* Phones: tabs wrap onto as many lines as they need instead of scrolling sideways, and each tab is a
           closed rounded rectangle. The resume / theme / social buttons move to a row at the bottom. */
        @media (max-width: ${PHONE_MAX}px) {
          .tabbar { height: auto; min-height: ${TAB_BAR_H}px; align-items: flex-start; padding: 6px 10px; }
          .tabbar .tab-scroll { flex-wrap: wrap; height: auto; overflow: visible; align-items: center; gap: 4px; }
          .tabbar .tab-item { height: 28px; border-radius: 8px; border-bottom: 1px solid transparent; }
          /* Centre the label on its capital letters, whatever the font (older browsers ignore this and centre the line as before) */
          .tabbar .tab-label { display: block; text-box: trim-both cap alphabetic; }
          .tabbar .tab-item.active { border-color: var(--border); }
          .tabbar .tab-sep { display: none; }
          .tabbar .tab-tools { position: fixed; left: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); z-index: 6; margin: 0; gap: 6px; flex-wrap: nowrap; max-width: calc(100vw - 32px); }
          .tl-resume { order: 0; } .tl-theme { order: 1; } .tl-main { order: 2; } .tl-icon { order: 3; }
          .pf-scroll { padding-bottom: 96px !important; } /* room under the content for the bottom buttons */
        }
        .tab-item {
          display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 14px;
          border-radius: 8px 8px 0 0; font-size: 13px; white-space: nowrap; flex-shrink: 0;
          color: var(--muted); border: 1px solid transparent; border-bottom: none;
        }
        .tab-item.closable { padding-right: 8px; }
        .tab-item:hover { background: var(--panel); }
        .tab-item.active { background: var(--bg); color: var(--fg); border-color: var(--border); }
        .tab-x {
          width: 18px; height: 18px; border-radius: 4px; display: inline-flex;
          align-items: center; justify-content: center; font-size: 14px; line-height: 1; opacity: 0.5;
        }
        .tab-x:hover { opacity: 1; background: var(--border); }
        .tab-sep { width: 1px; height: 16px; background: var(--border); align-self: center; margin: 0 4px; flex-shrink: 0; }
        .icon-btn {
          width: 28px; height: 28px; border-radius: 8px; border: none; padding: 0; flex-shrink: 0;
          display: inline-flex; align-items: center; justify-content: center;
          background: var(--panel); color: var(--fg);
        }
        .icon-btn:hover { background: var(--border); }

        /* Bottom toolbar (canvas tabs): sits to the right of the capture button */
        .tb-wrap { position: fixed; left: 16px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); z-index: 4; display: flex; align-items: center; gap: 6px; }
        .tb { display: flex; align-items: center; gap: 2px; height: 34px; padding: 0 3px; box-sizing: border-box; border-radius: 10px;
          background: var(--bar); border: 1px solid var(--border); backdrop-filter: blur(10px); user-select: none; min-width: 0; }
        .tb-btn { width: 28px; height: 28px; border: 0; border-radius: 7px; padding: 0; flex: none; display: inline-flex; align-items: center; justify-content: center;
          background: transparent; color: var(--fg); font: inherit; }
        .tb-btn:hover { background: var(--panel); }
        .tb-btn.active { background: var(--fg); color: var(--bg); }
        .tb-btn.on { background: var(--border); }
        .tb-btn:disabled { opacity: 0.35; pointer-events: none; }
        .tb-caret { width: 14px; margin-left: -4px; border-radius: 5px; }
        .tb-break { display: none; }
        .tb-sep { width: 1px; height: 18px; background: var(--border); margin: 0 3px; flex: none; }
        .tb-size { width: auto; padding: 0 8px; gap: 6px; font-size: 12px; font-variant-numeric: tabular-nums; touch-action: none; }
        .tb-size .dotbox { width: 16px; height: 16px; display: grid; place-items: center; }
        .tb-swatch { width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid var(--fg); display: block; }
        .tb-pop { position: fixed; transform: translateX(-50%); z-index: 7; padding: 4px; border-radius: 10px; background: var(--bar);
          border: 1px solid var(--border); backdrop-filter: blur(10px); box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
        .tb-pop .row { display: flex; align-items: center; gap: 8px; width: 100%; padding: 7px 12px 7px 8px; border: 0; border-radius: 7px; background: transparent;
          color: var(--fg); font: inherit; font-size: 13px; text-align: left; white-space: nowrap; }
        .tb-pop .row:hover, .tb-pop .row.on { background: var(--panel); }
        .tb-colors { display: grid; grid-template-columns: repeat(5, 26px); gap: 6px; padding: 6px; }
        .tb-colors button { width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid var(--border); padding: 0; color: var(--fg); font: inherit; font-size: 15px; line-height: 1; }
        .tb-colors button.on { border-color: var(--fg); box-shadow: 0 0 0 1px var(--bg) inset; }
        @media (max-width: ${PHONE_MAX}px) {
          /* sits right above the resume / theme row; the buttons wrap onto more rows instead of scrolling sideways */
          .tb-wrap { left: 16px; right: 16px; bottom: calc(52px + env(safe-area-inset-bottom, 0px)); align-items: flex-end; }
          .tb { flex-wrap: wrap; height: auto; padding: 3px; row-gap: 2px; justify-content: flex-start; }
          .tb-sep { display: none; }
          .tb { justify-content: flex-start; }
          .tb-break { display: block; flex-basis: 100%; height: 0; }
        }
      `}</style>

      {/* The grid sits behind the canvas, so erasing never wipes it */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          visibility: onCanvas ? "visible" : "hidden",
          backgroundImage:
            grid === "dots"
              ? "radial-gradient(circle, var(--grid) 1.1px, transparent 1.6px)"
              : grid === "lines"
                ? "linear-gradient(to bottom, transparent " + (GRID_STEP - 1) + "px, var(--grid) " + (GRID_STEP - 1) + "px)"
                : grid === "squares"
                  ? "linear-gradient(to bottom, transparent " + (GRID_STEP - 1) + "px, var(--grid) " + (GRID_STEP - 1) + "px), linear-gradient(to right, transparent " + (GRID_STEP - 1) + "px, var(--grid) " + (GRID_STEP - 1) + "px)"
                  : "none",
          backgroundSize: GRID_STEP + "px " + GRID_STEP + "px",
          backgroundPosition: grid === "dots" ? "0 0" : "1px 1px",
        }}
      />
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 0,
          visibility: onCanvas ? "visible" : "hidden",
          WebkitTouchCallout: "none",
          userSelect: "none",
          WebkitUserSelect: "none",
        }}
      />

      {/* Greeting in the top-left corner. Right-click it to edit. Only visible on canvas tabs,
          and doesn't block drawing. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: barH,
          padding: "20px 36px",
          pointerEvents: "none",
          zIndex: 1,
          opacity: onCanvas ? 1 : 0,
          transition: "opacity 0.2s",
        }}
      >
        <div
          ref={textRef}
          style={{
            position: "relative",
            display: "flex",
            flexWrap: "wrap",
            columnGap: "0.28em",
            maxWidth: "min(1100px, calc(100vw - 72px))",
            minWidth: "2ch",
            minHeight: "1.1em",
            fontSize: "clamp(2.25rem, 5.2vw, 4.5rem)",
            fontWeight: 700,
            lineHeight: 1.1,
            userSelect: "none",
          }}
        >
          {shown.split("\n").map((line, li) => (
            <Fragment key={li}>
              {li > 0 && <span style={{ flexBasis: "100%", height: 0 }} />}
              {line
                .split(/\s+/)
                .filter(Boolean)
                .map((word, wi) => (
                  <span key={wi} style={{ display: "inline-flex", whiteSpace: "nowrap" }}>
                    {Array.from(word).map((ch, ci) => (
                      <span
                        key={ci}
                        data-char
                        style={{
                          display: "inline-block",
                          willChange: "transform",
                          visibility: editing ? "hidden" : "visible",
                        }}
                      >
                        {ch}
                      </span>
                    ))}
                  </span>
                ))}
            </Fragment>
          ))}

          {editing && (
            <>
              <textarea
                ref={taRef}
                value={draft}
                maxLength={GREETING_MAX_LENGTH}
                rows={1}
                spellCheck={false}
                aria-label="Edit greeting text"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    finishEdit(true);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    finishEdit(false);
                  }
                }}
                onBlur={() => finishEdit(true)}
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  boxSizing: "border-box",
                  margin: 0,
                  padding: 0,
                  border: "none",
                  outline: "2px dashed var(--muted)",
                  outlineOffset: 8,
                  borderRadius: 4,
                  background: "transparent",
                  color: "inherit",
                  caretColor: "var(--fg)",
                  font: "inherit",
                  letterSpacing: "inherit",
                  resize: "none",
                  overflow: "hidden",
                  pointerEvents: "auto",
                  userSelect: "text",
                  WebkitUserSelect: "text",
                  cursor: "text",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: "calc(100% + 22px)",
                  fontSize: 12,
                  fontWeight: 400,
                  lineHeight: 1.4,
                  whiteSpace: "nowrap",
                  color: "var(--muted)",
                  pointerEvents: "none",
                }}
              >
                Enter to save · Shift+Enter for a new line · Esc to cancel
              </div>
            </>
          )}
        </div>
      </div>

      {/* Dashed box while dragging a selection */}
      <div
        ref={marqueeRef}
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          display: "none",
          background: "rgba(72,219,251,0.12)",
          pointerEvents: "none",
          zIndex: 4,
        }}
      >
        {/* Drawn as SVG so all four sides always show, whatever the screen's pixel density (CSS dashed borders drop sides on some phones) */}
        <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <rect width="100%" height="100%" fill="none" stroke="var(--bg)" strokeOpacity={0.7} strokeWidth={3.5} />
          <rect width="100%" height="100%" fill="none" stroke="var(--fg)" strokeWidth={1.5} strokeDasharray="5 4" />
        </svg>
      </div>

      {/* Box around the selected drawing (drag inside it to move, Delete to remove) */}
      {sel && (tool === "select" || tool === "direct") && (
        <div
          ref={selBoxRef}
          style={{
            position: "fixed",
            left: sel.x,
            top: sel.y,
            width: sel.w,
            height: sel.h,
            pointerEvents: "none",
            zIndex: 4,
          }}
        >
          <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            <rect width="100%" height="100%" fill="none" stroke="var(--bg)" strokeOpacity={0.7} strokeWidth={3.5} />
            <rect width="100%" height="100%" fill="none" stroke="var(--fg)" strokeWidth={1.5} strokeDasharray="5 4" />
          </svg>
          {/* On a touch screen there is no Delete key, so show a Delete button on the box */}
          {touchUI && (
            <button
              className="clickable"
              onClick={() => actionsRef.current.deleteSelection()}
              style={{
                position: "absolute",
                right: 0,
                ...(sel.y < 80 ? { top: "100%", marginTop: 10 } : { bottom: "100%", marginBottom: 10 }),
                pointerEvents: "auto",
                padding: "7px 14px",
                borderRadius: 999,
                border: "1px solid var(--border)",
                background: "var(--bar)",
                color: "#ff5a5f",
                font: "inherit",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Delete
            </button>
          )}
        </div>
      )}

      {/* Portfolio view */}
      {portfolioTab && (
        <div
          className="pf-scroll"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: barH,
            bottom: 0,
            overflowY: "auto",
            padding: "28px 32px 64px",
            background: "var(--bg)",
            zIndex: 2,
            touchAction: "pan-y",
          }}
        >
          {portfolioTab.kind === "maps" ? (
            <Maps key={portfolioTab.id} tab={portfolioTab} topInset={barH} />
          ) : (
            <Bento key={portfolioTab.id} tab={portfolioTab} />
          )}
        </div>
      )}



      {/* Pen tool: the path being drawn, and the anchors of the path being edited with direct select */}
      {onCanvas && (penUI || nodeUI) && (
        <svg aria-hidden="true" style={{ position: "fixed", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 4, overflow: "visible", color: "var(--fg)" }}>
          {penUI && (() => {
            const A = penUI.anchors;
            const last = A[A.length - 1];
            const col = cssColor(brush.color);
            const near = !!penUI.cursor && A.length >= 2 && Math.hypot(penUI.cursor.x - A[0].x, penUI.cursor.y - A[0].y) <= 9;
            return (
              <>
                {A.length >= 2 && <path d={anchorsToD(A, false)} fill="none" stroke={col} strokeWidth={brush.size} strokeLinecap="round" strokeLinejoin="round" />}
                {penUI.cursor && last && (
                  <path
                    d={"M" + last.x + " " + last.y + " C" + (last.x + last.ox) + " " + (last.y + last.oy) + " " + penUI.cursor.x + " " + penUI.cursor.y + " " + penUI.cursor.x + " " + penUI.cursor.y}
                    fill="none"
                    stroke={col}
                    strokeOpacity={0.5}
                    strokeWidth={brush.size}
                    strokeLinecap="round"
                  />
                )}
                {last && (last.ox || last.oy) && (
                  <>
                    {(last.ix || last.iy) && <line x1={last.x} y1={last.y} x2={last.x + last.ix} y2={last.y + last.iy} stroke="currentColor" strokeWidth={1} />}
                    <line x1={last.x} y1={last.y} x2={last.x + last.ox} y2={last.y + last.oy} stroke="currentColor" strokeWidth={1} />
                    {(last.ix || last.iy) && <circle cx={last.x + last.ix} cy={last.y + last.iy} r={3} fill="currentColor" />}
                    <circle cx={last.x + last.ox} cy={last.y + last.oy} r={3} fill="currentColor" />
                  </>
                )}
                {A.map((a, i) => (
                  <rect key={i} x={a.x - 4} y={a.y - 4} width={8} height={8} fill={i === 0 && near ? "var(--fg)" : "var(--bg)"} stroke="currentColor" strokeWidth={1.5} />
                ))}
                {near && <circle cx={A[0].x} cy={A[0].y} r={10} fill="none" stroke="currentColor" strokeWidth={1.5} />}
              </>
            );
          })()}
          {nodeUI && (
            <>
              <path d={anchorsToD(nodeUI.path.anchors, nodeUI.path.closed, nodeUI.ox, nodeUI.oy)} fill="none" stroke="#48dbfb" strokeWidth={1.25} />
              {nodeUI.path.anchors.map((a, i) => {
                const ax = a.x + nodeUI.ox;
                const ay = a.y + nodeUI.oy;
                return (
                  <g key={i}>
                    {(a.ox || a.oy) && (
                      <>
                        <line x1={ax} y1={ay} x2={ax + a.ox} y2={ay + a.oy} stroke="#48dbfb" strokeWidth={1} />
                        <circle cx={ax + a.ox} cy={ay + a.oy} r={3.5} fill="var(--bg)" stroke="#48dbfb" strokeWidth={1.5} />
                      </>
                    )}
                    {(a.ix || a.iy) && (
                      <>
                        <line x1={ax} y1={ay} x2={ax + a.ix} y2={ay + a.iy} stroke="#48dbfb" strokeWidth={1} />
                        <circle cx={ax + a.ix} cy={ay + a.iy} r={3.5} fill="var(--bg)" stroke="#48dbfb" strokeWidth={1.5} />
                      </>
                    )}
                    <rect x={ax - 4.5} y={ay - 4.5} width={9} height={9} fill={i === nodeUI.idx ? "#48dbfb" : "var(--bg)"} stroke="#48dbfb" strokeWidth={1.5} />
                  </g>
                );
              })}
            </>
          )}
        </svg>
      )}
      {/* A finger can't press Enter: a Done button next to the path being drawn */}
      {onCanvas && penUI && touchUI && penUI.anchors.length >= 2 && (
        <button
          className="clickable"
          onClick={() => actionsRef.current.finishPen()}
          style={{
            position: "fixed",
            left: Math.min(Math.max(penUI.anchors[penUI.anchors.length - 1].x - 30, 12), window.innerWidth - 90),
            top: Math.max(penUI.anchors[penUI.anchors.length - 1].y - 52, barH + 8),
            zIndex: 5, padding: "7px 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--bar)", color: "var(--fg)", font: "inherit", fontSize: 13, fontWeight: 600,
          }}
        >
          Done
        </button>
      )}

      {/* Toolbar (canvas tabs): tools, brush options, color, thickness, undo / redo / clear. The little arrow hides it. */}
      {onCanvas && (
        <>
          {tbPop && <div style={{ position: "fixed", inset: 0, zIndex: 3 }} onPointerDown={() => setTbPop(null)} />}
          <div className="tb-wrap" data-chrome="" onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
            <button
              className="icon-btn clickable"
              onClick={toggleBar}
              aria-label={barOpen ? "Hide toolbar" : "Show toolbar"}
              aria-expanded={barOpen}
              title={barOpen ? "Hide toolbar" : "Show toolbar"}
              style={{ border: "1px solid var(--border)", height: 34, width: 24 }}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ transform: barOpen ? "none" : "rotate(180deg)" }}>
                <path d="M15 6l-6 6 6 6" />
              </svg>
            </button>
            {shotNote && (
              <div style={{ position: "absolute", left: 0, bottom: "calc(100% + 8px)", padding: "6px 10px", borderRadius: 8, fontSize: 12, whiteSpace: "nowrap", background: "var(--bar)", border: "1px solid var(--border)", color: "var(--fg)", pointerEvents: "none" }}>
                {shotNote}
              </div>
            )}
            {barOpen && (
              <div className="tb" role="toolbar" aria-label="Drawing tools">
                <button className="tb-btn clickable" onClick={takeShot} title={shotMode === "download" ? "Save the drawing as a picture" : "Copy the drawing as a picture"} aria-label="Capture the drawing">
                  <svg {...SVG_ICON}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13.5" r="3.5" /></svg>
                </button>
                <button
                  className="tb-btn tb-caret clickable"
                  aria-label="Capture options"
                  aria-expanded={tbPop?.kind === "shot"}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setTbPop((p) => (p?.kind === "shot" ? null : { kind: "shot", x: r.left + r.width / 2, b: window.innerHeight - r.top + 10 }));
                  }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ transform: tbPop?.kind === "shot" ? "none" : "rotate(180deg)" }}><path d="M6 15l6-6 6 6" /></svg>
                </button>
                <span className="tb-sep" />
                <button className={"tb-btn clickable" + (actTool === "pen" ? " active" : "")} onClick={() => pickRef.current("pen")} title="Pen (P): click for corners, click and drag for curves, click the first point to close" aria-label="Pen">
                  <svg {...SVG_ICON}><path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.6 7.6" /><circle cx="11" cy="11" r="2" /></svg>
                </button>
                <button className={"tb-btn clickable" + (actTool === "brush" ? " active" : "")} onClick={() => pickRef.current("brush")} title={"Brush (B): " + (STYLES.find((x) => x.id === (isEraser ? lastStyleRef.current : brush.style))?.label ?? "")} aria-label="Brush">
                  <svg {...SVG_ICON}><path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08" /><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z" /></svg>
                </button>
                <button
                  className="tb-btn tb-caret clickable"
                  aria-label="Brush types"
                  aria-expanded={tbPop?.kind === "brush"}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setTbPop((p) => (p?.kind === "brush" ? null : { kind: "brush", x: r.left + r.width / 2, b: window.innerHeight - r.top + 10 }));
                  }}
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ transform: tbPop?.kind === "brush" ? "none" : "rotate(180deg)" }}><path d="M6 15l6-6 6 6" /></svg>
                </button>
                <button className={"tb-btn clickable" + (actTool === "eraser" ? " active" : "")} onClick={() => pickRef.current("eraser")} title="Eraser (E)" aria-label="Eraser">
                  <svg {...SVG_ICON}><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" /><path d="M22 21H7" /><path d="m5 11 9 9" /></svg>
                </button>
                <button
                  className={"tb-btn clickable" + (actTool === "select" || actTool === "direct" ? " active" : "")}
                  onClick={() => pickRef.current("select")}
                  title={actTool === "pen" || actTool === "direct" ? "Direct select (V): edit a pen path's anchors and handles" : "Select (V): drag a box to select, drag a selection to move it"}
                  aria-label={actTool === "pen" || actTool === "direct" ? "Direct select" : "Select"}
                >
                  <svg {...SVG_ICON} fill={actTool === "direct" || actTool === "pen" ? "none" : "currentColor"}><path d="M5 3l14 8-6.5 1.8L10 19z" /></svg>
                </button>
                <span className="tb-sep" />
                <button
                  className="tb-btn clickable"
                  disabled={actTool === "eraser" || actTool === "select" || actTool === "direct"}
                  title="Color"
                  aria-label="Color"
                  aria-expanded={tbPop?.kind === "color"}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setTbPop((p) => (p?.kind === "color" ? null : { kind: "color", x: r.left + r.width / 2, b: window.innerHeight - r.top + 10 }));
                  }}
                >
                  <span className="tb-swatch" style={{ background: cssColor(brush.color) }} />
                </button>
                <button className="tb-btn tb-size clickable" data-size-ctl="" title="Thickness: scroll or drag on it" aria-label={"Brush thickness " + brush.size + " pixels"} {...sizeProps}>
                  <span className="dotbox"><span style={{ width: 2 + ((brush.size - 1) / 79) * 12, height: 2 + ((brush.size - 1) / 79) * 12, borderRadius: "50%", background: "currentColor", display: "block" }} /></span>
                  <span>{brush.size}</span>
                </button>
                <span className="tb-break" />
                <button
                  className={"tb-btn clickable" + (grid !== "none" ? " on" : "")}
                  title="Grid: dots, ruled lines or squares"
                  aria-label="Grid"
                  aria-expanded={tbPop?.kind === "grid"}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    setTbPop((p) => (p?.kind === "grid" ? null : { kind: "grid", x: r.left + r.width / 2, b: window.innerHeight - r.top + 10 }));
                  }}
                >
                  <svg {...SVG_ICON} strokeWidth={2.6}><path d="M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01" /></svg>
                </button>
                <span className="tb-sep" />
                <button className="tb-btn clickable" disabled={!hist.undo} onClick={() => actionsRef.current.undo()} title="Undo" aria-label="Undo">
                  <svg {...SVG_ICON}>{UNDO_PATH.map((d) => <path key={d} d={d} />)}</svg>
                </button>
                <button className="tb-btn clickable" disabled={!hist.redo} onClick={() => actionsRef.current.redo()} title="Redo" aria-label="Redo">
                  <svg {...SVG_ICON}>{REDO_PATH.map((d) => <path key={d} d={d} />)}</svg>
                </button>
                <button className="tb-btn clickable" onClick={() => actionsRef.current.clear()} title="Clear canvas (your signature stays)" aria-label="Clear canvas">
                  <svg {...SVG_ICON}><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></svg>
                </button>
              </div>
            )}
          </div>
          {tbPop && (
            <div className="tb-pop" data-chrome="" style={{ left: Math.min(Math.max(tbPop.x, 110), window.innerWidth - 110), bottom: tbPop.b }} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
              {tbPop.kind === "grid" ? (
                GRIDS.map((g) => (
                  <button key={g.id} className={"row clickable" + (grid === g.id ? " on" : "")} onClick={() => chooseGrid(g.id)}>
                    <span style={{ width: 14 }}>{grid === g.id ? "✓" : ""}</span>
                    {g.label}
                  </button>
                ))
              ) : tbPop.kind === "shot" ? (
                (["download", "clipboard"] as const).map((m) => (
                  <button key={m} className={"row clickable" + (shotMode === m ? " on" : "")} onClick={() => { setShotMode(m); setTbPop(null); }}>
                    <span style={{ width: 14 }}>{shotMode === m ? "✓" : ""}</span>
                    {m === "download" ? "Download PNG" : "Copy to clipboard"}
                  </button>
                ))
              ) : tbPop.kind === "brush" ? (
                STYLES.filter((x) => x.id !== "eraser").map((x) => (
                  <button
                    key={x.id}
                    className={"row clickable" + (actTool === "brush" && brush.style === x.id ? " on" : "")}
                    onClick={() => {
                      setBrush((b) => ({ ...b, style: x.id }));
                      setTool("draw");
                      setTbPop(null);
                    }}
                  >
                    <span style={{ width: 14 }}>{brush.style === x.id ? "✓" : ""}</span>
                    {x.label}
                  </button>
                ))
              ) : (
                <div className="tb-colors">
                  {palette.map((c) => (
                    <button
                      key={c}
                      className={"clickable" + (brush.color === c ? " on" : "")}
                      aria-label={c === "ink" ? "Ink (follows the theme)" : c}
                      style={{ background: cssColor(c) }}
                      onClick={() => {
                        setBrush((b) => ({ ...b, color: c, style: b.style === "eraser" ? "solid" : b.style }));
                        setTool((t) => (t === "pen" || t === "direct" ? t : "draw"));
                        setTbPop(null);
                      }}
                    />
                  ))}
                  <button
                    className="clickable"
                    aria-label="Custom color"
                    onClick={() => {
                      const input = colorInputRef.current;
                      if (input) {
                        input.style.left = tbPop.x + "px";
                        input.style.top = window.innerHeight - tbPop.b + "px";
                        input.click();
                      }
                      setTbPop(null);
                    }}
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Bar that slides up from the bottom: the "that was my signature" joke, or the tools tip */}
      {toast && onCanvas && (
        <div key={toast} className="sig-toast" role="status" onContextMenu={(e) => e.stopPropagation()}>
          <span>{toast === "sig" ? SIGNATURE_JOKE : toast === "draw" ? DRAW_TIP_TEXT : touchUI ? TIP_TEXT_TOUCH : TIP_TEXT}</span>
          {toast !== "draw" && (
            <button
              className="clickable"
              onClick={() => (toast === "sig" ? actionsRef.current.resign() : actionsRef.current.openMenuCenter())}
            >
              {toast === "sig" ? SIGNATURE_JOKE_BUTTON : TIP_BUTTON}
            </button>
          )}
          <button className="clickable sig-x" aria-label="Dismiss" onClick={() => setToast(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Tab bar */}
      <div
        ref={tabBarRef}
        className="tabbar"
        data-chrome=""
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          background: "var(--bar)",
          borderBottom: "1px solid var(--border)",
          zIndex: 6,
          userSelect: "none",
        }}
      >
        <div className="tab-scroll">
          {canvasTabEl(canvases[0])}

          {PORTFOLIO.length > 0 && <span className="tab-sep" />}
          {PORTFOLIO.map((p) => (
            <div
              key={p.id}
              className={"tab-item clickable" + (activeTab === "p:" + p.id ? " active" : "")}
              onClick={() => selectTab("p:" + p.id)}
            >
              <span className="tab-label">{p.title}</span>
            </div>
          ))}

          {canvases.length > 1 && <span className="tab-sep" />}
          {canvases.slice(1).map((c) => canvasTabEl(c))}

          <button
            className="icon-btn clickable"
            onClick={addCanvas}
            title="New canvas"
            style={{ alignSelf: "center", marginLeft: 4, fontSize: 16, lineHeight: 1 }}
          >
            +
          </button>
        </div>

        <div className="tab-tools">
        {ICON_LINKS.map((l) => (
          <a
            key={l.url + l.icon}
            className="icon-btn theme-btn tl-icon clickable"
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={l.label}
            aria-label={l.label}
            style={{ textDecoration: "none" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {l.icon === "instagram" ? (
                <>
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
                </>
              ) : l.icon === "email" ? (
                <>
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Zm0 0c0 1.657 1.007 3 2.25 3S21 13.657 21 12a9 9 0 1 0-2.636 6.364M16.5 12V8.25" />
                </>
              ) : l.icon === "linkedin" ? (
                <>
                  <path
                    fill="currentColor"
                    stroke="none"
                    transform="scale(0.2667)"
                    d="M 83.349 0 H 6.651 C 2.978 0 0 2.887 0 6.447 v 77.106 C 0 87.114 2.978 90 6.651 90 h 76.698 C 87.022 90 90 87.114 90 83.553 V 6.447 C 90 2.887 87.022 0 83.349 0 z M 27.282 75.339 H 13.688 v -40.64 h 13.594 V 75.339 z M 20.485 29.151 h -0.088 c -4.562 0 -7.512 -3.121 -7.512 -7.021 c 0 -3.988 3.04 -7.022 7.69 -7.022 c 4.651 0 7.513 3.034 7.601 7.022 C 28.176 26.03 25.225 29.151 20.485 29.151 z M 76.299 75.339 H 62.707 V 53.598 c 0 -5.463 -1.968 -9.19 -6.887 -9.19 c -3.756 0 -5.992 2.513 -6.975 4.94 c -0.359 0.868 -0.447 2.081 -0.447 3.296 v 22.695 H 34.804 c 0 0 0.178 -36.826 0 -40.64 h 13.594 v 5.756 c 1.806 -2.769 5.036 -6.709 12.251 -6.709 c 8.944 0 15.65 5.808 15.65 18.291 V 75.339 z"
                  />
                </>
              ) : (
                <>
                  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
                  <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                </>
              )}
            </svg>
          </a>
        ))}

        {TEXT_LINKS.map((l) => (
          <a
            key={l.url + l.label}
            className="icon-btn theme-btn tl-main clickable"
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ width: "auto", padding: "0 10px", fontSize: 12, textDecoration: "none", whiteSpace: "nowrap" }}
          >
            {l.label} ↗
          </a>
        ))}

        {RESUME_URL && (
          <a
            className="icon-btn theme-btn tl-resume clickable"
            href={RESUME_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ width: "auto", padding: "0 10px", fontSize: 12, textDecoration: "none", whiteSpace: "nowrap" }}
          >
            {RESUME_LABEL} ↗
          </a>
        )}

        <button
          className="icon-btn theme-btn tl-theme clickable"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          aria-label="Toggle light and dark mode"
        >
          {theme === "dark" ? (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </svg>
          )}
        </button>
        </div>
      </div>

      {/* Brush size ring that follows the cursor (canvas tabs only) */}
      <div
        ref={ringRef}
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: 8,
          height: 8,
          border: "1.5px solid #48dbfb",
          borderRadius: "50%",
          boxShadow: "0 0 0 1px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.25)",
          pointerEvents: "none",
          zIndex: 5,
          opacity: 0,
        }}
      />

      {/* Hidden color picker used by the "+" custom color slice */}
      <input
        ref={colorInputRef}
        type="color"
        value={cssColor(brush.color)}
        tabIndex={-1}
        onChange={(e) => {
          const v = e.target.value;
          // the new color takes the place of the slot in use (or the last slot, when ink is selected)
          setPalette((pl) => {
            const i = pl.indexOf(brushRef.current.color);
            const at = i > 0 ? i : pl.length - 1;
            return pl.map((c, k) => (k === at ? v : c));
          });
          setBrush((b) => ({ ...b, color: v, style: b.style === "eraser" ? "solid" : b.style }));
          setTool((t) => (t === "pen" || t === "direct" ? t : "draw"));
        }}
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: 1,
          height: 1,
          opacity: 0,
          pointerEvents: "none",
        }}
      />

      {/* Angle gizmo for the straight-line brush (only visible while dragging a line) */}
      <svg
        ref={gizmoRef}
        aria-hidden="true"
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          zIndex: 4,
          display: "none",
          overflow: "visible",
          color: "var(--fg)",
        }}
      >
        <defs>
          <linearGradient id="gz-fade" data-gz="grad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.9" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line data-gz="base" stroke="url(#gz-fade)" strokeWidth="1.25" />
        <path data-gz="arc" fill="none" stroke="currentColor" strokeWidth="1.25" />
        <circle data-gz="dot" r="2.5" fill="currentColor" />
        <text
          data-gz="label"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="12"
          fill="currentColor"
          style={{ paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 3, strokeLinejoin: "round", userSelect: "none" }}
        />
      </svg>

      {/* Pie menu. Desktop: two rings (the brush / color ring wraps around the main ring).
          Touch: one ring at a time, the centre is a back button, and a thin half-circle
          slider underneath sets the brush thickness. */}
      {menu && (
        <div
          ref={menuRef}
          onClickCapture={(e) => {
            if (openGestureRef.current) e.stopPropagation();
          }}
          style={{
            position: "fixed",
            left: menu.x - pieR,
            top: menu.y - pieR,
            width: pieR * 2,
            height: pieR * 2,
            zIndex: 10,
            pointerEvents: "none",
            animation: "pieIn 0.14s ease-out",
          }}
        >
          <svg
            width={pieR * 2}
            height={pieR * 2}
            viewBox={-pieR + " " + -pieR + " " + pieR * 2 + " " + pieR * 2}
            style={{ display: "block", overflow: "visible", pointerEvents: "none" }}
          >
            {menu.touch ? (
              <>
                {sub === null && <Ring slices={touchSlices.filter((s) => !s.sizeCtl)} r0={TOUCH_RING.r0} r1={TOUCH_RING.r1} />}
                {sub === "brush" && <Ring slices={brushSlices} r0={TOUCH_RING.r0} r1={TOUCH_RING.r1} />}
                {sub === "color" && <Ring slices={colorSlices} r0={TOUCH_RING.r0} r1={TOUCH_RING.r1} />}

                {/* Center: back to the previous ring (or close, on the first ring) */}
                <g
                  className="clickable"
                  onClick={() => (sub ? setSub(null) : close())}
                  style={{ pointerEvents: "auto" }}
                >
                  <circle className="pie-center" r={TOUCH_CENTER_R} />
                  {sub ? (
                    <>
                      <text
                        y={-5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={20}
                        className="pie-text"
                        style={{ pointerEvents: "none", userSelect: "none" }}
                      >
                        ←
                      </text>
                      <text
                        y={13}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={10}
                        className="pie-text"
                        style={{ pointerEvents: "none", userSelect: "none" }}
                      >
                        Back
                      </text>
                    </>
                  ) : (
                    centerPreview
                  )}
                </g>

                {/* Thickness slider: thin half circle under the menu, thin on the left, thick on the right */}
                <g>
                  <path
                    d={"M " + -TOUCH_SLIDER_R + " 0 A " + TOUCH_SLIDER_R + " " + TOUCH_SLIDER_R + " 0 0 0 " + TOUCH_SLIDER_R + " 0"}
                    fill="none"
                    stroke="var(--border)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    style={{ pointerEvents: "none" }}
                  />
                  {brush.size > 1 && (
                    <path
                      d={"M " + -TOUCH_SLIDER_R + " 0 A " + TOUCH_SLIDER_R + " " + TOUCH_SLIDER_R + " 0 0 0 " + thumbX + " " + thumbY}
                      fill="none"
                      stroke="var(--fg)"
                      strokeWidth={3}
                      strokeLinecap="round"
                      style={{ pointerEvents: "none" }}
                    />
                  )}
                  <circle
                    cx={thumbX}
                    cy={thumbY}
                    r={9}
                    fill="var(--fg)"
                    stroke="var(--bg)"
                    strokeWidth={2}
                    style={{ pointerEvents: "none" }}
                  />
                  <text
                    y={TOUCH_SLIDER_R + 22}
                    textAnchor="middle"
                    fontSize={12}
                    className="pie-text"
                    style={{ pointerEvents: "none", userSelect: "none" }}
                  >
                    {brush.size} px
                  </text>
                  {/* Wide invisible target so a thumb can grab the slider easily */}
                  <path
                    d={"M " + -TOUCH_SLIDER_R + " 0 A " + TOUCH_SLIDER_R + " " + TOUCH_SLIDER_R + " 0 0 0 " + TOUCH_SLIDER_R + " 0"}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={38}
                    strokeLinecap="round"
                    role="slider"
                    aria-label="Brush thickness"
                    aria-valuemin={1}
                    aria-valuemax={80}
                    aria-valuenow={brush.size}
                    style={{ pointerEvents: "stroke" }}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setSizeFromPointer(e);
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons) setSizeFromPointer(e);
                    }}
                  />
                </g>
              </>
            ) : (
              <>
                {sub === "brush" && <Ring slices={brushSlices} r0={RING2.r0} r1={RING2.r1} />}
                {sub === "color" && <Ring slices={colorSlices} r0={RING2.r0} r1={RING2.r1} />}
                <Ring slices={mainSlices} r0={RING1.r0} r1={RING1.r1} sizeProps={sizeProps} />

                {/* Center: the current color. Click it to open the color ring (the eraser / select have no color: it just closes) */}
                <g className="clickable" onClick={() => (hasColor ? setSub((x) => (x === "color" ? null : "color")) : close())} style={{ pointerEvents: "auto" }}>
                  <circle className="pie-center" r={30} style={hasColor && sub === "color" ? { stroke: "var(--fg)", strokeWidth: 2.5 } : undefined} />
                  {centerPreview}
                </g>
              </>
            )}
          </svg>
        </div>
      )}
    </main>
  );
}
