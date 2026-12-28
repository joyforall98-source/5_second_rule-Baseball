// ── 3D 경기 화면 ──
// 경기 진행(app.js)·계산(sim.js)은 손대지 않음. app.js가 움직이는 2D 화면 요소(야수·주자·공)의 위치와
// 경기 상태를 매 프레임 읽어 같은 장면을 3D로 그림 → 견제·도루·폭투·낫아웃·협살도 따로 만들 필요 없음.
// 빌드: _src/3d/build3d.mjs → _src/view3d.js (build.py가 다른 파일과 함께 index.html에 합침)
import * as T from 'three';
import { buildStadium, canvasTex } from './stadium.js';
import * as K from './players.js';
import { arm } from './board.js';
import { noOf } from './portrait.js';
/* global BB_RIG, BB_BASES, BB_FIELD_M, BB_K, bbFromPx, bbAlign, bbBeyond, bbStandH, bbWho */

const { L, solve, blend, mixJoints, add, sub, mul } = K,
  { PIT, seq } = BB_RIG,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  V = (x, y, z) => new T.Vector3(x, y, z),
  // 타석 화면 카메라: 스트라이크존이 app.js의 BB_Z(가운데 425,338 · 96×116px)에 정확히 겹치도록 계산.
  // F = 초점거리(px), oy = 지평선 높이(px). 존 가로 0.43m · 세로 0.52m · 가운데 높이 0.8m
  HIT_Z = -0.38, // 배트와 공이 만나는 곳: 홈플레이트 바로 앞
  PXM = 96 / 0.43,
  EYE = { y: 1.75, z: HIT_Z + 5 },
  BAT_CAM = { F: PXM * 5, oy: 338 - (EYE.y - 0.8) * PXM },
  FIELD_CAM = { F: 890, oy: 262 },
  LEAD = 50, // 정타 타이밍에서 배트와 공이 만날 때까지(ms)
  BOX = 0.95, // 타자가 서는 곳 (플레이트 중심에서 m)
  IDS = ['runner-t', 'runner-1', 'runner-2', 'runner-3'],
  // 야수의 번호: 포수 2, 1루수 3 … 우익수 9 (야구의 수비 번호와 같음). 투수는 따로
  POS_NO = { catcher: 2, 'inf-1b': 3, 'inf-2b': 4, 'inf-3b': 5, 'inf-ss': 6, 'out-lf': 7, 'out-cf': 8, 'out-rf': 9 };
export { basesSvg } from './board.js';
export const pitcherNo = (e, team) => noOf(13 * team + 9 + arm(e)); // 지금 이닝에 그 팀 투수의 번호
export const SPEED = 1.5; // 3D에서 타구·수비 재생 배속 (2D는 2배속)

