# Arquitectura — FidelyFood

Descripción real del sistema tal como está implementado (no un diseño aspiracional). Generado a partir de la auditoría real del código, no de suposiciones.

## Visión general

```
┌─────────────────────────┐        ┌──────────────────────────┐        ┌─────────────┐
│  Frontend (Angular +     │  HTTP  │  Backend (Spring Boot)    │  JDBC  │   MySQL     │
│  Ionic + Capacitor)      │───────▶│  API REST + JWT            │───────▶│ proyectoTFG │
│  puerto 8100 (dev)       │        │  puerto 8081                │        │  puerto 3306│
└─────────────────────────┘        └──────────────────────────┘        └─────────────┘
```

Tres roles con interfaces separadas dentro de la misma SPA: `ADMIN`, `RESTAURANT`, `USER` (cliente).

## Backend

- **Stack**: Java 17, Spring Boot 3.2.1, Spring Security, Spring Data JPA/Hibernate, MySQL.
- **Capas**: Controller → Service → DAO (Repository) → Entity, siguiendo el patrón estándar de Spring.
- **Autenticación**: JWT stateless firmado con HMAC-SHA (`JwtUtil`, jjwt 0.11.5: HS256 con el secreto de desarrollo; jjwt elige HS384/HS512 si `APP_JWT_SECRET` es más largo), caducidad de 10 h, sin sesiones de servidor. Además del login con email y contraseña, `AuthController` emite el mismo JWT tras login con Google, Apple o código SMS (OTP). El secreto se lee de `APP_JWT_SECRET` (obligatorio en producción — el arranque falla si el perfil `prod` está activo y no está definido, ver `JwtUtil.validateSecret()`).
- **Autorización**: doble capa.
  1. **A nivel de ruta**, en `SecurityConfig.java`: qué rol puede llamar a qué método/ruta.
  2. **A nivel de recurso**, dentro de los servicios (`UsuarioService`, `RestauranteService`): el patrón `requireOwner(...)` verifica que el email autenticado coincide con el dueño real del recurso pedido (evita que un usuario/restaurante acceda a datos de otro solo cambiando un ID en la URL).
- **Rate limiting de login**: `LoginRateLimitFilter` + `LoginRateLimiter` (en memoria, por IP+email, ver `SECURITY.md`).
- **Imágenes subidas**: las fotos de restaurante y de promoción se guardan como data URI (base64) en la propia fila de la BD (`ImagenUtil.aDataUri`, columnas `restaurantes.foto` y `promociones.imagen_url` de tipo LONGTEXT), así que sobreviven a los redeploys. Solo la foto de perfil de usuario se escribe en disco local (`uploads/perfiles/`, `UsuarioService`) y se sirve vía `UploadController` con protección anti path-traversal. ⚠️ Esa foto de perfil se pierde en cada redeploy en un PaaS con disco efímero (Render).
- **Base de datos**: `spring.jpa.hibernate.ddl-auto=update` (sin herramienta de migraciones tipo Flyway/Liquibase) — adecuado para el tamaño actual del proyecto, a revisar si crece.

### Controladores principales

| Controlador | Prefijo | Rol(es) |
|---|---|---|
| `AuthController` | `/api/auth` | Público (login/registro) |
| `AdminController` | `/api/admin` | `ROLE_ADMIN` |
| `UsuarioController` | `/api/usuarios` | `ROLE_USER` (+ un endpoint `ROLE_RESTAURANT` para identificar por QR) |
| `RestauranteController` | `/api/restaurantes` | Lectura (`GET`): pública, también en modo invitado; stats/insights: el propio restaurante (`requireOwner` en el servicio); escritura: `ROLE_RESTAURANT` |
| `PromocionController` | `/api/promociones` | Lectura (`GET`): pública (modo invitado); gestión: `ROLE_RESTAURANT` |
| `RecompensaController` | `/api/recompensas` | Lectura/canje: `ROLE_USER`; gestión: `ROLE_ADMIN` |
| `PuntosController` | `/api/puntos` | Consulta, resumen, recomendación y tiempo real (SSE): `ROLE_USER` propio; pasaporte/sorpresa diaria: autenticado; asignar puntos: `ROLE_RESTAURANT` |
| `CompraController` | `/api/compras` | `ROLE_RESTAURANT` |
| `MovimientoPuntosController` | `/api/movimientos` | `ROLE_USER` (propio) |
| `CanjeController` | `/api/canjes` | Crear canje (QR temporal de un solo uso): `ROLE_USER`; consultar/validar/cancelar: autenticado, con comprobación en el servicio |
| `ReservaController` | `/api/reservas` | Autenticado (cliente crea/cancela; restaurante lista y cambia estado) |
| `FavoritoController` | `/api/favoritos` | Autenticado |
| `WalletController` | `/api/wallet` | `ROLE_USER` (pase de Apple Wallet) |
| `UploadController` | `/uploads/**` | Público (solo lectura de ficheros) |

