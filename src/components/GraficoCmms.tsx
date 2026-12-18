import { useEffect, useRef } from 'react';
import { newPlot, purge, type Data, type Layout } from 'plotly.js-basic-dist-min';
import type { ResultadoMotorCmms } from '../core/motorCmms';

interface GraficoCmmsProps {
  resultado: ResultadoMotorCmms;
}

export function GraficoCmms({ resultado }: GraficoCmmsProps) {
  const contenedorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = contenedorRef.current;
    if (!el) return;

    const archivos = resultado.catalogo.resumenArchivos.map((a) => a.archivo);
    const originales = resultado.catalogo.resumenArchivos.map((a) => a.filasOriginales);
    const tratadas = resultado.catalogo.resumenArchivos.map((a) => a.filasTratadas);

    const datos: Data[] = [
      {
        x: archivos,
        y: originales,
        name: 'Filas originales',
        type: 'bar',
      },
      {
        x: archivos,
        y: tratadas,
        name: 'Filas tratadas',
        type: 'bar',
      },
    ];

    const layout: Partial<Layout> = {
      title: { text: 'Filas originales vs. tratadas por archivo CSV' },
      barmode: 'group',
      xaxis: { tickangle: -20 },
      yaxis: { title: 'Cantidad de filas' },
      margin: { t: 50, b: 110, l: 60, r: 20 },
    };

    void newPlot(el, datos, layout, { responsive: true });

    return () => {
      purge(el);
    };
  }, [resultado]);

  return <div ref={contenedorRef} style={{ width: '100%', minHeight: '380px' }} />;
}
