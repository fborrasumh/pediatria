/* ══ Laboratorio pediátrico: fórmulas y retos (lógica pura, sin DOM; se prueba en Node). ══ */
/* error function → percentil a partir de z (Abramowitz y Stegun 7.1.26, error < 1,5e-7) */
function phi(z) { const x = Math.abs(z) / Math.SQRT2, k = 1 / (1 + 0.3275911 * x), y = 1 - (((((1.061405429 * k - 1.453152027) * k) + 1.421413741) * k - 0.284496736) * k + 0.254829592) * k * Math.exp(-x * x); return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; }
const Z_PC = [[3, -1.88079], [15, -1.03643], [50, 0], [85, 1.03643], [97, 1.88079]];
const MEDIDAS = {
  peso: {es: 'Peso', en: 'Weight', pt: 'Peso', u: 'kg', max: 120, lo: 0.5, hi: 120}, talla: {es: 'Longitud o talla', en: 'Length or height', pt: 'Comprimento ou estatura', u: 'cm', max: 228, lo: 30, hi: 220},
  imc: {es: 'IMC', en: 'BMI', pt: 'IMC', u: 'kg/m²', max: 228, lo: 7, hi: 60}, pc: {es: 'Perímetro cefálico', en: 'Head circumference', pt: 'Perímetro cefálico', u: 'cm', max: 60, lo: 20, hi: 65}};
/* LMS interpolado a la edad exacta en meses */
function lms(med, sexo, mes) { const T = OMS[med][sexo], i = Math.floor(mes), f = mes - i; if (mes < 0 || mes > T.length - 1) return null; const a = T[i], b = T[Math.min(i + 1, T.length - 1)]; return [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * f); }
const valorZ = ([L, M, S], z) => Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
const zDe = ([L, M, S], x) => Math.abs(L) < 1e-6 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S);
function percentil(med, sexo, mes, x) { const p = lms(med, sexo, mes); if (!p || !(x > 0)) return null; const z = zDe(p, x); return isFinite(z) ? {z, p: phi(z) * 100, med: p[1]} : null; }
const edadCorregida = (meses, semanasGest) => semanasGest >= 37 ? meses : Math.max(0, meses - (40 - semanasGest) / 4.348);
const tallaDiana = (padre, madre, sexo) => (padre + madre + (sexo === 'M' ? 13 : -13)) / 2;

/* ventanas de adquisición motora (percentiles 1 y 99, meses): WHO Multicentre Growth Reference Study, Acta Paediatr Suppl 2006;450:86-95 */
const HITOS = [
  {id: 'sentarse', es: 'Se sienta sin apoyo', en: 'Sits without support', pt: 'Senta-se sem apoio', a: 3.8, b: 9.2},
  {id: 'pieayuda', es: 'De pie con ayuda', en: 'Stands with assistance', pt: 'De pé com ajuda', a: 4.8, b: 11.4},
  {id: 'gatear', es: 'Gatea', en: 'Hands-and-knees crawling', pt: 'Gatinha', a: 5.2, b: 13.5},
  {id: 'andarayuda', es: 'Anda con ayuda', en: 'Walks with assistance', pt: 'Anda com ajuda', a: 5.9, b: 13.7},
  {id: 'pie', es: 'De pie sin ayuda', en: 'Stands alone', pt: 'De pé sem ajuda', a: 6.9, b: 16.9},
  {id: 'andar', es: 'Anda sin ayuda', en: 'Walks alone', pt: 'Anda sem ajuda', a: 8.2, b: 17.6}];
const estadoHito = (h, mes) => mes > h.b ? 'tarde' : mes >= h.a ? 'ventana' : 'pronto';

/* líquidos: Holliday-Segar (100/50/20 ml/kg/día) y déficit por pérdida de peso */
const holliday = kg => kg <= 10 ? 100 * kg : kg <= 20 ? 1000 + 50 * (kg - 10) : 1500 + 20 * (kg - 20);
const deficitMl = (previo, actual) => (previo - actual) * 1000;
const pctDeshid = (previo, actual) => (previo - actual) / previo * 100;
/* fármacos del laboratorio: mg/kg por dosis, concentración (mg/ml) y máximo por dosis. SOLO para practicar el cálculo. */
const FARMACOS = [
  {id: 'paracetamol', es: 'Paracetamol oral, 15 mg/kg', en: 'Oral paracetamol, 15 mg/kg', pt: 'Paracetamol oral, 15 mg/kg', mgkg: 15, conc: 100, max: 1000, dec: 1},
  {id: 'ibuprofeno', es: 'Ibuprofeno oral, 7 mg/kg', en: 'Oral ibuprofen, 7 mg/kg', pt: 'Ibuprofeno oral, 7 mg/kg', mgkg: 7, conc: 20, max: 400, dec: 1},
  {id: 'adrenalina', es: 'Adrenalina intramuscular en la anafilaxia, 0,01 mg/kg', en: 'Intramuscular adrenaline in anaphylaxis, 0.01 mg/kg', pt: 'Adrenalina intramuscular na anafilaxia, 0,01 mg/kg', mgkg: 0.01, conc: 1, max: 0.5, dec: 2}];
