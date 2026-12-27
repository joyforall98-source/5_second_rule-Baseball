// ── 선수: rig.js의 3D 뼈대(관절 위치)에 입체 몸을 입힘 ──
// 모든 선수의 같은 부위를 한 번에 그려(InstancedMesh) 선수가 늘어도 그리기 횟수는 그대로
import * as T from 'three';
/* global BB_RIG -- rig.js */
import { canvasTex } from './stadium.js';

const { L, add, sub, mul, blend, solve } = BB_RIG,
  MAX = 16; // 동시에 그리는 최대 인원

// 팀 유니폼: [선공(원정), 후공(홈)]
export const KITS = [
  { jersey: '#c9ced8', pants: '#bfc5d0', trim: '#a5302a', cap: '#a5302a', skin: '#d9a57c', shoe: '#1a1a1f' },
  { jersey: '#f6f7fa', pants: '#eceef3', trim: '#1f3f7a', cap: '#1f3f7a', skin: '#e3b48d', shoe: '#1a1a1f' },
];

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

export function createCrew(scene) {
  const inst = (geo, per) => {
      const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), MAX * per);
      ((m.castShadow = !0), (m.frustumCulled = !1), (m.count = 0));
      m.setColorAt(0, new T.Color()); // 색 버퍼 만들기
      scene.add(m);
      return m;
    },
    limb = inst(new T.CylinderGeometry(0.8, 1, 1, 10), 14),
    ball = inst(new T.SphereGeometry(1, 14, 10), 18),
    lathe = (pts, n = 16) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n),
    torso = inst(lathe([[0, -0.05], [0.13, -0.04], [0.156, 0.03], [0.152, 0.16], [0.176, 0.3], [0.2, 0.41], [0.188, 0.48], [0.12, 0.535], [0.07, 0.56], [0, 0.565]]).scale(1, 1, 0.72), 1),
    cap = inst(new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), 1),
    brim = inst(new T.CylinderGeometry(1, 1, 0.12, 16), 1),
    meshes = [limb, ball, torso, cap, brim],
    // 배트: 손잡이 끝(y=0) → 배럴 끝(y=0.96)
    bat = new T.Mesh(lathe([[0, 0], [0.026, 0], [0.026, 0.02], [0.013, 0.05], [0.014, 0.35], [0.03, 0.68], [0.034, 0.9], [0.028, 0.95], [0, 0.96]], 12), new T.MeshLambertMaterial({ color: '#d59a57' })),
    num = new T.Mesh(new T.PlaneGeometry(0.24, 0.24), new T.MeshLambertMaterial({ transparent: !0 })),
    blob = new T.InstancedMesh(new T.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#0a1a08', transparent: !0, opacity: 0.3, depthWrite: !1 }), MAX);
  ((bat.castShadow = !0), (blob.frustumCulled = !1), (blob.count = 0), scene.add(bat, num, blob));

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

  return {
    bat, num,
    begin: () => (meshes.forEach((m) => (m.count = 0)), (blob.count = 0)),
    end: () => meshes.forEach((m) => ((m.instanceMatrix.needsUpdate = !0), (m.instanceColor.needsUpdate = !0))) || (blob.instanceMatrix.needsUpdate = !0),
    // 저화질: 실시간 그림자 대신 발밑 동그란 그림자
    blobs: (on) => (blob.visible = on),
    // J: solve()가 만든 관절, o: { x, y, z, dx, dz(앞 방향), flip(좌타), look } → 세계 좌표 관절
    draw(J, o, kit, glove) {
      const m = o.flip ? -1 : 1, rx = -o.dz * m, rz = o.dx * m, W = {},
        w = (v) => new T.Vector3(o.x + o.dx * v.f + rx * v.s, (o.y || 0) + v.u, o.z + o.dz * v.f + rz * v.s),
        dir = (v) => new T.Vector3(o.dx * v.f + rx * v.s, v.u, o.dz * v.f + rz * v.s);
      for (const k in J) k.startsWith('chest') || (W[k] = w(J[k]));
      const chest = dir(J.chestT), hipF = dir(J.chestH), up = new T.Vector3().subVectors(W.neck, W.pel);
      for (const s of ['f', 'b']) {
        const kn = W[s + 'Knee'], an = W[s + 'Ank'], el = W[s + 'Elb'], sh = W[s + 'Sh'], hd = W[s + 'Hand'], cuff = mid(kn, an, 0.6), cut = mid(sh, el, 0.55);
        (orb(W[s + 'Hip'], 0.1, kit.pants), bone(W[s + 'Hip'], kn, 0.1, kit.pants), orb(kn, 0.08, kit.pants), bone(kn, cuff, 0.08, kit.pants), bone(cuff, an, 0.062, kit.trim));
        const toe = W[s + 'Toe'];
        (frame(mid(an, toe, 0.36).setY(mid(an, toe, 0.36).y - 0.035), Y, D.subVectors(toe, an).setY(0), 0.055, 0.045, 0.145), put(ball, kit.shoe));
        (orb(sh, 0.08, kit.jersey), bone(sh, cut, 0.08, kit.jersey), bone(cut, el, 0.058, kit.trim), orb(el, 0.047, kit.trim), bone(el, hd, 0.048, kit.trim));
        glove && s === 'f' ? orb(hd, 0.12, '#8a4f22', 1.15, 0.85) : orb(hd, 0.05, o.bat ? '#2a2f3a' : kit.skin);
      }
      (frame(W.pel, up, hipF, 0.165, 0.11, 0.125), put(ball, kit.pants));
      (frame(W.pel, up, chest, 1, 1, 1), put(torso, kit.jersey));
      if (o.num) (num.matrixAutoUpdate = !1), num.matrix.copy(frame(mid(W.pel, W.neck, 0.6).addScaledVector(chest, -0.15), up, D.copy(chest).negate(), 1, 1, 1));
      // 머리: 보는 방향(look)으로 챙과 눈
      const look = o.look || new T.Vector3(o.dx, 0, o.dz), h = W.head;
      ((h.y -= 0.02), bone(mid(W.neck, h, -0.2), h, 0.07, kit.skin), orb(h, 0.142, kit.skin, 1.08), orb(mid(h, h, 0).addScaledVector(look, -0.022), 0.144, '#2c211c'));
      (frame(mid(h, h, 0).setY(h.y + 0.02), Y, look, 0.166, 0.164, 0.17), put(cap, kit.cap));
      (frame(new T.Vector3().copy(h).addScaledVector(look, 0.125).setY(h.y + 0.035), Y, look, 0.115, 0.15, 0.12), put(brim, kit.cap));
      const ex = D.crossVectors(Y, look).clone();
      for (const e of [-1, 1]) orb(new T.Vector3().copy(h).addScaledVector(look, 0.13).addScaledVector(ex, e * 0.05).setY(h.y - 0.02), 0.018, '#22222a', 1.4);
      (M.makeTranslation(W.pel.x, 0.02 + (o.y || 0), W.pel.z), blob.setMatrixAt(blob.count++, M));
      if (W.tip) (bat.position.copy(W.knob), bat.quaternion.setFromUnitVectors(Y, D.subVectors(W.tip, W.knob).normalize()));
      return W;
    },
    setNumber(n, color) {
      num.material.map?.dispose();
      ((num.material.map = canvasTex(128, 128, (g) => ((g.font = '900 104px Arial'), (g.textAlign = 'center'), (g.fillStyle = color), g.fillText(n, 64, 102)))), (num.material.needsUpdate = !0));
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
