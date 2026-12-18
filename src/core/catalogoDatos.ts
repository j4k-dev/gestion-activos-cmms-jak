import { leerYControlarCsv, ObservacionCalidad, ResultadoLecturaCsv } from './lectorCsv';

export interface DefinicionCampo {
  nombre: string;
  tipoInferido: 'texto_id' | 'numero' | 'fecha_historial' | 'fecha_adjunto' | 'texto';
  valoresNulos: number;
  ejemploNoVacio: string | null;
}

export interface ResumenArchivoCatalogo {
  archivo: string;
  rol: string;
  filasOriginales: number;
  filasTratadas: number;
  excluidasCronologia: number;
  duplicadosExactos: number;
  totalObservaciones: number;
  campos: DefinicionCampo[];
}

export interface CatalogoYCalidad {
  archivos: Record<string, ResultadoLecturaCsv>;
  resumenArchivos: ResumenArchivoCatalogo[];
  relaciones: string[];
  observacionesConsolidada: ObservacionCalidad[];
  juicioTecnicoRequerido: string[];
}

const ROLES_ARCHIVO: Record<string, string> = {
  '00_Descarga_CMMS.csv': 'Historial de avisos, OTs, fechas, detención (Downtime_h) y costos',
  '01_Maestro_activos.csv': 'Maestro de equipos y jerarquía de activos',
  '02_Parte_operacion.csv': 'Parte operacional: horas de marcha e indisponibilidad en ventana',
  '03_Fallas_confirmadas.csv': 'Fallas confirmadas, modos de falla y ocurrencias',
  '04_Cartera_OT.csv': 'Cartera de OTs pendientes, HH requeridas/pendientes y técnicos',
  '05_Capacidad_semanal.csv': 'Capacidad semanal neta en HH y máximo de técnicos simultáneos',
  '06_Tratamientos.csv': 'Reglas y tratamientos recomendados por modo de falla o escenario',
  '07_Lote_prueba.csv': 'Lote de prueba para simulación y validación',
};

export function construirCatalogoYCalidad(
  textosPorArchivo: Record<string, string>
): CatalogoYCalidad {
  const archivos: Record<string, ResultadoLecturaCsv> = {};
  const resumenArchivos: ResumenArchivoCatalogo[] = [];
  const observacionesConsolidada: ObservacionCalidad[] = [];

  for (const [nombreArchivo, textoCsv] of Object.entries(textosPorArchivo)) {
    const resultado = leerYControlarCsv(textoCsv, nombreArchivo);
    archivos[nombreArchivo] = resultado;
    observacionesConsolidada.push(...resultado.observaciones);

    const nombresColumnas = new Set<string>();
    for (const fila of resultado.originales) {
      for (const clave of Object.keys(fila)) {
        if (
          clave.startsWith('_') ||
          clave.endsWith('_raw') ||
          clave === '_detencionMayorDuracion'
        ) {
          continue;
        }
        nombresColumnas.add(clave);
      }
    }

    const campos: DefinicionCampo[] = Array.from(nombresColumnas).map((col) => {
      let valoresNulos = 0;
      let ejemploNoVacio: string | null = null;
      let tipoInferido: DefinicionCampo['tipoInferido'] = 'texto';

      for (const fila of resultado.originales) {
        const val = fila[col];
        if (val === null || val === undefined || val === '') {
          valoresNulos += 1;
        } else {
          if (ejemploNoVacio === null) {
            ejemploNoVacio = val instanceof Date ? val.toISOString() : String(val);
          }
          if (val instanceof Date) {
            tipoInferido = col === 'Fecha_hora_ocurrencia' ? 'fecha_adjunto' : 'fecha_historial';
          } else if (typeof val === 'number') {
            tipoInferido = 'numero';
          } else if (['OT', 'Aviso', 'Equipo', 'OT_simulada'].includes(col)) {
            tipoInferido = 'texto_id';
          }
        }
      }

      return {
        nombre: col,
        tipoInferido,
        valoresNulos,
        ejemploNoVacio,
      };
    });

    resumenArchivos.push({
      archivo: nombreArchivo,
      rol: ROLES_ARCHIVO[nombreArchivo] ?? 'Archivo CSV cargado',
      filasOriginales: resultado.originales.length,
      filasTratadas: resultado.tratadas.length,
      excluidasCronologia: resultado.excluidasCronologia.length,
      duplicadosExactos: resultado.duplicadosExactos.length,
      totalObservaciones: resultado.observaciones.length,
      campos,
    });
  }

  const relaciones = [
    '00_Descarga_CMMS.csv se vincula con 01_Maestro_activos.csv mediante Equipo',
    '02_Parte_operacion.csv aporta marcha e indisponibilidad para cruzar con detención y disponibilidad',
    '03_Fallas_confirmadas.csv aporta fallas confirmadas y modos de falla para confiabilidad',
    '04_Cartera_OT.csv y 05_Capacidad_semanal.csv permiten contrastar carga de trabajo (HH) vs. capacidad disponible',
    '06_Tratamientos.csv conecta modos de falla/escenarios con acciones o tratamientos técnicos',
    '07_Lote_prueba.csv sirve como lote aislado para pruebas y simulación sin alterar el historial',
  ];

  const juicioTecnicoRequerido = [
    'Decidir qué hacer con las 106 filas de 00_Descarga_CMMS.csv donde Fecha_fin es anterior a Fecha_inicio (excluidas de base tratada, pero auditables)',
    'Definir criterio de tratamiento para filas donde Downtime_h supera a Duración_OT_h',
    'Validar cómo tratar campos numéricos o de fecha ausentes (nunca asumir 0 ni inventar valores)',
    'Confirmar reglas de cierre/cohorte y asignación de capacidad cuando falten datos en alguno de los 8 CSV',
  ];

  return {
    archivos,
    resumenArchivos,
    relaciones,
    observacionesConsolidada,
    juicioTecnicoRequerido,
  };
}
