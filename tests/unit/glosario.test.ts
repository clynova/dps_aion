import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { juntarGlosario } from '@/lib/raids/glosario';

const raids = [
  { id: 'r1', npc: 2300001, fecha: '2026-11-01T21:00:00-03:00' },
  { id: 'r2', npc: 2300001, fecha: '2026-11-08T21:00:00-03:00' },
  { id: 'r3', npc: 2300002, fecha: '2026-11-09T21:00:00-03:00' },
];

describe('juntarGlosario', () => {
  const j = juntarGlosario(
    raids,
    [{ raidId: 'r1', habilidad: '1800100', n: 4 }, { raidId: 'r2', habilidad: '1800100', n: 6 }, { raidId: 'r3', habilidad: '1800900', n: 1 }],
    [{ raidId: 'r1', habilidad: '1800105', golpes: 30 }, { raidId: 'r2', habilidad: '1800105', golpes: 12 }],
    [
      { raidId: 'r1', habilidad: '1800105', n: 2, golpeMax: 150000 }, { raidId: 'r2', habilidad: '1800105', n: 1, golpeMax: 210000 },
      { raidId: 'r2', habilidad: '', n: 5, golpeMax: 0 }, // muertes sin habilidad: fuera
      { raidId: 'r9', habilidad: '1800777', n: 9, golpeMax: 1 }, // raid que no se ve: fuera
    ],
  );

  it('separa por jefe y cuenta sus raids', () => {
    expect(j.map((x) => [x.npc, x.raids])).toEqual([[2300001, 2], [2300002, 1]]);
  });

  it('suma casteos, golpes y muertes de todas las raids y guarda el golpe más fuerte', () => {
    const [a, b] = j[0].entradas;
    // primero lo que más mata
    expect(a).toEqual({ id: '1800105', casteos: 0, golpes: 42, muertes: 3, golpeMax: 210000, raids: 2, ultima: '2026-11-08T21:00:00-03:00' });
    expect(b).toMatchObject({ id: '1800100', casteos: 10, golpes: 0, muertes: 0, raids: 2 });
  });

  it('ignora las causas sin habilidad y las raids que quien mira no ve', () => {
    const ids = j.flatMap((x) => x.entradas.map((e) => e.id));
    expect(ids).not.toContain('');
    expect(ids).not.toContain('1800777');
  });
});

describe('semilla del glosario (nombres.json / nombres.en.json)', () => {
  const es = JSON.parse(readFileSync('nombres.json', 'utf8'));
  const en = JSON.parse(readFileSync('nombres.en.json', 'utf8'));

  it('cada descripción está en los dos idiomas', () => {
    expect(Object.keys(es.descripciones).sort()).toEqual(Object.keys(en.descripciones).sort());
    for (const d of [...Object.values(es.descripciones), ...Object.values(en.descripciones)] as string[]) {
      expect(d.length).toBeGreaterThan(20);
      expect(d.length).toBeLessThanOrEqual(500);
    }
  });

  it('los ids que cita una descripción tienen nombre en los dos idiomas', () => {
    for (const s of [es, en]) {
      for (const d of Object.values(s.descripciones) as string[]) {
        for (const id of d.match(/\b\d{6,8}\b/g) ?? []) expect(s.apodos[id] || s.habilidades[id], `${id} en «${d}»`).toBeTruthy();
      }
    }
  });

  it('un ataque con apodo en español lo tiene también en inglés', () => {
    for (const id of Object.keys(es.apodos)) expect(en.apodos[id], id).toBeTruthy();
  });
});
