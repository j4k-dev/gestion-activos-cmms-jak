import { CatalogoYCalidad, construirCatalogoYCalidad } from './catalogoDatos';
import { FilaTrazable } from './lectorCsv';

export interface IndicadoresHistorial {
  totalOriginales: number;
  totalTratadas: number;
  excluidasCronologia: number;
  duplicadosExactos: number;
  filasConDetencionMayorDuracion: number;
  sumaDowntimeTratado: number;
  sumaCostoTratado: number;
  filasSinCosto: number;
  filasSinDowntime: number;
}

export interface ResumenCarteraCapacidad {
  totalHhPendientes: number | null;
  totalCapacidadNetaHh: number | null;
  brechaHh: number | null;
  estadoFactibilidad: 'factible' | 'sobrecargada' | 'sin_datos_suficientes';
  filasCarteraSinHh: number;
  filasCapacidadSinHh: number;
}

export interface ResultadoMotorCmms {
  catalogo: CatalogoYCalidad;
  historial: IndicadoresHistorial;
  carteraCapacidad: ResumenCarteraCapacidad;
  totalTratamientos: number;
  totalLotePrueba: number;
  totalFallasConfirmadas: number;
  totalParteOperacion: number;
  totalMaestroActivos: number;
}

function sumarCampoNumerico(filas: FilaTrazable[], campo: string): {
  suma: number;
  nulos: number;
  alMenosUno: boolean;
} {
  let suma = 0;
  let nulos = 0;
  let alMenosUno = false;

  for (const fila of filas) {
    const val = fila[campo];
    if (typeof val === 'number' && Number.isFinite(val)) {
      suma += val;
      alMenosUno = true;
    } else {
      nulos += 1;
    }
  }

  return { suma, nulos, alMenosUno };
}

export function ejecutarMotorCmms(
  textosPorArchivo: Record<string, string>
): ResultadoMotorCmms {
  const catalogo = construirCatalogoYCalidad(textosPorArchivo);

  const hist = catalogo.archivos['00_Descarga_CMMS.csv'];
  const filasHistTratadas = hist ? hist.tratadas : [];
  const downtimeStats = sumarCampoNumerico(filasHistTratadas, 'Downtime_h');
  const costoStats = sumarCampoNumerico(filasHistTratadas, 'Costo_total_CLP');

  const filasConDetencionMayorDuracion = filasHistTratadas.filter(
    (f) => f['_detencionMayorDuracion'] === true
  ).length;

  const historial: IndicadoresHistorial = {
    totalOriginales: hist ? hist.originales.length : 0,
    totalTratadas: filasHistTratadas.length,
    excluidasCronologia: hist ? hist.excluidasCronologia.length : 0,
    duplicadosExactos: hist ? hist.duplicadosExactos.length : 0,
    filasConDetencionMayorDuracion,
    sumaDowntimeTratado: downtimeStats.suma,
    sumaCostoTratado: costoStats.suma,
    filasSinCosto: costoStats.nulos,
    filasSinDowntime: downtimeStats.nulos,
  };

  const cartera = catalogo.archivos['04_Cartera_OT.csv'];
  const capacidad = catalogo.archivos['05_Capacidad_semanal.csv'];

  const hhPendientesStats = sumarCampoNumerico(cartera ? cartera.tratadas : [], 'HH_pendientes');
  const capacidadStats = sumarCampoNumerico(
    capacidad ? capacidad.tratadas : [],
    'Capacidad_neta_HH'
  );

  const totalHhPendientes = hhPendientesStats.alMenosUno ? hhPendientesStats.suma : null;
  const totalCapacidadNetaHh = capacidadStats.alMenosUno ? capacidadStats.suma : null;

  let brechaHh: number | null = null;
  let estadoFactibilidad: ResumenCarteraCapacidad['estadoFactibilidad'] = 'sin_datos_suficientes';

  if (totalHhPendientes !== null && totalCapacidadNetaHh !== null) {
    brechaHh = totalHhPendientes - totalCapacidadNetaHh;
    estadoFactibilidad = brechaHh <= 0 ? 'factible' : 'sobrecargada';
  }

  return {
    catalogo,
    historial,
    carteraCapacidad: {
      totalHhPendientes,
      totalCapacidadNetaHh,
      brechaHh,
      estadoFactibilidad,
      filasCarteraSinHh: hhPendientesStats.nulos,
      filasCapacidadSinHh: capacidadStats.nulos,
    },
    totalTratamientos: catalogo.archivos['06_Tratamientos.csv']?.tratadas.length ?? 0,
    totalLotePrueba: catalogo.archivos['07_Lote_prueba.csv']?.tratadas.length ?? 0,
    totalFallasConfirmadas: catalogo.archivos['03_Fallas_confirmadas.csv']?.tratadas.length ?? 0,
    totalParteOperacion: catalogo.archivos['02_Parte_operacion.csv']?.tratadas.length ?? 0,
    totalMaestroActivos: catalogo.archivos['01_Maestro_activos.csv']?.tratadas.length ?? 0,
  };
}
