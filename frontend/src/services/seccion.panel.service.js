import api from './api';

// Secciones, matrículas y asignaciones del panel. Servicio propio de
// feature/panel-secciones: no editen los servicios de otros integrantes.
// Lo que se ENVÍA al backend va en español; lo que se RECIBE viene en
// inglés camelCase (courseName, studentName, active...).
// Las pantallas de este panel leen `activa`, así que `conActiva` la agrega a partir
// de `active` (secciones, matrículas y asignaciones llegan con `active` desde el backend).
const conActiva = (x) => ({ ...x, activa: x.activa ?? x.active });

// GET /secciones -> { secciones: [{ id, courseCode, courseName, academicPeriod, code, active }] }
// El docente ve solo sus secciones asignadas; el administrador, todas.
export const listarSecciones = () => api.get('/secciones').then((d) => d.secciones.map(conActiva));

// POST /secciones { codigoCurso, nombreCurso, periodoAcademico } -> 201 { seccion }
// El código de sección (SEC-XXXX) lo genera el backend.
export const crearSeccion = ({ codigoCurso, nombreCurso, periodoAcademico }) =>
  api.post('/secciones', { codigoCurso, nombreCurso, periodoAcademico }).then((d) => conActiva(d.seccion));

// GET /secciones/:id -> { seccion }. 403 si no se pertenece a la sección.
export const cargarSeccion = (id) => api.get(`/secciones/${id}`).then((d) => conActiva(d.seccion));

// PATCH /secciones/:id { activa }. activa = inscripciones abiertas (§3.1).
// Lo puede el docente responsable de la sección o el administrador.
export const cambiarInscripciones = (id, activa) =>
  api.patch(`/secciones/${id}`, { activa });

// GET /secciones/:id/matriculas ->
// { matriculas: [{ id, studentId, active, studentName, studentEmail }] }
export const listarMatriculas = (id) =>
  api.get(`/secciones/${id}/matriculas`).then((d) => d.matriculas.map(conActiva));

// POST /secciones/:id/matriculas { estudianteId } -> 201 { matricula }. Solo admin.
export const matricularEstudiante = (id, estudianteId) =>
  api.post(`/secciones/${id}/matriculas`, { estudianteId }).then((d) => conActiva(d.matricula));

// PATCH /matriculas/:id { activa }. Retirar o reactivar la matrícula. Solo admin.
export const cambiarMatricula = (id, activa) => api.patch(`/matriculas/${id}`, { activa });

// GET /secciones/:id/asignaciones ->
// { asignaciones: [{ id, teacherId, active, teacherName, teacherEmail }] }
export const listarAsignaciones = (id) =>
  api.get(`/secciones/${id}/asignaciones`).then((d) => d.asignaciones.map(conActiva));

// POST /secciones/:id/asignaciones { docenteId } -> 201 { asignacion }. Solo admin.
export const asignarDocente = (id, docenteId) =>
  api.post(`/secciones/${id}/asignaciones`, { docenteId }).then((d) => conActiva(d.asignacion));

// PATCH /asignaciones/:id { activa }. Solo admin.
export const cambiarAsignacion = (id, activa) => api.patch(`/asignaciones/${id}`, { activa });

// GET /usuarios?busqueda=&tipo= -> { usuarios: [{ id, nombre, correo, tipo, activa }] }
// Solo administrador: busca al estudiante o docente antes de matricularlo/asignarlo.
export function buscarPersonas({ busqueda = '', tipo = '' } = {}) {
  const consulta = new URLSearchParams();
  if (busqueda) consulta.set('busqueda', busqueda);
  if (tipo) consulta.set('tipo', tipo);
  const texto = consulta.toString();
  return api.get(`/usuarios${texto ? `?${texto}` : ''}`).then((d) => d.usuarios);
}