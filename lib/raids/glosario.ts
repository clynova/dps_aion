// Glosario del grupo (/g/<grupo>/glosario): cada ataque de jefe que ha salido en sus raids, por jefe, con lo que se
// sabe de él (veces que se lanza, golpes, muertes) y su nombre y descripción. Puro: recibe las filas ya leídas de la
// base (lib/raids/vista.ts, glosarioParaVer) y las junta. Los ataques salen de tres sitios: los casteos del jefe, los
// golpes de «Fallos de mecánica» y las causas de muerte (las raids antiguas no traen mecánicas).

export type RaidGlosario = { id: string; npc: number | null; fecha: string };
export type FilaCasteos = { raidId: string; habilidad: string; n: number };
export type FilaGolpes = { raidId: string; habilidad: string; golpes: number };
export type FilaMuertes = { raidId: string; habilidad: string; n: number; golpeMax: number };

export type EntradaGlosario = {
  id: string;
  /** Veces que el jefe lo lanzó (casteos), golpes que dio a jugadores y muertes que causó, en todas las raids. */
  casteos: number; golpes: number; muertes: number;
  /** El golpe más fuerte que mató a alguien (0 si nunca mató). */
  golpeMax: number;
  /** Raids en las que salió y fecha de la última. */
  raids: number; ultima: string;
};
export type JefeGlosario = { npc: number; raids: number; entradas: EntradaGlosario[] };

/** Un id de habilidad de verdad (las causas sin habilidad llegan como cadena vacía). */
const esId = (h: string | null | undefined): h is string => !!h && /^\d{5,9}$/.test(h);

export function juntarGlosario(raids: RaidGlosario[], casteos: FilaCasteos[], golpes: FilaGolpes[], muertes: FilaMuertes[]): JefeGlosario[] {
  const raidDe = new Map(raids.filter((r) => r.npc !== null).map((r) => [r.id, r]));
  const jefes = new Map<number, Map<string, EntradaGlosario & { _raids: Set<string> }>>();
  const entrada = (raidId: string, id: string) => {
    const r = raidDe.get(raidId);
    if (!r || !esId(id)) return null;
    let porId = jefes.get(r.npc!);
    if (!porId) jefes.set(r.npc!, (porId = new Map()));
    let e = porId.get(id);
    if (!e) porId.set(id, (e = { id, casteos: 0, golpes: 0, muertes: 0, golpeMax: 0, raids: 0, ultima: r.fecha, _raids: new Set() }));
    e._raids.add(raidId);
    if (r.fecha > e.ultima) e.ultima = r.fecha;
    return e;
  };
  for (const c of casteos) { const e = entrada(c.raidId, c.habilidad); if (e) e.casteos += c.n; }
  for (const g of golpes) { const e = entrada(g.raidId, g.habilidad); if (e) e.golpes += g.golpes; }
  for (const m of muertes) {
    const e = entrada(m.raidId, m.habilidad);
    if (e) { e.muertes += m.n; e.golpeMax = Math.max(e.golpeMax, m.golpeMax); }
  }
  const raidsPorJefe = new Map<number, number>();
  for (const r of raidDe.values()) raidsPorJefe.set(r.npc!, (raidsPorJefe.get(r.npc!) ?? 0) + 1);
  return [...jefes].map(([npc, porId]) => ({
    npc, raids: raidsPorJefe.get(npc) ?? 0,
    // Primero lo que más mata; después lo que más golpea y lo que más se lanza
    entradas: [...porId.values()].map(({ _raids, ...e }) => ({ ...e, raids: _raids.size }))
      .sort((a, b) => b.muertes - a.muertes || b.golpes - a.golpes || b.casteos - a.casteos || a.id.localeCompare(b.id)),
  })).sort((a, b) => b.raids - a.raids || a.npc - b.npc);
}

/** Límites de lo que un grupo puede escribir en su glosario. */
export const MAX_APODO = 80;
export const MAX_DESCRIPCION = 500;
