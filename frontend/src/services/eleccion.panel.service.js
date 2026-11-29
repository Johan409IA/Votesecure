import api from './api';

// Configuración electoral del panel (Elton). Cada integrante tiene su propio servicio:
// no editen los de otros.
//
// Lo que se ENVÍA va en español (seccionId, nombre, iniciaEn, cierraEn, matriculaId).
// Lo que se RECIBE viene en inglés camelCase (sectionId, name, startsAt, status...).

// GET /secciones/:id -> { seccion: { id, courseCode, courseName, academicPeriod, code, active } }
export const obtenerSeccion = (seccionId) => api.get(`/secciones/${seccionId}`).then((d) => d.seccion);

// GET /secciones/:id/matriculas -> { matriculas: [{ id, studentId, active, studentName, studentEmail }] }
export const listarMatriculas = (seccionId) =>
  api.get(`/secciones/${seccionId}/matriculas`).then((d) => d.matriculas);

// GET /elecciones?seccionId= -> { elecciones: [{ id, name, type, status, startsAt, endsAt, ... }] }
export const listarEleccionesDeSeccion = (seccionId) =>
  api.get(`/elecciones?seccionId=${seccionId}`).then((d) => d.elecciones);

// GET /elecciones/:id -> { election, candidacies, eligibilities }
export const obtenerEleccion = (id) => api.get(`/elecciones/${id}`);

// POST /elecciones { seccionId, nombre, iniciaEn, cierraEn } -> { eleccion } (nace en borrador)
export const crearEleccion = ({ seccionId, nombre, iniciaEn, cierraEn }) =>
  api.post('/elecciones', { seccionId, nombre, iniciaEn, cierraEn }).then((d) => d.eleccion);

// PATCH /elecciones/:id { nombre?, iniciaEn?, cierraEn? } — solo mientras está en borrador.
export const editarEleccion = (id, { nombre, iniciaEn, cierraEn }) =>
  api.patch(`/elecciones/${id}`, { nombre, iniciaEn, cierraEn });

// POST /elecciones/:id/candidaturas { matriculaId } -> { candidatura }
export const agregarCandidatura = (eleccionId, matriculaId) =>
  api.post(`/elecciones/${eleccionId}/candidaturas`, { matriculaId }).then((d) => d.candidatura);

// DELETE /elecciones/:id/candidaturas/:candidaturaId
export const quitarCandidatura = (eleccionId, candidaturaId) =>
  api.delete(`/elecciones/${eleccionId}/candidaturas/${candidaturaId}`);

// POST /elecciones/:id/habilitaciones { matriculaId } -> { habilitacion }
export const agregarHabilitacion = (eleccionId, matriculaId) =>
  api.post(`/elecciones/${eleccionId}/habilitaciones`, { matriculaId }).then((d) => d.habilitacion);

// DELETE /elecciones/:id/habilitaciones/:habilitacionId
export const quitarHabilitacion = (eleccionId, habilitacionId) =>
  api.delete(`/elecciones/${eleccionId}/habilitaciones/${habilitacionId}`);
