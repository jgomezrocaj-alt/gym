// Comprueba numéricamente que cada animación cumple los puntos clave de su técnica.
// Uso: node tools/check-anims.mjs
import { debugPose } from '../js/viewer3d.js';

const deg = (r) => (r * 180) / Math.PI;
function flex(a) { // flexión del codo en grados (0 = brazo recto)
  const u = a.E.clone().sub(a.S).normalize();
  const fo = a.W.clone().sub(a.E).normalize();
  return deg(Math.acos(Math.max(-1, Math.min(1, u.dot(fo)))));
}
const upperLen = (a) => a.E.distanceTo(a.S);
const pose = (n, p) => debugPose(n, p);
const R = (n, p, i = 1) => pose(n, p).arms[i];
const results = [];
function check(name, desc, ok, val) { results.push({ name, desc, ok, val }); }
const fx = (v) => (typeof v === 'number' ? v.toFixed(1) : v);

// Elbow fijo en los ejercicios de codo fijo: el codo no se mueve entre p=0 y p=1
for (const n of ['curl', 'hammer', 'curl_incline', 'preacher', 'skullcrusher', 'overhead_ext', 'wrist_curl', 'wrist_curl_rev']) {
  const d = R(n, 0).E.distanceTo(R(n, 1).E);
  check(n, 'codo quieto (cm movido)', d < 0.005, d * 100);
  const L = upperLen(R(n, 0.5));
  check(n, 'brazo con su longitud (cm)', Math.abs(L - 0.3) < 0.03, L * 100);
}
// Rangos de flexión del codo
const rng = [
  ['curl', 'abajo estirado (<10°)', 0, (v) => v < 10], ['curl', 'arriba antebrazo casi vertical (>130°)', 1, (v) => v > 130],
  ['hammer', 'abajo estirado (<10°)', 0, (v) => v < 10], ['hammer', 'arriba (>125°)', 1, (v) => v > 125],
  ['curl_incline', 'abajo estirado (<8°)', 0, (v) => v < 8], ['curl_incline', 'arriba (>120°)', 1, (v) => v > 120],
  ['preacher', 'abajo casi estirado (<15°)', 0, (v) => v < 15], ['preacher', 'arriba (>95°)', 1, (v) => v > 95],
  ['overhead_ext', 'abajo antebrazo toca bíceps (>160°)', 0, (v) => v > 160], ['overhead_ext', 'arriba estirado (<5°)', 1, (v) => v < 5],
  ['skullcrusher', 'abajo (>85°)', 0, (v) => v > 85], ['skullcrusher', 'arriba estirado (<5°)', 1, (v) => v < 5],
  ['pulldown', 'arriba brazos casi rectos (<20°)', 0, (v) => v < 20], ['pulldown_narrow', 'arriba brazos casi rectos (<20°)', 0, (v) => v < 20],
  ['row', 'estirado brazos casi rectos (<20°)', 0, (v) => v < 20], ['row_wide', 'estirado brazos casi rectos (<20°)', 0, (v) => v < 20],
  ['bench', 'arriba casi bloqueado (<15°)', 1, (v) => v < 15], ['incline_press', 'arriba casi bloqueado (<15°)', 1, (v) => v < 15],
  ['shoulder_press', 'arriba casi estirado (<15°)', 1, (v) => v < 15],
];
for (const [n, d, p, f] of rng) { const v = flex(R(n, p)); check(n, `codo ${d}`, f(v), v); }

// Codo ligeramente flexionado y FIJO en aperturas, pullover y laterales
for (const n of ['pec_deck', 'reverse_fly', 'pullover', 'lateral_db', 'lateral']) {
  const a = flex(R(n, 0)), b = flex(R(n, 1));
  check(n, 'codo algo flexionado (5–30°)', a > 5 && a < 30 && b > 5 && b < 30, `${a.toFixed(0)}° / ${b.toFixed(0)}°`);
  check(n, 'flexión del codo constante (<6° de cambio)', Math.abs(a - b) < 6, Math.abs(a - b));
}