function dosis(f, kg) { const mg = Math.min(f.mgkg * kg, f.max); return {mg, ml: mg / f.conc, tope: f.mgkg * kg > f.max}; }
/* Apgar: 5 signos de 0 a 2 */
const APGAR = [
  {id: 'fc', es: ['ausente', 'menor de 100', '100 o más'], en: ['absent', 'below 100', '100 or above'], pt: ['ausente', 'inferior a 100', '100 ou mais']},
  {id: 'resp', es: ['ausente', 'irregular o débil', 'llanto vigoroso'], en: ['absent', 'irregular or weak', 'vigorous cry'], pt: ['ausente', 'irregular ou fraca', 'choro vigoroso']},
  {id: 'tono', es: ['flácido', 'alguna flexión', 'movimiento activo'], en: ['limp', 'some flexion', 'active movement'], pt: ['flácido', 'alguma flexão', 'movimento ativo']},
  {id: 'refl', es: ['sin respuesta', 'mueca', 'tos o llanto'], en: ['no response', 'grimace', 'cough or cry'], pt: ['sem resposta', 'careta', 'tosse ou choro']},
  {id: 'color', es: ['azul o pálido', 'cuerpo rosado y extremidades azules', 'todo rosado'], en: ['blue or pale', 'pink body and blue limbs', 'pink all over'], pt: ['azul ou pálido', 'corpo rosado e extremidades azuis', 'todo rosado']}];

/* retos con solución calculada; los errores típicos se reconocen recalculando con el método mal aplicado */
const TIPOS_RETO = ['liquidos', 'dosis', 'talla', 'corregida', 'deshid', 'apgar'];
function reto(sem) {
  const r = prng(sem), pick = a => a[Math.floor(r() * a.length)], tipo = pick(TIPOS_RETO);
  if (tipo === 'liquidos') { const kg = pick([6, 8, 12, 14, 16, 18, 22, 25, 28, 32]); return {tipo, kg, sol: holliday(kg), tol: 5, u: 'ml/24 h'}; }
  if (tipo === 'dosis') { const f = pick([0, 1, 2]), kg = pick([6, 8, 10, 12, 14, 16, 18, 20]), d = dosis(FARMACOS[f], kg); return {tipo, f, kg, sol: d.ml, tol: Math.max(0.005, d.ml * 0.04), u: 'ml'}; }
  if (tipo === 'talla') { const pa = pick([168, 171, 174, 177, 180, 183]), ma = pick([155, 158, 161, 164, 167, 170]), sexo = pick(['M', 'F']); return {tipo, pa, ma, sexo, sol: tallaDiana(pa, ma, sexo), tol: 0.3, u: 'cm'}; }
  if (tipo === 'corregida') { const sg = pick([24, 28, 32]), m = pick([5, 6, 8, 9, 10, 12]); return {tipo, sg, m, sol: m - (40 - sg) / 4, tol: 0.4, u: 'meses'}; }
  if (tipo === 'deshid') { const pr = pick([8, 10, 12, 15, 20]), pc = pick([3, 5, 8, 10]), ac = +(pr * (1 - pc / 100)).toFixed(2); return {tipo, pr, ac, sol: pctDeshid(pr, ac), tol: 0.3, u: '%'}; }
  const s = APGAR.map(() => Math.floor(r() * 3)); return {tipo, s, sol: s.reduce((a, b) => a + b, 0), tol: 0, u: ''};
}
function compruebaReto(rt, x) {
  const tx = String(x).trim().replace(',', '.'); if (!tx || !isFinite(tx)) return {ok: false, vacio: true};
  x = Number(tx);
  const cerca = (v, t = rt.tol) => Math.abs(x - v) <= t + 1e-9;
  if (cerca(rt.sol)) return {ok: true};
  let error = null;
  if (rt.tipo === 'liquidos') { if (rt.kg > 10 && cerca(100 * rt.kg)) error = 'lineal'; else if (cerca(rt.sol / 24, 1)) error = 'porhora'; }
  else if (rt.tipo === 'dosis') { const f = FARMACOS[rt.f], mg = dosis(f, rt.kg).mg; if (cerca(rt.sol * 10, rt.tol * 10)) error = 'x10'; else if (cerca(rt.sol / 10, rt.tol / 10)) error = 'd10'; else if (cerca(mg, mg * 0.03)) error = 'mg'; }
  else if (rt.tipo === 'talla') { if (cerca((rt.pa + rt.ma) / 2)) error = 'sin13'; else if (cerca(tallaDiana(rt.pa, rt.ma, rt.sexo === 'M' ? 'F' : 'M'))) error = 'sexo'; }
  else if (rt.tipo === 'corregida') { if (cerca(rt.m, 0.1)) error = 'cronologica'; else if (cerca(rt.m + (40 - rt.sg) / 4)) error = 'suma'; }
  else if (rt.tipo === 'deshid') { if (cerca((rt.pr - rt.ac) / rt.ac * 100, 0.05)) error = 'pesoactual'; else if (cerca(rt.pr - rt.ac, 0.02)) error = 'kilos'; }
  else if (Math.abs(x - rt.sol) === 1) error = 'uno';
  return {ok: false, error};
}
