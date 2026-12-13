// ════════════════════════════════════════════════════════════
//  회로 실험실 · 부품 정의 + 회로 시뮬레이터 + 그리기
//  (전원/저항/LED/스위치/콘덴서/NPN 트랜지스터/논리 게이트)
// ════════════════════════════════════════════════════════════

export const U = 40; // 격자 한 칸(px)
export const COLS = 22, ROWS = 14;

// 부품 종류: pins = 회전 0일 때 기준점에서의 칸 오프셋
export const TYPES = {
  V:   { name: '전원',          icon: '🔋', pins: [[0, 0], [2, 0]], pinNames: ['+', '−'], unit: 'V', def: 5 },
  R:   { name: '저항',          icon: '〰️', pins: [[0, 0], [2, 0]], unit: 'Ω', def: 1000 },
  LED: { name: 'LED(발광다이오드)', icon: '💡', pins: [[0, 0], [2, 0]], pinNames: ['+', '−'] },
  SW:  { name: '스위치',        icon: '🔘', pins: [[0, 0], [2, 0]] },
  C:   { name: '콘덴서',        icon: '🔌', pins: [[0, 0], [2, 0]], pinNames: ['+', '−'], unit: 'F', def: 100e-6 },
  GND: { name: 'GND(접지)',     icon: '⏚', pins: [[0, 0]] },
  NPN: { name: 'NPN 트랜지스터', icon: '🔺', pins: [[0, 0], [1, -1], [1, 1]], pinNames: ['B', 'C', 'E'] },
  AND: { name: 'AND 게이트',    icon: '∧', pins: [[0, 0], [0, 2], [3, 1]], pinNames: ['A', 'B', 'Y'], gate: (a, b) => a && b },
  OR:  { name: 'OR 게이트',     icon: '∨', pins: [[0, 0], [0, 2], [3, 1]], pinNames: ['A', 'B', 'Y'], gate: (a, b) => a || b },
  XOR: { name: 'XOR 게이트',    icon: '⊕', pins: [[0, 0], [0, 2], [3, 1]], pinNames: ['A', 'B', 'Y'], gate: (a, b) => a !== b },
  NOT: { name: 'NOT 게이트',    icon: '¬', pins: [[0, 0], [2, 0]], pinNames: ['A', 'Y'], gate: (a) => !a },
};

// 값 표시: 1000 → 1kΩ, 0.0001 → 100µF
const PRE = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']];
export function fmtSI(v, unit, digits = 3) {
  if (v == null || !isFinite(v)) return '-';
  const a = Math.abs(v);
  if (a < 1e-12) return `0${unit}`;
  for (const [m, p] of PRE) if (a >= m * 0.9995) return `${+(v / m).toPrecision(digits)}${p}${unit}`;
  return `${+(v / 1e-9).toPrecision(digits)}n${unit}`;
}
export const valueText = (p) => (TYPES[p.type].unit ? fmtSI(p.value, TYPES[p.type].unit) : '');

// 회전: (x,y) → (-y,x) 를 r번
function rot([x, y], r) { for (let i = 0; i < (r & 3); i++) [x, y] = [-y, x]; return [x, y]; }
// f = 좌우 뒤집기(거울), r = 회전. 뒤집은 다음 회전
export function pinPoints(p) { return TYPES[p.type].pins.map(([ox, oy]) => { const [dx, dy] = rot([p.f ? -ox : ox, oy], p.r || 0); return [p.x + dx, p.y + dy]; }); }
const key = (x, y) => x + ',' + y;
export function inBounds(p) { return pinPoints(p).every(([x, y]) => x >= 0 && y >= 0 && x <= COLS && y <= ROWS); }

// 전선이 지나는 격자점 (가로 먼저, 그다음 세로)
export function wirePath(w) {
  const pts = [], sx = Math.sign(w.x2 - w.x1), sy = Math.sign(w.y2 - w.y1);
  for (let x = w.x1; x !== w.x2; x += sx) pts.push([x, w.y1]);
  for (let y = w.y1; y !== w.y2; y += sy) pts.push([w.x2, y]);
  pts.push([w.x2, w.y2]);
  return pts;
}

