import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ejecutarMotorCmms } from '../src/core/motorCmms';

const NOMBRES_CSV = [
  '00_Descarga_CMMS.csv',
  '01_Maestro_activos.csv',
  '02_Parte_operacion.csv',
  '03_Fallas_confirmadas.csv',
  '04_Cartera_OT.csv',
  '05_Capacidad_semanal.csv',
  '06_Tratamientos.csv',
  '07_Lote_prueba.csv',
];

describe('P03 - Motor CMMS con los 8 CSV originales', () => {
  it('carga los 8 archivos y calcula los totales del historial sin errores', () => {
    const textosPorArchivo: Record<string, string> = {};

    for (const nombre of NOMBRES_CSV) {
      const ruta = path.resolve(process.cwd(), 'public', 'data', nombre);
      textosPorArchivo[nombre] = fs.readFileSync(ruta, 'utf-8');
    }

    const resultado = ejecutarMotorCmms(textosPorArchivo);

    expect(resultado.catalogo.resumenArchivos.length).toBe(8);
    expect(resultado.historial.totalOriginales).toBe(1587);
    expect(resultado.historial.excluidasCronologia).toBe(106);
    expect(resultado.historial.totalTratadas).toBe(1481);
  });
});
