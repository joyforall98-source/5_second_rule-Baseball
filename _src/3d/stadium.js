// ── 경기장: sim.js의 실제 치수(m)로 만든 3D 구장 ──
// 좌표: sim (x, y, 높이 h) → three (x, h, -y). 홈 = 원점, 중견수 = -z, 1루 = +x
import * as T from 'three';
/* global BB_BASES, BB_WALL_H, bbFence -- sim.js */

const rad = Math.PI / 180,
  polar = (phi, s) => [Math.sin(phi * rad) * s, Math.cos(phi * rad) * s],
  lam = (o) => new T.MeshLambertMaterial(o);
export const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas');
  ((c.width = w), (c.height = h), draw(c.getContext('2d'), w, h));
  const t = new T.CanvasTexture(c);
  ((t.colorSpace = T.SRGBColorSpace), (t.anisotropy = 8));
  return t;
};
// 파울라인에서 관중석 벽까지의 거리: 폴대 쪽은 좁고 홈 쪽은 넓음 [파울라인 위 거리, 벽까지 거리]
const OFF = [[0, 18], [20, 17.5], [50, 14.5], [75, 10], [90, 5], [98, 1]],
  foulOff = (s) => {
    for (let i = 1; i < OFF.length; i++)
      if (s <= OFF[i][0]) {
        const [a, p] = OFF[i - 1], [b, q] = OFF[i];
        return p + ((q - p) * (s - a)) / (b - a);
      }
    return 1;
  };
// 벽 바깥으로 나간 거리(m). 음수면 경기장 안
export function beyondWall(x, y) {
  const d = Math.hypot(x, y), phi = Math.atan2(x, y) / rad;
  if (Math.abs(phi) <= 45) return d - bbFence(phi);
  const along = (Math.abs(x) + y) * Math.SQRT1_2, side = (Math.abs(x) - y) * Math.SQRT1_2;
  return along > 0 ? side - foulOff(Math.min(98, along)) : d - 18;
}
// 관중석 경사면의 높이 (공이 관중석에 떨어지는 지점 계산용)
export const standH = (x, y, out) => (Math.abs(Math.atan2(x, y)) <= 45 * rad ? 3.2 : 1.2) + Math.min(16, out) * 0.5;

