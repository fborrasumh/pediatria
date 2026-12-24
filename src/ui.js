/* ══ PediatrIA · interfaz. La lógica pura (modelo, ruta, cálculos, cobertura) está en nucleo.js; aquí solo se pinta y se llama a la IA.
   Idiomas: frases en español con t(); los diccionarios en i18n.js. El estado guarda DATOS, no frases. ══ */
const STEPS = ['Inicio', 'Ruta', 'Consulta', 'Tutor oral', 'Laboratorio', 'Simulacro', 'Progreso'];
const HUBS = ['Guía docente', 'Profesorado'];
const NAV = [['Empezar', 'Prueba el ejemplo: no necesita clave.'], ['Siguiente: consulta', 'Responde y pulsa «Siguiente pregunta».'], ['Siguiente: tutor oral', 'Habla o escribe; termina la consulta para ver el análisis.'], ['Siguiente: laboratorio', 'Explica en voz alta antes de ver la respuesta.'],
  ['Siguiente: simulacro', 'Cambia los datos del niño o resuelve un reto.'], ['Siguiente: progreso', 'Contesta, deja en blanco lo que no sepas y corrige.'], ['Volver al inicio', 'Descarga tu progreso o calcula tu nota.']];
const RENDER = {0: pintaInicio, 1: pintaRuta, 2: pintaConsulta, 3: pintaTutor, 4: pintaLab, 5: pintaSim, 6: pintaProgreso, 7: pintaGuia, 8: pintaProf};
const GLOS = [
  ['¿Qué es PediatrIA?', 'Un sistema de práctica para Pediatría I (asignatura 1945, Grado en Medicina, UMH) construido a partir de su guía docente.'],
  ['Ruta adaptativa', 'Primero, una pregunta de cada unidad (diagnóstico). Después el código elige: repasos que te tocan (primero lo fallado) y, si no hay, la unidad con menos dominio, intercalando temas. Siempre ves el porqué.'],
  ['Dominio', 'Probabilidad estimada de acertar una pregunta de aplicación de esa unidad, calculada con un modelo tipo Elo a partir de tus respuestas. Es una estimación, no una nota.'],
  ['Consulta por voz', 'El micrófono usa el reconocimiento de voz del navegador (Chrome o Edge; en otros navegadores, escribe). La voz de la familia la genera tu sistema. Sin clave de IA, la madre o el padre responden con su guion y solo entienden preguntas sobre los temas de la entrevista.'],
  ['Análisis de la entrevista', 'El código detecta por palabras clave qué temas has explorado (perinatal, alimentación, desarrollo, vacunas, preocupaciones, resumen, plan…). Es orientativo: una pregunta formulada de forma poco habitual puede no reconocerse, y no detecta negaciones.'],
  ['Error crítico de seguridad', 'Algunos casos tienen una decisión que no puede faltar (por ejemplo, enviar hoy al hospital a un recién nacido con fiebre). Si no aparece en tu plan ni en lo que dijiste a la familia, la app lo avisa y la calidad de esa consulta no pasa del 40 %, por bien que hayas hecho lo demás.'],
  ['Segunda visita', 'Dos familias vuelven semanas después. Cómo vuelven lo decide el código, no la IA: depende de si exploraste los temas clave del caso y acordaste algún elemento esencial del plan.'],
  ['Modo ECOE y consulta telefónica', 'Con cronómetro, la consulta termina sola al acabarse el tiempo (7 minutos, como una estación de ECOE, o 10). En la consulta telefónica no puedes ver ni explorar al niño: todo depende de las preguntas.'],
  ['Laboratorio', 'Los percentiles usan las tablas LMS de la OMS (patrones de 2006 hasta los 5 años y referencia de 2007 después). Las ventanas de desarrollo motor son las del estudio multicéntrico de la OMS. Los líquidos y las dosis son fórmulas de manual para practicar el cálculo: no sirven para prescribir.'],
  ['Qué hace la IA', 'Con tu clave, la IA interpreta a la familia y, si lo pides, comenta tu entrevista o tu respuesta oral. El código descarta las respuestas que usen términos de diagnóstico o cifras que no están en el guion, y comprueba que las citas del comentario aparecen en lo que dijiste. La IA nunca pone notas.'],
  ['Entrega y panel del profesorado', 'En «Tu progreso» descargas un JSON con tu nombre y todo tu trabajo (nunca el texto que escribiste). El profesorado lo sube a su panel con su clave: la app recalcula todo desde tus respuestas y da un índice orientativo con pesos que decide el profesorado. Una huella detecta si el archivo se modificó a mano.'],
  ['Privacidad', 'Todo se guarda solo en este navegador. Las familias son ficticias: no escribas datos de pacientes reales. Antes del primer envío a tu proveedor de IA ves lo que sale.'],
  ['Límites', 'Las preguntas, los casos y los cálculos no los ha revisado aún el profesorado. En las preguntas, la opción correcta tiende a ser la más completa: no te fíes de esa pista. La app no demuestra por sí sola que mejore el rendimiento.']
];
let S = {eventos: [], actual: null, cons: null, consultas: [], sim: null, retoSem: '', retoVer: false, notas: {}, seud: '', esEjemplo: false, orales: {}, oral: null};
let ENVIO_OK = false;
const L = o => (o && (o[LANG] || o.es)) || '';
const raTxt = r => LANG === 'es' ? r.lit : r[LANG];
const OBJ = id => CURR.objetivos.find(o => o.id === id);
const objTxt = o => LANG === 'es' ? o.lit : o[LANG];
const RA = id => CURR.ra.find(r => r.id === id);
const UNI = id => CURR.unidades.find(u => u.id === id);
const pct = x => nf(x * 100) + ' %';
const dec = (x, d = 1) => Number(x).toLocaleString(locale(), {maximumFractionDigits: d, minimumFractionDigits: 0});
const CASO = id => CASOS.find(c => c.id === id);
const TEMA = id => TEMAS.find(x => x.id === id);
const registra = e => { S.eventos.push({...e, ts: e.ts || Date.now()}); S.esEjemplo = false; guardaYa(); };   // cada respuesta se guarda al instante

/* ── ejemplo sin clave: progreso de demostración y una consulta con la madre de Hugo ── */
function consultaDemo(lang) {
  const c = CASO(DEMO.caso), turnos = [];
  DEMO.q[lang].forEach(q => { turnos.push({de: 'est', txt: q}); turnos.push({de: 'pac', txt: respuestaLocal(c, q, lang)}); });
  const plan = DEMO.plan[lang], juicio = DEMO.juicio[lang];
  const dicho = turnos.filter(x => x.de === 'est').map(x => x.txt).join(' \n ');
  return {caso: c.id, visita: 1, modo: 'presencial', limite: 0, t0: Date.UTC(2026, 9, 1), dur: 312, lang, turnos, fin: true, fb: null, cierre: {juicio, plan, res: evaluaCierre(c.id, juicio, plan, dicho, lang)}, reg: Date.UTC(2026, 9, 1)};
}
function aplicaEjemplo() {
  const T0 = Date.UTC(2026, 9, 1), ev = [];
  for (let k = 0; k < 24; k++) { const s = siguiente(ev, T0 + k * 36e5); const q = ITEM[s.item]; ev.push({tipo: 'resp', item: s.item, ok: (k * 7 + +q.ra) % 3 !== 0, ts: T0 + k * 36e5}); }
  S.eventos = ev; S.actual = null; S.cons = consultaDemo(LANG);
  const a = analizaConsulta(S.cons.turnos, LANG);
  S.consultas = [{caso: S.cons.caso, visita: 1, modo: 'presencial', ts: T0, cubiertos: a.cubiertos, preguntas: a.preguntas, abiertas: a.abiertas, dur: 312, limite: 0, plan: S.cons.cierre.res.plan.filter(x => x.ok).map(x => x.id), hip: S.cons.cierre.res.hip.filter(x => x.ok).map(x => x.id)}];
  S.sim = null; S.esEjemplo = true;
}
window.addEventListener('langchange', () => { if (S.esEjemplo) { S.cons = consultaDemo(LANG); guarda(); } });

/* ── 0 · inicio ── */
function pintaInicio() {
  const n = S.eventos.filter(e => e.tipo === 'resp').length;
  $('inicioProj').innerHTML = n && !S.esEjemplo ? `${esc(t('Llevas {0} respuestas guardadas en este navegador.', n))} <button class="btn btn-ghost btn-sm" id="btnCont" type="button">${esc(t('Seguir con la ruta'))}</button>` : '';
}
$('btnStart').onclick = () => go(1);
$('btnGuia').onclick = () => go(7);
$('btnEjemplo').onclick = () => {
  if (S.eventos.length && !S.esEjemplo && !confirm(t('El ejemplo sustituye tu progreso guardado en este navegador. ¿Continuar?'))) return;
  aplicaEjemplo(); guarda(); go(2); toast(t('Ejemplo de demostración, sin usar la IA'));
};
document.addEventListener('click', e => { if (e.target.id === 'btnCont') go(1); });

/* ── 1 · ruta adaptativa ── */
function motivoTxt(m) {
  const ra = 'U' + (+m.ra);
  if (m.tipo === 'diagnostico') return t('Diagnóstico inicial: primera pregunta de {0}.', ra);
  if (m.tipo === 'repaso') return m.fallo ? (m.dias === 1 ? t('Repaso: la fallaste hace 1 día; recuperarla ahora la fija.') : m.dias ? t('Repaso: la fallaste hace {0} días; recuperarla ahora la fija.', m.dias) : t('Repaso: la fallaste hace un momento; vuelve tras otras preguntas para recuperarla.'))
    : (m.dias === 1 ? t('Repaso espaciado: la acertaste hace 1 día; recordarla ahora la afianza.') : t('Repaso espaciado: la acertaste hace {0} días; recordarla ahora la afianza.', m.dias));
  if (m.tipo === 'consolidar') return t('Consolidación: todas tus unidades van bien; practicas la {0}, la de menos dominio ({1}).', ra, pct(m.dom));
  return t('Refuerzo: la {0} es tu unidad con menos dominio ({1}).', ra, pct(m.dom)) + (m.nuevo ? ' ' + t('Pregunta nueva, cerca de tu nivel.') : '');
}
function nuevaPregunta() { const s = siguiente(S.eventos, Date.now()); S.actual = {item: s.item, motivo: s.motivo, resp: null, vez: S.eventos.filter(e => e.item === s.item).length}; guarda(); }
function pintaRuta() {
  if (!S.actual) nuevaPregunta();
  const a = S.actual, q = ITEM[a.item], x = q[LANG] || q.es, orden = ordenOpciones(q.id, a.vez), u = UNI(RA(q.ra).u);
  const res = a.resp !== null;
  $('rutaCard').innerHTML = `<p class="fa-motivo">${ico('target')} ${esc(motivoTxt(a.motivo))}</p>
    <p class="fa-tags"><span class="fa-chip">${u.id} · ${esc(L(u))}</span> <span class="fa-chip" title="${esc(objTxt(OBJ(q.obj)))}">${esc(t('Objetivo {0}', q.obj))}</span> <span class="fa-chip">${esc(t('Bloom: {0}', t(['', 'recordar', 'comprender', 'aplicar', 'analizar'][q.b])))}</span>${q.caso ? ` <span class="fa-chip">${esc(t('Caso clínico'))}</span>` : ''}</p>
    <h3 class="fa-q" id="rutaQ" tabindex="-1">${esc(x.q)}</h3>
    <div class="fa-ops" role="group" aria-labelledby="rutaQ">${orden.map((i, k) => {
      const cls = !res ? '' : i === q.c ? ' ok' : i === a.resp ? ' mal' : '';
      return `<button class="fa-op${cls}" type="button" data-op="${i}" ${res ? 'disabled' : ''} aria-pressed="${a.resp === i}"><span class="fa-let">${'ABCD'[k]}</span><span>${esc(x.o[i])}</span>${res && i === q.c ? ` <b class="fa-mark">✓</b>` : res && i === a.resp ? ` <b class="fa-mark">✗</b>` : ''}</button>`; }).join('')}</div>
    ${res ? `<div class="${a.resp === q.c ? 'okbox' : 'aviso'} fa-fb" role="status"><b>${esc(a.resp === q.c ? t('Correcto.') : t('No es correcta. La respuesta es la {0}.', 'ABCD'[orden.indexOf(q.c)]))}</b> ${esc(x.e)}</div>
      <div class="actions"><button class="btn btn-primary" id="btnSigP" type="button">${ico('right')} ${esc(t('Siguiente pregunta'))}</button></div>` : `<p class="help">${esc(t('Piensa la respuesta antes de leer las opciones: recuperar de memoria es lo que fija el aprendizaje.'))}</p>`}`;
  $$('#rutaCard [data-op]').forEach(b => b.onclick = () => responde(+b.dataset.op));
  if ($('btnSigP')) $('btnSigP').onclick = () => { nuevaPregunta(); pintaRuta(); $('rutaQ').focus(); };
  pintaDomMini();
}
function responde(i) { const a = S.actual; if (a.resp !== null) return; a.resp = i; registra({tipo: 'resp', item: a.item, ok: i === ITEM[a.item].c}); pintaRuta(); $('btnSigP')?.focus(); }
function barra(d) { return d === null ? `<span class="fa-bar"><i style="width:0"></i></span><small class="muted">${esc(t('sin datos'))}</small>` : `<span class="fa-bar" role="img" aria-label="${esc(pct(d))}"><i style="width:${Math.round(d * 100)}%;--c:${d < .5 ? '#C9441F' : d < .7 ? '#A86B00' : d < .85 ? '#1F6FB2' : '#0E7C6B'}"></i></span><small>${esc(pct(d))} · ${esc(t(nivel(d)))}</small>`; }
function pintaDomMini() {
  const m = modelo(S.eventos), pend = pendientesRepaso(S.eventos, Date.now());
  $('rutaDom').innerHTML = `<h3>${esc(t('Tu dominio'))}</h3>${CURR.ra.map(r => `<div class="fa-domrow"><b title="${esc(raTxt(r))}">${r.u}</b><span class="fa-dname">${esc(L(UNI(r.u)))}</span>${barra(m.dom[r.id])}</div>`).join('')}
    <p class="help">${esc(pend === 1 ? t('1 pregunta pendiente de repaso.') : t('{0} preguntas pendientes de repaso.', pend))}</p>`;
}

