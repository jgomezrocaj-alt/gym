// Rutina fija (bloque de 8 semanas + 1 de descarga).
// Ejercicios: biblioteca. Días: bloques (single o pair) con la prescripción.

export const EXERCISES = {
  jalon_prono_ancho: {
    name: 'Jalón al pecho',
    variant: 'Polea alta · agarre prono ancho',
    muscles: ['Dorsal', 'Redondo mayor', 'Bíceps'],
    inc: 2.5,
    anim: 'pulldown',
    technique: [
      'Agarre prono algo más ancho que los hombros. Muslos bien fijados bajo el rodillo.',
      'Pecho alto y una ligera inclinación hacia atrás (10–15°), sin balancearte.',
      'Empieza bajando los hombros, lejos de las orejas, y después tira llevando los codos hacia abajo y hacia los costados.',
      'Baja la barra hasta la parte alta del pecho. El cuello no tira.',
      'Sube en 2–3 s hasta estirar del todo el dorsal arriba, sin soltar la tensión.',
    ],
  },
  remo_cs_45: {
    name: 'Remo chest supported',
    variant: 'Pecho apoyado · agarre vertical a 45°',
    muscles: ['Dorsal', 'Espalda alta', 'Deltoides posterior'],
    inc: 2.5,
    anim: 'row',
    technique: [
      'Pecho pegado al apoyo durante toda la serie. Ajusta el asiento para que las asas queden a la altura de la parte baja del pecho.',
      'Agarre a 45°: codos a medio camino entre pegados y abiertos.',
      'Tira llevando los codos hacia atrás y hacia la cadera, juntando las escápulas al final.',
      'Pausa breve atrás y vuelve en 2–3 s hasta estirar la espalda por completo, dejando que las escápulas se separen.',
      'No despegues el pecho para ganar recorrido.',
    ],
  },
  remo_cs_horizontal: {
    name: 'Remo chest supported',
    variant: 'Pecho apoyado · agarre horizontal (prono)',
    muscles: ['Espalda alta', 'Dorsal', 'Deltoides posterior'],
    inc: 2.5,
    anim: 'row_wide',
    technique: [
      'Pecho pegado al apoyo durante toda la serie.',
      'Agarre horizontal, palmas hacia abajo: los codos salen más abiertos (~60–75°) y se trabaja más la espalda alta.',
      'Tira llevando los codos hacia atrás y hacia fuera, juntando las escápulas.',
      'Vuelve en 2–3 s estirando por completo, con las escápulas separadas delante.',
      'Muñecas neutras y sin encoger los hombros.',
    ],
  },
  pullover_polea: {
    name: 'Pullover en polea alta',
    variant: 'Agarre neutro (cuerda o barra) · brazos casi rectos',
    muscles: ['Dorsal'],
    inc: 2.5,
    anim: 'pullover',
    technique: [
      'De pie frente a la polea, un paso atrás, cadera ligeramente flexionada y torso inclinado ~30°.',
      'Codos ligeramente flexionados y fijos durante todo el movimiento: el codo no se dobla más.',
      'Desde arriba con los brazos estirados, baja la cuerda en arco hasta los muslos llevando los brazos hacia la cadera.',
      'Aprieta el dorsal abajo 1 s.',
      'Sube en 2–3 s hasta notar el dorsal bien estirado arriba.',
    ],
  },
  reverse_fly: {
    name: 'Reverse fly en pec deck',
    variant: 'Pec deck al revés · agarre neutro',
    muscles: ['Deltoides posterior', 'Espalda alta'],
    inc: 2.5,
    anim: 'reverse_fly',
    technique: [
      'Siéntate mirando a la máquina, con el pecho apoyado. Asas a la altura de los hombros.',
      'Brazos casi rectos, codos ligeramente flexionados y fijos.',
      'Abre los brazos en arco hacia atrás, guiando con los codos, hasta que queden en línea con el torso.',
      'No juntes demasiado las escápulas: el trabajo es del hombro trasero, no del trapecio.',
      'Vuelve en 2–3 s sin dejar que el peso descanse.',
    ],
  },
  curl_ez: {
    name: 'Curl con barra EZ',
    variant: 'De pie · agarre supino',
    muscles: ['Bíceps', 'Braquial'],
    inc: 2.5,
    anim: 'curl',
    technique: [
      'De pie, pies a la anchura de la cadera, agarre supino en la parte curva de la barra.',
      'Codos pegados a los costados y quietos: solo se mueve el antebrazo.',
      'Sube hasta que el antebrazo quede casi vertical, sin adelantar los codos.',
      'Baja en 2–3 s hasta estirar el brazo del todo.',
      'Sin balanceo de cadera ni espalda.',
    ],
  },
  curl_inclinado: {
    name: 'Curl inclinado con mancuernas',
    variant: 'Banco a 45–60° · agarre supino',
    muscles: ['Bíceps (cabeza larga)'],
    inc: 2,
    anim: 'curl_incline',
    technique: [
      'Banco a 45–60°, espalda y cabeza apoyadas. Brazos colgando por detrás del torso.',
      'Palmas hacia delante (supino) desde abajo.',
      'Sube sin adelantar los codos: el brazo se queda vertical, apuntando al suelo.',
      'Baja en 2–3 s hasta estirar del todo. Ese estiramiento abajo es lo que hace especial este ejercicio.',
      'Sin rebotar abajo.',
    ],
  },
  press_banca: {
    name: 'Press banca',
    variant: 'Barra libre · agarre prono ancho',
    muscles: ['Pecho', 'Deltoides anterior', 'Tríceps'],
    inc: 2.5,
    anim: 'bench',
    technique: [
      'Ojos debajo de la barra. Escápulas juntas y abajo, ligero arco lumbar y pies firmes en el suelo.',
      'Agarre algo más ancho que los hombros, muñecas rectas sobre los codos.',
      'Baja en 2–3 s hasta la parte media-baja del pecho, con los codos a ~45–60° del torso.',
      'Toca el pecho sin rebotar y empuja hacia arriba y ligeramente atrás.',
      'Los glúteos no se levantan del banco. Usa siempre los seguros o pide que alguien te ayude con las series pesadas.',
    ],
  },
  press_incl_manc: {
    name: 'Press inclinado con mancuernas',
    variant: 'Banco a 30° · agarre neutro → supino',
    muscles: ['Pecho superior', 'Deltoides anterior', 'Tríceps'],
    inc: 2,
    anim: 'incline_press',
    technique: [
      'Banco a ~30°. Escápulas juntas y abajo, pecho alto.',
      'Empieza con las palmas enfrentadas (neutro) y gira un poco hacia supino al subir.',
      'Baja en 2–3 s hasta que las mancuernas queden a los lados del pecho y notes el estiramiento.',
      'Empuja hacia arriba juntando ligeramente las mancuernas, sin chocarlas.',
      'Codos a ~45° del torso, nunca abiertos a 90°.',
    ],
  },
  pec_deck: {
    name: 'Pec deck',
    variant: 'Máquina · agarre neutro',
    muscles: ['Pecho'],
    inc: 2.5,
    anim: 'pec_deck',
    technique: [
      'Asiento ajustado para que las asas queden a la altura del pecho medio.',
      'Espalda pegada al respaldo y pecho alto, con las escápulas atrás.',
      'Codos ligeramente flexionados y fijos. Junta los brazos en arco delante del pecho.',
      'Aprieta 1 s delante.',
      'Abre en 2–3 s hasta notar el pecho bien estirado, sin pasar de la línea de los hombros.',
    ],
  },
  lateral_polea: {
    name: 'Elevaciones laterales en polea baja',
    variant: 'Un brazo · alternando sin pausa · estribo',
    muscles: ['Deltoides lateral'],
    inc: 1.25,
    unilateral: true,
    anim: 'lateral',
    technique: [
      'De lado a la polea baja, cogiendo el estribo con la mano más lejana. El cable pasa por delante del cuerpo.',
      'Torso ligeramente inclinado hacia la polea. Sujétate con la otra mano.',
      'Codo un poco flexionado y fijo. Sube guiando con el codo hasta la altura del hombro, no más.',
      'Baja en 2–3 s hasta abajo del todo, con el brazo cruzando un poco por delante.',
      'Sin encoger el hombro ni balancear el cuerpo. Al acabar un brazo, empieza el otro sin pausa.',
    ],
  },
  press_frances: {
    name: 'Press francés con EZ',
    variant: 'Tumbado · agarre prono',
    muscles: ['Tríceps'],
    inc: 2.5,
    anim: 'skullcrusher',
    technique: [
      'Tumbado en banco plano, agarre prono estrecho en la parte curva de la barra.',
      'Brazos ligeramente inclinados hacia atrás, no verticales: así el tríceps mantiene la tensión arriba.',
      'Baja doblando solo el codo, en 2–3 s, llevando la barra hacia la frente o justo por detrás de la cabeza.',
      'Codos apuntando hacia delante, sin abrirlos.',
      'Extiende hasta casi bloquear y repite.',
    ],
  },
  ext_overhead: {
    name: 'Extensión de tríceps por encima de la cabeza',
    variant: 'Polea · cuerda · agarre neutro',
    muscles: ['Tríceps (cabeza larga)'],
    inc: 2.5,
    anim: 'overhead_ext',
    technique: [
      'De espaldas a la polea, con un pie adelantado y el torso ligeramente inclinado. La cuerda queda detrás de la cabeza.',
      'Codos apuntando hacia delante y arriba, junto a la cabeza. No se mueven.',
      'Extiende los codos hasta estirar los brazos del todo, separando un poco la cuerda al final.',
      'Vuelve en 2–3 s hasta que el antebrazo toque el bíceps. Ese estiramiento abajo es clave.',
      'Core firme y sin arquear la espalda.',
    ],
  },
  press_incl: {
    name: 'Press inclinado',
    variant: 'Máquina o barra · agarre prono',
    muscles: ['Pecho superior', 'Deltoides anterior', 'Tríceps'],
    inc: 2.5,
    anim: 'incline_press_bar',
    technique: [
      'Respaldo a ~30°. Escápulas juntas y abajo, pecho alto.',
      'Agarre algo más ancho que los hombros, muñecas rectas.',
      'Baja en 2–3 s hasta la parte alta del pecho, codos a ~45–60°.',
      'Empuja sin bloquear del todo arriba, para mantener la tensión.',
      'Si es con barra, usa los seguros.',
    ],
  },
  press_militar: {
    name: 'Press militar con mancuernas',
    variant: 'Sentado · agarre neutro → prono',
    muscles: ['Deltoides anterior', 'Deltoides lateral', 'Tríceps'],
    inc: 2,
    anim: 'shoulder_press',
    technique: [
      'Sentado con el respaldo casi vertical (~80°) y la espalda apoyada.',
      'Empieza con las mancuernas a la altura de las orejas y las palmas enfrentadas.',
      'Empuja hacia arriba girando a prono, hasta casi estirar los brazos.',
      'Baja en 2–3 s hasta la altura de las orejas o un poco más abajo.',
      'Sin arquear la lumbar ni separar la espalda del respaldo.',
    ],
  },
  jalon_neutro_estrecho: {
    name: 'Jalón agarre neutro estrecho',
    variant: 'Polea alta · triángulo o asas neutras',
    muscles: ['Dorsal', 'Bíceps'],
    inc: 2.5,
    anim: 'pulldown_narrow',
    technique: [
      'Agarre neutro estrecho (triángulo), muslos fijados.',
      'Torso con una ligera inclinación hacia atrás y pecho alto.',
      'Empieza bajando los hombros y tira de los codos hacia abajo, pegados al cuerpo.',
      'Lleva el agarre a la parte alta del pecho.',
      'Sube en 2–3 s hasta el estiramiento completo arriba.',
    ],
  },
  curl_predicador: {
    name: 'Curl predicador en máquina',
    variant: 'Máquina · agarre supino',
    muscles: ['Bíceps', 'Braquial'],
    inc: 2.5,
    anim: 'preacher',
    technique: [
      'Ajusta el asiento para que la axila quede apoyada arriba del cojín.',
      'Brazos bien apoyados en el cojín durante todo el recorrido.',
      'Sube hasta la contracción, sin despegar los codos.',
      'Baja en 2–3 s hasta casi estirar el brazo por completo: el estiramiento abajo es lo que más hace crecer.',
      'Sin rebotar abajo.',
    ],
  },
  curl_martillo: {
    name: 'Curl martillo con mancuernas',
    variant: 'De pie · agarre neutro',
    muscles: ['Braquial', 'Braquiorradial', 'Bíceps'],
    inc: 2,
    anim: 'hammer',
    technique: [
      'De pie, mancuernas a los lados con las palmas enfrentadas (neutro).',
      'Codos pegados y quietos.',
      'Sube manteniendo el agarre neutro hasta casi el hombro.',
      'Baja en 2–3 s hasta estirar del todo.',
      'Puedes hacerlo a la vez o alternando, pero sin balanceo.',
    ],
  },
  curl_muneca_sup: {
    name: 'Curl de muñeca',
    variant: 'Mancuerna · agarre supino (palma arriba)',
    muscles: ['Flexores del antebrazo'],
    inc: 2,
    home: true,
    anim: 'wrist_curl',
    technique: [
      'Sentado, antebrazo apoyado en el muslo con la muñeca fuera de la rodilla y la palma hacia arriba.',
      'Deja que la mancuerna baje hasta los dedos, abriendo un poco la mano: así estiras al máximo.',
      'Cierra la mano y sube la muñeca todo lo que puedas.',
      'Movimiento solo de la muñeca: el antebrazo no se levanta.',
      'Ritmo controlado, sin rebotes.',
    ],
  },
  curl_muneca_pro: {
    name: 'Curl de muñeca inverso',
    variant: 'Mancuerna · agarre prono (palma abajo)',
    muscles: ['Extensores del antebrazo'],
    inc: 2,
    home: true,
    anim: 'wrist_curl_rev',
    technique: [
      'Sentado, antebrazo apoyado en el muslo, palma hacia abajo y muñeca fuera de la rodilla.',
      'Baja la mano todo lo que puedas.',
      'Sube la muñeca llevando los nudillos hacia arriba.',
      'Solo se mueve la muñeca.',
      'Peso más ligero que en el curl supino: los extensores son más débiles.',
    ],
  },
  handgrip: {
    name: 'Handgrip',
    variant: 'Ajustable · repeticiones lentas · por mano',
    muscles: ['Flexores de los dedos', 'Agarre'],
    inc: 5,
    home: true,
    unilateral: true,
    unit: 'kg (resist.)',
    anim: 'grip',
    technique: [
      'Ajusta la resistencia para que las 15 repeticiones lentas cuesten de verdad.',
      'Cierra del todo hasta juntar los mangos, aprieta 1 s.',
      'Abre despacio en 2 s sin soltar la tensión.',
      'Haz una mano y sigue con la otra sin pausa.',
    ],
  },
  lateral_manc: {
    name: 'Elevaciones laterales con mancuernas',
    variant: 'De pie · dos brazos a la vez',
    muscles: ['Deltoides lateral'],
    inc: 2,
    home: true,
    anim: 'lateral_db',
    technique: [
      'De pie, torso ligeramente inclinado hacia delante (~10°) y mancuernas a los lados.',
      'Codos un poco flexionados y fijos.',
      'Sube guiando con los codos hasta la altura de los hombros, ni más ni menos.',
      'Baja en 2–3 s sin dejar que las mancuernas descansen abajo.',
      'Sin encoger los hombros ni balancear el cuerpo.',
    ],
  },
};

