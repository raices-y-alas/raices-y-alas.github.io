// Prueba las reglas de Firebase en el emulador con cuentas ficticias: visitante, alumno, otro alumno y docente.
// Se prepara igual que prueba-reglas.mjs y se corre así:  node prueba-acceso.mjs reglas.json
// Cada renglón dice qué se intentó y si las reglas hicieron lo esperado. Termina con error si algo falla.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, get, set, update, push, remove } from 'firebase/database';
import fs from 'fs';
const DOC = 'vofsShErBLN1wYBOOTzCBnqglRC3', AHORA = { '.sv': 'timestamp' }, MAS = { '.sv': { increment: 1 } };
const BIEN = 'a'.repeat(64), MAL = 'b'.repeat(64), now = Date.now(), H = 36e5;
const env = await initializeTestEnvironment({ projectId: 'demo-acceso', database: { host: '127.0.0.1', port: 9000, rules: fs.readFileSync(process.argv[2], 'utf8') } });
const db = (u) => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).database();
const siembra = () => env.withSecurityRulesDisabled((c) => set(ref(c.database()), {
  salas: { ABCD: { creado: 1, j: { u1: { n: 'Ana' } } } },
  clases: {
    VIVAS: { abierta: true, creado: now, alumnos: { u1: { n: 'Ana' } } }, CERRA: { abierta: false, creado: now, alumnos: { u1: { n: 'Ana' } } },
    VIEJA: { abierta: true, creado: now - 13 * H, alumnos: { u1: { n: 'Ana' } } }, REABR: { abierta: true, creado: now - 99 * H, reab: now } },
  puntos: {
    claves: { ANA27: { n: 'Ana Ruiz', g: 'A', p: true }, BEN12: { n: 'Ben', g: 'A', p: false }, CIA33: { n: 'Cia', p: true, baja: true } },
    pins: { ANA27: BIEN, CIA33: BIEN }, cupones: { ANA27: { ABCDEF: { id: 'sopa', j: 'Sopa', p: 2, t: now } } },
    sesiones: { ANA27: { u1: BIEN } } } }));
let fallas = 0;
async function espera(si, que, p) {
  let ok = true, er = ''; try { await p; } catch (e) { ok = false; er = String(e.code || e.message).slice(0, 60); if (!/permission/i.test(er)) er = '¡OTRO ERROR! ' + er; else er = ''; }
  const bien = ok === si && !er; if (!bien) fallas++;
  console.log((bien ? '✓' : '✗ FALLA') + ' ' + (si ? 'puede   ' : 'no puede') + ' ' + que + (er ? ' · ' + er : ''));
}
const lee = (u, r) => get(ref(db(u), r)), pon = (u, r, v) => set(ref(db(u), r), v), cam = (u, r, v) => update(ref(db(u), r), v);
const intento = (u, c, h) => pon(u, 'puntos/intentos/' + c, { h, i: AHORA, n: 1, t: AHORA }).catch(() => cam(u, 'puntos/intentos/' + c, { h, n: MAS, t: AHORA }));

