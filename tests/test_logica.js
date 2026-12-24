/* Pruebas de la lógica pura: node tests/test_logica.js */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const R = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(R, f), 'utf8');
const c = {console, TextEncoder, esc: String}; vm.createContext(c);
let src = rd('forja/js/00-utils.js').match(/const norm = .*\n/)[0] + rd('forja/js/30-verify.js').match(/const numsDe[\s\S]*?\nfunction numerosNuevos.*\n/)[0];
src += "const CASO = id => CASOS.find(c => c.id === id);\n";
for (const f of ['curriculum', 'oms', 'banco', 'casos', 'orales', 'evalua', 'nucleo', 'lab']) src += rd('src/' + f + '.js') + '\n';
const nom = ['CURR', 'BANCO', 'CASOS', 'CIERRE', 'VISITA2', 'TEMAS', 'DEMO', 'ORALES', 'ITEM', 'norm', 'evaluaCierre', 'criticosDe', 'competencias', 'calidadConsulta', 'evaluacion', 'evolucion', 'vistaCaso', 'evaluaOral', 'siguiente', 'modelo', 'notaExamen', 'valorAzar', 'eligeSimulacro', 'corrigeSimulacro', 'notaFinal', 'porObjetivo', 'temasDe', 'respuestaLocal', 'analizaConsulta', 'revisaRespuestaIA', 'bancoGIFT', 'percentil', 'lms', 'valorZ', 'phi', 'edadCorregida', 'tallaDiana', 'holliday', 'dosis', 'FARMACOS', 'reto', 'compruebaReto', 'TIPOS_RETO', 'huellaDe', 'huellaOk', 'NO_ENTIENDO', 'pareceNota'];
vm.runInContext(src + ';globalThis.X={' + nom.join(',') + '}', c);
const X = c.X, LG = ['es', 'en', 'pt']; let n = 0; const mal = [];
const ok = (b, m) => { n++; if (!b) mal.push(m); }, cerca = (a, b, t, m) => ok(Math.abs(a - b) <= t, `${m}: ${a} ≠ ${b}`);
/* contenido */
ok(X.BANCO.length === 48 && X.CASOS.length === 10 && X.ORALES.length === 18, 'tamaños');
X.CURR.ra.forEach(r => { ok(X.BANCO.filter(q => q.ra === r.id).length === 8, 'banco ' + r.id); ok(X.ORALES.filter(q => q.ra === r.id).length === 3, 'orales ' + r.id); ok(X.CASOS.some(q => q.ra[0] === r.id), 'casos ' + r.id); });
ok(X.CURR.objetivos.every(o => X.BANCO.some(q => q.obj === o.id)), 'cada objetivo de la guía tiene al menos una pregunta');
ok(X.ORALES.every(o => X.CURR.objetivos.some(z => z.id === o.obj)), 'objetivo de cada oral');
X.BANCO.forEach(q => LG.forEach(l => ok(q[l].o.length === 4 && new Set(q[l].o).size === 4 && q[l].o.every(Boolean) && q[l].q && q[l].e, `${q.id} ${l}`)));
/* casos: guion completo, sin sus propias palabras prohibidas; cada etiqueta se detecta con sus claves */
X.CASOS.forEach(k => LG.forEach(l => {
  X.TEMAS.forEach(t => ok(k.r[l][t.id], `${k.id} ${l} sin ${t.id}`));
  const g = ' ' + X.norm(Object.values(k.r[l]).join(' ')) + ' ';
  k.prohibidas.forEach(p => ok(!g.includes(' ' + X.norm(p) + ' '), `${k.id} ${l}: el guion dice «${p}»`));
  ok(X.revisaRespuestaIA(k, k.r[l].sintomas, l).ok, `${k.id} ${l}: su propio guion pasa el filtro`);
  const z = X.CIERRE[k.id];
  z.hip.forEach(h => ok(X.evaluaCierre(k.id, h[l], '', '', l).hip.find(x => x.id === h.id).ok, `hip ${k.id}.${h.id} ${l}: «${h[l]}»`));
  z.plan.forEach(h => ok(X.evaluaCierre(k.id, '', h[l], '', l).plan.find(x => x.id === h.id).ok, `plan ${k.id}.${h.id} ${l}: «${h[l]}»`));
  ok(X.evaluaCierre(k.id, '', '', '', l).hip.concat(X.evaluaCierre(k.id, '', '', '', l).plan).every(x => !x.ok), 'vacío no puntúa ' + k.id);
}));
/* cada tema de la entrevista se reconoce con una pregunta natural, y la respuesta es la de ese tema */
const PREG = {es: {perinatal: '¿Cómo fueron el embarazo y el parto?', alimentacion: '¿Qué come y toma pecho o biberón?', desarrollo: '¿Cómo va de crecimiento y desarrollo?', vacunas: '¿Tiene las vacunas al día?', antecedentes: '¿Tiene alergias o alguna enfermedad?', familia: '¿Quién vive en casa?', preocupaciones: '¿Qué le preocupa?', cronologia: '¿Desde cuándo le pasa?', sintomas: '¿Ha tenido fiebre o vómitos?', motivo: '¿Qué le trae por aquí?'},
  en: {perinatal: 'How were the pregnancy and birth?', alimentacion: 'What does he eat?', desarrollo: 'How is his growth and development?', vacunas: 'Are the vaccines up to date?', antecedentes: 'Any allergies or past illness?', familia: 'Who lives at home?', preocupaciones: 'What worries you?', cronologia: 'How long has this been going on?', sintomas: 'Any fever or vomiting?', motivo: 'What brings you here?'},
  pt: {perinatal: 'Como foram a gravidez e o parto?', alimentacion: 'Como é a alimentação?', desarrollo: 'Como vai o crescimento e o desenvolvimento?', vacunas: 'Tem as vacinas em dia?', antecedentes: 'Tem alergias ou alguma doença?', familia: 'Quem vive em casa?', preocupaciones: 'O que a preocupa?', cronologia: 'Desde quando acontece?', sintomas: 'Teve febre ou vómitos?', motivo: 'O que a traz cá?'}};
