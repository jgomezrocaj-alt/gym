// Maniquí 3D que ejecuta la técnica de cada ejercicio en bucle.
// Todo es procedural: postura del torso + brazos resueltos con cinemática inversa
// (hombro → codo → muñeca) + material del gimnasio dibujado con primitivas.
import * as THREE from '../vendor/three.module.min.js';

/* ---------- utilidades vectoriales ---------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// combinación lineal: lc(v1, k1, v2, k2, ...)
function lc(...t) { const r = V(); for (let i = 0; i < t.length; i += 2) r.addScaledVector(t[i], t[i + 1]); return r; }
const lerp = (a, b, p) => a + (b - a) * p;
const vlerp = (a, b, p) => a.clone().lerp(b, p);
const nrm = (v) => v.clone().normalize();
const withX = (v, x) => V(x, v.y, v.z);
const Y = V(0, 1, 0);
const SIDES = [-1, 1]; // 0 = izquierdo (x<0), 1 = derecho (x>0)

const UPPER = 0.30, FORE = 0.27;

// theta: inclinación adelante (+) / atrás (−). roll: inclinación lateral (+ = hacia x negativo).
// scap = [elevación, protracción] de las escápulas (mueve los hombros).
function frame(theta, P, roll = 0, scap = [0, 0]) {
  const U0 = V(0, Math.cos(theta), Math.sin(theta));
  const F = V(0, -Math.sin(theta), Math.cos(theta));
  const R0 = V(1, 0, 0);
  const U = lc(U0, Math.cos(roll), R0, -Math.sin(roll));
  const R = lc(R0, Math.cos(roll), U0, Math.sin(roll));
  const C = lc(P, 1, U, 0.5);
  const S = SIDES.map((s) => lc(C, 1, U, -0.05 + scap[0], R, 0.19 * s, F, scap[1]));
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F));
  // dirección en el plano sagital del torso: ang 0 = hacia abajo, π/2 = hacia delante, π = hacia arriba
  const sag = (a) => lc(U, -Math.cos(a), F, Math.sin(a));
  return { P, U, F, R, C, S, q, sag };
}

function solveArm(S, W, pole) {
  const d0 = W.clone().sub(S);
  let d = d0.length();
  const dir = d0.clone().normalize();
  d = Math.min(Math.max(d, Math.abs(UPPER - FORE) + 1e-3), UPPER + FORE - 1e-3);
  const Wc = lc(S, 1, dir, d);
  const cosA = (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let perp = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (perp.lengthSq() < 1e-6) perp = V(0, -1, 0).addScaledVector(dir, -dir.y);
  perp.normalize();
  const E = lc(S, 1, dir, UPPER * cosA, perp, UPPER * sinA);
  return { S, E, W: Wc };
}

/* ---------- posturas: pelvis por defecto y piernas ---------- */
const PELVIS = {
  stand: V(0, 0.95, 0), hinge: V(0, 0.9, -0.12), stagger: V(0, 0.95, 0),
  seat: V(0, 0.55, 0), bench: V(0, 0.55, 0.3), incline: V(0, 0.55, 0.05),
};
const TARGET = {
  stand: V(0, 1.0, 0), hinge: V(0, 1.0, 0.15), stagger: V(0, 1.05, 0),
  seat: V(0, 0.9, 0.15), bench: V(0, 0.7, 0), incline: V(0, 0.8, 0),
};

function legs(posture, P) {
  return SIDES.map((s) => {
    const x = 0.1 * s;
    const hip = V(x, P.y - 0.03, P.z);
    let knee, ankle;
    switch (posture) {
      case 'hinge': knee = V(x * 1.05, 0.5, 0.03); ankle = V(x * 1.1, 0.09, 0); break;
      case 'stagger':
        if (s < 0) { knee = V(x * 1.1, 0.52, 0.17); ankle = V(x * 1.2, 0.09, 0.3); }
        else { knee = V(x * 1.1, 0.5, -0.14); ankle = V(x * 1.2, 0.09, -0.36); }
        break;
      case 'seat': hip.z += 0.02; knee = V(x * 1.3, 0.57, 0.45); ankle = V(x * 1.5, 0.09, 0.5); break;
      case 'bench': hip.z += 0.02; knee = V(x * 1.9, 0.6, 0.72); ankle = V(x * 2.4, 0.09, 0.76); break;
      case 'incline': hip.z += 0.02; knee = V(x * 1.5, 0.62, 0.48); ankle = V(x * 2, 0.09, 0.55); break;
      default: knee = V(x * 1.02, 0.5, P.z + 0.04); ankle = V(x * 1.05, 0.09, P.z);
    }
    const toe = lc(ankle, 1, V(0, -0.05, 0.17), 1);
    return { hip, knee, ankle, toe };
  });
}

/* ---------- ejercicios ---------- */
// Cada animación: postura, inclinación del torso (theta), cámara, músculos resaltados,
// brazos(p, f) -> [izq, der] con { W, pole, hand? } y material(D, p, f, arms).
// p = 0 posición estirada · p = 1 contracción.

const A = {};
// Cada animación reproduce los puntos de técnica de routine.js:
//  posture/theta/roll: postura del cuerpo · scap(p): escápulas · arms(p, f): manos (y codo fijo con E)
//  hold: pausa en la contracción (s) · hi: músculos que se iluminan · view: [azimut, elevación] de cámara
// p = 0 posición de estiramiento · p = 1 contracción.
const early = (p, k = 2.5) => Math.min(1, p * k); // para lo que ocurre al principio del tirón