/* ── 2 · consulta con paciente simulado (voz) ── */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, escuchando = false, ocupado = false;
const consLang = () => (S.cons && S.cons.lang) || LANG;
function pintaConsulta() {
  const tipoTxt = {dificil: t('Conversación difícil')};
  const uSel = S.cupoU || '';
  $('selUnidad').innerHTML = `<option value="">${esc(t('Todas las unidades'))} (${CASOS.length})</option>` + CURR.unidades.map(u => `<option value="${u.id}"${u.id === uSel ? ' selected' : ''}>${esc(u.id + ' · ' + L(u))} (${CASOS.filter(c => unidadDe(c) === u.id).length})</option>`).join('');
  $('selUnidad').onchange = () => { S.cupoU = $('selUnidad').value; guarda(); pintaConsulta(); };
  $('cupoCuenta').textContent = t('{0} de {1} pacientes atendidos', new Set(S.consultas.filter(x => (x.visita || 1) === 1).map(x => x.caso)).size, CASOS.length);
  $('casos').innerHTML = CASOS.filter(c => !uSel || unidadDe(c) === uSel || (S.cons && S.cons.caso === c.id)).map(c => {
    const v1 = regV1(c.id), act = S.cons && S.cons.caso === c.id, v2 = VISITA2[c.id], hecho2 = S.consultas.some(x => x.caso === c.id && x.visita === 2);
    const b1 = `<button class="btn ${act && (S.cons.visita || 1) === 1 ? 'btn-ghost' : 'btn-primary'} btn-sm" type="button" data-caso="${c.id}" data-vis="1">${esc(v1 ? t('Repetir la visita 1') : t('Atender'))}</button>`;
    const b2 = v2 ? (v1 ? `<button class="btn ${act && S.cons.visita === 2 ? 'btn-ghost' : 'btn-primary'} btn-sm" type="button" data-caso="${c.id}" data-vis="2">${ico('calendar')} ${esc(hecho2 ? t('Repetir la visita 2') : t('Visita 2: vuelve semanas después'))}</button>`
      : `<small class="muted">${ico('calendar')} ${esc(t('La visita 2 se desbloquea al terminar la visita 1.'))}</small>`) : '';
    return `<div class="fa-caso${act ? ' sel' : ''}"><div><b>${esc(L(c.nombre))} <small>(${esc(L(c.edad))})</small></b><p>${esc(L(c.entrada))}</p><small>${esc(unidadDe(c) + ' · ' + L(UNI(unidadDe(c))))}</small>${c.tipo ? `<br><span class="fa-chip aviso">${esc(tipoTxt[c.tipo])}</span>` : ''}${v1 ? `<br><small class="muted">${esc(t('Visita 1 hecha: {0} de {1} temas.', v1.cubiertos.length, TEMAS.length))}</small>` : ''}</div><div class="fa-visitas">${b1}${b2}</div></div>`;
  }).join('');
  $$('[data-caso]').forEach(b => b.onclick = () => abreCaso(b.dataset.caso, +b.dataset.vis));
  pintaBarra(); pintaChat(); pintaFb(); updMic(); estadoCons();
}
const regV1 = id => [...S.consultas].reverse().find(x => x.caso === id && (x.visita || 1) === 1) || null;
const casoCons = () => vistaCaso(S.cons.caso, S.cons.visita || 1, S.cons.evol || 'bien');
function estadoCons() {
  $('consEstado').textContent = !S.cons ? t('Elige un paciente para empezar.') : S.cons.fin ? t('Consulta terminada. Puedes empezar de nuevo o atender a otro paciente.') : getKey() ? t('Con tu clave de IA: el paciente responde con naturalidad a partir de su guion.') : t('Sin clave de IA: el paciente responde con su guion y solo entiende preguntas sobre los temas de la entrevista.');
}
function abreCaso(id, visita = 1) {
  if (S.cons && S.cons.caso === id && (S.cons.visita || 1) === visita && !S.cons.fin) return $('preg').focus();
  if (S.cons && S.cons.turnos.length && !S.cons.fin && !confirm(t('Hay una consulta sin terminar. ¿Empezar otra?'))) return;
  const ev = visita === 2 ? evolucion(id, regV1(id)) : null;
  S.cons = {caso: id, visita, evol: ev ? ev.tipo : null, evInfo: ev, modo: $('selModo').value, limite: +$('selTiempo').value, t0: Date.now(), dur: 0, agotado: false, lang: LANG, turnos: [], fin: false, fb: null, cierre: null};
  S.esEjemplo = false; guarda(); pintaConsulta(); $('preg').focus();
}
/* barra de la consulta: modalidad, visita y cronómetro (modo ECOE) */
let _reloj = null;
const mmssR = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.max(0, Math.floor(s % 60))).padStart(2, '0');
function pintaBarra() {
  clearInterval(_reloj);
  const c = S.cons;
  if (!c) { $('consBar').innerHTML = ''; return; }
  const chips = [c.modo === 'telefono' ? t('Consulta telefónica') : t('Consulta presencial'), (c.visita || 1) === 2 ? t('Visita 2 (seguimiento)') : t('Visita 1')];
  const reloj = () => {
    if (c !== S.cons) { clearInterval(_reloj); return; }   // un reloj antiguo nunca actúa sobre otra consulta
    const pas = c.fin ? (c.dur || 0) : (Date.now() - c.t0) / 1000;
    if (c.limite && !c.fin && pas >= c.limite) { finConsulta(true); return; }
    const el = $('consReloj'); if (el) el.textContent = c.limite ? t('Tiempo restante: {0}', mmssR(c.limite - pas)) : t('Tiempo: {0}', mmssR(pas));
    if (el) el.classList.toggle('fa-poco', !!c.limite && c.limite - pas < 60);
  };
  $('consBar').innerHTML = chips.map(x => `<span class="fa-chip">${esc(x)}</span>`).join(' ') + ` <span class="fa-chip${c.limite ? ' aviso' : ''}" id="consReloj" role="timer" aria-live="off"></span>`;
  reloj(); if (!c.fin) _reloj = setInterval(reloj, 1000);
}
function pintaChat() {
  if (!S.cons) { $('chat').innerHTML = `<p class="empty">${esc(t('Aún no has elegido paciente.'))}</p>`; return; }
  const c = casoCons();
  $('chat').innerHTML = `<p class="fa-ctx">${S.cons.modo === 'telefono' ? ico('phone') + ' ' : ''}${esc((c.entrada[S.cons.lang] || c.entrada.es))}</p>` + S.cons.turnos.map((x, i) => x.de === 'est'
    ? `<div class="fa-msg est"><span class="fa-who">${esc(t('Tú'))}</span>${esc(x.txt)}</div>`
    : `<div class="fa-msg pac"><span class="fa-who">${esc(c.nombre[S.cons.lang] || c.nombre.es)}</span>${esc(x.txt)} <button class="fa-play" type="button" data-play="${i}" aria-label="${esc(t('Escuchar'))}">${ico('volume')}</button>${x.filtrado ? `<small class="fa-filt">${esc(t('El código descartó la respuesta de la IA (término de diagnóstico o cifra que no está en el guion) y usó la del guion.'))}</small>` : ''}</div>`).join('');
  $$('[data-play]').forEach(b => b.onclick = () => habla(S.cons.turnos[+b.dataset.play].txt, c, true));
  $('chat').scrollTop = $('chat').scrollHeight;
}
function habla(txt, c, forzar = false) {
  if ((!forzar && !$('chkVoz').checked) || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt), lg = consLang(), loc = LOCALE[lg];
    u.lang = loc; const vs = speechSynthesis.getVoices().filter(v => (v.lang || '').toLowerCase().startsWith(lg));
    const v = vs.find(v => v.lang === loc) || vs[0]; if (v) u.voice = v;
    u.pitch = c.voz === 'f' ? 1.15 : 0.85; u.rate = 1; speechSynthesis.speak(u);
  } catch {}
}
function updMic() {
  const b = $('btnMic'); b.setAttribute('aria-pressed', escuchando ? 'true' : 'false'); b.classList.toggle('fa-rec', escuchando);
  $('micTxt').textContent = escuchando ? t('Escuchando… (pulsa para parar)') : t('Hablar');
  b.disabled = !S.cons || S.cons.fin;
  $('btnEnviar').disabled = !S.cons || S.cons.fin || ocupado; $('btnFin').disabled = !S.cons || S.cons.fin || !S.cons.turnos.length;
}
$('btnMic').onclick = () => {
  if (!SR) return toast(t('Tu navegador no transcribe la voz (prueba Chrome o Edge). Puedes escribir la pregunta.'), 7000);
  if (escuchando) { try { rec.stop(); } catch {} return; }
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch {}
  const base = $('preg').value.trim() ? $('preg').value.trim() + ' ' : ''; let fin = '';
  rec = new SR(); rec.lang = LOCALE[consLang()]; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  rec.onresult = e => { let inter = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) fin += r[0].transcript; else inter += r[0].transcript; } $('preg').value = (base + fin + inter).trim(); };
  rec.onerror = e => { const sinPermiso = t('No hay permiso para usar el micrófono. Actívalo en el navegador o escribe la pregunta.'); const m = {'not-allowed': sinPermiso, 'service-not-allowed': sinPermiso, 'no-speech': t('No se ha oído nada. Vuelve a intentarlo.'), 'network': t('El reconocimiento de voz necesita conexión. Escribe la pregunta.'), 'audio-capture': t('No se encuentra ningún micrófono.')}[e.error]; if (m) $('consEstado').textContent = m; };
  rec.onend = () => { escuchando = false; updMic(); if (fin.trim() && $('chkAuto').checked) enviar(); };
  try { rec.start(); escuchando = true; updMic(); $('consEstado').textContent = t('Habla ahora: el texto aparece mientras hablas.'); } catch { escuchando = false; updMic(); }
};
$('btnEnviar').onclick = () => enviar();
$('preg').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } });

/* aviso previo al envío (una vez por sesión) */
let envioRes = null;
function pideEnvio(textoEnviado, masks) {
  if (ENVIO_OK) return Promise.resolve(true);
  $('envioInfo').innerHTML = `<p class="sub" style="margin-top:0">${esc(t('Se enviarán unos {0} caracteres a {1}. Se han enmascarado {2} dato(s) personales.', nf(textoEnviado.length), PROV[getProv()].n, masks))}</p><p class="help">${esc(t('El paciente es ficticio: no escribas datos de pacientes reales.'))} ${esc(t('Muestra del envío:'))}</p>`;
  $('envioTxt').textContent = textoEnviado.slice(0, 3000) + (textoEnviado.length > 3000 ? '\n…' : '');
  $('envioOk').checked = false; $('envioSi').disabled = true; $('mEnvio').classList.add('on');
  return new Promise(r => { envioRes = r; });
}
function cierraEnvio(v) { $('mEnvio').classList.remove('on'); if (envioRes) { const r = envioRes; envioRes = null; if (v) ENVIO_OK = true; r(v); } }
_cierres.mEnvio = () => cierraEnvio(false);
$('envioOk').onchange = () => { $('envioSi').disabled = !$('envioOk').checked; };
$('envioSi').onclick = () => cierraEnvio(true); $('envioNo').onclick = () => cierraEnvio(false);

