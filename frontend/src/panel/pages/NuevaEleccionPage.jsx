import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  crearEleccion,
  listarEleccionesDeSeccion,
  obtenerSeccion,
} from '../../services/eleccion.panel.service';
import FormularioEleccion from '../components/FormularioEleccion';
import '../panel.css';
import '../eleccion.css';

// Ruta /panel/secciones/:id/elecciones/nueva (:id = id de la SECCIÓN).
// La elección nace en borrador; luego se configura en "Gestionar elección".
export default function NuevaEleccionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [seccion, setSeccion] = useState(null);
  const [principal, setPrincipal] = useState(undefined); // undefined = cargando, null = no existe
  const [errorCarga, setErrorCarga] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    obtenerSeccion(id)
      .then((s) => { if (activo) setSeccion(s); })
      .catch((err) => { if (activo) setErrorCarga(err.message); });
    listarEleccionesDeSeccion(id)
      .then((lista) => { if (activo) setPrincipal(lista.find((e) => e.type === 'principal') ?? null); })
      .catch(() => { if (activo) setPrincipal(null); }); // si falla, que el backend decida al crear
    return () => { activo = false; };
  }, [id]);

  const crear = async (datos) => {
    setError('');
    try {
      const eleccion = await crearEleccion({ seccionId: Number(id), ...datos });
      navigate(`/panel/elecciones/${eleccion.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="panel-pagina">
      <Link to={`/panel/secciones/${id}`} className="elec-volver"><ArrowLeft size={18} /> Volver a la sección</Link>
      <div className="panel-cabecera">
        <h1>Nueva elección</h1>
        <p>{seccion ? `${seccion.courseName} · ${seccion.academicPeriod}` : 'Define el nombre y el horario de la votación.'}</p>
      </div>

      {errorCarga ? (
        <div className="panel-aviso panel-aviso-error" role="alert">{errorCarga}</div>
      ) : principal === undefined ? (
        <p className="panel-cargando">Cargando…</p>
      ) : principal ? (
        <div className="panel-tarjeta">
          <div className="panel-aviso panel-aviso-info" style={{ margin: 0 }}>
            Esta sección ya tiene su elección principal («{principal.name}»). Solo se permite una por sección:
            si se canceló o terminó sin votos, crea una repetición desde esa elección.
          </div>
          <div className="elec-acciones" style={{ marginTop: '1.2rem' }}>
            <Link to={`/panel/elecciones/${principal.id}`} className="panel-boton panel-boton-rojo">
              Ir a la elección
            </Link>
          </div>
        </div>
      ) : (
        <div className="panel-tarjeta">
          <FormularioEleccion
            textoBoton="Crear elección"
            alEnviar={crear}
            error={error}
            alCancelar={() => navigate(`/panel/secciones/${id}`)}
          />
          <p className="panel-aviso panel-aviso-info" style={{ marginTop: '1.2rem', marginBottom: 0 }}>
            La elección se crea en <strong>borrador</strong>. Después agregas las candidaturas y
            la programas para que se active sola a la hora de inicio.
          </p>
        </div>
      )}
    </div>
  );
}
