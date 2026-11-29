import { useState } from 'react';
import { Plus } from 'lucide-react';
import '../eleccion.css';

// Selector "elige un estudiante matriculado + botón Agregar".
// Lo usan Candidaturas y Habilitaciones.
//   opciones   matrículas disponibles: [{ id, studentName, studentEmail }]
//   etiqueta   texto del botón y del selector (ej. "candidato")
//   alAgregar  async (matriculaId) => boolean  (true si se agregó; si falla el padre muestra el error
//              y la selección se conserva para reintentar)
export default function AgregarMatricula({ opciones, etiqueta, deshabilitado = false, alAgregar }) {
  const [elegida, setElegida] = useState('');
  const [enviando, setEnviando] = useState(false);

  const agregar = async () => {
    if (!elegida) return;
    setEnviando(true);
    try {
      const agregada = await alAgregar(Number(elegida));
      if (agregada !== false) setElegida('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="elec-agregar">
      <select
        className="panel-select"
        value={elegida}
        onChange={(e) => setElegida(e.target.value)}
        disabled={deshabilitado || enviando || opciones.length === 0}
        aria-label={`Elegir ${etiqueta}`}
      >
        <option value="">
          {opciones.length === 0 ? 'No hay estudiantes disponibles' : `Elegir ${etiqueta}…`}
        </option>
        {opciones.map((m) => (
          <option key={m.id} value={m.id}>{m.studentName} — {m.studentEmail}</option>
        ))}
      </select>
      <button
        type="button"
        className="panel-boton panel-boton-gris"
        onClick={agregar}
        disabled={!elegida || deshabilitado || enviando}
      >
        <Plus size={18} /> {enviando ? 'Agregando…' : 'Agregar'}
      </button>
    </div>
  );
}