function promptPaciente(c, lg) {
  const r = c.r[lg] || c.r.es, tel = S.cons && S.cons.modo === 'telefono', v2 = c.visita === 2;
  return `Eres ${c.nombre[lg] || c.nombre.es}, una persona SIMULADA que está en una consulta de pediatría con un estudiante de Medicina que practica la entrevista clínica. El niño o la niña se llama ${c.nino} (edad: ${c.edad[lg] || c.edad.es}).
Lo que sabes de ti (tu guion). No inventes nada clínicamente relevante fuera de esto:
${TEMAS.map(x => `- ${x.es}: ${r[x.id]}`).join('\n')}
Reglas:
1. Responde con 1 a 3 frases, en primera persona, con lenguaje coloquial y como hablaría un padre o una madre (o el propio adolescente, si el guion lo dice), en ${IA_LANG[lg]}.
2. Responde SOLO a lo que te pregunten; no adelantes información de otros temas del guion.
3. No conoces el diagnóstico y no usas términos técnicos. Nunca digas: ${c.prohibidas.join(', ')}.
4. Si te preguntan algo que no está en el guion, contesta de forma breve y coherente, sin cifras, resultados de pruebas ni diagnósticos nuevos.
5. No des consejos médicos ni evalúes al estudiante. Si te habla con prisa o con términos técnicos, reacciona como lo haría una persona real.
${tel ? '6. La consulta es TELEFÓNICA: el estudiante no ve al niño ni puede explorarlo; si te pide algo que exija verlo, descríbelo solo con lo que dice tu guion.\n' : ''}${v2 ? '7. Es una consulta de SEGUIMIENTO: ya estuvisteis en la consulta hace unas semanas; lo que ha pasado desde entonces está en tu guion.\n' : ''}Si en el guion hay partes marcadas con «Padre:» o «Daniel:», conserva esa marca.
Escribe solo lo que dice la familia, sin comillas ni acotaciones.`;
}
async function enviar() {
  const txt = $('preg').value.trim(); if (!S.cons || S.cons.fin || ocupado) return; if (!txt) return toast(t('Escribe o di una pregunta'));
  const c = casoCons(), lg = S.cons.lang, nombre = c.nombre[lg] || c.nombre.es;
  ocupado = true; updMic();
  try {
    let resp, filtrado = false;
    if (getKey()) {
      const hist = [...S.cons.turnos, {de: 'est', txt}].map(x => ({role: x.de === 'est' ? 'user' : 'assistant', content: x.de === 'est' ? scrub(x.txt).t : x.txt}));
      const masks = hist.filter(m => m.role === 'user').reduce((n, m) => n + (m.content.match(/\[(CORREO|ID|TELÉFONO)\]/g) || []).length, 0);
      if (!(await pideEnvio(hist.map(m => (m.role === 'user' ? '> ' : '') + m.content).join('\n'), masks))) return;
      $('preg').value = ''; S.cons.turnos.push({de: 'est', txt}); pintaChat();
      $('consEstado').innerHTML = '<span class="spin"></span> ' + esc(t('{0} está pensando…', nombre));
      try {
        const raw = (await llm([{role: 'system', content: promptPaciente(c, lg)}, ...hist], {max: 300})).trim().replace(/^["«“]+|["»”]+$/g, '').replace(new RegExp('^' + L(CASO(S.cons.caso).nombre).split(' ')[0] + '\\s*:\\s*', 'i'), '');
        if (revisaRespuestaIA(c, raw, lg).ok) resp = raw; else { resp = respuestaLocal(c, txt, lg); filtrado = true; }
      } catch (e) { resp = respuestaLocal(c, txt, lg); toast(e.message + ' · ' + t('Respuesta del guion.'), 7000); }
    } else { $('preg').value = ''; S.cons.turnos.push({de: 'est', txt}); resp = respuestaLocal(c, txt, lg); }
    S.cons.turnos.push({de: 'pac', txt: resp, filtrado}); S.esEjemplo = false; await guardaYa();
    pintaChat(); habla(resp, c); estadoCons();
  } finally { ocupado = false; updMic(); }
}
function finConsulta(agotado = false) {
  if (!S.cons || S.cons.fin) return;
  if (!S.cons.turnos.length && !agotado) return;
  clearInterval(_reloj); try { rec && escuchando && rec.stop(); } catch {}
  S.cons.fin = true; S.cons.agotado = !!agotado; S.cons.dur = Math.round((Date.now() - S.cons.t0) / 1000);
  const a = analizaConsulta(S.cons.turnos, S.cons.lang), ts = Date.now();
  S.cons.reg = ts;
  const dicho = S.cons.turnos.filter(x => x.de === 'est').map(x => x.txt).join(' \n '), pd = evaluaCierre(S.cons.caso, '', '', dicho, S.cons.lang);
  S.consultas.push({caso: S.cons.caso, visita: S.cons.visita || 1, evol: S.cons.evol, modo: S.cons.modo, ts, cubiertos: a.cubiertos, preguntas: a.preguntas, abiertas: a.abiertas, dur: S.cons.dur, limite: S.cons.limite, agotado: S.cons.agotado, plan: pd ? pd.plan.filter(x => x.ok).map(x => x.id) : [], hip: []});
  registra({tipo: 'consulta', caso: S.cons.caso, visita: S.cons.visita || 1, cubiertos: a.cubiertos.length});
  try { window.speechSynthesis && speechSynthesis.cancel(); } catch {}
  if (agotado) toast(t('Se acabó el tiempo de la estación. Completa el juicio clínico y el plan.'), 6000);
  pintaConsulta(); $('consFb').scrollIntoView({behavior: 'smooth'});
}
$('btnFin').onclick = () => finConsulta(false);
$('btnReinicia').onclick = () => { if (!S.cons) return; const c = S.cons; S.cons = {...c, t0: Date.now(), dur: 0, agotado: false, lang: LANG, turnos: [], fin: false, fb: null, cierre: null, reg: null}; S.esEjemplo = false; guarda(); pintaConsulta(); };

/* dictado por voz reutilizable para los cuadros de texto (cierre, tutor oral) */
let _dictado = null;
function dicta(boton, campo, lang) {
  if (!SR) return toast(t('Tu navegador no transcribe la voz (prueba Chrome o Edge). Puedes escribir la pregunta.'), 7000);
  if (_dictado) { try { _dictado.stop(); } catch {} return; }
  const base = campo.value.trim() ? campo.value.trim() + ' ' : ''; let fin = '';
  _dictado = new SR(); _dictado.lang = LOCALE[lang]; _dictado.interimResults = true; _dictado.continuous = true;
  _dictado.onresult = e => { let inter = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) fin += r[0].transcript + ' '; else inter += r[0].transcript; } campo.value = (base + fin + inter).trim(); };
  _dictado.onend = () => { _dictado = null; boton.classList.remove('fa-rec'); boton.setAttribute('aria-pressed', 'false'); campo.dispatchEvent(new Event('input')); };
  _dictado.onerror = () => {};
  try { _dictado.start(); boton.classList.add('fa-rec'); boton.setAttribute('aria-pressed', 'true'); } catch { _dictado = null; }
}
const micBtn = (id, lbl) => `<button class="btn btn-ghost btn-sm" id="${id}" type="button" aria-pressed="false">${ico('mic')} ${esc(lbl)}</button>`;

const EST_TXT = {si: '✓', parcial: '~', no: '○'};
function pintaFb() {
  if (!S.cons || !S.cons.fin) { $('consFb').innerHTML = `<h3>${esc(t('Análisis de la entrevista'))}</h3><p class="empty">${esc(t('Aparecerá al terminar la consulta.'))}</p>`; return; }
  const c = casoCons(), a = analizaConsulta(S.cons.turnos, S.cons.lang), fb = S.cons.fb, lg = S.cons.lang;
  const conCierre = !!CIERRE[S.cons.caso] && (S.cons.visita || 1) === 1;
  /* 1) el cierre clínico va primero: es lo que se pide en la ECOE tras la entrevista */
  if (conCierre && !S.cons.cierre) {
    $('consFb').innerHTML = `<h3>${esc(t('Juicio clínico y plan'))}</h3><p>${esc(t('Antes de ver el análisis, escribe o dicta tu juicio clínico y el plan que propones. El código buscará los elementos clave; es orientativo.'))}</p>
      <div class="field"><label for="cJuicio">${esc(t('Juicio clínico (qué le pasa y por qué)'))}</label><textarea id="cJuicio" rows="3"></textarea></div><div class="actions" style="margin-top:-6px">${micBtn('micJuicio', t('Dictar'))}</div>
      <div class="field"><label for="cPlan">${esc(t('Plan (qué harías y qué acordarías con la familia)'))}</label><textarea id="cPlan" rows="3"></textarea></div><div class="actions" style="margin-top:-6px">${micBtn('micPlan', t('Dictar'))}</div>
      <div class="actions"><button class="btn btn-primary" id="btnCierre" type="button">${ico('check')} ${esc(t('Comprobar y ver el análisis'))}</button><button class="btn btn-ghost btn-sm" id="btnSinCierre" type="button">${esc(t('Ver el análisis sin juicio ni plan'))}</button></div>`;
    $('micJuicio').onclick = () => dicta($('micJuicio'), $('cJuicio'), lg); $('micPlan').onclick = () => dicta($('micPlan'), $('cPlan'), lg);
    $('btnCierre').onclick = () => guardaCierre($('cJuicio').value.trim(), $('cPlan').value.trim());
    $('btnSinCierre').onclick = () => guardaCierre('', '', true);
    return;
  }
  const cie = S.cons.cierre && !S.cons.cierre.omitido ? S.cons.cierre.res : null;
  const cp = competencias(a, conCierre ? cie : null, S.cons);
  const ev = S.cons.visita === 2 ? S.cons.evInfo : null;
  const labelEl = (arr, id) => L(arr.find(x => x.id === id));
  const critFalta = conCierre ? (cie ? cie.critico || [] : criticosDe(S.cons.caso, (S.consultas.find(x => x.ts === S.cons.reg) || {}).plan || [])) : [];
  $('consFb').innerHTML = `<h3>${esc(t('Análisis de la entrevista'))} <span class="fa-chip ${a.pct >= 70 ? 'ok' : 'aviso'}">${esc(t('{0} de {1} temas explorados', a.cubiertos.length, TEMAS.length))}</span></h3>
    ${ev ? `<div class="${ev.tipo === 'bien' ? 'okbox' : 'aviso'}" style="display:block"><b>${esc(ev.tipo === 'bien' ? t('Por qué ha evolucionado bien') : t('Por qué ha evolucionado así'))}</b><br>${esc(ev.tipo === 'bien' ? t('En la visita 1 exploraste lo esencial y acordaste un plan que funcionó.') : [ev.faltanTemas.length ? t('En la visita 1 no exploraste: {0}.', ev.faltanTemas.map(id => L(TEMA(id))).join(', ')) : '', !ev.planOk ? t('No acordaste ninguno de estos elementos del plan: {0}.', VISITA2[S.cons.caso].plan.map(id => labelEl(CIERRE[S.cons.caso].plan, id)).join('; ')) : ''].filter(Boolean).join(' '))}</div>` : ''}
    ${critFalta.length ? `<div class="fa-critico" role="alert"><b>${esc(t('Error crítico de seguridad'))}</b> ${esc(t('Falta en tu plan: {0}. En este caso es la decisión que protege al niño; sin ella, la calidad de la consulta no pasa del 40 %.', critFalta.map(id => labelEl(CIERRE[S.cons.caso].plan, id)).join('; ')))}</div>` : ''}
    <h4>${esc(t('Competencias de la entrevista (lista de verificación tipo ECOE)'))}</h4>
    <div class="table-wrap"><table class="fa-comp"><tbody>${COMPETENCIAS.filter(x => cp[x.id].est).map(x => `<tr class="${cp[x.id].est}"><td aria-hidden="true">${EST_TXT[cp[x.id].est]}</td><th scope="row">${esc(L(x))}</th><td>${esc({si: t('conseguido'), parcial: t('en parte'), no: t('pendiente')}[cp[x.id].est])}</td><td class="muted">${esc(cp[x.id].det)}</td></tr>`).join('')}</tbody></table></div>
    <p class="help">${esc(t('Calculado por el código a partir de tus preguntas: orienta tu práctica, no es una nota. Una pregunta formulada de forma poco habitual puede no reconocerse.'))}</p>
    ${cie ? `<h4>${esc(t('Tu juicio clínico y tu plan'))}</h4><div class="fa-fases"><div><h4>${esc(t('Juicio clínico'))}</h4><ul class="fa-ul">${cie.hip.map(x => `<li class="${x.ok ? 'si' : 'no'}">${x.ok ? '✓' : '○'} ${esc(labelEl(CIERRE[S.cons.caso].hip, x.id))}</li>`).join('')}</ul></div><div><h4>${esc(t('Plan'))}</h4><ul class="fa-ul">${cie.plan.map(x => `<li class="${x.ok ? 'si' : 'no'}">${x.ok ? '✓' : '○'} ${esc(labelEl(CIERRE[S.cons.caso].plan, x.id))}${CIERRE[S.cons.caso].plan.find(y => y.id === x.id).crit ? ` <span class="fa-chip aviso">${esc(t('crítico'))}</span>` : ''}</li>`).join('')}</ul></div></div>
      <p class="help">${esc(t('El plan cuenta tanto si lo escribiste como si se lo propusiste a la familia durante la consulta.'))}</p>` : ''}
    <p>${esc(t('Has hecho {0} preguntas; {1} con formato abierto.', a.preguntas, a.abiertas))}</p>
    <div class="fa-fases">${FASES.map(f => `<div><h4>${esc(L(f))}</h4><ul class="fa-ul">${TEMAS.filter(x => x.fase === f.id).map(x => `<li class="${a.cubiertos.includes(x.id) ? 'si' : 'no'}">${a.cubiertos.includes(x.id) ? '✓' : '○'} ${esc(L(x))}</li>`).join('')}</ul></div>`).join('')}</div>
    <h4>${esc(t('Lo que este caso quiere enseñar'))}</h4><ul class="fa-ul">${(c.docente[LANG] || c.docente.es).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
    ${VISITA2[S.cons.caso] && (S.cons.visita || 1) === 1 ? `<div class="actions"><button class="btn btn-primary" id="btnVis2" type="button">${ico('calendar')} ${esc(t('Ver cómo vuelve en la visita 2'))}</button></div>` : ''}
    <h4>${esc(t('Comentario de la IA (opcional)'))}</h4>
    ${fb ? pintaComentario(fb) : `<p class="help">${esc(t('Con tu clave, la IA comenta tu entrevista citando tus propias palabras; el código comprueba cada cita. No pone notas.'))}</p><div class="actions"><button class="btn btn-ghost" id="btnComIA" type="button">${ico('sparkles')} ${esc(t('Pedir comentario'))}</button></div>`}`;
  if ($('btnComIA')) $('btnComIA').onclick = comentarioIA;
  if ($('btnVis2')) $('btnVis2').onclick = () => { abreCaso(S.cons.caso, 2); window.scrollTo({top: 0, behavior: 'smooth'}); };
}
function guardaCierre(juicio, plan, omitido = false) {
  if (!omitido && !juicio && !plan) return toast(t('Escribe al menos el juicio clínico o el plan.'));
  const dicho = S.cons.turnos.filter(x => x.de === 'est').map(x => x.txt).join(' \n ');
  const res = omitido ? null : evaluaCierre(S.cons.caso, juicio, plan, dicho, S.cons.lang);
  S.cons.cierre = omitido ? {omitido: true} : {juicio, plan, res};
  const reg = S.consultas.find(x => x.ts === S.cons.reg);
  const planDicho = evaluaCierre(S.cons.caso, '', '', dicho, S.cons.lang);
  if (reg) { reg.hip = res ? res.hip.filter(x => x.ok).map(x => x.id) : []; reg.plan = (res || planDicho).plan.filter(x => x.ok).map(x => x.id); }
  registra({tipo: 'cierre', caso: S.cons.caso, hip: reg ? reg.hip.length : 0, plan: reg ? reg.plan.length : 0, omitido});
  pintaFb();
}
function pintaComentario(fb) {
  const li = x => `<li>${x.ok ? '✓' : '⚠'} ${esc(x.texto)}${x.cita ? `<br><small class="muted">${x.ok ? '«' + esc(x.cita) + '»' : esc(t('La cita no aparece en lo que dijiste: tómalo con cautela.'))}</small>` : ''}</li>`;
  return `<p><b>${esc(t('Lo que hiciste bien'))}</b></p><ul class="fa-ul">${fb.fortalezas.map(li).join('') || '<li>—</li>'}</ul><p><b>${esc(t('Qué mejorar'))}</b></p><ul class="fa-ul">${fb.mejoras.map(li).join('') || '<li>—</li>'}</ul>${fb.quitados ? `<div class="aviso">${esc(t('Se han quitado {0} frase(s) del comentario porque ponían una nota: la IA no califica.', fb.quitados))}</div>` : ''}`;
}
async function comentarioIA() {
  if (!pideClave()) return;
  const c = casoCons(), a = analizaConsulta(S.cons.turnos, S.cons.lang), suyas = S.cons.turnos.filter(x => x.de === 'est').map(x => x.txt).join('\n') + (S.cons.cierre && S.cons.cierre.juicio !== undefined ? '\n' + S.cons.cierre.juicio + '\n' + S.cons.cierre.plan : '');
  const dialogo = S.cons.turnos.map(x => (x.de === 'est' ? 'ESTUDIANTE: ' + scrub(x.txt).t : 'PACIENTE: ' + x.txt)).join('\n');
  if (!(await pideEnvio(dialogo, 0))) return;
  $('btnComIA').disabled = true; $('btnComIA').innerHTML = '<span class="spin"></span> ' + esc(t('Analizando…'));
  try {
    const raw = await llmJSON([{role: 'system', content: 'Eres profesor de Pediatría y das feedback formativo sobre entrevistas clínicas y razonamiento clínico. Respondes SOLO con JSON válido.'}, {role: 'user', content:
`Comenta la entrevista de un estudiante con una familia simulada (${c.nombre.es}; ${c.edad.es}). El código ya ha calculado qué temas exploró; no los recuentes, úsalos como dato.
Temas explorados: ${a.cubiertos.map(id => TEMA(id).es).join('; ') || 'ninguno'}
Temas sin explorar: ${a.faltan.map(id => TEMA(id).es).join('; ') || 'ninguno'}
${S.cons.cierre && S.cons.cierre.res ? `Juicio clínico del estudiante: ${scrub(S.cons.cierre.juicio).t}\nPlan del estudiante: ${scrub(S.cons.cierre.plan).t}\nElementos clave del caso que el código NO encontró: ${[...S.cons.cierre.res.hip, ...S.cons.cierre.res.plan].filter(x => !x.ok).map(x => [...CIERRE[S.cons.caso].hip, ...CIERRE[S.cons.caso].plan].find(y => y.id === x.id).es).join('; ') || 'ninguno'}` : ''}
${S.cons.modo === 'telefono' ? 'La consulta fue telefónica.' : ''}
Devuelve SOLO este JSON: {"fortalezas":[{"texto":"…","cita":"fragmento LITERAL de lo que dijo el ESTUDIANTE"}],"mejoras":[{"texto":"…","cita":"fragmento literal del estudiante, o vacío si es algo que no hizo"}]}
De 2 a 4 elementos en cada lista. Sé concreto y amable. No pongas nota, puntuación ni porcentaje. ${INSTR_IDIOMA()}

DIÁLOGO:
${dialogo}`}], {max: 1500});
    let quitados = 0;
    const lim = arr => (Array.isArray(arr) ? arr : []).map(x => ({texto: String(x.texto || '').trim(), cita: String(x.cita || '').trim()})).filter(x => x.texto)
      .filter(x => { if (pareceNota(x.texto)) { quitados++; return false; } return true; }).map(x => ({...x, ok: !x.cita || esFiel(suyas, x.cita)})).slice(0, 5);
    S.cons.fb = {fortalezas: lim(raw.fortalezas), mejoras: lim(raw.mejoras), quitados}; await guardaYa(); pintaFb();
  } catch (e) { toast(e.message, 8000); pintaFb(); }
}

