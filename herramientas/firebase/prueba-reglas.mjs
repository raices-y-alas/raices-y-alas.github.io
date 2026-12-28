// Compara dos versiones de las reglas de Firebase en el emulador: deben permitir y negar exactamente lo mismo.
// Uso (Java + Node):
//   mkdir /tmp/fb && cd /tmp/fb && npm i firebase-tools firebase @firebase/rules-unit-testing
//   npx firebase setup:emulators:database
//   java -jar ~/.cache/firebase/emulators/firebase-database-emulator-*.jar --port 9000 &
//   cp <este archivo> /tmp/fb/ && node /tmp/fb/prueba-reglas.mjs viejas.json nuevas.json
// Prueba ~1,160 lecturas y escrituras (sin sesión, alumno con sesión, otro alumno y docente) y muestra las diferencias.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, get, set, update, remove } from 'firebase/database';
import fs from 'fs';
const DOC = 'vofsShErBLN1wYBOOTzCBnqglRC3';
const now = Date.now(), PIN = 'a'.repeat(64), IMG = 'data:image/jpeg;base64,xx';
const semilla = () => ({
  salas: { ABCD: { tipo: 'papa', j: { u1: 1 } } },
  clases: {
    ABCDE: { abierta: true, creado: now, titulo: 'x', actividad: { juego: 'sopa', t: now }, equipos: { modo: 'elige', n: 3 },
      alumnos: { u1: { n: 'Ana' }, u2: { n: 'Bo', e: 1 } }, resultados: { r1: { n: 'Ana', j: 'sopa', r: 'ok', t: now } } },
    CERRA: { abierta: false, creado: now, equipos: { n: 2 }, alumnos: { u1: { n: 'Ana' } } },
    AZARR: { abierta: true, creado: now, equipos: { modo: 'azar', n: 2 }, alumnos: { u1: { n: 'Ana' } } } },
  puntos: {
    parcial: { n: 'P1', desde: now }, parciales: { x: { n: 'P0', desde: 1 } },
    claves: { ANA27: { n: 'Ana', g: 'A', p: true }, BEN12: { n: 'Ben', g: 'A' }, CIA33: { n: 'Cia' } },
    pins: { ANA27: PIN, CIA33: PIN },
    sesiones: { ANA27: { u1: PIN } },
    dias: { ANA27: { '2026-12-12': { j: 2, t: now } } },
    cupones: { ANA27: { ABCDEF: { id: 'sopa', j: 'Sopa', p: 2, t: now - 86400000 } } },
    constancias: { ANA27: { c1: { j: 'Sopa', r: 'ok', t: now } } },
    errores: { ANA27: { e1: { q: 'q', a: 'a', n: 1 } } },
    misiones: { m1: { n: 3, p: 2, desde: 1, hasta: 2, tipo: 'juegos' } },
    perfil: { ANA27: { av: 'zorro', co: 'rojo' } },
    tienda: { ANA27: { 'av-zorro': { c: 10, t: now } } },
    entregas: { ANA27: { e1234567890123: { ti: 'T', tp: 'escrito', t: now - 86400000 } } } },
  'puntos-img': { ANA27: { e1234567890123: IMG } },
  publicados: { pabcdef1: { ti: 'T', au: ['A'], tp: 'cartel', ni: 'Universidad', ma: 'Q', ge: '2026', re: 'r', t: now } },
  'publicados-img': { pabcdef1: { m: IMG, g: IMG } },
});
const USERS = [null, 'u1', 'u2', 'u3', DOC];
const LECTURAS = ['salas', 'salas/ABCD', 'clases', 'clases/ABCDE', 'clases/ABCDE/abierta', 'clases/ABCDE/actividad', 'clases/ABCDE/equipos',
  'clases/ABCDE/alumnos', 'clases/ABCDE/alumnos/u1', 'clases/ABCDE/alumnos/u2/e', 'clases/ABCDE/resultados', 'puntos', 'puntos/parcial', 'puntos/parciales',
  'puntos/claves', 'puntos/claves/ANA27', 'puntos/claves/ANA27/p', 'puntos/intentos/ANA27', 'puntos/pins/ANA27', 'puntos/sesiones/ANA27', 'puntos/sesiones/ANA27/u1', 'puntos/dias/ANA27', 'puntos/dias/BEN12',
  'puntos/cupones/ANA27', 'puntos/constancias/ANA27', 'puntos/errores/ANA27', 'puntos/misiones', 'puntos/perfil/ANA27', 'puntos/tienda/ANA27',
  'puntos/entregas/ANA27', 'puntos/entregas/ANA27/e1234567890123', 'puntos-img/ANA27', 'puntos-img/ANA27/e1234567890123', 'puntos-img/BEN12',
  'publicados', 'publicados/pabcdef1', 'publicados-img/pabcdef1/m'];
