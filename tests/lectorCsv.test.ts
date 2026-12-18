import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { leerYControlarCsv } from '../src/core/lectorCsv';

describe('P01 - Lector y control de calidad de 00_Descarga_CMMS.csv', () => {
  it('lee 1587 filas originales, separa 106 exclusiones cronologicas y deja 1481 tratadas', () => {
    const rutaCsv = path.resolve(process.cwd(), 'public', 'data', '00_Descarga_CMMS.csv');
    const contenido = fs.readFileSync(rutaCsv, 'utf-8');
    const resultado = leerYControlarCsv(contenido, '00_Descarga_CMMS.csv');

    expect(resultado.originales.length).toBe(1587);
    expect(resultado.excluidasCronologia.length).toBe(106);
    expect(resultado.tratadas.length).toBe(1481);
  });
});
