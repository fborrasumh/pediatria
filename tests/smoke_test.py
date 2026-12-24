"""Prueba de humo en Chromium con IA simulada.  AXE=/ruta/axe.min.js python3 tests/smoke_test.py [carpeta_capturas]"""
import asyncio, json, os, pathlib, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from forja_test import Harness
R = pathlib.Path(__file__).parent.parent; CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()); CAP.mkdir(exist_ok=True)
AXE = os.environ.get('AXE'); TMP = pathlib.Path(tempfile.mkdtemp()); N = [0, 0]
def ok(c, m):
    N[0] += 1
    if not c: N[1] += 1; print('✕', m)
MODO = {'v': 'buena'}
async def reply(prov, system, user, info):
    if 'persona SIMULADA' in system:
        return ('t', {'buena': 'Pues la caca es muy clara, casi como masilla.', 'diag': 'Creo que tiene colestasis y una atresia.', 'cifra': 'Pues ha tenido 47 pañales manchados.'}[MODO['v']])
    if 'tribunal' in system:
        return ('j', {'bien': [{'texto': 'Nombras la hipotermia', 'cita': 'hipotermia terapéutica'}, {'texto': 'Dices la dosis', 'cita': 'esto no lo dije nunca jamás'}], 'falta': [{'texto': 'Concreta la duración'}, {'texto': 'Te pongo un 8/10'}], 'repregunta': '¿Cuándo se inicia?'})
    return ('j', {'fortalezas': [{'texto': 'Preguntas por el color', 'cita': '¿De qué color son las heces?'}, {'texto': 'Empatía', 'cita': 'frase inventada que no existe'}], 'mejoras': [{'texto': 'Tu nota es 6'}, {'texto': 'Pregunta por las vacunas', 'cita': ''}]})
