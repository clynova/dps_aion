// Glosario de ataques de un grupo (app/[lang]/g/[grupo]/glosario): por jefe, cada ataque de sus raids con su nombre,
// qué hace y sus cifras (lib/raids/glosario.ts). Sale del servidor; el formulario de edición (admin o más) es el
// <Formulario> de siempre, con la acción accionGlosario. Cada ataque tiene el ancla #a-<id>.
import Link from 'next/link';
import BarraSuperior from '@/components/BarraSuperior';
import Formulario from '@/components/Formulario';
import EnlaceGuia from '@/components/guia/EnlaceGuia';
import { accionGlosario } from '@/lib/acciones/grupos';
import { localeDe, rutaEn, type Idioma, type Traductor } from '@/lib/i18n';
import { MAX_APODO, MAX_DESCRIPCION, type EntradaGlosario } from '@/lib/raids/glosario';
import type { glosarioParaVer } from '@/lib/raids/vista';

type Datos = Awaited<ReturnType<typeof glosarioParaVer>>;
type Props = {
  t: Traductor; idioma: Idioma; grupo: { slug: string; nombre: string }; datos: Datos;
  editable: boolean; errores: Record<string, string>;
};

/** «Ataque 1803060» / «Attack 1803060»: el juego no le da nombre, no vale la pena enseñarlo como «nombre del juego». */
const generico = (nombre: string) => /^(Ataque|Attack) \d+$/.test(nombre);

export default function Glosario({ t, idioma, grupo, datos, editable, errores }: Props) {
  const n0 = new Intl.NumberFormat(localeDe(idioma), { maximumFractionDigits: 0 });
  const cabecera = (
    <header className="rx-head">
      <BarraSuperior><Link className="rx-back" href={rutaEn(idioma, `/g/${grupo.slug}`)}>{t('glosario.volver', { g: grupo.nombre })}</Link></BarraSuperior>
      <p className="rx-eyebrow">{t('glosario.eyebrow')}</p>
      <h1 className="rx-title">{t('glosario.titulo')}</h1>
      <p className="rx-lede">{t('glosario.lede', { g: grupo.nombre })}</p>
    </header>
  );
  if (!datos) return <main className="rx">{cabecera}<p className="rx-note">{t('glosario.vacio')}</p></main>;
  const { jefes, nombres, propios, porDefecto } = datos;
  const nombreDe = (id: string) => nombres.apodos[id] || nombres.habilidades[id] || id;

  const cifras = (e: EntradaGlosario, raidsJefe: number) => [
    e.muertes ? t(e.muertes === 1 ? 'glosario.muerte1' : 'glosario.muertes', { n: n0.format(e.muertes) }) : null,
    e.golpes ? t('glosario.golpes', { n: n0.format(e.golpes) }) : null,
    e.casteos ? t('glosario.casteos', { n: n0.format(e.casteos) }) : null,
    e.golpeMax ? t('glosario.golpeMax', { n: n0.format(e.golpeMax) }) : null,
    t('glosario.raids', { n: e.raids, de: raidsJefe }),
  ].filter(Boolean).join(' · ');

  const formulario = (id: string) => {
    const p = propios[id], d = porDefecto[id];
    const juego = nombres.habilidades[id] ?? '';
    const campo = (nombre: string, etiqueta: string, valor: string, defecto: string, largo: boolean) => (
      <div className="cx-campo">
        <label htmlFor={`g-${id}-${nombre}`}>{etiqueta}</label>
        {largo
          ? <textarea id={`g-${id}-${nombre}`} name={nombre} className="cx-input" rows={3} maxLength={MAX_DESCRIPCION} defaultValue={valor} placeholder={defecto} />
          : <input id={`g-${id}-${nombre}`} name={nombre} className="cx-input" maxLength={MAX_APODO} defaultValue={valor} placeholder={defecto} />}
      </div>
    );
    return (
      <details className="gl-editar">
        <summary>{t('glosario.editar')}</summary>
        <Formulario accion={accionGlosario} campos={{ lang: idioma, grupo: grupo.slug, id }} textos={errores} guardado={t('comun.guardado')}>
          {campo('apodo_es', t('glosario.f.apodoEs'), p?.es.apodo ?? '', d?.es.apodo || (idioma === 'es' ? juego : ''), false)}
          {campo('desc_es', t('glosario.f.descEs'), p?.es.descripcion ?? '', d?.es.descripcion ?? '', true)}
          {campo('apodo_en', t('glosario.f.apodoEn'), p?.en.apodo ?? '', d?.en.apodo || (idioma === 'en' ? juego : ''), false)}
          {campo('desc_en', t('glosario.f.descEn'), p?.en.descripcion ?? '', d?.en.descripcion ?? '', true)}
          <p className="rx-note">{t('glosario.f.nota')}</p>
          <div><button type="submit" className="cx-boton cx-boton-sec">{t('comun.guardar')}</button></div>
        </Formulario>
      </details>
    );
  };

  return (
    <main className="rx">
      {cabecera}
      <p className="rx-note">{t('glosario.nota')}</p>
      {editable ? <p className="rx-note">{t('glosario.editable')}</p> : null}
      {jefes.length > 1 ? (
        <nav className="gl-ir" aria-label={t('glosario.ir')}>
          <span>{t('glosario.ir')}</span>
          {jefes.map((j) => <a key={j.npc} className="rx-pill" href={`#j-${j.npc}`}>{nombres.npcs[String(j.npc)] ?? j.npc}</a>)}
        </nav>
      ) : null}
      {jefes.map((j) => (
        <section key={j.npc} className="rx-section" id={`j-${j.npc}`}>
          <h2 className="rx-h2">{nombres.npcs[String(j.npc)] ?? j.npc}</h2>
          <p className="rx-note">{t(j.raids === 1 ? 'glosario.jefe.raids1' : 'glosario.jefe.raidsN', { r: j.raids, n: j.entradas.length })}</p>
          <ul className="gl-lista">
            {j.entradas.map((e) => {
              const juego = nombres.habilidades[e.id];
              const nombre = nombreDe(e.id);
              const desc = nombres.descripciones[e.id];
              return (
                <li key={e.id} id={`a-${e.id}`} className="gl-ataque">
                  <h3 className="gl-nombre">
                    {nombre}
                    {propios[e.id] ? <span className="rx-pill">{t('glosario.propio')}</span> : null}
                    <EnlaceGuia t={t} idioma={idioma} ataque={e.id} />
                  </h3>
                  <p className="gl-meta">
                    {juego && juego !== nombre && !generico(juego) ? <>{t('glosario.juego', { n: juego })} · </> : null}
                    {t('glosario.id', { id: e.id })}
                  </p>
                  <p className={desc ? 'gl-desc' : 'gl-desc rx-note'}>{desc || t('glosario.sinDescripcion')}</p>
                  <p className="gl-cifras">{cifras(e, j.raids)}</p>
                  {editable ? formulario(e.id) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