LG.forEach(l => Object.entries(PREG[l]).forEach(([t, q]) => { ok(X.temasDe(q, l).includes(t), `tema ${t} ${l}`); ok(X.respuestaLocal(X.CASOS[1], q, l) === X.CASOS[1].r[l][t], `respuesta ${t} ${l}: ${X.respuestaLocal(X.CASOS[1], q, l).slice(0, 50)}`); }));
/* demostración: deja sin hacer la decisión crítica */
LG.forEach(l => { const r = X.evaluaCierre('julia', X.DEMO.juicio[l], X.DEMO.plan[l], X.DEMO.q[l].join(' \n '), l); ok(r.hip.every(x => x.ok), 'demo juicio ' + l); ok(r.critico.join() === 'derivar', 'demo: falta derivar ' + l);
  const a = X.analizaConsulta(X.DEMO.q[l].map(txt => ({de: 'est', txt})), l); ok(a.cubiertos.includes('perinatal') && a.faltan.includes('vacunas'), 'demo temas ' + l + ' ' + a.faltan); });
/* error crítico: tope del 40 % aunque todo lo demás esté bien */
const TT = X.TEMAS.map(t => t.id), irene = {caso: 'irene', cubiertos: TT, preguntas: 12, abiertas: 8, hip: ['fiebre', 'sgb'], plan: ['noparacetamol', 'estudio']};
ok(X.calidadConsulta(irene).q === 0.4 && X.calidadConsulta(irene).critico, 'tope crítico'); ok(X.calidadConsulta({...irene, plan: ['noparacetamol', 'estudio', 'urgencias']}).q === 1, 'sin error crítico');
/* segunda visita */
ok(X.evolucion('nuria', {cubiertos: ['familia', 'preocupaciones', 'sintomas'], plan: ['peg']}).tipo === 'bien' && X.evolucion('nuria', {cubiertos: ['familia'], plan: ['peg']}).tipo === 'mal', 'evolución');
Object.keys(X.VISITA2).forEach(id => ['bien', 'mal'].forEach(e => LG.forEach(l => { const v = X.vistaCaso(id, 2, e); ok(v.r[l].motivo && v.r[l].motivo !== X.CASOS.find(z => z.id === id).r[l].motivo && v.docente[l].length, 'visita2 ' + id); X.VISITA2[id].plan.forEach(p => ok(X.CIERRE[id].plan.some(z => z.id === p), 'plan v2')); })));
/* tutor oral */
X.ORALES.forEach(o => LG.forEach(l => { const r = X.evaluaOral(o.id, o.a[l], l); r.forEach(x => ok(x.ok, `oral ${o.id}.${x.id} ${l}`)); ok(X.evaluaOral(o.id, 'no lo sé', l).every(x => !x.ok), 'oral vacío ' + o.id); }));
/* examen y nota final (págs. 10-11) */
cerca(X.notaExamen(60, 20, 100), 5.5, 1e-9, 'examen'); cerca(X.valorAzar(4), 0.0625, 1e-9, 'azar 4');
cerca(X.notaFinal({teoria: 7, continua: 8, practicas: 9}).nota, 7.3, 1e-9, 'final'); ok(X.notaFinal({teoria: 4.9, continua: 10, practicas: 10}).nota === null, 'teoría < 5'); ok(X.notaFinal({teoria: 5, continua: 5, practicas: 5}).falla.join() === 'continua', 'continuada exige más de 5'); ok(X.notaFinal({teoria: 5, continua: 5.1, practicas: 5}).promedia, 'mínimos justos'); ok(X.notaFinal({teoria: '', continua: 5, practicas: 5}) === null && X.notaFinal({teoria: 11, continua: 5, practicas: 5}) === null, 'fuera de rango');
/* ruta: determinista y con diagnóstico de las 6 unidades */
{ const T0 = Date.UTC(2026, 9, 1), run = () => { const ev = []; for (let k = 0; k < 200; k++) { const s = X.siguiente(ev, T0 + k * 6e5); ev.push({tipo: 'resp', item: s.item, ok: k % 3 !== 0, ts: T0 + k * 6e5}); } return ev; };
  const a = run(), b = run(); ok(JSON.stringify(a) === JSON.stringify(b), 'determinista'); ok(new Set(a.slice(0, 6).map(e => X.ITEM[e.item].ra)).size === 6, 'diagnóstico'); ok(new Set(a.map(e => e.item)).size >= 36, 'recorre el banco: ' + new Set(a.map(e => e.item)).size); }
