// ── 전광판 ── 대구삼성라이온즈파크 전광판의 구성을 따름 (상표·선수 사진은 쓰지 않고 새로 그림)
//   왼쪽 후공(홈)·오른쪽 선공 타순, 가운데 홈팀 타자/투수, 위쪽 주자 그림과 상대 선수, 아래 12회 점수판(R·H·E·B), 오른쪽 아래 볼카운트
// 표시하는 값은 모두 실제 경기 상태(stateRef)에서 나옴
import * as T from 'three';
/* global bbWho */
import { portrait, nameOf } from './portrait.js';

// 누상 주자 그림 (100×80): 주자가 있는 베이스에 흰 원과 공격 팀 헬멧, 홈에는 공격 팀 타자. 전광판(canvas)과 상황판(svg)이 함께 씀
// [경로, 채움색, 선 색, 선 굵기]
const G = '#12873f', D = '#d58a50',
  circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`,
  XY = [[81, 43], [50, 15], [19, 43]],
  basesArt = (on, color) => [
    ['M0 0H100V80H0Z', G],
    ['M50 80L3 37A50 50 0 0 1 97 37Z', D],
    ['M50 63L28 43L50 25L72 43Z', G],
    ['M50 71L0 26M50 71L100 26', 'none', '#fff', 1.6],
    [circle(50, 44, 6), D],
    [circle(50, 71, 10), D],
    ...XY.flatMap(([x, y], i) =>
      on[i]
        ? [[circle(x, y, 14), '#fff', '#8a97a8', 1.6], [`M${x - 11} ${y + 5}a10.5 11.5 0 0 1 21 0h2.6v3.6h-19a4 4 0 0 1-4.6-3.6Z`, color]]
        : [[`M${x} ${y - 4.5}l5 4.5l-5 4.5l-5-4.5Z`, '#fff']]),
    ['M55 58L65 41', 'none', '#e9c48a', 3.4], // 방망이
    [`M43 79l1-13q6-4 12 0l1 13Z`, color],
    [circle(50, 60, 5.6), '#f0c39c'],
    [`M43.8 59.5a6.2 6.2 0 0 1 12.4 0h3v2.4h-15.4Z`, color],
  ];
// 헬멧에 쓸 타순 번호: [번호, x, y]
const nums = (on, who) => XY.flatMap(([x, y], i) => (on[i] ? [[who[i], x - 0.5, y + 5.2]] : []));
export const TEAM = ['#c0392b', '#1f4f9e'], // 선공 빨강 · 후공 파랑 (3D 유니폼, 전술 지도와 같은 계열)
  basesSvg = (on, bat, who) => basesArt(on, TEAM[bat]).map(([d, f, s, w]) => `<path d="${d}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${w}"` : ''}/>`).join('') + nums(on, who).map(([n, x, y]) => `<text x="${x}" y="${y}" fill="#fff" font-size="13" font-weight="900" font-family="Arial" text-anchor="middle">${n}</text>`).join('');

// 기록 이름을 전광판 칸에 맞게 줄임. 타석 결과가 아닌 기록(도루·견제·폭투 진루)은 null
const KIND = [[/도루|견제|런다운|진루/, null], [/홈런/, '홈런'], [/3루타/, '3루타'], [/2루타/, '2루타'], [/볼넷/, '볼넷'], [/몸에/, '사구'], [/삼진/, '삼진'], [/병살/, '병살'], [/희생|스퀴즈 성공/, '희생'], [/실책/, '실책'], [/야수선택/, '야선'], [/안타/, '안타'], [/땅볼|번트/, '땅볼'], [/뜬공|플라이|직선/, '뜬공']],
  short = (t) => { const k = KIND.find(([r]) => r.test(t)); return k ? k[1] : '아웃'; },
  HIT = /안타|루타|홈런/;

// 투수는 팀마다 넷(선발 · 구원 둘 · 마무리)이 이닝에 따라 차례로 나옴. 그림·번호와 기록만 바뀌고 경기 능력은 같음
export const arm = (e) => { const last = e.innings || 9; return (e.inning || 1) >= last ? 3 : Math.floor(((e.inning - 1) * 3) / (last - 1)); };

