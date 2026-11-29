// Cliente HTTP de VoteSecure.
// El backend usa sesiones por cookie HttpOnly (votecure_sesion) y protección CSRF:
// en cada petición que modifica datos hay que enviar la cabecera X-CSRF-Token
// con el valor de la cookie votecure_csrf (doble envío).
// En desarrollo, Vite redirige /api al backend (puerto 3000), por eso la
// base es relativa y el navegador trata todo como mismo origen.
// En producción, VITE_API_URL es el host del backend (p. ej.
// https://api.votesecureapp.com); /api se añade aquí para ambos casos.

export const API_BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`;

const BASE = API_BASE;
const COOKIE_CSRF = 'votecure_csrf';

export const EVENTO_SESION_EXPIRADA = 'votesecure:sesion-expirada';

export class ApiError extends Error {
  constructor(status, codigo, mensaje) {
    super(mensaje);
    this.name = 'ApiError';
    this.status = status; // código HTTP (0 = sin conexión)
    this.codigo = codigo; // VALIDACION, NO_AUTENTICADO, PROHIBIDO, NEGOCIO, LIMITE...
  }
}

// Traducción de mensajes técnicos del backend a lenguaje de usuario.
// El backend mantiene sus textos originales (útiles para logs y soporte);
// aquí solo se traducen los que un estudiante o docente no puede entender.
// El resto (reglas de negocio ya legibles) pasa tal cual.
const TRADUCCIONES = [
  // Cookie de sesión sin su par CSRF (navegador con datos viejos o shields).
  [/token csrf/i,
    'Tu sesión quedó desactualizada. Actualiza la página e inténtalo de nuevo.'],
  // Origen distinto a FRONTEND_URL (otro puerto o dominio).
  [/origen no autorizado/i,
    'No pudimos validar tu conexión con el servidor. Actualiza la página o vuelve a iniciar sesión.'],
  // Foto de perfil con formato/peso inválido.
  [/jpeg en base64|no es un jpeg valido/i,
    'La imagen no es válida. Usa una foto en formato JPG y de tamaño menor.'],
  // Cierre con participantes != votos (error interno del sistema).
  [/inconsistencia/i,
    'Detectamos un problema al cerrar la elección. Avisa al docente o al administrador.'],
  // Padrón congelado tras activar la elección.
  [/padron y las candidaturas|configuracion electoral/i,
    'La votación ya comenzó y el padrón quedó congelado: ya no admite cambios.'],
  // Reintento de marca ha_votado.
  [/marca de participacion/i,
    'Ya registramos tu participación en esta elección.'],
  // registrar_voto rechazó al votante.
  [/no habilitado o voto ya registrado/i,
    'No pudimos registrar tu voto: no estás habilitado en esta elección o ya votaste.'],
  // Violación de llave foránea.
  [/referencia invalida/i,
    'Ese registro ya no existe o está vinculado a otros datos. Actualiza la página e inténtalo de nuevo.'],
  // Violación de CHECK genérica.
  [/no cumplen las reglas del sistema/i,
    'Los datos enviados no son válidos. Actualiza la página e inténtalo de nuevo.'],
  // Campos internos (hashes) en mensajes.
  [/hash de/i,
    'Los datos de la cuenta no son válidos. Contacta al administrador.'],
];

function mensajeAmigable(status, codigo, mensaje, rutaAuth) {
  if (status === 0) {
    return 'No se pudo conectar con el servidor. Inténtalo de nuevo en unos minutos.';
  }
  if (status >= 500) {
    return 'Tuvimos un problema con el servidor. Inténtalo de nuevo en unos minutos.';
  }
  if (status === 401 && !rutaAuth) {
    return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  }
  const texto = mensaje ?? '';
  for (const [patron, amistoso] of TRADUCCIONES) {
    if (patron.test(texto)) return amistoso;
  }
  return texto || 'Ocurrió un error inesperado.';
}

function leerCookie(nombre) {
  const par = document.cookie.split('; ').find((c) => c.startsWith(`${nombre}=`));
  return par ? decodeURIComponent(par.slice(nombre.length + 1)) : null;
}

async function solicitar(metodo, ruta, cuerpo) {
  const headers = { Accept: 'application/json' };
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (metodo !== 'GET') {
    const csrf = leerCookie(COOKIE_CSRF);
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  let respuesta;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      headers,
      credentials: 'include',
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ApiError(0, 'RED', 'No se pudo conectar con el servidor. Inténtalo de nuevo en unos minutos.');
  }

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    // respuesta sin cuerpo JSON
  }

  if (!respuesta.ok) {
    const sinRespuestaUtil = datos === null && respuesta.status >= 500;
    const mensajeOriginal = sinRespuestaUtil
      ? null
      : datos?.mensaje;
    // Un 401 en una ruta que no es de /auth significa que la sesión caducó.
    // En /auth/login (credenciales malas) o /auth/yo (sin sesión) es normal.
    const rutaAuth = ruta.startsWith('/auth/');
    if (respuesta.status === 401 && !rutaAuth) {
      window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
    }
    throw new ApiError(
      respuesta.status,
      datos?.error ?? 'DESCONOCIDO',
      mensajeAmigable(respuesta.status, datos?.error, mensajeOriginal, rutaAuth)
    );
  }
  return datos;
}

const api = {
  get: (ruta) => solicitar('GET', ruta),
  post: (ruta, cuerpo) => solicitar('POST', ruta, cuerpo ?? {}),
  patch: (ruta, cuerpo) => solicitar('PATCH', ruta, cuerpo ?? {}),
  delete: (ruta) => solicitar('DELETE', ruta),
};

export default api;