// ───────── 회로 → 노드 ─────────
export function buildNets(circ) {
  const parent = {};
  const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const add = (k) => { if (!(k in parent)) parent[k] = k; };
  const unite = (a, b) => { add(a); add(b); parent[find(a)] = find(b); };
  for (const p of circ.parts) pinPoints(p).forEach(([x, y]) => add(key(x, y)));
  for (const w of circ.wires) unite(key(w.x1, w.y1), key(w.x2, w.y2));
  // 전선 중간에 다른 전선 끝이나 부품 핀이 닿아도 연결 (T자 연결)
  for (const w of circ.wires) for (const [x, y] of wirePath(w)) { const k = key(x, y); if (k in parent) unite(k, key(w.x1, w.y1)); }
  // 접지 핀이 있는 노드 = 0
  const gnd = circ.parts.filter((p) => p.type === 'GND').map((p) => find(key(p.x, p.y)));
  let ref = gnd[0];
  if (ref == null) { const b = circ.parts.find((p) => p.type === 'V'); if (b) { const [, m] = pinPoints(b); ref = find(key(m[0], m[1])); } }
  const id = {}; let n = 0;
  const nodeOf = (x, y) => { const r = find(key(x, y)); if (r === ref || gnd.includes(r)) return 0; if (!(r in id)) id[r] = ++n; return id[r]; };
  const pins = {};
  for (const p of circ.parts) pins[p.id] = pinPoints(p).map(([x, y]) => nodeOf(x, y));
  // 핀이 다른 무언가(전선/다른 핀)와 이어졌는지
  const use = {};
  for (const p of circ.parts) pinPoints(p).forEach(([x, y]) => { const r = find(key(x, y)); use[r] = (use[r] || 0) + 1; });
  for (const w of circ.wires) { const r = find(key(w.x1, w.y1)); use[r] = (use[r] || 0) + 2; }
  const linked = {};
  for (const p of circ.parts) linked[p.id] = pinPoints(p).map(([x, y]) => (use[find(key(x, y))] || 0) >= 2);
  return { n, pins, linked, hasRef: ref != null, hasGnd: gnd.length > 0 };
}

// ───────── 시뮬레이터 (수정 절점 해석 + 뉴턴법 + 후진 오일러) ─────────
const VT = 0.025852;
const LED_IS = 1e-18, LED_N = 2;           // 빨간 LED: 10mA에서 약 1.9V
const LED_FULL = 0.035, LED_HOT = 0.03, LED_BURST = 0.06; // 35mA에서 최대 밝기, 30mA 이상 과열, 60mA 이상 터짐
const Q_IS = 1e-14, BF = 100, BR = 1;       // NPN
const R_BAT = 0.001, R_SW_ON = 0.001, R_SW_OFF = 1e9, R_GATE_OUT = 200, R_GATE_IN = 1e7, GMIN = 1e-12;

function pnjlim(vnew, vold, nvt, is) {
  const vcrit = nvt * Math.log(nvt / (Math.SQRT2 * is));
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * nvt) {
    if (vold > 0) { const arg = 1 + (vnew - vold) / nvt; vnew = arg > 0 ? vold + nvt * Math.log(arg) : vcrit; }
    else vnew = nvt * Math.log(vnew / nvt);
  }
  return vnew;
}
function solve(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let p = c, m = Math.abs(A[c][c]);
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > m) { m = Math.abs(A[r][c]); p = r; }
    if (m < 1e-300) return null;
    if (p !== c) { [A[p], A[c]] = [A[c], A[p]]; [b[p], b[c]] = [b[c], b[p]]; }
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c]; if (!f) continue;
      const Ar = A[r], Ac = A[c];
      for (let k = c; k < n; k++) Ar[k] -= f * Ac[k];
      b[r] -= f * b[c];
    }
  }
  const x = new Array(n);
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; }
  return x;
}

export class Sim {
  constructor(circ, opts = {}) {
    this.circ = circ;
    this.burst = !!opts.burst; // LED 과전류 시 터짐
    this.net = buildNets(circ);
    this.n = this.net.n;
    this.v = new Array(this.n + 1).fill(0);
    this.t = 0;
    this.st = {};    // 부품별 상태(콘덴서 전압, 접합 전압, 게이트 출력)
    this.res = {};   // 부품별 결과 {i, v, on, b}
    this.vHigh = Math.max(1, ...circ.parts.filter((p) => p.type === 'V').map((p) => Math.abs(p.value)));
    for (const p of circ.parts) {
      if (p.type === 'C') this.st[p.id] = { vc: (Math.random() - 0.5) * 1e-3 }; // 아주 작은 차이 → 깜빡이 회로가 스스로 시작
      if (p.type === 'LED') this.st[p.id] = { vd: 0 };
      if (p.type === 'NPN') this.st[p.id] = { vbe: 0, vbc: 0 };
      if (TYPES[p.type].gate) this.st[p.id] = { out: false };
    }
    this.short = false; this.failed = false;
  }
  V(node) { return node ? this.v[node] : 0; }