/* ===== ESPALDA ===== */
function latMachine(D, z) {
  D.rod(V(0, 0, 0.8), V(0, 2.3, 0.8), 0.04, D.m.frame);
  D.rod(V(0, 2.3, 0.8), V(0, 2.3, z - 0.02), 0.035, D.m.frame);
  D.sphere(V(0, 2.25, z), 0.05, D.m.frame);
  D.box(V(0, 0.47, 0.04), [0.38, 0.06, 0.4], null, D.m.pad);
  D.rod(V(0, 0.0, 0.04), V(0, 0.44, 0.04), 0.035, D.m.frame);
  D.box(V(0, 0.7, 0.34), [0.5, 0.07, 0.1], null, D.m.pad);
  D.rod(V(0, 0.44, 0.34), V(0, 0.66, 0.34), 0.025, D.m.frame);
}

// Jalón prono ancho: tronco inclinado ~12° atrás y fijo · primero bajan los hombros (depresión escapular)
// · codos hacia abajo y a los lados · barra a la parte alta del pecho · arriba estiramiento completo.
A.pulldown = {
  posture: 'seat', theta: -0.21, view: [150, 12], hi: ['lats'], hold: 0.5,
  scap: (p) => [lerp(0.05, -0.02, early(p)), 0],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const top = V(s * 0.4, S.y + 0.525, S.z + 0.04);
    const bot = V(s * 0.4, S.y - 0.06, S.z + 0.19);
    return { W: vlerp(top, bot, p), pole: V(s * 0.75, -1, -0.3) };
  }),
  props: (D, p, f, a) => {
    const L = a[0].W, R = a[1].W;
    const ext = nrm(R.clone().sub(L)).multiplyScalar(0.18);
    D.rod(lc(L, 1, ext, -1), lc(R, 1, ext, 1), 0.016, D.m.metal);
    const mid = vlerp(L, R, 0.5);
    D.rod(mid, V(0, 2.22, mid.z), 0.006, D.m.cable);
    latMachine(D, mid.z);
  },
};

// Jalón neutro estrecho: igual, pero codos hacia abajo pegados al cuerpo.
A.pulldown_narrow = {
  ...A.pulldown,
  view: [125, 12],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const top = V(s * 0.07, S.y + 0.545, S.z + 0.07);
    const bot = V(s * 0.07, S.y - 0.08, S.z + 0.22);
    return { W: vlerp(top, bot, p), pole: V(s * 0.25, -1, 0.1) };
  }),
  props: (D, p, f, a) => {
    const L = a[0].W, R = a[1].W;
    const apex = lc(vlerp(L, R, 0.5), 1, Y, 0.1);
    D.rod(L, R, 0.016, D.m.metal);
    D.rod(L, apex, 0.012, D.m.metal);
    D.rod(R, apex, 0.012, D.m.metal);
    D.rod(apex, V(0, 2.22, apex.z), 0.006, D.m.cable);
    latMachine(D, apex.z);
  },
};

function chestSupportRow(D, f, a, handleAxis) {
  D.box(lc(f.P, 1, f.U, 0.36, f.F, 0.17), [0.3, 0.36, 0.06], f.q, D.m.pad);
  D.box(V(0, 0.47, 0.02), [0.36, 0.06, 0.36], null, D.m.pad);
  D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
  D.rod(V(0, 0, 0.85), V(0, 1.7, 0.85), 0.045, D.m.frame);
  D.rod(lc(f.P, 1, f.U, 0.36, f.F, 0.2), V(0, 1.0, 0.85), 0.03, D.m.frame);
  a.forEach((arm, i) => {
    const s = SIDES[i];
    const ax = handleAxis(s);
    D.rod(lc(arm.W, 1, ax, -0.07), lc(arm.W, 1, ax, 0.07), 0.018, D.m.metal);
    D.rod(V(s * 0.24, 1.5, 0.82), arm.W, 0.02, D.m.frame);
  });
}

// Remo chest supported 45°: pecho fijo en el apoyo · escápulas separadas delante al estirar
// · codos hacia atrás y hacia la cadera a 45° · escápulas juntas y pausa atrás.
A.row = {
  posture: 'seat', theta: 0.35, view: [115, 18], hi: ['lats', 'delt'], hold: 0.8,
  scap: (p) => [0, lerp(0.055, -0.04, p)],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const a0 = withX(lc(S, 1, f.F, 0.56, f.U, -0.07), s * 0.17);
    const a1 = withX(lc(S, 1, f.F, 0.03, f.U, -0.26), s * 0.2);
    return { W: vlerp(a0, a1, p), pole: lc(f.F, -1, f.R, s * 0.5, f.U, -0.45) };
  }),
  props: (D, p, f, a) => chestSupportRow(D, f, a, (s) => nrm(lc(f.U, 0.7, f.R, -s * 0.6))),
};

// Remo chest supported horizontal: codos abiertos ~70° · tirón a la parte baja del pecho · espalda alta.
A.row_wide = {
  ...A.row,
  view: [140, 22],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const a0 = withX(lc(S, 1, f.F, 0.56, f.U, -0.04), s * 0.24);
    const a1 = withX(lc(S, 1, f.F, 0.04, f.U, -0.13), s * 0.31);
    return { W: vlerp(a0, a1, p), pole: lc(f.R, s * 0.9, f.F, -0.7, f.U, -0.1) };
  }),
  props: (D, p, f, a) => chestSupportRow(D, f, a, () => f.R),
};