Listado completo de rutas y roles, generado desde el código: [API.md](API.md).

## Frontend

- **Stack**: Angular 20 (standalone components, sin NgModules), Ionic 8, Capacitor 8 (proyectos nativos en `frontend/android` y `frontend/ios`; además se distribuye como web).
- **Routing por rol**, tres árboles de rutas lazy-loaded completamente separados y protegidos:
  - `/u/**` — cliente (`authGuard` + `roleGuard('ROLE_USER')`)
  - `/r/**` — restaurante (`authGuard` + `roleGuard('ROLE_RESTAURANT')`)
  - `/admin/**` — administrador (`authGuard` + `roleGuard('ROLE_ADMIN')`)
  - Rutas públicas sin sesión: landing (`/`), `/login`, registro, `/descargar`, `/fidelyfood`, `/privacy`, `/terms`, `/admin/login`.
- **Estado de sesión**: JWT en `localStorage` (`token`, `role`, `nombre`, `userId`, `currentUser`, `userPhoto`), rehidratado al arrancar por `GlobalStateService.loadInitialState()`.
- **Interceptor HTTP** (`token.interceptor.ts`): añade el JWT solo a peticiones hacia la propia API; distingue un 401 de "sesión caducada" de un 401 de "este rol no tiene permiso para este endpoint concreto" (el segundo no cierra sesión).
- **Geolocalización**: `GeolocationService` (envoltorio de `@capacitor/geolocation`, con `watchPosition` real, no una posición fija) — usado en `home` y `mapa` para restaurantes cercanos.
- **Build de producción**: `ng build --configuration production` → `frontend/www` (listo para hosting estático).

## Monitor del agente (herramienta de desarrollo local, no parte del producto)

Pipeline construido durante esta sesión para ver en tiempo real la actividad del propio asistente de IA en un widget de escritorio (Übersicht):

```
Claude Code (hooks reales: PreToolUse/PostToolUse/Stop)
   → access-center/hooks/emit-event.mjs
   → access-center/server.js (localhost:5757 — /api/agent-events, /api/agent-metrics, /api/my-work)
   → widget de escritorio (Übersicht)
```

Solo metadatos (herramienta, archivo, tipo de evento) — nunca contenido de comandos ni secretos. Vive fuera del backend/frontend de producción, es una herramienta de desarrollo local (`access-center/`), nunca se despliega.

## Persistencia de tareas del agente

- `AGENT_TASKS.md` — backlog técnico con historial de cada tarea autónoma cerrada (qué se hizo, qué se verificó, resultado).
- `.agent/state.json` / `.agent/tasks.md` — estado leído por el widget "Project Agent", actualizado con resultados reales, no estimaciones.
- Histórico: el trabajo autónomo se hizo en un worktree separado (`../TFG-agent-worktree`, rama `agent/fidelyfood-autonomous`), ya integrado en `main` con la consolidación (#52). Ese worktree es una copia histórica: el único repositorio de trabajo es este (ver `CLAUDE.md`).

## Agent Layer (Jarvis)

Infraestructura para que un LLM desarrolle, pruebe, depure y opere el proyecto con permisos controlados. Está **desacoplada del frontend y del backend de producción** (no se despliega con ellos) y vive en `agent/`. Documentación completa en [AGENT_LAYER.md](AGENT_LAYER.md).

```
LLM intercambiable (Anthropic / OpenAI / Gemini)
   → Runtime: Claude Code  |  runner propio (agent/src/runner)  |  (OpenClaw, opcional)
   → MCP "fidelyfood" (agent/src/mcp/server.mjs) — 49 herramientas
        → política de mínimo privilegio + aprobación humana firmada + auditoría + redacción de secretos
        → código · git/GitHub · terminal (Maven, npm, Playwright) · API REST · MySQL (solo lectura) · logs
   → Skills (skills/fidelyfood/*)   → Memoria (.agent/memory.jsonl)   → Tareas (AGENT_TASKS.md)
   → Monitor (access-center /jarvis.html)   → Registro (CHANGELOG_AGENT.md, agent/data/audit)
```

- Reutiliza lo que ya existía: Claude Code con sus hooks, el subagente `fidelyfood-qa-security`, el access-center como monitor, `.agent/` como estado persistente y la suite Playwright como QA.
- Entornos separados `local` / `staging` / `production` (`agent/config/environments.json`); `production` es de solo lectura para el agente.
- Los datos del agente (`agent/data/`: estado, auditoría, aprobaciones, logs, ejecuciones) no se versionan.