  step(dt) {
    const { n } = this, pins = this.net.pins, parts = this.circ.parts;
    if (!n) { this.t += dt; this.collect(dt); return; }
    let x = this.v.slice();
    let ok = false;
    for (let it = 0; it < 120; it++) {
      const A = Array.from({ length: n }, () => new Float64Array(n)), b = new Float64Array(n);
      const G = (a, c, g) => { if (a) A[a - 1][a - 1] += g; if (c) A[c - 1][c - 1] += g; if (a && c) { A[a - 1][c - 1] -= g; A[c - 1][a - 1] -= g; } };
      const I = (a, c, i) => { if (a) b[a - 1] -= i; if (c) b[c - 1] += i; }; // 소자 안에서 a→c 로 흐르는 전류 i
      const Vx = (k) => (k ? x[k] : 0);
      for (let k = 1; k <= n; k++) A[k - 1][k - 1] += GMIN;
      let limited = false;
      for (const p of parts) {
        const pn = pins[p.id], s = this.st[p.id];
        switch (p.type) {
          case 'R': G(pn[0], pn[1], 1 / Math.max(1e-6, p.value)); break;
          case 'V': G(pn[0], pn[1], 1 / R_BAT); I(pn[0], pn[1], -p.value / R_BAT); break; // +쪽으로 전류 밀어냄
          case 'SW': G(pn[0], pn[1], p.on ? 1 / R_SW_ON : 1 / R_SW_OFF); break;
          case 'C': { const g = p.value / dt; G(pn[0], pn[1], g); I(pn[0], pn[1], -g * s.vc); break; }
          case 'LED': {
            if (s.burnt) { G(pn[0], pn[1], 1e-12); break; } // 터진 LED = 끊어진 선
            const nvt = LED_N * VT; let vd = Vx(pn[0]) - Vx(pn[1]);
            const lim = pnjlim(vd, s.vd, nvt, LED_IS); if (Math.abs(lim - vd) > 1e-9) limited = true; vd = lim; s.vd = vd;
            const e = Math.exp(Math.min(vd / nvt, 200)), id = LED_IS * (e - 1), gd = LED_IS / nvt * e + GMIN;
            G(pn[0], pn[1], gd); I(pn[0], pn[1], id - gd * vd); break;
          }
          case 'NPN': {
            const [B, C, E] = pn;
            let vbe = Vx(B) - Vx(E), vbc = Vx(B) - Vx(C);
            const l1 = pnjlim(vbe, s.vbe, VT, Q_IS), l2 = pnjlim(vbc, s.vbc, VT, Q_IS);
            if (Math.abs(l1 - vbe) > 1e-9 || Math.abs(l2 - vbc) > 1e-9) limited = true;
            vbe = l1; vbc = l2; s.vbe = vbe; s.vbc = vbc;
            const ef = Math.exp(Math.min(vbe / VT, 200)), er = Math.exp(Math.min(vbc / VT, 200));
            const If = Q_IS * (ef - 1), Ir = Q_IS * (er - 1), gf = Q_IS / VT * ef + GMIN, gr = Q_IS / VT * er + GMIN;
            const ic = If - Ir - Ir / BR, ib = If / BF + Ir / BR;
            const terms = [
              [C, ic, gf, -gr * (1 + 1 / BR)],
              [B, ib, gf / BF, gr / BR],
              [E, -(ic + ib), -(gf + gf / BF), -(-gr * (1 + 1 / BR) + gr / BR)],
            ];
            // 단자 t로 들어가는 전류 = a·vbe + b·vbc + (I0 − a·vbe0 − b·vbc0),  vbe = VB−VE, vbc = VB−VC
            for (const [t, i0, a, bb] of terms) {
              if (!t) continue;
              const r = t - 1;
              if (B) A[r][B - 1] += a + bb;
              if (E) A[r][E - 1] -= a;
              if (C) A[r][C - 1] -= bb;
              b[r] -= i0 - a * vbe - bb * vbc;
            }
            break;
          }
          default: {
            const T = TYPES[p.type];
            if (!T.gate) break;
            const hi = this.vHigh / 2;
            const ins = pn.slice(0, pn.length - 1), out = pn[pn.length - 1];
            ins.forEach((k) => G(k, 0, 1 / R_GATE_IN));
            const lv = ins.map((k) => Vx(k) > hi);
            const o = !!T.gate(...lv);
            if (o !== s.out) { s.out = o; limited = true; }
            const vo = o ? this.vHigh : 0;
            G(out, 0, 1 / R_GATE_OUT); I(out, 0, -vo / R_GATE_OUT);
          }
        }
      }
      const sol = solve(A.map((r) => Array.from(r)), Array.from(b));
      if (!sol || sol.some((y) => !isFinite(y))) { this.failed = true; return; }
      let dmax = 0;
      for (let k = 1; k <= n; k++) { dmax = Math.max(dmax, Math.abs(sol[k - 1] - x[k])); x[k] = sol[k - 1]; }
      if (dmax < 1e-7 && !limited) { ok = true; break; }
    }
    this.v = x; this.failed = !ok && this.failed;
    this.t += dt;
    this.collect(dt);
  }

