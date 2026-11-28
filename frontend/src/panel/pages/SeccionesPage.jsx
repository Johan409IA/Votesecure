import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus, Search } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { listarSecciones } from '../../services/seccion.panel.service';
import ModalNuevaSeccion from '../components/ModalNuevaSeccion';
import '../panel.css';
import '../secciones.css';

const FILTROS = [
  { clave: 'todas', etiqueta: 'Todas' },
  { clave: 'abiertas', etiqueta: 'Inscripciones abiertas' },
  { clave: 'bloqueadas', etiqueta: 'Inscripciones bloqueadas' },
];

// Ruta /panel/secciones — docente y administrador.
// El docente ve solo las secciones que tiene asignadas (F-001); el
// administrador las ve todas.
export default function SeccionesPage() {
  const [secciones, setSecciones] = useState(null); // null: cargando
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const [verModal, setVerModal] = useState(false);
  const [aviso, setAviso] = useState(null); // { tipo, texto }

  useEffect(() => {
    let activo = true;
    listarSecciones()
      .then((datos) => { if (activo) setSecciones(datos); })
      .catch((err) => { if (activo) setError(err.message); });
    return () => { activo = false; };
  }, []);

  const alCreada = (seccion) => {
    setVerModal(false);
    setSecciones((prev) => (prev ? [seccion, ...prev] : [seccion]));
    setAviso({ tipo: 'ok', texto: `Sección creada. Código para unirse: ${seccion.code}.` });
  };

  const conteo = useMemo(() => {
    const base = secciones ?? [];
    return {
      total: base.length,
      abiertas: base.filter((s) => s.activa).length,
      bloqueadas: base.filter((s) => !s.activa).length,
    };
  }, [secciones]);

  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return (secciones ?? []).filter((s) => {
      const pasaFiltro =
        filtro === 'todas' || (filtro === 'abiertas' ? s.activa : !s.activa);
      const pasaTexto =
        !texto ||
        s.courseName.toLowerCase().includes(texto) ||
        s.courseCode.toLowerCase().includes(texto) ||
        s.academicPeriod.toLowerCase().includes(texto) ||
        s.code.toLowerCase().includes(texto);
      return pasaFiltro && pasaTexto;
    });
  }, [secciones, busqueda, filtro]);

  let contenido;
  if (error) {
    contenido = <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>;
  } else if (secciones === null) {
    contenido = <p className="panel-cargando">Cargando secciones…</p>;
  } else if (visibles.length === 0) {
    contenido = (
      <div className="panel-vacio">
        <BookOpen size={36} />
        {secciones.length === 0 ? (
          <>
            <h2>Todavía no tienes secciones</h2>
            <p>Crea la primera sección y comparte su código con tus estudiantes.</p>
          </>
        ) : (
          <p>No hay secciones que coincidan con la búsqueda o el filtro.</p>
        )}
      </div>
    );
  } else {
    contenido = (
      <div className="panel-tabla-caja">
        <table className="panel-tabla">
          <thead>
            <tr>
              <th>Curso</th>
              <th>Sección</th>
              <th>Período</th>
              <th>Inscripciones</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((s) => (
              <tr key={s.id}>
                <td>
                  <div className="panel-persona">
                    <Avatar nombre={s.courseName} tamano={42} />
                    <div>
                      <strong>{s.courseName}</strong>
                      <span>{s.courseCode}</span>
                    </div>
                  </div>
                </td>
                <td><code className="secciones-codigo">{s.code}</code></td>
                <td>{s.academicPeriod}</td>
                <td>
                  <span className={`panel-pildora ${s.activa ? 'tono-verde' : 'tono-gris'}`}>
                    {s.activa ? 'Abiertas' : 'Bloqueadas'}
                  </span>
                </td>
                <td className="panel-derecha">
                  <Link to={`/panel/secciones/${s.id}`} className="panel-boton panel-boton-chico panel-boton-claro">
                    Ver detalle
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="panel-pagina">
      <div className="panel-cabecera">
        <div>
          <h1>Secciones</h1>
          <p>Gestiona las secciones de tus cursos: matriculados, elecciones y evaluaciones.</p>
        </div>
        <button type="button" className="panel-boton panel-boton-rojo" onClick={() => setVerModal(true)}>
          <Plus size={18} /> Nueva sección
        </button>
      </div>

      {secciones && (
        <div className="panel-resumen">
          <div className="panel-dato"><strong>{conteo.total}</strong><span>Secciones</span></div>
          <div className="panel-dato"><strong>{conteo.abiertas}</strong><span>Inscripciones abiertas</span></div>
          <div className="panel-dato"><strong>{conteo.bloqueadas}</strong><span>Inscripciones bloqueadas</span></div>
        </div>
      )}

      {aviso && (
        <div className={`panel-aviso panel-aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          {aviso.texto}
        </div>
      )}

      {secciones && (
        <div className="panel-barra">
          <div className="panel-busqueda">
            <Search size={19} />
            <input
              type="search"
              placeholder="Buscar por curso, código, sección o período"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar secciones"
            />
          </div>
          <div className="panel-filtros" role="tablist" aria-label="Filtrar por inscripciones">
            {FILTROS.map((f) => (
              <button
                key={f.clave}
                type="button"
                role="tab"
                aria-selected={filtro === f.clave}
                className={`panel-filtro${filtro === f.clave ? ' activo' : ''}`}
                onClick={() => setFiltro(f.clave)}
              >
                {f.etiqueta}
                <span className="cuenta">{conteo[f.clave]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {contenido}

      {verModal && (
        <ModalNuevaSeccion
          alCerrar={() => setVerModal(false)}
          alCreada={alCreada}
        />
      )}
    </div>
  );
}
