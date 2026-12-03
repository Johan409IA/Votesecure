# Plan de mantenimiento — VoteSecure

Plan de mantenimiento aplicado al proyecto: respaldos de la base de datos, actualizaciones (dependencias y despliegue) y revisión de errores (logs). Cada punto indica qué existe hoy y qué procedimiento se sigue.

---

## 1. Respaldos de la base de datos

**Estado actual:** la base de datos vive en **Supabase** (PostgreSQL, `us-east-1`). El proyecto ejecuta la protección en los mecanismos de la plataforma y en el esquema versionado en el repositorio.


| Mecanismo                                       | Frecuencia                             | Qué cubre                                                 | Responsable          |
| ----------------------------------------------- | -------------------------------------- | --------------------------------------------------------- | -------------------- |
| Respaldos automáticos de Supabase (plan actual) | Diarios                                | Toda la base: tablas, funciones `SECURITY DEFINER`, roles | Plataforma Supabase  |
| Versionado del esquema SQL en el repositorio    | En cada cambio (`backend/sql/00*.sql`) | Definición completa del esquema                           | Equipo de desarrollo |
| `pg_dump` manual antes de cambios de esquema    | Puntual, previo a migraciones          | Instantánea puntual de datos                              | Equipo de desarrollo |


**Procedimiento:**

1. **Antes de cualquier cambio de esquema** (`backend/sql/`), exportar un respaldo:
   ```bash
     pg_dump "$DATABASE_API_URL" -Fc -f backup_pre_migracion_$(date +%Y%m%d).dump
   ```
2. **Restauración de prueba** al menos una vez por ciclo electoral: restaurar el `.dump` en un proyecto Supabase de staging y ejecutar `npm run smoke` contra él para validar que el flujo completo funciona.
3. **El esquema es reproducible:** `backend/sql/` contiene la secuencia completa de migraciones; `npm run db:aplicar` reconstruye la base desde cero. Es el respaldo estructural de último recurso.

---

## 2. Actualizaciones

**Estado actual:** el despliegue está documentado en `docs/DESPLIEGUE_BACKEND.md` (Render + Cloudflare Pages). Las dependencias están **fijadas por versión exacta** en `backend/package.json`. Toda actualización es deliberada y verificada.

### 2.1 Dependencias del backend

1. Revisar versiones nuevas (principalmente `express`, `pg`, `@supabase/supabase-js`, `zod`, `argon2`) y `npm audit` para vulnerabilidades.
2. Actualizar **una dependencia a la vez**, editando la versión exacta en `package.json` (el proyecto no usa `^` ni `~`).
3. Ejecutar la batería de verificación completa antes de subir:
   ```bash
     npm ci && npm run lint && npm run deps:check && npm test && npm run build
   ```
   - `npm run lint`: estilo y errores estáticos.
   - `npm run deps:check` (dependency-cruiser): valida que no se rompan las capas (presentación → aplicación → datos).
   - `npm test`: unitarias + integración.
   - `npm run build`: compilación de TypeScript estricto.
4. Verificación de flujo completo con `npm run smoke` contra la base de desarrollo.

### 2.2 Dependencias del frontend

Frontend en React + Vite, desplegado en Cloudflare Pages: mismo criterio de versiones fijadas, verificado con el build del frontend antes de cada despliegue.

### 2.3 Despliegue de actualizaciones

1. Push a `main` → Render reconstruye el backend (`npm ci --include=dev && npm run build`) y Cloudflare Pages el frontend.
2. **Health check:** Render comprueba `/api/salud`; si falla, el despliegue no se marca sano.
3. Verificación post-despliegue: `https://api.votesecureapp.com/api/salud` y un inicio de sesión real desde `votesecureapp.com`.
4. Si una actualización introduce un error grave, **revertir el commit en** `main` y dejar que Render redespliegue la versión anterior.

---

## 3. Revisión de errores (logs)

**Estado actual:** el backend usa **pino** (`backend/src/config/logger.ts`) con dos modos:

- **Desarrollo:** nivel `debug`, salida legible con `pino-pretty`.
- **Producción:** nivel `info` (configurable con `LOG_LEVEL`), JSON estructurado en stdout, que **Render captura y expone en su panel de Logs** (con filtrado por texto, nivel y tiempo).

### 3.1 Los tres tipos de log

La aplicación maneja los tres niveles estándar, cada uno con una semántica clara:


| Nivel   | Cuándo se usa                                      | Ejemplos reales del proyecto                                                                                                                                                                                                                      |
| ------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INFO`  | Todo funciona como se espera                       | `Peticion atendida` (access log de cada petición HTTP con su duración), login o cambio de contraseña exitosos, elección activada/cerrada por el planificador, arranque del servidor                                                               |
| `WARN`  | Algo anormal, pero la aplicación sigue funcionando | `Peticion lenta` (petición que supera 1 000 ms, umbral configurable con `PETICION_LENTA_MS`), `Inscripcion con codigo inexistente`, `No se pudo publicar el resultado en vivo tras el voto` (el voto ya quedó registrado, solo falla la difusión) |
| `ERROR` | Algo falló y necesita revisión                     | `Error no controlado` (middleware de errores, con stack trace), fallo del ciclo completo del planificador, promesa rechazada sin manejar, fallo del arranque del backend                                                                          |




### 3.2 Qué haremos al momento de revisar los errores

1. **Filtrar por nivel, en orden de gravedad:** primero `ERROR` (fallos que requieren corrección), luego `WARN` (patrones anormales: peticiones lentas repetidas, rechazos de validación inusuales). `INFO` solo sirve de contexto.
2. **Correlacionar con `requestId`:** cada petición lleva un identificador único (`X-Request-Id`) que aparece en el access log y en el log de errores; permite ir de la petición que falló a su causa sin ambigüedad.
3. **Contrastar con la auditoría del dominio:** si el error afecta al proceso electoral, revisar `eventos_auditoria` para saber qué acción lo precedió (sin exponer nunca vínculos votante-voto).
4. **Corregir y verificar:** aplicar el arreglo y re-ejecutar la batería (`npm run lint && npm run deps:check && npm test && npm run build`) antes de desplegar.

Además existen dos puntos de observación en el código:


| Punto                 | Archivo                                             | Qué registra                                        |
| --------------------- | --------------------------------------------------- | --------------------------------------------------- |
| Access log            | `backend/src/presentation/middleware/access-log.ts` | Cada petición HTTP (método, ruta, código, duración) |
| Middleware de errores | `backend/src/presentation/middleware/errors.ts`     | Errores no capturados antes de responder al cliente |


Otras fuentes de diagnóstico:

- **`eventos_auditoria`** (base de datos): eventos de seguridad del dominio (login, activación, cierre de elección…). Es la evidencia de auditoría electoral, complementaria a los logs de aplicación.
- **Health check** `/api/salud`: señal de disponibilidad que Render consulta periódicamente.

**Rutina de revisión:**


| Frecuencia           | Acción                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tras cada despliegue | Revisar logs de Render (errores `level >= error`, stack traces) y confirmar el health check en verde                                                                            |
| Semanal              | Filtrar logs por nivel `error`/`warn`; buscar patrones: errores 5xx repetidos, fallos de conexión a la BD (pooler/PgBouncer), rechazos de CORS/CSRF                             |
| Ante incidente       | Correlacionar access log (petición que falló) con middleware de errores (causa) y `eventos_auditoria` (qué usuario/acción lo precedió, sin exponer nunca vínculos votante-voto) |
| Por ciclo electoral  | Verificar que `LOG_LEVEL=info` está activo en producción y que los logs de Render se conservan el tiempo necesario (plan de Render)                                             |


**Qué se vigila especialmente:**

- Violaciones de las reglas de `votesecure_api` (intentos de lectura de `votos` o escritura en `eventos_auditoria` bloqueados por Postgres → aparecen como errores SQL en logs).
- Discrepancias `participantes` vs `votos` al cierre de una elección (el cierre exige igualdad; un desfase es un incidente a investigar).
- Fallos del envío de correos (Resend) en el registro de usuarios.