// Laterales: arriba la mano a la altura del hombro (±6 cm), no más
for (const n of ['lateral', 'lateral_db']) {
  const a = R(n, 1);
  const dy = (a.W.y - a.S.y) * 100;
  check(n, 'mano a la altura del hombro arriba (cm)', dy > -8 && dy < 4, dy);
  const e = (a.E.y - a.W.y) * 100;
  check(n, 'guía el codo: codo a la altura de la mano o más (cm)', e > -2, e);
}

// Jalones: barra a la parte alta del pecho y hombros que bajan primero
for (const n of ['pulldown', 'pulldown_narrow']) {
  const { f, arms } = pose(n, 1);
  const dy = (arms[1].W.y - f.C.y) * 100;
  check(n, 'barra a la altura de la parte alta del pecho (cm bajo el cuello)', dy < 0 && dy > -20, dy);
  const s0 = pose(n, 0).arms[1].S.y, s05 = pose(n, 0.4).arms[1].S.y;
  check(n, 'los hombros bajan en la primera parte del tirón (cm)', (s0 - s05) * 100 > 4, (s0 - s05) * 100);
}
// Remos: escápulas adelante al estirar y juntas al final
for (const n of ['row', 'row_wide']) {
  const a = pose(n, 0), b = pose(n, 1);
  const d = a.arms[1].S.clone().sub(b.arms[1].S).dot(a.f.F) * 100;
  check(n, 'retracción escapular (cm)', d > 6, d);
  const elbowBack = b.arms[1].E.clone().sub(b.arms[1].S).dot(b.f.F) * 100;
  check(n, 'codos por detrás del torso al final (cm)', elbowBack < -5, elbowBack);
}
// Press banca: la barra toca el pecho (superficie ~13–17 cm sobre la línea de hombros)
{
  const { f, arms } = pose('bench', 0);
  const h = arms[1].W.clone().sub(arms[1].S).dot(f.F) * 100;
  check('bench', 'barra en el pecho abajo (cm sobre los hombros)', h > 12 && h < 18, h);
  const foot = arms[1].W.clone().sub(arms[1].S).dot(f.U) * 100;
  check('bench', 'abajo en la parte media-baja del pecho (cm hacia los pies)', foot < -6, foot);
  const el = arms[1].E.clone().sub(arms[1].S).normalize();
  const abd = deg(Math.acos(Math.abs(el.dot(f.U))));
  check('bench', 'codos a 45–65° del torso', abd > 40 && abd < 68, abd);
}
// Pec deck: abierto sin pasar de la línea de los hombros
{
  const { f, arms } = pose('pec_deck', 0);
  const back = arms[1].W.clone().sub(arms[1].S).dot(f.F) * 100;
  check('pec_deck', 'abierto sin pasar de la línea de los hombros (cm delante)', back > -2, back);
  const r = pose('reverse_fly', 1);
  const b2 = r.arms[1].W.clone().sub(r.arms[1].S).dot(r.f.F) * 100;
  check('reverse_fly', 'abre hasta la línea del torso, no más (cm)', b2 > -4 && b2 < 6, b2);
}
// Pullover: abajo las manos llegan a los muslos; arriba por encima de la cabeza
{
  const lo = pose('pullover', 1), hi = pose('pullover', 0);
  check('pullover', 'abajo manos junto a los muslos (cm sobre la cadera)', (lo.arms[1].W.y - lo.f.P.y) * 100 < 10, (lo.arms[1].W.y - lo.f.P.y) * 100);
  check('pullover', 'arriba manos por encima de la cabeza (cm sobre hombros)', (hi.arms[1].W.y - hi.arms[1].S.y) * 100 > 25, (hi.arms[1].W.y - hi.arms[1].S.y) * 100);
}
// Press militar: empieza a la altura de las orejas
{
  const { arms } = pose('shoulder_press', 0);
  const dy = (arms[1].W.y - arms[1].S.y) * 100;
  check('shoulder_press', 'abajo mancuernas a la altura de las orejas (cm sobre hombro)', dy > 6 && dy < 20, dy);
}

let bad = 0;
for (const r of results) { if (!r.ok) bad++; console.log(`${r.ok ? 'OK  ' : 'FALLA'} ${r.name.padEnd(16)} ${r.desc}: ${fx(r.val)}`); }
console.log(`\n${results.length - bad}/${results.length} comprobaciones correctas`);
process.exitCode = bad ? 1 : 0;
