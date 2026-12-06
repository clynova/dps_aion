// Nombre de un ataque de jefe en las secciones que salen del servidor. Si el glosario tiene descripción (semilla o la del
// grupo, lib/raids/vista.ts → nombres.descripciones), sale al pasar el ratón; en el móvil, en /g/<grupo>/glosario.
type NombresAtaque = { apodos: Record<string, string>; habilidades: Record<string, string>; npcs?: Record<string, string>; descripciones?: Record<string, string> };

export const nombreAtaque = (n: NombresAtaque, id: string) => n.apodos[id] || n.habilidades[id] || n.npcs?.[id] || id;

export default function Ataque({ id, nombres }: { id: string; nombres: NombresAtaque }) {
  const nombre = nombreAtaque(nombres, id);
  const desc = nombres.descripciones?.[id];
  return desc ? <span className="rx-ataque" title={desc}>{nombre}</span> : <>{nombre}</>;
}
