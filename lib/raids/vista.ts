// Datos de las páginas de lectura (raid, grupo, perfil) con los permisos aplicados (lib/permisos.ts).
// Devuelven lo mismo que leían los scripts de la web estática (data.json, analisis.json, nombres.json, index.json),
// para que los módulos de lib/legado pinten exactamente lo mismo.
import 'server-only';
import { and, desc, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db/client';
import * as t from '@/lib/db/schema';
import { construirPerfiles } from '@/lib/perfil/construir';
import { apareceEnListados, puedeVerRaid, type Rol, type Visibilidad } from '@/lib/permisos';
import { conModo } from '@/lib/guia/contenido';
import { traductor, type Clave, type Idioma } from '@/lib/i18n';
import type { Toxico } from '@/lib/ingest/toxico';
import { especializacionesDePerfil } from './especializaciones';
import { juntarGlosario } from './glosario';
import { reconstruirRaid } from './reconstruir';

export type Nombres = {
  apodos: Record<string, string>; habilidades: Record<string, string>; npcs: Record<string, string>; iconos: Record<string, string>;
  /** Glosario: qué hace cada ataque (semilla global y, encima, lo que escriba el grupo). */
  descripciones: Record<string, string>;
};

/** Nombres para las páginas: los de nombresPara con el modo de cada jefe de una raid con varios modos («Ludra de la eternidad (Difícil)»). */
export async function nombresParaVer(idioma: Idioma, grupoId: string | null = null): Promise<Nombres> {
  const tr = traductor(idioma);
  return conModo(await nombresPara(idioma, grupoId), idioma, (m) => tr(`guias.modo.${m}` as Clave));
}

/** Como nombres.json / nombres.en.json: el idioma pedido y, si falta un nombre, el español. Apodos: los globales y los del grupo encima. */
export async function nombresPara(idioma: Idioma, grupoId: string | null = null): Promise<Nombres> {
  const [filas, apodos] = await Promise.all([
    db.select().from(t.nombres).where(inArray(t.nombres.idioma, idioma === 'es' ? ['es'] : ['es', idioma])),
    db.select().from(t.apodos).where(and(inArray(t.apodos.idioma, idioma === 'es' ? ['es'] : ['es', idioma]),
      grupoId ? or(isNull(t.apodos.grupoId), eq(t.apodos.grupoId, grupoId)) : isNull(t.apodos.grupoId))),
  ]);
  const N: Nombres = { apodos: {}, habilidades: {}, npcs: {}, iconos: {}, descripciones: {} };
  // primero el español y después el idioma pedido, que lo pisa
  for (const f of filas.sort((a, b) => (a.idioma === 'es' ? -1 : 1) - (b.idioma === 'es' ? -1 : 1))) {
    (f.tipo === 'npc' ? N.npcs : N.habilidades)[String(f.id)] = f.nombre;
    if (f.icono) N.iconos[String(f.id)] = f.icono;
  }
  // De menos a más peso (el idioma pedido gana al español; el grupo, a la semilla): cada campo se queda con el último no vacío
  const peso = (a: typeof apodos[number]) => (a.idioma === idioma ? 2 : 0) + (a.grupoId ? 1 : 0);
  for (const a of apodos.sort((x, y) => peso(x) - peso(y))) {
    if (a.apodo) N.apodos[String(a.refId)] = a.apodo;
    if (a.descripcion) N.descripciones[String(a.refId)] = a.descripcion;
  }
  // Una descripción puede citar otros ataques por su id («unos 5 s después de 1803310»): salen con su nombre
  const [abre, cierra] = idioma === 'es' ? ['«', '»'] : ['“', '”'];
  for (const [id, d] of Object.entries(N.descripciones)) {
    N.descripciones[id] = d.replace(/\b\d{6,8}\b/g, (x) => { const n = N.apodos[x] || N.habilidades[x]; return n ? abre + n + cierra : x; });
  }
  return N;
}

/** Análisis de la raid como lo cargaba raid.js: el del idioma; si no hay, el español (soloEs) o «pendiente». */
async function analisisPara(raidId: string, idioma: Idioma) {
  const filas = await db.select().from(t.analisis).where(eq(t.analisis.raidId, raidId));
  const de = (i: Idioma) => filas.find((f) => f.idioma === i)?.contenido as Record<string, unknown> | undefined;
  const propio = de(idioma);
  if (propio) return { analisis: propio, soloEs: false };
  const es = de('es');
  if (es && idioma !== 'es') return { analisis: es, soloEs: !es.pendiente };
  return { analisis: es ?? { pendiente: true }, soloEs: false };
}

/** Una raid para su página, o null si no existe o quien mira no puede verla (privada y no es miembro). */
export async function raidParaVer(slugGrupo: string, slugRaid: string, rolDe: (grupoId: string) => Promise<Rol | null>, idioma: Idioma) {
  const [fila] = await db.select({ raid: t.raids, grupo: t.grupos }).from(t.raids).innerJoin(t.grupos, eq(t.grupos.id, t.raids.grupoId))
    .where(and(eq(t.grupos.slug, slugGrupo), eq(t.raids.slug, slugRaid))).limit(1);
  if (!fila) return null;
  const rol = await rolDe(fila.grupo.id);
  if (!puedeVerRaid(fila.raid.visibilidad, rol)) return null;
  const [datos, a, nombres, anterior, toxico] = await Promise.all([
    reconstruirRaid(fila.raid.id), analisisPara(fila.raid.id, idioma), nombresParaVer(idioma, fila.grupo.id),
    raidAnterior(fila.raid, idioma, (v) => apareceEnListados(v, fila.grupo.visible, rol)),
    fila.grupo.toxico ? toxicoPara(fila.raid.id, idioma) : null,
  ]);
  return { grupo: fila.grupo, raid: fila.raid, rol, datos: datos!, ...a, nombres, anterior, toxico };
}

/**
 * La pestaña «Sin filtro» (solo si el grupo la tiene activa): la del idioma o, si no hay, la española (soloEs);
 * `contenido` null = todavía no se ha hecho.
 */
async function toxicoPara(raidId: string, idioma: Idioma): Promise<{ contenido: Toxico | null; soloEs: boolean; actualizado: string | null }> {
  const filas = await db.select().from(t.analisisToxico).where(eq(t.analisisToxico.raidId, raidId));
  const de = (i: Idioma) => filas.find((f) => f.idioma === i)?.contenido as Toxico | undefined;
  const propio = de(idioma), es = de('es');
  // La fecha de la española: el botón «Rehacer» espera a que cambie
  const fecha = filas.find((f) => f.idioma === 'es')?.actualizado;
  const actualizado = fecha ? new Date(fecha).toISOString() : null;
  return propio ? { contenido: propio, soloEs: false, actualizado } : { contenido: es ?? null, soloEs: !!es && idioma !== 'es', actualizado };
}

/**
 * La raid anterior del mismo jefe en el mismo grupo, con su análisis (para el seguimiento de recomendaciones). En la
 * página solo vale una que quien mira vería en los listados: una raid «con enlace» no se descubre desde otra.
 */
export async function raidAnterior(raid: Pick<typeof t.raids.$inferSelect, 'grupoId' | 'npcJefe' | 'fecha'>, idioma: Idioma, visible: (v: Visibilidad) => boolean = () => true) {
  const filas = await db.select({ id: t.raids.id, slug: t.raids.slug, visibilidad: t.raids.visibilidad }).from(t.raids)
    .where(and(eq(t.raids.grupoId, raid.grupoId), eq(t.raids.npcJefe, raid.npcJefe), lt(t.raids.fecha, raid.fecha))).orderBy(desc(t.raids.fecha)).limit(20);
  const f = filas.find((r) => visible(r.visibilidad));
  if (!f) return null;
  const [datos, a] = await Promise.all([reconstruirRaid(f.id), analisisPara(f.id, idioma)]);
  return datos ? { slug: f.slug, datos, analisis: a.analisis } : null;
}

/** Raids que aparecen en la página del grupo: todas si es miembro; si no, solo las públicas (las «con enlace» no se listan). */
async function raidsListables(grupoId: string, rol: Rol | null, grupoVisible: boolean) {
  const filas = await db.select().from(t.raids).where(eq(t.raids.grupoId, grupoId)).orderBy(desc(t.raids.fecha));
  return filas.filter((r) => apareceEnListados(r.visibilidad, grupoVisible, rol));
}

/** Lo que mostraba la portada de la web estática, para un grupo: índice de raids (raids/index.json) y de jugadores. */
export async function grupoParaVer(grupo: typeof t.grupos.$inferSelect, rol: Rol | null, idioma: Idioma) {
  const raids = await raidsListables(grupo.id, rol, grupo.visible);
  const ids = raids.map((r) => r.id);
  const [otros, conAnalisis, nombres, datos] = await Promise.all([
    ids.length ? db.select().from(t.raidOtros).where(inArray(t.raidOtros.raidId, ids)) : [],
    ids.length ? db.select({ raidId: t.analisis.raidId, contenido: t.analisis.contenido }).from(t.analisis).where(and(inArray(t.analisis.raidId, ids), eq(t.analisis.idioma, 'es'))) : [],
    nombresParaVer(idioma, grupo.id),
    Promise.all(ids.map((id) => reconstruirRaid(id))),
  ]);
  const analizada = new Set(conAnalisis.filter((a) => !(a.contenido as { pendiente?: boolean }).pendiente).map((a) => a.raidId));
  const indiceRaids = raids.map((r) => ({
    slug: r.slug, fecha: (r.meta as { fecha: string }).fecha, jefe: r.jefe, npc: r.npcJefe, mazmorra: r.mazmorra,
    intentos: r.intentos, matado: r.matado, mejor_pct: r.mejorPct, muertes: r.muertesGrupo, dps_grupo_medio: r.dpsGrupoMedio,
    otros: otros.filter((o) => o.raidId === r.id).sort((a, b) => a.orden - b.orden).map((o) => ({ npc: o.npc, jefe: o.jefe, matado: o.matado })),
    analizado: analizada.has(r.id),
  }));
  const conPerfil = await slugsConPerfil(grupo.id);
  const { indice } = construirPerfiles(datos.filter(Boolean), conPerfil);
  return { raids: indiceRaids, jugadores: indice, nombres };
}

/**
 * Las raids de un grupo contra un jefe, para su página (lib/raids/jefe.ts), con los mismos permisos que la página del
 * grupo: todas si es miembro; si no, solo las públicas. null si no hay ninguna que quien mira pueda ver.
 */
export async function jefeParaVer(grupo: typeof t.grupos.$inferSelect, rol: Rol | null, npc: number, idioma: Idioma) {
  const raids = (await raidsListables(grupo.id, rol, grupo.visible)).filter((r) => r.npcJefe === npc);
  if (!raids.length) return null;
  const [datos, nombres] = await Promise.all([Promise.all(raids.map((r) => reconstruirRaid(r.id))), nombresParaVer(idioma, grupo.id)]);
  const lista = raids.flatMap((r, k) => (datos[k] ? [{ slug: r.slug, fecha: (r.meta as { fecha: string }).fecha, datos: datos[k] }] : []));
  return { jefe: nombres.npcs[String(npc)] ?? raids[0].jefe ?? String(npc), raids: lista, nombres };
}

/**
 * Glosario del grupo: los ataques de jefe de las raids que quien mira ve en la página del grupo (lib/raids/glosario.ts),
 * los nombres para pintarlos y, para el formulario de edición, lo que el grupo ha escrito (`propios`) y lo que habría sin
 * ello (`porDefecto`, la semilla global), en los dos idiomas. null si no hay ninguna raid visible.
 */
export async function glosarioParaVer(grupo: typeof t.grupos.$inferSelect, rol: Rol | null, idioma: Idioma) {
  const raids = await raidsListables(grupo.id, rol, grupo.visible);
  if (!raids.length) return null;
  const ids = raids.map((r) => r.id);
  const [casteos, golpes, muertes, nombres, filas] = await Promise.all([
    db.select({ raidId: t.casteosJefe.raidId, habilidad: t.casteosJefe.habilidad, n: sql<number>`count(*)::int` })
      .from(t.casteosJefe).where(inArray(t.casteosJefe.raidId, ids)).groupBy(t.casteosJefe.raidId, t.casteosJefe.habilidad),
    // golpes_hab se repite en la fila de cada jugador: el mismo número para todos
    db.select({ raidId: t.mecanicas.raidId, habilidad: t.mecanicas.habilidad, golpes: sql<number>`max(${t.mecanicas.golpesHab})::int` })
      .from(t.mecanicas).where(inArray(t.mecanicas.raidId, ids)).groupBy(t.mecanicas.raidId, t.mecanicas.habilidad),
    db.select({ raidId: t.muertes.raidId, habilidad: sql<string>`coalesce(${t.muertes.habilidad}, '')`, n: sql<number>`count(*)::int`, golpeMax: sql<number>`coalesce(max(${t.muertes.golpeMax}), 0)::float8` })
      .from(t.muertes).where(inArray(t.muertes.raidId, ids)).groupBy(t.muertes.raidId, t.muertes.habilidad),
    nombresParaVer(idioma, grupo.id),
    db.select().from(t.apodos).where(and(eq(t.apodos.tipo, 'habilidad'), or(isNull(t.apodos.grupoId), eq(t.apodos.grupoId, grupo.id)))),
  ]);
  const jefes = juntarGlosario(raids.map((r) => ({ id: r.id, npc: r.npcJefe, fecha: (r.meta as { fecha: string }).fecha })), casteos, golpes, muertes);
  type Texto = { apodo: string; descripcion: string };
  const vacio = (): Record<Idioma, Texto> => ({ es: { apodo: '', descripcion: '' }, en: { apodo: '', descripcion: '' } });
  const propios: Record<string, Record<Idioma, Texto>> = {}, porDefecto: Record<string, Record<Idioma, Texto>> = {};
  for (const f of filas) {
    const destino = f.grupoId ? propios : porDefecto;
    const x = (destino[String(f.refId)] ??= vacio())[f.idioma];
    x.apodo = f.apodo ?? ''; x.descripcion = f.descripcion ?? '';
  }
  return { jefes, nombres, propios, porDefecto };
}

async function slugsConPerfil(grupoId: string | null) {
  const filas = await db.selectDistinct({ slug: t.jugadores.slug }).from(t.perfilTexto).innerJoin(t.jugadores, eq(t.jugadores.id, t.perfilTexto.jugadorId))
    .where(and(eq(t.perfilTexto.idioma, 'es'), grupoId ? eq(t.perfilTexto.grupoId, grupoId) : sql`true`));
  return new Set(filas.map((f) => f.slug));
}

/**
 * Perfil de un jugador con las raids que quien mira puede ver en listados (públicas de grupos visibles y todas las de
 * sus grupos). El índice para comparar equipo (GS) se calcula sobre ese mismo conjunto, como hacía la web estática.
 */
export async function perfilParaVer(slugJugador: string, gruposDelUsuario: Map<string, Rol>, idioma: Idioma) {
  const [jug] = await db.select().from(t.jugadores).where(eq(t.jugadores.slug, slugJugador)).limit(1);
  if (!jug) return null;
  const todas = await db.select({ id: t.raids.id, slug: t.raids.slug, visibilidad: t.raids.visibilidad, grupoId: t.raids.grupoId, grupoSlug: t.grupos.slug, grupoVisible: t.grupos.visible })
    .from(t.raids).innerJoin(t.grupos, eq(t.grupos.id, t.raids.grupoId));
  const visibles = todas.filter((r) => apareceEnListados(r.visibilidad, r.grupoVisible, gruposDelUsuario.get(r.grupoId) ?? null));
  const suyas = new Set((await db.select({ raidId: t.raidJugador.raidId }).from(t.raidJugador).where(eq(t.raidJugador.jugadorId, jug.id))).map((r) => r.raidId));
  if (!visibles.some((r) => suyas.has(r.id))) return null;
  const crudos = await Promise.all(visibles.map((r) => reconstruirRaid(r.id)));
  const datos = crudos.filter(Boolean);
  const gruposVisibles = [...new Set(visibles.map((r) => r.grupoId))];
  const [nombres, conPerfil, textos] = await Promise.all([
    nombresParaVer(idioma, gruposVisibles.length === 1 ? gruposVisibles[0] : null),
    slugsConPerfil(null),
    db.select().from(t.perfilTexto).where(and(eq(t.perfilTexto.jugadorId, jug.id), inArray(t.perfilTexto.grupoId, gruposVisibles.length ? gruposVisibles : ['00000000-0000-0000-0000-000000000000'])))
      .orderBy(desc(t.perfilTexto.actualizado)),
  ]);
  const { perfiles, indice } = construirPerfiles(datos, conPerfil);
  const perfil = perfiles[jug.nombre];
  if (!perfil) return null;
  const perfilClaude = (textos.find((x) => x.idioma === idioma) ?? textos.find((x) => x.idioma === 'es'))?.contenido ?? null;
  const grupoDeRaid = Object.fromEntries(visibles.map((r) => [r.slug, r.grupoSlug]));
  // Sus especializaciones frente a las de los demás de su clase en esas mismas raids (lib/raids/especializaciones.ts)
  const especializaciones = especializacionesDePerfil(visibles.flatMap((r, k) => (crudos[k] ? [{ slug: r.slug, fecha: (crudos[k].meta as { fecha: string }).fecha, datos: crudos[k] }] : [])), jug.nombre);
  return { jugador: jug, datos: { ...perfil, actualizado: new Date().toISOString() }, perfilClaude, nombres, indice, grupoDeRaid, especializaciones };
}
