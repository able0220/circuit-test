// ════════════════════════════════════════════════════════════
//  회로 실험실 · 미션 (PPT 「2. 반도체」 p55~80)
//  parts: 이 미션에서 주는 부품만. value = 처음 값, fixed = 값 고정
// ════════════════════════════════════════════════════════════
import { TYPES } from './circuit.js';

const ledOf = (sim, circ, i = 0) => { const p = circ.parts.filter((x) => x.type === 'LED')[i]; return p && sim.res[p.id]; };
const valOf = (circ, type) => circ.parts.filter((p) => p.type === type).map((p) => p.value);
const near = (a, b, tol = 0.05) => Math.abs(a - b) <= Math.abs(b) * tol;

// 스위치 조합으로 논리 게이트 확인 (어느 스위치가 A/B인지는 상관없음)
function perms(a) { if (a.length <= 1) return [a]; return a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])); }
function gateCheck(fn, nSw, need, gateType) {
  return (sim, circ, tr) => {
    const sws = circ.parts.filter((p) => p.type === 'SW');
    const led = ledOf(sim, circ), gate = circ.parts.find((p) => p.type === gateType);
    if (!led || !gate || sws.length !== nSw) return { msg: '' };
    const gOn = sim.res[gate.id] && sim.res[gate.id].on;
    if (!!led.on !== !!gOn) return { msg: `💡 LED가 ${gateType} 게이트의 출력(Y)에 이어져야 해요` };
    tr.seen = tr.seen || {};
    tr.seen[sws.map((s) => (s.on ? 1 : 0)).join('')] = !!led.on;
    const seen = Object.entries(tr.seen);
    const fits = perms([...Array(nSw).keys()]).some((pm) => seen.every(([k, on]) => fn(...pm.map((i) => k[i] === '1')) === on));
    const n = seen.length, hasOn = seen.some(([, o]) => o), hasOff = seen.some(([, o]) => !o);
    if (!fits) return { msg: '🤔 진리표와 다르게 켜졌어요. 스위치가 게이트 입력(A, B)에 바르게 이어졌는지 확인하세요', bad: true };
    if (n >= need && hasOn && hasOff) return { done: true, msg: `✅ 스위치 조합 ${n}가지를 모두 확인했어요! 진리표와 똑같이 동작합니다` };
    return { msg: `🔘 스위치를 눌러 조합을 바꿔 보세요 · 확인한 조합 ${n}/${need}` };
  };
}

