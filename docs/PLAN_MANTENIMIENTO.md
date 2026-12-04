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

---

## 4. El ciclo de monitoreo: recolectar, guardar, mostrar, avisar y actuar

Monitorear **no es una revisión de una sola vez: es un ciclo que se repite**. Aplicado a VoteSecure, cada paso del ciclo se apoya en las herramientas que el proyecto ya tiene:

### 1. Recolectar — la aplicación y el equipo generan registros y métricas

El propio backend genera la materia prima del monitoreo en cada petición y cada operación:

- Los **logs de pino** en sus tres niveles (`INFO` / `WARN` / `ERROR`): access log de cada petición HTTP (con `requestId`, método, ruta, código de estado y duración), eventos de negocio y errores con stack trace.
- Las **métricas derivadas de esos logs**: duración de las peticiones (`duracionMs`, con aviso `WARN` al superar 1 000 ms), proporción de respuestas 5xx, rechazos por rate limit o CSRF.
- La **tabla `eventos_auditoria`**: el registro electoral (activación, cancelación, cierre/publicación) generado por la base de datos.
- El **health check** `/api/salud`, consultado periódicamente por Render.

### 2. Guardar — los datos se almacenan para revisarlos después

- **Render** captura toda la salida estándar del backend y la conserva en su panel con búsqueda, según la retención del plan contratado.
- **`eventos_auditoria`** vive en PostgreSQL con triggers de inmutabilidad: es el almacenamiento permanente y confiable de la evidencia electoral, fuera del alcance de la aplicación.
- Los **respaldos de Supabase** protegen el histórico de datos ante pérdida o desastre.

### 3. Mostrar — un tablero o reporte muestra los valores

- El **panel de Logs de Render** es el tablero principal: permite filtrar por nivel (`error`/`warn`), texto (ej. `requestId`) y rango de tiempo — exactamente la vista que usa la rutina de revisión de la sección 3.
- El **dashboard del servicio en Render** muestra el estado general: si el health check está en verde, los despliegues recientes y los reinicios del servicio.
- Sobre `eventos_auditoria` se pueden generar **reportes por consulta SQL** (ej. elecciones cerradas con inconsistencias, historial de una elección).

### 4. Avisar — una alerta llega cuando un valor pasa su límite

Los avisos del proyecto se apoyan en los umbrales ya definidos:

- **Health check en rojo:** si `/api/salud` deja de responder, Render marca el servicio como no sano y notifica — es la alerta de disponibilidad.
- **Fallos de despliegue:** Render avisa cuando un deploy falla o reinicia inesperadamente.
- **Umbrales de la aplicación:** una petición que supera 1 000 ms genera `WARN Peticion lenta`; una discrepancia `participantes ≠ votos` al cerrar una elección aborta el cierre — y si ocurre, es un incidente que exige revisión inmediata; lo mismo vale para un `ERROR` en los logs.

### 5. Actuar — el equipo corrige el problema y vuelve a observar

- Corregir siguiendo la rutina de la sección 3.2: correlacionar con `requestId`, contrastar con `eventos_auditoria`, aplicar el arreglo y verificarlo.
- Si el problema lo introdujo un despliegue reciente, **revertir el commit en `main`** para restaurar la versión anterior (sección 2.3).
- Desplegar la corrección y **volver al paso 1**: los nuevos logs y el health check en verde confirman que el problema quedó resuelto — y el ciclo continúa.

> **En resumen:** recolectar (pino + auditoría + health check) → guardar (Render + PostgreSQL) → mostrar (panel de Render + reportes) → avisar (health check, fallos de deploy, umbrales WARN/ERROR) → actuar (corregir, verificar y volver a observar). Cada vuelta del ciclo deja el sistema mejor conocido y más estable.

---

## 5. Plan de monitoreo: qué vigilamos, dónde se registra y quién responde

El plan muestra **qué vigilaremos, cómo lo registraremos y quién responde**. Cada fila tiene un límite claro de alerta y una persona responsable con nombre:

| # | Qué vigilamos | Dónde se registra | Límite de la alerta | Quién responde |
|---|---|---|---|---|
| 1 | **Disponibilidad de la API** (backend en Render) | Health check `/api/salud` + dashboard de Render | Sin respuesta durante más de 1 min | **Johan Castillon Ruiz** |
| 2 | **Tiempo de respuesta** de las peticiones | Log del servidor (`WARN Peticion lenta` en el access log, umbral 1 000 ms) | Más de 2 s sostenidos durante 5 min, o `Peticion lenta` en más del 10 % de las peticiones | **Jhonatan Navarro Lopez** |
| 3 | **Aparición de `ERROR`** en la aplicación (errores no controlados, fallos del planificador) | Log de la aplicación (panel de Logs de Render, nivel `error`) | Más de 1 `ERROR` por minuto, o cualquier error nuevo tras un despliegue | **Tatiana Rojas Caldas** |
| 4 | **Fallos del envío de correos** (Resend) en registro y verificación | Log de la aplicación (`application/services/mail.ts` registra el fallo) | Más de 3 fallos de envío en 1 hora | **Elton Vacas Neyra** |
| 5 | **Consistencia del proceso electoral** (cierre con `participantes ≠ votos`, violaciones de las reglas de `votesecure_api`) | Log del planificador + tabla `eventos_auditoria` (reporte por SQL) | Cualquier ocurrencia: es un incidente inmediato | **Dalia Pariachi Herrera** |

**Criterios que cumple la tabla:** cada fila tiene un **límite claro** (un tiempo máximo, una frecuencia o una regla de "cualquier ocurrencia"), y cada alerta tiene una **persona responsable con nombre**, que ejecuta el paso "Actuar" del ciclo de monitoreo (sección 4): investigar con el `requestId`, corregir, verificar y volver a observar.

### Buenas prácticas de monitoreo aplicadas al proyecto

Un buen monitoreo registra lo necesario, **no expone datos** y **no llena el disco**:

1. **Registramos lo importante:** cada inicio de sesión, cambio de contraseña, voto emitido (vía auditoría), activación/cierre de elecciones y todos los errores quedan en los logs o en `eventos_auditoria`.
2. **Usamos los niveles correctos:** `INFO` (operación normal), `WARN` (anormal pero recuperable, ej. `Peticion lenta`) y `ERROR` (requiere revisión) — definidos en la sección 3.1.
3. **No escribimos contraseñas ni datos personales en los registros:** los logs nunca incluyen contraseñas, hashes, tokens, cookies ni la identidad de quien votó; el voto es anónimo por diseño y la auditoría nunca vincula votante con voto — el monitoreo respeta esa misma regla.
4. **Definimos un límite y una alerta clara para cada métrica:** es la tabla de arriba (tiempo de respuesta, disponibilidad, frecuencia de errores, consistencia electoral).
5. **Borramos o archivamos los registros viejos:** los logs de aplicación se rigen por la retención del plan de Render (no llenan disco propio); `eventos_auditoria` es la excepción deliberada: como evidencia electoral se conserva de forma permanente e inmutable.
6. **Asignamos una persona responsable de cada alerta:** la columna "Quién responde" de la tabla; su deber es atender el aviso y ejecutar el ciclo hasta cerrarlo.