/* ── lógica pura del cierre, la segunda visita y las competencias ── */
const _hay = (texto, ks) => { const h = _pad(texto); return ks.some(k => h.includes(' ' + norm(k) + (k.endsWith(' ') ? ' ' : ''))); };
/* juicio y plan: hipótesis solo en el juicio; el plan cuenta si aparece en el plan escrito O en lo que se dijo al paciente */
/* elementos críticos de seguridad del plan que faltan (ids) */
const criticosDe = (casoId, planHecho) => (CIERRE[casoId] ? CIERRE[casoId].plan : []).filter(el => el.crit && !planHecho.includes(el.id)).map(el => el.id);
const TOPE_CRITICO = 0.4;
function evaluaCierre(casoId, juicio, plan, dichoAlPaciente, lang) {
  const c = CIERRE[casoId]; if (!c) return null;
  const k = el => el.k[lang] || el.k.es;
  const r = {hip: c.hip.map(el => ({id: el.id, ok: _hay(juicio, k(el))})), plan: c.plan.map(el => ({id: el.id, ok: _hay(plan + ' \n ' + dichoAlPaciente, k(el))}))};
  if (c.plan.some(el => el.crit)) r.critico = criticosDe(casoId, r.plan.filter(x => x.ok).map(x => x.id));
  return r;
}
/* ¿qué pasó entre la visita 1 y la 2? reg = registro de la visita 1 en S.consultas */
function evolucion(casoId, reg) {
  const v = VISITA2[casoId]; if (!v || !reg) return null;
  const faltanTemas = v.claves.filter(id => !(reg.cubiertos || []).includes(id));
  const planOk = v.plan.some(id => (reg.plan || []).includes(id));
  return {tipo: !faltanTemas.length && planOk ? 'bien' : 'mal', faltanTemas, planOk};
}
/* el paciente tal como se presenta en esta visita (la visita 2 sobrescribe parte del guion) */
function vistaCaso(casoId, visita = 1, tipo = 'bien') {
  const c = CASO(casoId); if (visita !== 2 || !VISITA2[casoId]) return c;
  const o = VISITA2[casoId][tipo], r = {};
  for (const lg of Object.keys(c.r)) r[lg] = {...c.r[lg], ...(o.r[lg] || {})};
  return {...c, entrada: o.entrada, r, docente: o.docente, visita: 2, evol: tipo};
}
/* competencias de la entrevista (lista de verificación tipo ECOE, calculada por el código; NO es una nota) */
const COMPETENCIAS = [
  {id: 'recibimiento', es: 'Recibimiento', en: 'Opening', pt: 'Acolhimento', temas: ['saludo'], min: 1},
  {id: 'biomedica', es: 'Exploración del problema', en: 'Exploring the problem', pt: 'Exploração do problema', temas: ['motivo', 'cronologia', 'sintomas', 'antecedentes'], min: 3},
  {id: 'pediatrica', es: 'Anamnesis pediátrica (perinatal, alimentación, desarrollo, vacunas)', en: 'Paediatric history (perinatal, feeding, development, vaccines)', pt: 'Anamnese pediátrica (perinatal, alimentação, desenvolvimento, vacinas)', temas: ['perinatal', 'alimentacion', 'desarrollo', 'vacunas'], min: 3},
  {id: 'contexto', es: 'Familia y preocupaciones', en: 'Family and concerns', pt: 'Família e preocupações', temas: ['familia', 'preocupaciones'], min: 2},
  {id: 'estilo', es: 'Preguntas abiertas (al menos un tercio)', en: 'Open questions (at least a third)', pt: 'Perguntas abertas (pelo menos um terço)'},
  {id: 'cierreEnt', es: 'Cierre de la entrevista (resumen, plan, seguimiento)', en: 'Closing the interview (summary, plan, follow-up)', pt: 'Fecho da entrevista (resumo, plano, seguimento)', temas: ['resumen', 'plan', 'seguimiento'], min: 3},
  {id: 'juicio', es: 'Juicio clínico', en: 'Clinical judgement', pt: 'Juízo clínico'},
  {id: 'planClin', es: 'Plan clínico', en: 'Clinical plan', pt: 'Plano clínico'},
  {id: 'seguridad', es: 'Seguridad del niño (decisión crítica del caso)', en: 'Child safety (the case’s critical decision)', pt: 'Segurança da criança (decisão crítica do caso)'},
  {id: 'tiempo', es: 'Gestión del tiempo', en: 'Time management', pt: 'Gestão do tempo'}
];
/* estado de cada competencia: 'si' · 'parcial' · 'no' · null (no aplica) */
function competencias(an, cierre, cons) {
  const out = {};
  for (const cp of COMPETENCIAS) {
    let est = null, det = '';
    if (cp.temas) { const n = cp.temas.filter(id => an.cubiertos.includes(id)).length; est = n >= cp.min ? 'si' : n ? 'parcial' : 'no'; det = n + '/' + cp.temas.length; }
    else if (cp.id === 'estilo') { const f = an.preguntas ? an.abiertas / an.preguntas : 0; est = f >= 1 / 3 ? 'si' : an.abiertas ? 'parcial' : 'no'; det = an.abiertas + '/' + an.preguntas; }
    else if ((cp.id === 'juicio' || cp.id === 'planClin') && cierre) { const arr = cp.id === 'juicio' ? cierre.hip : cierre.plan, n = arr.filter(x => x.ok).length; est = n * 2 >= arr.length ? 'si' : n ? 'parcial' : 'no'; det = n + '/' + arr.length; }
    else if (cp.id === 'seguridad' && cierre && cierre.critico !== undefined) { est = cierre.critico.length ? 'no' : 'si'; det = cierre.critico.length ? '!' : ''; }
    else if (cp.id === 'tiempo' && cons && cons.limite) { est = cons.agotado ? 'no' : 'si'; det = Math.round((cons.dur || 0) / 60) + '/' + Math.round(cons.limite / 60) + ' min'; }
    out[cp.id] = {est, det};
  }
  return out;
}
const ORAL = Object.fromEntries(ORALES.map(o => [o.id, o]));
/* ideas clave cubiertas en una explicación (orientativo, por palabras clave) */
function evaluaOral(id, texto, lang) { const o = ORAL[id]; if (!o) return null; const k = el => el.k[lang] || el.k.es; return o.ideas.map(el => ({id: el.id, ok: _hay(texto, k(el))})); }
function siguienteOral(ra, hechos) { const its = ORALES.filter(o => !ra || o.ra === ra).map(o => o.id); const pend = its.filter(id => !hechos.includes(id)); return (pend.length ? pend : its)[0] || null; }