export function create(canvas, refs, onFail) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !0, powerPreference: 'high-performance' }),
    scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 850 / 580, 0.1, 1500), stadium = buildStadium(scene), crew = K.createCrew(scene),
    sun = new T.DirectionalLight('#fff3dc', 2.9), SUN = V(-34, 52, 34);
  (scene.add(new T.HemisphereLight('#d4ebff', '#7f9468', 1.75), sun, sun.target), sun.shadow.mapSize.set(1024, 1024), (sun.shadow.bias = -0.0006), (sun.shadow.normalBias = 0.05));
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 5, far: 150 });
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  canvas.addEventListener('webglcontextlost', () => onFail('lost'));

  const mesh = (g, m) => (scene.add((m = new T.Mesh(g, m))), m),
    basic = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: !0, opacity, depthWrite: !1 }),
    ball = mesh(new T.SphereGeometry(1, 16, 12), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#777777' })),
    ballShadow = mesh(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), basic('#06140a', 0.45)),
    TRAIL = 14, trail = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), basic('#ffffff', 0.28), TRAIL),
    // 2D와 같은 표시: 공을 가진 야수·지시를 받은 주자 노란 고리, 포구 순간 퍼지는 고리, 실책 느낌표, 수비 위치 이름
    rings = new T.InstancedMesh(new T.RingGeometry(0.62, 0.8, 32).rotateX(-Math.PI / 2), basic('#ffd23f', 0.95), 12),
    pulse = mesh(new T.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2), basic('#ffd23f', 1)),
    sprite = (txt, w, h, color, size) => {
      const s = new T.Sprite(new T.SpriteMaterial({ sizeAttenuation: !1, depthTest: !1, transparent: !0, map: canvasTex(128, 64, (g) => {
        ((g.font = `900 ${size}px Arial`), (g.textAlign = 'center'), (g.lineJoin = 'round'), (g.lineWidth = 12), (g.strokeStyle = '#0d1b2e'), g.strokeText(txt, 64, 52), (g.fillStyle = color), g.fillText(txt, 64, 52));
      }) }));
      (s.scale.set(w, h, 1), (s.visible = !1), scene.add(s));
      return s;
    },
    bang = sprite('!', 0.09, 0.045, '#ff4b3e', 60),
    // 주자 이름은 2D와 같음: 출발한 루 (타자주자 H)
    runTags = Object.fromEntries(IDS.map((k) => [k, sprite(k.slice(-1).replace('t', 'H'), 0.036, 0.018, '#ffd23f', 50)])),
    tags = Object.fromEntries(Object.entries({ pitcher: 'P', 'inf-1b': '1B', 'inf-2b': '2B', 'inf-ss': 'SS', 'inf-3b': '3B', 'out-lf': 'LF', 'out-cf': 'CF', 'out-rf': 'RF', catcher: 'C' }).map(([k, t]) => [k, sprite(t, 0.036, 0.018, '#ffffff', 46)]));
  (scene.add(trail, rings), (trail.frustumCulled = rings.frustumCulled = !1));

  // ── 상태 ──
  const Mx = new T.Matrix4(), past = [], bp = V(0, -9, 0), prev = V(0, 0, 0), eye = V(0, EYE.y, EYE.z), aim = V(0, EYE.y, -20), lens = { ...BAT_CAM },
    calm = matchMedia('(prefers-reduced-motion:reduce)');
  let now = 0, fMen = {}, rMen = {}, mode = '', since = 0, swungAt = 0, wasSwung = !1, contactAt = null, bounce = null, stop = null, caughtAt = -9, held = null, tick = -1, who = null, whoSim = null, ballV = 0, firstBall = !0;

  const mk = () => ({ dx: 0, dz: 1, ph: Math.random() * 6, run: 0, up: 0, thrAt: -9, thr: null }),
    // 2D 요소 → 좌표(m). 숨겨진 요소는 null
    at = (el) => (!el || el.style.display === 'none' || !el.style.left ? null : bbFromPx({ left: parseFloat(el.style.left), bottom: parseFloat(el.style.bottom) })),
    // 목표 위치로 부드럽게(최고 속도 제한) 이동. 멀리 옮겨지면 바로 그 자리로. 달리는 방향·발걸음도 여기서
    move = (store, id, x, z, dt, face, cap) => {
      const m = (store[id] ||= Object.assign(mk(), { x, z })), ex = x - m.x, ez = z - m.z, d = Math.hypot(ex, ez);
      let v = 0;
      if (d > 16) ((m.x = x), (m.z = z));
      else if (d > 1e-3 && dt > 0) {
        const s = Math.min(d * (1 - Math.exp(-dt * 22)), cap * dt);
        ((m.x += (ex / d) * s), (m.z += (ez / d) * s), (v = s / dt));
      }
      const going = v > 0.9, tx = going ? ex / d : face.x - m.x, tz = going ? ez / d : face.z - m.z, l = Math.hypot(tx, tz) || 1, k = 1 - Math.exp(-dt * 12);
      ((m.dx += (tx / l + 0.001 - m.dx) * k), (m.dz += (tz / l - m.dz) * k));
      const n = Math.hypot(m.dx, m.dz) || 1;
      ((m.dx /= n), (m.dz /= n), (m.ph += (v * dt) / (0.62 * Math.max(1, v / 10))), (m.run += ((going ? 1 : 0) - m.run) * k));
      return m;
    },
    // 고개는 공 쪽으로 (몸 앞에서 좌우 70도까지만)
    look = (m, h) => {
      const v = V(bp.x - m.x, 0, bp.z - m.z).normalize(), f = V(m.dx, 0, m.dz);
      v.dot(f) < 0.35 && v.lerp(f, 0.75).normalize();
      v.y = clamp((bp.y - h) / Math.max(4, Math.hypot(bp.x - m.x, bp.z - m.z)), -0.4, 0.5);
      return v.normalize();
    },
    // 글러브 낀 손을 세계 좌표 (x, y, z) 쪽으로 뻗음
    reach = (pose, m, x, y, z, near) => {
      const rx = x - m.x, rz = z - m.z, sh = L(0.1, pose.pel.u + 0.42, -0.19), to = sub(L(rx * m.dx + rz * m.dz, y, -rx * m.dz + rz * m.dx), sh), len = Math.hypot(to.f, to.u, to.s) || 1;
      return { ...pose, handF: add(mul(pose.handF, 1 - near), mul(add(sh, mul(to, Math.min(0.54, len) / len)), near)) };
    },
    plateAt = (P) => V(P.zx * 0.215, 0.8 + P.zy * 0.26, HIT_Z),
    relJ = solve(PIT.release).bHand, REL = V(-relJ.s, 0.25 + relJ.u, -18.4 + relJ.f);

  // ── 투구 중 공 ──
  function pitchBall(e, P) {
    const to = plateAt(P), arrive = P.dur + LEAD, live = e.paused || !P.at ? 0 : clamp(performance.now() - P.at, 0, 40),
      path = (ms) => {
        const k = ms / arrive, br = k - k ** 3;
        if (k >= 1) return to.clone().add(V(0, -0.1, 1).multiplyScalar(Math.min(1.55, ((ms - arrive) / 1000) * 26)));
        return V(0, 0, 0).lerpVectors(REL, to, k).add(V(-P.bx * 0.43 * br, (0.3 + 0.35 * P.by) * 4 * k * (1 - k), 0));
      };
    if (e.isSwung && !e.swingMiss && !e.gameOver && P.hit) return ((contactAt = to), path(P.elapsed).lerp(to, clamp(((now - swungAt) * 1000) / LEAD, 0, 1)));
    return path(P.elapsed + live);
  }
  // ── 경기장 화면의 공 ──
  function fieldBall(e, sim, el) {
    const q = at(el);
    if (!q) return null;
    const z = /translateZ\(([-\d.]+)px/.exec(el.style.transform), h = z ? +z[1] / BB_K : 0, p = V(q.x, Math.max(0.05, h), -q.y);
    if (!sim) {
      if (Math.abs(h * BB_K - 4) < 0.01) p.y = 0.05 + 0.35 * Math.abs(Math.sin(now * 9)) * Math.exp(-(now - since) * 1.6); // 폭투·포일: 땅에 굴러감
      return p;
    }
    const t = sim.t;
    if (sim.ball.mode === 'track') {
      // 땅볼·착지 뒤 튀는 모습 (계산에서는 굴러가는 높이가 0)
      if (sim.bb.kind === 'ground') p.y += (sim.bb.bunt ? 0.35 : 0.85) * Math.exp(-1.5 * t) * Math.abs(Math.cos(t * 6.5));
      else if (!sim.ball.h && t > 0.1) ((bounce ??= t), (p.y += 2 * Math.exp(-2.4 * (t - bounce)) * Math.abs(Math.sin((t - bounce) * 5))));
      const out = bbBeyond(q.x, q.y); // 관중석에 떨어지면 거기서 멈춤
      stop || (out > 0 && p.y < bbStandH(q.x, q.y, out) + 0.3 && t > 0.3 && (stop = p.clone()));
      stop && p.copy(stop);
      contactAt && p.lerp(contactAt, Math.exp(-t * 9)); // 배트에 맞은 자리에서 출발
    }
    return p;
  }

  // ── 야수 ──
  function fielders(e, sim, dt, field, pose0) {
    const heldBy = sim ? (sim.ball.mode === 'held' ? sim.holder : null) : null, team = 13 * (1 - e.bat), shift = !field && e.align ? bbAlign(e.align) : null;
    let ringN = rings.count;
    held = null;
    bang.visible = !1;
    for (const k in BB_FIELD_M) {
      const el = refs.fieldersRef.current[k], tag = tags[k];
      tag.visible = !1;
      if (!field && (k === 'pitcher' || k === 'catcher')) continue; // 타석 화면: 투수는 rig 동작으로, 포수는 존을 가리므로 뺌
      const q = shift?.[k] || at(el) || BB_FIELD_M[k], b = sim?.ball, throwing = b?.mode === 'thrown' && b.by === k,
        m = move(fMen, k, q.x, -q.y, dt, throwing ? { x: b.to.x, z: -b.to.y } : bp, 24), d = Math.hypot(bp.x - m.x, bp.z - m.z),
        // 계산 밖의 장면(견제·폭투)은 공이 바로 옆에 멈춰 있으면 잡은 것으로 봄
        has = heldBy === k || (!sim && field && ball.visible && ballV < 1.5 && d < 1.7);
      m.up += ((e.gameOver || e.halfBreak || !e.difficulty || (!field && !e.isPitched) || (field && bp.y > 5) ? 1 : 0) - m.up) * (1 - Math.exp(-dt * 7)); // 공이 높이 뜨거나 쉴 때는 일어섬
      let pose = blend(blend(k === 'catcher' && !(sim && sim.t > 0.4) && field && !m.run ? K.CROUCH : K.READY, K.STAND, m.up), K.runPose(m.ph), m.run);
      if (has) pose = blend(pose, { ...K.STAND, ...(m.run > 0.5 ? { pel: pose.pel, ff: pose.ff, bf: pose.bf } : {}) }, 0.8);
      // 던지기: 공이 손을 떠나는 시각 앞뒤로 재생
      if (throwing && m.thr !== b) ((m.thr = b), (m.thrAt = now + (b.t0 - sim.t) / SPEED));
      if (!sim && field && ballV > 9 && now - m.thrAt > 1.2 && Math.hypot(prev.x - m.x, prev.z - m.z) < 1.8 && d > 0.6) m.thrAt = now;
      const thr = (now - m.thrAt) * SPEED;
      if (thr > -0.3 && thr < 0.6) pose = seq([[-0.25, pose], [-0.06, K.COCK], [0.04, K.RELEASE], [0.25, K.FOLLOW], [0.6, K.READY]], thr);
      else if (has && sim) {
        // 태그: 공을 든 채 주자가 가까우면 글러브를 주자 쪽으로 낮게
        const r = sim.r.find((r) => r.state === 'run' && rMen[r.id] && Math.hypot(rMen[r.id].x - m.x, rMen[r.id].z - m.z) < 2.2);
        r && (pose = reach({ ...pose, lean: 34, pel: add(pose.pel, L(0, -0.2, 0)) }, m, rMen[r.id].x, 0.45, rMen[r.id].z, 1));
      } else if (field && !has && ball.visible) {
        const near = clamp((3.2 - d) / 2, 0, 1), low = near * clamp((0.9 - bp.y) / 0.8, 0, 1); // 공이 오면 글러브를 뻗고, 낮은 공이면 몸도 낮춤
        near > 0 && (pose = reach(k === 'catcher' ? pose : { ...pose, lean: pose.lean + 28 * low, pel: add(pose.pel, L(-0.1 * low, -0.3 * low, 0)) }, m, bp.x, bp.y, bp.z, near));
      }
      let J = solve(pose);
      const mound = k === 'pitcher' ? clamp((2.4 - Math.hypot(m.x, m.z + 18.4)) / 1.4, 0, 1) * 0.25 : 0;
      if (eye.distanceTo(V(m.x, eye.y, m.z)) < 5) continue; // 카메라 바로 앞을 가리는 선수(타격 직후 포수)는 그리지 않음
      if (k === 'pitcher' && now - since < 0.3) J = mixJoints(solve(pose0.pit), J, (now - since) / 0.3); // 투구 동작에서 수비 자세로 이어짐
      const W = crew.draw(J, { x: m.x, z: m.z, dx: m.dx, dz: m.dz, y: mound, gear: k === 'catcher', look: look(m, 1.4) }, K.manOf(team + (k === 'pitcher' ? 9 + arm(e) : POS_NO[k] - 1)), !0);
      has && (held = W.fHand);
      if (!field) continue;
      (tag.position.set(m.x, mound + 2.25, m.z), (tag.visible = mode === 'field' && now - since > 0.7));
      el.classList.contains('hold') && rings.setMatrixAt(ringN++, Mx.makeTranslation(m.x, 0.05 + mound, m.z));
      if (el.classList.contains('catch')) (now - caughtAt > 1 && (caughtAt = now), pulse.position.set(m.x, 0.06, m.z));
      el.classList.contains('err') && ((bang.visible = !0), bang.position.set(m.x, 2.75, m.z));
    }
    rings.count = ringN;
    const c = (now - caughtAt) / 0.7;
    ((pulse.visible = c < 1), pulse.scale.setScalar(0.8 + c * 2.4), (pulse.material.opacity = clamp(1 - c, 0, 1)));
  }

  // ── 주자 ──
  function runners(e, sim, dt, field) {
    (sim && sim === whoSim) || (who = bbWho(e)); // 플레이가 시작될 때의 주자 번호를 끝까지 씀
    whoSim = sim;
    for (const id of IDS) runTags[id].visible = !1;
    for (const id of IDS.slice(1)) {
      const b = +id.slice(-1);
      let q = at(refs.runnersRef.current[id]);
      if (!q) {
        delete rMen[id];
        continue;
      }
      if (!field && !e.demo) {
        // 타석 화면: 리드한 자리(sim.js의 도루 출발 위치와 같은 식), 도루를 시작했으면 뛰는 중
        const st = e.steal?.[b], ld = e.leads?.[b - 1] || 0, run = st != null && e.pitch ? (Math.max(0, e.pitch.elapsed - st) / 1000) * 7.9 : 0,
          s = Math.min(0.92, (b === 2 ? 0.2 : 0.1) + ld * 0.06 + run / 27.43), A = BB_BASES[b], B = BB_BASES[b + 1];
        q = { x: A.x + (B.x - A.x) * s, y: A.y + (B.y - A.y) * s };
      }
      runner(e, sim, id, q, dt, field);
    }
  }
  function runner(e, sim, id, q, dt, field, from) {
    const m = move(rMen, id, q.x, -q.y, dt, bp, sim?.homeRun ? 40 : 15), r = sim?.r.find((r) => r.id === id);
    let pose = blend(blend(K.READY, K.STAND, field ? 1 : 0.35), K.runPose(m.ph), m.run);
    // 2·3루·홈에 들어갈 때 공도 그쪽으로 오고 있으면 슬라이딩
    if (r && r.state === 'run' && r.target >= 2 && !sim.homeRun) {
      const B = BB_BASES[r.target], d = Math.hypot(B.x - m.x, -B.y - m.z), to = sim.ball.mode === 'thrown' ? sim.ball.to : { x: bp.x, y: -bp.z };
      m.slide = d < 3.4 && Math.hypot(to.x - B.x, to.y - B.y) < 7 ? now : m.slide;
    }
    now - (m.slide ?? -9) < 0.55 && (pose = blend(pose, K.SLIDE, clamp((0.55 - (now - m.slide)) / 0.2, 0, 1)));
    let J = solve(pose);
    from && (J = mixJoints(from.J, J, from.k));
    const face = from ? { dx: m.dx * from.k, dz: -1 + (m.dz + 1) * from.k } : m;
    crew.draw(J, { x: m.x, z: m.z, dx: face.dx, dz: face.dz, flip: from?.flip && from.k < 0.5, helmet: !0, look: from ? null : look(m, 1.6) }, id === 'runner-t' ? batter.kit || K.manOf(e.bat * 13) : K.manOf(e.bat * 13 + who[id.slice(-1) - 1] - 1));
    (runTags[id].position.set(m.x, 2.25, m.z), (runTags[id].visible = field && !from));
    field && !sim?.homeRun && refs.runnersRef.current[id].classList.contains('manual') && rings.setMatrixAt(rings.count++, Mx.makeTranslation(m.x, 0.05, m.z));
    return m;
  }

  // ── 타자 (rig.js 동작). 치고 나면 배트를 놓고 1루로 ──
  function batter(e, sim, dt, field, ps) {
    sim || ((batter.s = ps.hand === 'R' ? -1 : 1), (batter.kit = K.manOf(e.bat * 13 + (e.batterNumber || 1) - 1))); // 친 뒤에는 다음 타자로 바뀌어도 그대로
    const s = (batter.s ??= -1), o = { x: s * BOX, z: -0.15, dx: 0, dz: -1, flip: s > 0, bat: !0, helmet: !0 }, el = refs.runnersRef.current['runner-t'], q = field ? at(el) : null;
    let pose = ps.bat;
    if (ps.batState === 'swing' || ps.batState === 'buntHit') {
      // 맞는 순간 배트가 공 높이·좌우를 지나가게 손 위치를 옮김
      const d = ps.batT, w = d < 0.055 ? d / 0.055 : clamp(1 - (d - 0.055) / 0.15, 0, 1), P = e.pitch || batter.P;
      if (P) {
        const p = plateAt(P), bunt = ps.batState === 'buntHit', dy = clamp(p.y - (bunt ? 1.05 : 0.96), -0.4, 0.15) * w, ds = clamp(-s * p.x + (s * s * BOX - 1), -0.3, 0.3) * w;
        pose = { ...pose, lean: pose.lean - dy * 30, pel: add(pose.pel, L(0, Math.min(0, dy) * 0.35, 0)), hands: add(pose.hands, L(0, dy * 0.6, ds)), bat: add(pose.bat, L(0, dy * 0.6, 0)) };
      }
    }
    e.pitch && (batter.P = e.pitch);
    const J = solve(pose), t = now - since;
    (crew.bat.visible = !0);
    if (!q || (sim && (sim.foul || sim.t < 0.3)) || (!sim && t < 0.3)) return (delete rMen['runner-t'], void crew.draw(J, { ...o, look: look(o, 1.6) }, batter.kit));
    const t1 = t - 0.3 / (sim ? SPEED : 1), k = clamp(t1 / 0.3, 0, 1), fall = clamp(t1 / 0.4, 0, 1);
    runner(e, sim, 'runner-t', { x: o.x + (q.x - o.x) * k, y: -o.z + (q.y + o.z) * k }, dt, !0, k < 1 ? { J, k, flip: o.flip } : null);
    (crew.bat.position.set(o.x + s * 0.5 * fall, 1.35 * (1 - fall * fall) + 0.035, 0.3 + fall * 0.5), crew.bat.rotation.set(0, 0.6 * s, 1.57 * s * (0.4 + 0.6 * fall)));
  }

  // ── 카메라: 타석(포수 뒤) · 경기장(공을 뒤에서 따라감) · 전경(메뉴·공수 교대·경기 종료) ──
  const wantE = V(0, 0, 0), wantA = V(0, 0, 0), HOME = V(0, 1, 0);
  function camera(e, sim, dt, view, cut) {
    let ke = 3.4, ka = 8, L2 = FIELD_CAM;
    if (view === 'bat') (wantE.set(0, EYE.y, EYE.z), wantA.set(0, EYE.y, -20), (L2 = BAT_CAM), (ke = ka = 6));
    else if (view === 'wide') {
      const a = calm.matches ? 0.4 : Math.sin(now * 0.12) * 0.9;
      // 메뉴·공수 교대: 외야 하늘에서 본 내야 관중석과 지붕. 경기 종료: 최종 점수가 뜬 전광판 쪽
      (e.gameOver ? (wantE.set(a * 14, 13, 13), wantA.set(-a * 10, 4, -60)) : (wantE.set(a * 46, 24, -104), wantA.set(-a * 8, 9, 6)), (ke = ka = 1.5));
    } else if (sim?.foulAt) {
      // 뜬 파울: 타자 건너편에서, 공이 날아가는 관중석 쪽을 봄
      const a = (sim.bb.phi * Math.PI) / 180, far = Math.hypot(bp.x, bp.z), k = -10 + 0.4 * Math.max(0, far - 22);
      (wantE.set(Math.sin(a) * k, 3.4 + 0.08 * far, -Math.cos(a) * k), wantA.set(bp.x, bp.y * 0.8 + 0.6, bp.z), (ke = 4));
    } else if (e.demo && !(sim && e.demo.phase === 'play')) (wantE.set(0, 46, 44), wantA.set(0, 0, -36), (ke = ka = 2.2)); // DEMO 고르기 전·결과: 수비 위치와 주자가 모두 보이는 높은 전경
    else {
      // 볼 곳 o와 함께 보여줄 곳 q(송구를 받을 자리·뛰는 주자)가 한 화면에 들어오게, 둘이 멀수록 뒤로·높이 물러남
      const men = Object.values(rMen).filter((m) => m.run > 0.3), pw = e.pickWarn && BB_BASES[e.pickWarn.b], foul = sim?.foul && !sim.foulOut,
        trot = sim?.homeRun && stop && sim.t > sim.bb.T + 2 && rMen['runner-t'];
      let o = bp.clone(), q = null, s = 0;
      if (trot) (o.set(trot.x, 0.6, trot.z), (s = 6)); // 홈런: 공이 넘어간 뒤 베이스를 도는 타자
      else if (pw) (o.set(0, 1, -18.4), (q = V(pw.x, 1, -pw.y))); // 견제 동작: 투수와 그 베이스
      else if (!ball.visible) (o.set(0, 1, -18), (s = 14));
      else if (foul) s = 0;
      else if (sim?.ball.mode === 'thrown') q = V(sim.ball.to.x, 1, -sim.ball.to.y);
      else if (!sim || sim.ball.mode === 'held') !men.length ? (s = 10) : ((q = men.reduce((a, m) => (Math.hypot(m.x - bp.x, m.z - bp.z) < Math.hypot(a.x - bp.x, a.z - bp.z) ? m : a))), (q = V(q.x, 1, q.z)));
      else if (sim.t > 0.5 && Math.hypot(bp.x, bp.z) < 45) s = 10; // 내야 타구
      q && ((s = Math.min(60, q.distanceTo(o) + 6)), o.lerp(q, 0.5), (ka = 4));
      const d = Math.hypot(o.x, o.z), u = V(o.x, 0, Math.min(o.z, -25)).normalize(), back = 9 + (foul ? d - 2 : 0.17 * Math.min(d, 118) + 0.85 * s + 0.3 * o.y);
      (wantE.copy(o).addScaledVector(u, -back).setY(5.5 + 0.7 * o.y + 0.035 * d + 0.36 * s), wantA.copy(o).setY(o.y * 0.72 + 0.6));
      wantE.z > 15 && (wantE.y = Math.max(wantE.y, 4 + (wantE.z - 15) * 0.6)); // 홈 뒤 관중석보다 높게
    }
    const a = cut ? 1 : 1 - Math.exp(-dt * ke), b = cut ? 1 : 1 - Math.exp(-dt * ka), n = 0.1;
    (eye.lerp(wantE, a), aim.lerp(wantA, b), (lens.F += (L2.F - lens.F) * a), (lens.oy += (L2.oy - lens.oy) * a));
    (cam.position.copy(eye), cam.lookAt(aim), cam.updateMatrixWorld());
    const s = n / lens.F;
    (cam.projectionMatrix.makePerspective(-425 * s, 425 * s, lens.oy * s, -(580 - lens.oy) * s, n, 1500), cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert());
  }

  // ── 한 프레임 ──
  function frame(dt) {
    const e = refs.stateRef.current, rig = refs.batViewRef.current.rig;
    if (!rig || !refs.fieldersRef.current.pitcher) return;
    e.paused || (now += dt);
    const step = e.paused ? 0 : dt, sim = e.sim3, bat = e.fieldView === 'catcher-view' && !!e.difficulty, field = !bat,
      // 진행 중인 장면이 없을 때(메뉴·공수 교대·경기 종료)는 전경
      view = bat ? 'bat' : !e.difficulty || e.halfBreak || e.gameOver ? 'wide' : 'field', ps = rig.poses(), was = mode;
    if (view !== was) {
      ((mode = view), (since = now), (bounce = stop = null), (past.length = 0));
      view === 'bat' && ((fMen = {}), (rMen = {}), (contactAt = null));
      was === 'bat' && view === 'field' && !sim && (contactAt = null);
    }
    e.isSwung && !wasSwung && (swungAt = now);
    wasSwung = e.isSwung;

    // 공 위치
    const p = bat ? (e.pitch && ps.pitState === 'release' ? pitchBall(e, e.pitch) : null) : fieldBall(e, sim, refs.ballRef.current), shown = !!p && !(bat && p.z > 1.1);
    prev.copy(bp);
    if (p) !firstBall && field && !contactAt && bp.distanceTo(p) < 12 ? bp.lerp(p, 1 - Math.exp(-dt * 45)) : bp.copy(p);
    else bp.copy(bat ? REL : HOME);
    ((firstBall = !p), (ballV = step ? prev.distanceTo(bp) / step : 0), (ball.visible = shown));

    // 사람
    (crew.begin(), (rings.count = 0));
    runners(e, sim, step, field);
    batter(e, sim, step, field, ps);
    fielders(e, sim, step, field, ps);
    if (bat) {
      const W = crew.draw(solve(ps.pit), { x: 0, y: 0.25, z: -18.4, dx: 0, dz: 1, look: V(0, -0.05, 1) }, K.manOf(13 * (1 - e.bat) + 9 + arm(e)), !0);
      ps.pitState !== 'release' && ((ball.visible = !0), bp.copy(W.bHand)); // 던지기 전에는 투수 손에
    }
    crew.end();
    rings.instanceMatrix.needsUpdate = !0;
    held && bp.copy(held);

    const cut = !was || (view !== was && (view === 'wide' || was === 'wide' || (view === 'bat' && eye.distanceTo(V(0, EYE.y, EYE.z)) > 9) || (sim?.foulAt && Math.abs(sim.bb.phi) > 90))); // 포수 뒤로 가는 파울은 중계처럼 화면을 바꿈
    camera(e, sim, step, view, cut);

    // 공 크기: 멀어도 보이도록 거리에 따라 조금 키움
    const far = cam.position.distanceTo(bp), r = Math.max(0.055, far * 0.0044);
    (ball.position.copy(bp), ball.scale.setScalar(bat && ps.pitState !== 'release' ? 0.05 : r));
    ((ballShadow.visible = ball.visible && bbBeyond(bp.x, -bp.z) < 0), ballShadow.position.set(bp.x, 0.03, bp.z), ballShadow.scale.setScalar(r * (1.2 + bp.y * 0.03)));
    ball.visible && !held && (field || ps.pitState === 'release') ? step && past.unshift(bp.clone()) : (past.length = 0);
    past.length > TRAIL && past.pop();
    trail.count = past.length;
    past.forEach((q, i) => ((q.r = r * (1 - i / TRAIL)), trail.setMatrixAt(i, Mx.makeScale(q.r, q.r, q.r).setPosition(q))));
    trail.instanceMatrix.needsUpdate = !0;

    ++tick % 6 || (past.length && ballV > 4) || stadium.update(e); // 전광판: 다시 그리는 데 시간이 들어, 공이 날아가는 동안은 미룸

    // 그림자는 보고 있는 곳 주변만 (한 칸 단위로 옮겨 떨림을 막음)
    const fx = view === 'field' ? Math.round(aim.x / 2) * 2 : 0, fz = view === 'field' ? Math.round(aim.z / 2) * 2 : -9;
    (sun.target.position.set(fx, 0, fz), sun.position.set(fx, 0, fz).add(SUN));
    renderer.render(scene, cam);
  }

  // ── 크기·화질·속도 감시 ──
  let scale = 1, high = !0, raf = 0, last = 0, slow = 0, n = 0, sum = 0;
  const size = () => {
      const s = Math.min(scale * Math.min(2, devicePixelRatio || 1), high ? 1.65 : 1.1);
      renderer.setSize(Math.round(850 * s), Math.round(580 * s), !1);
    },
    quality = (on) => {
      ((high = on), (renderer.shadowMap.enabled = sun.castShadow = on), crew.blobs(!on), stadium.lite(!on));
      (scene.traverse((o) => o.material && (o.material.needsUpdate = !0)), size());
    },
    loop = (t) => {
      raf = requestAnimationFrame(loop);
      const ms = t - last;
      last = t;
      if (ms <= 0) return;
      frame(Math.min(0.05, ms / 1000));
      // 2초 평균이 두 번 이어서 초당 25장 미만이면 화질을 낮추고, 낮춘 뒤에도 15장 미만이면 2D로 돌아감
      ((sum += Math.min(ms, 400)), n++); // 탭 전환처럼 길게 끊긴 것은 0.4초짜리 한 장으로만 셈
      if (sum < 2000) return;
      const fps = (n * 1000) / sum;
      ((n = sum = 0), (api.fps = fps), (slow = fps < (high ? 25 : 15) ? slow + 1 : 0));
      slow >= 2 && ((slow = 0), high ? quality(!1) : onFail('slow'));
    },
    api = {
      frame, quality, scene, cam, renderer, fps: 0,
      men: () => ({ f: fMen, r: rMen, ball: bp, mode, held: !!held, eye, stop }),
      resize: (s) => ((scale = s), size()),
      run(on) {
        (cancelAnimationFrame(raf), (raf = 0));
        on && ((last = performance.now()), (n = sum = slow = 0), (raf = requestAnimationFrame(loop)));
      },
    };
  quality(!0);
  return api;
}
