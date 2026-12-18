import { useEffect, useState } from 'react';
import { ejecutarMotorCmms, type ResultadoMotorCmms } from './core/motorCmms';
import { GraficoCmms } from './components/GraficoCmms';

const ARCHIVOS_CSV = [
  '00_Descarga_CMMS.csv',
  '01_Maestro_activos.csv',
  '02_Parte_operacion.csv',
  '03_Fallas_confirmadas.csv',
  '04_Cartera_OT.csv',
  '05_Capacidad_semanal.csv',
  '06_Tratamientos.csv',
  '07_Lote_prueba.csv',
];

export function App() {
  const [resultado, setResultado] = useState<ResultadoMotorCmms | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargarTodo() {
      try {
        const textos: Record<string, string> = {};
        for (const nombre of ARCHIVOS_CSV) {
          const resp = await fetch(`./data/${nombre}`);
          if (!resp.ok) {
            throw new Error(`No se pudo cargar ${nombre}`);
          }
          textos[nombre] = await resp.text();
        }
        if (activo) {
          setResultado(ejecutarMotorCmms(textos));
        }
      } catch (err) {
        if (activo) {
          setError(err instanceof Error ? err.message : 'Error al cargar los CSV');
        }
      }
    }

    void cargarTodo();
    return () => {
      activo = false;
    };
  }, []);

  if (error) {
    return <p style={{ padding: 24, color: 'crimson' }}>Error: {error}</p>;
  }

  if (!resultado) {
    return <p style={{ padding: 24 }}>Cargando los 8 CSV desde public/data...</p>;
  }

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' }}>
      <h1>Plataforma CMMS — Control de Activos</h1>
      <div style={{ color: '#555', marginTop: '-10px', marginBottom: '20px', lineHeight: '1.6' }}>
        <p style={{ margin: 0 }}><strong>Integrantes:</strong> Joaquín Altamirano, Omar Baraza, Francisco Jiménez</p>
        <p style={{ margin: 0 }}><strong>Carrera:</strong> Ingeniería en Mantenimiento Industrial</p>
        <p style={{ margin: 0 }}><strong>Profesor:</strong> Alejandro Badilla</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        <div><strong>Originales:</strong> {resultado.historial.totalOriginales}</div>
        <div><strong>Tratadas:</strong> {resultado.historial.totalTratadas}</div>
        <div><strong>Excluidas (cronología):</strong> {resultado.historial.excluidasCronologia}</div>
        <div><strong>Duplicados exactos:</strong> {resultado.historial.duplicadosExactos}</div>
      </div>

      <GraficoCmms resultado={resultado} />

      <h2>Observaciones y juicio técnico</h2>
      <ul>
        {resultado.catalogo.juicioTecnicoRequerido.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </main>
  );
}
