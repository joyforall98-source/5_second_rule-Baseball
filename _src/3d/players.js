// ── 선수: rig.js의 3D 뼈대(관절 위치)에 입체 몸을 입힘 ──
// 모든 선수의 같은 부위를 한 번에 그려(InstancedMesh) 선수가 늘어도 그리기 횟수는 그대로
import * as T from 'three';
/* global BB_RIG -- rig.js */
import { canvasTex } from './stadium.js';
import { hairOf, noOf, skinOf } from './portrait.js';

const { L, add, sub, mul, blend, solve } = BB_RIG,
  MAX = 16; // 동시에 그리는 최대 인원

// 팀 유니폼: [선공(원정), 후공(홈)]
export const KITS = [
  { i: 0, jersey: '#c9ced8', pants: '#bfc5d0', trim: '#a5302a', cap: '#a5302a', skin: '#d9a57c', shoe: '#1a1a1f' },
  { i: 1, jersey: '#f6f7fa', pants: '#eceef3', trim: '#1f3f7a', cap: '#1f3f7a', skin: '#e3b48d', shoe: '#1a1a1f' },
];

// 선수 한 명의 차림: id = 팀×13 + (타순-1) 또는 투수 9~12 (전광판 그림과 같은 사람)
const men = {};
export const manOf = (id) => (men[id] ||= { ...KITS[+(id > 12)], id, skin: skinOf(id), hair: hairOf(id) });

// ── 야수·주자 자세 (rig.js 포즈와 같은 형식. f 앞, u 위, s 오른쪽. f*** = 글러브 낀 왼쪽, b*** = 오른쪽) ──
export const READY = { hipYaw: 90, torsoYaw: 90, lean: 30, pel: L(-0.12, 0.78, 0), ff: L(0.02, 0, -0.27), bf: L(-0.02, 0, 0.27), handF: L(0.36, 0.72, -0.14), handB: L(0.34, 0.72, 0.14) },
  STAND = { hipYaw: 90, torsoYaw: 90, lean: 5, pel: L(0, 0.96, 0), ff: L(0.02, 0, -0.14), bf: L(-0.02, 0, 0.14), handF: L(0.24, 1.12, -0.12), handB: L(0.24, 1.14, 0.04) },
  CROUCH = { hipYaw: 90, torsoYaw: 90, lean: 16, pel: L(-0.12, 0.36, 0), ff: L(0.06, 0, -0.26), bf: L(0.02, 0, 0.26), handF: L(0.42, 0.62, -0.05), handB: L(0.1, 0.4, 0.26) },
  runPose = (ph) => {
    const s = Math.sin(ph), c = Math.cos(ph);
    return {
      hipYaw: 90 - 13 * s, torsoYaw: 90 + 16 * s, lean: 15, pel: L(0, 0.9 + 0.04 * Math.abs(c), 0),
      ff: L(0.46 * s - 0.06, 0.36 * Math.max(0, c), -0.07), bf: L(-0.46 * s - 0.06, 0.36 * Math.max(0, -c), 0.07),
      handF: L(0.12 - 0.32 * s, 1.1 - 0.14 * s, -0.24), handB: L(0.12 + 0.32 * s, 1.1 + 0.14 * s, 0.24),
    };
  };
// 투수 자세에서 던지는 부분만 떼어, 제자리에서 던지는 야수 동작으로 (몸을 0.5m 뒤로 옮김)
const back = (p) => {
  const o = { ...p };
  for (const k of ['pel', 'ff', 'bf', 'handF', 'handB']) o[k] = add(p[k], L(-0.5, 0, 0));
  return o;
};
export const COCK = back(BB_RIG.PIT.cock), RELEASE = back(BB_RIG.PIT.release), FOLLOW = { ...back(BB_RIG.PIT.follow), lean: 30, pel: L(0.15, 0.84, 0), bf: L(-0.35, 0.12, 0.12) };
// 슬라이딩: 엉덩이를 낮추고 앞발을 베이스로 뻗음
export const SLIDE = { hipYaw: 90, torsoYaw: 90, lean: -48, pel: L(0, 0.24, 0), ff: L(0.86, 0.06, -0.06), bf: L(0.34, 0.02, 0.2), handF: L(-0.42, 0.62, -0.34), handB: L(-0.4, 0.5, 0.34) };

