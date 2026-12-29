// ── 전광판 선수 그림 ── 실제 선수·구단과 무관하게 새로 그린 인물 26명 (팀마다 타자 9명 + 투수 4명, 모두 다름)
// 그림은 타순에 붙어 있어 타순이 한 바퀴 돌면 같은 타자가 다시 나옴
// 좌표: 가슴 아래쪽 가운데가 원점, 위가 -y, 전체 높이 240
const mix = (a, b, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join(''),
  dark = (c, k) => mix(c, '#0a0c18', k), lite = (c, k) => mix(c, '#ffffff', k),
  SKIN = ['#f3c9a6', '#eebb92', '#e3a97e', '#d4966a', '#bf8157', '#96603f'], HAIR = ['#1b1512', '#33231b', '#4d3122', '#6b4a30'],
  // 한 글자씩: 피부 · 머리색 · 눈썹 굵기 · 눈썹 기울기 · 눈 크기 · 얼굴 폭 · 입(0 미소 1 다부짐 2 활짝) · 특징(1 눈 밑 검정 2 주근깨 3 안경 4 반창고)
  //   · 턱(0 둥근 1 각진 2 갸름) · 머리 모양(0 짧은 1 목까지 2 묶은 3 곱슬) · 수염(1 거뭇 2 턱 3 콧수염)
  LOOKS = [
    // 선공 1~9번, 투수 4명
    '10231111100', '32112020213', '01020202010', '40332110132', '21111301202', '00210022220', '51221011101', '22132110030', '11021003210',
    '30322110103', '02110220010', '20231010131', '41120102201',
    // 후공 1~9번, 투수 4명
    '20221101000', '11112020210', '42310210131', '00121032202', '31232111113', '12010222020', '21331110120', '50112000230', '03220204110',
    '10131110101', '33222012030', '01011000220', '20320113112',
  ];
export const skinOf = (id) => SKIN[LOOKS[id][0]], // 3D 선수의 피부색도 같은 사람으로
  hairOf = (id) => HAIR[LOOKS[id][1]],
  // 등번호: 타자는 타순 그대로, 투수는 [선발, 구원, 구원, 마무리]
  noOf = (id) => (id % 13 < 9 ? (id % 13) + 1 : [[54, 47, 51, 18], [29, 47, 19, 21]][+(id > 12)][(id % 13) - 9]);
// 이름: 지어낸 순우리말 이름 (실제 선수와 무관). 순서는 LOOKS와 같음
const NAMES = `한바람 오누리 문가온 차돌산 유이든 서여울 배미르 고운비 주아라 탁해솔 신나래 백마루 남한별
  나샛별 도하늘 우솔찬 곽한울 방그루 설아름 진슬기 표다솜 맹다온 은가람 변한빛 소예솔 금보람`.split(/\s+/);
export const nameOf = (id) => NAMES[id];
export const COUNT = new Set(LOOKS).size;

// o = { x, y, w, h: 그릴 칸, cx, by: 원점 위치, k: 배율, color: 팀 색, batter, left: 좌타·좌투, id: 0~25 (팀×13 + 타순 0~8 또는 투수 9~12) }
export function portrait(g, o) {
  const n = [...LOOKS[o.id]].map(Number), skin = SKIN[n[0]], hair = HAIR[n[1]], bw = 2.3 + n[2] * 0.55, tilt = n[3] * 0.8, es = 0.92 + n[4] * 0.09, fw = 0.95 + n[5] * 0.045, [mouth, mark, jaw, style, beard] = n.slice(6), k = o.id % 13,
    team = o.color, white = o.id < 13 ? '#d3d8e2' : '#f6f7fb', // 선공은 회색 원정 유니폼
    leather = ['#9a5a2a', '#2c2f38', '#b9803f', '#7a3a22'][o.id % 4], under = [mix(team, '#0a0c18', 0.25), skin, '#23262f'][(o.id + (o.id > 12)) % 3], gloves = ['#23262f', team, '#e6e9ef', '#b5832f'][(o.id * 3 + (o.id >> 3)) % 4], wood = ['#d9a55e', '#4a3226', '#b06a35', '#e2bd80'][(o.id * 5 + (o.id >> 2)) % 4],
    P = (d, f, s, lw) => { const q = new Path2D(d); (f && ((g.fillStyle = f), g.fill(q)), s && ((g.strokeStyle = s), (g.lineWidth = lw), g.stroke(q))); return q; },
    lin = (x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; },
    rad = (x, y, r, ...c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v)); return q; },
    dot = (x, y, r, f, ry = r) => ((g.fillStyle = f), g.beginPath(), g.ellipse(x, y, r, ry, 0, 0, 7), g.fill()),
    // 둥근 팔다리: 어두운 테두리 → 본색 → 밝은 줄
    tube = (d, w, c) => (P(d, null, dark(c, 0.42), w), g.save(), g.translate(-w * 0.04, -w * 0.05), P(d, null, c, w * 0.84), g.translate(-w * 0.12, -w * 0.14), P(d, null, lite(c, 0.4) + '88', w * 0.26), g.restore()),
    inside = (path, fn) => (g.save(), g.clip(path), fn(), g.restore()),
    // 주먹: 손가락 네 마디 (방망이를 감싸 쥠)
    fist = (x, y, a, c) => {
      (g.save(), g.translate(x, y), g.rotate(a), P('M-13 -9q-3 9 0 18h25q4 -9 0 -18Z', dark(c, 0.45)), P('M-12 -8q-2 8 0 15h23q3 -7 0 -15Z', c));
      for (let i = 0; i < 4; i++) P(`M${-8 + i * 6} -7v13`, null, lite(c, 0.16), 4.4);
      (P('M-5 -7.5v14M1 -7.5v14M7 -7.5v14', null, dark(c, 0.55), 1), P('M-12 -7h23', null, lite(c, 0.45) + 'aa', 1.6), g.restore());
    };
  (g.save(), g.beginPath(), g.rect(o.x, o.y, o.w, o.h), g.clip(), g.translate(o.cx, o.by), g.scale(o.k, o.k), (g.lineCap = g.lineJoin = 'round'));
  // 방망이: 손잡이 끝이 (x, y), a만큼 기울임. 그 좌표계에서 주먹도 그림
  const bat = (x, y, a, grips) => {
      (g.save(), g.translate(x, y), g.rotate(a));
      const q = P('M-3.8 0L-3.6 -58C-5 -98 -10 -128 -10.5 -178Q-10 -190 0 -190Q10 -190 10.5 -178C10 -128 5 -98 3.6 -58L3.8 0Z', lin(-10, 0, 10, 0, lite(wood, 0.4), wood, dark(wood, 0.42)));
      inside(q, () => (P('M-3 -190V-60M2 -186V-60M5.5 -186V-90', null, dark(wood, 0.5) + '55', 0.9), P('M0 4V-60', null, '#1c1e25', 12), P('M-6 -6l12 -4M-6 -14l12 -4M-6 -22l12 -4M-6 -30l12 -4M-6 -38l12 -4M-6 -46l12 -4M-6 -54l12 -4', null, '#4d5260', 1.1), P('M-12 -128h24M-12 -134h24', null, team, 2.2)));
      (P('M-6 1h12', null, dark(wood, 0.5), 7), P('M-6 0.4h12', null, wood, 4.6));
      grips.forEach((v) => fist(0, -v, 0, gloves));
      g.restore();
    },
    // 소매: 어깨에서 이어지는 모양 (s = -1 왼쪽, 1 오른쪽)
    sleeve = (s) => {
      (g.save(), g.scale(-s, 1), P('M-50 -93C-80 -90 -100 -72 -98 -46L-92 -25Q-70 -26 -46 -40C-43 -56 -45 -78 -50 -93Z', lin(-98, 0, -46, 0, s * m < 0 ? '#ffffff' : dark(white, 0.16), white, dark(white, 0.12))));
      (P('M-50 -90C-44 -76 -43 -56 -46 -40', null, dark(white, 0.3) + '99', 1.6), P('M-84 -34q4 -18 -4 -32M-64 -34q0 -14 -6 -24', null, dark(white, 0.35) + '44', 4), P('M-92.5 -27Q-70 -28 -46.5 -42', null, team, 5.5), P('M-92.5 -27Q-70 -28 -46.5 -42', null, lite(team, 0.5), 1), g.restore());
    },
    arm = (d) => (tube(d, 21, under), under === skin && P(d.slice(d.lastIndexOf('L')).replace(/L(\S+) (\S+)/, (_, x, y) => `M${x} ${y}l0.1 0`), null, team, 1)),
    m = o.left ? 1 : -1, side = (fn) => (g.save(), g.scale(m, 1), fn(), g.restore()); // 우타는 보는 쪽에서 왼쪽에 방망이

  // ── 몸통: 단추 달린 유니폼, 어깨선, 주름 ──
  const body = P('M-97 4C-99 -44 -93 -80 -56 -92L-24 -103H24L56 -92C93 -80 99 -44 97 4Z', lin(-90, 0, 92, 0, lite(white, 0.7), white, dark(white, 0.15)));
  inside(body, () => {
    (P('M-60 -91C-66 -60 -70 -30 -68 4M60 -91C66 -60 70 -30 68 4', null, dark(white, 0.24), 1.2));
    P('M-52 -80q18 20 14 46M50 -78q-14 24 -10 50M-34 4q10 -22 8 -34M36 4q-12 -16 -9 -30M-60 -20q14 4 22 14', null, '#8f9bb040', 5);
    (P('M-5 -88V4M5 -88V4', null, team, 1.7), P('M0 -88V4', null, '#ffffff', 6));
    for (const y of [-74, -50, -26, -3]) (dot(0, y, 2.6, '#aab3c2'), dot(-0.5, y - 0.5, 1.9, '#fbfcfe'));
    // 가슴 번호: 팔과 글러브에 가리지 않는 쪽
    const nx = m * (o.batter ? -33 : [25, 27, -26][k % 3]);
    ((g.font = `900 ${o.batter ? 38 : 30}px Arial`), (g.textAlign = 'center'), (g.lineWidth = 5), (g.strokeStyle = '#ffffff'), g.strokeText(noOf(o.id), nx, -50), (g.fillStyle = dark(team, 0.4)), g.fillText(noOf(o.id), nx + 1.3, -48.7), (g.fillStyle = team), g.fillText(noOf(o.id), nx, -50));
    P('M-40 -96Q0 -40 40 -96L60 -104H-60Z', '#1d2a4426'); // 턱 아래 그늘
  });
  // 목까지 오는 머리, 묶은 머리 (목 뒤)
  style === 1 && P('M-37 -170C-44 -130 -40 -108 -30 -98L-14 -104H14L30 -98C40 -108 44 -130 37 -170Z', lin(-36, 0, 36, 0, lite(hair, 0.16), hair, dark(hair, 0.4)));
  style === 2 && (P(`M${m * 26} -146C${m * 50} -128 ${m * 50} -100 ${m * 40} -70C${m * 36} -84 ${m * 28} -96 ${m * 22} -110Z`, hair), P(`M${m * 32} -138C${m * 46} -120 ${m * 45} -100 ${m * 40} -80`, null, lite(hair, 0.25), 1.6), P(`M${m * 27} -128l${m * 14} -4`, null, team, 4.5));
  // 목과 옷깃
  (P('M-19 -128H19V-100Q0 -78 -19 -100Z', lin(-19, 0, 19, 0, dark(skin, 0.12), dark(skin, 0.16), dark(skin, 0.38))), P('M-19 -122Q0 -98 19 -122V-112Q0 -90 -19 -112Z', dark(skin, 0.42) + '99'));
  P('M-25 -104Q-16 -80 0 -76Q16 -80 25 -104', null, team, 6.5), P('M-25 -104Q-16 -80 0 -76Q16 -80 25 -104', null, lite(team, 0.45), 1.2);

  // ── 팔과 장비 ── 타자 자세 셋(어깨 뒤로 세움 · 어깨에 걸침 · 가로로 듦), 투수 자세 셋(공을 보임 · 세트 자세 · 가슴 앞에 공)
  const pose = k % 3,
    ball = (x, y) => {
      // 손바닥 → 공 → 공 위로 감은 손가락 끝과 엄지
      (P(`M${x - 8} ${y + 24}Q${x - 14} ${y + 4} ${x - 8} ${y - 8}L${x + 12} ${y - 8}Q${x + 17} ${y + 6} ${x + 9} ${y + 24}Z`, dark(skin, 0.28)), dot(x, y, 16.5, dark('#e9e7df', 0.35)), dot(x - 0.4, y - 0.4, 15.4, rad(x - 5, y - 6, 24, '#ffffff', '#f3f1ea', '#bdb9ae')));
      P(`M${x - 11} ${y - 11}q9 11 0 22M${x + 11} ${y - 11}q-9 11 0 22`, null, '#c8322c', 1.8);
      for (let i = -2; i <= 2; i++) P(`M${x - 9.4 + Math.abs(i)} ${y + i * 4.4}l5 ${i * 0.6}M${x + 9.4 - Math.abs(i)} ${y + i * 4.4}l-5 ${i * 0.6}`, null, '#c8322c', 1.1);
      for (const v of [-6, 4]) (P(`M${x + v} ${y - 19}v10`, null, dark(skin, 0.45), 9), P(`M${x + v} ${y - 19}v10`, null, skin, 7), P(`M${x + v} ${y - 10.5}v2`, null, lite(skin, 0.45), 4));
      (P(`M${x + 16} ${y + 12}Q${x + 13} ${y + 13} ${x + 7} ${y + 11}`, null, dark(skin, 0.45), 9), P(`M${x + 16} ${y + 12}Q${x + 13} ${y + 13} ${x + 7} ${y + 11}`, null, skin, 7));
    },
    // 글러브: 손가락 네 개, 그물, 엄지, 손바닥, 가죽끈
    mitt = (x, y, a = 0) => {
      const lace = lite(leather, 0.55);
      (g.save(), g.translate(x, y), g.rotate(a), P('M2 -44L24 -34L16 0L-6 -6Z', dark(leather, 0.35)), P('M4 -40L20 -8M12 -42L22 -20M20 -36L0 -14M22 -26L4 -4', null, lace, 1.8));
      for (const d of ['M-18 0L-32 -32', 'M-12 -4L-20 -44', 'M-4 -6L-6 -48', 'M4 -4L7 -44', 'M8 8L25 -24']) tube(d, 15, leather);
      const p = P('M-30 -8C-34 14 -20 30 0 29C18 28 28 14 22 -2C10 -14 -14 -20 -30 -8Z', rad(-8, 0, 36, lite(leather, 0.22), leather, dark(leather, 0.4)), dark(leather, 0.55), 1.6);
      (inside(p, () => dot(-2, 4, 13, rad(-2, 4, 13, dark(leather, 0.5) + 'aa', dark(leather, 0.5) + '00'))), P('M-26 10Q-4 24 20 12M-22 18Q-4 31 14 21', null, lace, 1.6), P('M-29 -34l12 -6M-13 -49l12 0', null, lace, 1.8), g.restore());
    };
  side(() => {
    if (o.batter) {
      sleeve(1);
      if (pose === 0) (arm('M72 -37L87 -22L57 -88'), sleeve(-1), arm('M-70 -36L-56 -14L46 -72'), bat(45, -58, 0.3, [15, 32]));
      else if (pose === 1) (arm('M72 -37L84 -10L37 -68'), sleeve(-1), arm('M-70 -36L-60 -10L22 -54'), bat(14, -44, 0.62, [15, 32]));
      else (sleeve(-1), arm('M72 -37L88 -4L70 -10'), arm('M-70 -36L-78 -2L-22 -28'), bat(90, -6, -1.36, [18, 112]));
    } else if (pose === 0) (sleeve(1), arm('M72 -37L88 -20L62 -78'), ball(61, -106), sleeve(-1), arm('M-70 -36L-60 -12L-34 -18'), mitt(-26, -30, -0.12));
    else if (pose === 1) (sleeve(1), sleeve(-1), arm('M72 -37L84 -6L12 -18'), arm('M-70 -36L-76 -4L-26 -14'), mitt(-21, -28, 0.02));
    else (sleeve(1), sleeve(-1), arm('M-70 -36L-74 6'), arm('M72 -37L86 -6L16 -26'), ball(13, -48));
  });

  // ── 머리: 살짝 기울임 ──
  (g.translate(0, -114), g.rotate(m * -0.045), g.translate(0, 120));
  for (const s of [-1, 1]) (dot(s * 32 * fw, -157, 5.5, dark(skin, s > 0 ? 0.32 : 0.16), 10), P(`M${s * 32 * fw} -163q${s * 3} 5 0 11`, null, dark(skin, 0.45), 1.3));
  P(`M${-33 * fw} -186L${-32 * fw} -152L${-27 * fw} -150V-186ZM${33 * fw} -186L${32 * fw} -152L${27 * fw} -150V-186Z`, hair); // 구레나룻
  if (style === 3) for (const s of [-1, 1]) for (let i = 0; i < 7; i++) (dot(s * (35 + (i % 2) * 5) * fw, -182 + i * 5.4, 6.2, dark(hair, 0.25)), dot(s * (34.5 + (i % 2) * 5) * fw - 1, -183 + i * 5.4, 3.4, lite(hair, 0.14)));
  const x = (v) => v * fw, [jx, jy, cw] = [[22, -129, 7], [26, -128, 11], [18, -127, 4]][jaw], face = P(`M${x(-31)} -182C${x(-33)} -152 ${x(-30)} -141 ${x(-jx)} ${jy}C${x(-jx + 6)} -120 ${x(-cw)} -116 0 -116C${x(cw)} -116 ${x(jx - 6)} -120 ${x(jx)} ${jy}C${x(30)} -141 ${x(33)} -152 ${x(31)} -182Z`, lin(-30, 0, 32, 0, lite(skin, 0.2), skin, dark(skin, 0.2)));
  inside(face, () => {
    (dot(-18, -144, 12, rad(-18, -144, 12, '#e8705a3d', '#e8705a00')), dot(19, -144, 12, rad(19, -144, 12, '#d85f4c40', '#d85f4c00')));
    (P(`M${x(33)} -170C${x(26)} -146 ${x(20)} -132 2 -115H40V-170Z`, dark(skin, 0.3) + '40'), P(`M${x(-24)} -127Q0 -110 ${x(24)} -127V-108H-30Z`, dark(skin, 0.35) + '55'));
    P('M-40 -190H40V-170Q0 -176 -40 -170Z', dark(skin, 0.6) + '80'); // 챙 그늘
    // 수염
    beard === 1 && P(`M${x(-33)} -150C${x(-27)} -134 -14 -138 0 -138C14 -138 ${x(27)} -134 ${x(33)} -150V-108H-34Z`, hair + '24');
    beard === 2 && (P('M-9 -125.5Q0 -128 9 -125.5Q9 -116 0 -113Q-9 -116 -9 -125.5Z', hair + 'd0'), P(`M${x(-33)} -152C${x(-27)} -134 -14 -138 0 -138C14 -138 ${x(27)} -134 ${x(33)} -152V-108H-34Z`, hair + '20'));
  });
  for (const s of [-1, 1]) {
    const ex = s * 13.5 * fw, ey = -157, h = 4.6 * es;
    dot(ex, ey, 9, rad(ex, ey, 9.5, dark(skin, 0.3) + '66', dark(skin, 0.3) + '00'));
    const eye = P(`M${ex - 7.4} ${ey + (s < 0 ? 0.6 : 0)}C${ex - 4} ${ey - h * 1.25} ${ex + 4} ${ey - h * 1.25} ${ex + 7.4} ${ey + (s > 0 ? 0.6 : 0)}C${ex + 4} ${ey + h * 0.85} ${ex - 4} ${ey + h * 0.85} ${ex - 7.4} ${ey}Z`, '#fbfaf7');
    inside(eye, () => (dot(ex + m * 0.8, ey - 0.4, 4.1, rad(ex + m * 0.8, ey + 1, 4.2, '#8a5a36', '#4a2c1a', '#22130c')), dot(ex + m * 0.8, ey - 0.4, 1.9, '#0d0705'), P(`M${ex - 8} ${ey - h}h16`, null, '#5a3a3055', 3.6), dot(ex + m * 0.8 - 1.4, ey - 1.9, 1.15, '#ffffff')));
    (P(`M${ex - 7.6} ${ey + 0.4}C${ex - 4} ${ey - h * 1.3} ${ex + 4} ${ey - h * 1.3} ${ex + 7.6} ${ey + 0.4}`, null, '#1e1310', 1.9), P(`M${ex - 5} ${ey + h * 0.72}Q${ex} ${ey + h * 0.95} ${ex + 5} ${ey + h * 0.72}`, null, dark(skin, 0.45) + 'aa', 0.9), P(`M${ex - 6} ${ey - h - 1.4}Q${ex} ${ey - h - 3.4} ${ex + 6} ${ey - h - 1.2}`, null, dark(skin, 0.42) + '88', 0.9));
    P(`M${ex - s * 8.5} ${ey - 9.5 + tilt}Q${ex} ${ey - 13 - bw * 0.5} ${ex + s * 9.5} ${ey - 9.6}Q${ex + s} ${ey - 11.6 + bw * 0.45} ${ex - s * 8.5} ${ey - 9.5 + tilt + bw}Z`, hair, hair, 0.8);
    mark === 1 && P(`M${ex - 6} ${ey + 8.4}Q${ex} ${ey + 10.4} ${ex + 6} ${ey + 8.4}`, null, '#1b1d24d0', 3.4);
    mark === 2 && [[-4, 9], [0, 11], [4, 8.6], [2, 13]].forEach(([a, b]) => dot(ex + a, ey + b, 0.8, '#a8623c99'));
    mark === 3 && (P(`M${ex - 10} ${ey - 5}q0 -3 3 -3h14q3 0 3 3v7q0 5 -5 5h-10q-5 0 -5 -5Z`, '#dff1ff26', '#20242e', 1.8), P(`M${ex + s * 10} ${ey - 4}L${s * 32 * fw} ${ey - 5}`, null, '#20242e', 1.8));
  }
  mark === 3 && P('M-3.5 -159q3.5 -2.5 7 0', null, '#20242e', 1.8);
  // 코와 입
  (P('M3 -160Q6.5 -150 6 -145Q3 -141 -1 -141.5Q3 -148 3 -160Z', dark(skin, 0.32) + '55'), P('M-1.4 -160Q-2.6 -151 -1.6 -147', null, lite(skin, 0.6) + '99', 2.2), P('M-6 -143.4Q-4.6 -140.6 -2.4 -141.4Q0 -139.6 2.4 -141.4Q4.6 -140.6 6 -143.4', null, dark(skin, 0.5), 1.3));
  if (mouth === 2) (P('M-11 -134.5Q0 -131.5 11 -134.5Q7 -124.5 0 -124.5Q-7 -124.5 -11 -134.5Z', '#7a2b28'), P('M-9.4 -133.8Q0 -131.2 9.4 -133.8Q8 -130.2 0 -129.6Q-8 -130.2 -9.4 -133.8Z', '#ffffff'), P('M-12 -135Q0 -131.6 12 -135', null, dark(skin, 0.55), 1.3));
  else (P(mouth ? 'M-9 -131.6Q-4 -134.4 0 -133Q4 -134.4 9 -131.6Q0 -126.4 -9 -131.6Z' : 'M-9.5 -133Q-4 -134.6 0 -133.4Q4 -134.6 9.5 -133Q0 -126 -9.5 -133Z', mix(skin, '#b0483e', 0.45)), P(mouth ? 'M-10 -131.4Q0 -132.4 10 -131.4' : 'M-11 -134Q0 -128.6 11 -134', null, '#6b2f28', 1.4), P('M-4 -128.6h8', null, lite(skin, 0.6) + '88', 1.2));
  beard === 3 && P('M-12.5 -134.5Q-8 -140.5 0 -138Q8 -140.5 12.5 -134.5Q6 -136 0 -135.2Q-6 -136 -12.5 -134.5Z', hair, hair, 1.2);
  mark === 4 && (P('M-7.5 -150.5L7.5 -148.5', null, dark(skin, 0.4), 6.4), P('M-7.5 -150.8L7.5 -148.8', null, '#f1dcc0', 5), P('M-2 -150v0.1M2 -149.6v0.1', null, '#b79a78', 1.4));
  beard !== 2 && P('M-6 -122.6Q0 -121 6 -122.6', null, dark(skin, 0.3) + '88', 1.4);

  // ── 헬멧(타자) / 모자(투수) ──
  const dome = P(o.batter ? 'M-37.5 -176C-42 -216 -26 -236 0 -236C26 -236 42 -216 37.5 -176Q0 -187 -37.5 -176Z' : 'M-36.5 -176C-41 -207 -30 -226 -2 -228C28 -227 41 -207 36.5 -176Q0 -187 -36.5 -176Z', lin(-38, -210, 40, -196, lite(team, 0.22), team, dark(team, 0.45)));
  inside(dome, () => {
    (dot(0, -178, 44, rad(0, -178, 44, '#00000055', '#00000000'), 15));
    if (o.batter) (dot(-15, -219, 13, rad(-15, -219, 13, '#ffffffd0', '#ffffff30', '#ffffff00'), 9), P('M-33 -186Q-37 -210 -22 -226', null, '#ffffff55', 2.4), P('M-9 -231l-3 6M0 -232v6M9 -231l3 6', null, '#00000088', 3.4));
    else (P('M0 -228V-184M-18 -223Q-27 -204 -23 -181M18 -223Q27 -204 23 -181', null, dark(team, 0.5), 1.1), P('M-1.6 -226V-186M-19.6 -221Q-28 -204 -24.6 -182', null, lite(team, 0.35) + '88', 0.9), dot(0, -227.4, 4, lite(team, 0.2), 2.2), dot(-11, -205, 1.3, dark(team, 0.6)), dot(11, -205, 1.3, dark(team, 0.6)));
  });
  ((g.font = '900 24px Arial'), (g.textAlign = 'center'), (g.lineWidth = 4.5), (g.strokeStyle = dark(team, 0.5)), g.strokeText(noOf(o.id), 0, -194), (g.fillStyle = '#ffffff'), g.fillText(noOf(o.id), 0, -194));
  (P('M-39 -179Q-24 -191 0 -191Q24 -191 39 -179Q45 -167 33 -170Q18 -177 0 -177Q-18 -177 -33 -170Q-45 -167 -39 -179Z', lin(0, -191, 0, -168, lite(team, 0.25), team, dark(team, 0.4)), dark(team, 0.55), 1), P('M-34 -170.6Q-18 -177.6 0 -177.6Q18 -177.6 34 -170.6Q18 -173.4 0 -173.4Q-18 -173.4 -34 -170.6Z', dark(team, 0.7)), P('M-34 -181Q-20 -188.6 0 -188.6Q16 -188.6 28 -184', null, '#ffffff66', 1.3));
  o.batter && side(() => {
    // 귀 덮개: 투수 쪽 귀
    (P('M-40 -182C-44 -160 -42 -146 -34 -136Q-27 -133 -25 -142C-24 -154 -29 -160 -29 -176Z', lin(-44, 0, -24, 0, lite(team, 0.18), team, dark(team, 0.35)), dark(team, 0.55), 1), dot(-34.5, -156, 4, dark(team, 0.75), 5), P('M-40.5 -176Q-41.5 -156 -35 -141', null, '#ffffff55', 1.6));
  });
  g.restore();
}