// Pullover en polea: cadera flexionada y tronco ~30° fijo · codos un poco flexionados y FIJOS
// · arco desde arriba (dorsal estirado) hasta los muslos · aprieta 1 s abajo.
A.pullover = {
  posture: 'hinge', theta: 0.5, view: [90, 8], hi: ['lats'], hold: 1.0,
  scap: (p) => [lerp(0.04, -0.01, p), 0],
  arms: (p, f) => SIDES.map((s, i) => {
    const ang = lerp(2.8, 0.22, p);
    const W = withX(lc(f.S[i], 1, f.sag(ang), 0.561), s * 0.1);
    return { W, pole: lc(f.R, s, f.F, -0.4) };
  }),
  props: (D, p, f, a) => {
    const mid = vlerp(a[0].W, a[1].W, 0.5);
    const knot = lc(mid, 1, nrm(V(0, 2.12, 0.95).sub(mid)), 0.08);
    D.rod(knot, V(0, 2.12, 0.95), 0.006, D.m.cable);
    D.rod(knot, a[0].W, 0.012, D.m.rope);
    D.rod(knot, a[1].W, 0.012, D.m.rope);
    D.rod(V(0, 0, 1.05), V(0, 2.25, 1.05), 0.045, D.m.frame);
    D.sphere(V(0, 2.14, 0.98), 0.05, D.m.frame);
  },
};

/* ===== APERTURAS (pec deck / reverse fly) ===== */
// Brazo casi recto con el codo ligeramente flexionado y fijo (longitud mano-hombro constante).
function flyArms(f, beta, down) {
  return SIDES.map((s, i) => {
    const dir = nrm(lc(f.F, Math.cos(beta), f.R, s * Math.sin(beta), f.U, -down));
    return { W: lc(f.S[i], 1, dir, 0.561), pole: lc(f.U, -0.5, f.F, -0.6) };
  });
}

// Reverse fly: pecho apoyado · brazos a la altura de los hombros · abre guiando con los codos
// hasta quedar en línea con el torso · sin juntar de más las escápulas.
A.reverse_fly = {
  posture: 'seat', theta: 0.15, view: [165, 22], hi: ['delt'], hold: 0.6,
  arms: (p, f) => flyArms(f, lerp(0.12, 1.57, p), 0.1),
  props: (D, p, f, a) => {
    D.box(lc(f.P, 1, f.U, 0.33, f.F, 0.16), [0.32, 0.42, 0.06], f.q, D.m.pad);
    D.box(V(0, 0.47, 0.02), [0.36, 0.06, 0.36], null, D.m.pad);
    D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
    D.box(V(0, 0.95, 0.72), [0.26, 1.9, 0.18], null, D.m.frame);
    a.forEach((arm) => D.rod(lc(arm.W, 1, Y, -0.08), lc(arm.W, 1, Y, 0.08), 0.018, D.m.metal));
  },
};

// Pec deck: espalda pegada y pecho alto · junta en arco delante del pecho · aprieta 1 s
// · abre hasta estirar sin pasar de la línea de los hombros.
A.pec_deck = {
  posture: 'seat', theta: -0.05, view: [30, 15], hi: ['pecs'], hold: 1.0,
  scap: () => [-0.01, -0.02],
  arms: (p, f) => flyArms(f, lerp(1.52, 0.22, p), 0.06),
  props: (D, p, f, a) => {
    D.box(lc(f.P, 1, f.U, 0.35, f.F, -0.15), [0.32, 0.62, 0.06], f.q, D.m.pad);
    D.box(V(0, 0.47, 0.02), [0.36, 0.06, 0.36], null, D.m.pad);
    D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
    D.box(V(0, 1.0, -0.42), [0.3, 2.0, 0.18], null, D.m.frame);
    a.forEach((arm, i) => {
      D.rod(lc(arm.W, 1, Y, -0.08), lc(arm.W, 1, Y, 0.08), 0.018, D.m.metal);
      D.rod(lc(arm.W, 1, Y, 0.08), V(SIDES[i] * 0.05, 1.62, -0.35), 0.014, D.m.frame);
    });
  },
};

/* ===== HOMBRO LATERAL ===== */
function dumbbell(D, c, axis) {
  const ax = nrm(axis);
  D.rod(lc(c, 1, ax, -0.07), lc(c, 1, ax, 0.07), 0.014, D.m.metal);
  D.rod(lc(c, 1, ax, -0.1), lc(c, 1, ax, -0.06), 0.045, D.m.metal);
  D.rod(lc(c, 1, ax, 0.06), lc(c, 1, ax, 0.1), 0.045, D.m.metal);
}
// Dirección del brazo en elevación lateral, en ejes del mundo: γ = 0 colgando, π/2 a la altura del hombro.
const latDir = (g, s, fwd) => nrm(V(s * Math.sin(g), -Math.cos(g), fwd));