/* ── 3 · tutor oral: 30 preguntas cortas; se explica en voz alta y el código comprueba las ideas clave ── */
const oralesHechos = () => [...new Set(Object.values(S.orales || {}).flat())].filter(id => ORAL[id]);
function nuevaOral() { S.orales = S.orales || {}; S.oral = {item: siguienteOral(S.oralRa || '', oralesHechos()), txt: '', res: null, fb: null, rep: '', fb2: null}; guarda(); }
function pintaTutor() {
  if (!S.oral || !ORAL[S.oral.item]) nuevaOral();
  const o = S.oral, q = ORAL[o.item], hechos = oralesHechos();
  $('tutorSel').innerHTML = `<div class="fa-row"><div class="field" style="flex:1 1 260px;margin:0"><label for="oralRa">${esc(t('Unidad docente'))}</label><select id="oralRa"><option value="">${esc(t('Todas las unidades'))}</option>${CURR.ra.map(r => `<option value="${r.id}"${r.id === (S.oralRa || '') ? ' selected' : ''}>${esc(r.u + ' · ' + L(UNI(r.u)))} (${ORALES.filter(x => x.ra === r.id).length})</option>`).join('')}</select></div><span class="fa-chip">${esc(t('{0} de {1} preguntas trabajadas', hechos.length, ORALES.length))}</span></div>`;
  $('oralRa').onchange = () => { S.oralRa = $('oralRa').value; nuevaOral(); pintaTutor(); };
  const li = z => `<li>${z.ok === false ? '⚠' : '✓'} ${esc(z.texto)}${z.cita ? `<br><small class="muted">${z.ok ? '«' + esc(z.cita) + '»' : esc(t('La cita no aparece en lo que dijiste: tómalo con cautela.'))}</small>` : ''}</li>`;
  const fbHtml = f => `<p><b>${esc(t('Lo que está bien'))}</b></p><ul class="fa-ul">${f.bien.map(li).join('') || '<li>—</li>'}</ul><p><b>${esc(t('Lo que falta o hay que precisar'))}</b></p><ul class="fa-ul">${f.falta.map(z => `<li>○ ${esc(z.texto)}</li>`).join('') || '<li>—</li>'}</ul>${f.quitados ? `<div class="aviso">${esc(t('Se han quitado {0} frase(s) del comentario porque ponían una nota: la IA no califica.', f.quitados))}</div>` : ''}`;
  const n = o.res ? o.res.filter(x => x.ok).length : 0;
  $('tutorCard').innerHTML = `<p class="fa-tags"><span class="fa-chip">${esc('U' + (+q.ra) + ' · ' + L(UNI('U' + (+q.ra))))}</span> <span class="fa-chip">${esc(t('Pregunta {0} de {1}', ORALES.indexOf(q) + 1, ORALES.length))}</span>${hechos.includes(q.id) ? ` <span class="fa-chip ok">${esc(t('ya trabajada'))}</span>` : ''}</p>
    <h3 class="fa-q" id="oralQ" tabindex="-1">${esc(L(q.q))}</h3>
    <p class="help">${esc(t('Responde en voz alta (o escribe) en dos o tres frases, como en un examen oral. Después, el código comprueba qué ideas clave has dicho.'))}</p>
    <div class="field"><label for="oralTxt">${esc(t('Tu respuesta'))}</label><textarea id="oralTxt" rows="4" ${o.res ? 'readonly' : ''}>${esc(o.txt)}</textarea></div>
    ${o.res ? '' : `<div class="actions">${micBtn('oralMic', t('Responder en voz alta'))}<button class="btn btn-primary" id="oralCheck" type="button">${ico('check')} ${esc(t('Comprobar'))}</button><button class="btn btn-ghost" id="oralIA" type="button">${ico('sparkles')} ${esc(t('Comprobar y pedir feedback a la IA'))}</button></div>`}
    ${o.res ? `<h4>${esc(t('Ideas clave: {0} de {1}', n, o.res.length))}</h4><ul class="fa-ul">${o.res.map(x => `<li class="${x.ok ? 'si' : 'no'}">${x.ok ? '✓' : '○'} ${esc(L(q.ideas.find(i => i.id === x.id)))}</li>`).join('')}</ul>
      <p class="help">${esc(t('Detección por palabras clave: orientativa. Una idea dicha con otras palabras puede no reconocerse.'))}</p>
      <div class="okbox" style="display:block"><b>${esc(t('Respuesta de referencia'))}:</b> ${esc(L(q.a))}</div>` : ''}
    ${o.fb ? `<h4>${esc(t('Comentario del tutor (IA)'))}</h4>${fbHtml(o.fb)}` : ''}
    ${o.fb && o.fb.repregunta ? `<div class="card fa-sub"><p><b>${esc(t('Pregunta de seguimiento del tribunal'))}</b></p><p>${esc(o.fb.repregunta)}</p>${o.fb2 ? `<p class="muted">${esc(o.rep)}</p>${fbHtml(o.fb2)}` : `<div class="field"><label for="oralRep">${esc(t('Tu respuesta'))}</label><textarea id="oralRep" rows="3">${esc(o.rep)}</textarea></div><div class="actions">${micBtn('repMic', t('Responder en voz alta'))}<button class="btn btn-primary" id="oralRepIA" type="button">${esc(t('Enviar respuesta'))}</button></div>`}</div>` : ''}
    ${o.res ? `<div class="actions">${o.fb ? '' : `<button class="btn btn-ghost" id="oralIA2" type="button">${ico('sparkles')} ${esc(t('Feedback de la IA'))}</button>`}<button class="btn btn-ghost" id="oralOtra" type="button">${esc(t('Intentarlo de nuevo'))}</button><button class="btn btn-primary" id="oralSig" type="button">${ico('right')} ${esc(t('Siguiente pregunta'))}</button></div>` : ''}`;
  const tx = $('oralTxt'); tx.oninput = () => { o.txt = tx.value; guarda(); };
  if ($('oralMic')) $('oralMic').onclick = () => dicta($('oralMic'), tx, LANG);
  if ($('oralCheck')) $('oralCheck').onclick = () => compruebaOral() && pintaTutor();
  if ($('oralIA')) $('oralIA').onclick = () => { if (compruebaOral()) tutorIA(false); };
  if ($('oralIA2')) $('oralIA2').onclick = () => tutorIA(false);
  if ($('oralRep')) { $('oralRep').oninput = () => { o.rep = $('oralRep').value; guarda(); }; $('repMic').onclick = () => dicta($('repMic'), $('oralRep'), LANG); $('oralRepIA').onclick = () => tutorIA(true); }
  if ($('oralOtra')) $('oralOtra').onclick = () => { S.oral = {item: o.item, txt: '', res: null, fb: null, rep: '', fb2: null}; guarda(); pintaTutor(); $('oralTxt').focus(); };
  if ($('oralSig')) $('oralSig').onclick = () => { nuevaOral(); pintaTutor(); $('oralQ').focus(); };
}
/* el código comprueba las ideas clave y registra el evento (es lo que evalúa el panel del profesorado) */
function compruebaOral() {
  const o = S.oral, q = ORAL[o.item];
  if (!o.txt.trim()) { toast(t('Explica primero tu razonamiento: es lo que fija el aprendizaje.')); return false; }
  o.res = evaluaOral(o.item, o.txt, LANG);
  const n = o.res.filter(x => x.ok).length;
  registra({tipo: 'oral', item: o.item, ra: q.ra, ideas: n, de: o.res.length, ia: false});
  const ra = q.ra; S.orales[ra] = [...new Set([...(S.orales[ra] || []), o.item])];
  guarda(); return true;
}
async function tutorIA(seguimiento) {
  const o = S.oral, q = ORAL[o.item], mio = seguimiento ? o.rep : o.txt;
  if (!mio.trim()) return toast(t('Explica primero tu razonamiento: es lo que fija el aprendizaje.'));
  if (!pideClave()) { pintaTutor(); return; }
  const sc = scrub(mio);
  if (!(await pideEnvio(sc.t, sc.n || 0))) { pintaTutor(); return; }
  pintaTutor();
  const btn = seguimiento ? $('oralRepIA') : ($('oralIA2') || $('oralIA')); if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span> ' + esc(t('Analizando…')); }
  try {
    const raw = await llmJSON([{role: 'system', content: 'Eres profesor de Pediatría y haces de tribunal de examen oral formativo. Respondes SOLO con JSON válido.'}, {role: 'user', content:
`Un estudiante de 5.º de Medicina responde en voz alta a una pregunta corta de examen oral.
Unidad: ${L(UNI(RA(q.ra).u))}. Objetivo de la guía: ${OBJ(q.obj).lit}
Pregunta: ${q.q.es}
Respuesta de referencia: ${q.a.es}
Ideas clave: ${q.ideas.map(i => i.es).join('; ')}
${seguimiento ? `Pregunta de seguimiento que le hiciste: ${o.fb.repregunta}\n` : ''}
Devuelve SOLO este JSON: {"bien":[{"texto":"…","cita":"fragmento LITERAL de lo que dijo el estudiante"}],"falta":[{"texto":"idea que falta o error que corregir"}]${seguimiento ? '' : ',"repregunta":"una pregunta breve de seguimiento, como haría un tribunal, que le obligue a razonar el punto más débil"'}}
De 1 a 4 elementos en cada lista. Corrige con claridad cualquier error conceptual. Sé concreto y amable. No pongas nota, puntuación ni porcentaje. ${INSTR_IDIOMA()}

RESPUESTA DEL ESTUDIANTE:
${sc.t}`}], {max: 1400});
    let quitados = 0;
    const lim = arr => (Array.isArray(arr) ? arr : []).map(z => ({texto: String(z.texto || '').trim(), cita: String(z.cita || '').trim()})).filter(z => z.texto).filter(z => { if (pareceNota(z.texto)) { quitados++; return false; } return true; }).slice(0, 5);
    const bien = lim(raw.bien).map(z => ({...z, ok: !z.cita || esFiel(mio, z.cita)})), falta = lim(raw.falta);
    const rep = String(raw.repregunta || '').trim();
    const f = {bien, falta, quitados, repregunta: !seguimiento && rep && !pareceNota(rep) ? rep : ''};
    if (seguimiento) o.fb2 = f; else o.fb = f;
    await guardaYa(); pintaTutor();
  } catch (e) { toast(e.message, 8000); pintaTutor(); }
}

