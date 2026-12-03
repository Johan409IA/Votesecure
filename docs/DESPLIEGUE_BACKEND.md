# Despliegue del backend

Cómo está desplegada el backend de VoteSecure en producción y cómo se conecta con el frontend (servido en **Cloudflare Pages** en `votesecureapp.com`). 

---

## 1. Crear el servicio

En **Render → New → Web Service**, conectado al repositorio `Johan409IA/Votesecure`:


| Configuración     | Valor                                   | Por qué                                                                                                                                                |
| ----------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Root Directory    | `backend`                               | El repo es monorepo (backend + frontend).                                                                                                              |
| Build Command     | `npm ci --include=dev && npm run build` | **`--include=dev` es obligatorio**: con `NODE_ENV=production` en el entorno, `npm ci` se salta las devDependencies y `tsc` no existiría para compilar. |
| Start Command     | `npm start`                             | Ejecuta `node dist/src/index.js` (el build de TypeScript).                                                                                             |
| Health Check Path | `/api/salud`                            | Endpoint público que devuelve 200 (definido en `index.routes.ts`). Render considera el servicio sano solo si responde.                                 |
| Region            | Virginia (US East)                      | La base de datos está en Supabase `us-east-1`; minimiza la latencia API ↔ BD.                                                                          |
| NODE\_VERSION     | `22`                                    | Coincide con la versión usada en desarrollo (`@types/node` 22).                                                                                        |




## 2. Variables de entorno

Se configura las variables de entorno en el servicio. Todas son **obligatorias** (el servidor aborta el arranque si falta alguna):


| Variable                    | Valor / ejemplo                                               | Notas                                                                                                            |
| --------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                  | `production`                                                  | Activa cookies `Secure` y el envío real por Resend.                                                              |
| `TRUST_PROXY_HOPS`          | `1`                                                           | Render pone un proxy delante; sin esto el rate-limiting ve la IP del proxy y no la del cliente.                  |
| `FRONTEND_URL`              | `https://votesecureapp.com`                                   | Debe coincidir exacto con el origen del frontend: CORS y CSRF comparan contra este valor.                        |
| `DATABASE_API_URL`          | Cadena del **pooler transaccional** de Supabase (puerto 6543) | `db.ts` abre cada operación con `SET LOCAL ROLE votesecure_api` dentro de una transacción, seguro con PgBouncer. |
| `SUPABASE_URL`              | URL del proyecto                                              | Para publicar resultados en Supabase Realtime.                                                                   |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave service\_role                                           | **Solo backend**                                                                                                 |
| `REALTIME_CANAL_SECRETO`    | Cadena aleatoria ≥ 32 caracteres                              | Firma los tickets efímeros de los canales de resultados en vivo.                                                 |
| `SESION_TTL_HORAS`          | `12`                                                          | Vida de la cookie de sesión.                                                                                     |
| `RESEND_API_KEY`            | Clave `re_…`                                                  | Obligatoria en producción; envía los correos de verificación.                                                    |
| `REMITENTE_CORREO`          | `seguridad@votesecureapp.com`                                 | **Correo puro**: `env.ts` lo valida con `z.email()` y un formato compuesto rompe el arranque.                    |


## 3. Dominio propio

1. En el servicio: **Settings → Custom Domains → Add** `api.votesecureapp.com`.
2. En el DNS de **Cloudflare**, crear el registro que Render indique:
   ```
    Tipo: CNAME | Nombre: api | Destino: votesecure-api-<sufijo>.onrender.com
    Proxy: DNS-only (nube gris) durante la validación
   ```
3. Cuando Render verifique el dominio y emita su certificado, el CNAME puede pasarse a **proxied** (naranja); con el modo SSL/TLS **Full (strict)** de la zona funciona cifrado de punta a punta.

El resultado: la API responde en `https://api.votesecureapp.com` (`/api/salud` para comprobarla).

## 4. Cómo se conecta con el frontend

- El frontend (Cloudflare Pages, `votesecureapp.com`) construye la base de la API desde la variable `VITE_API_URL` (`frontend/src/services/api.js`):
`API_BASE = ${VITE_API_URL ?? ''}/api` → en producción vale `https://api.votesecureapp.com/api`. 
- **CORS:** el backend solo acepta peticiones cuyo `Origin` sea exactamente `FRONTEND_URL` (`app.ts`).
- **Sesión y CSRF:** el login emite dos cookies emitidas por `api.votesecureapp.com` — `votecure_sesion` (HttpOnly) y `votecure_csrf` (legible). Como ambos hostnames comparten el sitio `votesecureapp.com`, las cookies `SameSite=Lax` viajan sin problema entre subdominios. En cada mutación el frontend reenvía `X-CSRF-Token` con el valor de la cookie CSRF.
- **Correo:** los enlaces de verificación apuntan a `FRONTEND_URL/verificar-correo`, y ese endpoint del frontend llama de vuelta a la API para confirmar el token.