// Laterales en polea: de lado a la polea y torso inclinado hacia ella · codo un poco flexionado y fijo
// · el cable cruza por delante · sube guiando con el codo hasta la altura del hombro, no más.
A.lateral = {
  posture: 'stand', theta: 0.05, roll: 0.14, view: [12, 8], hi: ['delt'],
  arms: (p, f) => [
    { W: V(-0.52, 1.12, 0.06), pole: V(-0.5, -1, 0) },
    { W: lc(f.S[1], 1, latDir(lerp(-0.15, 1.52, p), 1, 0.2), 0.561), pole: V(0.2, 0.35, -0.6) },
  ],
  props: (D, p, f, a) => {
    D.rod(V(-0.6, 0, 0.06), V(-0.6, 1.95, 0.06), 0.035, D.m.frame);
    D.sphere(V(-0.54, 0.18, 0.12), 0.045, D.m.frame);
    const W = a[1].W;
    D.rod(V(-0.54, 0.18, 0.12), W, 0.006, D.m.cable);
    D.rod(lc(W, 1, f.F, -0.05), lc(W, 1, f.F, 0.05), 0.016, D.m.metal);
  },
};

// Laterales con mancuernas: torso ~10° adelante · codos un poco flexionados y fijos
// · suben guiando con los codos hasta la altura de los hombros · bajada controlada sin descansar abajo.
A.lateral_db = {
  posture: 'stand', theta: 0.17, view: [18, 8], hi: ['delt'],
  arms: (p, f) => SIDES.map((s, i) => ({ W: lc(f.S[i], 1, latDir(lerp(0.14, 1.52, p), s, 0.22), 0.561), pole: V(s * 0.2, 0.35, -0.6) })),
  props: (D, p, f, a) => a.forEach((arm) => dumbbell(D, lc(arm.W, 1, nrm(arm.W.clone().sub(arm.E)), 0.05), f.F)),
};

/* ===== BÍCEPS (codo fijo: cinemática directa) ===== */
// Codos pegados a los costados y quietos: el codo se fija y solo gira el antebrazo.
function curlArms(f, p, xs, d0, d1) {
  return SIDES.map((s, i) => {
    const E = withX(lc(f.S[i], 1, f.U, -UPPER), s * 0.18);
    const W = withX(lc(E, 1, f.sag(lerp(d0, d1, p)), FORE), s * xs);
    return { E, W };
  });
}

// Curl EZ: de pie · codos fijos · sube hasta antebrazo casi vertical · baja hasta estirar del todo.
A.curl = {
  posture: 'stand', theta: 0, view: [70, 6], hi: ['upperArm'],
  arms: (p, f) => curlArms(f, p, 0.17, 0.06, 2.5),
  props: (D, p, f, a) => {
    D.rod(lc(a[0].W, 1, f.R, -0.14), lc(a[1].W, 1, f.R, 0.14), 0.014, D.m.metal);
    D.rod(lc(a[0].W, 1, f.R, -0.2), lc(a[0].W, 1, f.R, -0.15), 0.075, D.m.metal);
    D.rod(lc(a[1].W, 1, f.R, 0.15), lc(a[1].W, 1, f.R, 0.2), 0.075, D.m.metal);
  },
};

// Curl martillo: agarre neutro · codos fijos · sube casi hasta el hombro.
A.hammer = {
  posture: 'stand', theta: 0, view: [60, 6], hi: ['upperArm', 'forearm'],
  arms: (p, f) => curlArms(f, p, 0.19, 0.06, 2.45),
  props: (D, p, f, a) => a.forEach((arm) => {
    const fore = nrm(arm.W.clone().sub(arm.E));
    dumbbell(D, lc(arm.W, 1, fore, 0.05), nrm(V().crossVectors(fore, f.R)));
  }),
};

function inclineBench(D, f) {
  D.box(lc(f.P, 1, f.U, 0.32, f.F, -0.15), [0.32, 0.86, 0.07], f.q, D.m.pad);
  D.box(V(0, 0.47, 0.12), [0.32, 0.07, 0.36], null, D.m.pad);
  D.rod(V(0, 0, 0.1), V(0, 0.44, 0.1), 0.035, D.m.frame);
  D.rod(V(0, 0, -0.55), lc(f.P, 1, f.U, 0.6, f.F, -0.18), 0.03, D.m.frame);
}

// Curl inclinado: banco a ~50° · brazos colgando por detrás del torso, verticales · el codo no se adelanta
// · baja hasta estirar del todo (estiramiento de la cabeza larga).
A.curl_incline = {
  posture: 'incline', theta: -0.8, view: [75, 10], hi: ['upperArm'],
  arms: (p, f) => SIDES.map((s, i) => {
    const E = lc(f.S[i], 1, V(0, -UPPER, 0), 1);
    const d = lerp(0.05, 2.3, p);
    return { E, W: lc(E, 1, V(0, -Math.cos(d), Math.sin(d)), FORE) };
  }),
  props: (D, p, f, a) => {
    inclineBench(D, f);
    a.forEach((arm) => dumbbell(D, lc(arm.W, 1, nrm(arm.W.clone().sub(arm.E)), 0.05), f.R));
  },
};