  // 결과 정리 + 콘덴서 상태 갱신
  collect(dt) {
    const pins = this.net.pins; this.short = false;
    for (const p of this.circ.parts) {
      const pn = pins[p.id] || [], s = this.st[p.id];
      const vab = pn.length >= 2 ? this.V(pn[0]) - this.V(pn[1]) : 0;
      let i = 0;
      switch (p.type) {
        case 'R': i = vab / Math.max(1e-6, p.value); break;
        case 'V': i = (p.value - vab) / R_BAT; if (Math.abs(i) > Math.max(30, Math.abs(p.value) / 0.05)) this.short = true; break;
        case 'SW': i = p.on ? vab / R_SW_ON : 0; break;
        case 'C': i = p.value / dt * (vab - s.vc); s.vc = vab; break;
        case 'LED': {
          const nvt = LED_N * VT; i = s.burnt ? 0 : vab > 0 ? LED_IS * (Math.exp(Math.min(vab / nvt, 200)) - 1) : 0;
          if (this.burst && !s.burnt) {
            s.over = i > LED_BURST ? (s.over || 0) + dt : 0;
            if (s.over > 0.12) { s.burnt = true; s.burstAt = this.t; i = 0; }
          }
          break;
        }
        case 'NPN': {
          const [B, C, E] = pn, vbe = this.V(B) - this.V(E), vbc = this.V(B) - this.V(C);
          const If = Q_IS * (Math.exp(Math.min(vbe / VT, 200)) - 1), Ir = Q_IS * (Math.exp(Math.min(vbc / VT, 200)) - 1);
          i = If - Ir - Ir / BR; this.res[p.id] = { i, ib: If / BF + Ir / BR, v: this.V(C) - this.V(E) }; continue;
        }
        default:
          if (TYPES[p.type].gate) { this.res[p.id] = { on: s.out, v: this.V(pn[pn.length - 1]) }; continue; }
      }
      const r = { i, v: vab };
      if (p.type === 'LED') {
        r.on = i > 0.0008; r.b = Math.min(1, Math.max(0, i) / LED_FULL); r.rev = vab < -0.5 && !s.burnt;
        r.hot = i > LED_HOT; r.burnt = !!s.burnt; r.burstAge = s.burnt ? this.t - s.burstAt : null;
      }
      this.res[p.id] = r;
    }
  }
}

