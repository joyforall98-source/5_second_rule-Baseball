// ── 경기장: sim.js의 실제 치수(m)로 만든 3D 구장 ──
// 생김새는 대구삼성라이온즈파크를 본뜸: 파란 내야석·청록 외야석, 흰 철골 지붕, 띠 전광판, 팔각 틀 전광판, 기둥 두 개짜리 조명탑,
// 남색 담장, 외야 뒤의 숲. 담장까지의 거리는 경기 계산(홈런 판정)과 같아야 하므로 sim.js 값을 그대로 씀. 광고·상표는 넣지 않음
// 좌표: sim (x, y, 높이 h) → three (x, h, -y). 홈 = 원점, 중견수 = -z, 1루 = +x
import * as T from 'three';
import { createBoard } from './board.js';
/* global BB_BASES, BB_WALL_H, bbFence, bbFoulOff, bbNetH -- sim.js */

const rad = Math.PI / 180,
  polar = (phi, s) => [Math.sin(phi * rad) * s, Math.cos(phi * rad) * s],
  lam = (o) => new T.MeshLambertMaterial(o);
export const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas');
  ((c.width = w), (c.height = h), draw(c.getContext('2d', { willReadFrequently: !0 }), w, h)); // 일반 메모리에 그림: 그래픽 메모리가 모자랄 때 무늬가 검게 사라지지 않게
  const t = new T.CanvasTexture(c);
  ((t.colorSpace = T.SRGBColorSpace), (t.anisotropy = 8));
  return t;
};
export function buildStadium(scene) {
  const fence = [], bowl = [];
  for (let a = -45; a <= 45; a += 1.5) fence.push(polar(a, bbFence(a)));
  const side = (s) => [(s + bbFoulOff(s)) * Math.SQRT1_2, (s - bbFoulOff(s)) * Math.SQRT1_2];
  for (let s = 98; s > 0; s -= 4) bowl.push(side(s));
  for (let a = 135; a <= 225; a += 7.5) bowl.push(polar(a, 18));
  for (let s = 2; s <= 98; s += 4) bowl.push([-side(s)[0], side(s)[1]]);
  const outline = [...fence, ...bowl];

  // 꺾은선의 바깥쪽 법선
  const normals = (pts) => pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  });
  // 꺾은선을 따라 단면 [[바깥 거리, 높이], ...]을 이어 붙인 띠
  const ribbon = (pts, prof, mat) => {
    const n = normals(pts), pos = [], uv = [], idx = [], m = prof.length;
    let u = 0;
    pts.forEach((p, i) => {
      i && (u += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]));
      let v = 0;
      prof.map(([o, h]) => [o, h.call ? h(p) : h]).forEach(([o, h], j, q) => { // 높이는 자리마다 다르게 함수로도 줄 수 있음
        j && (v += Math.hypot(o - q[j - 1][0], h - q[j - 1][1]));
        (pos.push(p[0] + n[i][0] * o, h, -(p[1] + n[i][1] * o)), uv.push(u, v));
        if (i && j) {
          const a = i * m + j, b = a - 1, c = a - m, d = c - 1;
          idx.push(a, b, c, b, d, c);
        }
      });
    });
    const g = new T.BufferGeometry();
    (g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)), g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)), g.setIndex(idx), g.computeVertexNormals());
    ((mat.side = T.DoubleSide), scene.add(new T.Mesh(g, mat)));
  };

  // ── 바닥: 모두 높이 0에 겹쳐 그리되, 깊이를 쓰지 않고 순서대로 칠해 깜빡임이 없음 ──
  let order = -50;
  const flat = (geo, mat) => {
      const m = new T.Mesh(geo, mat);
      ((mat.depthWrite = !1), (m.rotation.x = -Math.PI / 2), (m.receiveShadow = !0), (m.renderOrder = order++), scene.add(m));
      return m;
    },
    poly = (pts, mat) => flat(new T.ShapeGeometry(new T.Shape(pts.map((p) => new T.Vector2(p[0], p[1])))), mat),
    disc = (x, y, r, mat) => {
      const g = new T.CircleGeometry(r, 40).translate(x, y, 0), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i)); // 무늬 크기를 미터 단위로 맞춤
      return flat(g, mat);
    },
    speckle = (g, w, h, n, cols, s) => {
      for (let i = 0; i < n; i++) ((g.fillStyle = cols[i % cols.length]), g.fillRect(Math.random() * w, Math.random() * h, s, s * (1 + Math.random())));
    },
    tiled = (tex, size) => ((tex.wrapS = tex.wrapT = T.RepeatWrapping), tex.repeat.set(1 / size, 1 / size), tex),
    // 넓게 얼룩진 밝기 (잔디·흙이 한 색으로 보이지 않게)
    blotch = (g, w, h, n, cols, r0) => {
      for (let i = 0; i < n; i++) {
        const x = Math.random() * w, y = Math.random() * h, r = r0 * (0.5 + Math.random()), q = g.createRadialGradient(x, y, 0, x, y, r);
        (q.addColorStop(0, cols[i % cols.length]), q.addColorStop(1, cols[i % cols.length].slice(0, 7) + '00'), (g.fillStyle = q), g.fillRect(x - r, y - r, 2 * r, 2 * r));
      }
    },
    // 깎은 결: 홈에서 외야로 뻗는 5.5m 폭 띠
    grassTex = tiled(canvasTex(1024, 1024, (g) => {
      for (let i = 0; i < 4; i++) ((g.fillStyle = i % 2 ? '#5a9340' : '#427a33'), g.fillRect(i * 256, 0, 256, 1024));
      blotch(g, 1024, 1024, 60, ['#2f6a2426', '#86b85222', '#9db45a1c'], 130);
      for (let i = 0; i < 11000; i++) ((g.fillStyle = ['#2c662438', '#8fc45e30', '#1f501c30', '#b5cf7a22'][i & 3]), g.fillRect(Math.random() * 1024, Math.random() * 1024, 2.2, 4 + Math.random() * 8));
    }), 22),
    _mid = (grassTex.offset.x = 0.125), // 띠 하나가 홈-중견수 선 한가운데 오게 (스트라이크존 뒤에 경계가 지나가지 않음)
    soil = (base, cols) => tiled(canvasTex(512, 512, (g) => {
      ((g.fillStyle = base), g.fillRect(0, 0, 512, 512), blotch(g, 512, 512, 40, cols.map((c) => c + '30'), 90), speckle(g, 512, 512, 7000, cols.map((c) => c + '66'), 2));
      for (let i = 0; i < 128; i++) ((g.fillStyle = i % 2 ? '#0000000a' : '#ffffff0a'), g.fillRect(0, i * 4, 512, 2)); // 고른 자국
    }), 8),
    dirtTex = soil('#c08a5c', ['#a06a40', '#dcae80', '#8a5a38']),
    trackTex = soil('#8f4f38', ['#6f3a28', '#ad6a4e', '#5c2f22']),
    grass = () => lam({ map: grassTex }),
    dirt = () => lam({ map: dirtTex }),
    track = () => lam({ map: trackTex }),
    chalk = () => lam({ color: '#f7f5ee' }),
    n = normals(outline);
  flat(new T.CircleGeometry(700, 48), lam({ color: '#4f7a45' }));
  poly(outline, track()); // 워닝트랙
  poly(outline.map((p, i) => [p[0] - n[i][0] * 4.5, p[1] - n[i][1] * 4.5]), grass());
  const inf = [[0, -2]]; // 내야 흙: 마운드 중심 반지름 29m 원 가운데 파울라인 안쪽
  for (let a = -120; a <= 120; a += 3) {
    const [x, y] = polar(-a, 29), Y = y + 18.4;
    Y > Math.abs(x) - 2 && inf.push([x, Y]);
  }
  poly(inf, dirt());
  poly([[0, 3.2], [16.4, 19.4], [0, 35.6], [-16.4, 19.4]], grass());
  for (const b of [1, 2, 3]) disc(BB_BASES[b].x, BB_BASES[b].y, 3.9, dirt());
  disc(0, 0, 4.6, dirt());
  disc(0, 18.4, 2.75, dirt());
  const line = (a, b, w) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = ((-dy / l) * w) / 2, ny = ((dx / l) * w) / 2;
    poly([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], chalk());
  };
  for (const s of [-1, 1]) {
    line([s * 1.1, 1.1], [s * 69.3, 69.3], 0.13);
    const q = [[s * 0.37, -0.92], [s * 1.59, -0.92], [s * 1.59, 0.92], [s * 0.37, 0.92]];
    q.forEach((p, i) => line(p, q[(i + 1) % 4], 0.07));
  }
  poly([[-0.216, 0.216], [0.216, 0.216], [0.216, 0], [0, -0.216], [-0.216, 0]], chalk()); // 홈플레이트

  const add = (geo, mat, x, y, z) => {
    const m = new T.Mesh(geo, mat);
    (m.position.set(x, y, z), scene.add(m));
    return m;
  };
  for (const b of [1, 2, 3]) {
    const m = add(new T.BoxGeometry(0.46, 0.1, 0.46), lam({ color: '#ffffff' }), BB_BASES[b].x, 0.05, -BB_BASES[b].y);
    ((m.rotation.y = Math.PI / 4), (m.castShadow = !0));
  }
  add(new T.CylinderGeometry(1, 2.7, 0.25, 36), dirt(), 0, 0.125, -18.4).receiveShadow = !0; // 마운드
  add(new T.BoxGeometry(0.61, 0.03, 0.15), lam({ color: '#fff' }), 0, 0.26, -18.44);

  // ── 관중석 재료 ──
  // 계단식 관중석: 앞면(챌면)에 앉은 사람, 디딤판에 의자. 한 무늬에 네 줄이 들어 있고 통로는 줄마다 같은 자리
  const ROW = 0.52, DEP = 0.86, SEATS = 64, PITCH = 0.56,
    crowd = (seat, dark, fill) => {
      const t = tiled(canvasTex(2048, 512, (g) => {
        const wear = ['#f1f0ec', '#e9e9ee', '#2f6fc4', '#1f4f9e', '#3a86d8', '#d8dbe2', '#33415c', '#c0392b', '#e8b64a', '#5b6472', '#8fb7dd', '#262b36'], skin = ['#eec39c', '#e0b088', '#cf9a72'], up = Math.round((128 * ROW) / (ROW + DEP));
        for (let r = 0; r < 4; r++) {
          const y1 = 512 - r * 128, y0 = y1 - up; // 챌면: y0~y1, 디딤판: 그 위
          ((g.fillStyle = dark), g.fillRect(0, y1 - 128, 2048, 128 - up), (g.fillStyle = seat), g.fillRect(0, y1 - 128 + 22, 2048, 34));
          ((g.fillStyle = dark), g.fillRect(0, y0, 2048, up));
          for (let i = 0; i < SEATS; i++) {
            const x = i * 32;
            if (i % 16 === 0) { ((g.fillStyle = '#b9b6ae'), g.fillRect(x, y1 - 128, 32, 128), (g.fillStyle = '#8f8c86'), g.fillRect(x, y0, 32, 5)); continue; } // 통로
            ((g.fillStyle = seat), g.fillRect(x + 3, y0 + 10, 26, up - 10), (g.fillStyle = '#00000030'), g.fillRect(x + 3, y1 - 9, 26, 9));
            if (Math.random() > fill) continue;
            const c = wear[(Math.random() * wear.length) | 0], cx = x + 16 + Math.random() * 6 - 3, up2 = Math.random() * 5;
            // 어깨부터 무릎 위까지, 팔 그늘, 머리
            ((g.fillStyle = c), g.beginPath(), g.roundRect(cx - 12, y0 + 19 + up2, 24, 40, 9), g.fill(), (g.fillStyle = '#00000026'), g.fillRect(cx - 12, y0 + 30 + up2, 4, 30), g.fillRect(cx + 8, y0 + 30 + up2, 4, 30));
            ((g.fillStyle = skin[(Math.random() * 3) | 0]), g.beginPath(), g.ellipse(cx, y0 + 12 + up2, 6, 7.5, 0, 0, 7), g.fill());
            ((g.fillStyle = Math.random() < 0.4 ? ['#1f4f9e', '#f1f0ec', '#2f6fc4'][(Math.random() * 3) | 0] : '#2a2220'), g.beginPath(), g.ellipse(cx, y0 + 10 + up2, 7, 7.5, 0, Math.PI * 0.95, Math.PI * 2.05), g.fill());
          }
        }
      }), 1);
      return (t.repeat.set(1 / (SEATS * PITCH), 1 / (4 * (ROW + DEP))), lam({ map: t }));
    },
    blue = crowd('#2470c2', '#173f70', 0.56), teal = crowd('#1f9aa0', '#12595e', 0.62),
    stairs = (o, h, n) => { const p = [[o, h]]; for (let i = 0; i < n; i++) p.push([o + i * DEP, h + (i + 1) * ROW], [o + (i + 1) * DEP, h + (i + 1) * ROW]); return p; },
    concrete = () => lam({ color: '#d3cfc6' }), white = () => lam({ color: '#eef1f4' }), steel = () => lam({ color: '#dfe5ea' }), navy = () => lam({ color: '#14284f' }), glow = (o) => new T.MeshBasicMaterial(o),
    // 띠 모양 글자판: 길이 len(m)마다 되풀이
    band = (len, h, bg, words, color, size = 0.62) => {
      const t = tiled(canvasTex(2048, 128, (g) => {
        ((g.fillStyle = bg), g.fillRect(0, 0, 2048, 128), (g.textAlign = 'center'), (g.fillStyle = color), (g.font = `900 ${128 * size}px "Malgun Gothic","Noto Sans KR",sans-serif`));
        words.forEach((w, i) => g.fillText(w, ((i + 0.5) * 2048) / words.length, 64 + 128 * size * 0.36, 2048 / words.length - 40));
      }), 1);
      return (t.repeat.set(1 / len, 1 / h), t);
    },
    // 꺾은선에서 잘린 관중석의 옆면 막기
    cap = (pts, i, prof) => {
      const [nx, ny] = normals(pts)[i], p = pts[i], V2 = prof.map(([o, h]) => new T.Vector2(o, h)), g = new T.BufferGeometry();
      (g.setAttribute('position', new T.Float32BufferAttribute(prof.flatMap(([o, h]) => [p[0] + nx * o, h, -(p[1] + ny * o)]), 3)), g.setIndex(T.ShapeUtils.triangulateShape(V2, []).flat()), g.computeVertexNormals());
      const m = concrete();
      ((m.side = T.DoubleSide), scene.add(new T.Mesh(g, m)));
    },
    M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0),
    // 두 점을 잇는 막대 여러 개를 한 번에 [[a, b, 굵기], ...]
    rods = (list, mat) => {
      const m = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6), mat, list.length), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
      list.forEach(([p, q, r], i) => {
        (a.set(...p), b.set(...q), d.subVectors(b, a));
        const l = d.length();
        m.setMatrixAt(i, M.compose(a.add(b).multiplyScalar(0.5), Q.setFromUnitVectors(UP, d.normalize()), new T.Vector3(r, l, r)));
      });
      scene.add(m);
    },
    out3 = (pts, i, o, h) => { const [nx, ny] = normals(pts)[i]; return [pts[i][0] + nx * o, h, -(pts[i][1] + ny * o)]; };

  // ── 외야 담장과 외야석 ──
  const wall = tiled(canvasTex(128, 128, (g) => ((g.fillStyle = '#15294f'), g.fillRect(0, 0, 128, 128), blotch(g, 128, 128, 8, ['#0c1a3650', '#24407030'], 50), (g.fillStyle = '#0b1730'), g.fillRect(0, 0, 2, 128))), 1),
    part = (a, b) => fence.filter((_, i) => i * 1.5 - 45 >= a && i * 1.5 - 45 <= b);
  (wall.repeat.set(1 / 2.4, 1 / BB_WALL_H), ribbon(fence, [[0, 0], [0, BB_WALL_H]], lam({ map: wall })));
  ribbon(fence, [[-0.05, BB_WALL_H - 0.16], [-0.05, BB_WALL_H + 0.05], [0.35, BB_WALL_H + 0.05]], lam({ color: '#f0a92c' }));
  const BLEACH = stairs(1, 2.6, 9), SHELL = [[8.74, 7.28], [8.74, 8.3], [9.1, 8.3], [9.1, 0]];
  for (const [a, b] of [[-45, -9], [13.5, 45]]) {
    const p = part(a, b), prof = [[1, 0], ...BLEACH, ...SHELL];
    (ribbon(p, BLEACH, teal), ribbon(p, SHELL, concrete()), cap(p, 0, prof), cap(p, p.length - 1, prof));
  }
  // 가운데: 타자가 공을 잘 보도록 어두운 벽, 전광판 아래는 낮은 외야석
  ribbon(part(-9, 0), [[0.6, 3.4], [2.6, 7.6], [9, 7.6], [9, 0]], lam({ color: '#16352c' }));
  const LOWB = stairs(1, 2.6, 4), LSH = [[4.44, 4.68], [4.44, 5.2], [4.8, 5.2], [4.8, 0]];
  (ribbon(part(0, 13.5), LOWB, teal), ribbon(part(0, 13.5), LSH, concrete()), cap(part(0, 13.5), 0, [[1, 0], ...LOWB, ...LSH]));
  // 외야석 뒤 낮은 건물(흰 벽에 어두운 창): 오른쪽은 전광판 옆, 왼쪽은 폴대 가까이
  const cols = tiled(canvasTex(256, 128, (g) => ((g.fillStyle = '#e4e2dc'), g.fillRect(0, 0, 256, 128), (g.fillStyle = '#39424e'), g.fillRect(28, 40, 200, 62), (g.fillStyle = '#ffffff30'), g.fillRect(28, 62, 200, 3))), 1);
  cols.repeat.set(1 / 7, 1 / 4);
  for (const [a, b] of [[-45, -22.5], [16.5, 39]]) {
    const p = part(a, b), prof = [[12, 0], [12, 11.4], [20, 11.4], [20, 0]];
    (ribbon(p, [[12, 7.4], [12, 11.4]], lam({ map: cols })), ribbon(p, [[11.2, 11.4], [11.2, 11.9], [20, 11.9], [20, 0]], white()), cap(p, 0, prof), cap(p, p.length - 1, prof));
  }

  // ── 내야석: 아래층은 폴대까지, 위층과 지붕은 파울라인 60m까지 ──
  const deck = [...bowl.slice(9, 25), ...bowl.slice(25, bowl.length - 9)], LOW = stairs(1.2, 1.4, 16), top = LOW[LOW.length - 1];
  ribbon(bowl, [[0, 0], [0, 1.25], [0.3, 1.25]], navy());
  ribbon(bowl, LOW, blue);
  ribbon(bowl, [top, [top[0], top[1] + 1.1], [top[0] + 0.4, top[1] + 1.1], [top[0] + 0.4, 0]], concrete());
  const hall = tiled(canvasTex(512, 128, (g) => {
    ((g.fillStyle = '#2b333f'), g.fillRect(0, 0, 512, 128), (g.fillStyle = '#d8d5cd'), [0, 1, 2, 3].forEach((i) => g.fillRect(i * 128, 0, 16, 128)), (g.fillStyle = '#ffe9b8'), [0, 1, 2, 3].forEach((i) => g.fillRect(i * 128 + 44, 14, 56, 7)));
  }), 1);
  hall.repeat.set(1 / 24, 1 / 4.2);
  const F = top[1] + 3.6, UPR = stairs(14.6, F + 1.6, 15), ut = UPR[UPR.length - 1], ROOF = [[16.4, ut[1] + 7], [ut[0] + 2, ut[1] + 4.4]];
  ribbon(deck, [[top[0] + 1.6, top[1]], [top[0] + 1.6, F]], lam({ map: hall }));
  ribbon(deck, [[top[0] + 1.6, F], [14.2, F], [14.2, F + 0.3]], concrete());
  ribbon(deck, [[14.2, F + 0.3], [14.2, F + 1.6]], glow({ map: band(60, 1.3, '#0c3f9c', ['베이스볼 전략 교실', 'PLAY BALL!', '페어플레이'], '#ffffff', 0.7) })); // 띠 전광판
  ribbon(deck, UPR, blue);
  ribbon(deck, [ut, [ut[0], ut[1] + 4.6]], white());
  ribbon(deck, [[ROOF[0][0], ROOF[0][1] - 0.9], ROOF[0], ROOF[1], [ROOF[1][0], 0]], white());
  ribbon(deck, [[ROOF[0][0], ROOF[0][1] - 0.9], [ROOF[1][0], ROOF[1][1] - 0.7]], lam({ color: '#aebccb' }));
  const ends = [[top[0] + 1.6, 0], [top[0] + 1.6, F], [14.2, F], [14.2, F + 1.6], ...UPR, [ut[0], ut[1] + 4.6], [ROOF[1][0], ROOF[1][1]], [ROOF[1][0], 0]];
  (cap(deck, 0, ends), cap(deck, deck.length - 1, ends));
  const truss = [];
  for (let i = 0; i < deck.length; i += 2)
    truss.push([out3(deck, i, ut[0], ut[1] + 0.4), out3(deck, i, 18.6, ROOF[0][1] - 0.9), 0.16], [out3(deck, i, ut[0], ut[1] + 4), out3(deck, i, 17, ROOF[0][1] - 0.7), 0.12], [out3(deck, i, 22.5, ut[1] + 2.7), out3(deck, i, 22.5, ut[1] + 5.4), 0.1]);
  rods(truss, steel());

  // ── 관중석 보호 그물: 높이는 파울 계산(sim.js)과 같음 ──
  const guard = bowl.filter((p) => bbNetH(...p) > 0), topH = (p) => bbNetH(...p), poles = [],
    mesh = tiled(canvasTex(64, 64, (g) => ((g.strokeStyle = '#10151c'), (g.lineWidth = 5), g.strokeRect(0, 0, 64, 64))), 0.42);
  ribbon(guard, [[0.1, 1.25], [0.1, topH]], new T.MeshBasicMaterial({ map: mesh, transparent: !0, opacity: 0.6, depthWrite: !1 }));
  guard.forEach((p, i) => {
    i && poles.push([out3(guard, i - 1, 0.1, topH(guard[i - 1])), out3(guard, i, 0.1, topH(p)), 0.035]); // 위쪽 줄
    (i % 4 === 0 || i === guard.length - 1) && poles.push([out3(guard, i, 0.15, 0.8), out3(guard, i, 0.15, topH(p) + 0.1), 0.08]);
  });
  rods(poles, lam({ color: '#39424e' }));

  // ── 폴대와 거리 표시 ──
  for (const s of [-1, 1]) (add(new T.CylinderGeometry(0.17, 0.17, 20, 8), lam({ color: '#f5b921' }), s * 69.4, 10, -69.4), (add(new T.PlaneGeometry(1.1, 14), lam({ color: '#f5b921', transparent: !0, opacity: 0.45, side: T.DoubleSide }), s * 68.9, 12.5, -69.9).rotation.y = (-s * Math.PI) / 4));
  // 담장 글자: 거리(노랑)와 응원 문구(흰색). 투수 바로 뒤(가운데)는 공이 잘 보이게 비움
  const YARD = ['98m', '114m', '120m'];
  for (const [phi, txt] of [[-42, '98m'], [-36, '페어플레이'], [-30, '준비운동 먼저'], [-22.5, '114m'], [-15, '베이스볼 전략 교실'], [-7.5, '5초 룰'], [-3, '120m'], [6, '함께 응원해요'], [15, '베이스볼 전략 교실'], [22.5, '114m'], [28.5, '안전 제일'], [36, '페어플레이'], [42, '98m']]) {
    const [x, y] = polar(phi, bbFence(phi) - 0.55), i = Math.round((phi + 45) / 1.5), [nx, ny] = normals(fence)[i], num = YARD.includes(txt), w = num ? 5 : txt.length * 1.45,
      m = add(new T.PlaneGeometry(w, 2), lam({ transparent: !0, map: canvasTex(Math.round(w * 64), 128, (g, cw) => ((g.font = num ? '900 104px Arial' : '900 88px "Malgun Gothic","Noto Sans KR",sans-serif'), (g.fillStyle = num ? '#ffd23f' : '#f4f7fb'), (g.textAlign = 'center'), g.fillText(txt, cw / 2, 100, cw - 8))) }), x, 1.55, -y);
    m.rotation.y = Math.atan2(-nx, ny);
  }

  // ── 조명탑: 흰 기둥 두 개에 등판 ──
  const lampTex = canvasTex(256, 128, (g) => {
      ((g.fillStyle = '#b9c2cc'), g.fillRect(0, 0, 256, 128));
      for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) ((g.fillStyle = '#6f7a86'), g.beginPath(), g.arc(13 + i * 25.5, 13 + j * 25.5, 11, 0, 7), g.fill(), (g.fillStyle = '#fffdf0'), g.beginPath(), g.arc(13 + i * 25.5, 13 + j * 25.5, 8, 0, 7), g.fill());
    }),
    lights = (w, h, x, y, z) => add(new T.BoxGeometry(w, h, 0.8), glow({ map: lampTex }), x, y, z).lookAt(0, 0, -40),
    posts = [];
  for (const [x, z] of [[-76, 34], [76, 34], [-112, -30], [112, -30], [-78, -128], [80, -126]]) {
    const l = Math.hypot(x, z + 40), ux = (-(z + 40) / l) * 3, uz = (x / l) * 3;
    (posts.push([[x + ux, 0, z + uz], [x + ux, 44, z + uz], 0.55], [[x - ux, 0, z - uz], [x - ux, 44, z - uz], 0.55]), lights(14, 6.4, x, 46, z));
  }
  rods(posts, white());

  // ── 외야 뒤의 숲과 먼 산 ──
  const hillH = (a) => 15 + 5 * Math.sin(a * 3 + 0.6) + 2.6 * Math.sin(a * 7 + 2) + 1.4 * Math.sin(a * 17), // 방위각(0 = 중견수 쪽)에 따른 산 높이
    ring = (rows, mat) => {
        const pos = [], uv = [], idx = [], n = 160, m = rows.length;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        rows.forEach(([r, h], j) => {
          (pos.push(Math.sin(a) * r, h(a), -Math.cos(a) * r), uv.push((i / n) * 150, r / 8));
          if (i && j) { const p = i * m + j; idx.push(p, p - 1, p - m, p - 1, p - m - 1, p - m); }
        });
      }
      const g = new T.BufferGeometry();
      (g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)), g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)), g.setIndex(idx), g.computeVertexNormals(), (mat.side = T.DoubleSide), scene.add(new T.Mesh(g, mat)));
    };
  // 잎 무늬: 빛을 받는 위쪽은 밝고 틈은 어두운 덩어리들
  const leaf = tiled(canvasTex(256, 256, (g) => {
    ((g.fillStyle = '#1f3a20'), g.fillRect(0, 0, 256, 256));
    for (let i = 0; i < 1500; i++) {
      const k = i / 1500, x = Math.random() * 256, y = Math.random() * 256, q = (3.5 + Math.random() * 8) * (1.25 - k * 0.7), c = 40 + k * 62 + Math.random() * 26;
      ((g.fillStyle = `rgb(${c * (0.62 + Math.random() * 0.28)},${c * 1.12},${c * 0.42})`), g.beginPath(), g.ellipse(x, y, q, q * 0.7, Math.random() * 3, 0, 7), g.fill());
    }
  }), 1);
  ring([[172, () => 0], [205, (a) => hillH(a) * 0.7], [235, hillH], [330, (a) => hillH(a) * 1.15]], lam({ map: leaf, color: '#a9b8a0' }));
  ring([[600, () => 0], [640, (a) => 50 + 12 * Math.sin(a * 5 + 1) + 6 * Math.sin(a * 13)]], glow({ color: '#8fb0bf', fog: !1 }));
  const crown = new T.IcosahedronGeometry(1, 1), cp = crown.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), k = 1 + 0.2 * Math.sin(x * 7 + y * 5) * Math.sin(z * 6 + y * 3); (cp.setXYZ(i, x * k, y * k, z * k), crown.attributes.normal.setXYZ(i, x, y, z)); }
  const trees = new T.InstancedMesh(crown, lam({ map: leaf }), 640), E = new T.Euler();
  for (let i = 0; i < trees.count; i++) {
    const a = i < 560 ? (Math.random() - 0.5) * 2.4 : Math.random() * Math.PI * 2, r = 175 + Math.random() * 63, h = hillH(a) * (r < 205 ? ((r - 172) / 33) * 0.7 : Math.min(1, 0.7 + ((r - 205) / 30) * 0.3)), w = 2.4 + Math.random() * 2.6;
    (trees.setMatrixAt(i, M.compose(new T.Vector3(Math.sin(a) * r, h + w * 0.4, -Math.cos(a) * r), Q.setFromEuler(E.set(Math.random() * 0.6, Math.random() * 6, 0)), new T.Vector3(w, w * (0.9 + Math.random() * 0.5), w))), trees.setColorAt(i, new T.Color().setHSL(0.24 + Math.random() * 0.09, 0.16 + Math.random() * 0.2, 0.72 + Math.random() * 0.24)));
  }
  scene.add(trees);

  // ── 하늘: 옅은 구름 ──
  const sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), glow({ side: T.BackSide, depthWrite: !1, fog: !1, map: canvasTex(1024, 512, (g) => {
    const w = 256, h = 64, im = g.createImageData(w, h), N = 64, grid = Array.from({ length: N * N }, Math.random), at = (x, y) => grid[((y % N + N) % N) * N + ((x % N + N) % N)],
      noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; },
      mix = (a, b, t) => a + (b - a) * t;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const t = y / h, e = (h - y) / 13 + 0.6; // t: 0 천정 → 1 지평선. 지평선에 가까울수록 구름이 납작하게
        let v = 0, amp = 0.5, fx = x / 16, fy = (t * t * 22) / 2.2;
        for (let o = 0; o < 4; o++) ((v += amp * noise(fx, fy + o * 7)), (amp /= 2), (fx *= 2), (fy *= 2));
        const c = Math.min(1, Math.max(0, (v - 0.44) * 3.6)) * Math.min(1, e / 1.1) * 0.9, k = 4 * (y * w + x), s = Math.pow(t, 1.7), lit = 214 + v * 60;
        ((im.data[k] = mix(mix(58, 190, s), lit, c)), (im.data[k + 1] = mix(mix(122, 219, s), lit + 3, c)), (im.data[k + 2] = mix(mix(196, 240, s), 252, c)), (im.data[k + 3] = 255));
      }
    const c2 = document.createElement('canvas');
    ((c2.width = w), (c2.height = h), c2.getContext('2d').putImageData(im, 0, 0), (g.imageSmoothingQuality = 'high'), g.drawImage(c2, 0, 0, 1024, 256), (g.fillStyle = '#c4dcea'), g.fillRect(0, 255, 1024, 257));
  }) }));
  ((sky.renderOrder = -100), (sky.rotation.y = 2.2), scene.add(sky));
  scene.fog = new T.Fog('#c9deea', 150, 1100);

  // ── 전광판: 팔각 파란 틀, 위·양옆 간판 ──
  const board = createBoard(), rig = new T.Group(), hang = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); (m.position.set(x, y, z), rig.add(m)); return m; },
    SW = 19.6, SH = (SW * 9) / 16, OCT = [[-9, -7.4], [9, -7.4], [13.2, -3.4], [13.2, 1.6], [4.4, 9.2], [-4.4, 9.2], [-13.2, 1.6], [-13.2, -3.4]],
    shape = (k) => new T.Shape(OCT.map(([x, y]) => new T.Vector2(x * k, y * k))),
    panel = tiled(canvasTex(64, 64, (g) => ((g.fillStyle = '#1b6fb0'), g.fillRect(0, 0, 64, 64), (g.fillStyle = '#155a92'), g.fillRect(0, 0, 64, 5), (g.fillStyle = '#2b83c6'), g.fillRect(0, 5, 64, 3))), 1),
    sign = (w, h, bg, a, b, color) => {
      const t = canvasTex(256, Math.round((256 * h) / w), (g, cw, ch) => ((g.fillStyle = '#e9edf2'), g.fillRect(0, 0, cw, ch), (g.fillStyle = bg), g.fillRect(9, 9, cw - 18, ch - 18), (g.fillStyle = color), (g.textAlign = 'center'), (g.font = '900 76px "Malgun Gothic","Noto Sans KR",sans-serif'), g.fillText(a, cw / 2, ch / 2 + (b ? -10 : 27), cw - 40), g.fillText(b, cw / 2, ch / 2 + 74, cw - 40)));
      return lam({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 });
    };
  (hang(new T.ExtrudeGeometry(shape(1), { depth: 1.4, bevelEnabled: !1 }), lam({ map: panel }), 0, 0, -1.5), hang(new T.ShapeGeometry(shape(1.025)), lam({ color: '#f2f5f8' }), 0, 0, -0.14).renderOrder = 1);
  hang(new T.ShapeGeometry(shape(1)), lam({ map: panel, polygonOffset: !0, polygonOffsetFactor: -2 }), 0, 0, -0.06);
  hang(new T.BoxGeometry(SW + 0.7, SH + 0.7, 0.5), lam({ color: '#0f1622' }), 0, 0.6, 0.1);
  hang(new T.PlaneGeometry(SW, SH), glow({ map: board.tex, fog: !1 }), 0, 0.6, 0.38);
  (hang(new T.PlaneGeometry(12, 1.5), lam({ transparent: !0, map: canvasTex(768, 96, (g) => ((g.fillStyle = '#fff'), (g.textAlign = 'center'), (g.font = '900 74px "Malgun Gothic","Noto Sans KR",sans-serif'), g.fillText('베이스볼 전략 교실', 384, 74, 740))) }), 0, -6.35, 0.1), hang(new T.BoxGeometry(6, 2.6, 0.8), sign(6, 2.6, '#22409a', '플레이 볼!', '', '#fff'), 0, 8, 0));
  (hang(new T.BoxGeometry(4.4, 4, 0.7), sign(4.4, 4, '#f7f8fa', '페어', '플레이', '#1b4f9c'), -14.9, 0.4, 0.1), hang(new T.BoxGeometry(4.4, 4, 0.7), sign(4.4, 4, '#0f7a55', '안전', '제일', '#fff'), 14.9, 0.4, 0.1));
  hang(new T.BoxGeometry(13, 3.4, 0.8), glow({ map: lampTex }), 0, 11.6, -0.4);
  // 간판 자리 = 베이스 (오른쪽 1루 · 위 2루 · 왼쪽 3루). 주자가 나가면 그 간판의 테두리가 빨갛게 켜짐: 라이온즈파크 방식
  const lamps = [[14.9, 0.4, 4.4, 4], [0, 8, 6, 2.6], [-14.9, 0.4, 4.4, 4]].map(([x, y, w, h]) =>
    hang(new T.PlaneGeometry(w + 3, h + 3), glow({ transparent: !0, depthWrite: !1, fog: !1, map: canvasTex(256, 256, (g) => {
      (g.scale(256 / (w + 3), 256 / (h + 3)), (g.shadowColor = '#ff1a1a'), (g.shadowBlur = 26), (g.lineWidth = 0.7));
      for (const c of ['#ff1a1a', '#ff1a1a', '#ff3b30']) ((g.strokeStyle = c), g.strokeRect(1.3, 1.3, w + 0.4, h + 0.4));
      g.clearRect(1.6, 1.6, w - 0.2, h - 0.2); // 빛은 테두리와 바깥쪽에만: 간판 글자는 그대로
    }) }), x, y, 0.5));
  for (const x of [-7.4, -2.5, 2.5, 7.4]) hang(new T.BoxGeometry(1, 3.6, 1), concrete(), x, -8.5, -1); // 바닥보다 아래로 내려가면 잔디 위로 비쳐 보임
  const [bx, by] = polar(3.6, 137.5); // 타석 화면에서 상황판과 점수 상자 사이에 간판 셋까지 다 보이는 자리와 크기
  (rig.position.set(bx, 9.2, -by), rig.scale.setScalar(0.78), rig.lookAt(0, 9.2, 0), scene.add(rig));
  return { update: (e) => (board.update(e), lamps.forEach((m, i) => (m.visible = !!e.baseStatus[i]))), lite: (on) => (trees.count = on ? 260 : 640) }; // lite: 느린 기기용 저화질
}
