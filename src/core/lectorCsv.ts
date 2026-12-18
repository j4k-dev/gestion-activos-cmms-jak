import Papa from 'papaparse';

export interface FilaTrazable {
  _archivo: string;
  _filaOriginal: number;
  [clave: string]: unknown;
}

export interface ObservacionCalidad {
  archivo: string;
  filaOriginal: number;
  campo?: string;
  tipo:
    | 'exclusion_cronologica'
    | 'duplicado_exacto'
    | 'detencion_mayor_duracion'
    | 'dato_ausente'
    | 'fecha_invalida';
  detalle: string;
  calculoAfectado: string;
}

export interface ResultadoLecturaCsv {
  archivo: string;
  originales: FilaTrazable[];
  tratadas: FilaTrazable[];
  excluidasCronologia: FilaTrazable[];
  duplicadosExactos: FilaTrazable[];
  observaciones: ObservacionCalidad[];
}

const CAMPOS_ID_TEXTO = new Set([
  'OT',
  'Aviso',
  'Equipo',
  'OT_simulada',
  'Especialidad',
  'Modo_falla',
  'Modo falla',
  'Modo_escenario',
  'Mes',
  'Fecha',
]);

const CAMPOS_NUMERICOS = new Set([
  'Downtime_h',
  'Costo_total_CLP',
  'Duración_OT_h',
  'Horas_requeridas',
  'Horas_marcha',
  'Horas_indisponibles_en ventana',
  'Tecnicos_simultaneos',
  'Duracion_h',
  'HH_pendientes',
  'Max_tecnicos_simultaneos',
  'Capacidad_neta_HH',
]);

const CAMPOS_FECHA_HISTORIAL = new Set(['Fecha_creación', 'Fecha_inicio', 'Fecha_fin']);
const CAMPOS_FECHA_ADJUNTO = new Set(['Fecha_hora_ocurrencia']);

export function quitarApostrofeInicial(valor: string): string {
  if (valor.startsWith("'")) {
    return valor.slice(1);
  }
  return valor;
}

export function parsearNumeroSeguro(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const limpio = quitarApostrofeInicial(String(raw)).trim();
  if (limpio === '' || limpio.toLowerCase() === 'na' || limpio.toLowerCase() === 'null') {
    return null;
  }
  const normalizado = limpio.replace(/\s+/g, '').replace(',', '.');
  const num = Number(normalizado);
  return Number.isFinite(num) ? num : null;
}

export function parsearFechaHistorial(raw: unknown): Date | null {
  if (raw === null || raw === undefined) return null;
  const texto = quitarApostrofeInicial(String(raw)).trim();
  if (!texto) return null;

  const match = texto.match(/^(\d{2})[-/](\d{2})[-/](\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!match) return null;

  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);
  const hora = Number(match[4] ?? '0');
  const minuto = Number(match[5] ?? '0');
  const segundo = Number(match[6] ?? '0');

  const fecha = new Date(Date.UTC(anio, mes - 1, dia, hora, minuto, segundo));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null;
  }
  return fecha;
}

export function parsearFechaAdjunto(raw: unknown): Date | null {
  if (raw === null || raw === undefined) return null;
  const texto = quitarApostrofeInicial(String(raw)).trim();
  if (!texto) return null;

  if (/^\d{4}-\d{2}$/.test(texto)) {
    const [anio, mes] = texto.split('-').map(Number);
    return new Date(Date.UTC(anio, mes - 1, 1));
  }

  const parsed = new Date(texto);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function firmaNegocioSinMetadatos(fila: FilaTrazable): string {
  const copia: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fila)) {
    if (k === '_archivo' || k === '_filaOriginal') continue;
    copia[k] = v;
  }
  return JSON.stringify(copia);
}

