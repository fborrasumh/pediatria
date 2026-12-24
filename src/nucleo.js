/* ══ Lógica pura de PediatrIA (sin DOM): se prueba en Node con vm. Mismos eventos y misma hora → misma ruta.
   La IA no interviene en nada de este fichero. ══ */
const ITEM = Object.fromEntries(BANCO.map(q => [q.id, q]));
const DIA = 864e5;
const INTERVALOS = [0, 1, 3, 7, 16];          // días hasta el siguiente repaso según la «caja» del ítem (Leitner)
const SEPARACION = 3;                          // un ítem no se repite hasta que pasen al menos 3 preguntas
const dificultad = b => (b - 2.5) * 0.8;       // Bloom 1..4 → dificultad en la escala del modelo
const pAcierto = (th, d) => 1 / (1 + Math.exp(-(th - d)));
const dominioDe = th => pAcierto(th, dificultad(3));   // prob. de acertar un ítem de «aplicar»
const NIVELES = [[0.5, 'Inicial'], [0.7, 'En progreso'], [0.85, 'Bueno'], [Infinity, 'Consolidado']];
const nivel = p => NIVELES.find(([l]) => p < l)[1];

/* PRNG reproducible (mulberry32) y semilla desde texto */
function prng(sem) { let a = typeof sem === 'number' ? sem >>> 0 : semillaDe(sem); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function semillaDe(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function baraja(arr, sem) { const r = prng(sem), a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/* orden de las opciones en pantalla (para no memorizar posiciones) */
const ordenOpciones = (id, n = 0) => baraja([0, 1, 2, 3], id + '|' + n);

/* ── modelo de dominio por unidad (Elo simplificado) + estado de repaso por ítem ── */
function modelo(eventos) {
  const th = {}, nRa = {}, items = {};
  CURR.ra.forEach(r => { th[r.id] = 0; nRa[r.id] = 0; });
  for (const e of eventos) {
    if (e.tipo !== 'resp' || !ITEM[e.item]) continue;
    const q = ITEM[e.item], y = e.ok ? 1 : 0, p = pAcierto(th[q.ra], dificultad(q.b));
    nRa[q.ra]++; th[q.ra] += Math.max(0.45, 1.6 / Math.sqrt(nRa[q.ra])) * (y - p);
    const s = items[q.id] || {caja: 0, n: 0, ok: 0};
    s.n++; if (y) { s.ok++; s.caja = Math.min(s.caja + 1, INTERVALOS.length - 1); } else s.caja = 0;
    s.ult = e.ts; s.due = e.ts + INTERVALOS[s.caja] * DIA; items[q.id] = s;
  }
  const dom = {}; CURR.ra.forEach(r => dom[r.id] = nRa[r.id] ? dominioDe(th[r.id]) : null);
  return {th, nRa, items, dom};
}

/* ── siguiente actividad: reglas deterministas y explicables (el motivo se guarda como datos y se redacta al pintar) ── */
function siguiente(eventos, ahora) {
  const m = modelo(eventos), resp = eventos.filter(e => e.tipo === 'resp');
  const recientes = new Set(resp.slice(-SEPARACION).map(e => e.item)), ultRa = resp.length ? ITEM[resp.at(-1).item]?.ra : null;
  // 1) diagnóstico inicial: una pregunta de cada RA aún sin respuesta (la de nivel de Bloom más bajo)
  const sinDatos = CURR.ra.find(r => !m.nRa[r.id]);
  if (sinDatos) { const q = BANCO.filter(x => x.ra === sinDatos.id).sort((a, b) => a.b - b.b || a.id.localeCompare(b.id))[0]; return {item: q.id, motivo: {tipo: 'diagnostico', ra: q.ra}}; }
  // 2) repaso espaciado: ítems vencidos, primero los fallados y los más antiguos
  const vencidos = Object.entries(m.items).filter(([id, s]) => s.due <= ahora && !recientes.has(id)).sort((a, b) => a[1].caja - b[1].caja || a[1].due - b[1].due || a[0].localeCompare(b[0]));
  if (vencidos.length) { const [id, s] = vencidos[0]; return {item: id, motivo: {tipo: 'repaso', ra: ITEM[id].ra, fallo: s.caja === 0, dias: Math.max(0, Math.round((ahora - s.ult) / DIA))}}; }
  // 3) RA con menor dominio; se intercala (no repite el RA anterior si hay otro casi igual de flojo)
  const orden = CURR.ra.map(r => r.id).sort((a, b) => m.dom[a] - m.dom[b] || a.localeCompare(b));
  let ra = orden[0];
  if (ra === ultRa && orden[1] && m.dom[orden[1]] - m.dom[ra] < 0.08) ra = orden[1];
  const cand = BANCO.filter(q => q.ra === ra && !recientes.has(q.id));
  const nuevos = cand.filter(q => !m.items[q.id]);
  let q;
  if (nuevos.length) q = nuevos.sort((a, b) => Math.abs(dificultad(a.b) - m.th[ra]) - Math.abs(dificultad(b.b) - m.th[ra]) || a.id.localeCompare(b.id))[0];
  else q = cand.sort((a, b) => (m.items[a.id].due - m.items[b.id].due) || a.id.localeCompare(b.id))[0];
  if (!q) q = BANCO.find(x => x.ra === ra);
  return {item: q.id, motivo: {tipo: m.dom[ra] >= 0.85 ? 'consolidar' : 'refuerzo', ra, dom: m.dom[ra], nuevo: !m.items[q.id]}};
}
const pendientesRepaso = (eventos, ahora) => Object.values(modelo(eventos).items).filter(s => s.due <= ahora).length;

/* ── examen: regla de la guía (cada error descuenta 0,25 del valor de una pregunta; las respuestas en blanco no puntúan) ── */
function notaExamen(aciertos, errores, n, pen = CURR.examen.penalizacion) { return n ? Math.max(0, (aciertos - pen * errores) / n * 10) : 0; }
/* valor esperado de contestar al azar entre k opciones que quedan */
const valorAzar = (k, pen = CURR.examen.penalizacion) => 1 / k - pen * (1 - 1 / k);
/* simulacro: selección estratificada por RA y reproducible con la semilla */
function eligeSimulacro(n, sem) {
  const porRa = CURR.ra.map(r => baraja(BANCO.filter(q => q.ra === r.id).map(q => q.id), sem + '|' + r.id));
  const out = []; for (let k = 0; out.length < Math.min(n, BANCO.length); k++) for (const l of porRa) if (l[k] && out.length < n) out.push(l[k]);
  return baraja(out, sem + '|orden');
}
function corrigeSimulacro(items, resp) {
  let a = 0, e = 0, b = 0; const porRa = {};
  items.forEach(id => { const q = ITEM[id], r = resp[id], x = porRa[q.ra] || (porRa[q.ra] = {a: 0, e: 0, b: 0});
    if (r === undefined || r === null) { b++; x.b++; } else if (r === q.c) { a++; x.a++; } else { e++; x.e++; } });
  return {a, e, b, n: items.length, nota: notaExamen(a, e, items.length), notaSinPen: items.length ? a / items.length * 10 : 0, porRa};
}

/* ── nota final con la regla de la guía (págs. 10-11): teoría 80 %, evaluación continuada 10 %, prácticas 10 %.
   Mínimos: teoría «igual o superior a 5/10», continuada «superior a 5/10», prácticas «al menos un 5/10».
   Si falta algún mínimo no se promedia; la guía no dice qué nota figura entonces, y la app no la inventa. ── */
function notaFinal({teoria, continua, practicas}) {
  const v = [teoria, continua, practicas].map(Number);
  if ([teoria, continua, practicas].some(x => x === '' || x == null) || v.some(x => !isFinite(x) || x < 0 || x > 10)) return null;
  const falla = []; if (v[0] < 5) falla.push('teoria'); if (!(v[1] > 5)) falla.push('continua'); if (v[2] < 5) falla.push('practicas');
  const media = (v[0] * 80 + v[1] * 10 + v[2] * 10) / 100;
  return {media, promedia: !falla.length, falla, nota: falla.length ? null : media};
}
/* cobertura de los 12 objetivos de la guía: preguntas respondidas y aciertos por objetivo */
function porObjetivo(eventos) {
  const o = Object.fromEntries(CURR.objetivos.map(x => [x.id, {n: 0, ok: 0, total: BANCO.filter(q => q.obj === x.id).length}]));
  for (const e of eventos) if (e.tipo === 'resp' && ITEM[e.item]) { const x = o[ITEM[e.item].obj]; x.n++; if (e.ok) x.ok++; }
  return o;
}

/* ── entrevista: qué temas ha explorado el estudiante (lo decide el código, no la IA) ── */
const _pad = s => ' ' + norm(s) + ' ';
function temasDe(texto, lang) {
  const h = _pad(texto), out = [];
  for (const tm of TEMAS) if ((tm.k[lang] || tm.k.es).some(k => h.includes(' ' + k))) out.push(tm.id);
  return out;
}
/* respuesta del paciente SIN IA: la del tema más específico de la pregunta (y el saludo delante si lo hay) */
function respuestaLocal(caso, texto, lang) {
  const ts = temasDe(texto, lang), r = caso.r[lang] || caso.r.es;
  const prin = PRIORIDAD.find(id => id !== 'saludo' && ts.includes(id));
  if (!prin) return ts.includes('saludo') ? r.saludo : (NO_ENTIENDO[lang] || NO_ENTIENDO.es);
  return (ts.includes('saludo') ? r.saludo + ' ' : '') + r[prin];
}
const esAbierta = (texto, lang) => String(texto).split(/[.?!¿¡]+/).map(norm).filter(Boolean).some(f => (ABIERTAS[lang] || ABIERTAS.es).some(a => f === a || f.startsWith(a + ' ')));
/* resumen de una consulta: cobertura por tema y fase, preguntas abiertas */
function analizaConsulta(turnos, lang) {
  const est = turnos.filter(x => x.de === 'est'), cub = new Set();
  est.forEach(x => temasDe(x.txt, lang).forEach(id => cub.add(id)));
  const porFase = FASES.map(f => { const ts = TEMAS.filter(tm => tm.fase === f.id); return {fase: f.id, total: ts.length, hechos: ts.filter(tm => cub.has(tm.id)).length}; });
  return {preguntas: est.length, abiertas: est.filter(x => esAbierta(x.txt, lang)).length, cubiertos: TEMAS.filter(tm => cub.has(tm.id)).map(tm => tm.id), faltan: TEMAS.filter(tm => !cub.has(tm.id)).map(tm => tm.id), porFase, pct: Math.round(cub.size / TEMAS.length * 100)};
}
/* la respuesta de la IA como paciente se acepta solo si no «se diagnostica» ni inventa cifras ajenas al guion */
function revisaRespuestaIA(caso, txt, lang) {
  const n = _pad(txt), guion = Object.values(caso.r[lang] || caso.r.es).join(' ') + ' ' + Object.values(caso.edad).join(' ');
  const prohibida = caso.prohibidas.find(p => n.includes(' ' + norm(p) + ' '));
  const cifras = numerosNuevos(txt, guion);
  return {ok: !prohibida && !cifras.length && String(txt).trim().length > 0, prohibida: prohibida || null, cifras};
}
/* el comentario de la IA no puede poner notas (la IA nunca califica) */
const pareceNota = s => /\b\d{1,3}\s?%|\b\d+(?:[.,]\d+)?\s?\/\s?10\b|\b(?:nota|calificaci[oó]n|aprobad|suspens|grade|score|pass mark|classifica[cç][aã]o|aprovad|reprovad)\w*|\b(?:te pongo|te doy|merece[s]?|sacas?|i give you|i'd give you|you deserve|you get|dou-te|daria)\s+(?:un|una|a|an|um|uma)?\s*\d/i.test(String(s));

/* ── exportación del banco a Moodle (GIFT) ── */
const giftEsc = s => String(s).replace(/([~=#{}:\\])/g, '\\$1');
function bancoGIFT(lang) {
  return BANCO.map(q => { const x = q[lang] || q.es; return `// ${q.id} · U${+q.ra} · objetivo ${q.obj} · Bloom ${q.b}\n$CATEGORY: PediatrIA/U${+q.ra}\n::${q.id}::${giftEsc(x.q)} {\n${x.o.map((o, i) => (i === q.c ? '=' : '~%-25%') + giftEsc(o)).join('\n')}\n####${giftEsc(x.e)}\n}`; }).join('\n\n') + '\n';
}

