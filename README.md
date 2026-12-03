<div align="center">

# VoteSecure

**Elecciones académicas ordenadas, confidenciales y verificables**

![Estado](https://img.shields.io/badge/estado-terminado%20y%20en%20producci%C3%B3n-brightgreen?style=for-the-badge)
![Arquitectura](https://img.shields.io/badge/arquitectura-por%20capas-blue?style=for-the-badge)
![Equipo](https://img.shields.io/badge/equipo-5%20integrantes-green?style=for-the-badge)

</div>

---

VoteSecure es una aplicación para organizar y desarrollar procesos electorales académicos de manera ordenada, confidencial y verificable. Permite elegir al **delegado de cada sección** mediante votación electrónica —con voto anónimo, único e irrevocable—, publicar resultados en vivo durante la clase, proclamar al ganador y **evaluar su desempeño** durante el ciclo. Sustituye el conteo a mano alzada por un proceso auditable de punta a punta.



## Tabla de contenido

- [Funcionalidades](#funcionalidades)
- [Tecnologías](#tecnologías)
- [Arquitectura por capas](#arquitectura-por-capas)
- [Cómo ejecutar el proyecto](#cómo-ejecutar-el-proyecto)
- [Despliegue](#despliegue)
- [Documentación](#documentación)
- [Principios del proyecto](#principios-del-proyecto)
- [Integrantes](#integrantes)

---

## Funcionalidades

El sistema define **tres roles** con permisos distintos (derivados del correo institucional):

**Estudiante — participa**

- Registrarse con correo institucional y verificarlo por correo electrónico.
- Unirse a una sección con su código de aula (`SEC-XXXX`).
- Ver sus secciones y las elecciones activas de cada una.
- **Votar**: un voto anónimo, atómico e irrevocable, solo si figura en el padrón habilitado.
- Ver **resultados en vivo** durante la votación y los finales al cierre.
- **Evaluar al delegado** (nota 1–10 + comentario opcional) en cada periodo de evaluación.

**Docente — organiza y dirige** (sobre sus secciones)

- Crear secciones y bloquear inscripciones.
- Crear elecciones (principales, de desempate o repetición) con candidaturas y padrón de votantes.
- Gestionar el ciclo electoral completo: **programar → activar → cerrar** (manual o automático por horario) → **proclamar delegado**.
- Abrir periodos de evaluación y evaluar él mismo al delegado (comentario obligatorio).
- Ver resultados como **proyector de aula** y el resumen de evaluaciones (comentarios anonimizados).

**Administrador — administra globalmente**

- Todo lo anterior sobre cualquier sección.
- Activar/desactivar cuentas, altas y bajas de matrículas, asignación de docentes.
- Consultar la **auditoría electoral** inmutable de cualquier elección.

Transversal a los tres roles: inicio de sesión único con contraseñas cifradas (Argon2id), sesión revocable, verificación de correo, control de acceso por rol y pertenencia en cada endpoint, y registro de auditoría de todo el ciclo electoral.

---

## Tecnologías


| Componente    | Tecnología                                                                          |
| ------------- | ----------------------------------------------------------------------------------- |
| Backend       | Node.js + Express 4 + TypeScript estricto, Zod (validación)                         |
| Base de datos | PostgreSQL en Supabase (funciones `SECURITY DEFINER`, roles de mínimos privilegios) |
| Frontend      | React + Vite                                                                        |
| Tiempo real   | Supabase Realtime Broadcast (resultados en vivo con tickets efímeros)               |
| Correo        | Resend (verificación de cuentas)                                                    |
| Contraseñas   | Argon2id                                                                            |
| Pruebas       | Vitest (unitarias + integración)                                                    |


---

## Arquitectura por capas

El backend sigue una **arquitectura por capas** con dependencias en una sola dirección, verificada automáticamente con dependency-cruiser (`npm run deps:check`):

```mermaid
flowchart TD
    A["Capa de presentación<br>(rutas, DTOs Zod, middlewares)"] --> B["Capa de aplicación y negocio<br>(casos de uso, políticas, servicios)"]
    B --> C["Capa de acceso a datos<br>(repositorios, único lugar con SQL)"]
    C --> D["PostgreSQL en Supabase"]
    C -.->|respuesta| B
    B -.->|respuesta| A
```

- **Presentación** (`backend/src/presentation`): recibe las solicitudes HTTP, valida la entrada con Zod y verifica quién usa el sistema y qué puede hacer (sesión, rol, CSRF).
- **Aplicación y negocio** (`backend/src/application`): aplica las reglas del proceso electoral — elegibilidad, voto único, relación elección-sección, cierre coherente y publicación de resultados — y coordina los servicios técnicos (correo, tiempo real, planificador).
- **Acceso a datos** (`backend/src/data`): consulta y conserva la información. Opera con el rol de mínimos privilegios `votesecure_api`; la lógica electoral crítica vive en funciones `SECURITY DEFINER` de la propia base de datos, que garantizan la atomicidad del voto y la inmutabilidad de resultados y auditoría.

<details>
<summary><b>Ver ejemplo: emisión de un voto</b></summary>
<br>

Al votar, la capa de presentación valida la sesión, el rol y la entrada; la de negocio comprueba la habilitación y la ventana de votación; y la de datos invoca `registrar_voto`, que en **una sola transacción** bloquea la fila del padrón, marca la participación e inserta el voto **sin guardarlo vinculado a la identidad del votante** — el doble voto es estructuralmente imposible.

</details>

---

## Cómo ejecutar el proyecto

**Requisitos:** Node.js 22, un proyecto de Supabase con el esquema aplicado.

### Backend

```bash
cd backend
npm ci                      # instalar dependencias
npm run db:aplicar          # aplicar el esquema SQL a la base de datos
npm run admin:provisionar -- --correo <correo> --nombre <nombre> --contrasena <clave 15+>
                            # crear el administrador (única vía; envía verificación por correo)
npm run seed:demo -- --contrasena <clave 15+>   # (opcional) datos de demostración
npm run dev                 # servidor de desarrollo en http://localhost:3000
```

Otras herramientas útiles:


| Comando                               | Qué hace                                           |
| ------------------------------------- | -------------------------------------------------- |
| `npm test`                            | Pruebas unitarias + de integración                 |
| `npm run lint` / `npm run deps:check` | Estilo y verificación de la arquitectura por capas |
| `npm run build` / `npm start`         | Compilar TypeScript y ejecutar en producción       |
| `npm run smoke`                       | Recorrer el flujo electoral completo con rollback  |
| `npm run demo:limpiar`                | Eliminar los datos de demostración                 |


El backend se configura con variables de entorno (`.env`): `DATABASE_API_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `REALTIME_CANAL_SECRETO`, `FRONTEND_URL`, `RESEND_API_KEY`, entre otras — detalle completo en `docs/MANUAL_BACKEND.md` §10.

### Frontend

```bash
cd frontend
npm ci
npm run dev      # http://localhost:5173 (redirige /api al backend local)
npm run build    # compilación de producción
```

Solo requiere `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `frontend/.env.local` (plantilla en `frontend/.env.example`).

---

## Despliegue

La aplicación está desplegada y funcionando en producción:


| Componente    | Plataforma               | Detalle                                                                                                   |
| ------------- | ------------------------ | --------------------------------------------------------------------------------------------------------- |
| Backend       | **Render** (Web Service) | Auto-deploy en push a `main`; build `npm ci --include=dev && npm run build`; health check en `/api/salud` |
| Frontend      | **Cloudflare Pages**     | `votesecureapp.com`, sirve la SPA y consume la API                                                        |
| Base de datos | **Supabase**             | PostgreSQL en `us-east-1`, con respaldos automáticos                                                      |


El dominio `api.votesecureapp.com` apunta al backend; frontend y API se comunican con cookies de sesión (`SameSite`) y CSRF. 

---

## Principios del proyecto


| Principio                  | Descripción                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **Confidencialidad**       | El voto es anónimo por diseño: la tabla `votos` no guarda identidad y el rol de la API no puede leerla.              |
| **Participación válida**   | Solo vota quien está habilitado en el padrón congelado; el doble voto es estructuralmente imposible.                 |
| **Integridad**             | Los resultados publicados son una instantánea inmutable; el cierre exige consistencia entre participaciones y votos. |
| **Trazabilidad**           | Todo el ciclo electoral queda registrado en una auditoría inmutable gestionada por la base de datos.                 |
| **Organización académica** | Elecciones y evaluaciones vinculadas a cursos, secciones y periodos académicos.                                      |


---

## Integrantes

Integrantes del grupo de desarrollo del proyecto VoteSecure:


|                                                                           | Integrante                 | GitHub                                    |
| :-------------------------------------------------------------------------: | -------------------------- | ----------------------------------------- |
| <img src="https://github.com/Johan409IA.png" width="50" alt="Johan">      | **Johan Castillon Ruiz**   | [Perfil](https://github.com/Johan409IA)   |
| <img src="https://github.com/JhonatanNav6.png" width="50" alt="Jhonatan"> | **Jhonatan Navarro Lopez** | [Perfil](https://github.com/JhonatanNav6) |
| <img src="https://github.com/Yeraldinn-R.png" width="50" alt="Tatiana">   | **Tatiana Rojas Caldas**   | [Perfil](https://github.com/Yeraldinn-R)  |
| <img src="https://github.com/eltiton0-0.png" width="50" alt="Elton">      | **Elton Vacas Neyra**      | [Perfil](https://github.com/eltiton0-0)   |
| <img src="https://github.com/tk27jp.png" width="50" alt="Dalia">          | **Dalia Pariachi Herrera** | [Perfil](https://github.com/tk27jp)       |