export function leerYControlarCsv(textoCsv: string, nombreArchivo: string): ResultadoLecturaCsv {
  const parsed = Papa.parse<Record<string, string>>(textoCsv, {
    header: true,
    delimiter: ',',
    skipEmptyLines: true,
  });

  const originales: FilaTrazable[] = [];
  const tratadas: FilaTrazable[] = [];
  const excluidasCronologia: FilaTrazable[] = [];
  const duplicadosExactos: FilaTrazable[] = [];
  const observaciones: ObservacionCalidad[] = [];
  const firmasVistas = new Set<string>();

  parsed.data.forEach((rawRow: Record<string, string>, idx: number) => {
    const filaOriginalNum = idx + 2;
    const filaNormalizada: FilaTrazable = {
      _archivo: nombreArchivo,
      _filaOriginal: filaOriginalNum,
    };

    for (const [columna, valorCrudo] of Object.entries(rawRow)) {
      const colLimpia = columna.replace(/^\uFEFF/, '').trim();
      const sinPrefijo = valorCrudo == null ? '' : quitarApostrofeInicial(String(valorCrudo)).trim();

      filaNormalizada[`${colLimpia}_raw`] = valorCrudo ?? null;

      if (CAMPOS_ID_TEXTO.has(colLimpia)) {
        filaNormalizada[colLimpia] = sinPrefijo === '' ? null : sinPrefijo;
      } else if (CAMPOS_NUMERICOS.has(colLimpia)) {
        const num = parsearNumeroSeguro(sinPrefijo);
        filaNormalizada[colLimpia] = num;
        if (sinPrefijo !== '' && num === null) {
          observaciones.push({
            archivo: nombreArchivo,
            filaOriginal: filaOriginalNum,
            campo: colLimpia,
            tipo: 'dato_ausente',
            detalle: `Valor no numérico o vacío conservado como ausencia: "${sinPrefijo}"`,
            calculoAfectado: 'Indicadores, sumas de horas/costos y factibilidad',
          });
        }
      } else if (CAMPOS_FECHA_HISTORIAL.has(colLimpia)) {
        if (sinPrefijo === '') {
          filaNormalizada[colLimpia] = null;
        } else {
          const fecha = parsearFechaHistorial(sinPrefijo);
          filaNormalizada[colLimpia] = fecha;
          if (!fecha) {
            observaciones.push({
              archivo: nombreArchivo,
              filaOriginal: filaOriginalNum,
              campo: colLimpia,
              tipo: 'fecha_invalida',
              detalle: `Fecha de historial inválida o formato inesperado: "${sinPrefijo}"`,
              calculoAfectado: 'Cohorte 2025, cierre y control cronológico',
            });
          }
        }
      } else if (CAMPOS_FECHA_ADJUNTO.has(colLimpia)) {
        if (sinPrefijo === '') {
          filaNormalizada[colLimpia] = null;
        } else {
          const fecha = parsearFechaAdjunto(sinPrefijo);
          filaNormalizada[colLimpia] = fecha;
          if (!fecha) {
            observaciones.push({
              archivo: nombreArchivo,
              filaOriginal: filaOriginalNum,
              campo: colLimpia,
              tipo: 'fecha_invalida',
              detalle: `Fecha o período de adjunto inválido: "${sinPrefijo}"`,
              calculoAfectado: 'Confiabilidad, disponibilidad y planificación',
            });
          }
        }
      } else {
        filaNormalizada[colLimpia] = sinPrefijo === '' ? null : sinPrefijo;
      }
    }

    originales.push(filaNormalizada);

    const firma = firmaNegocioSinMetadatos(filaNormalizada);
    if (firmasVistas.has(firma)) {
      duplicadosExactos.push(filaNormalizada);
      observaciones.push({
        archivo: nombreArchivo,
        filaOriginal: filaOriginalNum,
        tipo: 'duplicado_exacto',
        detalle: 'Fila duplicada exacta detectada por campos de negocio',
        calculoAfectado: 'Conteo de avisos, horas y costos sin duplicar',
      });
      return;
    }
    firmasVistas.add(firma);

    const inicio = filaNormalizada['Fecha_inicio'] as Date | null | undefined;
    const fin = filaNormalizada['Fecha_fin'] as Date | null | undefined;
    if (inicio instanceof Date && fin instanceof Date && fin.getTime() < inicio.getTime()) {
      excluidasCronologia.push(filaNormalizada);
      observaciones.push({
        archivo: nombreArchivo,
        filaOriginal: filaOriginalNum,
        campo: 'Fecha_fin',
        tipo: 'exclusion_cronologica',
        detalle: 'Fecha_fin anterior a Fecha_inicio; fila excluida de base tratada',
        calculoAfectado: 'Base tratada, cohorte e indicadores del historial',
      });
      return;
    }

    const downtime = filaNormalizada['Downtime_h'] as number | null | undefined;
    const duracionOt = filaNormalizada['Duración_OT_h'] as number | null | undefined;
    if (typeof downtime === 'number' && typeof duracionOt === 'number' && downtime > duracionOt) {
      filaNormalizada['_detencionMayorDuracion'] = true;
      observaciones.push({
        archivo: nombreArchivo,
        filaOriginal: filaOriginalNum,
        campo: 'Downtime_h',
        tipo: 'detencion_mayor_duracion',
        detalle: `Downtime_h (${downtime}) mayor que Duración_OT_h (${duracionOt})`,
        calculoAfectado: 'Sensibilidad de detención vs. duración de OT',
      });
    } else {
      filaNormalizada['_detencionMayorDuracion'] = false;
    }

    tratadas.push(filaNormalizada);
  });

  return {
    archivo: nombreArchivo,
    originales,
    tratadas,
    excluidasCronologia,
    duplicadosExactos,
    observaciones,
  };
}