export function createBoard(W = 1280, H = 720) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: !0 }), tex = new T.CanvasTexture(c);
  ((c.width = W), (c.height = H), (tex.colorSpace = T.SRGBColorSpace), (tex.anisotropy = 8));
  const box = (x, y, w, h, f) => ((g.fillStyle = f), g.fillRect(x, y, w, h)),
    text = (t, x, y, size, color, align = 'left', max, weight = 800) => ((g.font = `${weight} ${size}px "Malgun Gothic","Noto Sans KR",sans-serif`), (g.textAlign = align), (g.fillStyle = color), g.fillText(t, x, y, max)),
    grad = (x, y, w, h, a, b, side) => {
      const q = side ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
      (q.addColorStop(0, a), q.addColorStop(1, b), box(x, y, w, h, q));
    },
    lamp = (x, y, on, color) => ((g.fillStyle = on ? color : '#2c3340'), g.beginPath(), g.arc(x, y, 10.5, 0, 7), g.fill()),
    bases = (on, color, who, x, y, w, h) => {
      (g.save(), g.beginPath(), g.rect(x, y, w, h), g.clip(), g.translate(x, y), g.scale(w / 100, h / 80));
      for (const [d, f, s, lw] of basesArt(on, color)) {
        const p = new Path2D(d);
        (f !== 'none' && ((g.fillStyle = f), g.fill(p)), s && ((g.strokeStyle = s), (g.lineWidth = lw), g.stroke(p)));
      }
      ((g.font = '900 13px Arial'), (g.textAlign = 'center'), (g.fillStyle = '#fff'), nums(on, who).forEach((n) => g.fillText(...n)));
      g.restore();
    },
    ROLE = ['선발 투수', '구원 투수', '구원 투수', '마무리 투수'],
    from = [],
    // 지금 투수의 [투구, 삼진, 안타, 볼넷] = 팀 기록 - 그 투수가 나올 때의 팀 기록
    pitching = (e, k) => {
      const t = e.teams[k], op = e.teams[1 - k], id = arm(e), sum = [t.np || 0, e.hitLog.filter((q) => q.team === 1 - k && /삼진/.test(q.hitType)).length, op.h, op.b];
      (from[k]?.t === t && from[k].id === id) || (from[k] = { t, id, sum });
      return sum.map((v, i) => v - from[k].sum[i]);
    },
    side = (tm, k, x, e, np) => {
      const on = e.bat === k;
      (box(x, 148, 268, 452, '#0c111b'), text(tm.name, x + 134, 188, 32, '#fff', 'center', 240));
      for (let i = 0; i < 9; i++) {
        const y = 202 + i * 40, now = on && i + 1 === e.batterNumber, b = on ? bbWho(e).findIndex((n, q) => e.baseStatus[q] && n === i + 1) + 1 : 0; // b: 나가 있는 루
        now && grad(x, y, 268, 38, '#35b4ee', '#0b6fb8');
        (text(i + 1, x + 16, y + 30, 28, '#fff'), text(nameOf(13 * k + i), x + 56, y + 30, 28, '#fff'), text(b ? `${b}루` : tm.lineup[i] === 'R' ? '우' : '좌', x + 252, y + 30, 28, now ? '#fff' : b ? '#ff6a5e' : '#d8ee3a', 'right'));
      }
      (!on && grad(x, 562, 268, 38, '#35b4ee', '#0b6fb8'), text('P', x + 16, 592, 28, '#fff'), text(nameOf(13 * k + 9 + arm(e)), x + 56, 592, 28, '#fff'), text(np, x + 252, 592, 28, on ? '#d8ee3a' : '#fff', 'right'));
      ((g.fillStyle = '#fff'), g.beginPath(), g.arc(x + 178, 582, 10, 0, 7), g.fill());
    },
    emblem = (x) => (grad(x, 0, 268, 148, '#0d1730', '#1c3f86'), text('5초 룰', x + 134, 74, 54, '#fff', 'center', 240, 900), text('베이스볼 전략 교실', x + 134, 116, 25, '#8fd0ff', 'center', 240));

  // 경기 전(메뉴): 제목 화면
  const title = () => {
      grad(0, 0, W, H, '#0a1f4d', '#1d6fc0');
      ((g.fillStyle = '#ffffff14'), [0, 1, 2, 3, 4].forEach((i) => (g.beginPath(), g.moveTo(i * 300 - 60, H), g.lineTo(i * 300 + 240, 0), g.lineTo(i * 300 + 330, 0), g.lineTo(i * 300 + 30, H), g.fill())));
      (text('베이스볼 전략 교실', W / 2, 330, 124, '#fff', 'center', 1180, 900), text('PLAY BALL!', W / 2, 490, 96, '#ffd23f', 'center', 1100, 900));
    },
    game = (e) => {
      const [away, home] = e.teams, log = (team, n) => e.hitLog.filter((q) => q.team === team && q.batter === n && short(q.hitType)), pit = [pitching(e, 0), pitching(e, 1)], up = e.bat === 1, n = e.batterNumber, rec = log(e.bat, n), hits = rec.filter((q) => HIT.test(q.hitType)).length, rbi = rec.reduce((s, q) => s + (q.rbis || 0), 0), hand = e.lineup[n - 1] === 'R' ? '우타' : '좌타';
      box(0, 0, W, H, '#05070c');
      (emblem(0), emblem(1012), side(home, 1, 0, e, pit[1][0]), side(away, 0, 1012, e, pit[0][0]));
      // 위쪽: 주자 그림과 상대 선수
      bases(e.baseStatus, TEAM[e.bat], bbWho(e), 270, 2, 181, 144);
      (grad(453, 2, 557, 144, '#4a5060', '#20242e'), box(498, 10, 108, 128, '#dfe5ee'), portrait(g, { x: 498, y: 10, w: 108, h: 128, cx: 552, by: 182, k: 0.72, color: TEAM[0], batter: !up, left: !up && hand === '좌타', id: up ? 9 + arm(e) : n - 1 }));
      [...(up ? '상대투수' : '상대타자')].forEach((t, i) => text(t, 475, 36 + i * 33, 24, '#fff', 'center'));
      const cell = (k, v, x, y) => (text(k, x, y, 25, '#dfe5ee'), box(x + 82, y - 25, 86, 32, '#0a0d13'), text(v, x + 125, y, 27, '#ecf23f', 'center', 80));
      text(up ? `${ROLE[arm(e)]} ${nameOf(9 + arm(e))}` : `${n}번 타자 ${nameOf(n - 1)} (${hand})`, 624, 42, 32, '#fff', 'left', 370);
      (up ? ['투구', '삼진', '안타', '볼넷'].map((t, i) => [t, pit[0][i]]) : [['타석', rec.length], ['안타', hits], ['타점', rbi], ['삼진', rec.filter((q) => /삼진/.test(q.hitType)).length]]).forEach(([k, v], i) => cell(k, v, 624 + (i % 2) * 190, 86 + (i >> 1) * 42));
      // 가운데: 홈팀 타자 또는 투수
      grad(270, 148, 740, 412, '#1f8fe0', '#0b3f97');
      ((g.fillStyle = '#ffffff17'), [0, 1, 2].forEach((i) => (g.beginPath(), g.moveTo(560 + i * 170, 560), g.lineTo(730 + i * 170, 148), g.lineTo(790 + i * 170, 148), g.lineTo(620 + i * 170, 560), g.fill())));
      (box(1010, 148, 2, 412, '#05070c'), portrait(g, { x: 270, y: 148, w: 330, h: 412, cx: 433, by: 563, k: 1.7, color: TEAM[1], batter: up, left: up && hand === '좌타', id: 13 + (up ? n - 1 : 9 + arm(e)) }));
      (text(up ? `${n}번 ${nameOf(12 + n)}` : nameOf(22 + arm(e)), 610, 250, 70, '#fff', 'left', 380, 900), text(`${home.name} · ${up ? hand : ROLE[arm(e)]}`, 612, 304, 36, '#cfeaff', 'left', 380));
      (box(604, 330, 388, 44, '#12161f'), text(up ? '오늘 타자 기록' : '오늘 투수 기록', 622, 362, 28, '#fff'), box(604, 376, 388, 118, '#0a4f9ed9'));
      (up ? [['타석', rec.length], ['안타', hits], ['타점', rbi], ['삼진', rec.filter((q) => /삼진/.test(q.hitType)).length]] : ['투구', '삼진', '안타', '볼넷'].map((t, i) => [t, pit[1][i]])).forEach(([k, v], i) => cell(k, v, 620 + (i % 2) * 192, 420 + (i >> 1) * 52));
      // 지금 타자의 오늘 타석 결과
      grad(270, 560, 742, 40, '#2a3140', '#151a24');
      for (let i = 0; i < 6; i++) {
        const q = rec.slice(-6)[i], s = q && short(q.hitType);
        (box(276 + i * 122, 566, 28, 28, '#2f7fd0'), text(Math.max(0, rec.length - 6) + i + 1, 290 + i * 122, 589, 22, '#fff', 'center'), s && text(s, 310 + i * 122, 590, 26, HIT.test(s) ? '#ffd23f' : '#fff', 'left', 84));
      }
      // 점수판: 연장 12회를 넘으면 최근 12회만
      const from = Math.max(0, e.inning - 12), cx = (i) => 293 + i * 46;
      (grad(0, 600, 1012, 40, '#454c5a', '#1b202a'), box(0, 640, 1012, 40, '#151a24'), box(0, 680, 1012, 40, '#0d1f47'));
      for (let i = 0; i < 12; i++) text(from + i + 1, cx(i), 630, 27, '#dfe5ee', 'center');
      ['R', 'H', 'E', 'B'].forEach((t, i) => text(t, 852 + i * 44, 630, 28, '#ff9d3c', 'center'));
      e.teams.forEach((tm, k) => {
        const y = 671 + k * 40, now = e.bat === k && !e.gameOver, runs = now ? e.totalScore : tm.runs;
        (box(0, y - 31, 10, 40, TEAM[k]), text(tm.name, 139, y, 30, '#fff', 'center', 236));
        for (let i = 0; i < 12; i++) {
          const inn = from + i + 1, live = now && inn === e.inning, v = tm.line[inn - 1] ?? (live ? e.totalScore - e.halfStartScore : null);
          v != null && text(v, cx(i), y, 30, live ? '#ffd23f' : '#fff', 'center', 44);
        }
        [runs, tm.h, tm.e, tm.b].forEach((v, i) => text(v, 852 + i * 44, y, 31, i ? '#fff' : '#ffd23f', 'center', 42));
      });
      // 볼카운트와 안타·실책·야수선택 불
      const st = e.statusText || '';
      box(1012, 600, 268, 120, '#0a0d13');
      [['B', e.balls, 3, '#2ee06a'], ['S', e.strikes, 2, '#ffb52e'], ['O', e.outs, 2, '#ff4538']].forEach(([t, v, m, col], r) => {
        text(t, 1030, 634 + r * 37, 30, '#fff');
        for (let i = 0; i < m; i++) lamp(1074 + i * 27, 624 + r * 37, i < v, col);
      });
      [['H', HIT.test(st)], ['E', /실책/.test(st)], ['FC', /야수선택/.test(st)]].forEach(([t, on], r) => (text(t, 1218, 634 + r * 37, 28, '#fff', 'right'), lamp(1248, 624 + r * 37, on, '#ff4538')));
    };
  let was = null;
  return {
    tex,
    // 표시할 값이 바뀐 때만 다시 그림
    update(e) {
      const key = e.teams.length ? JSON.stringify([e.teams, e.bat, e.batterNumber, e.lineup, e.balls, e.strikes, e.outs, e.baseStatus, e.inning, e.totalScore, e.hitLog.length, e.gameOver, e.statusText]) : '';
      if (key === was) return;
      ((was = key), key ? game(e) : title(), (tex.needsUpdate = !0));
    },
  };
}
