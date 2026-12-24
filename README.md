# PediatrIA

Sistema de aprendizaje de **Pediatría I** (asignatura 1945, 5.º del Grado en Medicina, Universidad Miguel Hernández de Elche), construido a partir de su guía docente del curso 2026-2027. Aplicación web de un solo fichero, sin servidor.

**Usar la app:** https://fborrasumh.github.io/pediatria/

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25615897.svg)](https://doi.org/10.5281/zenodo.25615897)

**Idiomas:** español (por defecto), inglés y portugués; selector en la barra superior (o `?lang=en` / `?lang=pt` en la URL).

## Qué hace

- **Ruta adaptativa.** 48 preguntas (8 por unidad), cada una vinculada a uno de los 12 objetivos de la guía. Un diagnóstico por unidad y, después, reglas deterministas y explicadas: repasos espaciados, unidad con menos dominio e intercalado. El dominio se estima con un modelo tipo Elo.
- **Consulta con 10 familias simuladas**, por voz o por escrito, presencial o telefónica, con modo ECOE. La anamnesis es pediátrica: informante, periodo perinatal, alimentación, crecimiento y desarrollo, vacunas y contexto familiar. Se cierra con juicio y plan.
- **Error crítico de seguridad.** Seis casos tienen una decisión que no puede faltar. Si falta, la app lo avisa y la calidad de esa consulta no pasa del 40 %.
- **Segunda visita** en dos casos: la evolución la decide el código según lo explorado y acordado.
- **Laboratorio pediátrico.** Percentiles de peso, talla, IMC y perímetro cefálico (OMS), con edad corregida; ventanas de desarrollo motor; líquidos de mantenimiento y déficit; paso de mg/kg a ml, y retos que reconocen los errores típicos (por ejemplo, la dosis 10 veces mayor).
- **Tutor oral** con 18 preguntas cortas: el código comprueba las ideas clave.
- **Simulacro** con la regla de la guía (4 opciones, −0,25 por error) y **calculadora de la nota final** (80/10/10 y sus mínimos).
- **Entrega y panel del profesorado**: JSON con huella, índice orientativo con pesos editables, CSV y Word. Exportación del banco a Moodle (GIFT).

## Qué hace el código y qué hace la IA

El código hace la ruta, la corrección, los cálculos, la detección de temas, los errores críticos y la verificación de citas. La IA es opcional, con la clave de cada persona (OpenAI, Google Gemini o Anthropic Claude): interpreta a la familia y comenta la entrevista o la respuesta oral. **La IA nunca pone notas.**

## Privacidad

Todo se guarda en el navegador (IndexedDB). Antes del primer envío a un proveedor de IA se muestra lo que sale, con correos, DNI/NIE y teléfonos enmascarados. El dictado por voz usa el servicio del navegador (en Chrome y Edge, el audio puede procesarse en servidores de Google o Microsoft). La entrega lleva el nombre que escribe el estudiante, nunca su texto libre. Las familias son ficticias: no deben escribirse datos de pacientes reales.

## Límites

- Contenido clínico pendiente de revisión por el profesorado.
- La detección de temas, del plan y de las ideas clave es por palabras clave: no reconoce formulaciones poco habituales ni detecta negaciones («no hace falta ir al hospital» contaría como hospital).
- En unas dos de cada tres preguntas, la opción correcta es la más larga: es una pista no deseada que conviene corregir en la revisión.
- La clave del profesorado evita entradas accidentales, pero no es seguridad real; la huella detecta un JSON editado, pero no es una firma.
- No incluye imagen clínica (exantemas, radiografías).
- No se ha medido si mejora el aprendizaje. Para publicar resultados hacen falta comité de ética, consentimiento informado y, a ser posible, un diseño preregistrado con grupo de comparación.

## Fuentes de los cálculos

- Crecimiento: tablas LMS de la OMS (patrones de 2006 y referencia de 2007), tomadas de [anthro](https://github.com/WorldHealthOrganization/anthro) y [anthroplus](https://github.com/WorldHealthOrganization/anthroplus).
- Desarrollo motor: WHO Multicentre Growth Reference Study Group (2006), *Acta Paediatrica* Suppl. 450, 86-95.
- Base pedagógica: Dunlosky et al. (2013), https://doi.org/10.1177/1529100612453266

## Pruebas

`node tests/test_logica.js` (lógica pura) y `python3 tests/smoke_test.py` (Chromium con IA simulada; con `AXE=…/axe.min.js`, también accesibilidad). No se ha probado con claves reales ni con usuarios.

## Adaptarla a otra universidad

Cambia `src/curriculum.js`, `src/banco.js`, `src/casos.js` y `src/orales.js`, y ejecuta `python3 build.py`.

## Autoría

- Fernando Borrás Rocher (Universidad Miguel Hernández de Elche) · ORCID [0000-0002-5519-4573](https://orcid.org/0000-0002-5519-4573)
- Ana del Pilar Nso Roca (Universidad Miguel Hernández de Elche) · ORCID [0000-0002-0601-0213](https://orcid.org/0000-0002-0601-0213)
- María Asunción Fuerte Segura (Universidad Miguel Hernández de Elche)
- Caridad Tapia Collados (Universidad Miguel Hernández de Elche)
- Francisco Javier González de Dios (Universidad Miguel Hernández de Elche) · ORCID [0000-0002-1061-4132](https://orcid.org/0000-0002-1061-4132)
- Eva María García Cantó (Universidad Miguel Hernández de Elche) · ORCID [0000-0002-4069-4532](https://orcid.org/0000-0002-4069-4532)
- Francisco José Sánchez Ferrer (Universidad Miguel Hernández de Elche) · ORCID [0000-0003-2984-5165](https://orcid.org/0000-0003-2984-5165)
- María Teresa Pastor Fajardo (Universidad Miguel Hernández de Elche) · ORCID [0000-0001-5991-0752](https://orcid.org/0000-0001-5991-0752)
- José Pastor Rosado (Universidad Miguel Hernández de Elche) · ORCID [0000-0003-0273-7877](https://orcid.org/0000-0003-0273-7877)
- Rosario María Vázquez Gomis (Universidad Miguel Hernández de Elche) · ORCID [0000-0003-3839-5194](https://orcid.org/0000-0003-3839-5194)
- César Gavilán Martín (Universidad Miguel Hernández de Elche) · ORCID [0000-0003-0923-4260](https://orcid.org/0000-0003-0923-4260)
- Pedro Jesús Alcalá Minagorre (Universidad Miguel Hernández de Elche) · ORCID [0000-0003-4737-5638](https://orcid.org/0000-0003-4737-5638)
- María Belén García Avilés (Universidad Miguel Hernández de Elche)
- Patricia Andreo Lillo (Universidad Miguel Hernández de Elche)
- Óscar Manrique Moral (Universidad Miguel Hernández de Elche)
- Francisco Vicente Carratalá Marco (Universidad Miguel Hernández de Elche) · ORCID [0000-0002-2597-9038](https://orcid.org/0000-0002-2597-9038)
- María Jesús Ferrández Berenguer (Universidad Miguel Hernández de Elche)

Construida a partir de la Guía Docente de la asignatura 1945 Pediatría I (curso 2026-2027). Roles (CRediT): Fernando Borrás Rocher, conceptualización y software; profesorado de la asignatura, recursos (guía docente) y validación del contenido (pendiente). Todos los autores aceptan la licencia MIT. El motor deriva de [FamilIA](https://github.com/fborrasumh/familia) y toma ideas de [NefrIA](https://github.com/fborrasumh/nefria).

## Cómo citar

Borrás Rocher, F.; Nso Roca, A. P.; Fuerte Segura, M. A.; Tapia Collados, C.; González de Dios, F. J.; García Cantó, E. M.; Sánchez Ferrer, F. J.; Pastor Fajardo, M. T.; Pastor Rosado, J.; Vázquez Gomis, R. M.; Gavilán Martín, C.; Alcalá Minagorre, P. J.; García Avilés, M. B.; Andreo Lillo, P.; Manrique Moral, Ó.; Carratalá Marco, F. V.; Ferrández Berenguer, M. J. (2026). *PediatrIA* (v1.0.0) [Software]. DOI: [10.5281/zenodo.25615897](https://doi.org/10.5281/zenodo.25615897)

## Licencia

MIT. Véase [LICENSE](LICENSE).
