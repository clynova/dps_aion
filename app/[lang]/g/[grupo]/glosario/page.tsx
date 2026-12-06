// Glosario de ataques del grupo: cada ataque de jefe de sus raids con su nombre, qué hace y cuánto ha dolido
// (lib/raids/glosario.ts). Mismos permisos que la página del grupo; admin o más puede editar nombre y descripción.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import BarraSuperior from '@/components/BarraSuperior';
import Glosario from '@/components/grupo/Glosario';
import { usuarioActual } from '@/lib/auth/sesion';
import { grupoParaVer } from '@/lib/db/grupos';
import { textosError } from '@/lib/i18n/errores';
import { textos } from '@/lib/i18n/servidor';
import { puede } from '@/lib/permisos';
import { glosarioParaVer } from '@/lib/raids/vista';

type Props = PageProps<'/[lang]/g/[grupo]/glosario'>;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await textos();
  return { title: t('glosario.titulo') };
}

export default async function Pagina({ params }: Props) {
  const { t } = await textos();
  return (
    <Suspense fallback={<main className="rx"><header className="rx-head"><BarraSuperior /><p className="rx-eyebrow">{t('raid.loading')}</p></header></main>}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: Props['params'] }) {
  const [{ grupo: slug }, { t, idioma }, u] = await Promise.all([params, textos(), usuarioActual()]);
  const g = await grupoParaVer(slug, u?.id ?? null);
  if (!g) notFound();
  const datos = await glosarioParaVer(g.grupo, g.rol, idioma);
  return (
    <Glosario t={t} idioma={idioma} grupo={{ slug, nombre: g.grupo.nombre }} datos={datos}
      editable={puede(g.rol, 'ajustes')} errores={textosError(t)} />
  );
}