/* ── 4 · laboratorio pediátrico ── */
function pintaLab() { pintaGrafica(); pintaHitos(); calcLiq(); calcDosis(); pintaReto(); pintaAzar(); }
const numCampo = id => { const v = $(id).value.trim().replace(',', '.'); return v === '' ? NaN : Number(v); };
/* curva de crecimiento con los percentiles 3, 15, 50, 85 y 97 de la OMS */
function pintaGrafica() {
  const med = $('gMed').value, sexo = $('gSexo').value, M = MEDIDAS[med], mes = Math.round(numCampo('gAnios') * 12 || 0) + (numCampo('gMeses') || 0), sg = numCampo('gSg') || 40, x = numCampo('gVal');
  $('gValLbl').textContent = `${L(M)} (${M.u})`;
  const corr = sg < 37 && mes <= 24 ? edadCorregida(mes, sg) : mes;
  if (mes < 0 || corr > M.max) { $('gOut').innerHTML = `<p class="aviso">${esc(t('Las tablas de la OMS para {0} llegan hasta los {1} años.', L(M).toLowerCase(), M.max / 12))}</p>`; $('gSvg').innerHTML = ''; return; }
  const valido = x >= M.lo && x <= M.hi, r = valido ? percentil(med, sexo, corr, x) : null;
  const m1 = corr < 24 ? 24 : corr < 60 ? 60 : M.max, m0 = corr < 60 ? 0 : Math.min(60, M.max), W = 640, H = 356, mg = {l: 44, r: 38, t: 14, b: 50};
  const pts = []; for (let i = 0; i <= 60; i++) pts.push(m0 + (m1 - m0) * i / 60);
  const curvas = Z_PC.map(([p, z]) => [p, pts.map(e => valorZ(lms(med, sexo, e), z))]);
  let lo = Math.min(...curvas[0][1], valido ? x : Infinity), hi = Math.max(...curvas.at(-1)[1], valido ? x : -Infinity); const pad = (hi - lo) * .06; lo -= pad; hi += pad;
  const X = e => mg.l + (e - m0) / (m1 - m0) * (W - mg.l - mg.r), Y = v => H - mg.b - (v - lo) / (hi - lo) * (H - mg.t - mg.b);
  const bruto = (hi - lo) / 6, e10 = Math.pow(10, Math.floor(Math.log10(bruto))), pasoY = [1, 2, 5, 10].map(k => k * e10).find(k => k >= bruto), pasoX = m1 - m0 <= 24 ? 3 : m1 - m0 <= 60 ? 12 : 24;
  let g = ''; for (let v = Math.ceil(lo / pasoY) * pasoY; v <= hi; v += pasoY) g += `<line x1="${mg.l}" x2="${W - mg.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="gl"/><text x="${mg.l - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${dec(v, pasoY < 1 ? 1 : 0)}</text>`;
  for (let e = m0; e <= m1; e += pasoX) g += `<text x="${X(e).toFixed(1)}" y="${H - 31}" text-anchor="middle">${m1 <= 24 ? e : e / 12}</text>`;
  const desc = r ? t('{0}: percentil {1} (z = {2}).', L(M), pcTxt(r.p), dec(r.z, 2)) : t('Curvas de percentiles de la OMS.');
  $('gSvg').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(desc)}" class="fa-curva">${g}<text x="${W - mg.r}" y="${H - 10}" text-anchor="end">${esc(m1 <= 24 ? t('edad en meses') : t('edad en años'))}</text>${curvas.map(([p, ys]) => `<polyline class="pc p${p}" points="${ys.map((v, i) => X(pts[i]).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/><text class="lb" x="${W - mg.r + 5}" y="${(Y(ys.at(-1)) + 4).toFixed(1)}">P${p}</text>`).join('')}${r ? `<circle cx="${X(corr).toFixed(1)}" cy="${Y(x).toFixed(1)}" r="7" class="pt"/>` : ''}</svg>`;
  const nota = corr !== mes ? `<p class="help">${esc(t('Prematuro de {0} semanas: se usa la edad corregida, {1} meses.', sg, dec(corr)))}</p>` : '';
  $('gOut').innerHTML = r ? `<div class="fa-kpis"><div><b>P${esc(pcTxt(r.p))}</b><span>${esc(t('percentil'))}</span></div><div><b>${esc(dec(r.z, 2))}</b><span>${esc(t('puntuación z'))}</span></div><div><b>${esc(dec(r.med))} ${M.u}</b><span>${esc(t('mediana a esa edad'))}</span></div></div>${nota}<p>${esc(lecturaPc(med, r.z))}</p>`
    : `<p class="help">${esc($('gVal').value.trim() ? t('Revisa el valor: no es verosímil para esta medida.') : t('Escribe la medida para ver el percentil.'))}</p>`;
}
const pcTxt = p => p < 0.1 ? '<0' + dec(0.1).slice(1) : p > 99.9 ? '>99' + dec(0.9).slice(1) : dec(p, p < 3 || p > 97 ? 1 : 0);
function lecturaPc(med, z) {
  if (med === 'imc' && z > 2) return t('Más de 2 desviaciones por encima de la mediana. A partir de los 5 años, la OMS llama sobrepeso a z > 1 y obesidad a z > 2.');
  if (z < -2) return t('Por debajo de −2 desviaciones: valora la velocidad de crecimiento, la talla de los padres y si hay síntomas.');
  if (z > 2) return t('Por encima de +2 desviaciones: valora la evolución de los percentiles y la talla de los padres.');
  return t('Dentro de ±2 desviaciones. Una sola medida no basta: lo que distingue lo normal de lo patológico es la evolución.');
}
['gMed', 'gSexo', 'gAnios', 'gMeses', 'gSg', 'gVal'].forEach(id => $(id).addEventListener('input', pintaGrafica));
function pintaHitos() {
  const mes = +$('hMes').value, Xp = e => (e / 20 * 100).toFixed(1) + '%'; $('hMesO').textContent = t('{0} meses', mes);
  $('hOut').innerHTML = `<div class="fa-hitos" style="--x:${Xp(mes)}">${HITOS.map(h => { const e = estadoHito(h, mes); return `<div class="fa-hito ${e}"><span class="fa-hn">${esc(L(h))}</span><span class="fa-hb" role="img" aria-label="${esc(t('de {0} a {1} meses', dec(h.a), dec(h.b)))}"><i style="left:${Xp(h.a)};width:${((h.b - h.a) / 20 * 100).toFixed(1)}%"></i><u></u></span><small>${esc({pronto: t('aún pronto'), ventana: t('en la ventana'), tarde: t('casi todos ya lo hacen')}[e])}</small></div>`; }).join('')}</div>`;
}
$('hMes').addEventListener('input', pintaHitos);
function calcLiq() {
  const kg = numCampo('lKg'), pr = numCampo('lPrev');
  if (!(kg > 0 && kg <= 80)) { $('lOut').innerHTML = `<p class="help">${esc(t('Escribe un peso entre 1 y 80 kg.'))}</p>`; return; }
  const h = holliday(kg); let d = '';
  if (pr > 0) d = pr > kg ? `<p>${esc(t('Ha perdido un {0} % de su peso: déficit de unos {1} ml.', dec(pctDeshid(pr, kg)), nf(deficitMl(pr, kg))))}</p>` : `<p class="aviso">${esc(t('El peso previo debe ser mayor que el actual para calcular el déficit.'))}</p>`;
  $('lOut').innerHTML = `<div class="fa-kpis"><div><b>${esc(nf(h))} ml</b><span>${esc(t('en 24 horas'))}</span></div><div><b>${esc(dec(h / 24))} ml/h</b><span>${esc(t('ritmo'))}</span></div></div>${d}<p class="help">${esc(t('Holliday-Segar: 100 ml/kg los primeros 10 kg, 50 ml/kg los 10 siguientes y 20 ml/kg el resto. No se aplica a recién nacidos. En el niño ingresado se usan sueros isotónicos.'))}</p>`;
}
['lKg', 'lPrev'].forEach(id => $(id).addEventListener('input', calcLiq));
function calcDosis() {
  const sel = $('dFar'), i = Math.max(0, sel.selectedIndex); sel.innerHTML = FARMACOS.map((f, k) => `<option value="${k}"${k === i ? ' selected' : ''}>${esc(L(f))}</option>`).join('');
  const f = FARMACOS[i], kg = numCampo('dKg');
  if (!(kg > 0 && kg <= 80)) { $('dOut').innerHTML = `<p class="help">${esc(t('Escribe un peso entre 1 y 80 kg.'))}</p>`; return; }
  const d = dosis(f, kg);
  $('dOut').innerHTML = `<div class="fa-kpis"><div><b>${esc(dec(d.mg, 2))} mg</b><span>${esc(t('por dosis'))}</span></div><div><b>${esc(dec(d.ml, 2))} ml</b><span>${esc(t('con {0} mg/ml', dec(f.conc)))}</span></div></div>${d.tope ? `<p class="aviso">${esc(t('Se aplica la dosis máxima: {0} mg.', dec(f.max)))}</p>` : ''}<p class="help">${esc(t('Haz siempre la cuenta en dos pasos: primero los mg, después los ml. El error típico en pediatría es de coma: una dosis 10 veces mayor.'))}</p>`;
}
$('dFar').addEventListener('change', calcDosis); $('dKg').addEventListener('input', calcDosis);
function retoTxt(r) {
  if (r.tipo === 'liquidos') return t('Un niño pesa {0} kg. ¿Cuántos ml necesita en 24 horas como mantenimiento, según Holliday-Segar?', dec(r.kg));
  if (r.tipo === 'dosis') { const f = FARMACOS[r.f]; return t('{0}. El niño pesa {1} kg y la presentación tiene {2} mg/ml. ¿Cuántos ml son una dosis?', L(f), dec(r.kg), dec(f.conc)); }
  if (r.tipo === 'talla') return r.sexo === 'M' ? t('Un niño: su padre mide {0} cm y su madre, {1} cm. ¿Cuál es su talla diana en cm?', r.pa, r.ma) : t('Una niña: su padre mide {0} cm y su madre, {1} cm. ¿Cuál es su talla diana en cm?', r.pa, r.ma);
  if (r.tipo === 'corregida') return t('Un lactante nacido con {0} semanas tiene {1} meses de edad cronológica. ¿Cuál es su edad corregida en meses?', r.sg, r.m);
  if (r.tipo === 'deshid') return t('Un niño con gastroenteritis pesaba {0} kg hace dos días y hoy pesa {1} kg. ¿Qué porcentaje de deshidratación tiene?', dec(r.pr, 2), dec(r.ac, 2));
  const a = k => APGAR[k][LANG][r.s[k]];
  return t('Al minuto de vida: frecuencia cardiaca {0}; respiración: {1}; tono: {2}; respuesta a estímulos: {3}; color: {4}. ¿Cuál es el Apgar?', a(0), a(1), a(2), a(3), a(4));
}
const uReto = r => r.u ? ' ' + t(r.u) : '';
function pintaReto(fb) {
  if (!S.retoSem) S.retoSem = uid('r');
  const r = reto(S.retoSem); $('retoTxt').textContent = retoTxt(r);
  $('retoFb').innerHTML = fb || (S.retoVer ? `<p class="help">${esc(t('Solución: {0}.', dec(r.sol, 2) + uReto(r)))}</p>` : '');
}
$('btnReto').onclick = () => {
  const r = reto(S.retoSem), x = compruebaReto(r, $('retoResp').value);
  if (x.vacio) return toast(t('Escribe un número'));
  registra({tipo: 'reto', sub: r.tipo, ok: x.ok, ...(x.error ? {error: x.error} : {})});
  const pista = {lineal: t('Has aplicado 100 ml/kg a todo el peso: a partir de 10 kg, cada kilo añade menos.'), porhora: t('Ese es el ritmo por hora; se pide el volumen en 24 horas.'), x10: t('¡Cuidado! Es una dosis 10 veces mayor: revisa la coma. Es uno de los errores de medicación más peligrosos en pediatría.'), d10: t('Es una dosis 10 veces menor: revisa la coma.'), mg: t('Has calculado los mg; ahora divide por la concentración para tener los ml.'), sin13: t('Es la media de los padres; falta sumar 6,5 cm (niños) o restarlos (niñas).'), sexo: t('Has aplicado la corrección del otro sexo.'), cronologica: t('Esa es la edad cronológica; hay que restar las semanas que faltaron hasta las 40.'), suma: t('Has sumado las semanas que faltaron; se restan.'), pesoactual: t('Has dividido por el peso actual; el porcentaje se calcula sobre el peso previo.'), kilos: t('Esos son los kilos perdidos; falta pasarlos a porcentaje del peso previo.'), uno: t('Casi: revisa los signos uno a uno, de 0 a 2 puntos cada uno.')}[x.error];
  pintaReto(x.ok ? `<div class="okbox">${esc(t('Correcto. Solución: {0}.', dec(r.sol, 2) + uReto(r)))}</div>` : `<div class="aviso">${esc(pista || t('No es correcto. Revisa el planteamiento y vuelve a intentarlo.'))}</div><div class="actions"><button class="btn btn-ghost btn-sm" id="btnSol" type="button">${esc(t('Ver la solución'))}</button></div>`);
  if ($('btnSol')) $('btnSol').onclick = () => { S.retoVer = true; guarda(); pintaReto(); };
};
$('btnRetoNuevo').onclick = () => { S.retoSem = uid('r'); S.retoVer = false; $('retoResp').value = ''; guarda(); pintaReto(); $('retoResp').focus(); };
$('retoResp').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnReto').click(); });
function pintaAzar() {
  $('azarTabla').innerHTML = `<table><thead><tr><th>${esc(t('Opciones que quedan'))}</th><th>${esc(t('Valor medio de contestar'))}</th><th>${esc(t('Conclusión'))}</th></tr></thead><tbody>${[4, 3, 2].map(k => { const v = valorAzar(k); return `<tr><td>${k}</td><td>${esc(dec(v, 3))}</td><td>${esc(v < 0.01 ? t('Prácticamente igual que dejarla en blanco') : t('Conviene contestar'))}</td></tr>`; }).join('')}</tbody></table>`;
}

/* ── 5 · simulacro ── */
function pintaSim() {
  const s = S.sim;
  if (!s) { $('simCard').innerHTML = `<div class="field" style="max-width:320px"><label for="simN">${esc(t('Número de preguntas'))}</label><select id="simN"><option value="12">12</option><option value="24" selected>24</option><option value="48">48</option></select></div><div class="actions"><button class="btn btn-primary" id="btnSimGo" type="button">${ico('play')} ${esc(t('Empezar el simulacro'))}</button></div><p class="help">${esc(t('El examen real tiene entre 60 y 120 preguntas; el banco de esta versión tiene 48.'))}</p>`;
    $('btnSimGo').onclick = () => { S.sim = {seed: uid('s'), n: +$('simN').value, resp: {}, fin: false}; S.sim.items = eligeSimulacro(S.sim.n, S.sim.seed); guarda(); pintaSim(); }; return; }
  const c = s.fin ? corrigeSimulacro(s.items, s.resp) : null;
  $('simCard').innerHTML = (c ? `<div class="fa-kpis big"><div><b>${esc(dec(c.nota, 2))}</b><span>${esc(t('nota sobre 10 con penalización'))}</span></div><div><b>${esc(dec(c.notaSinPen, 2))}</b><span>${esc(t('sin penalización'))}</span></div><div><b>${c.a} / ${c.e} / ${c.b}</b><span>${esc(t('aciertos / errores / en blanco'))}</span></div></div>
      <div class="table-wrap"><table><thead><tr><th>${esc(t('Unidad'))}</th><th>${esc(t('Aciertos'))}</th><th>${esc(t('Errores'))}</th><th>${esc(t('En blanco'))}</th></tr></thead><tbody>${CURR.ra.map(r => { const x = c.porRa[r.id] || {a: 0, e: 0, b: 0}; return `<tr><td>${r.u} · ${esc(L(UNI(r.u)))}</td><td>${x.a}</td><td>${x.e}</td><td>${x.b}</td></tr>`; }).join('')}</tbody></table></div>
      <div class="actions"><button class="btn btn-primary" id="btnSimNuevo" type="button">${ico('refresh')} ${esc(t('Otro simulacro'))}</button></div>` : `<p class="help" id="simCont">${esc(t('{0} de {1} contestadas.', Object.keys(s.resp).length, s.items.length))}</p>`)
    + `<ol class="fa-sim">${s.items.map((id, k) => { const q = ITEM[id], x = q[LANG] || q.es, r = s.resp[id], ord = ordenOpciones(id, 99);
      return `<li><fieldset><legend>${esc(x.q)}</legend>${ord.map((i, j) => `<label class="fa-radio${c ? (i === q.c ? ' ok' : i === r ? ' mal' : '') : ''}"><input type="radio" name="sq${k}" value="${i}" ${r === i ? 'checked' : ''} ${c ? 'disabled' : ''} data-sim="${id}"> <b>${'ABCD'[j]}</b> ${esc(x.o[i])}</label>`).join('')}
        ${c ? `<p class="help">${esc(r === undefined ? t('En blanco.') : r === q.c ? t('Correcta.') : t('Incorrecta.'))} ${esc(x.e)}</p>` : `<button class="btn btn-ghost btn-sm" type="button" data-blanco="${id}">${esc(t('Dejar en blanco'))}</button>`}</fieldset></li>`; }).join('')}</ol>`
    + (c ? '' : `<div class="actions"><button class="btn btn-primary" id="btnSimFin" type="button">${ico('check')} ${esc(t('Corregir'))}</button></div>`);
  $$('[data-sim]').forEach(i => i.onchange = () => { s.resp[i.dataset.sim] = +i.value; guarda(); $('simCont').textContent = t('{0} de {1} contestadas.', Object.keys(s.resp).length, s.items.length); });
  $$('[data-blanco]').forEach(b => b.onclick = () => { delete s.resp[b.dataset.blanco]; guarda(); pintaSim(); });
  if ($('btnSimFin')) $('btnSimFin').onclick = () => {
    const sinC = s.items.length - Object.keys(s.resp).length;
    if (sinC && !confirm(t('Quedan {0} preguntas en blanco. ¿Corregir igualmente?', sinC))) return;
    s.fin = true; const r = corrigeSimulacro(s.items, s.resp), ts = Date.now();
    s.items.forEach((id, k) => { if (s.resp[id] !== undefined) S.eventos.push({tipo: 'resp', item: id, ok: s.resp[id] === ITEM[id].c, ts: ts + k, sim: true}); });
    registra({tipo: 'sim', a: r.a, e: r.e, b: r.b, n: r.n, nota: +r.nota.toFixed(2), ts: ts + s.items.length}); S.actual = null; pintaSim(); window.scrollTo({top: 0});
  };
  if ($('btnSimNuevo')) $('btnSimNuevo').onclick = () => { S.sim = null; guarda(); pintaSim(); };
}

/* ── 6 · progreso ── */
function pintaProgreso() {
  const m = modelo(S.eventos), resp = S.eventos.filter(e => e.tipo === 'resp'), ok = resp.filter(e => e.ok).length, sims = S.eventos.filter(e => e.tipo === 'sim'), retos = S.eventos.filter(e => e.tipo === 'reto');
  $('progDom').innerHTML = `<div class="fa-kpis"><div><b>${resp.length}</b><span>${esc(t('respuestas'))}</span></div><div><b>${resp.length ? esc(pct(ok / resp.length)) : '—'}</b><span>${esc(t('aciertos'))}</span></div><div><b>${S.consultas.length}</b><span>${esc(t('consultas'))}</span></div><div><b>${S.consultas.filter(c => c.visita === 2).length}</b><span>${esc(t('segundas visitas'))}</span></div><div><b>${S.eventos.filter(e => e.tipo === 'oral').length}</b><span>${esc(t('explicaciones orales'))}</span></div><div><b>${retos.length}</b><span>${esc(t('retos'))}</span></div><div><b>${sims.length ? esc(dec(sims.at(-1).nota, 2)) : '—'}</b><span>${esc(t('último simulacro'))}</span></div></div>
    <div class="table-wrap"><table><thead><tr><th>${esc(t('Unidad'))}</th><th>${esc(t('Respuestas'))}</th><th>${esc(t('Dominio'))}</th></tr></thead><tbody>${CURR.ra.map(r => `<tr><td><b>${r.u}</b> · ${esc(L(UNI(r.u)))}</td><td>${m.nRa[r.id]}</td><td class="fa-domcell">${barra(m.dom[r.id])}</td></tr>`).join('')}</tbody></table></div>`;
  const ob = porObjetivo(S.eventos);
  $('progObj').innerHTML = `<h3>${esc(t('Los 12 objetivos de la guía'))}</h3><p class="help">${esc(t('Respuestas y aciertos en las preguntas que practican cada objetivo. Los objetivos de anamnesis y exploración se trabajan sobre todo en las consultas simuladas y en las prácticas.'))}</p><div class="table-wrap"><table><thead><tr><th>${esc(t('Objetivo'))}</th><th>${esc(t('Respuestas'))}</th><th>${esc(t('Aciertos'))}</th></tr></thead><tbody>${CURR.objetivos.map(o => `<tr><td><b>${o.id}</b> ${esc(objTxt(o))}</td><td>${ob[o.id].n}</td><td>${ob[o.id].n ? esc(pct(ob[o.id].ok / ob[o.id].n)) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  [['fTeo', 'teoria'], ['fCon', 'continua'], ['fPra', 'practicas']].forEach(([id, k]) => { $(id).value = S.notas[k] ?? ''; });
  calcFinal(false); pintaMiEval(); pintaEntrega();
}
function calcFinal(guardar = true) {
  const v = {teoria: $('fTeo').value, continua: $('fCon').value, practicas: $('fPra').value};
  if (guardar) { S.notas = v; guardaYa(); }
  if (Object.values(v).some(x => x === '')) { $('fOut').innerHTML = `<p class="help">${esc(t('Escribe las tres notas (de 0 a 10).'))}</p>`; return; }
  const r = notaFinal(v); if (!r) { $('fOut').innerHTML = `<p class="aviso">${esc(t('Cada nota debe estar entre 0 y 10.'))}</p>`; return; }
  const nom = {teoria: t('teoría (mínimo 5)'), continua: t('evaluación continuada (más de 5)'), practicas: t('prácticas (mínimo 5)')};
  $('fOut').innerHTML = r.promedia ? `<div class="fa-kpis big"><div><b>${esc(dec(r.nota, 2))}</b><span>${esc(t('nota final'))}</span></div></div><p class="okbox">${esc(t('Se alcanzan los tres mínimos: se hace la media ponderada.'))}${r.nota >= 9 ? ' ' + esc(t('Con 9 o más se puede optar a matrícula de honor (máximo, el 5 % del alumnado).')) : ''}</p>`
    : `<p class="aviso">${esc(t('No se promedia: no se llega al mínimo en {0}. La guía no dice qué nota figura entonces; pregúntalo al profesorado.', r.falla.map(k => nom[k]).join(', ')))}</p>`;
}
['fTeo', 'fCon', 'fPra'].forEach(id => $(id).addEventListener('input', () => calcFinal()));
const fecha = ts => new Date(ts).toLocaleString(locale());
function informeMd() {
  const m = modelo(S.eventos), resp = S.eventos.filter(e => e.tipo === 'resp'), ok = resp.filter(e => e.ok).length;
  return `## ${t('Resumen')}\n- ${t('Respuestas')}: ${resp.length}${resp.length ? ` (${t('aciertos')}: ${pct(ok / resp.length)})` : ''}\n- ${t('consultas')}: ${S.consultas.length}\n- ${t('Seudónimo')}: ${S.seud}\n\n## ${t('Dominio por unidad')}\n| ${t('Unidad')} | ${t('Respuestas')} | ${t('Dominio')} |\n|---|---|---|\n${CURR.ra.map(r => `| ${r.u} · ${L(UNI(r.u))} | ${m.nRa[r.id]} | ${m.dom[r.id] === null ? t('sin datos') : pct(m.dom[r.id]) + ' · ' + t(nivel(m.dom[r.id]))} |`).join('\n')}\n\n## ${t('Consultas simuladas')}\n${S.consultas.length ? S.consultas.map(c => `- ${fecha(c.ts)} · ${L(CASO(c.caso).nombre)} · ${c.visita === 2 ? t('Visita 2 (seguimiento)') : t('Visita 1')}${c.modo === 'telefono' ? ' · ' + t('Consulta telefónica') : ''}: ${t('{0} de {1} temas explorados', c.cubiertos.length, TEMAS.length)}${c.plan && c.plan.length ? '; ' + t('elementos del plan: {0}', c.plan.length) : ''}; ${t('sin explorar')}: ${TEMAS.filter(x => !c.cubiertos.includes(x.id)).map(x => L(x)).join(', ') || '—'}`).join('\n') : '- —'}\n\n## ${t('Tutor oral')}\n- ${t('explicaciones orales')}: ${S.eventos.filter(e => e.tipo === 'oral').length}\n\n## ${t('Simulacros')}\n${S.eventos.filter(e => e.tipo === 'sim').map(e => `- ${fecha(e.ts)}: ${dec(e.nota, 2)} (${e.a}/${e.e}/${e.b})`).join('\n') || '- —'}`;
}
$('btnWord').onclick = async () => { try { dl('pediatria_progreso.docx', await wordDeMarkdown(informeMd(), {titulo: APP_NAME + ' · ' + t('Informe de progreso'), subtitulo: new Date().toLocaleDateString(locale()), pie: t('El dominio es una estimación del modelo a partir de tus respuestas, no una nota.')})); } catch (e) { toast(e.message, 7000); } };
$('btnCsv').onclick = () => { const r = S.eventos.filter(e => e.tipo === 'resp'); if (!r.length) return toast(t('Aún no hay respuestas')); dl('pediatria_respuestas.csv', csvDe([t('fecha'), t('pregunta'), t('Unidad'), t('Objetivo'), 'Bloom', t('acierto'), t('origen')], r.map(e => [new Date(e.ts).toISOString(), e.item, 'U' + (+ITEM[e.item].ra), ITEM[e.item].obj, ITEM[e.item].b, e.ok ? t('sí') : t('no'), e.sim ? t('simulacro') : t('ruta')])), 'text/csv;charset=utf-8'); };
function datosAnonimos() {
  return {formato: 'pediatria/1', app: APP_NAME, version: '1.0.0', asignatura: CURR.codigo, seudonimo: S.seud, generado: new Date().toISOString(),
    diccionario: {resp: 'item = id de pregunta; ra = unidad (01 = U1); obj = objetivo de la guía; b = nivel de Bloom (1-4); ok = acierto; sim = respondida en un simulacro', reto: 'sub = tipo de reto; ok = acierto; error = error típico reconocido', sim: 'a/e/b = aciertos/errores/en blanco; n = preguntas; nota = sobre 10 con −0,25 por error', consulta: 'caso; visita = 1 o 2 (seguimiento); evol = evolución en la visita 2 (bien/mal); modo = presencial o telefono; cubiertos = ids de temas de la entrevista detectados por el código; preguntas = número de preguntas; abiertas = preguntas con formato abierto; dur = segundos; limite = segundos del modo ECOE (0 = sin límite); agotado = se acabó el tiempo; hip/plan = ids de elementos del juicio y del plan detectados por el código', cierre: 'caso; hip/plan = número de elementos detectados; omitido = sin juicio ni plan', oral: 'item = pregunta corta del tutor oral; ra = unidad; ideas = ideas clave detectadas por el código; de = ideas clave de la pregunta; ia = pidió feedback a la IA', estudiante: 'nombre y grupo (solo en la entrega al profesorado; null en el JSON anónimo)', huella: 'SHA-256 del contenido: detecta cambios hechos a mano'},
    eventos: S.eventos.filter(e => e.tipo !== 'consulta').map(e => e.tipo === 'resp' ? {tipo: 'resp', item: e.item, ra: ITEM[e.item].ra, obj: ITEM[e.item].obj, b: ITEM[e.item].b, ok: !!e.ok, sim: !!e.sim, ts: new Date(e.ts).toISOString()} : {...e, ts: new Date(e.ts).toISOString()}),
    consultas: S.consultas.map(c => ({caso: c.caso, visita: c.visita || 1, evol: c.evol || null, modo: c.modo || 'presencial', ts: new Date(c.ts).toISOString(), cubiertos: c.cubiertos, preguntas: c.preguntas, abiertas: c.abiertas, dur: c.dur ?? null, limite: c.limite || 0, agotado: !!c.agotado, hip: c.hip || [], plan: c.plan || []}))};
}
$('btnJson').onclick = () => dl('pediatria_' + S.seud + '.json', JSON.stringify(datosEntrega('', ''), null, 1), 'application/json');
/* ── entrega al profesorado: JSON con nombre y huella ── */
function datosEntrega(nombre, grupo) {
  const b = datosAnonimos();
  const d = {formato: 'pediatria/1', app: APP_NAME, version: '1.0.0', asignatura: CURR.codigo, estudiante: nombre ? {nombre, grupo: grupo || ''} : null, seudonimo: S.seud, generado: b.generado, diccionario: b.diccionario, eventos: b.eventos, consultas: b.consultas};
  d.huella = huellaDe(d); return d;
}
function pintaEntrega() {
  $('entrega').innerHTML = `<h3>${esc(t('Entregar mi progreso al profesorado'))}</h3>
    <p>${esc(t('Descarga un archivo con tu nombre y todo tu trabajo en la app (preguntas, consultas, tutor oral y simulacros) y súbelo donde indique el profesorado. No incluye nada de lo que escribiste ni dijiste.'))}</p>
    <div class="fa-opciones"><div class="field"><label for="entNombre">${esc(t('Nombre y apellidos'))}</label><input id="entNombre" type="text" autocomplete="name" value="${esc(S.nombre || '')}"></div><div class="field"><label for="entGrupo">${esc(t('Grupo de prácticas (opcional)'))}</label><input id="entGrupo" type="text" value="${esc(S.grupo || '')}"></div></div>
    <div class="actions" style="margin-top:0"><button class="btn btn-primary" id="btnEntrega" type="button">${ico('download')} ${esc(t('Descargar mi entrega (JSON)'))}</button></div>
    <p class="help">${esc(t('El archivo lleva una huella que permite al profesorado detectar si se ha modificado a mano. Tu nombre solo se guarda en este navegador y en el archivo que descargas.'))}</p>`;
  $('btnEntrega').onclick = () => {
    const nombre = $('entNombre').value.trim().replace(/\s+/g, ' '), grupo = $('entGrupo').value.trim();
    if (nombre.length < 3) { toast(t('Escribe tu nombre y apellidos.')); return $('entNombre').focus(); }
    S.nombre = nombre; S.grupo = grupo; guarda();
    const archivo = 'pediatria_entrega_' + norm(nombre).replace(/\s+/g, '_').slice(0, 40) + '.json';
    dl(archivo, JSON.stringify(datosEntrega(nombre, grupo), null, 1), 'application/json');
  };
}
/* tu evaluación orientativa (la misma que calcula el panel del profesorado) */
function pintaMiEval() {
  const e = evaluacion({eventos: S.eventos, consultas: S.consultas.map(c => ({...c, ts: new Date(c.ts).toISOString()}))});
  const k = [['conocimiento', t('Conocimiento (ruta)')], ['consultas', t('Consultas')], ['oral', t('Tutor oral')], ['simulacro', t('Simulacro')]];
  $('miEval').innerHTML = `<h3>${esc(t('Tu progreso tal como lo verá el profesorado'))}</h3><div class="fa-kpis">${k.map(([id, nom]) => `<div><b>${esc(dec(e.notas[id], 1))}</b><span>${esc(nom)} · ${PESOS_DEF[id]} %</span></div>`).join('')}<div><b>${esc(dec(e.indice, 1))}</b><span>${esc(t('índice de progreso'))}</span></div></div>
    <p class="help">${esc(t('{0} de {1} pacientes atendidos · {2} de {3} preguntas orales. Índice orientativo sobre 10 con los pesos por defecto; el profesorado puede cambiarlos y es quien pone la nota.', e.nPac, CASOS.length, e.nOral, ORALES.length))}</p>`;
}

/* ══ Panel del profesorado: clave, lote de JSON y evaluación recalculada ══ */
const CLAVE_HASH = '0f4e81176f50ebeef3b6fd9e20080352ec27177d971a8e4277dd06a0483aa454';
let PROF = {ok: false, lote: [], pesos: {...PESOS_DEF}, sel: null, avisos: []};
try { PROF.ok = sessionStorage.getItem('pediatria_prof') === CLAVE_HASH; } catch {}
const PCOMP = [['conocimiento', 'Conocimiento (ruta)'], ['consultas', 'Consultas'], ['oral', 'Tutor oral'], ['simulacro', 'Simulacro']];
function pintaProf() {
  if (!PROF.ok) {
    $('profPanel').hidden = true;
    $('profGate').innerHTML = `<h3>${esc(t('Acceso del profesorado'))}</h3><form id="profForm" class="fa-row" autocomplete="off"><div class="field" style="flex:1 1 260px;margin:0"><label for="profClave">${esc(t('Clave del profesorado'))}</label><input id="profClave" type="password" autocomplete="off"></div><button class="btn btn-primary" type="submit">${ico('check')} ${esc(t('Entrar'))}</button></form>
      <p class="help">${esc(t('La clave solo abre este panel en este navegador. Los archivos que subas se leen aquí y no salen de tu ordenador.'))}</p>`;
    $('profForm').onsubmit = ev => { ev.preventDefault(); if (sha256s(SAL + $('profClave').value.trim()) === CLAVE_HASH) { PROF.ok = true; try { sessionStorage.setItem('pediatria_prof', CLAVE_HASH); } catch {} pintaProf(); } else { toast(t('Clave incorrecta.')); $('profClave').select(); } };
    return;
  }
  $('profGate').innerHTML = `<div class="fa-row"><p style="margin:0;flex:1">${esc(t('Sube los archivos JSON que han entregado tus estudiantes. El panel recalcula todo desde sus respuestas y consultas.'))}</p><button class="btn btn-ghost btn-sm" id="profSalir" type="button">${esc(t('Cerrar sesión'))}</button></div>`;
  $('profSalir').onclick = () => { PROF = {ok: false, lote: [], pesos: {...PESOS_DEF}, sel: null, avisos: []}; try { sessionStorage.removeItem('pediatria_prof'); } catch {} pintaProf(); };
  $('profPanel').hidden = false;
  $('profCarga').innerHTML = `<h3>${esc(t('Lote de entregas'))}</h3>
    <label class="fa-drop" id="profDrop" for="profFiles">${ico('upload')} <span>${esc(t('Arrastra aquí los archivos JSON o pulsa para elegirlos (puedes elegir varios a la vez).'))}</span><input id="profFiles" type="file" accept=".json,application/json" multiple hidden></label>
    ${PROF.avisos.length ? `<div class="aviso" style="display:block">${PROF.avisos.map(esc).join('<br>')}</div>` : ''}
    <h4>${esc(t('Pesos del índice de progreso (%)'))}</h4><div class="fa-opciones">${PCOMP.map(([k, nom]) => `<div class="field"><label for="peso_${k}">${esc(t(nom))}</label><input id="peso_${k}" type="number" min="0" max="100" step="5" value="${PROF.pesos[k]}"></div>`).join('')}</div>
    <p class="help">${esc(t('El índice es orientativo y lo calcula el código; la nota la decide el profesorado. Si los pesos no suman 100, se reparten en proporción.'))}</p>
    <div class="actions">${PROF.lote.length ? `<button class="btn btn-primary" id="profCsv" type="button">${ico('download')} CSV</button><button class="btn btn-word" id="profWord" type="button">${ico('doc')} Word</button><button class="btn btn-ghost" id="profVaciar" type="button">${ico('trash')} ${esc(t('Vaciar el lote'))}</button>` : ''}</div>`;
  const fi = $('profFiles'); fi.onchange = () => leeLote([...fi.files]);
  const dz = $('profDrop');
  dz.ondragover = e => { e.preventDefault(); dz.classList.add('on'); }; dz.ondragleave = () => dz.classList.remove('on');
  dz.ondrop = e => { e.preventDefault(); dz.classList.remove('on'); leeLote([...e.dataTransfer.files]); };
  PCOMP.forEach(([k]) => $('peso_' + k).onchange = () => { PROF.pesos[k] = Math.max(0, +$('peso_' + k).value || 0); recalcula(); pintaProf(); });
  if ($('profCsv')) { $('profCsv').onclick = csvLote; $('profWord').onclick = wordLote; $('profVaciar').onclick = () => { PROF.lote = []; PROF.sel = null; PROF.avisos = []; pintaProf(); }; }
  pintaTablaProf(); pintaGrupoProf(); pintaDetalleProf();
}
function recalcula() { PROF.lote.forEach(x => x.ev = evaluacion(x.d, PROF.pesos)); }
async function leeLote(files) {
  const avisos = [];
  for (const f of files) {
    let d;
    try { d = JSON.parse(await f.text()); } catch { avisos.push(t('{0}: no es un JSON válido.', f.name)); continue; }
    if (!d || !/^pediatria\/1$/.test(d.formato || '') || !Array.isArray(d.eventos)) { avisos.push(t('{0}: no es una entrega de PediatrIA.', f.name)); continue; }
    if (d.asignatura && d.asignatura !== CURR.codigo) { avisos.push(t('{0}: es de otra asignatura.', f.name)); continue; }
    const nombre = d.estudiante && d.estudiante.nombre ? String(d.estudiante.nombre).slice(0, 120) : '';
    const x = {archivo: f.name, d, nombre: nombre || (t('Sin nombre') + ' · ' + (d.seudonimo || f.name)), sinNombre: !nombre, grupo: d.estudiante && d.estudiante.grupo ? String(d.estudiante.grupo).slice(0, 40) : '',
      generado: Date.parse(d.generado) || 0, integra: huellaOk(d), ev: evaluacion(d, PROF.pesos), dup: 1};
    const clave = norm(x.nombre), prev = PROF.lote.findIndex(y => norm(y.nombre) === clave);
    if (prev >= 0) { const y = PROF.lote[prev]; x.dup = y.dup + 1; if (x.generado >= y.generado) PROF.lote[prev] = x; else y.dup = x.dup; avisos.push(t('{0}: había otra entrega de la misma persona; se usa la más reciente.', f.name)); }
    else PROF.lote.push(x);
  }
  PROF.lote.sort((a, b) => a.nombre.localeCompare(b.nombre, locale()));
  PROF.avisos = avisos; pintaProf();
}
const nota1 = v => dec(v, 1);
function pintaTablaProf() {
  if (!PROF.lote.length) { $('profTabla').innerHTML = `<h3>${esc(t('Estudiantes'))}</h3><p class="empty">${esc(t('Aún no has subido ninguna entrega.'))}</p>`; return; }
  $('profTabla').innerHTML = `<h3>${esc(t('Estudiantes'))} <span class="fa-chip">${PROF.lote.length}</span></h3><div class="table-wrap"><table class="fa-prof"><thead><tr><th>${esc(t('Estudiante'))}</th><th>${esc(t('Grupo'))}</th>${PCOMP.map(([, n]) => `<th>${esc(t(n))}</th>`).join('')}<th>${esc(t('Índice'))}</th><th>${esc(t('Integridad'))}</th><th></th></tr></thead><tbody>${PROF.lote.map((x, i) => `<tr${PROF.sel === i ? ' class="sel"' : ''}><td><b>${esc(x.nombre)}</b><br><small class="muted">${esc(x.ev.ultima ? fecha(x.ev.ultima) : '—')}</small></td><td>${esc(x.grupo || '—')}</td>${PCOMP.map(([k]) => `<td>${esc(nota1(x.ev.notas[k]))}</td>`).join('')}<td><b>${esc(nota1(x.ev.indice))}</b></td><td>${x.integra === true ? `<span class="fa-chip ok">${esc(t('intacto'))}</span>` : x.integra === false ? `<span class="fa-chip mal">${esc(t('modificado'))}</span>` : `<span class="fa-chip">${esc(t('sin huella'))}</span>`}</td><td><button class="btn btn-ghost btn-sm" type="button" data-ver="${i}">${esc(t('Ver'))}</button></td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-ver]').forEach(b => b.onclick = () => { PROF.sel = +b.dataset.ver; pintaTablaProf(); pintaDetalleProf(); $('profDetalle').scrollIntoView({behavior: 'smooth'}); });
}
function pintaGrupoProf() {
  const L_ = PROF.lote;
  if (!L_.length) { $('profGrupo').innerHTML = ''; $('profGrupo').hidden = true; return; }
  $('profGrupo').hidden = false;
  const domRa = CURR.ra.map(r => ({r, v: media(L_.map(x => x.ev.dom[r.id] ?? 0))})).sort((a, b) => a.v - b.v);
  const uni = CURR.unidades.map(u => ({u, v: media(L_.map(x => x.ev.porUnidad[u.id].total ? x.ev.porUnidad[u.id].hechos / x.ev.porUnidad[u.id].total : 0))})).sort((a, b) => a.v - b.v);
  const comp = COMPETENCIAS.map(c => ({c, v: L_.filter(x => c.id in x.ev.porComp).map(x => x.ev.porComp[c.id])})).filter(z => z.v.length).map(z => ({c: z.c, v: media(z.v)})).sort((a, b) => a.v - b.v);
  $('profGrupo').innerHTML = `<h3>${esc(t('Resumen del grupo'))}</h3><div class="fa-kpis"><div><b>${L_.length}</b><span>${esc(t('estudiantes'))}</span></div><div><b>${esc(nota1(media(L_.map(x => x.ev.indice))))}</b><span>${esc(t('índice medio'))}</span></div><div><b>${esc(dec(media(L_.map(x => x.ev.nPac)), 1))}</b><span>${esc(t('pacientes por estudiante'))}</span></div><div><b>${esc(dec(media(L_.map(x => x.ev.nOral)), 1))}</b><span>${esc(t('preguntas orales por estudiante'))}</span></div><div><b>${L_.filter(x => x.integra === false).length}</b><span>${esc(t('archivos modificados'))}</span></div></div>
    <div class="fa-fases"><div><h4>${esc(t('Unidades con menos dominio'))}</h4><ul class="fa-ul">${domRa.slice(0, 3).map(z => `<li>${z.r.u} · ${esc(L(UNI(z.r.u)))}: ${esc(pct(z.v))}</li>`).join('')}</ul></div>
    <div><h4>${esc(t('Unidades con menos pacientes atendidos'))}</h4><ul class="fa-ul">${uni.slice(0, 3).map(z => `<li>${esc(z.u.id + ' · ' + L(z.u))}: ${esc(pct(z.v))}</li>`).join('')}</ul></div>
    <div><h4>${esc(t('Competencias de entrevista más flojas'))}</h4><ul class="fa-ul">${comp.slice(0, 3).map(z => `<li>${esc(L(z.c))}: ${esc(pct(z.v))}</li>`).join('') || '<li>—</li>'}</ul></div></div>`;
}
function pintaDetalleProf() {
  const x = PROF.lote[PROF.sel];
  if (!x) { $('profDetalle').hidden = true; return; }
  $('profDetalle').hidden = false;
  const e = x.ev;
  $('profDetalle').innerHTML = `<h3>${esc(x.nombre)}${x.grupo ? ` <span class="fa-chip">${esc(x.grupo)}</span>` : ''}</h3>
    <p class="help">${esc(t('Archivo: {0} · generado el {1}', x.archivo, x.generado ? fecha(x.generado) : '—'))}${x.dup > 1 ? ' · ' + esc(t('{0} entregas recibidas; se muestra la más reciente.', x.dup)) : ''}${x.integra === false ? ` <b class="mal">${esc(t('La huella no coincide: el archivo se ha modificado después de descargarlo.'))}</b>` : ''}</p>
    <div class="fa-kpis">${PCOMP.map(([k, n]) => `<div><b>${esc(nota1(e.notas[k]))}</b><span>${esc(t(n))} · ${PROF.pesos[k]} %</span></div>`).join('')}<div><b>${esc(nota1(e.indice))}</b><span>${esc(t('índice de progreso'))}</span></div></div>
    <h4>${esc(t('Conocimiento: dominio por unidad'))}</h4><p class="help">${esc(t('{0} respuestas · {1} de aciertos.', e.nResp, e.pctOk === null ? '—' : pct(e.pctOk)))}</p>
    <div class="table-wrap"><table><tbody>${CURR.ra.map(r => `<tr><td><b>${r.u}</b></td><td>${esc(L(UNI(r.u)))}</td><td>${e.nRa[r.id]}</td><td class="fa-domcell">${barra(e.dom[r.id])}</td></tr>`).join('')}</tbody></table></div>
    <h4>${esc(t('Consultas: pacientes atendidos por unidad'))}</h4><p class="help">${esc(t('{0} de {1} pacientes · calidad media de la entrevista {2} · {3} segundas visitas ({4} con buena evolución).', e.nPac, CASOS.length, pct(e.calidad), e.nV2, e.nV2bien))}</p>
    <div class="table-wrap"><table><tbody>${CURR.unidades.map(u => { const p = e.porUnidad[u.id]; const cs = CASOS.filter(c => unidadDe(c) === u.id); return `<tr><td><b>${u.id}</b></td><td>${esc(L(u))}</td><td>${p.hechos}/${p.total}</td><td>${cs.map(c => `<span class="fa-chip${e.mejor[c.id] ? ' ok' : ''}" title="${e.mejor[c.id] ? esc(pct(e.mejor[c.id].q)) : ''}">${esc(L(c.nombre).split(' (')[0])}</span>`).join(' ')}</td></tr>`; }).join('')}</tbody></table></div>
    <h4>${esc(t('Competencias de la entrevista (media de sus mejores consultas)'))}</h4><div class="table-wrap"><table><tbody>${COMPETENCIAS.filter(c => c.id in e.porComp).map(c => `<tr><th scope="row">${esc(L(c))}</th><td class="fa-domcell">${barra(e.porComp[c.id])}</td></tr>`).join('') || `<tr><td>${esc(t('Sin consultas.'))}</td></tr>`}</tbody></table></div>
    <h4>${esc(t('Tutor oral'))}</h4><p class="help">${esc(t('{0} de {1} preguntas · ideas clave dichas (media) {2}.', e.nOral, ORALES.length, pct(e.ideas)))}</p>
    <div class="table-wrap"><table><tbody>${CURR.unidades.map(u => `<tr><td><b>${u.id}</b></td><td>${esc(L(u))}</td><td>${e.oralUnidad[u.id].hechos}/${e.oralUnidad[u.id].total}</td></tr>`).join('')}</tbody></table></div>
    <h4>${esc(t('Simulacro'))}</h4><p>${esc(e.nSim ? t('{0} simulacros · mejor nota {1}', e.nSim, nota1(e.notas.simulacro)) : t('Ningún simulacro.'))}</p>`;
}
function filasLote() {
  const cab = [t('Estudiante'), t('Grupo'), t('Archivo'), t('Generado'), t('Integridad'), ...PCOMP.map(([, n]) => t(n)), t('Índice'), t('respuestas'), t('aciertos'), ...CURR.ra.map(r => r.u), t('pacientes'), t('calidad de la entrevista'), t('segundas visitas'), t('preguntas orales'), t('ideas clave'), t('simulacros')];
  const filas = PROF.lote.map(x => { const e = x.ev; return [x.nombre, x.grupo, x.archivo, x.generado ? new Date(x.generado).toISOString() : '', x.integra === true ? t('intacto') : x.integra === false ? t('modificado') : t('sin huella'), ...PCOMP.map(([k]) => +e.notas[k].toFixed(2)), +e.indice.toFixed(2), e.nResp, e.pctOk === null ? '' : +e.pctOk.toFixed(3), ...CURR.ra.map(r => e.dom[r.id] === null ? '' : +e.dom[r.id].toFixed(3)), e.nPac, +e.calidad.toFixed(3), e.nV2, e.nOral, +e.ideas.toFixed(3), e.nSim]; });
  return {cab, filas};
}
function csvLote() { const {cab, filas} = filasLote(); dl('pediatria_evaluacion_' + new Date().toISOString().slice(0, 10) + '.csv', csvDe(cab, filas), 'text/csv;charset=utf-8'); }
async function wordLote() {
  const md = `## ${t('Resumen del grupo')}\n- ${t('estudiantes')}: ${PROF.lote.length}\n- ${t('índice medio')}: ${nota1(media(PROF.lote.map(x => x.ev.indice)))}\n- ${t('Pesos del índice de progreso (%)')}: ${PCOMP.map(([k, n]) => t(n) + ' ' + PROF.pesos[k]).join(' · ')}\n\n## ${t('Estudiantes')}\n| ${t('Estudiante')} | ${PCOMP.map(([, n]) => t(n)).join(' | ')} | ${t('Índice')} | ${t('Integridad')} |\n|---|${PCOMP.map(() => '---').join('|')}|---|---|\n${PROF.lote.map(x => `| ${x.nombre} | ${PCOMP.map(([k]) => nota1(x.ev.notas[k])).join(' | ')} | ${nota1(x.ev.indice)} | ${x.integra === true ? t('intacto') : x.integra === false ? t('modificado') : t('sin huella')} |`).join('\n')}\n`;
  try { dl('pediatria_evaluacion.docx', await wordDeMarkdown(md, {titulo: APP_NAME + ' · ' + t('Evaluación del grupo'), subtitulo: new Date().toLocaleDateString(locale()), pie: t('Índice orientativo calculado por el código a partir de las entregas; la nota la decide el profesorado.')})); } catch (e) { toast(e.message, 7000); }
}

$('btnBorrar').onclick = () => { if (!confirm(t('Se borrará todo tu progreso de este navegador. ¿Continuar?'))) return; S = {eventos: [], actual: null, cons: null, consultas: [], sim: null, retoSem: '', retoVer: false, notas: {}, seud: S.seud, esEjemplo: false, orales: {}, oral: null}; guardaYa(); pintaProgreso(); toast(t('Progreso borrado')); };

/* ── 7 · guía docente ── */
function pintaGuia() {
  const h = CURR.horas;
  $('guiaFicha').innerHTML = `<h3>${esc(t('Ficha (texto de la guía)'))}</h3><div class="table-wrap"><table><tbody>
    <tr><th>${esc(t('Asignatura'))}</th><td>${esc(CURR.codigo + ' · ' + CURR.nombre)}</td></tr><tr><th>${esc(t('Titulación'))}</th><td>${esc(CURR.titulacion)} · ${esc(CURR.centro)}</td></tr>
    <tr><th>${esc(t('Curso y semestre'))}</th><td>${CURR.curso} · ${CURR.semestre}</td></tr><tr><th>ECTS</th><td>${esc(dec(CURR.ects))} (${esc(t('teoría'))} ${CURR.ectsTeoria} · ${esc(t('práctica'))} ${esc(dec(CURR.ectsPractica))})</td></tr>
    <tr><th>${esc(t('Profesorado de la guía'))}</th><td>${esc(CURR.profesorado.join(', '))} (${esc(t('responsable'))}: ${esc(CURR.responsable)})</td></tr>
    <tr><th>${esc(t('Carácter e idioma'))}</th><td>${esc(CURR.tipo)} · ${esc(CURR.idioma)}</td></tr><tr><th>${esc(t('Horas del cronograma'))}</th><td>${esc(t('{0} dirigidas · {1} compartidas · {2} autónomas · {3} en total', dec(h.dirigidas), dec(h.compartidas), dec(h.autonomas), dec(h.total)))}</td></tr>
    <tr><th>${esc(t('Evaluación'))}</th><td>${CURR.evaluacion.map(e => `${esc(L(e))}: ${e.peso} %`).join('<br>')}</td></tr><tr><th>${esc(t('Guía validada'))}</th><td>${esc(new Date(CURR.validada).toLocaleDateString(locale()))} · ${esc(CURR.cursoAcademico)}</td></tr></tbody></table></div>`;
  $('guiaRA').innerHTML = `<h3>${esc(t('Unidades y práctica en la app'))}</h3><div class="table-wrap"><table><thead><tr><th>${esc(t('Unidad'))}</th><th>${esc(t('Temas (texto literal de la guía)'))}</th><th>${esc(t('En la app'))}</th></tr></thead><tbody>${CURR.ra.map(r => { const n = BANCO.filter(q => q.ra === r.id).length, cs = CASOS.filter(c => c.ra.includes(r.id)).map(c => L(c.nombre));
    return `<tr><td><b>${r.u}</b> ${esc(L(UNI(r.u)))}</td><td><details><summary>${esc(t('{0} temas', UNI(r.u).teoria.length))}</summary><ul class="fa-ul">${UNI(r.u).teoria.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></td><td>${esc(t('{0} preguntas, {1} orales', n, ORALES.filter(o => o.ra === r.id).length))}<br>${esc(cs.join(', '))}</td></tr>`; }).join('')}</tbody></table></div>`;
  $('guiaObj').innerHTML = `<h3>${esc(t('Objetivos (texto literal) y dónde se practican'))}</h3><div class="table-wrap"><table><thead><tr><th>${esc(t('Objetivo'))}</th><th>${esc(t('Unidades según la guía'))}</th><th>${esc(t('Preguntas'))}</th></tr></thead><tbody>${CURR.objetivos.map(o => `<tr><td><b>${o.id}</b> «${esc(o.lit)}»${LANG !== 'es' ? `<br><small class="muted">${esc(o[LANG])}</small>` : ''}</td><td>${esc(o.u || t('no consta'))}</td><td>${BANCO.filter(q => q.obj === o.id).length}</td></tr>`).join('')}</tbody></table></div>`;
  $('guiaNotas').innerHTML = `<h3>${esc(t('Observaciones sobre la guía, para el profesorado'))}</h3><ul class="fa-ul">${CURR.notas.map(n => `<li>${esc(L(n))} <small class="muted">(${esc(t('pág. {0}', n.p))})</small></li>`).join('')}</ul>`;
}
$('btnProf').onclick = () => go(8);
$('btnGift').onclick = () => dl('pediatria_banco_' + LANG + '.gift.txt', bancoGIFT(LANG), 'text/plain;charset=utf-8');

/* ── arranque ── */
(async () => {
  const p = await cargaEstado(); if (p) S = {...S, ...p};
  if (!S.seud) { S.seud = 'E-' + Math.random().toString(36).slice(2, 8).toUpperCase(); guarda(); }
  S.orales = S.orales || {}; if (S.oral && !ORAL[S.oral.item]) S.oral = null;
  iniciaUI(); if (S.esEjemplo) S.cons = consultaDemo(LANG);
  if (/[?&]profesorado\b/.test(location.search) || location.hash === '#profesorado') go(8);
  try { window.speechSynthesis && speechSynthesis.getVoices(); } catch {}
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardaYa(); });
  go(0);
})();

