import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Trophy } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../hooks/useAuth';
import { resumenEvaluaciones, verDelegadoDeSeccion } from '../../services/evaluacion.panel.service';
import { yaEvaluo } from '../../utils/evaluacion';
import { notaTexto } from '../ciclo';
import { fechaHoraCompleta } from '../formato';
import PeriodosEvaluacion from './PeriodosEvaluacion';
import ResumenEvaluaciones from './ResumenEvaluaciones';
import '../panel.css';
import '../ciclo.css';


export default function TabEvaluaciones({ seccionId }) {
  const { usuario } = useAuth();
  const [estado, setEstado] = useState('cargando'); // cargando | sin-delegado | listo | error
  const [datos, setDatos] = useState(null); // { delegacion, periodoAbierto }
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0); // sube al crear un periodo para volver a cargar

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const delegado = await verDelegadoDeSeccion(seccionId);
        const lista = await resumenEvaluaciones(seccionId);
        if (!activo) return;
        setDatos(delegado);
        setResumen(lista);
        setError('');
        setEstado('listo');
      } catch (err) {
        if (!activo) return;
        if (err.status === 404) {
          setEstado('sin-delegado');
        } else {
          setError(err.message);
          setEstado('error');
        }
      }
    })();
    return () => { activo = false; };
  }, [seccionId, version]);

  if (estado === 'cargando') return <p className="panel-cargando">Cargando evaluaciones…</p>;

  if (estado === 'error') {
    return <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>;
  }

  if (estado === 'sin-delegado') {
    return (
      <div className="panel-vacio">
        <ClipboardList size={36} />
        <h2>Todavía no hay un delegado vigente</h2>
        <p>
          Las evaluaciones se habilitan cuando la elección cierra con un ganador único y se proclama al
          delegado. Hazlo desde «Resultados y proclamación» de la elección.
        </p>
        <Link to={`/cursos/${seccionId}/resultados`} className="panel-boton panel-boton-claro">
          <Trophy size={18} /> Ir a resultados
        </Link>
      </div>
    );
  }

  const { delegacion, periodoAbierto } = datos;
  const esDocente = usuario.tipo === 'docente';
  const yaValoro = periodoAbierto ? yaEvaluo(usuario.id, periodoAbierto.id) : false;

  return (
    <div>
      <div className="panel-tarjeta ciclo-bloque">
        <div className="ciclo-delegado">
          <Avatar nombre={delegacion.delegateName} tamano={60} />
          <div>
            <small>Delegado/a vigente</small>
            <h2>{delegacion.delegateName}</h2>
            <span>
              Desde {fechaHoraCompleta(delegacion.startsAt)}
              {delegacion.endsAt ? ` hasta ${fechaHoraCompleta(delegacion.endsAt)}` : ' · sin fecha de término'}
            </span>
          </div>
        </div>

        <div className="panel-resumen">
          <div className="panel-dato">
            <strong>{notaTexto(resumen.global.studentAverage)}</strong>
            <span>Promedio estudiantes</span>
          </div>
          <div className="panel-dato">
            <strong>{notaTexto(resumen.global.teacherAverage)}</strong>
            <span>Promedio docentes</span>
          </div>
          <div className="panel-dato">
            <strong>{resumen.periodos.length} de 3</strong>
            <span>Periodos creados</span>
          </div>
        </div>

        {periodoAbierto && (
          <div className="panel-aviso panel-aviso-ok" style={{ marginTop: '1rem', marginBottom: 0 }}>
            Hay un periodo abierto hasta el {fechaHoraCompleta(periodoAbierto.closesAt)}.
          </div>
        )}

        {esDocente && periodoAbierto && (
          <div className="ciclo-acciones" style={{ marginTop: '1rem' }}>
            {yaValoro ? (
              <span className="panel-pildora tono-verde"><CheckCircle2 size={15} /> Ya registraste tu valoración</span>
            ) : (
              <Link to={`/cursos/${seccionId}/evaluar`} className="panel-boton panel-boton-rojo">
                Registrar mi valoración
              </Link>
            )}
          </div>
        )}
      </div>

      <PeriodosEvaluacion
        delegacion={delegacion}
        periodos={resumen.periodos}
        alCambiar={() => setVersion((v) => v + 1)}
      />
      <ResumenEvaluaciones resumen={resumen} />
    </div>
  );
}