const TORSO = new T.LatheGeometry([[0, -0.05], [0.13, -0.04], [0.156, 0.03], [0.152, 0.16], [0.176, 0.3], [0.2, 0.41], [0.188, 0.48], [0.12, 0.535], [0.07, 0.56], [0, 0.565]].map(([r, y]) => new T.Vector2(r, y)), 22).scale(1, 1, 0.74);

export function createCrew(scene) {
  const inst = (geo, per) => {
      const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), MAX * per);
      ((m.castShadow = !0), (m.frustumCulled = !1), (m.count = 0));
      m.setColorAt(0, new T.Color()); // 색 버퍼 만들기
      scene.add(m);
      return m;
    },
    lathe = (pts, n = 16) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n),
    limb = inst(lathe([[0.9, -0.5], [1.04, -0.22], [0.99, 0.08], [0.82, 0.5]], 11), 30), // 살짝 부푼 팔다리
    ball = inst(new T.SphereGeometry(1, 14, 10), 32),
    // 유니폼: 단추 줄, 등 이음선, 주름. 무늬의 좌우 끝이 가슴 한가운데
    torsos = KITS.map((kit) => {
      const m = inst(TORSO, 1), W = 1024;
      ((m.material.map = canvasTex(W, 512, (g) => {
        const line = (d, c, w) => ((g.strokeStyle = c), (g.lineWidth = w), g.stroke(new Path2D(d)));
        ((g.fillStyle = kit.jersey), g.fillRect(0, 0, W, 512), (g.filter = 'blur(10px)'));
        for (const [x, k] of [[150, 1], [300, -1], [420, 1], [604, -1], [724, 1], [874, -1]]) line(`M${x} 170q${k * 40} 90 ${k * 6} 210M${x + 40} 400q${-k * 50} -40 ${-k * 70} -120`, '#56617a22', 22);
        for (const x of [215, 809]) line(`M${x} 90q26 130 0 330`, '#46506a30', 30); // 겨드랑이 아래 그늘
        g.filter = 'none';
        line('M256 60L300 190Q512 235 724 190L768 60', '#7d879c70', 3); // 등 어깨 이음선
        for (const x of [0, W]) {
          (line(`M${x - 13} 0V512M${x + 13} 0V512`, kit.trim, 5), (g.fillStyle = '#8d97a8'));
          for (let y = 150; y < 440; y += 62) (g.beginPath(), g.ellipse(x, y, 6, 4, 0, 0, 7), g.fill());
        }
      })), (m.castShadow = !0));
      return m;
    }),
    // 얼굴(눈·눈썹·입)은 머리 앞쪽에 덧붙임
    face = inst(new T.SphereGeometry(1.012, 12, 8, Math.PI / 2 - 0.85, 1.7, 1.4, 1.15), 1),
    cap = inst(new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), 1),
    brim = inst(new T.CylinderGeometry(1, 1, 0.12, 16), 1),
    meshes = [limb, ball, ...torsos, face, cap, brim],
    // 배트: 손잡이 끝(y=0) → 배럴 끝(y=0.96)
    bat = new T.Mesh(lathe([[0, 0], [0.026, 0], [0.026, 0.02], [0.013, 0.05], [0.014, 0.35], [0.03, 0.68], [0.034, 0.9], [0.028, 0.95], [0, 0.96]], 12), new T.MeshLambertMaterial({ color: '#d59a57' })),
    // 번호판: 26명의 번호를 한 장에 그려 두고 선수마다 자기 칸을 씀 (가슴·등·모자)
    cell = new T.InstancedBufferAttribute(new Float32Array(MAX * 8), 2),
    digits = new T.InstancedMesh(new T.PlaneGeometry(1, 1).setAttribute('cell', cell), new T.MeshLambertMaterial({ transparent: !0, alphaTest: 0.3, depthWrite: !1, map: canvasTex(1024, 1024, (g) => {
      ((g.font = '900 104px Arial'), (g.textAlign = 'center'), (g.lineJoin = 'round'), (g.lineWidth = 13));
      for (let i = 0; i < 52; i++) {
        const cap = i > 25, x = (i % 8) * 128 + 64, y = (i >> 3) * 128 + 102, c = KITS[+(i % 26 > 12)].trim; // 뒤 26칸은 모자용 흰 글씨
        ((g.strokeStyle = cap ? c : '#ffffff'), g.strokeText(noOf(i % 26), x, y, 116), (g.fillStyle = cap ? '#ffffff' : c), g.fillText(noOf(i % 26), x, y, 116));
      }
    }) }), MAX * 4),
    blob = new T.InstancedMesh(new T.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0a1a08', transparent: !0, opacity: 0.3, depthWrite: !1 }), MAX);
  ((face.castShadow = !1), (face.material.alphaTest = 0.45), (face.material.map = canvasTex(256, 192, (g) => {
    for (const s of [-1, 1]) {
      const x = 128 + s * 44, el = (dx, y, rx, ry, c) => ((g.fillStyle = c), g.beginPath(), g.ellipse(x + dx, y, rx, ry, 0, 0, 7), g.fill());
      (el(0, 62, 23, 13, '#1c1310'), el(0, 65, 20, 11, '#ffffff'), el(0, 64, 10, 11, '#3b2417'), el(3, 60, 3, 3, '#ffffff'));
      ((g.strokeStyle = '#2a1c15'), (g.lineWidth = 9), (g.lineCap = 'round'), g.beginPath(), g.moveTo(x - s * 22, 40), g.quadraticCurveTo(x, 28, x + s * 24, 36), g.stroke());
    }
    ((g.strokeStyle = '#8a3f36'), (g.lineWidth = 8), g.beginPath(), g.moveTo(102, 148), g.quadraticCurveTo(128, 158, 154, 148), g.stroke());
  })), (cap.material = new T.MeshPhongMaterial({ specular: '#4a4a4a', shininess: 45 })));
  digits.material.onBeforeCompile = (sh) => (sh.vertexShader = sh.vertexShader.replace('void main', 'attribute vec2 cell;\nvoid main').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vec2(uv.x, uv.y - 1.0) + cell) / 8.0;'));
  ((digits.frustumCulled = !1), (digits.count = 0));
  ((bat.castShadow = !0), (blob.frustumCulled = !1), (blob.count = 0), scene.add(bat, digits, blob));

  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), D = new T.Vector3(), Y = new T.Vector3(0, 1, 0), C = new T.Color(),
    X1 = new T.Vector3(), Y1 = new T.Vector3(), Z1 = new T.Vector3(),
    cols = {}, col = (hex) => (cols[hex] ||= new T.Color(hex)),
    put = (m, hex) => (m.setMatrixAt(m.count, M), m.setColorAt(m.count++, col(hex))),
    bone = (a, b, r, hex) => {
      const len = D.subVectors(b, a).length() || 1e-3;
      (Q.setFromUnitVectors(Y, D.divideScalar(len)), P.addVectors(a, b).multiplyScalar(0.5), M.compose(P, Q, S.set(r, len, r)), put(limb, hex));
    },
    orb = (p, r, hex, sy = 1, sz = 1) => (M.compose(p, Q.identity(), S.set(r, r * sy, r * sz)), put(ball, hex)),
    mid = (a, b, t) => new T.Vector3().lerpVectors(a, b, t),
    // 앞 방향(fwd)과 위 방향(up)으로 회전 행렬을 만들어 그 자리에 놓음
    frame = (pos, up, fwd, sx, sy, sz) => {
      (Y1.copy(up).normalize(), X1.crossVectors(Y1, fwd).normalize(), Z1.crossVectors(X1, Y1));
      return M.makeBasis(X1, Y1, Z1).scale(S.set(sx, sy, sz)).setPosition(pos);
    };

  // 번호판 하나: 자리, 위쪽, 바라보는 쪽, 크기, 칸
  const plate = (pos, up, fwd, size, i) => (cell.setXY(digits.count, i % 8, 8 - (i >> 3)), digits.setMatrixAt(digits.count++, frame(pos, up, fwd, size, size, 1)));
  return {
    bat,
    begin: () => (meshes.forEach((m) => (m.count = 0)), (digits.count = 0), (blob.count = 0)),
    end: () => ((digits.instanceMatrix.needsUpdate = cell.needsUpdate = !0), meshes.forEach((m) => ((m.instanceMatrix.needsUpdate = !0), (m.instanceColor.needsUpdate = !0))), (blob.instanceMatrix.needsUpdate = !0)),
    // 저화질: 실시간 그림자 대신 발밑 동그란 그림자
    blobs: (on) => (blob.visible = on),
    // J: solve()가 만든 관절, o: { x, y, z, dx, dz(앞 방향), flip(좌타), look } → 세계 좌표 관절
    draw(J, o, kit, glove) {
      const m = o.flip ? -1 : 1, rx = -o.dz * m, rz = o.dx * m, W = {},
        w = (v) => new T.Vector3(o.x + o.dx * v.f + rx * v.s, (o.y || 0) + v.u, o.z + o.dz * v.f + rz * v.s),
        dir = (v) => new T.Vector3(o.dx * v.f + rx * v.s, v.u, o.dz * v.f + rz * v.s);
      for (const k in J) k.startsWith('chest') || (W[k] = w(J[k]));
      const chest = dir(J.chestT), hipF = dir(J.chestH), up = new T.Vector3().subVectors(W.neck, W.pel);
      const side = new T.Vector3().crossVectors(up, chest).normalize(), stripe = '#ffffff';
      for (const s of ['f', 'b']) {
        const hip = W[s + 'Hip'], kn = W[s + 'Knee'], an = W[s + 'Ank'], el = W[s + 'Elb'], sh = W[s + 'Sh'], hd = W[s + 'Hand'], cuff = mid(kn, an, 0.6), cut = mid(sh, el, 0.55),
          // 바깥쪽 = 몸 가운데에서 그 다리·팔 쪽
          out = side.clone().multiplyScalar(Math.sign(D.subVectors(hip, W.pel).dot(side)) || 1), off = (p, k) => p.clone().addScaledVector(out, k);
        (orb(hip, 0.096, kit.pants), bone(hip, kn, 0.098, kit.pants), orb(kn, 0.08, kit.pants), bone(kn, cuff, 0.08, kit.pants));
        (bone(off(hip, 0.093), off(kn, 0.074), 0.017, kit.trim), bone(off(kn, 0.074), off(cuff, 0.064), 0.016, kit.trim)); // 바지 옆줄
        (bone(cuff, an, 0.062, kit.trim), bone(mid(cuff, an, 0.2), mid(cuff, an, 0.38), 0.066, stripe));
        const toe = W[s + 'Toe'], ft = mid(an, toe, 0.36);
        (ft.setY(ft.y - 0.035), D.subVectors(toe, an).setY(0), frame(ft, Y, D, 0.055, 0.05, 0.145), put(ball, kit.shoe), frame(ft.setY(ft.y - 0.032), Y, D, 0.058, 0.02, 0.15), put(ball, '#d9dce2')); // 신발과 밑창
        (orb(sh, 0.078, kit.jersey), bone(mid(W.pel, W.neck, 0.8), sh, 0.094, kit.jersey), bone(sh, cut, 0.08, kit.jersey), bone(mid(sh, cut, 0.86), mid(sh, cut, 1.02), 0.081, kit.trim));
        const bare = o.bat || o.helmet ? kit.skin : kit.trim, wr = mid(el, hd, 0.74); // 타자·주자는 맨팔에 손목 보호대, 수비는 긴 속옷
        (bone(cut, el, 0.056, bare), orb(el, 0.047, bare), bone(el, hd, 0.046, bare), bone(wr, hd, 0.045, o.bat ? '#2a2f3a' : kit.trim));
        if (glove && s === 'f') {
          // 글러브: 손바닥, 손가락 넷, 엄지, 그물
          const g0 = '#8a4f22', dirv = D.subVectors(hd, el).normalize().clone(), across = new T.Vector3().crossVectors(dirv, Y).normalize(), tip = (k, l) => hd.clone().addScaledVector(dirv, l).addScaledVector(across, k);
          (orb(hd, 0.085, g0, 1.1, 0.9), orb(tip(0, 0.05), 0.062, '#5f3415'));
          for (const [k, l] of [[-0.075, 0.13], [-0.03, 0.17], [0.015, 0.175], [0.095, 0.11]]) bone(tip(k * 0.7, 0.02), tip(k, l), 0.03, g0);
          bone(tip(0.045, 0.07), tip(0.055, 0.15), 0.034, '#6d3d1a');
        } else (orb(hd, 0.05, o.bat ? '#2a2f3a' : kit.skin), orb(mid(el, hd, 1.12), 0.036, o.bat ? '#2a2f3a' : kit.skin));
        if (o.gear) (bone(mid(kn, an, -0.05).addScaledVector(hipF, 0.03), mid(kn, an, 0.92).addScaledVector(hipF, 0.03), 0.082, kit.trim), orb(kn.clone().addScaledVector(hipF, 0.035), 0.088, kit.trim)); // 포수 정강이 보호대
      }
      (frame(W.pel, up, hipF, 0.176, 0.12, 0.138), put(ball, kit.pants));
      (frame(W.pel, up, chest, 1, 1, 1), put(torsos[kit.i], '#ffffff'));
      (frame(mid(W.pel, W.neck, 0.15), up, chest, 0.166, 0.042, 0.126), put(limb, '#23262e'), frame(mid(W.pel, W.neck, 0.15).addScaledVector(chest, 0.12), up, chest, 0.026, 0.018, 0.012), put(ball, '#d6c489')); // 허리띠와 버클
      if (o.gear) (frame(mid(W.pel, W.neck, 0.56).addScaledVector(chest, 0.075), up, chest, 0.168, 0.25, 0.085), put(ball, kit.trim));
      // 가슴 앞쪽은 척추에 수직으로 (몸을 숙여도 번호가 몸에 묻히지 않게)
      const front = new T.Vector3().crossVectors(side, up).normalize(), back = front.clone().negate(), body = (k, d) => mid(W.pel, W.neck, k).addScaledVector(front, d);
      kit.id != null && !o.gear && plate(body(0.67, 0.158).addScaledVector(side, 0.07), up, front, 0.135, kit.id);
      kit.id != null && plate(body(0.6, -0.153), up, back, 0.28, kit.id);
      // 머리: 보는 방향(look)으로 얼굴·챙. ex = 왼쪽 귀 쪽
      const look = o.look || new T.Vector3(o.dx, 0, o.dz), h = W.head, ex = new T.Vector3().crossVectors(Y, look).normalize(), at = (a, b, c) => h.clone().addScaledVector(look, a).addScaledVector(ex, b).setY(h.y + a * look.y + c);
      ((h.y -= 0.02), bone(mid(W.neck, h, -0.2), h, 0.066, kit.skin), bone(mid(W.neck, h, -0.24), mid(W.neck, h, 0.02), 0.078, kit.trim)); // 목과 옷깃
      (frame(h, Y, look, 0.134, 0.156, 0.146), put(ball, kit.skin), put(face, '#ffffff'), orb(at(-0.026, 0, 0.004), 0.143, kit.hair || '#2c211c', 1.02), orb(at(0.147, 0, -0.058), 0.02, kit.skin, 1.2));
      for (const e of [-1, 1]) orb(at(-0.005, e * 0.137, -0.022), 0.026, kit.skin, 1.35);
      (frame(at(0, 0, 0.04), Y, look, 0.164, o.helmet ? 0.17 : 0.148, 0.17), put(cap, kit.cap));
      (frame(at(0.125, 0, 0.05), Y, look, 0.115, 0.14, 0.12), put(brim, kit.cap));
      if (kit.id != null) for (const e of o.helmet ? [1, -1] : [1]) plate(at(e > 0 ? 0.152 : -0.17, 0, e > 0 ? 0.135 : 0.1), D.copy(Y).addScaledVector(look, e * -0.55).clone(), look.clone().multiplyScalar(e), 0.085, 26 + kit.id); // 모자·헬멧 번호
      if (o.helmet) (frame(at(0.005, o.flip ? -0.142 : 0.142, -0.035), Y, look, 0.03, 0.095, 0.075), put(ball, kit.cap)); // 투수 쪽 귀 덮개
      else orb(at(-0.005, 0, 0.187), 0.014, kit.cap);
      if (o.gear) {
        // 포수 마스크: 테두리와 가로 살
        for (const [y, w] of [[0.045, 0.1], [-0.02, 0.115], [-0.08, 0.1], [-0.125, 0.06]]) bone(at(0.17, -w, y), at(0.17, w, y), 0.011, '#c9ced8');
        for (const e of [-1, 1]) (bone(at(0.168, e * 0.1, 0.06), at(0.165, e * 0.085, -0.12), 0.016, kit.trim), bone(at(0.17, e * 0.035, 0.05), at(0.17, e * 0.03, -0.12), 0.009, '#c9ced8'));
        orb(at(0.1, 0, -0.14), 0.07, kit.trim, 0.7);
      }
      (M.makeTranslation(W.pel.x, 0.02 + (o.y || 0), W.pel.z), blob.setMatrixAt(blob.count++, M));
      if (W.tip) (bat.position.copy(W.knob), bat.quaternion.setFromUnitVectors(Y, D.subVectors(W.tip, W.knob).normalize()));
      return W;
    },
  };
}

// 관절 두 벌 사이를 섞음 (배트를 쥔 자세 → 달리는 자세처럼 포즈 형식이 다를 때)
export const mixJoints = (a, b, t) => {
  const o = {};
  for (const k in b) o[k] = a[k] ? add(mul(a[k], 1 - t), mul(b[k], t)) : b[k];
  return o;
};
export { solve, blend, L, add, sub, mul };