// Bloques:
//  { type:'single', ex, sets, reps:[min,max], rest }
//  { type:'pair', a:{ex,sets,reps}, b:{ex,sets,reps}, restA, restB }
//    restA = descanso tras una serie de A, restB = tras una serie de B.
const S = (ex, sets, min, max, rest) => ({ type: 'single', ex, sets, reps: [min, max], rest });
const P = (a, b, restA, restB) => ({ type: 'pair', a, b, restA, restB });
const E = (ex, sets, min, max) => ({ ex, sets, reps: [min, max] });

// Índice por día de JS: 0 = domingo ... 6 = sábado
export const DAYS = {
  1: {
    num: 1,
    title: 'Espalda + Bíceps + Hombro post.',
    place: 'gym',
    minutes: 58,
    warmup: 'Calentamiento: 2 series ligeras de jalón, al 50 % y al 75 % del peso de trabajo.',
    blocks: [
      S('jalon_prono_ancho', 4, 5, 8, 150),
      S('remo_cs_45', 3, 6, 9, 120),
      S('pullover_polea', 3, 8, 12, 90),
      S('reverse_fly', 4, 10, 14, 90),
      S('curl_ez', 3, 6, 9, 90),
      S('curl_inclinado', 3, 8, 12, 90),
    ],
  },
  2: {
    num: 2,
    title: 'Pecho + Hombro + Tríceps',
    place: 'gym',
    minutes: 62,
    warmup: 'Calentamiento: 2 series ligeras de press banca, al 50 % y al 75 % del peso de trabajo.',
    blocks: [
      S('press_banca', 4, 5, 8, 150),
      S('press_incl_manc', 3, 6, 9, 120),
      S('pec_deck', 3, 10, 14, 90),
      S('lateral_polea', 4, 12, 16, 90),
      S('press_frances', 3, 6, 9, 120),
      S('ext_overhead', 3, 10, 14, 90),
    ],
  },
  3: {
    num: 3,
    title: 'Antebrazo',
    place: 'casa',
    minutes: 13,
    warmup: 'Sin calentamiento: empieza con un peso cómodo en la primera serie.',
    blocks: [
      S('curl_muneca_sup', 4, 15, 20, 60),
      S('curl_muneca_pro', 4, 12, 15, 60),
      S('handgrip', 3, 15, 15, 60),
    ],
  },
  4: {
    num: 4,
    title: 'Espalda + Bíceps',
    place: 'gym',
    minutes: 50,
    warmup: 'Calentamiento: 2 series ligeras de jalón, al 50 % y al 75 % del peso de trabajo.',
    blocks: [
      S('jalon_prono_ancho', 4, 5, 8, 150),
      S('remo_cs_horizontal', 3, 6, 9, 120),
      S('jalon_neutro_estrecho', 3, 8, 12, 120),
      S('curl_predicador', 3, 8, 12, 90),
      S('curl_martillo', 3, 8, 12, 90),
    ],
  },
  5: {
    num: 5,
    title: 'Hombros + Pecho sup. + Tríceps',
    place: 'gym',
    minutes: 56,
    warmup: 'Calentamiento: 2 series ligeras de press inclinado, al 50 % y al 75 % del peso de trabajo.',
    blocks: [
      S('press_incl', 3, 6, 9, 120),
      S('press_militar', 3, 5, 8, 150),
      S('lateral_polea', 5, 12, 16, 90),
      S('reverse_fly', 4, 10, 14, 90),
      S('ext_overhead', 4, 10, 14, 90),
    ],
  },
  6: {
    num: 6,
    title: 'Antebrazo',
    place: 'casa',
    minutes: 13,
    warmup: 'Sin calentamiento: empieza con un peso cómodo en la primera serie.',
    blocks: [
      S('curl_muneca_sup', 4, 15, 20, 60),
      S('curl_muneca_pro', 4, 12, 15, 60),
      S('handgrip', 3, 15, 15, 60),
    ],
  },
  0: {
    num: 7,
    title: 'Hombro medio',
    place: 'casa',
    minutes: 7,
    warmup: 'Primera serie con un peso cómodo para calentar el hombro.',
    blocks: [S('lateral_manc', 5, 12, 16, 60)],
  },
};

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const BLOCK_WEEKS = 8; // semanas de bloque; la 9 es descarga

