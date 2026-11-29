import api from './api';

// POST /elecciones/:id/programar — exige al menos 2 candidaturas.
export const programarEleccion = (id) => api.post(`/elecciones/${id}/programar`);

// POST /elecciones/:id/activar — solo entre la hora de inicio y la de cierre.
// Congela candidaturas y padrón (habilita a todos los matriculados activos y verificados).
export const activarEleccion = (id) => api.post(`/elecciones/${id}/activar`);

// POST /elecciones/:id/cancelar { motivo } — motivo de 1 a 500 caracteres.
export const cancelarEleccion = (id, motivo) => api.post(`/elecciones/${id}/cancelar`, { motivo });

// POST /elecciones/:id/cerrar — cierre anticipado: cuenta los votos y publica el resultado.
export const cerrarEleccion = (id) => api.post(`/elecciones/${id}/cerrar`);

// POST /elecciones { seccionId, nombre, iniciaEn, cierraEn, tipo: 'repeticion', eleccionOrigenId }
// Solo si la elección de origen está cancelada o cerrada sin votos. -> { eleccion }
export const crearRepeticion = ({ seccionId, nombre, iniciaEn, cierraEn, eleccionOrigenId }) =>
  api
    .post('/elecciones', { seccionId, nombre, iniciaEn, cierraEn, tipo: 'repeticion', eleccionOrigenId })
    .then((d) => d.eleccion);

// GET /elecciones?seccionId= -> { elecciones: [...] } (para saber si ya existe una repetición)
export const listarEleccionesSeccion = (seccionId) =>
  api.get(`/elecciones?seccionId=${seccionId}`).then((d) => d.elecciones);