export function buildStadium(scene) {
  const fence = [], bowl = [];
  for (let a = -45; a <= 45; a += 1.5) fence.push(polar(a, bbFence(a)));
  const side = (s) => [(s + foulOff(s)) * Math.SQRT1_2, (s - foulOff(s)) * Math.SQRT1_2];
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
      prof.forEach(([o, h], j) => {
        j && (v += Math.hypot(o - prof[j - 1][0], h - prof[j - 1][1]));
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
    grassTex = tiled(canvasTex(512, 512, (g) => {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) ((g.fillStyle = ['#4f9f47', '#479540', '#5aab50', '#519f48'][i * 2 + j]), g.fillRect(i * 256, j * 256, 256, 256));
      speckle(g, 512, 512, 9000, ['#3f8a3a55', '#74bf6450', '#2f752f40'], 2);
    }), 11),
    dirtTex = tiled(canvasTex(256, 256, (g) => ((g.fillStyle = '#b77b4d'), g.fillRect(0, 0, 256, 256), speckle(g, 256, 256, 5000, ['#a56b4066', '#c98f6066', '#8f5a3440'], 2))), 5),
    grass = () => lam({ map: grassTex }),
    dirt = () => lam({ map: dirtTex }),
    chalk = () => lam({ color: '#f7f5ee' }),
    n = normals(outline);
  flat(new T.CircleGeometry(700, 48), lam({ color: '#5d8f58' }));
  poly(outline, dirt()); // 워닝트랙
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

  // ── 벽·관중석 ──
  ribbon(fence, [[0, 0], [0, BB_WALL_H]], lam({ color: '#23684f' }));
  ribbon(fence, [[-0.04, BB_WALL_H - 0.18], [-0.04, BB_WALL_H + 0.04], [0.4, BB_WALL_H + 0.04]], lam({ color: '#f2c230' }));
  ribbon(bowl, [[0, 0], [0, 1.2], [0.3, 1.2]], lam({ color: '#234a7a' }));
  const crowdTex = tiled(canvasTex(1024, 512, (g) => {
      const wear = ['#e8e4da', '#d9583b', '#2f6fb0', '#f0b93a', '#4a9a68', '#33415c', '#c8cdd6', '#e78a4e'], skin = ['#f0c9a4', '#e0b088', '#c98f66'];
      for (let r = 0; r < 10; r++) {
        const y = r * 51.2;
        ((g.fillStyle = '#5b6b82'), g.fillRect(0, y, 1024, 52), (g.fillStyle = '#2f5f96'), g.fillRect(0, y + 14, 1024, 24));
        for (let i = 0; i < 32; i++) {
          if (Math.random() < 0.24) continue;
          const x = i * 32 + 16 + Math.random() * 6 - 3;
          ((g.fillStyle = wear[(Math.random() * 8) | 0]), g.fillRect(x - 10, y + 14, 20, 26));
          ((g.fillStyle = skin[(Math.random() * 3) | 0]), g.beginPath(), g.arc(x, y + 9, 7.5, 0, 7), g.fill());
          ((g.fillStyle = Math.random() < 0.35 ? wear[(Math.random() * 8) | 0] : '#2b2320'), g.beginPath(), g.arc(x, y + 7, 7.5, Math.PI, 0), g.fill());
        }
      }
    }), 1),
    crowd = () => {
      const t = crowdTex.clone();
      (t.repeat.set(1 / 18, 1 / 9), (t.needsUpdate = !0));
      return lam({ map: t });
    },
    steel = () => lam({ color: '#cfd6df' }),
    wallC = () => lam({ color: '#8a94a3' });
  ribbon(bowl, [[1.2, 1.4], [16, 8.8]], crowd());
  ribbon(bowl, [[16, 8.8], [16, 11.6], [14.4, 11.6], [14.4, 12.8]], wallC());
  ribbon(bowl, [[14.6, 12.6], [28, 21.5]], crowd());
  ribbon(bowl, [[28, 21.5], [28, 27]], wallC());
  ribbon(bowl, [[17, 27.6], [29, 26.6]], steel());
  ribbon(bowl, [[17, 26.9], [17, 27.6]], lam({ color: '#234a7a' }));
  const part = (a, b) => fence.filter((_, i) => i * 1.5 - 45 >= a && i * 1.5 - 45 <= b);
  for (const [a, b] of [[-45, -10], [10, 45]]) {
    ribbon(part(a, b), [[1, 3.4], [15, 10.4]], crowd());
    ribbon(part(a, b), [[15, 10.4], [15, 11.8], [15.4, 11.8], [15.4, 0]], wallC());
  }
  ribbon(part(-10.5, 10.5), [[1, 3.4], [2.4, 9.5], [8, 9.5], [8, 0]], lam({ color: '#1d4a33' })); // 백스크린
  for (const s of [-1, 1]) add(new T.CylinderGeometry(0.16, 0.16, 15, 8), lam({ color: '#f2c230' }), s * 69.4, 7.5, -69.4);
  for (const [phi, txt] of [[-41, '98m'], [-23, '114m'], [0, '120m'], [23, '114m'], [41, '98m']]) {
    const [x, y] = polar(phi, bbFence(phi) - 0.3), i = Math.round((phi + 45) / 1.5), [nx, ny] = normals(fence)[i],
      m = add(new T.PlaneGeometry(5, 2), new T.MeshLambertMaterial({ transparent: !0, map: canvasTex(320, 128, (g) => ((g.font = '900 100px Arial'), (g.fillStyle = '#fff'), (g.textAlign = 'center'), g.fillText(txt, 160, 100))) }), x, 1.8, -y);
    m.rotation.y = Math.atan2(-nx, ny);
  }

  // ── 조명탑·먼 산·하늘 ──
  for (const [x, z] of [[-62, 26], [62, 26], [-104, -46], [104, -46], [-70, -128], [70, -128]]) {
    add(new T.CylinderGeometry(0.5, 0.9, 44, 8), steel(), x, 22, z);
    add(new T.BoxGeometry(11, 6, 0.8), new T.MeshBasicMaterial({ map: canvasTex(176, 96, (g) => {
      ((g.fillStyle = '#5c6675'), g.fillRect(0, 0, 176, 96), (g.fillStyle = '#fffbe6'));
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) (g.beginPath(), g.arc(16 + i * 24, 12 + j * 24, 8, 0, 7), g.fill());
    }) }), x, 46, z).lookAt(0, 0, -40);
  }
  const hills = (r, base, amp, seed, color) => {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2, h = base + amp * (Math.sin(a * 5 + seed) + 0.6 * Math.sin(a * 11 + seed * 2) + 0.3 * Math.sin(a * 23 + seed));
      pts.push([a, Math.max(6, h)]);
    }
    const pos = [], idx = [];
    pts.forEach(([a, h], i) => {
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, h, Math.cos(a) * r);
      i && idx.push(i * 2, i * 2 - 2, i * 2 + 1, i * 2 + 1, i * 2 - 2, i * 2 - 1);
    });
    const g = new T.BufferGeometry();
    (g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)), g.setIndex(idx));
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ color, side: T.DoubleSide })));
  };
  hills(620, 62, 17, 1, '#8fb4c4');
  hills(520, 40, 11, 4, '#6c9c8c');
  const sky = new T.Mesh(
    new T.SphereGeometry(900, 24, 16),
    new T.MeshBasicMaterial({ side: T.BackSide, depthWrite: !1, map: canvasTex(16, 512, (g) => {
      const q = g.createLinearGradient(0, 0, 0, 512);
      (q.addColorStop(0, '#2f7fc9'), q.addColorStop(0.36, '#6fb2e3'), q.addColorStop(0.5, '#d6ecf5'), q.addColorStop(1, '#d6ecf5'));
      ((g.fillStyle = q), g.fillRect(0, 0, 16, 512));
    }) }),
  );
  ((sky.renderOrder = -100), scene.add(sky));

  // 구장 밖 나무
  const trees = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), lam({ flatShading: !0 }), 420), M = new T.Matrix4();
  for (let i = 0; i < trees.count; i++) {
    const a = Math.random() * Math.PI * 2, r = 205 + Math.random() * 250, s = 5 + Math.random() * 6;
    (trees.setMatrixAt(i, M.makeScale(s, s * 1.25, s).setPosition(Math.sin(a) * r, s * 1.26, Math.cos(a) * r - 40)), trees.setColorAt(i, new T.Color(['#3f7d43', '#4c8c48', '#5a9a50', '#376f45'][i % 4])));
  }
  scene.add(trees);

  // ── 전광판 ──
  const bw = 1024, bh = 236, bc = document.createElement('canvas');
  ((bc.width = bw), (bc.height = bh));
  const btex = new T.CanvasTexture(bc);
  btex.colorSpace = T.SRGBColorSpace;
  add(new T.BoxGeometry(29, 7.2, 1), lam({ color: '#1b2536' }), 0, 13.2, -133);
  add(new T.PlaneGeometry(28.2, 6.5), new T.MeshBasicMaterial({ map: btex }), 0, 13.2, -132.4);
  for (const x of [-11, 11]) add(new T.BoxGeometry(1, 10, 1), wallC(), x, 5, -133);
  return {
    board(a, b) {
      const g = bc.getContext('2d');
      ((g.fillStyle = '#0d1626'), g.fillRect(0, 0, bw, bh), (g.textAlign = 'center'));
      ((g.fillStyle = '#ffd23f'), (g.font = '900 96px "Malgun Gothic",sans-serif'), g.fillText(a, bw / 2, 108, bw - 50));
      ((g.fillStyle = '#fff'), (g.font = '700 70px "Malgun Gothic",sans-serif'), g.fillText(b, bw / 2, 206, bw - 50));
      btex.needsUpdate = !0;
    },
  };
}
