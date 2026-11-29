import api from './api';
// GET /evaluaciones/delegado?seccionId=
//   -> { delegacion: { id, delegateName, delegateStudentId, startsAt, endsAt },
//        periodoAbierto: { id, opensAt, closesAt, instructions } | null }
// Responde 404 si la sección todavía no tiene delegado vigente.
export const verDelegadoDeSeccion = (seccionId) =>
  api.get(`/evaluaciones/delegado?seccionId=${seccionId}`);

// GET /evaluaciones/resumen?seccionId=  (docente de la sección o administrador)
//   -> { resumen: { delegationId, delegateName,
//        periodos: [{ periodId, opensAt, closesAt, instructions,
//                     studentAverage, totalStudentEvaluations, studentComments: [texto],
//                     teacherAverage, totalTeacherRatings, teacherComments: [{ grade, comment }] }],
//        global: { studentAverage, totalStudentEvaluations, teacherAverage, totalTeacherRatings } } }
export const resumenEvaluaciones = (seccionId) =>
  api.get(`/evaluaciones/resumen?seccionId=${seccionId}`).then((d) => d.resumen);

// POST /evaluaciones/periodos { delegacionId, abreEn, cierraEn, instrucciones } -> { periodoId }
// Reglas de la base de datos: máximo 3 periodos por delegación, sin solaparse y dentro de la
// vigencia de la delegación. Las instrucciones llevan de 20 a 1000 caracteres.
export const crearPeriodoEvaluacion = ({ delegacionId, abreEn, cierraEn, instrucciones }) =>
  api.post('/evaluaciones/periodos', { delegacionId, abreEn, cierraEn, instrucciones });