/* ══ evaluación a partir del JSON de cada estudiante (lógica pura, sin DOM).
   El panel del profesorado RECALCULA todo desde los eventos y las consultas; no se fía de resúmenes. ══ */
/* SHA-256 sin dependencias (huella de integridad del JSON y clave del profesorado) */
function sha256s(str) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const b = new TextEncoder().encode(str), l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
  m.set(b); m[l] = 0x80; const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8 >>> 0); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Uint32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) { const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
    let [a, bb, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
const SAL = 'PediatrIA-1945';
/* huella: detecta cambios hechos a mano en el JSON. No es una firma criptográfica: quien lea este código puede recalcularla. */
function huellaDe(d) { const {huella, ...resto} = d; return sha256s(SAL + JSON.stringify(resto)); }
const huellaOk = d => typeof d.huella === 'string' && d.huella === huellaDe(d);

const PESOS_DEF = {conocimiento: 40, consultas: 30, oral: 20, simulacro: 10};
const NIV = {si: 1, parcial: 0.5, no: 0};
const media = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const unidadDe = c => 'U' + (+c.ra[0]);
/* calidad de una consulta registrada: competencias recalculadas por el código (0 a 1) */
function calidadConsulta(c) {
  const ci = CIERRE[c.caso], v1 = (c.visita || 1) === 1;
  const res = ci && v1 ? {hip: ci.hip.map(x => ({id: x.id, ok: (c.hip || []).includes(x.id)})), plan: ci.plan.map(x => ({id: x.id, ok: (c.plan || []).includes(x.id)})), ...(ci.plan.some(x => x.crit) ? {critico: criticosDe(c.caso, c.plan || [])} : {})} : null;
  const cp = competencias({cubiertos: c.cubiertos || [], preguntas: c.preguntas || 0, abiertas: c.abiertas || 0}, res, {limite: c.limite || 0, dur: c.dur || 0, agotado: !!c.agotado});
  const v = Object.values(cp).filter(x => x.est).map(x => NIV[x.est]), critico = !!(res && res.critico && res.critico.length);
  return {cp, critico, q: critico ? Math.min(TOPE_CRITICO, media(v)) : media(v)};   // un error crítico de seguridad no se compensa con lo demás
}
/* evaluación completa de un estudiante a partir de su JSON (o de su estado local) */
function evaluacion(d, pesos = PESOS_DEF) {
  const ev = (d.eventos || []).map(e => ({...e, ts: typeof e.ts === 'string' ? Date.parse(e.ts) : e.ts}));
  const m = modelo(ev), resp = ev.filter(e => e.tipo === 'resp' && ITEM[e.item]), ok = resp.filter(e => e.ok).length;
  const conocimiento = 10 * media(CURR.ra.map(r => m.dom[r.id] ?? 0));
  /* consultas: la mejor visita 1 de cada paciente */
  const cons = (d.consultas || []).filter(c => CASOS.some(x => x.id === c.caso));
  const mejor = {}, porComp = {};
  for (const c of cons) {
    if ((c.visita || 1) !== 1) continue;
    const r = calidadConsulta(c);
    if (!(c.caso in mejor) || r.q > mejor[c.caso].q) mejor[c.caso] = r;
  }
  for (const r of Object.values(mejor)) for (const [k, x] of Object.entries(r.cp)) if (x.est) (porComp[k] = porComp[k] || []).push(NIV[x.est]);
  const nPac = Object.keys(mejor).length, calidad = media(Object.values(mejor).map(r => r.q));
  const consultas = 10 * (0.5 * Math.min(1, nPac / CASOS.length) + 0.5 * calidad);
  const porUnidad = {}; CURR.unidades.forEach(u => porUnidad[u.id] = {hechos: 0, total: 0});
  CASOS.forEach(c => { const u = unidadDe(c); porUnidad[u].total++; if (mejor[c.id]) porUnidad[u].hechos++; });
  const v2 = cons.filter(c => c.visita === 2);
  /* tutor oral: la mejor explicación de cada pregunta (ideas clave detectadas / total) */
  const mejorOral = {};
  for (const e of ev) if (e.tipo === 'oral' && ORAL[e.item] && e.de) mejorOral[e.item] = Math.max(mejorOral[e.item] ?? 0, (e.ideas || 0) / e.de);
  const nOral = Object.keys(mejorOral).length, ideas = media(Object.values(mejorOral));
  const oral = 10 * (0.5 * Math.min(1, nOral / ORALES.length) + 0.5 * ideas);
  const oralUnidad = {}; CURR.unidades.forEach(u => oralUnidad[u.id] = {hechos: 0, total: 0});
  ORALES.forEach(o => { const u = 'U' + (+o.ra); oralUnidad[u].total++; if (o.id in mejorOral) oralUnidad[u].hechos++; });
  /* simulacro: la mejor nota */
  const sims = ev.filter(e => e.tipo === 'sim' && typeof e.nota === 'number');
  const simulacro = sims.length ? Math.max(0, Math.min(10, Math.max(...sims.map(e => e.nota)))) : 0;
  const notas = {conocimiento, consultas, oral, simulacro}, sp = Object.values(pesos).reduce((a, b) => a + (+b || 0), 0) || 1;
  const indice = Object.keys(notas).reduce((s, k) => s + notas[k] * (+pesos[k] || 0), 0) / sp;
  const ultima = Math.max(0, ...ev.map(e => e.ts || 0), ...cons.map(c => Date.parse(c.ts) || 0));
  return {notas, indice, dom: m.dom, nRa: m.nRa, nResp: resp.length, pctOk: resp.length ? ok / resp.length : null,
    nPac, calidad, nCriticos: Object.values(mejor).filter(r => r.critico).length, porComp: Object.fromEntries(Object.entries(porComp).map(([k, a]) => [k, media(a)])), porUnidad, mejor,
    nV2: v2.length, nV2bien: v2.filter(c => c.evol === 'bien').length, nOral, ideas, oralUnidad, nSim: sims.length, ultima};
}

