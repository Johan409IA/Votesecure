import { useState } from 'react';
import { estadoPeriodo, notaTexto } from '../ciclo';
import { fechaHoraCompleta } from '../formato';
import '../panel.css';
import '../ciclo.css';

const VISIBLES = 5;

// Lista de comentarios con "Ver todos" cuando hay más de 5.
function ListaComentarios({ comentarios, conNota = false }) {
  const [todos, setTodos] = useState(false);
  if (comentarios.length === 0) return <p className="ciclo-sin-comentarios">Sin comentarios en este periodo.</p>;
  const mostrados = todos ? comentarios : comentarios.slice(0, VISIBLES);
  return (
    <>
      <ul className="ciclo-comentarios">
        {mostrados.map((c, i) => (
          <li key={i}>
            {conNota && <b>{c.grade}/10</b>}
            {conNota ? c.comment : c}
          </li>
        ))}
      </ul>
      {comentarios.length > VISIBLES && (
        <button type="button" className="panel-boton panel-boton-chico panel-boton-claro ciclo-ver-mas" onClick={() => setTodos((v) => !v)}>
          {todos ? 'Ver menos' : `Ver todos (${comentarios.length})`}
        </button>
      )}
    </>
  );
}

// Promedios y comentarios del delegado por periodo (GET /evaluaciones/resumen).
//   resumen  { periodos: [...], global: {...} }
export default function ResumenEvaluaciones({ resumen }) {
  const { periodos, global } = resumen;
  const hayEvaluaciones = global.totalStudentEvaluations + global.totalTeacherRatings > 0;

  return (
    <div className="ciclo-bloque">
      <div className="panel-tarjeta ciclo-bloque">
        <div className="ciclo-cabecera">
          <h2>Resultados de la evaluación</h2>
        </div>
        <p className="ciclo-anonimo">
          Los comentarios de estudiantes son anónimos: aquí no aparece quién escribió cada uno.
        </p>
        <div className="panel-resumen">
          <div className="panel-dato">
            <strong>{notaTexto(global.studentAverage)}</strong>
            <span>Promedio estudiantes ({global.totalStudentEvaluations})</span>
          </div>
          <div className="panel-dato">
            <strong>{notaTexto(global.teacherAverage)}</strong>
            <span>Promedio docentes ({global.totalTeacherRatings})</span>
          </div>
        </div>
        {!hayEvaluaciones && (
          <p className="panel-sin-datos" style={{ margin: '1rem 0 0' }}>
            Todavía nadie evaluó al delegado.
          </p>
        )}
      </div>

      {periodos.map((p, i) => {
        const estado = estadoPeriodo(p);
        return (
          <div key={p.periodId} className="panel-tarjeta ciclo-bloque ciclo-resumen-periodo">
            <div className="ciclo-cabecera">
              <h3>Periodo {i + 1}</h3>
              <span className={`panel-pildora tono-${estado.tono}`}>{estado.etiqueta}</span>
            </div>
            <span className="ciclo-periodo-fechas">
              {fechaHoraCompleta(p.opensAt)} → {fechaHoraCompleta(p.closesAt)}
            </span>

            <div className="ciclo-columnas">
              <div className="ciclo-columna">
                <div className="ciclo-columna-titulo">
                  <strong>Estudiantes</strong>
                  <span>{p.totalStudentEvaluations} {p.totalStudentEvaluations === 1 ? 'evaluación' : 'evaluaciones'}</span>
                </div>
                <p className="ciclo-nota">{notaTexto(p.studentAverage)} <small>/ 10</small></p>
                <ListaComentarios comentarios={p.studentComments} />
              </div>
              <div className="ciclo-columna">
                <div className="ciclo-columna-titulo">
                  <strong>Docentes</strong>
                  <span>{p.totalTeacherRatings} {p.totalTeacherRatings === 1 ? 'valoración' : 'valoraciones'}</span>
                </div>
                <p className="ciclo-nota">{notaTexto(p.teacherAverage)} <small>/ 10</small></p>
                <ListaComentarios comentarios={p.teacherComments} conNota />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
