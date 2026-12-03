# Login, contraseñas cifradas, roles y control de acceso — VoteSecure

La aplicación **tiene inicio de sesión**, almacena las **contraseñas cifradas** con un hash seguro, define **tres roles con permisos distintos** y **bloquea el acceso** a cualquier recurso sin sesión iniciada o sin el permiso correspondiente. 

---

## 1. Login 

El login se hace con `POST /api/auth/login`, al que el usuario entrega exactamente **dos datos**:


| Dato           | Detalle                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| **Correo**     | Se normaliza en el backend (minúsculas, sin espacios) y se valida el formato según el tipo de cuenta. |
| **Contraseña** | Se verifica contra el hash almacenado (nunca se guarda ni se transmite en texto plano).               |


Con esos datos el backend:

1. Comprueba que la cuenta exista y esté **activa** (una cuenta desactivada no entra, aunque las credenciales sean correctas).
2. Verifica la contraseña contra su hash seguro (punto 2).
3. **Revoca cualquier sesión vigente** de esa cuenta y emite una nueva: una sola sesión activa por cuenta; si otra persona inicia sesión con la misma cuenta, el dispositivo anterior queda desconectado.
4. Entrega al navegador **dos cookies**: `votecure_sesion` (**HttpOnly** — JavaScript no puede leerla) y `votecure_csrf` (legible, usada para la protección CSRF).
5. Responde el perfil (`GET /api/auth/yo` incluye `tipo`), con el que el frontend decide qué pantallas mostrar. Los tres roles usan **el mismo formulario de login**.

Además, el endpoint está protegido con **rate limiting** (20 intentos por 15 minutos) para frenar ataques de fuerza bruta.

---

## 2. Contraseñas cifradas

- Las contraseñas **jamás se guardan en texto plano**: se almacena únicamente su **hash Argon2id** (librería `@node-rs/argon2`, el algoritmo recomendado actualmente) con **salt aleatorio**, en la columna `usuarios.hash_contrasena`.
- Argon2id es un hash de contraseña *lento por diseño*: aunque alguien obtenga la base de datos, no puede revertir el hash ni comparar contraseñas a velocidad masiva.
- La verificación en el login compara la contraseña recibida contra el hash almacenado de forma segura; nunca se descifra nada (un hash de contraseña no se "descifra", se recalcula y compara).
- Por extensión, el **token de sesión** también se protege igual: en la base de datos solo se guarda su **hash SHA-256** (`sesion_hash`), nunca el token en sí — robar la BD no permite suplantar sesiones.
- Regla mínima de robustez: toda contraseña debe tener **15 caracteres o más**.

---

## 3. Roles y permisos

Existen **tres roles mutuamente excluyentes**, con **un único rol por cuenta** (derivado del correo institucional al registrarse):


| Rol               | ¿Qué puede hacer?                                                                                                                                                                                                                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Estudiante**    | Registrarse y verificar su correo, **unirse a secciones** con el código de aula, ver sus secciones y elecciones activas, **votar** (un voto anónimo e irrevocable), ver resultados en vivo, y **evaluar al delegado** (nota 1–10 con comentario opcional).                                                            |
| **Docente**       | Sobre **sus secciones** (donde tiene asignación activa): crear secciones, bloquear inscripciones, **crear y gestionar elecciones** (candidaturas, padrón de votantes, programar, activar, cancelar, cerrar), **proclamar al delegado**, abrir **periodos de evaluación** y evaluar él mismo (comentario obligatorio). |
| **Administrador** | Todo lo anterior sobre **cualquier sección**, más sus funciones exclusivas: **activar/desactivar cuentas**, altas y bajas manuales de **matrículas**, **asignar/quitar docentes**, y **consultar la auditoría** electoral.                                                                                            |


Lo que cada rol **no** puede hacer también está definido: el estudiante no gestiona nada, el docente no toca secciones ajenas ni cuentas, y el administrador no vota ni evalúa delegados.

---

## 4. Bloqueo de acceso sin sesión o sin permisos

El bloqueo ocurre **en el backend**, en la capa de presentación, **antes** de que llegue a la lógica de negocio. Ninguna ruta protegida responde datos sin pasar por esta cadena de middlewares:

1. **`authenticate`** (`presentation/middleware/session.ts`): exige la cookie de sesión y la valida **contra la base de datos** en cada petición — comprueba que el hash exista, que no haya expirado y que no esté revocada. Sin sesión válida → **401 `NO_AUTENTICADO`**.
2. **`requireVerified`**: además de la sesión, exige el **correo verificado**; sin confirmar → 403. Casi toda la funcionalidad lo exige.
3. **`requireRole(...)`**: comprueba que el rol de la cuenta sea exactamente el que la ruta permite. Rol distinto → **403 `PROHIBIDO`** (por ejemplo, un estudiante que intente crear una elección).
4. **Autorización por pertenencia** (`application/policies.ts`): aunque el rol sea correcto, se valida la **relación con el recurso**: un docente solo gestiona secciones con asignación activa y un estudiante solo ve secciones con matrícula activa (`canManageSection`, `requireSectionAccess`). Un usuario ajeno recibe 403 aunque su rol sea válido.
5. **Protección CSRF**: toda operación mutante (`POST`/`PATCH`/`DELETE`) exige la cabecera `X-CSRF-Token` que empareja con la cookie de sesión; y el backend rechaza peticiones cuyo `Origin` no sea el dominio autorizado del frontend. Un sitio externo no puede hacer peticiones en nombre de un usuario con sesión.

Complementos que refuerzan el control de acceso:

- **En el frontend**, las rutas están protegidas: sin sesión o con rol incorrecto el usuario es redirigido al login o a su vista permitida. Pero esta es solo la primera barrera — **la decisión final siempre la toma el backend**, de modo que llamar a la API directamente (sin pasar por la interfaz) también resulta bloqueado.
- **Rate limits** en los endpoints sensibles (login, registro, unirse a sección, reenvío de correo).
- Las respuestas de error son uniformes: `{ "error": "NO_AUTENTICADO" | "PROHIBIDO", "mensaje": "..." }`, para que el frontend sepa si debe mandar al usuario al login (401) o mostrarle que no tiene permiso (403).

En resumen: **sin sesión no hay datos (401), y con sesión pero sin rol o sin pertenencia al recurso, tampoco (403)** — el bloqueo se aplica en el servidor para cada petición, no solo en la interfaz.