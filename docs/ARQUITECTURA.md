# Organización del código: arquitectura por capas y repositorio en GitHub

El código de VoteSecure está **organizado con una arquitectura por capas de forma clara** — cada carpeta del backend corresponde a una responsabilidad única, con dependencias en una sola dirección — y el proyecto está **en GitHub** de manera **pública**, desarrollado en equipo por **5 colaboradores**.

---

## 1. Arquitectura por capas

El backend sigue una **arquitectura en capas obligatoria**: las peticiones entran por la capa de presentación, pasan por la lógica de negocio y solo la capa de datos toca la base de datos. La dirección de las dependencias es siempre de izquierda a derecha:

```
Presentación  →  Aplicación  →  Datos  →  PostgreSQL (Supabase)
        (compartido y config son transversales a todas)
```

Esta organización **no es solo una convención: se verifica automáticamente** en cada revisión con dependency-cruiser (`npm run deps:check` y el archivo `.dependency-cruiser.cjs`), que falla si alguien rompe las reglas: la presentación no puede importar la capa de datos ni el driver de PostgreSQL; la aplicación no puede depender de Express ni de `pg`; y los datos no pueden importar la presentación.

### Qué aporta esta organización

- **Responsabilidad única:** saber dónde vive cada cosa. Un endpoint se define en `presentation/routes`, su regla de negocio en `application/use-cases` y su consulta en `data/repositories` — nunca mezclados en un mismo archivo.
- **Dependencias en una sola dirección:** cada capa solo conoce a la inferior, lo que hace el código predecible y fácil de modificar sin efectos en cadena.
- **Seguridad centralizada:** la validación de entrada (DTOs), la autenticación (middlewares) y el acceso a datos (rol de mínimos privilegios en `db.ts`) quedan en puntos únicos, no dispersos por el código.
- **Verificación automática:** `npm run deps:check` garantiza que la organización se respeta en cada cambio, no solo sobre el papel.

---

## 2. El proyecto está en GitHub

El proyecto está alojado en un **repositorio público de GitHub**:

> [**https://github.com/Johan409IA/Votesecure**](https://github.com/Johan409IA/Votesecure)

- Es un **monorepo**: `backend/` (API Node.js + Express + TypeScript) y `frontend/` (React + Vite) viven en el mismo repositorio, junto con la documentación completa en `docs/` y el esquema de la base de datos en `backend/sql/`.

- El **historial de commits refleja a cada integrante** con su identidad propia de GitHub.

### Equipo: 5 colaboradores

El proyecto fue desarrollado por un equipo de **5 integrantes**, cuyos perfiles de GitHub están listados en el **README** del repositorio:


| Integrante             | Perfil de GitHub                                 |
| ---------------------- | ------------------------------------------------ |
| Johan Castillon Ruiz   | [@Johan409IA](https://github.com/Johan409IA)     |
| Jhonatan Navarro Lopez | [@JhonatanNav6](https://github.com/JhonatanNav6) |
| Tatiana Rojas Caldas   | [@Yeraldinn-R](https://github.com/Yeraldinn-R)   |
| Elton Vacas Neyra      | [@eltiton0-0](https://github.com/eltiton0-0)     |
| Dalia Pariachi Herrera | [@tk27jp](https://github.com/tk27jp)             |


