import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Vote } from 'lucide-react';
import { listarEleccionesDeSeccion } from '../../services/eleccion.panel.service';
import { ESTADO_ELECCION, fechaHoraCompleta } from '../formato';
import '../panel.css';
import '../eleccion.css';

const TIPO = { principal: 'Principal', desempate: 'Desempate', repeticion: 'Repetición' };

// Pestaña "Elecciones" del detalle de sección (la inserta Tatiana).
// Props: seccionId — id de la sección (string que viene de la URL).
export default function TabElecciones({ seccionId }) {
  const navigate = useNavigate();
  const [elecciones, setElecciones] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    setElecciones(null);
    setError('');
    listarEleccionesDeSeccion(seccionId)
      .then((lista) => { if (activo) setElecciones(lista); })
      .catch((err) => { if (activo) setError(err.message); });
    return () => { activo = false; };
  }, [seccionId]);

  let contenido;
  if (error) {
    contenido = <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>;
  } else if (elecciones === null) {
    contenido = <p className="panel-cargando">Cargando elecciones…</p>;
  } else if (elecciones.length === 0) {
    contenido = (
      <div className="panel-vacio">
        <Vote size={36} />
        <p>Esta sección todavía no tiene elecciones.</p>
      </div>
    );
  } else {
    contenido = (
      <div className="panel-tabla-caja">
        <table className="panel-tabla">
          <thead>
            <tr><th>Elección</th><th>Tipo</th><th>Estado</th><th>Inicia</th><th>Cierra</th><th></th></tr>
          </thead>
          <tbody>
            {elecciones.map((e) => {
              const estado = ESTADO_ELECCION[e.status] ?? { etiqueta: e.status, tono: 'gris' };
              return (
                <tr key={e.id} className="elec-fila-clic" onClick={() => navigate(`/panel/elecciones/${e.id}`)}>
                  <td><strong>{e.name}</strong></td>
                  <td>{TIPO[e.type] ?? e.type}</td>
                  <td><span className={`panel-pildora tono-${estado.tono}`}>{estado.etiqueta}</span></td>
                  <td>{fechaHoraCompleta(e.startsAt)}</td>
                  <td>{fechaHoraCompleta(e.endsAt)}</td>
                  <td className="panel-derecha">
                    <Link
                      to={`/panel/elecciones/${e.id}`}
                      className="panel-boton panel-boton-chico panel-boton-claro"
                      onClick={(ev) => ev.stopPropagation()}
                    >
                      Gestionar
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // La base de datos permite UNA sola elección principal por sección (aunque esté cancelada).
  // Si ya existe, las nuevas se crean como repetición o desempate desde esa elección.
  const principal = (elecciones ?? []).find((e) => e.type === 'principal');

  return (
    <div>
      <div className="elec-bloque-cabecera" style={{ marginBottom: '1rem' }}>
        <h2 style={{ margin: 0, fontFamily: 'inherit', fontSize: '1.3rem', fontWeight: 800 }}>Elecciones</h2>
        {elecciones !== null && !principal && (
          <Link to={`/panel/secciones/${seccionId}/elecciones/nueva`} className="panel-boton panel-boton-rojo">
            <Plus size={18} /> Nueva elección
          </Link>
        )}
      </div>
      {principal && (
        <div className="panel-aviso panel-aviso-info" style={{ marginBottom: '1rem' }}>
          Esta sección ya tiene su elección principal. Si se canceló o terminó sin votos, entra a ella
          y usa <strong>Crear repetición</strong>; si terminó en empate, el desempate se inicia desde los resultados.
        </div>
      )}
      {contenido}
    </div>
  );
}
