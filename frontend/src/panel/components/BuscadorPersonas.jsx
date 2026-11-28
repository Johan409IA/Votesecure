import { useEffect, useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { buscarPersonas } from '../../services/seccion.panel.service';
import '../secciones.css';

// Buscador de cuentas para matricular estudiantes o asignar docentes
// (solo administrador, GET /usuarios). Escribe y a los 300 ms consulta;
// elige a una persona de la lista y el padre ejecuta la acción.
export default function BuscadorPersonas({ tipo, alElegir, enviando }) {
  const [busqueda, setBusqueda] = useState('');
  const [resultados, setResultados] = useState(null); // null: sin búsqueda aún
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const texto = busqueda.trim();
    if (!texto) {
      setResultados(null);
      setError('');
      return undefined;
    }
    let activo = true;
    const espera = setTimeout(() => {
      setBuscando(true);
      setError('');
      buscarPersonas({ busqueda: texto, tipo })
        .then((datos) => { if (activo) setResultados(datos); })
        .catch((err) => { if (activo) { setResultados([]); setError(err.message); } })
        .finally(() => { if (activo) setBuscando(false); });
    }, 300);
    return () => { activo = false; clearTimeout(espera); };
  }, [busqueda, tipo]);

  const elegidos = new Set();

  return (
    <div className="secciones-buscador">
      <div className="panel-busqueda">
        <Search size={17} />
        <input
          type="search"
          placeholder={`Buscar ${tipo === 'docente' ? 'docente por nombre o correo' : 'estudiante por nombre o correo'}`}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar persona"
          disabled={enviando}
        />
      </div>

      {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}

      {buscando && <p className="secciones-buscando">Buscando…</p>}

      {resultados !== null && !buscando && (
        resultados.length === 0 ? (
          <p className="secciones-sin-resultados">Nadie coincide con la búsqueda.</p>
        ) : (
          <ul className="secciones-resultados">
            {resultados
              .filter((p) => !elegidos.has(p.id))
              .map((persona) => (
                <li key={persona.id}>
                  <div className="panel-persona">
                    <Avatar nombre={persona.nombre} tamano={36} />
                    <div>
                      <strong>{persona.nombre}</strong>
                      <span>{persona.correo}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="panel-boton panel-boton-chico panel-boton-gris"
                    onClick={() => {
                      elegidos.add(persona.id);
                      alElegir(persona);
                      setBusqueda('');
                    }}
                    disabled={enviando || !persona.activa}
                    title={persona.activa ? undefined : 'La cuenta está desactivada'}
                  >
                    <UserPlus size={15} /> Elegir
                  </button>
                </li>
              ))}
          </ul>
        )
      )}
    </div>
  );
}