await siembra();
console.log('— Nombres y claves');
await espera(false, 'un visitante sin sesión lee si existe una clave', lee(null, 'puntos/claves/ANA27/p'));
await espera(false, 'otro alumno lee el nombre de una clave ajena', lee('u2', 'puntos/claves/ANA27'));
await espera(false, 'otro alumno lee el nombre con la ruta exacta', lee('u2', 'puntos/claves/ANA27/n'));
await espera(true, 'otro alumno sabe solo si la clave ya tiene PIN', lee('u2', 'puntos/claves/ANA27/p'));
await espera(true, 'la dueña lee su clave', lee('u1', 'puntos/claves/ANA27'));
await espera(false, 'un alumno lista todas las claves', lee('u1', 'puntos/claves'));
await espera(false, 'otro alumno lee cupones ajenos', lee('u2', 'puntos/cupones/ANA27'));
await espera(true, 'el docente lee todo', lee(DOC, 'puntos'));
console.log('— Correcciones y duplicados de cupones');
const cup = { id: 'sopa', j: 'Sopa', p: 1, t: AHORA };
await espera(true, 'la alumna guarda su cupón', pon('u1', 'puntos/cupones/ANA27/GHJKLM', cup));
await espera(false, 'la alumna guarda otra vez el mismo cupón', pon('u1', 'puntos/cupones/ANA27/GHJKLM', cup));
await espera(true, 'el docente anula un cupón con motivo', cam(DOC, 'puntos', { ['cupones/ANA27/ABCDEF/hs/' + now]: { q: 'anula', m: 'Error', t: now } }));
await espera(false, 'la alumna quita la anulación', remove(ref(db('u1'), 'puntos/cupones/ANA27/ABCDEF/hs')));
await espera(true, 'el docente agrega puntos con motivo', cam(DOC, 'puntos', { 'cupones/ANA27/NPQRST': { id: 'ajuste', j: 'Ajuste de tu maestro: participación', p: 2, t: Date.now(), par: '' } }));
console.log('— PIN');
await espera(false, 'entrar con el PIN correcto sin anotar el intento', pon('u2', 'puntos/sesiones/ANA27/u2', BIEN));
await espera(true, 'anotar un intento', intento('u2', 'ANA27', MAL));
await espera(false, 'entrar con un PIN equivocado', pon('u2', 'puntos/sesiones/ANA27/u2', MAL));
await espera(false, 'anotar un PIN y entrar con otro', pon('u2', 'puntos/sesiones/ANA27/u2', BIEN));
await espera(false, 'reiniciar el contador antes de una hora', pon('u2', 'puntos/intentos/ANA27', { h: BIEN, i: AHORA, n: 1, t: AHORA }));
await espera(false, 'borrar el contador', remove(ref(db('u2'), 'puntos/intentos/ANA27')));
await espera(false, 'leer los intentos', lee('u2', 'puntos/intentos/ANA27'));
await espera(true, 'anotar el PIN correcto', intento('u2', 'ANA27', BIEN));
await espera(true, 'entrar con el PIN correcto', pon('u2', 'puntos/sesiones/ANA27/u2', BIEN));
await espera(true, 'cerrar su propia sesión', remove(ref(db('u2'), 'puntos/sesiones/ANA27/u2')));
for (let i = 3; i <= 10; i++) await intento('u3', 'ANA27', MAL);
await espera(false, 'un intento número 11 en la misma hora', intento('u3', 'ANA27', BIEN));
await espera(true, 'la dueña sigue leyendo sus cupones aunque otro gaste los intentos', lee('u1', 'puntos/cupones/ANA27'));
await env.withSecurityRulesDisabled((c) => update(ref(c.database(), 'puntos/intentos/ANA27'), { i: now - 2 * H }));
await espera(true, 'intentar de nuevo una hora después', intento('u3', 'ANA27', BIEN));
await espera(true, 'primera vez: anotar', intento('u4', 'BEN12', BIEN));
await espera(true, 'primera vez: elegir PIN y entrar', cam('u4', 'puntos', { 'pins/BEN12': BIEN, 'sesiones/BEN12/u4': BIEN, 'claves/BEN12/p': true }));
await espera(true, 'y ya leer su nombre', lee('u4', 'puntos/claves/BEN12'));
await intento('u4', 'CIA33', BIEN);
await espera(false, 'entrar con una clave dada de baja', pon('u4', 'puntos/sesiones/CIA33/u4', BIEN));
await espera(false, 'anotar intentos de una clave que no existe', intento('u4', 'ZZZ99', BIEN));
await espera(true, 'el docente restablece un PIN', cam(DOC, 'puntos', { 'intentos/ANA27': null, 'pins/ANA27': null, 'sesiones/ANA27': null, 'claves/ANA27/p': false }));
await espera(false, 'la sesión revocada sigue leyendo cupones', lee('u1', 'puntos/cupones/ANA27'));
await espera(true, 'el docente borra a un alumno completo', cam(DOC, 'puntos', { 'claves/BEN12': null, 'pins/BEN12': null, 'sesiones/BEN12': null, 'intentos/BEN12': null }));
console.log('— Clases');
const R = { n: 'Ana', j: 'Sopa', r: 'ok', t: now };
for (const [c, si, txt] of [['VIVAS', true, 'activa'], ['CERRA', false, 'terminada'], ['VIEJA', false, 'caducada (más de 12 h)'], ['REABR', true, 'reabierta'], ['NOHAY', false, 'que no existe']]) {
  await espera(si, 'entrar a una clase ' + txt, cam('u5', `clases/${c}/alumnos/u5`, { n: 'Eva', t: now }));
  await espera(si, 'mandar presencia a una clase ' + txt, cam('u5', `clases/${c}/alumnos/u5`, { n: 'Eva', v: { p: 'x', t: now } }));
  await espera(si, 'mandar resultado a una clase ' + txt, push(ref(db('u5'), `clases/${c}/resultados`), R));
}
await espera(false, 'un alumno lee lo que hace otro', lee('u5', 'clases/VIVAS/alumnos/u1'));
await espera(false, 'un alumno lee los resultados', lee('u5', 'clases/VIVAS/resultados'));
await espera(false, 'un alumno escribe por otro', cam('u5', 'clases/VIVAS/alumnos/u1', { n: 'Otra' }));
await espera(false, 'un alumno abre una clase', pon('u5', 'clases/NUEVA', { abierta: true, creado: now }));
await espera(false, 'un alumno cierra la clase', pon('u5', 'clases/VIVAS/abierta', false));
await espera(true, 'el docente termina la clase', cam(DOC, 'clases/VIVAS', { abierta: false }));
await espera(false, 'presencia después de terminarla', cam('u5', 'clases/VIVAS/alumnos/u5', { n: 'Eva', v: { t: now } }));
await espera(true, 'el docente borra la clase', remove(ref(db(DOC), 'clases/VIVAS')));
console.log('— Salas y trabajos');
await espera(false, 'un alumno lista las salas', lee('u1', 'salas'));
await espera(true, 'el docente lista las salas', lee(DOC, 'salas'));
await espera(true, 'el docente borra salas viejas', cam(DOC, 'salas', { ABCD: null }));
await espera(false, 'un alumno publica en el sitio', pon('u1', 'publicados/pabcdef1', { ti: 'x' }));
await env.cleanup();
console.log(fallas ? `\n${fallas} fallas` : '\nTodo bien'); process.exit(fallas ? 1 : 0);
