import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Monitor, Pencil, Trophy } from 'lucide-react';
import {
  editarEleccion,
  listarMatriculas,
  obtenerEleccion,
} from '../../services/eleccion.panel.service';
import AccionesCiclo from '../components/AccionesCiclo';
import Candidaturas from '../components/Candidaturas';
import FormularioEleccion from '../components/FormularioEleccion';
import Habilitaciones from '../components/Habilitaciones';
import { ESTADO_ELECCION, fechaHoraCompleta } from '../formato';
import '../panel.css';
import '../eleccion.css';

const TIPO = { principal: 'Principal', desempate: 'Desempate', repeticion: 'Repetición' };

// Ruta /panel/elecciones/:id (:id = id de la ELECCIÓN) — "Gestionar elección".
// Junta todo: datos, ciclo de vida (AccionesCiclo, de Dalia), candidaturas y padrón.
export default function EleccionPage() {
  const { id } = useParams();
  const [detalle, setDetalle] = useState(null); // { election, candidacies, eligibilities }
  const [matriculas, setMatriculas] = useState([]);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(false);
  const [errorEdicion, setErrorEdicion] = useState('');
  const [aviso, setAviso] = useState('');
  const [candidatosOrigen, setCandidatosOrigen] = useState(null); // ids de matrícula (solo repeticiones)

  // Recarga el detalle (también la usa AccionesCiclo para refrescar tras cambiar el estado).
  const recargar = useCallback(async () => {
    try {
      setDetalle(await obtenerEleccion(id));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    setDetalle(null);
    setError('');
    setEditando(false);
    recargar();
  }, [recargar]);

  const sectionId = detalle?.election.sectionId;
  const status = detalle?.election.status;
  const origenId = detalle?.election.type === 'repeticion' ? detalle.election.originElectionId : null;
  const editableConfig = status === 'borrador' || status === 'programada';

  // En una repetición solo pueden postularse los candidatos de la elección de origen.
  useEffect(() => {
    if (!origenId || !editableConfig) { setCandidatosOrigen(null); return undefined; }
    let activo = true;
    obtenerEleccion(origenId)
      .then((d) => { if (activo) setCandidatosOrigen(d.candidacies.map((c) => c.enrollmentId)); })
      .catch(() => { if (activo) setCandidatosOrigen(null); }); // si falla, el backend valida igual
    return () => { activo = false; };
  }, [origenId, editableConfig]);

  // Las matrículas solo hacen falta para poder agregar candidatos o votantes.
  useEffect(() => {
    if (!sectionId || !editableConfig) return undefined;
    let activo = true;
    listarMatriculas(sectionId)
      .then((m) => { if (activo) setMatriculas(m); })
      .catch((err) => { if (activo) setError(err.message); });
    return () => { activo = false; };
  }, [sectionId, editableConfig]);

  const guardarDatos = async (datos) => {
    setErrorEdicion('');
    try {
      await editarEleccion(id, datos);
      await recargar();
      setEditando(false);
      setAviso('Los datos de la elección se actualizaron.');
    } catch (err) {
      setErrorEdicion(err.message);
    }
  };

  if (error && !detalle) {
    return (
      <div className="panel-pagina">
        <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>
      </div>
    );
  }
  if (!detalle) {
    return <div className="panel-pagina"><p className="panel-cargando">Cargando elección…</p></div>;
  }

  const { election: eleccion, candidacies, eligibilities } = detalle;
  const estado = ESTADO_ELECCION[eleccion.status] ?? { etiqueta: eleccion.status, tono: 'gris' };
  const puedeEditarDatos = eleccion.status === 'borrador';
  const verProyector = ['programada', 'activa', 'cerrada'].includes(eleccion.status);
  const verResultados = ['activa', 'cerrada'].includes(eleccion.status);

  return (
    <div className="panel-pagina">
      <Link to={`/panel/secciones/${eleccion.sectionId}`} className="elec-volver">
        <ArrowLeft size={18} /> Volver a la sección
      </Link>

      <div className="panel-cabecera">
        <div className="elec-titulo">
          <h1>{eleccion.name}</h1>
          <span className={`panel-pildora tono-${estado.tono}`}>{estado.etiqueta}</span>
        </div>
        <p>
          Elección {TIPO[eleccion.type]?.toLowerCase() ?? eleccion.type} de la sección.
          {eleccion.originElectionId && (
            <> Deriva de <Link to={`/panel/elecciones/${eleccion.originElectionId}`}>otra elección</Link>.</>
          )}
        </p>
      </div>

      {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}
      {aviso && <div className="panel-aviso panel-aviso-ok" role="status">{aviso}</div>}
      {eleccion.status === 'cancelada' && eleccion.cancellationReason && (
        <div className="panel-aviso panel-aviso-info">Motivo de la cancelación: {eleccion.cancellationReason}</div>
      )}

      <div className="panel-resumen">
        <div className="panel-dato"><strong>{candidacies.length}</strong><span>Candidaturas</span></div>
        <div className="panel-dato"><strong>{eligibilities.length}</strong><span>Votantes habilitados</span></div>
        <div className="panel-dato"><strong>{eligibilities.filter((h) => h.hasVoted).length}</strong><span>Ya votaron</span></div>
      </div>

      {/* Datos y horario */}
      <div className="panel-tarjeta elec-bloque">
        <div className="elec-bloque-cabecera">
          <h2>Datos de la elección</h2>
          {puedeEditarDatos && !editando && (
            <button type="button" className="panel-boton panel-boton-chico panel-boton-claro" onClick={() => { setAviso(''); setEditando(true); }}>
              <Pencil size={15} /> Editar
            </button>
          )}
        </div>
        {editando ? (
          <FormularioEleccion
            valorInicial={{ nombre: eleccion.name, iniciaEn: eleccion.startsAt, cierraEn: eleccion.endsAt }}
            textoBoton="Guardar cambios"
            alEnviar={guardarDatos}
            alCancelar={() => { setEditando(false); setErrorEdicion(''); }}
            error={errorEdicion}
          />
        ) : (
          <>
            <dl className="elec-datos">
              <div><dt>Inicia</dt><dd>{fechaHoraCompleta(eleccion.startsAt)}</dd></div>
              <div><dt>Cierra</dt><dd>{fechaHoraCompleta(eleccion.endsAt)}</dd></div>
              {eleccion.closedAt && <div><dt>Cerrada el</dt><dd>{fechaHoraCompleta(eleccion.closedAt)}</dd></div>}
            </dl>
            {!puedeEditarDatos && (
              <p style={{ margin: '1rem 0 0', color: 'var(--p-gris)', fontSize: '0.95rem' }}>
                Los datos solo se pueden editar mientras la elección está en borrador.
              </p>
            )}
          </>
        )}
      </div>

      {/* Ciclo de vida: lo construye Dalia (programar, activar, cancelar, cierre anticipado). */}
      <AccionesCiclo
        estado={eleccion.status}
        eleccion={eleccion}
        alCambiar={recargar}
        totalCandidaturas={candidacies.length}
        totalHabilitados={eligibilities.length}
        totalVotaron={eligibilities.filter((h) => h.hasVoted).length}
      />

      {(verProyector || verResultados) && (
        <div className="panel-acciones-fila elec-bloque">
          {verProyector && (
            <Link to={`/panel/elecciones/${eleccion.id}/proyector`} className="panel-boton panel-boton-claro">
              <Monitor size={18} /> Abrir proyector
            </Link>
          )}
          {verResultados && (
            <Link to={`/cursos/${eleccion.sectionId}/resultados`} className="panel-boton panel-boton-claro">
              <Trophy size={18} /> Resultados y proclamación
            </Link>
          )}
        </div>
      )}

      <Candidaturas
        eleccion={eleccion}
        candidaturas={candidacies}
        matriculas={matriculas}
        editable={editableConfig}
        alCambiar={recargar}
        soloMatriculas={candidatosOrigen}
      />
      <Habilitaciones
        eleccion={eleccion}
        habilitaciones={eligibilities}
        matriculas={matriculas}
        editable={editableConfig}
        alCambiar={recargar}
      />
    </div>
  );
}