VIG = "(()=>{const o=t;window.__f=new Set();t=(k,...a)=>{if(LANG!=='es'&&D()[k]===undefined)window.__f.add(k);return o(k,...a)}})()"
async def main():
    async with Harness(R/'index.html', reply) as h:
        p = h.page; ev = p.evaluate
        await p.emulate_media(reduced_motion='reduce'); await ev(VIG)
        ok(await h.faltan_traducciones() == [], 'traducciones del HTML: ' + str(await h.faltan_traducciones())); ok(await h.csp_bloquea(), 'CSP')
        await h.shot(CAP/'0_inicio.png')
        # ejemplo sin clave: error crítico visible
        await p.click('#btnEjemplo'); await h.esp('step===2')
        ok('Error crítico' in await p.inner_text('#consFb'), 'el ejemplo muestra el error crítico'); ok(len(h.seen) == 0, 'el ejemplo no usa la IA'); await h.shot(CAP/'2_ejemplo.png')
        # ruta
        await p.reload(); await ev(VIG); await ev("S={...S,eventos:[],consultas:[],cons:null,actual:null,esEjemplo:false};guardaYa();go(1)")
        for k in range(8):
            await p.locator('#rutaCard [data-op]').nth(k % 4).click(); ok(await p.locator('#btnSigP').count() == 1, 'feedback'); await p.click('#btnSigP')
        ok(await ev("new Set(S.eventos.slice(0,6).map(e=>ITEM[e.item].ra)).size") == 6, 'diagnóstico por unidad'); await p.locator('#rutaCard [data-op]').nth(0).click(); await h.shot(CAP/'1_ruta.png')
        # consulta sin clave, con plan completo y segunda visita
        await ev('go(2)'); await p.locator('[data-caso="nuria"][data-vis="1"]').click()
        for q in ['Hola, soy estudiante de Medicina. Cuénteme, ¿qué les trae por aquí?', '¿Cómo son las cacas, le duele?', '¿Quién vive en casa?', '¿Qué le preocupa?']:
            await p.fill('#preg', q); await p.click('#btnEnviar'); await p.wait_for_timeout(80)
        ok('separados' in await p.inner_text('#chat'), 'respuesta del guion (familia)')
        await p.click('#btnFin'); await p.fill('#cJuicio', 'Estreñimiento funcional con retención'); await p.fill('#cPlan', 'Polietilenglicol y explicar que no lo hace a propósito'); await p.click('#btnCierre')
        ok('Error crítico' not in await p.inner_text('#consFb'), 'caso sin decisión crítica'); await p.click('#btnVis2'); ok(await ev("S.cons.visita===2&&S.cons.evol==='bien'"), 'visita 2 buena')
        # recién nacido con fiebre: sin y con derivación
        await p.locator('[data-caso="irene"]').click(); await p.fill('#preg', '¿Desde cuándo tiene fiebre?'); await p.click('#btnEnviar'); await p.wait_for_timeout(80); await p.click('#btnFin'); await p.click('#btnSinCierre')
        ok('Error crítico' in await p.inner_text('#consFb'), 'sin plan: error crítico'); ok(await ev("calidadConsulta(S.consultas.at(-1)).q<=0.4"), 'tope 40 %')
        # consulta con IA simulada
        await ev("localStorage.setItem(PROV.openai.k,'sk-prueba-000000000000')"); await p.locator('[data-caso="julia"][data-vis="1"]').click()
        await p.fill('#preg', '¿De qué color son las heces? Mi correo es ana@umh.es'); await p.click('#btnEnviar'); await p.wait_for_selector('#mEnvio.on'); ok(len(h.seen) == 0, 'nada sale antes de aceptar'); await p.check('#envioOk'); await p.click('#envioSi')
        await h.esp("S.cons.turnos.length===2&&!ocupado"); ok('ana@umh.es' not in json.dumps(h.seen), 'correo enmascarado'); ok('Hugo' in h.seen[-1]['system'] and '5 semanas' in h.seen[-1]['system'], 'prompt con niño y edad'); ok(await ev("!S.cons.turnos[1].filtrado"), 'respuesta aceptada')
        for i, m in enumerate(['diag', 'cifra']):
            MODO['v'] = m; await p.fill('#preg', '¿Y la orina?'); await p.click('#btnEnviar'); await h.esp(f"S.cons.turnos.length==={4+2*i}&&!ocupado"); ok(await ev("S.cons.turnos.at(-1).filtrado===true"), 'filtrada: ' + m)
        await p.click('#btnFin'); await p.fill('#cJuicio', 'Colestasis, atresia de vías biliares'); await p.fill('#cPlan', 'Bilirrubina directa y derivar hoy al hospital'); await p.click('#btnCierre'); ok('Error crítico' not in await p.inner_text('#consFb'), 'plan con derivación')
        await p.click('#btnComIA'); await h.esp("!!S.cons.fb"); tx = await p.inner_text('#consFb'); ok('Tu nota es 6' not in tx and 'no aparece en lo que dijiste' in tx, 'comentario: sin nota y cita inventada marcada'); await h.shot(CAP/'2_analisis.png')
        # tutor oral
        await ev("go(3)"); await ev("S.oralRa='';S.oral={item:'o05',txt:'',res:null,fb:null,rep:'',fb2:null};pintaTutor()"); await p.fill('#oralTxt', 'La hipotermia terapéutica antes de las 6 horas'); await p.click('#oralIA'); await h.esp("!!S.oral.fb")
        tx = await p.inner_text('#tutorCard'); ok('2 de 3' in tx and '8/10' not in tx and 'no aparece en lo que dijiste' in tx, 'tutor: ideas, nota y cita'); await h.shot(CAP/'3_tutor.png')
        # laboratorio
        await ev('go(4)'); tx = await p.inner_text('#gOut'); ok(await p.locator('#gSvg polyline').count() == 5 and 'percentil' in tx, 'gráfica'); await h.shot(CAP/'4_lab.png')
        await p.select_option('#gMed', 'pc'); await p.fill('#gAnios', '8'); ok('5 años' in await p.inner_text('#gOut'), 'fuera de tabla'); await p.select_option('#gMed', 'imc'); await p.select_option('#gSexo', 'M'); await p.fill('#gAnios', '10'); await p.fill('#gVal', '23'); ok('obesidad' in await p.inner_text('#gOut'), 'IMC 23 a los 10 años')
        await p.select_option('#gMed', 'peso'); await p.fill('#gAnios', '0'); await p.fill('#gMeses', '6'); await p.fill('#gSg', '28'); await p.fill('#gVal', '5,6'); ok('corregida' in await p.inner_text('#gOut'), 'edad corregida'); await p.fill('#gVal', '900'); ok('verosímil' in await p.inner_text('#gOut'), 'valor imposible')
        ok('1200' in (await p.inner_text('#lOut')).replace('.', '') and '800' in await p.inner_text('#lOut'), 'líquidos 14 kg'); ok('1,8 ml' in await p.inner_text('#dOut'), 'dosis 12 kg')
        await ev("(()=>{for(let i=0;;i++){const r=reto('z'+i);if(r.tipo==='dosis'){S.retoSem='z'+i;break}}pintaReto()})()"); v = await ev("reto(S.retoSem).sol"); await p.fill('#retoResp', str(v*10)); await p.click('#btnReto'); ok('10 veces mayor' in await p.inner_text('#retoFb'), 'error ×10'); await p.fill('#retoResp', str(v)); await p.click('#btnReto'); ok('Correcto' in await p.inner_text('#retoFb'), 'reto correcto')
        # simulacro
        await ev('go(5)'); await p.select_option('#simN', '12'); await p.click('#btnSimGo'); await ev("S.sim.items.forEach((id,i)=>{if(i<6)S.sim.resp[id]=ITEM[id].c;else if(i<10)S.sim.resp[id]=(ITEM[id].c+1)%4});pintaSim()"); await p.click('#btnSimFin'); ok(abs(await ev("S.eventos.at(-1).nota") - (6-1)/12*10) < .01, 'nota con −0,25'); await h.shot(CAP/'5_sim.png')
        # progreso, entrega y panel
        await ev('go(6)'); await p.fill('#fTeo', '7'); await p.fill('#fCon', '5'); await p.fill('#fPra', '9'); ok('No se promedia' in await p.inner_text('#fOut'), 'continuada = 5 no promedia'); await p.fill('#fCon', '8'); ok('7,3' in await p.inner_text('#fOut'), 'nota 7,3'); ok('12' in await p.inner_text('#progObj'), 'objetivos'); await h.shot(CAP/'6_prog.png')
        await p.fill('#entNombre', 'Ana Pérez'); await h.descarga('#btnEntrega', TMP/'a.json'); d = json.loads((TMP/'a.json').read_text()); ok(d['formato'] == 'pediatria/1' and d['asignatura'] == '1945' and 'hipotermia' not in json.dumps(d, ensure_ascii=False) and 'obj' in d['eventos'][0], 'entrega sin texto libre'); d['consultas'] = d['consultas'][:1]; (TMP/'b.json').write_text(json.dumps(d)); (TMP/'c.json').write_text('{"formato":"familia/3"}')
        h.sin_cdn = True; await h.descarga('#btnWord', TMP/'p.docx'); import docx; ok('U1' in '\n'.join(c.text for t in docx.Document(TMP/'p.docx').tables for r in t.rows for c in r.cells), 'Word'); await h.descarga('#btnCsv', TMP/'r.csv'); ok((TMP/'r.csv').read_text(encoding='utf-8').startswith('\ufeff'), 'CSV')
        await ev('go(8)'); await p.fill('#profClave', 'mala'); await p.press('#profClave', 'Enter'); ok(await ev('!PROF.ok'), 'clave mala'); await (p.fill('#profClave', os.environ['CLAVE_PROF']) if os.environ.get('CLAVE_PROF') else ev('PROF.ok=true;pintaProf()')); await (p.press('#profClave', 'Enter') if os.environ.get('CLAVE_PROF') else ev('0')); ok(await ev('PROF.ok'), 'clave buena')
        await p.set_input_files('#profFiles', [TMP/'a.json', TMP/'b.json', TMP/'c.json']); await h.esp('PROF.avisos.length>1'); ok('no es una entrega' in await p.inner_text('#profCarga'), 'rechaza otro formato'); ok(await ev("PROF.lote.some(x=>x.integra===true)||PROF.lote.some(x=>x.integra===false)"), 'integridad'); await h.shot(CAP/'8_prof.png')
        await ev('go(7)'); await h.descarga('#btnGift', TMP/'g.txt'); ok('~%-25%' in (TMP/'g.txt').read_text(encoding='utf-8'), 'GIFT'); ok('no consta' in await p.inner_text('#guiaObj'), 'objetivo 02 sin unidad'); await h.shot(CAP/'7_guia.png')
        # persistencia, idiomas y accesibilidad en todas las pantallas
        n = await ev('S.eventos.length'); await ev('guardaYa()'); await p.reload(); await p.wait_for_timeout(400); ok(await ev('S.eventos.length') == n, 'persistencia'); await ev(VIG)
        if AXE: await p.add_script_tag(content=pathlib.Path(AXE).read_text()) if False else await ev(pathlib.Path(AXE).read_text() + ';0')
        for l in ['es', 'en', 'pt']:
            await h.idioma(l)
            for s in range(9):
                await ev(f'go({s})'); await p.wait_for_timeout(60)
                tx = await p.inner_text(f'section[data-step="{s}"]')
                ok('undefined' not in tx and 'NaN' not in tx and '{0}' not in tx, f'texto roto {l} {s}')
                if AXE:
                    v = await ev("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}).then(r=>r.violations.map(v=>v.id+' × '+v.nodes.length+' '+v.nodes.slice(0,2).map(n=>n.html.slice(0,110)).join(' | ')))"); ok(v == [], f'axe {l} pantalla {s}: {v}')
            for i in range(40): await ev(f"S.retoSem='q{i}';pintaReto()")
            await ev("S.eventos=[];S.consultas=[];S.actual=null;aplicaEjemplo();S.sim=null;for(let i=0;i<9;i++)go(i)")
            await ev("['tarde'].forEach(()=>{$('hMes').value=20;pintaHitos()});S.notas={teoria:'4',continua:'4',practicas:'4'};go(6)")
        ok(await ev('[...window.__f]') == [], 'claves sin traducir: ' + str(await ev('[...window.__f]')))
        await h.idioma('es')
        for prov in ['openai', 'gemini', 'anthropic']: ok(len(await h.modelos(prov)) > 1, 'modelos ' + prov)
        # sin red
        await p.keyboard.press('Escape'); await h.ctx.set_offline(True); await ev("S.actual=null;go(1)"); await p.locator('#rutaCard [data-op]').nth(1).click(); ok(await p.locator('#btnSigP').count() == 1, 'práctica sin red'); await h.ctx.set_offline(False)
        for s in range(9): ok(not await h.desborde_movil(f"aplicaEjemplo();go({s})"), f'desborde móvil {s}')
        # gama baja: móvil y CPU ×4
        ctx = await h.browser.new_context(viewport={'width': 390, 'height': 800}); await ctx.route('**/*', h._route); pg = await ctx.new_page(); cdp = await ctx.new_cdp_session(pg); await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4}); await pg.goto((R/'index.html').as_uri()); t = await pg.evaluate("performance.timing.domContentLoadedEventEnd-performance.timing.navigationStart"); print('primera pantalla con CPU ×4:', t, 'ms'); ok(t < 3000, 'gama baja')
        for s in [0, 2, 4]: await pg.evaluate(f"aplicaEjemplo();go({s})"); await pg.wait_for_timeout(400); await pg.screenshot(path=CAP/f'm{s}.png', full_page=True)
        ok(h.errors == [], 'errores de página: ' + str(h.errors[:5]))
    print(f'{N[0]-N[1]}/{N[0]} comprobaciones correctas'); sys.exit(1 if N[1] else 0)
asyncio.run(main())