const W = []; const w = (op, path, v) => W.push([op, path, v]);
// salas
w('set', 'salas/ABCD/j/u3', 1); w('set', 'salas/abcd', 1); w('set', 'salas/WXYZ', { tipo: 'x' }); w('remove', 'salas/ABCD'); w('set', 'salas', null);
// clases
for (const c of ['ABCDE', 'CERRA', 'AZARR']) {
  w('set', `clases/${c}/alumnos/u1`, { n: 'Ana', t: now }); w('update', `clases/${c}/alumnos/u1`, { n: 'Ana2', t: now });
  w('set', `clases/${c}/alumnos/u1/e`, 2); w('set', `clases/${c}/alumnos/u1/e`, 3); w('set', `clases/${c}/alumnos/u1/e`, -1); w('set', `clases/${c}/alumnos/u1/e`, '1');
  w('set', `clases/${c}/alumnos/u3`, { n: 'Nuevo' }); w('set', `clases/${c}/alumnos/u3`, { n: 'N', e: 0 });
  w('set', `clases/${c}/resultados/r9`, { n: 'Ana', j: 's', r: 'ok', t: now }); w('set', `clases/${c}/resultados/r1`, { n: 'Ana', j: 's', r: 'ok', t: now });
  w('set', `clases/${c}/resultados/r8`, { n: 'Ana', j: 's' }); w('set', `clases/${c}/abierta`, true); w('remove', `clases/${c}`);
}
w('set', 'clases/ABCDE/alumnos/u2/e', 2); w('set', 'clases/ABCDE/alumnos/u2/e', 1); w('remove', 'clases/ABCDE/alumnos/u2/e'); w('remove', 'clases/ABCDE/alumnos/u1');
w('set', 'clases/ABCDE/alumnos/u1/n', 'x'.repeat(41)); w('set', 'clases/ABCDE/alumnos/u1/n', 'Bueno');
w('set', 'clases/abcde', { abierta: true }); w('set', 'clases/NUEVA', { abierta: true, titulo: 't' }); w('set', 'clases/ABCDE/actividad', { juego: 'x' });
w('update', 'clases/ABCDE', { equipos: { n: 4 }, 'alumnos/u1/e': 3 }); w('set', 'clases/ABCDE/resultados/r9', { n: 1, j: 's', r: 'ok', t: now });
// puntos raíz y parcial
w('set', 'puntos/parcial', { n: 'P2', desde: now }); w('set', 'puntos/parcial', { n: 2, desde: now }); w('set', 'puntos/parciales/y', { n: 'q' });
// claves, pins, sesiones
w('set', 'puntos/claves/ANA27/p', true); w('set', 'puntos/claves/BEN12/p', true); w('set', 'puntos/claves/CIA33/p', true); w('set', 'puntos/claves/CIA33/p', false);
w('set', 'puntos/claves/DAN44', { n: 'Dan', g: 'A' }); w('set', 'puntos/claves/dan44', { n: 'Dan' }); w('set', 'puntos/claves/DAN44', { g: 'A' }); w('remove', 'puntos/claves/BEN12');
w('update', 'puntos/claves/ANA27', { g: 'B' }); w('set', 'puntos/claves/ANA27/n', 'x'.repeat(41));
w('set', 'puntos/pins/BEN12', PIN); w('set', 'puntos/pins/BEN12', 'corto'); w('set', 'puntos/pins/ANA27', PIN); w('set', 'puntos/pins/ZZZ99', PIN); w('remove', 'puntos/pins/ANA27');
w('set', 'puntos/sesiones/ANA27/u3', PIN); w('set', 'puntos/sesiones/ANA27/u3', 'b'.repeat(64)); w('set', 'puntos/sesiones/CIA33/u3', PIN); w('set', 'puntos/sesiones/BEN12/u3', PIN);
w('remove', 'puntos/sesiones/ANA27/u1'); w('set', 'puntos/sesiones/ANA27/u1', PIN);
w('update', 'puntos', { 'pins/BEN12': PIN, 'sesiones/BEN12/u3': PIN }); w('update', 'puntos', { 'pins/BEN12': PIN, 'sesiones/BEN12/u3': PIN, 'claves/BEN12/p': true });
// dias
w('set', 'puntos/dias/ANA27/2026-12-13', { j: 1, t: now }); w('set', 'puntos/dias/ANA27/2026-12-13', { j: 1, t: now - 3600000 }); w('set', 'puntos/dias/ANA27/2026-12-13', { j: 501, t: now });
w('set', 'puntos/dias/ANA27/hoy', { j: 1, t: now }); w('set', 'puntos/dias/ANA27/2026-12-13', { j: 1 }); w('update', 'puntos/dias/ANA27/2026-12-12', { j: 3 });
w('update', 'puntos/dias/ANA27/2026-12-12', { j: 3, t: now }); w('set', 'puntos/dias/ANA27/2026-12-12/j', 4); w('set', 'puntos/dias/BEN12/2026-12-13', { j: 1, t: now });
w('remove', 'puntos/dias/ANA27/2026-12-12'); w('set', 'puntos/dias/ANA27', null);
// cupones
const cup = (o) => ({ id: 'sopa', j: 'Sopa', p: 2, t: now, ...o });
w('set', 'puntos/cupones/ANA27/QWERTY', cup()); w('set', 'puntos/cupones/ANA27/QWERTY', cup({ p: 4 })); w('set', 'puntos/cupones/ANA27/QWERTY', cup({ id: 'tablero', p: 5 }));
w('set', 'puntos/cupones/ANA27/QWERTY', cup({ id: 'tablero', p: 6 })); w('set', 'puntos/cupones/ANA27/QWERTY', cup({ t: now - 3600000 })); w('set', 'puntos/cupones/ANA27/QWERTI', cup());
w('set', 'puntos/cupones/ANA27/QWERTY', cup({ p: 0 })); w('set', 'puntos/cupones/ANA27/QWERTY', { id: 'sopa', j: 'S', p: 2 }); w('set', 'puntos/cupones/BEN12/QWERTY', cup());
w('update', 'puntos/cupones/ANA27/ABCDEF', { c: true }); w('set', 'puntos/cupones/ANA27/ABCDEF/c', true); w('set', 'puntos/cupones/ANA27/ABCDEF/p', 3);
w('set', 'puntos/cupones/ANA27/ABCDEF', cup()); w('remove', 'puntos/cupones/ANA27/ABCDEF'); w('set', 'puntos/cupones/ANA27/ABCDEF/t', now);
w('set', 'puntos/cupones/ANA27/QWERTY', cup({ j: 'x'.repeat(81) }));
// constancias
const con = (o) => ({ j: 'Sopa', r: 'ok', t: now, ...o });
w('set', 'puntos/constancias/ANA27/c2', con()); w('set', 'puntos/constancias/ANA27/c2', con({ t: now - 3600000 })); w('set', 'puntos/constancias/ANA27/c2', con({ r: 'x'.repeat(201) }));
w('set', 'puntos/constancias/ANA27/c2', { j: 'S', t: now }); w('set', 'puntos/constancias/ANA27/c2', con({ j: 5 })); w('set', 'puntos/constancias/ANA27/c1', con());
w('update', 'puntos/constancias/ANA27/c1', { ok: true }); w('set', 'puntos/constancias/ANA27/c1/r', 'nuevo'); w('remove', 'puntos/constancias/ANA27/c1'); w('set', 'puntos/constancias/BEN12/c2', con());
w('set', 'puntos/constancias/ANA27/c2', con({ cap: 3, ok: true, m: 'Inglés' }));
// errores
const er = (o) => ({ q: 'q', a: 'a', n: 1, t: now, ...o });
w('set', 'puntos/errores/ANA27/e2', er()); w('set', 'puntos/errores/ANA27/x2', er()); w('set', 'puntos/errores/ANA27/e2', er({ n: 1001 })); w('set', 'puntos/errores/ANA27/e2', { q: 'q', a: 'a' });
w('update', 'puntos/errores/ANA27/e1', { n: 2, r: 1, p: '2026' }); w('update', 'puntos/errores/ANA27/e1', { n: 'dos' }); w('set', 'puntos/errores/ANA27/e1/q', 'x'.repeat(201));
w('remove', 'puntos/errores/ANA27/e1'); w('remove', 'puntos/errores/ANA27/e1/q'); w('set', 'puntos/errores/BEN12/e2', er());
// misiones
w('set', 'puntos/misiones/m2', { n: 3, p: 2, desde: 1, hasta: 2 }); w('set', 'puntos/misiones/m2', { n: 3, p: 4, desde: 1, hasta: 2 }); w('remove', 'puntos/misiones/m1');
// perfil
w('set', 'puntos/perfil/ANA27', { av: 'oso', co: 'azul', ti: 'Sabio' }); w('set', 'puntos/perfil/ANA27', { av: 'x'.repeat(21) }); w('set', 'puntos/perfil/ANA27/co', 5);
w('update', 'puntos/perfil/ANA27', { ti: 'Hola' }); w('update', 'puntos/perfil/ANA27', { av: null }); w('remove', 'puntos/perfil/ANA27'); w('set', 'puntos/perfil/ANA27', { zz: 'otro' });
w('set', 'puntos/perfil/BEN12', { av: 'oso' }); w('set', 'puntos/perfil/ANA27', 'texto');
// tienda
w('set', 'puntos/tienda/ANA27/co-azul', { c: 5, t: now }); w('set', 'puntos/tienda/ANA27/co-azul', { c: 1001 }); w('set', 'puntos/tienda/ANA27/Co-azul', { c: 5 });
w('set', 'puntos/tienda/ANA27/av-zorro', { c: 5 }); w('remove', 'puntos/tienda/ANA27/av-zorro'); w('set', 'puntos/tienda/BEN12/co-azul', { c: 5 });
// entregas
const en = (o) => ({ ti: 'Mi trabajo', tp: 'cartel', t: now, ...o });
w('set', 'puntos/entregas/ANA27/e1234567890999', en()); w('set', 'puntos/entregas/ANA27/e1234567890999', en({ im: true, d: 'd', l: 'https://x.mx' }));
w('set', 'puntos/entregas/ANA27/e1234567890999', en({ l: 'http://x.mx' })); w('set', 'puntos/entregas/ANA27/e1234567890999', en({ e: 'ok' }));
w('set', 'puntos/entregas/ANA27/e1234567890999', en({ zz: 1 })); w('set', 'puntos/entregas/ANA27/e1234567890999', en({ t: now - 3600000 }));
w('set', 'puntos/entregas/ANA27/e1234567890999', en({ tp: 'otro' })); w('set', 'puntos/entregas/ANA27/x1234567890999', en());
w('set', 'puntos/entregas/ANA27/e1234567890123/e', 'ok'); w('set', 'puntos/entregas/ANA27/e1234567890123/e', 'mal'); w('update', 'puntos/entregas/ANA27/e1234567890123', { e: 'pub', no: 'bien' });
w('remove', 'puntos/entregas/ANA27/e1234567890123'); w('set', 'puntos/entregas/BEN12/e1234567890999', en());
// puntos-img
w('set', 'puntos-img/ANA27/e1234567890999', IMG); w('set', 'puntos-img/ANA27/e1234567890999', 'data:image/png;base64,xx'); w('set', 'puntos-img/ANA27/e1234567890123', IMG);
w('remove', 'puntos-img/ANA27/e1234567890123'); w('set', 'puntos-img/BEN12/e1234567890999', IMG); w('set', 'puntos-img/ANA27/x', IMG); w('remove', 'puntos-img/ANA27');
// publicados
const pub = (o) => ({ ti: 'T', au: ['A'], tp: 'escrito', ni: 'Preparatoria', ma: 'Química', ge: '2026', re: 'r', t: now, ...o });
w('set', 'publicados/pqwerty1', pub()); w('set', 'publicados/pqwerty1', pub({ ni: 'Secundaria' })); w('set', 'publicados/pqwerty1', pub({ l: 'http://x' }));
w('set', 'publicados/Pqwerty1', pub()); w('set', 'publicados/pqwerty1', { ti: 'T' }); w('set', 'publicados/pabcdef1/oc', true); w('remove', 'publicados/pabcdef1');
w('update', '/', { 'publicados/pqwerty1': pub(), 'publicados-img/pqwerty1': { m: IMG, g: IMG } }); w('set', 'publicados-img/pqwerty1', { m: IMG, x: 1 });
w('set', 'publicados-img/pqwerty1', { m: 'nope' }); w('update', '/', { 'publicados/pabcdef1': null, 'publicados-img/pabcdef1': null });
w('set', 'puntos/misiones/m3', { n: 3, p: 2, desde: 1 }); w('set', 'puntos/misiones/m3', { n: '3', p: 2, desde: 1, hasta: 2 }); w('set', 'puntos/parcial', { n: 'P' });
w('set', 'puntos/tienda/ANA27/co-rojo', { c: 'x' }); w('set', 'puntos/tienda/ANA27/co-rojo', { t: 1 }); w('set', 'puntos/cupones/ANA27/QWERTY', cup({ id: 'x'.repeat(21) }));
w('set', 'puntos/cupones/ANA27/QWERTY', cup({ t: 'hoy' })); w('set', 'puntos/cupones/ANA27/QWERTY', cup({ p: '2' })); w('update', 'puntos/cupones/ANA27/ABCDEF', { j: 'otro' });
w('update', 'puntos/cupones/ANA27/ABCDEF', { t: now }); w('set', 'clases/ABCDE/alumnos/u3', { e: 1 }); w('set', 'clases/ABCDE/resultados/r9', { n: 'x'.repeat(41), j: 's', r: 'ok', t: now });
w('set', 'puntos/dias/ANA27/2026-12-13', { j: -1, t: now }); w('set', 'puntos/dias/ANA27/2026-12-13', { j: 1, t: now, x: 1 }); w('update', 'puntos/claves/ANA27', { n: 5 });
w('set', 'puntos/tienda/ANA27/co-rojo', { c: 5, t: now, otro: 'x' }); w('set', 'puntos/misiones/m3', { n: 3, p: 0, desde: 1, hasta: 2 });
// raíz y otros
w('set', 'otra/cosa', 1); w('set', 'puntos/otra', 1);