// Curl predicador: axila arriba del cojín · brazo apoyado todo el recorrido · baja casi hasta estirar.
A.preacher = {
  posture: 'seat', theta: 0.2, view: [75, 12], hi: ['upperArm'],
  arms: (p, f) => SIDES.map((s, i) => {
    const E = withX(lc(f.S[i], 1, f.sag(0.85), UPPER), s * 0.16);
    const W = withX(lc(E, 1, f.sag(lerp(1.0, 2.75, p)), FORE), s * 0.15);
    return { E, W };
  }),
  props: (D, p, f, a) => {
    const u = f.sag(0.85);
    const n = f.sag(0.85 - Math.PI / 2);
    const z = V().crossVectors(f.R, u);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, u, z));
    const c = lc(vlerp(f.S[0], f.S[1], 0.5), 1, u, 0.17, n, 0.07);
    D.box(c, [0.42, 0.34, 0.06], q, D.m.pad);
    D.rod(V(0, 0, c.z), lc(c, 1, n, 0.04), 0.035, D.m.frame);
    D.box(V(0, 0.47, 0.02), [0.36, 0.06, 0.36], null, D.m.pad);
    D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
    D.rod(lc(a[0].W, 1, f.R, -0.06), lc(a[1].W, 1, f.R, 0.06), 0.016, D.m.metal);
  },
};

/* ===== PECHO ===== */
function flatBench(D) {
  D.box(V(0, 0.4, -0.15), [0.3, 0.09, 1.25], null, D.m.pad);
  D.rod(V(0, 0, 0.35), V(0, 0.36, 0.35), 0.035, D.m.frame);
  D.rod(V(0, 0, -0.65), V(0, 0.36, -0.65), 0.035, D.m.frame);
}
function barbell(D, L, R, plates = true) {
  const ax = nrm(R.clone().sub(L));
  D.rod(lc(L, 1, ax, -0.55), lc(R, 1, ax, 0.55), 0.014, D.m.metal);
  if (plates) {
    D.rod(lc(L, 1, ax, -0.42), lc(L, 1, ax, -0.34), 0.18, D.m.plate);
    D.rod(lc(R, 1, ax, 0.34), lc(R, 1, ax, 0.42), 0.18, D.m.plate);
  }
}
// Codos a ~45–60° del torso en los presses.
const pressPole = (f, s) => lc(f.F, -1, f.U, -0.5, f.R, s * 0.6);

// Press banca: escápulas juntas y abajo (fijas) · agarre algo más ancho que hombros · baja hasta la
// parte media-baja del pecho tocándolo sin rebotar · sube hacia arriba y un poco atrás (sobre los hombros).
A.bench = {
  posture: 'bench', theta: -Math.PI / 2, view: [35, 30], hi: ['pecs'],
  scap: () => [-0.015, -0.02],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const bot = withX(lc(S, 1, f.F, 0.15, f.U, -0.1), s * 0.31);
    const top = withX(lc(S, 1, f.F, 0.556), s * 0.31);
    return { W: vlerp(bot, top, p), pole: pressPole(f, s) };
  }),
  props: (D, p, f, a) => {
    flatBench(D);
    SIDES.forEach((s) => {
      D.rod(V(s * 0.55, 0, -0.62), V(s * 0.55, 1.2, -0.62), 0.03, D.m.frame);
      D.rod(V(s * 0.55, 1.02, -0.62), V(s * 0.55, 1.02, -0.52), 0.02, D.m.frame);
    });
    barbell(D, a[0].W, a[1].W);
  },
};

// Press inclinado mancuernas: banco ~30° · abajo a los lados del pecho con estiramiento
// · arriba juntándolas sin chocar · giro de neutro a supino.
A.incline_press = {
  posture: 'incline', theta: -1.05, view: [60, 18], hi: ['pecs'],
  scap: () => [-0.015, -0.02],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const bot = withX(lc(S, 1, f.F, 0.08, f.U, -0.05), s * 0.32);
    const top = withX(lc(S, 1, f.F, 0.56, f.U, -0.03), s * 0.1);
    return { W: vlerp(bot, top, p), pole: pressPole(f, s) };
  }),
  props: (D, p, f, a) => {
    inclineBench(D, f);
    a.forEach((arm) => dumbbell(D, lc(arm.W, 1, f.F, 0.04), lc(f.U, 1 - p * 0.6, f.R, p * 0.8)));
  },
};

// Press inclinado con barra/máquina: baja a la parte alta del pecho · no bloquea del todo arriba.
A.incline_press_bar = {
  ...A.incline_press,
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const bot = withX(lc(S, 1, f.F, 0.15, f.U, -0.04), s * 0.3);
    const top = withX(lc(S, 1, f.F, 0.555, f.U, -0.02), s * 0.3);
    return { W: vlerp(bot, top, p), pole: pressPole(f, s) };
  }),
  props: (D, p, f, a) => { inclineBench(D, f); barbell(D, a[0].W, a[1].W); },
};

/* ===== TRÍCEPS (codo fijo) ===== */
// Antebrazo que gira alrededor del codo en el plano del brazo: t = 0 brazo recto,
// t > 0 se dobla hacia «toward» (p. ej. hacia la cabeza o hacia atrás).
function hinge(E, S, toward, t) {
  const u = nrm(E.clone().sub(S));
  const perp = nrm(toward.clone().addScaledVector(u, -toward.dot(u)));
  return lc(E, 1, nrm(lc(u, Math.cos(t), perp, Math.sin(t))), FORE);
}
// Press francés: brazos inclinados ~20° hacia atrás, no verticales · solo se dobla el codo
// · barra hacia la frente / detrás de la cabeza · codos apuntando adelante, sin abrir.
A.skullcrusher = {
  posture: 'bench', theta: -Math.PI / 2, view: [80, 18], hi: ['upperArm'],
  arms: (p, f) => SIDES.map((s, i) => {
    const E = withX(lc(f.S[i], 1, lc(f.F, Math.cos(0.35), f.U, Math.sin(0.35)), UPPER), s * 0.15);
    return { E, W: hinge(E, f.S[i], f.U, lerp(1.75, 0, p)) };
  }),
  props: (D, p, f, a) => { flatBench(D); barbell(D, a[0].W, a[1].W, false); },
};

