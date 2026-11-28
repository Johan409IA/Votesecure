import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Lock, LockOpen, Plus, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import {
  cambiarInscripciones, cargarSeccion, listarAsignaciones, listarMatriculas,
} from '../../services/seccion.panel.service';
import ModalConfirmar from '../components/ModalConfirmar';
import AdminAsignaciones from '../components/AdminAsignaciones';
import TabMatriculados from '../components/TabMatriculados';
import TabElecciones from '../components/TabElecciones';
import TabEvaluaciones from '../components/TabEvaluaciones';
import '../panel.css';
import '../secciones.css';

const PESTAÑAS = [
  { clave: 'matriculados', etiqueta: 'Matriculados' },
  { clave: 'elecciones', etiqueta: 'Elecciones' },
  { clave: 'evaluaciones', etiqueta: 'Evaluaciones' },
];

// Ruta /panel/secciones/:id — docente y administrador.
// Puntos de unión del plan: aquí viven TabElecciones (Elton) y TabEvaluaciones
// (Dalia); mientras no entreguen sus partes se ven vacías y no rompen nada.
export default function SeccionDetallePage() {
  const { id } = useParams();
  const { esAdmin } = useAuth();

  const [seccion, setSeccion] = useState(null);
  const [matriculas, setMatriculas] = useState([]);
  const [asignaciones, setAsignaciones] = useState([]);
  const [error, setError] = useState('');
  const [pestaña, setPestaña] = useState('matriculados');
  const [aConfirmar, setAConfirmar] = useState(false); // bloquear inscripciones
  const [enviando, setEnviando] = useState(false);
  const [errorModal, setErrorModal] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo, texto }

  const cargar = useCallback(() => {
    let activo = true;
    setError('');
    setSeccion(null);
    setAviso(null);
    Promise.all([cargarSeccion(id), listarMatriculas(id), listarAsignaciones(id)])
      .then(([laSeccion, lasMatriculas, lasAsignaciones]) => {
        if (!activo) return;
        setSeccion(laSeccion);
        setMatriculas(lasMatriculas);
        setAsignaciones(lasAsignaciones);
      })
      .catch((err) => {
        if (!activo) return;
        const noDisponible = err.status === 403 || err.status === 404 || err.status === 400;
        setError(noDisponible ? 'No encontramos esta sección o no tienes acceso a ella.' : err.message);
      });
    return () => { activo = false; };
  }, [id]);

  useEffect(() => cargar(), [cargar]);

  const cambiarInscripcionesAhora = async (abrir) => {
    setEnviando(true);
    setErrorModal('');
    setAviso(null);
    try {
      await cambiarInscripciones(id, abrir);
      setSeccion((prev) => (prev ? { ...prev, activa: abrir } : prev));
      setAConfirmar(false);
      setAviso({
        tipo: 'ok',
        texto: abrir
          ? 'Las inscripciones quedaron abiertas: los estudiantes pueden unirse con el código.'
          : 'Las inscripciones quedaron bloqueadas: nadie más puede unirse con el código.',
      });
    } catch (err) {
      if (abrir) setAviso({ tipo: 'error', texto: err.message });
      else setErrorModal(err.message);
    } finally {
      setEnviando(false);
    }
  };

  if (error) {
    return (
      <div className="panel-pagina">
        <Link to="/panel/secciones" className="panel-boton panel-boton-chico panel-boton-claro secciones-volver">
          ← Volver a secciones
        </Link>
        <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>
      </div>
    );
  }

  if (!seccion) {
    return (
      <div className="panel-pagina">
        <p className="panel-cargando">Cargando la sección…</p>
      </div>
    );
  }

  const matriculadosActivos = matriculas.filter((m) => m.activa).length;
  const docentesActivos = asignaciones.filter((a) => a.activa).length;

  return (
    <div className="panel-pagina">
      <Link to="/panel/secciones" className="panel-boton panel-boton-chico panel-boton-claro secciones-volver">
        ← Volver a secciones
      </Link>

      <div className="panel-cabecera">
        <div>
          <h1>{seccion.courseName}</h1>
          <p>
            {seccion.courseCode} · Sección <code className="secciones-codigo">{seccion.code}</code> · {seccion.academicPeriod}
          </p>
        </div>
        <div className="secciones-acciones-cabecera">
          <Link to={`/panel/secciones/${seccion.id}/elecciones/nueva`} className="panel-boton panel-boton-claro">
            <Plus size={17} /> Nueva elección
          </Link>
          <button
            type="button"
            className={`panel-boton ${seccion.activa ? 'panel-boton-peligro' : 'panel-boton-gris'}`}
            onClick={() => {
              if (seccion.activa) {
                setErrorModal('');
                setAConfirmar(true);
              } else {
                cambiarInscripcionesAhora(true);
              }
            }}
            disabled={enviando}
          >
            {seccion.activa ? <Lock size={17} /> : <LockOpen size={17} />}
            {seccion.activa ? 'Bloquear inscripciones' : 'Abrir inscripciones'}
          </button>
        </div>
      </div>

      <div className="panel-resumen">
        <div className="panel-dato">
          <strong><Users size={20} /> {matriculadosActivos}</strong>
          <span>Estudiantes matriculados</span>
        </div>
        <div className="panel-dato">
          <strong><UserCheck size={20} /> {docentesActivos}</strong>
          <span>Docentes asignados</span>
        </div>
        <div className="panel-dato">
          <strong>{seccion.activa ? 'Abiertas' : 'Bloqueadas'}</strong>
          <span>Inscripciones</span>
        </div>
      </div>

      {aviso && (
        <div className={`panel-aviso panel-aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          {aviso.texto}
        </div>
      )}

      <div className="panel-filtros secciones-pestañas" role="tablist" aria-label="Pestañas de la sección">
        {PESTAÑAS.map((p) => (
          <button
            key={p.clave}
            type="button"
            role="tab"
            aria-selected={pestaña === p.clave}
            className={`panel-filtro${pestaña === p.clave ? ' activo' : ''}`}
            onClick={() => setPestaña(p.clave)}
          >
            {p.etiqueta}
            {p.clave === 'matriculados' && <span className="cuenta">{matriculadosActivos}</span>}
          </button>
        ))}
      </div>

      {pestaña === 'matriculados' && (
        <TabMatriculados
          seccionId={seccion.id}
          matriculas={matriculas}
          alActualizarMatriculas={setMatriculas}
        />
      )}
      {pestaña === 'elecciones' && <TabElecciones seccionId={seccion.id} />}
      {pestaña === 'evaluaciones' && <TabEvaluaciones seccionId={seccion.id} />}

      {esAdmin && (
        <AdminAsignaciones
          seccionId={seccion.id}
          asignaciones={asignaciones}
          alActualizarAsignaciones={setAsignaciones}
        />
      )}

      {aConfirmar && (
        <ModalConfirmar
          titulo="Bloquear inscripciones"
          texto={`¿Bloquear las inscripciones de ${seccion.courseName}? Los estudiantes ya no podrán unirse con el código ${seccion.code}. Puedes abrirlas de nuevo cuando quieras.`}
          textoConfirmar="Bloquear inscripciones"
          peligro
          enviando={enviando}
          error={errorModal}
          alConfirmar={() => cambiarInscripcionesAhora(false)}
          alCancelar={() => setAConfirmar(false)}
        />
      )}
    </div>
  );
}