// ───────── 그리기 (SVG 문자열) ─────────
const C_LINE = '#37474f', C_SEL = '#ff6f00', C_WIRE = '#0277bd', C_ON = '#2e7d32';
function sym(p, run) {
  const r = run && run.res[p.id];
  const s = (d, ex = '') => `<path d="${d}" fill="none" stroke="${C_LINE}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" ${ex}/>`;
  switch (p.type) {
    case 'R': return `<rect x="${U * 0.32}" y="-17" width="${U * 1.36}" height="34" rx="6" fill="#fff8e1"/>` + s(`M0 0H${U * 0.36} l5 -14 l9 28 l9 -28 l9 28 l9 -28 l9 28 l9 -28 l5 14 H${U * 2}`);
    case 'V': return s(`M0 0H${U * 0.4} M${U * 1.6} 0H${U * 2}`) + `<circle cx="${U}" cy="0" r="${U * 0.6}" fill="#fff59d" stroke="${C_LINE}" stroke-width="3.5"/>`
      + `<text x="${U * 0.7}" y="9" font-size="27" font-weight="900" fill="#c62828" text-anchor="middle">+</text><text x="${U * 1.3}" y="9" font-size="27" font-weight="900" fill="#1565c0" text-anchor="middle">−</text>`;
    case 'LED': {
      if (r && r.burnt) { // 터진 LED
        const age = r.burstAge || 0, boom = age < 0.8;
        const star = boom ? `<path d="M${U} -${34 + 30 * (1 - age)} L${U + 8} -10 L${U + 34} -14 L${U + 12} 4 L${U + 26} 28 L${U} 12 L${U - 26} 28 L${U - 12} 4 L${U - 34} -14 L${U - 8} -10Z" fill="rgba(255,193,7,${1 - age})" stroke="rgba(244,81,30,${1 - age})" stroke-width="3"/>` : '';
        return star + s(`M0 0H${U * 0.7} M${U * 1.3} 0H${U * 2} M${U * 1.32} -19V19`) + `<path d="M${U * 0.62} -19L${U * 1.32} 0L${U * 0.62} 19Z" fill="#424242" stroke="#212121" stroke-width="3" stroke-linejoin="round"/>`
          + s(`M${U * 0.82} -8l8 6l-5 4l9 5`, 'stroke="#ff7043" stroke-width="2"') + `<circle cx="${U * 1.1}" cy="-26" r="7" fill="rgba(97,97,97,.45)"/><circle cx="${U * 1.25}" cy="-38" r="9" fill="rgba(97,97,97,.3)"/>`;
      }
      const b = r && r.on ? 0.12 + 0.88 * r.b : 0;
      const glow = b ? `<circle cx="${U}" cy="0" r="${8 + 46 * b}" fill="rgba(255,${Math.round(30 + 40 * b)},${Math.round(25 + 25 * b)},${0.25 + 0.6 * b})" filter="url(#blur)"/>`
        + (b > 0.6 ? `<circle cx="${U}" cy="0" r="${6 + 14 * b}" fill="rgba(255,240,200,${(b - 0.6) * 2})" filter="url(#blur)"/>` : '') : '';
      const hot = r && r.hot ? `<circle cx="${U}" cy="0" r="30" fill="none" stroke="#ff6d00" stroke-width="3" stroke-dasharray="5 5"/>` : '';
      const fill = b ? `rgb(${Math.round(190 + 65 * b)},${Math.round(30 + 150 * b * b)},${Math.round(30 + 140 * b * b)})` : '#ffffff';
      return glow + hot + s(`M0 0H${U * 0.62} M${U * 1.32} 0H${U * 2} M${U * 1.32} -19V19`) + `<path d="M${U * 0.62} -19L${U * 1.32} 0L${U * 0.62} 19Z" fill="${fill}" stroke="${C_LINE}" stroke-width="3" stroke-linejoin="round"/>`
        + s(`M${U * 1.05} -22l9 -11 M${U * 1.28} -20l9 -11`, 'stroke-width="2.5"');
    }
    case 'SW': return s(`M0 0H${U * 0.5} M${U * 1.5} 0H${U * 2}`) + `<circle cx="${U * 0.5}" cy="0" r="5.5" fill="${C_LINE}"/><circle cx="${U * 1.5}" cy="0" r="5.5" fill="${C_LINE}"/>`
      + (p.on ? s(`M${U * 0.5} 0L${U * 1.5} 0`, `stroke="${C_ON}" stroke-width="6"`) : s(`M${U * 0.5} 0L${U * 1.4} -28`, `stroke="#c62828" stroke-width="5"`));
    case 'C': return s(`M0 0H${U * 0.88} M${U * 1.12} 0H${U * 2} M${U * 0.88} -22V22 M${U * 1.12} -22V22`, 'stroke-width="4.5"') + `<text x="${U * 0.6}" y="-12" font-size="18" font-weight="900" fill="#c62828">+</text>`;
    case 'GND': return s(`M0 0V14 M-20 14H20 M-13 22H13 M-6 30H6`);
    case 'NPN': {
      const on = r && r.i > 0.0005;
      return `<circle cx="${U * 0.65}" cy="0" r="${U * 0.62}" fill="${on ? '#e8f5e9' : '#fff'}" stroke="${C_LINE}" stroke-width="2.5"/>`
        + s(`M0 0H${U * 0.42} M${U * 0.42} -16V16 M${U * 0.42} -7L${U} -${U} M${U * 0.42} 7L${U} ${U}`)
        + `<path d="M${U * 0.86} ${U * 0.68}L${U} ${U}L${U * 0.7} ${U * 0.88}Z" fill="${C_LINE}"/>`;
    }
    case 'NOT': return s(`M0 0H${U * 0.5} M${U * 1.55} 0H${U * 2} M${U * 0.5} -18L${U * 1.4} 0L${U * 0.5} 18Z`) + `<circle cx="${U * 1.47}" cy="0" r="5" fill="#fff" stroke="${C_LINE}" stroke-width="2.5"/>`
      + `<text x="${U * 0.82}" y="5" font-size="11" font-weight="900" fill="${C_LINE}" text-anchor="middle">NOT</text>`;
    default: { // AND / OR / XOR
      const y0 = -U * 0.35, y1 = U * 2.35, ym = U;
      let body;
      if (p.type === 'AND') body = `M${U * 0.5} ${y0}H${U * 1.5} A${U * 1.35} ${U * 1.35} 0 0 1 ${U * 1.5} ${y1}H${U * 0.5}Z`;
      else body = `M${U * 0.4} ${y0}Q${U * 1.9} ${y0} ${U * 2.6} ${ym}Q${U * 1.9} ${y1} ${U * 0.4} ${y1}Q${U * 1.0} ${ym} ${U * 0.4} ${y0}Z`;
      const xr = p.type === 'XOR' ? s(`M${U * 0.22} ${y0}Q${U * 0.82} ${ym} ${U * 0.22} ${y1}`) : '';
      return s(`M0 0H${U * 0.62} M0 ${U * 2}H${U * 0.62} M${U * 2.6} ${U}H${U * 3}`) + xr
        + `<path d="${body}" fill="${r && r.on ? '#fff9c4' : '#fff'}" stroke="${C_LINE}" stroke-width="3" stroke-linejoin="round"/>`
        + `<text x="${U * 1.35}" y="${U + 5}" font-size="13" font-weight="900" fill="${C_LINE}" text-anchor="middle">${p.type}</text>`;
    }
  }
}
function fmtI(i) { return fmtSI(Math.abs(i) < 1e-7 ? 0 : i, 'A', 3); }