// Extensión sobre la cabeza: pie adelantado y torso algo inclinado · codos junto a la cabeza y quietos
// · extiende del todo · vuelve hasta que el antebrazo toque el bíceps (estiramiento máximo).
A.overhead_ext = {
  posture: 'stagger', theta: 0.3, view: [80, 8], hi: ['upperArm'],
  arms: (p, f) => SIDES.map((s, i) => {
    const E = withX(lc(f.S[i], 1, lc(f.U, Math.cos(0.3), f.F, Math.sin(0.3)), UPPER), s * 0.12);
    return { E, W: hinge(E, f.S[i], lc(f.F, -1), lerp(2.8, 0, p)) };
  }),
  props: (D, p, f, a) => {
    const mid = vlerp(a[0].W, a[1].W, 0.5);
    const anchor = V(0, 1.0, -0.8);
    const knot = lc(mid, 1, nrm(anchor.clone().sub(mid)), 0.08);
    D.rod(knot, anchor, 0.006, D.m.cable);
    D.rod(knot, a[0].W, 0.012, D.m.rope);
    D.rod(knot, a[1].W, 0.012, D.m.rope);
    D.rod(V(0, 0, -0.88), V(0, 2.1, -0.88), 0.045, D.m.frame);
    D.sphere(V(0, 1.0, -0.84), 0.045, D.m.frame);
  },
};

/* ===== HOMBRO (press) ===== */
// Press militar: respaldo casi vertical · empieza a la altura de las orejas con agarre neutro
// · sube girando a prono hasta casi estirar · codos algo adelantados (plano escapular).
A.shoulder_press = {
  posture: 'seat', theta: -0.12, view: [30, 10], hi: ['delt'],
  arms: (p, f) => SIDES.map((s, i) => {
    const S = f.S[i];
    const bot = lc(S, 1, f.R, s * 0.13, f.U, 0.12, f.F, 0.07);
    const top = lc(S, 1, f.U, 0.562, f.R, -s * 0.07, f.F, 0.03);
    return { W: vlerp(bot, top, p), pole: lc(f.R, s, f.U, -0.4, f.F, 0.25) };
  }),
  props: (D, p, f, a) => {
    D.box(lc(f.P, 1, f.U, 0.38, f.F, -0.15), [0.34, 0.8, 0.06], f.q, D.m.pad);
    D.box(V(0, 0.47, 0.02), [0.36, 0.06, 0.36], null, D.m.pad);
    D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
    a.forEach((arm) => dumbbell(D, lc(arm.W, 1, f.U, 0.04), lc(f.F, 1 - p, f.R, p)));
  },
};

/* ===== ANTEBRAZO ===== */
// Curl de muñeca: antebrazo APOYADO en el muslo y quieto, muñeca fuera de la rodilla
// · solo se mueve la muñeca · abajo la mano se abre un poco para estirar.
function wristAnim(downDir, upDir) {
  return {
    posture: 'seat', theta: 0.35, view: [70, 18], hi: ['forearm'], dist: 2.4, target: V(0.05, 0.75, 0.3),
    arms: (p) => [
      { E: V(-0.11, 0.665, 0.12), W: V(-0.11, 0.665, 0.39), hand: nrm(V(0, -0.3, 1)) },
      { E: V(0.11, 0.67, 0.15), W: V(0.11, 0.67, 0.42), hand: nrm(vlerp(downDir, upDir, p)) },
    ],
    props: (D, p, f, a) => {
      D.box(V(0, 0.47, 0.02), [0.4, 0.06, 0.36], null, D.m.pad);
      D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
      dumbbell(D, lc(a[1].W, 1, a[1].hand, 0.075), f.R);
    },
  };
}
A.wrist_curl = wristAnim(nrm(V(0, -0.9, 0.42)), nrm(V(0, 0.65, 0.76)));
A.wrist_curl_rev = wristAnim(nrm(V(0, -0.85, 0.5)), nrm(V(0, 0.4, 0.92)));

// Handgrip: cierra del todo y aprieta 1 s · abre despacio en 2 s.
A.grip = {
  posture: 'seat', theta: 0.15, view: [55, 14], hi: ['forearm'], dist: 2.6, target: V(0.05, 0.8, 0.3), hold: 1.0,
  arms: (p, f) => [
    { E: V(-0.11, 0.665, 0.12), W: V(-0.11, 0.665, 0.39), hand: nrm(V(0, -0.3, 1)) },
    { W: lc(f.S[1], 1, f.F, 0.36, f.U, -0.22), pole: V(0.3, -1, -0.3), hand: nrm(lc(f.F, 1, f.U, 0.1)), squeeze: p },
  ],
  props: (D, p, f, a) => {
    D.box(V(0, 0.47, 0.02), [0.4, 0.06, 0.36], null, D.m.pad);
    D.rod(V(0, 0, 0.02), V(0, 0.44, 0.02), 0.035, D.m.frame);
    const c = lc(a[1].W, 1, a[1].hand, 0.06);
    const gap = lerp(0.05, 0.012, p);
    const h1 = lc(c, 1, f.U, gap / 2), h2 = lc(c, 1, f.U, -gap / 2);
    D.rod(lc(h1, 1, f.R, -0.06), lc(h1, 1, f.R, 0.06), 0.013, D.m.metal);
    D.rod(lc(h2, 1, f.R, -0.06), lc(h2, 1, f.R, 0.06), 0.013, D.m.metal);
    D.rod(lc(h1, 1, f.R, 0.06), lc(h2, 1, f.R, 0.06), 0.006, D.m.cable);
  },
};