// Convierte los bloques de un día en una lista ordenada de pasos (series),
// intercalando las parejas: A1, B1, A2, B2...
export function buildSteps(day, deload = false) {
  const steps = [];
  day.blocks.forEach((blk, bi) => {
    const n = (s) => (deload ? Math.max(1, Math.ceil(s / 2)) : s);
    if (blk.type === 'single') {
      for (let i = 0; i < n(blk.sets); i++) {
        steps.push({ block: bi, ex: blk.ex, set: i, reps: blk.reps, rest: blk.rest, partner: null });
      }
    } else {
      const na = n(blk.a.sets), nb = n(blk.b.sets);
      const max = Math.max(na, nb);
      // Si un ejercicio de la pareja ya no tiene series, el otro descansa
      // lo que sumaría la ronda completa (para que el músculo recupere igual).
      const solo = (blk.restA + blk.restB) || 60;
      for (let i = 0; i < max; i++) {
        if (i < na) {
          steps.push({
            block: bi, ex: blk.a.ex, set: i, reps: blk.a.reps,
            rest: i < nb ? blk.restA : solo,
            partner: blk.b.ex,
          });
        }
        if (i < nb) {
          steps.push({
            block: bi, ex: blk.b.ex, set: i, reps: blk.b.reps,
            rest: i + 1 < na ? blk.restB : solo,
            partner: blk.a.ex,
          });
        }
      }
    }
  });
  return steps;
}

// Ejercicios de un día (en orden, sin repetir) con su prescripción
export function dayExercises(day, deload = false) {
  const out = [];
  const n = (s) => (deload ? Math.max(1, Math.ceil(s / 2)) : s);
  day.blocks.forEach((blk, bi) => {
    if (blk.type === 'single') {
      out.push({ block: bi, ex: blk.ex, sets: n(blk.sets), reps: blk.reps, rest: blk.rest, partner: null, pairRest: null });
    } else {
      out.push({ block: bi, ex: blk.a.ex, sets: n(blk.a.sets), reps: blk.a.reps, rest: null, partner: blk.b.ex, pairRest: [blk.restA, blk.restB], pos: 'A' });
      out.push({ block: bi, ex: blk.b.ex, sets: n(blk.b.sets), reps: blk.b.reps, rest: null, partner: blk.a.ex, pairRest: [blk.restA, blk.restB], pos: 'B' });
    }
  });
  return out;
}