async function corre(archivo, projectId) {
  const env = await initializeTestEnvironment({ projectId, database: { host: '127.0.0.1', port: 9000, rules: fs.readFileSync(archivo, 'utf8') } });
  const db = (u) => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).database();
  const res = [];
  const reset = () => env.withSecurityRulesDisabled(async (c) => { await set(ref(c.database()), semilla()); });
  await reset();
  for (const u of USERS) for (const p of LECTURAS) {
    try { await get(ref(db(u), p)); res.push('ok'); } catch (e) { res.push('NO'); }
  }
  for (const u of USERS) for (const [op, p, v] of W) {
    await reset();
    const r = ref(db(u), p);
    try { await (op === 'set' ? set(r, v) : op === 'update' ? update(r, v) : remove(r)); res.push('ok'); } catch (e) { res.push('NO'); }
  }
  await env.cleanup();
  return res;
}
const a = await corre(process.argv[2], 'viejas'); const b = await corre(process.argv[3], 'nuevas');
const etiquetas = [];
for (const u of USERS) for (const p of LECTURAS) etiquetas.push(`${u} get ${p}`);
for (const u of USERS) for (const [op, p, v] of W) etiquetas.push(`${u} ${op} ${p} ${JSON.stringify(v)?.slice(0, 60)}`);
let dif = 0, permitidos = 0;
a.forEach((x, i) => { if (x === 'ok') permitidos++; if (x !== b[i]) { dif++; console.log('DIFERENTE:', etiquetas[i], 'viejas=', x, 'nuevas=', b[i]); } });
console.log(`casos: ${a.length}, permitidos (viejas): ${permitidos}, diferencias: ${dif}`);
fs.writeFileSync('/tmp/detalle-reglas.txt', etiquetas.map((e, i) => `${a[i]} ${b[i]} ${e}`).join('\n'));
process.exit(0);