/* ---------- escena ---------- */
let renderer, scene, camera, pools, mats, raf = 0, current = null, container = null, ro = null;
let az = 0, el = 0, t0 = 0, dragging = null;
const BASE_COLOR = 0xd9d5cc;

class Pool {
  constructor(geo) { this.geo = geo; this.items = []; this.i = 0; }
  get(mat) {
    let m = this.items[this.i];
    if (!m) { m = new THREE.Mesh(this.geo, mat); m.castShadow = true; scene.add(m); this.items.push(m); }
    m.material = mat; m.visible = true; m.quaternion.identity(); this.i++;
    return m;
  }
  reset() { this.i = 0; }
  hideRest() { for (let k = this.i; k < this.items.length; k++) this.items[k].visible = false; }
}

function makeDrawer() {
  return {
    m: mats,
    rod(a, b, r, mat) {
      const d = b.clone().sub(a); const len = d.length(); if (len < 1e-5) return;
      const m = pools.cyl.get(mat);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(Y, d.divideScalar(len));
      m.scale.set(r, len, r);
    },
    sphere(c, r, mat) { const m = pools.sph.get(mat); m.position.copy(c); m.scale.setScalar(r); },
    ell(c, sx, sy, sz, q, mat) { const m = pools.sph.get(mat); m.position.copy(c); if (q) m.quaternion.copy(q); m.scale.set(sx, sy, sz); },
    box(c, [sx, sy, sz], q, mat) { const m = pools.box.get(mat); m.position.copy(c); if (q) m.quaternion.copy(q); m.scale.set(sx, sy, sz); },
  };
}

function init() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'viewer3d';
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1a, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2.2, 4.5, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, near: 0.5, far: 12 });
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff6a3d, 1.4);
  rim.position.set(-3, 2.5, -3);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.ShadowMaterial({ opacity: 0.45 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.262, 96), new THREE.MeshBasicMaterial({ color: 0x3a3a3a }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; scene.add(ring);

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
  mats = {
    body: std(BASE_COLOR, { roughness: 0.55 }),
    joint: std(0xb7b2a8, { roughness: 0.5 }),
    hi: std(0xff4f1f, { emissive: 0xff4f1f, emissiveIntensity: 0.2, roughness: 0.45 }),
    metal: std(0x2b2b30, { metalness: 0.75, roughness: 0.3 }),
    plate: std(0x18181b, { metalness: 0.3, roughness: 0.5 }),
    frame: std(0x3b3b42, { metalness: 0.4, roughness: 0.55 }),
    pad: std(0x1c1c20, { roughness: 0.9 }),
    cable: std(0x0e0e10, { roughness: 0.4 }),
    rope: std(0x6b6b70, { roughness: 0.9 }),
  };
  pools = {
    cyl: new Pool(new THREE.CylinderGeometry(1, 1, 1, 20)),
    sph: new Pool(new THREE.SphereGeometry(1, 28, 18)),
    box: new Pool(new THREE.BoxGeometry(1, 1, 1)),
  };

  const el3d = renderer.domElement;
  el3d.style.touchAction = 'pan-y';
  el3d.addEventListener('pointerdown', (e) => { dragging = { x: e.clientX, y: e.clientY, az, el }; });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    az = dragging.az - (e.clientX - dragging.x) * 0.45;
    el = Math.max(-5, Math.min(60, dragging.el + (e.clientY - dragging.y) * 0.25));
  });
  window.addEventListener('pointerup', () => { dragging = null; });
  window.addEventListener('pointercancel', () => { dragging = null; });
  el3d.addEventListener('dblclick', () => { if (current) [az, el] = current.view; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (container?.isConnected) loop(); });
}

// Fase del bucle (tempo de la técnica): subida 1 s · pausa arriba · bajada 2,2 s · abajo 0,4 s
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
function phase(t) {
  const T = [1.0, current.hold ?? 0.35, 2.2, current.bottom ?? 0.4];
  const TT = T.reduce((a, b) => a + b, 0);
  let x = t % TT;
  if (x < T[0]) return ease(x / T[0]);
  x -= T[0]; if (x < T[1]) return 1;
  x -= T[1]; if (x < T[2]) return 1 - ease(x / T[2]);
  return 0;
}