// opts: { sel: partId|wireIdx, run: Sim|null, showVals, pending:[x,y], dimInvalid }
export function renderSVG(circ, opts = {}) {
  const W = COLS * U, H = ROWS * U, run = opts.run;
  let g = `<rect x="${-U / 2}" y="${-U / 2}" width="${W + U}" height="${H + U}" fill="url(#dots)"/>`;
  // 전선
  const cnt = {};
  const bump = (x, y) => (cnt[key(x, y)] = (cnt[key(x, y)] || 0) + 1);
  circ.wires.forEach((w, i) => {
    const sel = opts.sel === 'w' + i;
    g += `<path d="M${w.x1 * U} ${w.y1 * U}L${w.x2 * U} ${w.y1 * U}L${w.x2 * U} ${w.y2 * U}" fill="none" stroke="${sel ? C_SEL : C_WIRE}" stroke-width="${sel ? 6 : 4}" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += `<path d="M${w.x1 * U} ${w.y1 * U}L${w.x2 * U} ${w.y1 * U}L${w.x2 * U} ${w.y2 * U}" fill="none" stroke="transparent" stroke-width="22" data-w="${i}"/>`;
    bump(w.x1, w.y1); bump(w.x2, w.y2);
  });
  // 부품
  for (const p of circ.parts) {
    const sel = opts.sel === p.id;
    const pts = pinPoints(p);
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    const bx = Math.min(...xs) * U - 16, by = Math.min(...ys) * U - 22, bw = (Math.max(...xs) - Math.min(...xs)) * U + 32, bh = (Math.max(...ys) - Math.min(...ys)) * U + 44;
    g += `<g data-p="${p.id}">`;
    g += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="10" fill="${sel ? 'rgba(255,111,0,.12)' : 'transparent'}" stroke="${sel ? C_SEL : 'none'}" stroke-width="2" stroke-dasharray="6 4"/>`;
    let sg = sym(p, run);
    // 부품 안 글자(+, −, AND…)는 회전·뒤집기와 상관없이 똑바로 보이게
    if (p.f || p.r) sg = sg.replace(/<text x="([-\d.]+)" y="([-\d.]+)"/g, (_, x, y) => { const yc = +y - 7; return `<text transform="translate(${x} ${yc}) scale(${p.f ? -1 : 1} 1) rotate(${-(p.r || 0) * 90}) translate(${-x} ${-yc})" x="${x}" y="${y}"`; });
    g += `<g transform="translate(${p.x * U} ${p.y * U}) rotate(${(p.r || 0) * 90}) scale(${p.f ? -1 : 1} 1)">${sg}</g>`;
    pts.forEach(([x, y]) => { bump(x, y); });
    // 라벨
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2 * U, top = Math.min(...ys) * U, bot = Math.max(...ys) * U;
    const vt = valueText(p);
    const lab = [];
    if (p.label) lab.push(p.label);
    if (vt) lab.push(vt);
    const vert = (Math.max(...ys) - Math.min(...ys)) > (Math.max(...xs) - Math.min(...xs));
    const lx = vert ? Math.max(...xs) * U + 38 : cx, ly = vert ? (top + bot) / 2 - 4 : top - 30, anc = vert ? 'start' : 'middle';
    if (lab.length) g += `<text x="${lx}" y="${ly}" font-size="19" font-weight="900" fill="#263238" text-anchor="${anc}">${lab.join(' ')}</text>`;
    if (TYPES[p.type].pinNames && p.type === 'NPN') {
      TYPES.NPN.pinNames.forEach((nm, k) => { const [x, y] = pts[k]; g += `<text x="${x * U + 6}" y="${y * U - 6}" font-size="14" font-weight="900" fill="#78909c">${nm}</text>`; });
    }
    if (run && opts.showVals) {
      const r = run.res[p.id];
      let t = '';
      if (r) {
        if (p.type === 'R' || p.type === 'LED' || p.type === 'V' || p.type === 'C') t = fmtI(r.i);
        if (p.type === 'NPN') t = `Ic ${fmtI(r.i)}`;
        if (TYPES[p.type].gate) t = r.on ? '출력 1' : '출력 0';
      }
      if (t) g += vert ? `<text x="${lx}" y="${ly + 21}" font-size="16" font-weight="800" fill="#6a1b9a" text-anchor="start">${t}</text>`
        : `<text x="${cx}" y="${bot + 38}" font-size="16" font-weight="800" fill="#6a1b9a" text-anchor="middle">${t}</text>`;
    }
    if (run && p.type === 'SW') g += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="transparent" data-sw="${p.id}" style="cursor:pointer"/>`;
    g += `</g>`;
  }
  // 연결점 표시: 2개 이상 만나는 점 = 굵은 점 (전선 중간 T자 연결 포함)
  for (const w of circ.wires) wirePath(w).slice(0, -1).forEach(([x, y], i) => { if (i > 0 && cnt[key(x, y)]) cnt[key(x, y)]++; });
  for (const [k, c] of Object.entries(cnt)) { const [x, y] = k.split(',').map(Number); g += `<circle cx="${x * U}" cy="${y * U}" r="${c >= 2 ? 6 : 4}" fill="${c >= 2 ? C_WIRE : '#fff'}" stroke="${C_WIRE}" stroke-width="2"/>`; }
  if (opts.pending) { const [x, y] = opts.pending; g += `<circle cx="${x * U}" cy="${y * U}" r="12" fill="rgba(255,111,0,.35)" stroke="${C_SEL}" stroke-width="3"/>`; }
  return `<svg viewBox="-20 -20 ${W + 40} ${H + 40}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;touch-action:manipulation">
    <defs><filter id="blur"><feGaussianBlur stdDeviation="6"/></filter>
    <pattern id="dots" x="${-U / 2}" y="${-U / 2}" width="${U}" height="${U}" patternUnits="userSpaceOnUse"><circle cx="${U / 2}" cy="${U / 2}" r="2" fill="#b0bec5"/></pattern></defs>
    <rect x="-20" y="-20" width="${W + 40}" height="${H + 40}" fill="#fbfdff"/>${g}</svg>`;
}