const LIST = [
  {
    id: 'led', title: 'LED 켜기 · 밝기 조절', slides: ['s60', 's62', 's64'], burst: true, showVals: true,
    goal: '① 전원 <b>3V</b>, 저항 <b>210Ω</b>으로 LED를 켜고 → ② 값을 바꿔 LED 전류를 <b>10mA ~ 20mA</b>로 맞추세요.',
    tip: '전압을 올리거나 저항을 줄이면 전류가 늘어 밝아져요. 너무 많이 흐르면(약 60mA 이상) LED가 터져요! ■ 정지 후 다시 실행하면 새 LED로 바뀌어요.',
    parts: [{ type: 'V', value: 5 }, { type: 'R', value: 1000 }, { type: 'LED' }, { type: 'GND' }],
    check(sim, circ, tr, keep) {
      const led = ledOf(sim, circ);
      if (led && led.burnt) return { msg: '💥 LED가 터졌어요! 전류가 너무 많이 흘렀어요. ■ 정지 → 저항을 키우거나 전압을 낮춰 다시 실행', bad: true };
      if (!led || !led.on) return { msg: led && led.rev ? '🔄 LED 방향이 반대예요 (회전 버튼)' : '' };
      const mA = led.i * 1000;
      const is3 = near(valOf(circ, 'V')[0], 3) && near(valOf(circ, 'R')[0], 210, 0.01);
      if (!keep.step1) {
        if (is3) { keep.step1 = true; return { msg: `✅ ① 성공! LED가 켜졌어요 (${mA.toFixed(1)}mA). ■ 정지 후 값을 바꿔 밝기를 10~20mA로 맞춰 보세요` }; }
        return { msg: `💡 켜졌어요 (${mA.toFixed(1)}mA)! ① 단계는 전원 3V, 저항 210Ω으로 맞춰 켜는 거예요` };
      }
      if (is3) return { msg: `✅ ① 성공 (${mA.toFixed(1)}mA) · ② ■ 정지 후 전압이나 저항을 바꿔 10~20mA로!` };
      if (mA < 10) return { msg: `🔅 ${mA.toFixed(1)}mA · 조금 더 밝게! (10~20mA)` };
      if (mA > 20) return { msg: `🔥 ${mA.toFixed(1)}mA · 너무 밝아요! 이대로 계속 쓰면 LED 수명이 짧아져요 (10~20mA)`, bad: true };
      return { done: true, msg: `✅ ② 성공! ${mA.toFixed(1)}mA · 딱 알맞은 밝기예요` };
    },
  },
  {
    id: 'cur', title: '전류 계산 확인', slides: ['s65', 's66'],
    goal: '1Ω에 4Ω과 12Ω(병렬)을 이어 16V 회로를 만들고, 계산한 전류(빨강·노랑·남색)가 맞는지 확인하세요.',
    tip: '4Ω과 12Ω을 나란히(병렬) 연결하면 합성 저항은 3Ω → 전체 4Ω → 전체 전류 16V÷4Ω = 4A',
    parts: [{ type: 'V', value: 16, fixed: true }, { type: 'R', value: 1, fixed: true, label: '🔴' }, { type: 'R', value: 4, fixed: true, label: '🔵' }, { type: 'R', value: 12, fixed: true, label: '🟡' }, { type: 'GND' }],
    showVals: true,
    check(sim, circ) {
      const I = (v) => { const p = circ.parts.find((x) => x.type === 'R' && x.value === v); return p && sim.res[p.id] ? Math.abs(sim.res[p.id].i) : 0; };
      const a = I(1), b = I(4), c = I(12);
      if (a < 0.01) return { msg: '' };
      if (near(a, 4, 0.03) && near(b, 3, 0.03) && near(c, 1, 0.03)) return { done: true, msg: '✅ 정답! 🔴1Ω = 4A · 🔵4Ω = 3A · 🟡12Ω = 1A' };
      return { msg: `지금 1Ω ${a.toFixed(2)}A · 4Ω ${b.toFixed(2)}A · 12Ω ${c.toFixed(2)}A → 4Ω과 12Ω을 병렬로!` };
    },
  },
  {
    id: 'tr', title: '트랜지스터 스위치', slides: ['s67', 's68', 's69'],
    goal: '트랜지스터로 LED를 켜세요. 스위치를 켜면 LED가 켜지고, <b>스위치를 끄면 LED가 천천히 꺼지면</b> 성공!',
    tip: '트랜지스터 B(베이스)에 약한 전류가 들어가면 C→E로 센 전류가 흘러요. 콘덴서에 모인 전기가 스위치를 꺼도 잠깐 베이스에 전류를 보내요.',
    parts: [{ type: 'V', value: 6, fixed: true }, { type: 'R', value: 3000, fixed: true }, { type: 'R', value: 1000, fixed: true }, { type: 'R', value: 100000, fixed: true },
      { type: 'C', value: 100e-6, fixed: true }, { type: 'NPN' }, { type: 'SW' }, { type: 'LED' }, { type: 'GND' }],
    check(sim, circ, tr) {
      const led = ledOf(sim, circ), sw = circ.parts.find((p) => p.type === 'SW'), q = circ.parts.find((p) => p.type === 'NPN');
      if (!led || !sw || !q) return { msg: '' };
      const ic = sim.res[q.id] ? sim.res[q.id].i : 0;
      if (sw.on && led.on && ic > 0.001) tr.lit = true;
      if (tr.lit && !sw.on && tr.offAt == null) tr.offAt = sim.t;
      if (sw.on) tr.offAt = null;
      if (tr.lit && !sw.on && tr.offAt != null && !led.on) {
        if (sim.t - tr.offAt > 0.3) return { done: true, msg: `✅ 스위치를 끄고 ${(sim.t - tr.offAt).toFixed(1)}초 동안 서서히 꺼졌어요! 콘덴서 덕분이에요` };
        return { msg: '🤔 바로 꺼졌어요. 콘덴서가 베이스 쪽에 이어졌나요?' };
      }
      if (tr.lit && !sw.on) return { msg: '⏳ 콘덴서의 전기가 빠지는 중… LED가 점점 어두워져요' };
      if (tr.lit) return { msg: '💡 켜졌어요! 이제 스위치를 꺼 보세요' };
      if (sw.on && led.on) return { msg: '🤔 LED는 켜졌지만 트랜지스터를 거치지 않았어요' };
      return { msg: sw.on ? '' : '🔘 실행 중에 스위치를 눌러 켜 보세요' };
    },
  },
  {
    id: 'blink', title: '깜빡이 (비안정 멀티바이브레이터)', slides: ['s72', 's73'], fast: true,
    goal: '트랜지스터 2개가 번갈아 켜지며 <b>LED 2개가 교대로 깜빡이는</b> 회로를 만드세요.',
    tip: '오른쪽 트랜지스터는 ⇆ 뒤집기로 좌우 대칭으로 놓으세요. 한쪽 트랜지스터가 켜지면 콘덴서가 반대쪽을 꺼요. 콘덴서가 충전되면 다시 반대로!',
    parts: [{ type: 'V', value: 9, fixed: true }, { type: 'R', value: 100000, fixed: true, n: 2 }, { type: 'C', value: 100e-6, fixed: true, n: 2 }, { type: 'NPN', n: 2 }, { type: 'LED', n: 2 }, { type: 'GND' }],
    check(sim, circ, tr) {
      const leds = circ.parts.filter((p) => p.type === 'LED');
      if (leds.length < 2) return { msg: '' };
      tr.flip = tr.flip || [0, 0]; tr.last = tr.last || [null, null];
      leds.slice(0, 2).forEach((p, k) => { const on = !!(sim.res[p.id] && sim.res[p.id].on); if (tr.last[k] != null && tr.last[k] !== on && sim.t > 0.3) tr.flip[k]++; tr.last[k] = on; });
      const n = Math.min(tr.flip[0], tr.flip[1]);
      if (n >= 3) return { done: true, msg: '✅ 두 LED가 번갈아 깜빡여요! 방향지시등·경광등이 이 원리예요' };
      if (tr.flip[0] + tr.flip[1] > 0) return { msg: `✨ 깜빡이는 중… (${n}/3)` };
      return { msg: sim.t > 8 ? '🤔 깜빡이지 않아요. 콘덴서가 반대쪽 트랜지스터의 베이스(B)로 가는지 확인하세요' : '⏳ 기다려 보세요…' };
    },
  },
  {
    id: 'and', title: 'AND 게이트', slides: ['s74', 's76'],
    goal: '스위치 2개를 AND 게이트 입력에 연결하세요. <b>둘 다 켜졌을 때만</b> LED가 켜지는지 4가지 조합을 모두 확인!',
    tip: 'AND: 입력이 모두 1일 때만 출력 1 (Y = A·B). 예) 두 개의 안전 버튼을 동시에 눌러야 움직이는 기계',
    parts: [{ type: 'V', value: 3.4, fixed: true }, { type: 'SW', n: 2 }, { type: 'AND' }, { type: 'LED' }, { type: 'GND' }],
    check: gateCheck((a, b) => a && b, 2, 4, 'AND'),
  },
  {
    id: 'or', title: 'OR 게이트', slides: ['s77'],
    goal: '스위치 2개를 OR 게이트에 연결하세요. <b>하나라도 켜지면</b> LED가 켜지는지 4가지 조합 확인!',
    tip: 'OR: 입력 중 하나라도 1이면 출력 1 (Y = A+B). 예) 문이나 창문 중 하나만 열려도 울리는 경보기',
    parts: [{ type: 'V', value: 3.4, fixed: true }, { type: 'SW', n: 2 }, { type: 'OR' }, { type: 'LED' }, { type: 'GND' }],
    check: gateCheck((a, b) => a || b, 2, 4, 'OR'),
  },
  {
    id: 'not', title: 'NOT 게이트', slides: ['s78'],
    goal: '스위치 → 저항 220Ω → NOT 게이트 → LED. <b>스위치를 끄면 켜지고, 켜면 꺼지는</b>지 확인하세요.',
    tip: 'NOT: 입력을 반대로 뒤집어요 (Y = A\'). 1 → 0, 0 → 1',
    parts: [{ type: 'V', value: 5, fixed: true }, { type: 'SW' }, { type: 'R', value: 220, fixed: true }, { type: 'NOT' }, { type: 'LED' }, { type: 'GND' }],
    check: gateCheck((a) => !a, 1, 2, 'NOT'),
  },
  {
    id: 'xor', title: 'XOR 게이트', slides: ['s79'],
    goal: '스위치 2개를 XOR 게이트에 연결하세요. <b>두 입력이 서로 다를 때만</b> LED가 켜지는지 4가지 조합 확인!',
    tip: 'XOR: 두 입력이 다르면 1, 같으면 0. 예) 계단 위·아래 어느 스위치로도 켜고 끌 수 있는 전등',
    parts: [{ type: 'V', value: 10, fixed: true }, { type: 'SW', n: 2 }, { type: 'XOR' }, { type: 'LED' }, { type: 'GND' }],
    check: gateCheck((a, b) => a !== b, 2, 4, 'XOR'),
  },
  {
    id: 'combo', title: '도전! 게이트 조합', slides: ['s80'],
    goal: '(S1 <b>OR</b> S2) <b>AND</b> (S3 <b>XOR</b> S4) 회로를 만드세요. 스위치 조합 6가지 이상 확인!',
    tip: 'OR 출력과 XOR 출력을 AND 게이트의 두 입력에 연결하고, AND 출력에 LED를 연결해요',
    parts: [{ type: 'V', value: 10, fixed: true }, { type: 'SW', n: 4 }, { type: 'OR' }, { type: 'XOR' }, { type: 'AND' }, { type: 'LED' }, { type: 'GND' }],
    check: gateCheck((a, b, c, d) => (a || b) && (c !== d), 4, 6, 'AND'),
  },
];

// 미션 순서 (번호는 자동)
const ORDER = ['cur', 'led', 'tr', 'blink', 'and', 'or', 'not', 'xor', 'combo'];
export const MISSIONS = ORDER.map((id) => LIST.find((m) => m.id === id));
MISSIONS.forEach((m, i) => (m.no = i + 1));

export const SANDBOX = {
  id: 'free', no: 0, title: '자유 실험실', slides: [], fast: true, free: true, burst: true,
  goal: '모든 부품을 자유롭게 써서 회로를 만들어 보세요.',
  tip: '',
  parts: ['V', 'R', 'LED', 'SW', 'C', 'NPN', 'AND', 'OR', 'XOR', 'NOT', 'GND'].map((type) => ({ type, value: TYPES[type].def, n: 99 })),
  check: () => ({ msg: '' }),
};

export const ALL = [...MISSIONS, SANDBOX];
export const M = Object.fromEntries(ALL.map((m) => [m.id, m]));