for (const k of [12, 24, 48]) { const s = X.eligeSimulacro(k, 'x'); ok(s.length === k && new Set(s).size === k, 'simulacro ' + k); X.CURR.ra.forEach(r => ok(s.filter(i => X.ITEM[i].ra === r.id).length === k / 6, 'estratos')); }
/* crecimiento: valores publicados por la OMS (tablas simplificadas de desviaciones estándar) */
const V = (m, s, e, z) => X.valorZ(X.lms(m, s, e), z);
cerca(V('peso', 'M', 12, 0), 9.6, .06, 'peso niño 12 m'); cerca(V('peso', 'M', 12, -2), 7.7, .06, 'peso niño 12 m −2'); cerca(V('peso', 'F', 12, 0), 8.9, .06, 'peso niña 12 m'); cerca(V('peso', 'F', 24, 2), 14.8, .06, 'peso niña 24 m +2');
cerca(V('talla', 'M', 12, 0), 75.7, .06, 'talla niño 12 m'); cerca(V('talla', 'F', 60, 0), 109.4, .1, 'talla niña 5 a'); cerca(V('talla', 'M', 228, 0), 176.5, .06, 'talla 19 a M'); cerca(V('talla', 'F', 228, 0), 163.2, .06, 'talla 19 a F');
cerca(V('imc', 'M', 120, 1), 18.5, .06, 'IMC niño 10 a +1'); cerca(V('imc', 'M', 120, 2), 21.4, .06, 'IMC niño 10 a +2'); cerca(V('pc', 'M', 0, 0), 34.5, .06, 'PC niño RN'); cerca(V('pc', 'F', 12, 0), 44.9, .06, 'PC niña 12 m');
cerca(X.phi(1.959964), 0.975, 1e-6, 'phi'); cerca(X.phi(-1.880794), 0.03, 1e-6, 'phi P3'); cerca(X.percentil('talla', 'M', 60, V('talla', 'M', 60, 0)).p, 50, 1e-4, 'mediana = P50'); ok(X.percentil('pc', 'M', 80, 50) === null, 'fuera de tabla');
[['peso', 120], ['talla', 228], ['imc', 228], ['pc', 60]].forEach(([m, mx]) => ['M', 'F'].forEach(s => { for (let e = 0; e <= mx; e++) { let p = -1; for (const z of [-3, -2, -1, 0, 1, 2, 3]) { const v = V(m, s, e, z); if (!(v > p)) ok(false, `orden ${m}${s}${e}`); p = v; const w = X.percentil(m, s, e, v); if (Math.abs(w.z - z) > 1e-6) ok(false, 'ida y vuelta'); } } n++; }));
/* fórmulas */
[[5, 500], [10, 1000], [14, 1200], [20, 1500], [25, 1600]].forEach(([k, v]) => ok(X.holliday(k) === v, 'holliday ' + k)); cerca(X.tallaDiana(176, 162, 'M'), 175.5, 1e-9, 'diana M'); cerca(X.tallaDiana(176, 162, 'F'), 162.5, 1e-9, 'diana F'); cerca(X.edadCorregida(6, 28), 3.24, .01, 'corregida');
cerca(X.dosis(X.FARMACOS[0], 12).ml, 1.8, 1e-9, 'paracetamol'); cerca(X.dosis(X.FARMACOS[1], 10).ml, 3.5, 1e-9, 'ibuprofeno'); cerca(X.dosis(X.FARMACOS[2], 14).ml, 0.14, 1e-9, 'adrenalina'); ok(X.dosis(X.FARMACOS[2], 70).mg === 0.5, 'tope');
/* retos: 3000 semillas */
{ const vt = {}, er = {}; for (let i = 0; i < 3000; i++) { const r = X.reto('s' + i); vt[r.tipo] = (vt[r.tipo] || 0) + 1; ok(isFinite(r.sol) && X.compruebaReto(r, String(r.sol).replace('.', ',')).ok, 'reto ' + JSON.stringify(r)); ok(!X.compruebaReto(r, r.sol * 3 + 7).ok, 'reto falso');
    const p = {liquidos: r.kg > 10 && [[100 * r.kg, 'lineal'], [r.sol / 24, 'porhora']], dosis: [[r.sol * 10, 'x10'], [r.sol / 10, 'd10']], talla: [[(r.pa + r.ma) / 2, 'sin13']], corregida: [[r.m, 'cronologica']], deshid: false, apgar: [[r.sol + 1, 'uno']]}[r.tipo] || [];
    p.forEach(([v, e]) => { const z = X.compruebaReto(r, v); ok(!z.ok && z.error === e, `${r.tipo} ${e} ${JSON.stringify(r)} → ${JSON.stringify(z)}`); er[e] = 1; }); }
  ok(Object.keys(vt).length === X.TIPOS_RETO.length, 'todos los tipos'); ok(X.compruebaReto(X.reto('a'), '').vacio && X.compruebaReto(X.reto('a'), 'hola').vacio, 'vacío'); }
/* huella y GIFT */
{ const d = {a: 1, eventos: [{x: 'ñ'}]}; d.huella = X.huellaDe(d); ok(X.huellaOk(d), 'huella'); d.a = 2; ok(!X.huellaOk(d), 'huella alterada'); }
LG.forEach(l => { const g = X.bancoGIFT(l); ok((g.match(/^=/gm) || []).length === 48 && (g.match(/^~%-25%/gm) || []).length === 144, 'GIFT ' + l); });
console.log(`${n - mal.length}/${n} comprobaciones correctas`); if (mal.length) { console.log([...new Set(mal)].slice(0, 60).join('\n')); process.exit(1); }