function drawFrame(p) {
  const ex = current;
  for (const k in pools) pools[k].reset();
  const D = makeDrawer();
  const P = (ex.pelvis || PELVIS[ex.posture]).clone();
  const f = frame(ex.theta, P, ex.roll || 0, ex.scap ? ex.scap(p) : [0, 0]);
  const hi = new Set(ex.hi);
  mats.hi.emissiveIntensity = 0.12 + 0.55 * p;
  const M = (part) => (hi.has(part) ? mats.hi : mats.body);

  // torso
  D.ell(lc(P, 1, f.U, 0.02), 0.17, 0.1, 0.11, f.q, mats.body);
  D.ell(lc(P, 1, f.U, 0.18), 0.14, 0.15, 0.1, f.q, mats.body);
  D.ell(lc(P, 1, f.U, 0.37), 0.19, 0.15, 0.115, f.q, mats.body);
  SIDES.forEach((s) => {
    D.ell(lc(P, 1, f.U, 0.4, f.F, 0.075, f.R, s * 0.085), 0.085, 0.062, 0.04, f.q, M('pecs'));
    D.ell(lc(P, 1, f.U, 0.29, f.F, -0.035, f.R, s * 0.145), 0.055, 0.15, 0.08, f.q, M('lats'));
  });
  // cuello y cabeza
  D.rod(f.C, lc(f.C, 1, f.U, 0.11), 0.045, mats.joint);
  D.ell(lc(f.C, 1, f.U, 0.21, f.F, 0.01), 0.085, 0.112, 0.095, f.q, mats.body);
  D.ell(lc(f.C, 1, f.U, 0.2, f.F, 0.085), 0.03, 0.022, 0.02, f.q, mats.joint);

  // brazos
  const arms = ex.arms(p, f).map((a, i) => {
    // Con a.E el codo va exactamente donde marca la técnica (codo fijo); si no, cinemática inversa.
    const sol = a.E ? { S: f.S[i], E: a.E, W: a.W } : solveArm(f.S[i], a.W, a.pole);
    return { ...a, ...sol };
  });
  arms.forEach((a) => {
    const fore = nrm(a.W.clone().sub(a.E));
    a.handDir = a.hand || fore;
    D.sphere(a.S, 0.068, M('delt'));
    D.rod(a.S, a.E, 0.05, M('upperArm'));
    D.sphere(a.E, 0.043, mats.joint);
    D.rod(a.E, a.W, 0.04, M('forearm'));
    D.sphere(a.W, 0.031, mats.joint);
    const sq = a.squeeze != null ? lerp(1, 0.75, a.squeeze) : 1;
    const hq = new THREE.Quaternion().setFromUnitVectors(Y, a.handDir);
    D.ell(lc(a.W, 1, a.handDir, 0.055), 0.032 * sq, 0.055, 0.022, hq, mats.body);
  });

  // piernas
  legs(ex.posture, P).forEach((l) => {
    D.sphere(l.hip, 0.07, mats.joint);
    D.rod(l.hip, l.knee, 0.066, mats.body);
    D.sphere(l.knee, 0.05, mats.joint);
    D.rod(l.knee, l.ankle, 0.048, mats.body);
    D.sphere(l.ankle, 0.034, mats.joint);
    const fd = l.toe.clone().sub(l.ankle);
    D.ell(lc(l.ankle, 1, fd, 0.55), 0.045, fd.length() * 0.62, 0.03, new THREE.Quaternion().setFromUnitVectors(Y, nrm(fd)), mats.body);
  });

  if (ex.props) ex.props(D, p, f, arms);
  for (const k in pools) pools[k].hideRest();
}

function placeCamera() {
  const tgt = (current.target || TARGET[current.posture]);
  const dist = current.dist || 3.7;
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  camera.position.set(tgt.x + dist * Math.cos(e) * Math.sin(a), tgt.y + dist * Math.sin(e), tgt.z + dist * Math.cos(e) * Math.cos(a));
  camera.lookAt(tgt);
}

function resize() {
  if (!container) return;
  const w = container.clientWidth, h = container.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function loop() {
  cancelAnimationFrame(raf);
  const tick = (now) => {
    if (!container || !container.isConnected) { raf = 0; return; }
    if (!t0) t0 = now;
    drawFrame(freezeP != null ? freezeP : phase((now - t0) / 1000));
    placeCamera();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
function stop() { cancelAnimationFrame(raf); raf = 0; }

export function hasAnim(name) { return !!A[name]; }
// Solo para pruebas: articulaciones calculadas de una animación en la fase p.
export function debugPose(name, p) {
  const ex = A[name];
  const P = (ex.pelvis || PELVIS[ex.posture]).clone();
  const f = frame(ex.theta, P, ex.roll || 0, ex.scap ? ex.scap(p) : [0, 0]);
  const arms = ex.arms(p, f).map((a, i) => (a.E ? { S: f.S[i], E: a.E, W: a.W } : solveArm(f.S[i], a.W, a.pole)));
  return { f, arms };
}
let freezeP = null;
// Solo para pruebas: congela la animación en una fase (0–1) o null para reanudar.
export function freeze(p) { freezeP = p; }
export function setView(a, e) { az = a; el = e; }
// Solo para pruebas: dibuja una animación en una fase concreta sobre un contexto 2D.
export function drawStill(ctx, x, y, w, h, name, p) {
  if (!renderer) init();
  stop();
  current = A[name]; [az, el] = current.view;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  drawFrame(p); placeCamera(); renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, x, y, w, h);
}

export function mountViewer(host, animName) {
  if (!A[animName]) return false;
  if (!renderer) init();
  if (container !== host) {
    container = host;
    host.appendChild(renderer.domElement);
    ro?.disconnect();
    ro = new ResizeObserver(resize);
    ro.observe(host);
  }
  if (current !== A[animName]) {
    current = A[animName];
    [az, el] = current.view;
    t0 = 0;
  }
  resize();
  loop();
  return true;
}
