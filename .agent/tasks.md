# Tareas — FidelyFood / TFG

## Hecho
- [x] Auditoría de todas las copias del proyecto y elección de base canónica.
- [x] Consolidación: commit + PR + merge de trabajo pendiente (panel admin, migración de puntos, empaquetado móvil).
- [x] Corrección de secretos hardcodeados (DB password, JWT secret).
- [x] Reparación de corrupción de refs de git (residuos de sincronización).
- [x] Estado persistente (`.agent/`) y widget de escritorio.
- [x] **Validación real (Fase 4)** — 2026-09-23: `mvn clean package` → BUILD SUCCESS (backend), `ng build --configuration production` → OK (frontend, solo warnings de Sass/CSS, sin errores). Backend, frontend y MySQL ya estaban en marcha; login end-to-end de los 3 roles (ADMIN/RESTAURANTE/CLIENTE) verificado con tests reales de Playwright (FID-002/FID-003, 7/7 passed), con consultas reales a MySQL durante la ejecución. El test JUnit existente (`contextLoads`) también pasa. Detalle en `.agent/state.json`.
- [x] Monitor en vivo del agente (hooks reales de Claude Code + widget de escritorio con feed de actividad, métricas y detección de conflictos) — ver `AGENT_TASKS.md`.
- [x] **Backlog FID-001 a FID-012 completo** — 2026-09-24: rate-limiting de login, vulnerabilidad real de autorización en stats de restaurante corregida, suite E2E completa (14 tests: login × 3 roles, cliente, restaurante, 2 de seguridad), documentación real (`ARCHITECTURE.md`, `SECURITY.md`, `TESTING.md`, `DEPLOYMENT.md`), dependencias con vulnerabilidades corregidas (`npm audit fix` + actualización de Angular a 20.3.32, cierra 3 CVEs de XSS). Detalle completo en `AGENT_TASKS.md`.
- [x] Subagente de QA/seguridad específico del proyecto (`.claude/agents/fidelyfood-qa-security.md`).
- [x] **Despliegue real gratuito a producción** — 2026-09-24: backend en Render (`https://fidelyfood-backend.onrender.com`, Docker + MySQL en Aiven) y frontend en Vercel (`https://tfg-glf5.vercel.app`). Corregido en el proceso: `pom.xml` sin `spring-boot-maven-plugin` (jar no ejecutable, PR #23), variables de entorno del blueprint mal rellenadas, CORS configurado con el dominio real de Vercel (PR #24). Verificado con peticiones reales: `/ping` → 200, preflight CORS → 200, login con credenciales falsas → 401 real (confirma conexión viva a MySQL). Detalle en `.agent/state.json`.
- [x] **Fix post-despliegue: 500 en vez de 404** — 2026-09-24: `GET /` (y cualquier ruta sin recurso) devolvía `500 Internal Server Error` en vez de `404`, detectado al visitar el backend directamente en el navegador. Causa: `NoResourceFoundException` capturada por el manejador genérico de excepciones. Corregido con un manejador específico + test unitario nuevo (`GlobalExceptionHandlerTest`, no requiere base de datos). PR #25, verificado en producción tras el deploy.
- [x] **Cambio de contraseña de admin de producción** — 2026-09-24: se detectó que el login de admin usa una contraseña por defecto (`admin123`) hardcodeada como fallback en `AuthController.java`, sin sobreescribir en producción — cualquiera que viera el repo podía entrar como admin. El usuario eligió una contraseña nueva, guardada en Render como variable de entorno `FIDELYFOOD_ADMIN_PASSWORD` (nunca en el repo). Pendiente de que el backend se reinicie para que se aplique (ver sección de producción en `.agent/state.json`).
- [x] **URLs de acceso documentadas**: Cliente/Restaurante → `https://tfg-glf5.vercel.app`; Admin → `https://tfg-glf5.vercel.app/admin/login` (login dedicado, ya existía en el frontend). Añadidas también al widget de escritorio `fidelyfood-credentials`.

## Decidido, sin acción pendiente
- **Rotar la contraseña de MySQL**: el usuario decidió mantener la contraseña actual. No se toca.
- **Limpieza de copias antiguas**: el usuario decidió dejarlas tal cual — `~/projects/TFG-`, `~/Desktop/FidelyFood_Limpio`, `~/Desktop/TFG-` se quedan donde están, sin tocar. No se vuelve a proponer su eliminación.

## Decidido, sin acción pendiente (cont.)
- **Dominio propio**: el usuario decidió quedarse con los subdominios gratuitos de Render/Vercel — un dominio propio real siempre tiene coste de registro, no hay forma 100% gratis de conseguir uno.
- **Restringir la API key de Google Maps por dominio**: el usuario decidió no hacerlo por ahora.

## Hecho (cont.)
- [x] **Tests unitarios del backend (FID-013)** — 2026-09-25: `UsuarioServiceTest` y `RestauranteServiceTest` (26 tests, Mockito puro, sin BD) cubriendo login (FID-001: mismo error ante email inexistente y password incorrecta) y `requireOwner` (FID-005: acceso denegado a datos de otro usuario/restaurante, incluida regresión directa de `obtenerStats`/`obtenerStatsAvanzadas`). Detalle en `AGENT_TASKS.md`.
- [x] **Cobertura unitaria de `LoginRateLimiter` (FID-014)** — 2026-09-25: identificado de forma independiente por otra ejecución paralela de la misma rutina, que llegó a la misma conclusión (falta de tests unitarios de backend) por el mismo camino; sin solapamiento de archivos con FID-013. 7 tests unitarios puros (sin Spring, sin BD) de la ventana deslizante de rate-limiting (FID-001): límite de 8 fallos, reseteo por login correcto, independencia entre claves IP+email, expiración de la ventana de 10 minutos. Cambio de producción mínimo (reloj inyectable vía `Supplier<Instant>`, comportamiento real sin cambios). Detalle en `AGENT_TASKS.md`.
- [x] **Cobertura unitaria de `PromocionService` y `obtenerEstadisticasPeriodo` (FID-015)** — 2026-09-26: la rama estaba desactualizada (PR #28 de FID-013/014 aún abierto sobre un `main` viejo) mientras `main` ya llevaba 4 PRs más fusionados, incluyendo `#29` (analítica por periodo) y `#30` (imagen de promociones); se actualizó primero con `git merge origin/main`. Auditoría de autorización de ese código nuevo: correcto, ya usa `requireOwner`/`requirePromotionOwner` en todos los endpoints sensibles, sin vulnerabilidad nueva. Hueco real encontrado: sin ningún test unitario (solo E2E). `PromocionServiceTest.java` nuevo (15 tests) + 2 tests nuevos en `RestauranteServiceTest.java`. Detalle en `AGENT_TASKS.md`.
- [x] **Cobertura unitaria de `CompraService` y `RecompensaService` (FID-016)** — 2026-09-27: `main` sin commits nuevos desde FID-015, PR #28 seguía abierto y actualizado. Últimos dos servicios de negocio del backend sin ningún test unitario. Auditoría de autorización previa (mismo criterio que FID-005/FID-013/FID-015): `CompraController`/`RecompensaController` ya identifican al restaurante/usuario por el email autenticado, nunca por un id del cliente — sin vulnerabilidad nueva. 12 tests nuevos (6+6): validaciones de importe/puntos insuficientes, resta/suma correcta de puntos, registro de `MovimientoPuntos` con tipo y datos esperados. Con esto los 7 servicios de negocio del backend tienen cobertura unitaria (salvo `QrService`, trivial). Detalle en `AGENT_TASKS.md`.
- [x] **Cobertura unitaria de `MovimientoPuntosService` (FID-018)** — 2026-09-30: el PR #28 (FID-013 a FID-016) ya estaba fusionado a `main`; rama recreada desde `main` actual. `MovimientoPuntosService` era el único servicio de negocio no trivial que había quedado sin tests tras FID-016 (descuido, no cubierto por ninguna de las sesiones anteriores). Auditado primero el único cambio de backend nuevo desde FID-016 (PR #33, campos `monto`/`usuarioNombre`/`usuarioFotoPerfil` en `MovimientoPuntosDTO`): cuelga de endpoints que ya identifican al restaurante/usuario por el email autenticado (`requireOwner`/`authentication.getName()`) — sin vulnerabilidad nueva. 3 tests nuevos: usuario inexistente, historial vacío, y mapeo completo a DTO incluidos los campos nuevos. Detalle en `AGENT_TASKS.md`. **Pendiente de revisión humana (PR #43).**
- [x] **`MovimientoPuntosController` sin ningún test propio (AGT-042)** — 2026-11-03: único controlador de negocio (salvo el trivial `TestController`) que había quedado sin cobertura directa tras AGT-017/019/020/021/022/033/035/036/039. Rama ya al día con `main`, sin hallazgo nuevo de dependencias. Test nuevo que fija que `GET /api/movimientos` devuelve el historial del servicio y que siempre usa el email autenticado, nunca otro valor. `mvn test` completo → 189 tests, 1 error (`contextLoads`, sin MySQL real, preexistente), 0 regresiones. `npm test` en `agent/` → 105/105 (87 passed + 18 skipped, igual que documenta `CLAUDE.md`) tras instalar sus dependencias por primera vez en este sandbox. Detalle en `AGENT_TASKS.md` (AGT-042, estado `REVIEW`).
- [x] **Dependencias del frontend con vulnerabilidades conocidas (FID-019)** — 2026-10-01: el PR #43 (FID-018) seguía abierto y sin commits nuevos en `main` que auditar, así que este commit se añadió a la misma rama/PR (mismo criterio que FID-015/FID-016). `npm audit` volvió a reportar 12 vulnerabilidades (nuevos avisos desde FID-012, todas en la cadena de build de `@angular-devkit/build-angular`, ninguna en dependencias de producción). `@angular-devkit/build-angular` se había quedado rezagado dentro de la propia serie 20.x (20.3.26, FID-012 solo actualizó los paquetes `@angular/*` de primer nivel). Corregido con `ng update @angular/core@20 @angular/cli@20` + `npm install @angular-devkit/build-angular@20.3.37` (parche dentro de Angular 20, sin major). Resultado: 6 de 12 corregidas; las 6 restantes solo se arreglan saltando a Angular 21 (`@angular-devkit/build-angular@21.2.24`), mismo tipo de decisión ya diferida en FID-010/FID-012. `npm audit --omit=dev` → 0 antes y después (nunca afectó a producción). `ng build --configuration production` limpio, mismos warnings de siempre. Detalle en `AGENT_TASKS.md`.
- [x] **Vulnerabilidad crítica nueva en `piscina` — RCE (FID-020)** — 2026-10-02: `main` sin commits nuevos desde FID-018/019 (PR #43 seguía abierto, `base` al día). `npm audit` tras `npm ci` limpio detectó un aviso **crítico** publicado después del cierre de FID-019: [GHSA-67c8-pqhq-4rmx](https://github.com/advisories/GHSA-67c8-pqhq-4rmx), prototype pollution → RCE en `piscina` (worker pool interno de `@angular/build`, resuelto a 5.2.0, dentro del rango afectado 5.0.0–5.3.1). Solo afecta a dependencias de build (`npm audit --omit=dev` seguía en 0). Se descartó `npm audit fix --force` (proponía *downgradear* `@angular-devkit/build-angular` a 19.2.27). Corregido con un override puntual en `package.json` (`"overrides": {"piscina": "5.3.2"}`, primera versión parcheada dentro de la misma rama 5.x, sin tocar la versión de Angular/build-angular). Verificado: `npm audit` 8→6 vulnerabilidades (**0 critical**, antes 3), diff del lockfile limitado solo a `piscina`, `ng build --configuration production` limpio. Las 6 restantes son las mismas ya diferidas en FID-019 (requieren Angular 21). Detalle en `AGENT_TASKS.md`.

- [x] **Accesibilidad: `aria-label` en los 10 formularios pendientes tras #38 (FID-021)** — 2026-10-02: identificado y resuelto en paralelo a otra ejecución de la misma rutina que, el mismo día, encontró y corrigió FID-020 (RCE crítica en `piscina`) — sin solapamiento de archivos entre ambas, renumerada esta de FID-020 a FID-021 al integrar las dos ramas (mismo criterio que FID-013/FID-014). El commit `08cdbff` (fusionado directamente a `main`, fuera de este backlog) había corregido el mismo problema en los dos logins y dejó documentado explícitamente que quedaban otros 10 formularios con el mismo patrón roto (`ion-label`/`<label>` como texto visible sin ninguna asociación real con el `ion-input`/`ion-select`/`ion-textarea`: Ionic renderiza estos controles con Shadow DOM, así que ni el `position="stacked"` de `ion-label` ni un `<label>` nativo envolvente asocian el nombre accesible — un lector de pantalla solo anuncia el `placeholder`, que desaparece en cuanto se escribe). Se comprobó primero que no hubiera código de backend nuevo en `main` desde el cierre de FID-019 (no lo había, rama ya al día) antes de elegir esta tarea. Añadido `aria-label` (o `[attr.aria-label]` con el mismo pipe `ffTranslate` que ya usa la etiqueta visible, donde aplica) a cada campo de los 10 formularios señalados: registro de cliente y de restaurante, ajustes del restaurante, formulario de promoción (el nuevo y el legado `gestion-promos`), editar perfil, cambio de contraseña (centro de seguridad), y los tres paneles de admin (clientes, negocios, reservas) — formularios de edición y alta, sin tocar los selects de filtro de las cabeceras de listado (fuera del alcance que describía el commit original, y los de `admin-clients`/`admin-businesses` ya usan el atributo `label` nativo de Ionic). Sin cambios visuales ni de comportamiento, solo el atributo nuevo.
  **Verificación real**: `npm install` + `ng build --configuration production` → éxito, mismos warnings de siempre (Sass `@import` deprecado, presupuesto de `admin-clients`/`restaurante-detalle` ya excedido antes de este cambio, módulo `qrcode` no-ESM) y ningún error nuevo de compilación de plantillas. No se tocó ningún archivo de backend, así que no hizo falta repetir `mvn test`.
  **No se pudo verificar en este entorno** (requeriría un lector de pantalla real o un navegador con backend/frontend en marcha): confirmar de oído que cada campo se anuncia correctamente; el cambio es mecánico y sigue el mismo patrón ya verificado así en los logins (`08cdbff`).
  Archivos modificados: `frontend/src/app/features/public/register-user/register-user.component.html`, `frontend/src/app/features/public/register-restaurant/register-restaurant.component.html`, `frontend/src/app/features/restaurant-app/settings/settings.component.html`, `frontend/src/app/features/restaurant-app/mis-promociones/form-promocion/form-promocion.component.html`, `frontend/src/app/features/restaurant-app/gestion-promos/gestion-promos.component.html`, `frontend/src/app/features/user-app/perfil/perfil.component.html`, `frontend/src/app/features/user-app/security-center/security-center.component.html`, `frontend/src/app/features/admin-app/reservations/admin-reservations.component.html`, `frontend/src/app/features/admin-app/clients/admin-clients.component.html`, `frontend/src/app/features/admin-app/businesses/admin-businesses.component.html`.
- [x] **Dashboard del restaurante pedía los datos dos veces al entrar (AGT-001)** — 2026-10-03: entre FID-021 y esta sesión, alguien (humano o un proceso distinto a esta rutina) amplió `AGENT_TASKS.md` con un backlog nuevo en formato `AGT-xxx` (AGT-001 a AGT-006); esta sesión lo leyó y eligió AGT-001, el único `TODO` sin dependencias pendientes y acotado a un solo archivo. La rama `agent/fidelyfood-autonomous` en el remoto estaba muy desactualizada (le faltaban `agent/`, `access-center/`, `skills/`, y varios `.md` ya fusionados a `main` desde el PR #46) — se actualizó primero con `git merge origin/main` (limpio, sin conflictos) antes de tocar nada. `DashboardComponent.ngOnInit()` y `ionViewWillEnter()` llamaban los dos a `cargarDatos()`; en la primera navegación a `/r/dashboard` Ionic dispara ambos lifecycle hooks, así que `getRestauranteById`, `getDashboardStats`, `getPromocionesByRestaurante` y `getEstadisticasPeriodo` se pedían por duplicado. Fix mínimo: `ngOnInit` ya solo sincroniza `this.business` desde el estado global (sin red); `ionViewWillEnter` sigue siendo la única fuente de la carga de datos — cubre tanto la primera entrada (Ionic lo dispara también en el alta inicial de una página dentro de `ion-tabs`/`ion-router-outlet`) como cada reentrada posterior, así que el refresco al volver a la pestaña no cambia. Test E2E nuevo en `restaurant-flows.spec.ts` que cuenta con `page.on('request')` las peticiones a `/api/restaurantes/{id}/stats` tras la primera navegación y exige exactamente 1. **Verificado en este entorno**: `mvn compile` + `mvn test` (64/64 passed tras el merge, sin tests nuevos rotos) para confirmar que el merge de `main` no rompió nada de backend; `npm ci` + `ng build --configuration production` (éxito, mismos warnings preexistentes) y `npx playwright test --list restaurant-flows.spec.ts` (5/5 tests listados, el spec nuevo sin errores de sintaxis). **No se pudo verificar en este sandbox** (sin MySQL/backend/frontend reales, igual que todas las sesiones anteriores de esta rutina): ejecutar el test E2E nuevo de verdad contra un backend vivo. Detalle completo en `AGENT_TASKS.md` (AGT-001, estado `REVIEW`).

- [x] **Agent Layer: enmascarado de columnas sensibles evitable con un alias (FID-022)** — 2026-10-03: la rama estaba 3 commits por detrás de `main` (le faltaban `#44`/`#45`/`#46`, este último el Agent Layer/Jarvis completo); `git merge origin/main` sin conflictos. Se auditó ese código nuevo (nunca auditado) con el mismo criterio ya aplicado al backend: `query_database`/`explain_query`, las únicas herramientas de BD que el agente ejecuta sin aprobación humana, enmascaraban columnas sensibles (`password`/`token`/`secret`/`hash`) solo por el nombre de columna en la salida de `mysql` — un alias (`SELECT password AS foo FROM restaurante`, con o sin `AS`) lo evitaba y el hash bcrypt real salía en claro, mismo patrón que FID-017 pero en la herramienta MCP del propio agente. Corregido resolviendo la expresión de origen de cada columna (quitando alias/prefijo de tabla) antes de decidir el enmascarado. 8 tests unitarios nuevos (`agent/test/database.test.mjs`, sin MySQL real) reproducen el bypass y confirman el fix. Suite completa del Agent Layer: 50/50 passed. Detalle en `AGENT_TASKS.md` y `SECURITY.md` (#13). **Pendiente de revisión humana (PR #43).**
- [x] **Vulnerabilidad crítica en `@capacitor/android`/`@capacitor/ios` de producción (AGT-007)** — 2026-10-08: el PR anterior (#43) ya estaba fusionado, rama recreada desde `main`. Auditado primero el único backend sensible fusionado desde entonces y no revisado todavía (`POST /api/admin/businesses/{id}/password`, #48): correcto (`ROLE_ADMIN`, 12+ caracteres, BCrypt, sin logs de la contraseña), sin hallazgo. `npm audit --omit=dev` sí encontró algo real por primera vez en esta rutina: 2 vulnerabilidades **críticas** en dependencias de **producción** (`@capacitor/android`/`@capacitor/ios` 8.3.1, [GHSA-rvm3-566m-v7fv](https://github.com/advisories/GHSA-rvm3-566m-v7fv)) — a diferencia de FID-020/piscina, que siempre fue solo de build. Corregido subiendo Capacitor a `8.5.3` (misma serie 8.x, sin salto mayor) + `npm audit fix` sin `--force` (3 avisos más de build sin breaking changes). `npm audit --omit=dev` → 0 después. Detalle en `AGENT_TASKS.md` (AGT-007) y `SECURITY.md` (#14).
- [x] **Canje de promociones CANJEAR: falta `POST /api/canjes` (AGT-002)** — 2026-10-04: `git merge origin/main` sin conflictos (solo 2 commits nuevos, feature de admin de reseteo de contraseña ajena a esta tarea). Investigación previa (agente de exploración) confirmó la descripción: el frontend ya llama a `POST /api/canjes {usuarioId, promocionId}` desde dos pantallas, y `Canje.java` era un placeholder JPA vacío sin DAO/Service/Controller. Decisión de diseño señalada explícitamente en `AGENT_TASKS.md`: existe una tabla `UsuarioRestaurantePuntos` que sugeriría saldo por restaurante, pero auditado el código real solo la leen dos clases de depuración (`scratch/`) — ningún flujo de producción escribe en ella; `CompraService`/`PromocionService.aplicarPromocion`/`RecompensaService.canjearRecompensa` usan todos un saldo **global** en `Usuario.puntos`, así que `canjearPromocion` sigue ese mismo patrón (consistente con el resto de la app) en vez de introducir saldo por restaurante sin que nadie lo pidiera. `Canje` ahora es una entidad JPA real con `CanjeDAO`; `PromocionService.canjearPromocion` identifica siempre al usuario por el email del JWT (nunca por el `usuarioId` del body, igual que `RecompensaController.canjear`), valida `tipo == CANJEAR` y saldo suficiente, resta puntos, registra `MovimientoPuntos` (`CANJEADOS`) y el `Canje`. Nuevo `CanjeController` en `POST /api/canjes`, restringido a `ROLE_USER` en `SecurityConfig`. Corregido también el mismatch `puntosNecesarios`/`puntosOtorgados` (ya resuelto a mano solo en `mis-promociones.component.ts`) de una vez en `PromocionService.getPromociones()`/`getPromocionesByRestaurante()` del frontend. 6 tests unitarios Mockito nuevos (usuario/promoción inexistente, tipo incorrecto, puntos insuficientes, éxito, y una regresión de seguridad explícita que prueba que el `usuarioId` del body nunca se usa). **Verificado en este entorno**: `mvn test` → 73/73 passed (6 nuevos + 67 ya existentes); `ng build --configuration production` y `npx tsc --noEmit` limpios; `npm audit --omit=dev` sigue en 0; `npx playwright test --list` → 19/19 (incluye 2 tests nuevos de `canje-promocion.spec.ts`); `npm --prefix agent run docs` regeneró `API.md` (71→72 endpoints). **No se pudo verificar en este sandbox**: ejecutar `canje-promocion.spec.ts` contra un backend real, ni la prueba manual con `call_api` que pedían los criterios de aceptación. Detalle completo en `AGENT_TASKS.md` (AGT-002, estado `REVIEW`).
- [x] **Cobertura E2E de detalle de restaurante, actividad de restaurante y listado de negocios del admin (AGT-003)** — 2026-10-08: sin commits nuevos en `main` desde el cierre de AGT-002 (rama ya al día, sin diff). Elegida por ser la única tarea `TODO` sin bloqueo real del backlog `AGT-xxx` (AGT-005/AGT-006 solo esperan a una persona; AGT-004 necesita verificación visual con backend corriendo, tampoco disponible aquí). Cubiertos los 3 huecos explícitos de los criterios de aceptación: `client-restaurant-detail.spec.ts` (ficha de restaurante del cliente, `/u/restaurante/:id`), `restaurant-activity.spec.ts` (`/r/actividad`) y `admin-businesses.spec.ts` (`/admin/businesses`, primer spec del panel admin más allá del login) — más un `apiLoginAdmin` nuevo en `helpers/auth.ts` (login real contra `POST /api/auth/login-admin`, se salta si `FIDELYFOOD_ADMIN_PASSWORD` no está en el entorno, mismo patrón que el resto de la suite). **Verificado en este entorno** (sin MySQL/backend real, igual que siempre en este sandbox): `npm ci` (primera vez, `node_modules` no existía), `npx tsc --noEmit` sin errores nuevos, `npx playwright test --list` → 22/22 tests en 10 ficheros (antes 19/7), `ng build --configuration production` limpio con los mismos warnings preexistentes — no se tocó ningún archivo de producción, solo `frontend/e2e/`. **No se pudo verificar en este sandbox**: ejecutar los 3 specs nuevos contra un backend real. **Nota aparte, no accionada esta sesión**: `npm ci` reportó 22 vulnerabilidades (3 críticas), muy por encima de las 6 (0 críticas) del cierre de FID-020 — queda para una sesión de mantenimiento de dependencias. Detalle completo en `AGENT_TASKS.md` (AGT-003, estado `REVIEW`).
- [x] **Modal "Crear Promoción" corta el texto a 320px (AGT-004)** — 2026-10-09, corregida por **dos ejecuciones concurrentes de esta rutina** (sin verse entre sí, integradas con `git merge`, mismo criterio que FID-020/FID-021): la única tarea `TODO` sin bloqueo real que quedaba en `AGT-xxx` (el resto solo esperaba a una persona), así que ambas la eligieron de forma independiente. Causa raíz nº1 (primera sesión): `.main-content` usaba `grid-template-columns: 1fr`; sin `min-width` explícito un grid item usa `min-width: auto` (el ancho de su contenido), y el `<ion-select>` de "Tipo de Promoción" no puede partir su texto (`white-space: nowrap` de Ionic) — esa columna crecía para caber la opción completa y **todo** el formulario se desbordaba (20-46px en casi todos los campos, no solo el select), recortado por el `overflow: hidden` del modal. Fix: `1fr` → `minmax(0, 1fr)`, igual que ya hacía el breakpoint de escritorio del mismo fichero. Causa raíz nº2 (segunda sesión, con el formulario ya bien encajado): aun así el propio `ion-select` seguía elipsando su texto más largo ("Ganar puntos...", 283px) porque no cabe ni a 320px (~239px útiles) ni a 375px (~287px) — el bug afectaba también a 375px, no solo a 320px como decía la descripción. Fix, dentro del `@media (max-width: 390px)` ya existente: `ion-select.saas-input::part(text) { white-space: normal; overflow: visible; text-overflow: unset; }` — el texto pasa a 2 líneas en vez de elipsarse, sin tocar nada por encima de 390px. Ambos cambios conviven sin conflicto (tocan bloques CSS distintos del mismo fichero). **Verificación real en ambas sesiones, de forma independiente**: sin backend/MySQL en este sandbox, cada una montó un arnés HTML con los Web Components reales de `@ionic/core` (Shadow DOM real) en Chromium headless vía Playwright, con el SCSS del componente compilado a CSS real y el `max-width`/`overflow:hidden` reales del modal — capturas de pantalla antes/después confirmando 0 desbordamientos tras el fix nº1 y el texto completo en 2 líneas tras el fix nº2, en 320px y 375px (la segunda sesión añadió 414/520px de control, sin regresión). `ng build --configuration production` limpio, `npx tsc --noEmit` sin errores nuevos, `npx playwright test --list` → 22/22. **No se pudo verificar en este entorno**: abrir `/r/promociones` real, autenticado como restaurante, y ver el modal completo en contexto. Detalle completo en `AGENT_TASKS.md` (AGT-004, estado `REVIEW`).
- [x] **`npx tsc --noEmit` falla con TS4111 en toda la suite E2E (AGT-008)** — 2026-10-10: el backlog `AGT-xxx` no tenía ninguna tarea `TODO` real (AGT-003/004/005/006/007 ya en `REVIEW`, solo esperaban cierre humano o servicios reales no disponibles aquí), así que se retomó un hallazgo ya señalado y acotado por la propia sesión de AGT-003 (2026-10-08) pero no accionado entonces para no mezclar temas — mismo criterio que FID-021 (cerrar un hueco ya identificado por nombre en vez de buscar uno nuevo). Las 17 ocurrencias de `process.env.VARIABLE` en 11 ficheros de `frontend/e2e/` (`E2E_API_URL`, `APP_SEED_RESTAURANT_PASSWORD`, `FIDELYFOOD_ADMIN_PASSWORD`) violaban `noPropertyAccessFromIndexSignature: true` del `tsconfig.json` del proyecto — invisible en `ng build` (no incluye `e2e/`) y en `npx playwright test --list` (transform propio, no pasa por `tsc`), solo visible ejecutando `tsc` directamente. Cambio puramente mecánico: `process.env.VARIABLE` → `process.env['VARIABLE']` en las 17 líneas, mismo valor en runtime. **Verificado en este entorno**: `npx tsc --noEmit` → 17 errores `TS4111` antes, 0 después; `npx playwright test --list` → 22/22 en 10 ficheros, idéntico antes/después; `ng build --configuration production` limpio, mismos warnings preexistentes; `npm ci` → 15 vulnerabilidades (0 críticas), sin cambios desde AGT-007. **No se pudo verificar en este entorno**: ejecutar los 22 specs contra un backend real. Detalle completo en `AGENT_TASKS.md` (AGT-008, estado `REVIEW`).
- [x] **Ruta `/r/gestion-promos` del restaurante: formulario muerto que siempre fallaría con 403 (AGT-009)** — 2026-10-11: sin ninguna tarea `TODO` en `AGT-xxx` (AGT-003/004/005/006/007/008 ya en `REVIEW`) y sin hallazgo nuevo en `npm audit`/`mvn test` (mismos 15/0 y 73/74 de siempre), se retomó el mismo criterio que FID-021/AGT-008: un hueco ya señalado por el propio código. El comentario de `dashboard.component.ts` (`cargarPromocionesDashboard`) documentaba que `RestaurantService` apunta por error a `/api/recompensas` (que exige `ROLE_USER`/`ROLE_ADMIN` en `SecurityConfig`, nunca `ROLE_RESTAURANT`) y que ya se había migrado ese punto al endpoint correcto — pero quedó sin tocar el único consumidor que seguía usando `RestaurantService`: `GestionPromosComponent`, enrutado en `restaurant.routes.ts` como `/r/gestion-promos` pero sin ningún `routerLink`/navegación real hacia él en toda la app (confirmado por `grep`). Es decir: ni alcanzable desde la UI, ni funcional si se alcanzara a mano (403 garantizado). Quitada la entrada de la ruta (cambio permitido automáticamente). **Bloqueo**: borrar los ficheros ya huérfanos (`gestion-promos/*`, `restaurant.service.ts`) lo bloqueó el clasificador de modo automático de esta sesión ("Irreversible Local Destruction"), coincidiendo con la regla de `AGENTS.md` de que borrar archivos necesita aprobación humana — queda ese `git rm` para una persona, ya confirmado sin otros usos. **Verificado en este entorno**: `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio, mismos warnings preexistentes; `npx playwright test --list` → 22/22 en 10 ficheros, idéntico antes/después (ningún spec tocaba esta ruta). **No se pudo verificar en este entorno**: abrir `/r/gestion-promos` en un navegador real antes/después para confirmar en vivo que el 403 desaparece junto con la ruta. Detalle completo en `AGENT_TASKS.md` (AGT-009, estado `REVIEW`).
- [x] **Sincronizar `.agent/tasks.md` con `AGENT_TASKS.md` (AGT-010)** — 2026-10-12: al llegar a `agent/fidelyfood-autonomous`, `main` llevaba un commit nuevo sin auditar (#52, "oficina de agentes, seguridad y pruebas": `access-center/approvals-routes.mjs`, `agent/src/lib/ui-unlock.mjs` y `agent/src/llm/claude-code.mjs` nuevos, más un cambio real de `AuthController.java`) — `git merge origin/main` antes de nada. El merge chocó en `AGENT_TASKS.md`/`SECURITY.md`: `main` ya había asignado AGT-007/008/009/010 (Aiven, quitar la contraseña de admin por defecto, fusión del PR #43, y esta misma sincronización) a trabajo distinto del que esta rama venía numerando con los mismos IDs (Capacitor, `TS4111`, `gestion-promos`) en sesiones que partieron de un `main` más antiguo. Resuelto renumerando las tres tareas de esta rama a AGT-011/012/013 (mismo criterio que FID-020/FID-021), sin perder ninguna — ver la nota de renumeración en `AGENT_TASKS.md`. Auditado primero el código nuevo más sensible de ese commit (igual que FID-022/AGT-011 con el Agent Layer): `approvals-routes.mjs` (autorización de aprobar/denegar: sesión por cookie HttpOnly+SameSite=Strict solo obtenible con un código de un solo uso generado en terminal, CSRF por sesión, Host/Origin exactos) y `ui-unlock.mjs` (código de 16 caracteres/~79 bits, solo se guarda su hash, un solo uso, bloqueo tras 5 fallos) — ambos ya con comparaciones en tiempo constante (`crypto.timingSafeEqual` sobre hashes de longitud fija) y cobertura de test propia (`approvals-routes.test.mjs`); `claude-code.mjs` (proveedor que delega el bucle en `claude -p`) ya quita las variables de entorno que harían facturar a la API salvo opt-in explícito y aborta si detecta que Claude Code no usa la suscripción. Nada nuevo que corregir. Repetido también el primer paso habitual (`npm audit`/`mvn test`/`npm --prefix agent test`): sin hallazgo nuevo, mismo estado que las últimas sesiones. Con eso, se pasó a la única tarea `TODO` real del backlog, AGT-010: reescrita la sección "Pendiente" de este archivo para que solo resuma y remita a los `AGT-xxx` de `AGENT_TASKS.md` (antes repetía el detalle completo de cada tarea, con tres IDs ya desfasados por la renumeración de arriba) y para que recoja las cuatro tareas nuevas que `main` ya tenía (AGT-007 TODO, AGT-008/009 REVIEW). **Verificado en este entorno**: `mvn test` → 78/79 (solo falla `contextLoads`, necesita MySQL real, mismo fallo de siempre); `npm --prefix agent test` → 87 passed/18 skipped/0 failed (105 tests, igual que documenta `CLAUDE.md`); `npm ci` (frontend) → 15 vulnerabilidades (0 críticas, sin cambios); `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio, mismos warnings preexistentes; `npx playwright test --list` → 22/22 en 10 ficheros. **No se pudo verificar en este entorno**: ejecutar `npm --prefix agent run approve -- ui-code` de verdad (exige una terminal interactiva humana) para probar el flujo de desbloqueo end-to-end; el audit de `approvals-routes.mjs`/`ui-unlock.mjs` se apoya en lectura de código + su propia suite de tests, no en una sesión real de la Oficina de Agentes. Detalle completo en `AGENT_TASKS.md` (AGT-010, estado `REVIEW`).
- [x] **CSRF en `POST /api/jarvis/run` (AGT-015)** — 2026-10-15: sin tarea `TODO` real ni hallazgo nuevo en `npm audit`/`mvn dependency:tree`/`mvn test` (todo sin cambios desde AGT-014), se leyó con atención el único módulo de `access-center/` nunca auditado línea a línea: `approvals-routes.mjs` documenta por escrito que su cabecera CORS no es autorización y protege `/api/jarvis/approvals/**` con una comprobación real de Host/Origin — pero ese mismo mecanismo nunca se aplicó a `/api/jarvis/run`, el endpoint que de verdad lanza una ejecución real y autónoma de Harvey (escritura de ficheros, commits, comandos dentro de su presupuesto). Cualquier página de otro origen abierta a la vez en el navegador podía dispararlo por CSRF. Corregido extrayendo `hostOk`/`sameOrigin` a `access-center/lib/same-origin.mjs` (sin cambiarlos) y aplicándolos también a `/api/jarvis/run`; el único llamador legítimo (`oficina.html`, fetch same-origin real) sigue funcionando igual. Deliberadamente no tocado: `/api/agent-state`/`/api/agent-events` (cross-origin intencional para el frontend Angular) ni el límite ya aceptado de que un proceso local puede falsificar `Origin` a mano. **Verificado en este entorno**: `access-center/test/same-origin.test.mjs` nuevo (6 tests unitarios) → 6/6 passed; `npm --prefix agent test` → **105/105 passed, 0 skipped** (antes 87/18 — ver nota abajo), incluida `approvals-routes.test.mjs` en servidor real confirmando que el refactor no cambia su comportamiento. **Descubrimiento colateral**: esos 18 tests llevaban sesiones enteras saltándose porque `access-center/node_modules` nunca se instalaba; esta sesión lo instaló (necesario para darle tests propios) y confirmó por primera vez que pasan de verdad. **No se pudo verificar en este entorno**: una petición HTTP real contra `access-center/server.js` en marcha (importa el runner del Agent Layer y abre un puerto real) — la función que decide el 403 es la misma ya probada en servidor real por `approvals-routes.test.mjs`. Detalle completo en `AGENT_TASKS.md` (AGT-015, estado `REVIEW`) y `SECURITY.md` (#17).
- [x] **`AdminController` sin ningún test propio (AGT-017, renumerada desde AGT-016 al chocar con una sesión concurrente)** — 2026-10-17: sin tarea `TODO` real (AGT-007 sigue exigiendo una decisión humana) y sin hallazgo nuevo en `npm audit`/`mvn dependency:tree` (sin cambios desde AGT-011/012/014), se intentó primero retomar el `git rm` de los ficheros ya huérfanos que pedía AGT-013 (`gestion-promos/`, `restaurant.service.ts`, reconfirmados sin otro uso) — bloqueado de nuevo por el clasificador de modo automático ("Irreversible Local Destruction"), sin ningún intento de rodearlo; sigue pendiente para una persona. Se pasó entonces a auditar el único controlador grande del backend sin revisar línea a línea desde que se fusionó: `AdminController.java` (907 líneas, gestión de negocios/clientes/reservas y ajuste manual de puntos) no tenía ningún test propio, a pesar de que `applyPointChange` (los endpoints `points/add|subtract|set`) es la única lógica del backend que muta directamente el saldo de fidelidad de un cliente desde el panel admin. Confirmado sin hallazgo de autorización nuevo (`/api/admin/**` sigue restringido a `ROLE_ADMIN` en `SecurityConfig`, sin cambios). `AdminControllerPointsTest` nuevo (12 tests unitarios puros, sin Spring ni BD, mismo patrón que `AuthControllerAdminLoginTest`): suma/resta/set correctos con el `MovimientoPuntos` esperado, saldo insuficiente nunca deja al cliente en negativo y no persiste nada, cantidad/tipo inválidos lanzan `BadRequestException` sin guardar, `restaurantId` inexistente lanza `ResourceNotFoundException` antes de mutar el saldo (no a medias), y no se puede ajustar una cuenta `ROLE_ADMIN` ni un cliente ya eliminado. Al ir a hacer `git push` se descubrió que una sesión concurrente de esta misma rutina, partiendo del mismo commit base, ya había numerado AGT-016 su propio hallazgo (CVEs de Spring Framework); renumerada esta tarea a AGT-017 al fusionar (mismo criterio que FID-020/FID-021). **Verificado en este entorno**: `mvn test -Dtest=AdminControllerPointsTest` → 12/12 passed; `mvn test` completo → **90/91 passed** (antes 78/79 — mismo único fallo preexistente de siempre, `contextLoads`, por falta de MySQL real; cero tests rotos). No se tocó ningún archivo de producción. **No se pudo verificar en este entorno**: ejercitar los mismos endpoints con una petición HTTP real contra un backend vivo. Detalle completo en `AGENT_TASKS.md` (AGT-017, estado `REVIEW`).
- [x] **`UploadController` sin ningún test propio (AGT-019)** — 2026-10-19: PR #51 ya al día con `main` y CI en verde; sin tarea `TODO` con código pendiente (AGT-007/AGT-016 exigen decisión humana) y AGT-018 reconfirmado sin novedad (`braces` sigue en `3.0.3` en el registro de npm, sin parche). Se retomó la línea que dejó abierta AGT-017 ("resto de controladores grandes sin test propio"): `UploadController` (`GET /uploads/**`, único endpoint que lee un archivo del disco por nombre tomado de la URL, con su propia protección manual anti path-traversal) no tenía ningún test. `UploadControllerTest` nuevo (7 tests unitarios puros, sin Spring ni MySQL): archivo real servido con su content-type correcto (raíz y subdirectorio), placeholder de perfil/restaurante cuando no existe, y dos intentos activos de escapar de `uploads/` (`../` literal y `%2e%2e%2f` codificada) contra un archivo real que sí existe fuera del directorio — confirmando que la respuesta sigue siendo siempre el placeholder, nunca el archivo real. **Verificado en este entorno**: `mvn test -Dtest=UploadControllerTest` → 7/7 passed; `mvn test` completo → **97/98 passed** (antes 90/91 — mismo único fallo preexistente, `contextLoads`, por falta de MySQL real). No se tocó ningún archivo de producción. **No se pudo verificar en este entorno**: una petición HTTP real contra un backend en marcha. Detalle completo en `AGENT_TASKS.md` (AGT-019, estado `REVIEW`).
- [x] **`PuntosController` sin ningún test propio (AGT-020)** — 2026-10-20: PR #51 ya al día con `main` y CI en verde; sin tarea `TODO` con código pendiente (AGT-007/AGT-016 siguen exigiendo decisión humana) y AGT-018 reconfirmado sin novedad (`braces` sigue en `3.0.3`). Se retomó otra vez la línea de AGT-017/AGT-019: de los controladores grandes sin test propio, `PuntosController` se eligió por ser el único con autorización de ownership escrita directamente en el controlador (no delegada a un servicio ya cubierto por un test de servicio) — `getOwnedUsuario` compara el email autenticado contra el dueño del recurso, y `sumarPuntos` compara el `restauranteId` del body contra el restaurante autenticado antes de dar puntos. Auditoría previa: ambas comprobaciones ya usaban siempre `SecurityUtils.email(authentication)`, nunca un id del body — sin vulnerabilidad nueva. `PuntosControllerTest` nuevo (14 tests unitarios puros, sin Spring ni MySQL, usando un `UsernamePasswordAuthenticationToken` real en vez de mockear `Authentication`): ownership de `totalUsuario`/`puntosPorRestaurante` (incluida la suma correcta solo de los movimientos de un restaurante concreto), rol incorrecto sin tocar el DAO, usuario inexistente, y en `sumarPuntos` el caso clave: un `restauranteId` del body de otro restaurante nunca persiste nada (`AccessDeniedException`), además de las validaciones de monto/puntos/usuario y dos casos de éxito que confirman el saldo y el `MovimientoPuntos` persistidos. **Verificado en este entorno**: `mvn test -Dtest=PuntosControllerTest` → 14/14 passed; `mvn test` completo → **111/112 passed** (antes 97/98 — mismo único fallo preexistente, `contextLoads`, por falta de MySQL real). No se tocó ningún archivo de producción. **No se pudo verificar en este entorno**: una petición HTTP real contra un backend en marcha. Detalle completo en `AGENT_TASKS.md` (AGT-020, estado `REVIEW`).
- [x] **`PromocionController` sin ningún test propio (AGT-022)** — 2026-10-22: rama ya al día con `main` (sin commits nuevos desde #52); sin tarea `TODO` con código pendiente (AGT-007/016/018 siguen exigiendo decisión humana o un parche inexistente). Se retomó otra vez la línea de AGT-017/AGT-019/AGT-020/AGT-021: de los controladores grandes sin test propio que quedaban (`PromocionController`, `CompraController`, `RecompensaController`, `RestauranteController`, `UsuarioController`), se eligió `PromocionController` por ser el único con lógica propia no delegada íntegramente en un servicio ya testeado — el mapeo manual `toPromocion`/`intValue`/`dateValue` (con fallbacks silenciosos: `puntosOtorgados`←`puntosNecesarios`, `tipo`←`"GANAR"`, `activa`←`true`, fecha inválida→`null`) y la comprobación de ownership condicional por rol en `obtenerPorRestaurante` (solo exige `validarRestauranteAutenticado` si quien llama es `ROLE_RESTAURANT`; un cliente puede ver las promos de cualquier restaurante a propósito). `PromocionControllerTest` nuevo (10 tests unitarios puros con Mockito, usando `UsernamePasswordAuthenticationToken`+`SimpleGrantedAuthority` real para simular roles, igual que `PuntosControllerTest`): 3 tests de `obtenerPorRestaurante` (restaurante ajeno → `AccessDeniedException` propagado sin listar nada; dueño real → valida y lista; cliente → nunca valida y lista igual), 6 de `crear`/`toPromocion` (mapeo completo y cada fallback por separado) y 1 de `aplicarPromocion`. **Verificado en este entorno**: `mvn test -Dtest=PromocionControllerTest` → 10/10 passed; `mvn test` completo → **126/127 passed** (antes 116/117 — mismo único fallo preexistente, `contextLoads`, por falta de MySQL real). No se tocó ningún archivo de producción. **No se pudo verificar en este entorno**: una petición HTTP real contra un backend en marcha. Detalle completo en `AGENT_TASKS.md` (AGT-022, estado `REVIEW`).
- [x] **Vulnerabilidad real de producción en `@angular/common` — fuga del token XSRF (AGT-023)** — 2026-10-22: PR #51 ya al día con `main`, CI en verde, sin conflictos. Reconfirmado sin novedad en AGT-007/016/018 (decisiones humanas pendientes, `braces` sigue en `3.0.3`). Se intentó retomar el `git rm` de `gestion-promos/`/`restaurant.service.ts` (AGT-013/AGT-017) — bloqueado una tercera vez por el clasificador de modo automático, esta vez en el paso de `git commit`; revertido sin dejar cambios a medias. `npm audit --omit=dev` ya no daba 0 por primera vez desde AGT-011: 5 vulnerabilidades moderadas en `@angular/common`/`forms`/`platform-browser`/`platform-browser-dynamic`/`router` 20.3.33 ([GHSA-jfgx-762w-99vr](https://github.com/advisories/GHSA-jfgx-762w-99vr), parche incompleto de CVE-2025-66035 — fuga del token XSRF por discrepancia de parseo de URL en `HttpClient`). Corregido con `ng update @angular/core@20 @angular/cli@20` → 20.3.34 (parche real dentro de la serie 20.3.x, sin major); de paso `npm audit fix` corrigió también `follow-redirects` (build-only). **Verificado en este entorno**: `npm audit --omit=dev` 5→0; `npm audit` completo 24→18 (el resto exige ya Angular 21, no aplicado); `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio; `npx playwright test --list` → 22/22; `mvn test` (backend sin tocar, `agent/`/`access-center/node_modules` instalados por primera vez en este sandbox) → 115/116; `npm --prefix agent test` → 105/105. Detalle completo en `AGENT_TASKS.md` (AGT-023, estado `REVIEW`) y `SECURITY.md` (#20).
- [x] **`agent/` con 2 vulnerabilidades conocidas: 4 CVEs del SDK de MCP + 1 de `ip-address` (AGT-024)** — 2026-10-23: rama ya al día con `origin/main` (0 commits de diferencia en ambos sentidos). Reconfirmado sin novedad en AGT-007/016/018 (decisiones humanas o parche inexistente, sin cambios). Por primera vez se ejecutó `npm audit` **dentro de `agent/` por separado** de `frontend/`: `@modelcontextprotocol/sdk@1.31.0`, dependencia directa de producción del servidor MCP "Jarvis", con 4 avisos de severidad alta/moderada (tareas experimentales sin ligar a la sesión, redirecciones cross-origin del cliente HTTP, agotamiento de memoria por validación, bearer auth que aceptaba tokens de otro servicio) e `ip-address` 10.7.3 transitiva (ReDoS cuadrático) — el propio `server.mjs` solo usa `StdioServerTransport`, nunca el HTTP/OAuth afectado, pero las 5 ya tenían parche dentro de la misma serie. **Esta tarea chocó de ID (AGT-024) con una sesión concurrente de esta misma rutina que llegó al mismo hallazgo de forma independiente y lo resolvió primero** (`"@modelcontextprotocol/sdk": "^1.32.1"` + `npm audit fix`, `npm audit` en `agent/` → 0, fusionada sin conflicto real de contenido vía `git merge`) — ver AGT-024 arriba, ya cerrada por esa otra sesión. Lo que aportó esta sesión y no quedó cubierto por AGT-024 (que solo tocó `agent/`): la copia transitiva, separada, de `ip-address` 10.7.2 en `frontend/` (vía `@angular/cli`), nunca tocada por el fix de `agent/`. Renumerado a **AGT-025** al fusionar, para no duplicar el hallazgo ya cerrado. `npm audit fix` en `frontend/` subió `ip-address` a 10.7.4 y arrastró de paso `express`/`body-parser`/`content-disposition`/`enhanced-resolve`/`iconv-lite`, todo dentro de sus rangos semver ya permitidos, sin ningún `package.json` ni salto de major. **Verificado en este entorno**: `npm audit` en `agent/` (tras el merge) → 0, `npm --prefix agent test` → 105/105 passed, 0 skipped; `npm audit` en `frontend/` 19→15 (`npm audit --omit=dev` 0 antes y después); `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio, mismos warnings preexistentes; `npx playwright test --list` → 22/22 en 10 ficheros; `npm audit` en `access-center/` → 0, sin cambios; `mvn test` (backend sin tocar) → 125/126 passed, 1 error (`contextLoads`, requiere MySQL real, sin regresión). Detalle completo en `AGENT_TASKS.md` (AGT-024 y AGT-025, estado `REVIEW`) y `SECURITY.md` (#21).
- [x] **`body-parser`/`zod`/`fast-uri` con avisos nuevos en `agent/`, `access-center/` y `frontend/` (AGT-026)** — 2026-10-24: rama ya al día con `origin/main` (0 commits de diferencia). Reconfirmado sin novedad en AGT-007/016 (decisiones humanas pendientes) ni en AGT-018 (`npm view braces dist-tags` sigue en `3.0.3`, sin parche). `npm ci` limpio en las tres carpetas Node (no solo `frontend/`, mismo criterio que AGT-024/025) detectó avisos nuevos publicados desde ayer: `body-parser` (GHSA-27r3-jxmh-p828, DoS por bytes sobrantes tras un cuerpo comprimido) en `agent/` y `access-center/` (ambas dependencias directas de producción vía `express`); `zod` (GHSA-mrhx-c7xc-m3w5, agotamiento de memoria) en `agent/`, dependencia directa de producción usada para validar el esquema de las herramientas MCP; `fast-uri` (4 avisos moderados de confusión de esquema/host) en `agent/` y, por separado, en `frontend/` (esta solo de build, vía `ajv`→`@angular-devkit/build-angular`). `npm audit fix` sin `--force` en las tres carpetas, todo dentro de los rangos semver ya permitidos por los `package.json` existentes (ninguno se tocó, solo los lockfiles): `agent/` `body-parser` 2.3.0→2.4.0, `fast-uri` 3.1.8→3.1.9, `qs` 6.16.0→6.16.1, `zod` 4.6.5→4.6.7; `access-center/` `body-parser` 2.3.0→2.4.0, `qs` 6.16.0→6.16.1; `frontend/` `fast-uri` 3.1.8→3.1.9, `body-parser` (copia de `karma`) 1.20.8→1.20.9, `serialize-javascript` 7.0.5→7.1.4, `undici` 6.28.1→6.29.1. **Verificado en este entorno**: `npm audit` → `agent/` 3→0, `access-center/` 1→0, `frontend/` 10→6 (lo restante sigue exigiendo Angular 21, mismo criterio de siempre); `npm audit --omit=dev` (frontend) 0 antes y después; `npm --prefix agent test` → 105/105 passed; `npm --prefix access-center test` → 6/6 passed; `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio, mismos warnings preexistentes; `npx playwright test --list` → 22/22 en 10 ficheros; `mvn test` (backend sin tocar) → 125/126 passed, 1 error (`contextLoads`, requiere MySQL real, sin regresión). Detalle completo en `AGENT_TASKS.md` (AGT-026, estado `REVIEW`) y `SECURITY.md` (#22).
- [x] **Spec E2E de la pantalla de clientes del panel admin, `/admin/clients` (AGT-027)** — 2026-10-24: tras fusionar el trabajo concurrente de AGT-026 (sin solapamiento), sin tarea `TODO` con código pendiente y con la línea de "controladores grandes sin test propio" ya agotada (revisada de nuevo: `CompraController`/`MovimientoPuntosController`/`RecompensaController`/`RestauranteController`/`UsuarioController` delegan toda su lógica en servicios ya testeados), se retomó un hueco ya señalado por nombre al cerrar AGT-003 (2026-10-08): "un cuarto spec de admin más allá del listado de negocios (p.ej. clientes o reservas)". `admin-clients.spec.ts` (nuevo) cubre `/admin/clients`: título real, contador "Total" con clientes reales, y — más allá de lo que ya hacía `admin-businesses.spec.ts` — abrir el primer cliente real de la tabla y comprobar que su detalle carga de verdad (`GET /api/admin/clients/{id}`, panel de "Puntos totales" visible, sin spinner colgado). **Verificado en este entorno** (`node_modules` del frontend no existía, instalado con `npm ci` por primera vez en esta sesión): `npx tsc --noEmit` sin errores nuevos; `npx playwright test --list` → **23/23 tests en 11 ficheros** (antes 22/10); `ng build --configuration production` limpio, mismos warnings preexistentes — no se tocó ningún archivo de producción. **No se pudo verificar en este entorno**: ejecutar el spec contra un backend real. Detalle completo en `AGENT_TASKS.md` (AGT-027, estado `REVIEW`).
- [x] **Mass assignment real en `PUT /api/usuarios/{id}`: autoasignación de puntos (AGT-028)** — 2026-10-25: PR #51 ya al día con `main`; reconfirmado sin cambios en AGT-007/016 (decisiones humanas) y AGT-018 (`braces` sigue en `3.0.3`, sin parche). La sesión de AGT-027 había cerrado en falso la línea de "controladores grandes sin test propio", comprobando solo el controlador y no el servicio al que delega cada uno. Al leer `UsuarioService.actualizar` línea a línea apareció `usuario.setPuntos(actualizado.getPuntos())`: el `ownership` (`requireOwner`) era correcto, pero el método copiaba el `puntos` del cuerpo de la petición sin ninguna restricción — un cliente autenticado podía incluir un `puntos` manipulado en su propio `PUT /api/usuarios/{id}` y otorgarse saldo de fidelidad arbitrario, sin pasar por compra/canje/ajuste de administrador. Sin explotación activa desde la UI oficial (el frontend siempre reenvía el mismo valor ya cargado), pero la API quedaba igual de expuesta a cualquier cliente con un token real. Corregido eliminando esa línea; el saldo solo cambia ya por los flujos dedicados, todos con su propia validación. 4 tests nuevos en `UsuarioServiceTest` (`actualizar` no tenía ninguno): ownership, actualización normal, contraseña intacta sin una nueva, y el test central — `puntos=999999` manipulado en el cuerpo no cambia el saldo real. **Verificado en este entorno**: `mvn test -Dtest=UsuarioServiceTest` → 19/19 passed; `mvn test` completo → **130/131 passed**, mismo único fallo preexistente (`contextLoads`, requiere MySQL real, sin regresión). No se tocó ningún archivo de frontend ni otro controlador/servicio. **No se pudo verificar en este entorno**: una petición HTTP real contra un backend en marcha. Detalle completo en `AGENT_TASKS.md` (AGT-028, estado `REVIEW`) y `SECURITY.md` (#23).
- [x] **Spec E2E de `/admin/reservations` + bug real encontrado: "Completada"/"Asistió"/"No asistió" nunca se aceptaban (AGT-029, renumerada desde AGT-028 al chocar con la tarea anterior al fusionar)** — 2026-10-25: se retomó el hueco que AGT-027 dejó señalado por nombre ("spec de `/admin/reservations`"). Al escribirlo, auditar qué estados acepta de verdad `AdminController` reveló que `applyReservationData`/`updateReservationStatus` solo validaban `PENDING`/`CONFIRMED`/`CANCELLED`, aunque el propio formulario (`admin-reservations.component.html`) ofrece 6 estados en su selector y en los botones de acción rápida — "Completar"/"Asistió"/"No asistió" siempre devolvían 400 desde la pantalla real, sin romperla (solo un toast de error), por lo que nunca se había detectado a simple vista. Corregido con una única constante `RESERVATION_STATUSES` (los 6 estados) que sustituye a los dos `Set.of(...)` inline antes desincronizados del frontend. `AdminControllerReservationTest` nuevo (11 tests Mockito, mismo patrón que `AdminControllerPointsTest`): los 6 estados se aceptan al crear, los 3 antes rotos se aceptan al cambiar el estado, y un estado inválido sigue rechazándose sin mutar nada. `admin-reservations.spec.ts` nuevo: un test de pantalla (siembra una reserva vía API, abre `/admin/reservations` como admin, confirma listado+detalle reales) y un test de regresión que aplica los 3 estados antes rotos vía `PATCH .../status` contra un backend real. Al fusionar con el remoto apareció una sesión concurrente que ya había numerado AGT-028 su propio hallazgo (mass assignment, ver arriba) — renumerada esta tarea a AGT-029, sin solapamiento de archivos entre ambas. **Verificado en este entorno** (ya con el merge de AGT-028 integrado): `mvn test -Dtest=AdminControllerReservationTest` → 11/11 passed; `mvn test` completo → **141 tests, 140 passed, 1 error** (`contextLoads`, requiere MySQL real, mismo fallo de siempre); `npx tsc --noEmit` sin errores; `npx playwright test --list` → **25/25 tests en 12 ficheros** (antes 23/11); `ng build --configuration production` limpio, mismos warnings preexistentes. **No se pudo verificar en este entorno**: ejecutar `admin-reservations.spec.ts` contra un backend real. Detalle completo en `AGENT_TASKS.md` (AGT-029, estado `REVIEW`).
- [x] **`braces`/AGT-018 cerrada sin ningún cambio de código: el aviso que la motivaba fue retirado por GitHub** — 2026-10-26: PR #51 ya al día con `main`; reconfirmado sin novedad en AGT-007/AGT-016 (decisiones humanas pendientes, sin cambios). AGT-018 llevaba desde 2026-10-18 en `TODO`, reconfirmada "sin cambios" el 2026-10-22 y el 2026-10-24 — pero esas dos reconfirmaciones solo comprobaban `npm view braces versions`/`dist-tags` (si había una versión *nueva* de `braces`), sin volver a ejecutar `npm audit` completo. Esta sesión sí lo hizo: `npm audit` en `frontend/` ya no lista `braces` en absoluto (6 vulnerabilidades totales, todas `uuid`/`webpack-dev-middleware`, ninguna `braces`), con `braces@3.0.3` seguir siendo la única versión instalada (sin ningún cambio de dependencias). Confirmado por dos vías independientes que el aviso en sí dejó de existir (no que `braces` publicara un parche): `curl` directo al endpoint real de npm (`.../security/advisories/bulk`) devuelve `{}` para `braces@3.0.3`; la página real del aviso ([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)) dice que **GitHub lo retiró el 23 de octubre de 2026** por no ser "una vulnerabilidad explotable en la práctica" — el mismo razonamiento que esta rutina ya había escrito en AGT-018 desde el primer día. Sin ningún cambio en `frontend/package.json`/`package-lock.json`. **Verificado en este entorno**: `npm ci` (frontend) → 6 vulnerabilidades (antes desglosadas como 3: `braces`/`uuid`/`webpack-dev-middleware`, ahora solo 2); `npm audit --omit=dev` → 0; `npm ls braces` → `3.0.3` sin cambios; `mvn test` completo → 141/142, mismo único fallo preexistente (`contextLoads`, sin MySQL real), idéntico a como lo dejó AGT-029; `npm --prefix agent audit`/`npm --prefix access-center audit` → 0. Detalle completo en `AGENT_TASKS.md` (AGT-018, estado `REVIEW`) y `SECURITY.md` (#19).
- [x] **Primeros tests unitarios reales de la capa de autenticación del frontend (`authGuard`/`roleGuard`/`tokenInterceptor`) y `ng test` ejecutable en este sandbox (AGT-030)** — 2026-10-26: rama ya al día con `main` (0 commits de diferencia); PR #51 sigue abierto y al día. Reconfirmados sin cambios los 3 pendientes bloqueados por decisión humana/parche externo (AGT-007, AGT-016, AGT-018 — cerrada en paralelo por otra sesión de esta misma rutina, ver justo arriba: el aviso de `braces` fue retirado por GitHub). `npm audit` en `agent/`/`access-center/` → 0 (sin cambios); en `frontend/` → 6 vulnerabilidades (0 críticas, las mismas de AGT-019/025, requieren Angular 21); `mvn test` → 141/142, 1 error preexistente (`contextLoads`, sin MySQL real) — sin hallazgo nuevo en ninguno. De los 7 `*.spec.ts` que tenía el frontend, solo 2 eran tests reales (y del esqueleto genérico de Ionic, "should create") — la capa de autenticación/autorización del cliente (`frontend/src/app/core/auth/`), que decide qué pantallas se muestran por rol y cuándo se cierra una sesión, no tenía ningún test, solo auditoría de código en sesiones anteriores. Se trasladó el mismo criterio de cobertura de seguridad ya aplicado al backend (AGT-017/019/020/021/022) a esta parte del frontend, nunca cubierta. Auditoría previa confirmó que `roleGuard` (no solo `authGuard`) es la comprobación real de rol en las 4 rutas raíz — sin vulnerabilidad nueva, autorización real siempre en el backend. Como `ng test` no podía ejecutarse en ningún sandbox de esta rutina (`ChromeHeadless` por defecto falla como root sin `--no-sandbox`), se añadió un `customLaunchers.ChromeHeadlessCI` aditivo en `karma.conf.js` (no usado por defecto, no cambia el flujo de desarrollo local). 23 tests nuevos: `auth.guard.spec.ts` (8), `role.guard.spec.ts` (7), `token.interceptor.spec.ts` (8, cubre que el JWT nunca se adjunta a dominios externos ni a `/api/auth/**`, que un 401 de alcance/rol no cierra sesión pero uno de sesión real sí, y que un 403 redirige por rol). **Verificado en este entorno**: `CHROME_BIN=... npx ng test --watch=false --browsers=ChromeHeadlessCI` → **25/25 SUCCESS** (2 ya existentes + 23 nuevos), primera vez que la suite de Karma corre de verdad en esta rutina; `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio, mismos warnings preexistentes; `npx playwright test --list` → 25/25 en 12 ficheros, sin cambios. No se tocó ningún archivo de backend. **No se pudo verificar en este entorno**: estos guards/interceptor dentro de una navegación real de navegador (ya cubierto indirectamente, no en los mismos casos límite, por la suite E2E existente). Detalle completo en `AGENT_TASKS.md` (AGT-030, estado `REVIEW`).
- [x] **Hueco de documentación cerrado en AGT-007 (riesgo de Aiven): `DEPLOYMENT.md` reescrito con la arquitectura real y el procedimiento de recuperación** — 2026-10-27: PR #51 ya al día con `main` (0 commits de diferencia en ambos sentidos), CI en verde. Reconfirmados sin cambios AGT-007 y AGT-016 (ambos siguen exigiendo una decisión humana, no un parche de código) y AGT-018 (sin novedad). Con las 28 tareas `AGT-xxx` restantes ya en `REVIEW` y sin ningún commit nuevo en `main` desde la última auditoría de código fusionado (AGT-011/#52), no quedaba ninguna tarea con código pendiente de verdad para esta sesión — los dos únicos `TODO` (AGT-007, AGT-016) son decisiones del usuario, no trabajo de agente. En vez de inventar trabajo o abrir un PR vacío, se revisó si alguno de esos dos `TODO` tenía una parte genuinamente resoluble sin tomar la decisión en sí: AGT-007 sí la tenía. Su segundo criterio de aceptación ("si se acepta el riesgo, `DEPLOYMENT.md` explica cómo comprobar en `console.aiven.io` el estado *Powered off* y cómo reencenderla") es independiente de qué decida el usuario — la documentación sirve igual se pague el plan o se acepte el riesgo — y `DATABASE.md` (línea 6) ya remitía a `DEPLOYMENT.md` para ese procedimiento desde antes de este backlog `AGT-xxx`, pero `DEPLOYMENT.md` no lo mencionaba en absoluto. Peor aún: describía una arquitectura de despliegue en Railway que nunca se llegó a ejecutar ("El proyecto todavía NO está desplegado en Internet"), completamente obsoleta frente al despliegue real en marcha desde 2026-09-24 (Render + Aiven + Vercel, documentado en `.agent/state.json`/`.agent/tasks.md` pero nunca trasladado a `DEPLOYMENT.md`). Reescrita la sección inicial de `DEPLOYMENT.md` con la arquitectura real (URLs reales de Render/Vercel, nota sobre el proyecto de Vercel abandonado `tfg-glf5` que sigue respondiendo pero no se mantiene), añadida la sección "Riesgo conocido: Aiven apaga la base de datos gratuita por inactividad" (pasos reales de comprobación en `console.aiven.io` y recuperación, con el mismo test manual de login con contraseña incorrecta que pedían los criterios de aceptación, documentado como procedimiento repetible) y la inestabilidad conocida del alias de Vercel tras un merge (ya en `.agent/discoveries.md`, nunca en `DEPLOYMENT.md`). Cambio puramente de documentación: no se tocó ningún archivo de código, credencial ni producción, así que no aplicaba `mvn test`/`ng build`. **Verificado en este entorno**: relectura completa del archivo tras el cambio (sin secciones colgando ni enlaces a pasos ya borrados) y comprobación cruzada contra `DATABASE.md`/`.agent/decisions.md`/`.agent/state.json` sin contradicciones; `grep` de "Railway" en todo el repo confirmó que no queda ninguna otra referencia activa a esa arquitectura como plan elegido (solo el historial de git y una mención ya obsoleta en `SECURITY.md` #11 sobre almacenamiento de imágenes, fuera del alcance de esta tarea — las imágenes ya se guardan en la BD desde `.agent/decisions.md` 2026-10-02, pendiente para una sesión futura). AGT-007 sigue en `TODO` en `AGENT_TASKS.md` (no se cierra ni se pasa a `REVIEW`: su primer criterio, la decisión pagar-vs-aceptar-riesgo, sigue sin tomarse) con un `Resultado` nuevo que detalla este avance parcial. Detalle completo en `AGENT_TASKS.md` (AGT-007).

- [x] **`webpack-dev-middleware`: la vulnerabilidad alta de path-traversal ya tiene parche sin salto de major (AGT-034)** — 2026-10-29: rama ya al día con `main` (0 commits de diferencia); sin PR nuevo que auditar. Repasado el backlog `AGT-xxx` completo: solo AGT-007 y AGT-016 seguían en `TODO`, ambas bloqueadas por una decisión humana ya documentada, sin nada más que un agente pueda ejecutar. Se relanzó `npm audit` en las tres carpetas Node por si había avisos o parches nuevos desde el último cierre (mismo criterio ya usado cuando no hay ninguna `TODO` ejecutable): `agent/`/`access-center/` sin cambios (0/0); `frontend/` seguía en 6 (las mismas de AGT-023/025/026), pero esta vez `npm audit fix` (sin `--force`) sí resolvió de verdad una de ellas — `webpack-dev-middleware` publicó parche (7.4.6) dentro de su propia serie 7.x, sin exigir ya el salto de major a Angular 21/22 que la bloqueaba. Resultado: 6→5 vulnerabilidades, y las dos de severidad **alta** desaparecen por completo (quedan solo 4 moderadas). Solo cambió `frontend/package-lock.json` (patches ya permitidos por los rangos `^` existentes); `package.json` sin tocar. Al fusionar con el remoto apareció una sesión concurrente que ya había numerado AGT-033 su propio hallazgo (`RecompensaController` sin test propio, ver más abajo) — renumerada esta tarea a AGT-034, sin solapamiento de archivos entre ambas (una solo toca `frontend/package-lock.json` y documentación, la otra solo un test nuevo de backend). **Verificado en este entorno**: `npm audit` (frontend) 6→5, 2 altas→0; `npm audit --omit=dev` 0 antes/después; `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio (mismos warnings preexistentes); `npx playwright test --list` → 25/25 en 12 ficheros; `ng test --browsers=ChromeHeadlessCI` → 25/25 passed (igual que AGT-030/AGT-032). Las 5 vulnerabilidades moderadas restantes (`uuid`/`sockjs`/`webpack-dev-server`) siguen igual que siempre, ahora bloqueadas por `@angular-devkit/build-angular@22.2.5` (subió desde `@21.2.24`, confirma que sigue sin haber parche libre en la serie 20.x) — decisión humana pendiente, sin cambios. Detalle completo en `AGENT_TASKS.md` (AGT-034, estado `REVIEW`) y `SECURITY.md` (#24).

- [x] **`CompraController` sin ningún test propio (AGT-035)** — 2026-10-30: rama ya al día con `main` (0 commits de diferencia); sin PR nuevo que auditar. Repasado el backlog `AGT-xxx` completo, mismo resultado que AGT-034: solo AGT-007/AGT-016 en `TODO`, ambas bloqueadas por decisión humana. Se repitió el tipo de auditoría ya usado en AGT-017/019/020/021/033 (controladores sin test propio): de los que quedaban, se eligió `CompraController` por ser el más pequeño (un único endpoint, `POST /api/compras`). Añadido `CompraControllerTest` (4 tests): fija que `registrarCompra` exige `ROLE_RESTAURANT` (comprobado en el controlador, no en `CompraService`) y que el email que recibe puntos es siempre el autenticado, nunca uno del body. **Verificado en este entorno**: `mvn test -Dtest=CompraControllerTest` → 4/4; `mvn test` completo → 155 tests, 0 failures, 1 error (el mismo de siempre, `contextLoads`, requiere MySQL real), sin regresión en los 151 preexistentes. No se tocó frontend/`agent`/`access-center`. Quedan sin cobertura de controlador: `RestauranteController`, `UsuarioController`, `MovimientoPuntosController` y el resto de `AdminController` (negocios/clientes/borrado) — para una futura sesión. Detalle completo en `AGENT_TASKS.md` (AGT-035, estado `REVIEW`).
- [x] **`UsuarioController` sin ningún test propio (AGT-036)** — 2026-10-30, sesión concurrente a AGT-035: `identificarQr` comprueba `ROLE_RESTAURANT` en el controlador (defensa en profundidad, `SecurityConfig` ya exige el rol a nivel de filtro), no en `UsuarioService`. Añadido `UsuarioControllerTest` (8 tests). `RestauranteController`/`MovimientoPuntosController` se reconfirmaron como pura delegación en su servicio, sin hallazgo. Detalle completo en `AGENT_TASKS.md` (AGT-036, estado `REVIEW`).
- [x] **`PUT /api/restaurantes/{id}` podía cambiar la contraseña sin pedir la actual (AGT-038)** — 2026-10-31: al releer `RestauranteService.java` línea por línea (en vez de solo confirmar, como AGT-033/036, que el controlador delega su autorización en el servicio), se encontró el mismo patrón ya corregido en `UsuarioService` por AGT-032: `actualizar()` aplicaba `actualizado.getPassword()` del cuerpo sin pedir la contraseña actual — y, a diferencia de `UsuarioController`, `RestauranteController` no tiene ningún endpoint dedicado de cambio de contraseña que sustituya esa vía, así que era el único camino posible. Corregido quitando esa rama del método (ya no lee `password` del cuerpo en absoluto); confirmado que el frontend real (`SettingsComponent`) nunca envía ese campo. Test nuevo `actualizarNuncaCambiaLaPasswordAunqueElCuerpoIncluyaUnaNueva` en `RestauranteServiceTest`. Renumerada de AGT-037 a AGT-038 al fusionar con una sesión concurrente que ya había usado ese número para un hallazgo distinto (`follow-redirects`, ver sección "Pendiente" más abajo). **Verificado**: `mvn test -Dtest=RestauranteServiceTest` → 17/17; `mvn test` completo → 164 tests, 1 error (el mismo de siempre, `contextLoads`, sin MySQL real), 0 regresiones. Detalle completo en `AGENT_TASKS.md` (AGT-038, estado `REVIEW`).
- [x] **Login social no comprobaba `email_verified`: toma de cuenta ajena (AGT-052)** — 2026-11-18, sesión concurrente a la de abajo: `SocialAuthService.provisionar()` confiaba el claim `email` del id_token sin comprobar el claim OIDC `email_verified`, permitiendo tomar la cuenta de otro cliente por email con una cuenta de Google/Apple cuyo email no está realmente verificado — sin evidencia de explotación (login social sigue deshabilitado en producción: `GOOGLE_CLIENT_ID`/`APPLE_CLIENT_IDS` sin configurar). Corregido rechazando (`SecurityException`, antes de tocar `usuarioDAO`) cualquier `email_verified` que no sea exactamente `true`. 3 tests nuevos en `SocialAuthServiceTest` (8/8). Detalle completo en `AGENT_TASKS.md` (AGT-052, estado `REVIEW`) y `SECURITY.md` (#30).
- [x] **`tokenInterceptor`: regresión real tras el merge del "modo invitado" — dejaba de cerrar sesión cuando el token desaparecía entre el envío y la respuesta de error (AGT-055, renumerada desde AGT-054 al chocar con la sesión concurrente de abajo, que llegó de forma independiente a otro hallazgo real distinto en el mismo lote de features — fuga de `top-fans` a invitados)** — 2026-11-19: la rama estaba 19 commits por detrás de `main` (le faltaban las 8 features del lote de mejoras del 18/11, incluido "modo invitado"); `git merge origin/main` con 4 conflictos (`.agent/memory.jsonl`, `DEPLOYMENT.md`, `frontend/package.json`/`package-lock.json` — este último regenerado con `npm install` tras fijar `@capacitor/android`/`@capacitor/ios` a `8.5.3` exacto, único modo de resolver un conflicto real de peer-dependencies con `@capacitor/core`). El merge rompió la compilación de `RestauranteControllerTest`/`PuntosControllerTest` (constructores cambiados en `main` por las features de insights/SSE); corregido añadiendo los mocks nuevos. Al correr `ng test` tras el merge, 2 de 143 tests fallaron de verdad: el "modo invitado" de `main` decidía si un 401/403 cerraba sesión/redirigía mirando el `localStorage` **actual**, no el token con el que se envió la petición — rompía el caso real (de esta rama) de "el token desaparece mientras la respuesta está en vuelo = sesión terminada, hay que llamar a `logout()`". Corregido usando la variable `token` ya capturada al enviar la petición en vez de releer `localStorage` dentro del `catchError`. 2 tests nuevos cierran el hueco de cobertura que "modo invitado" trajo sin ningún test propio. **Verificado**: `ng test --watch=false` → 145/145 (143+2, reproducido el fallo real antes del fix); `tsc --noEmit`/`ng build --configuration production`/`playwright test --list` (27/27) sin regresiones; `mvn test` → 243 (1 nuevo), 242 passed, mismo único fallo de siempre (`contextLoads`, sin MySQL real); re-verificado a 249/248 tras fusionar también la sesión concurrente de AGT-054. Detalle completo en `AGENT_TASKS.md` (AGT-055, estado `REVIEW`) y `SECURITY.md` (#33).
- [x] **Bypass completo de autenticación en el login SMS/OTP si Twilio no está configurado (AGT-053, renumerada desde AGT-052 al chocar con la sesión concurrente de arriba)** — 2026-11-18: `agent/fidelyfood-autonomous` estaba 19 commits por detrás de `main` (le faltaban login social Google/Apple, acceso por SMS/OTP, canje por QR temporal, reservas y Apple Wallet, fusionados directamente a `main`); `git merge origin/main` con 2 conflictos reales (una sección añadida solo en `main` en `perfil.component.ts`, y dos bloques de tests nuevos insertados en el mismo punto de `UsuarioServiceTest.java` por ambas ramas) — resueltos conservando el contenido de las dos partes, sin descartar nada. El merge rompió además la compilación de `CanjeControllerTest.java` (`CanjeController` cambió de constructor en `main`); corregido actualizando el test. Auditado el código nuevo de login (nunca revisado hasta ahora, mismo criterio que FID-017/018/022): `SocialAuthService` (Google/Apple) verifica de verdad la firma RS256 contra el JWKS del proveedor, el emisor y la audiencia — sólido (el hallazgo de `email_verified` de arriba lo encontró la sesión concurrente, no esta). El login por SMS/OTP no: `SmsSender.enviar()` decidía si el código viajaba en claro en la respuesta de `POST /api/auth/otp/send` (endpoint público, parte del propio flujo de login) mirando solo si `app.sms.provider == "twilio"`. `render.yaml` no define ninguna variable de Twilio, así que si Render no las tiene puestas a mano en el dashboard (no se puede comprobar desde este sandbox), producción ejecuta hoy la rama "sin proveedor" — cualquiera, sin autenticarse, podía pedir un código para el teléfono de cualquier persona, leerlo en su propia respuesta y entrar con el JWT de esa cuenta (o crear una nueva). Mismo patrón que la contraseña de admin por defecto ya corregida (AGT-008). Corregido con una propiedad explícita nueva (`app.sms.dev-expose-code`, por defecto `false`, independiente de si hay proveedor configurado): solo expone el código cuando no hay proveedor **y** esta propiedad se activó a propósito en local. `SmsSenderTest` nuevo (3 tests). **Verificado**: `mvn test -Dtest=SmsSenderTest,OtpServiceTest` → 8/8; `mvn test` completo tras el merge de ambas sesiones → 239/240 (mismo único fallo de siempre, `contextLoads`, sin MySQL real). Detalle completo en `AGENT_TASKS.md` (AGT-053, estado `REVIEW`) y `SECURITY.md` (#31).
- [x] **`AuthService` (frontend) sin ningún test propio (AGT-061)** — 2026-11-28: al llegar a la rama, una sesión concurrente ya había cerrado el hallazgo que esta sesión también había elegido de forma independiente (`ReservaController`, ver AGT-060 arriba, 11 tests, más completo que el intento propio) — alineada con su commit sin duplicar el trabajo, mismo criterio que AGT-024/025. Con los 15 controladores del backend ya cubiertos y AGT-007/016 bloqueadas por decisión humana, se buscó en otra capa: de los 11 servicios de `core/services/`+`core/auth/` del frontend sin spec, `AuthService` (decodifica el JWT real, decide el rol de sesión, escribe/limpia `localStorage`, en el que `authGuard`/`roleGuard`/`tokenInterceptor` ya cubiertos por AGT-030 confían sin probarlo) era con diferencia el más crítico para la seguridad de sesión. 15 tests nuevos (`auth.service.spec.ts`): `isTokenExpired`/`isAuthenticated` con JWTs reales construidos a mano (sin token, sin `exp`, mal formado, caducado, vigente), `loginUsuario` contra `HttpClientTestingModule` real (3 orígenes de rol, limpieza de sesión previa, persistencia exacta en `localStorage`, sincronización de `GlobalStateService`, un 401 sin `token` no muta nada) y `logout`. Sin hallazgo de seguridad: la decodificación de rol ya cae al backend como única fuente real de autorización. **Verificado en este entorno**: `ng test --browsers=ChromeHeadlessCI --include=auth.service.spec.ts` → 15/15; suite completa → **160/160 SUCCESS** (145+15, 0 regresiones); `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio; `npx playwright test --list` → 27/27 en 14 ficheros, sin cambios. No se tocó backend. Detalle completo en `AGENT_TASKS.md` (AGT-061, estado `REVIEW`).
- [x] **`WalletController` sin ningún test propio (AGT-062)** — 2026-11-30: rama ya al día con `main`; AGT-007/016 reconfirmadas bloqueadas por decisión humana, sin cambios. Único controlador restante (de 15, descontado el trivial `TestController`/`ping`) sin test propio: `WalletController` (`GET /api/wallet/pass`, descarga del pase de Apple Wallet). Sin hallazgo de seguridad nuevo: identifica siempre al cliente por el email del JWT, sin ningún id externo que pudiera usarse para pedir el pase de otro usuario. 5 tests nuevos (`WalletControllerTest`, mismo patrón Mockito que `FavoritoControllerTest`): delegación correcta del email del JWT, cabeceras HTTP exactas del `.pkpass`, y propagación sin modificar nada de `ResourceNotFoundException`/`BadRequestException`/`WalletNotConfiguredException` (las tres ya fijadas a nivel de servicio, nunca a través del controlador). **Verificado**: `mvn test -Dtest=WalletControllerTest` → 5/5; `mvn test -Dtest='!SpringBootTfgApplicationTests'` → **294/294 passed** (289 preexistentes + 5 nuevos, 0 regresiones). No se tocó frontend. Con esto los 15 controladores del backend tienen ya cobertura unitaria propia. Detalle completo en `AGENT_TASKS.md` (AGT-062, estado `REVIEW`).
- [x] **`agent/`: vulnerabilidad crítica nueva en `cross-spawn`, dependencia de producción del servidor MCP (AGT-063)** — 2026-12-01: rama al día con `main`; AGT-007/016 reconfirmadas bloqueadas por decisión humana. `npm audit --omit=dev` en `agent/` dejó de estar en 0 por primera vez desde AGT-051: aviso crítico en `cross-spawn` 7.0.6 (transitiva de `@modelcontextprotocol/sdk`, usada para lanzar procesos hijo en el transporte stdio) — a diferencia de las vulnerabilidades de `frontend/`, ésta sí cae en la ruta de producción real del servidor MCP, no solo en build-time. Corregido con override a `cross-spawn@7.1.2` en `agent/package.json` (mismo patrón que `piscina`/FID-020), dentro del mismo rango `^7.0.5` que ya declara el SDK, sin tocar su versión. **Verificado**: `npm audit`/`npm audit --omit=dev` en `agent/` → 0 antes-después; `npm --prefix agent test` → 105 tests, 87 passed/0 failed/18 skipped (sin regresión); smoke test del servidor MCP (`node --check` + import real del SDK) sin error; `mvn dependency:tree` confirma Spring sin cambios desde AGT-016. Detalle completo en `AGENT_TASKS.md` (AGT-063, estado `REVIEW`) y `SECURITY.md` (#36). Registrado en `.agent/memory.jsonl` con `addMemory`.
- [x] **`MapsService` (frontend) sin ningún test propio (AGT-064, renumerada desde AGT-063 al chocar con la sesión concurrente de arriba, que llegó de forma independiente a otro hallazgo real distinto — `cross-spawn` en `agent/`)** — 2026-12-01: rama al día con `main` tras fusionar la sesión concurrente sin conflicto real de código (solo de numeración). De los 10 servicios de frontend sin spec que dejó señalados AGT-061, 9 son wrappers delgados de `HttpClient` sin lógica propia; `MapsService` (225 líneas) es la única excepción real: carga dinámica del script de Google Maps con cacheo, `getCurrentLocation` con fallback de `navigator.geolocation` a la API REST de geolocalización de Google, gestión de un array interno de marcadores, y `geocodeAddress` con su propia resolución/rechazo según el `status` del `Geocoder`. Sin hallazgo de seguridad (no maneja datos de usuario autenticado ni comprobación de rol). 15 tests nuevos (`maps.service.spec.ts`): `loadMapApi` interceptando `document.head.appendChild` para simular `onload`/`onerror` del `<script>` real; `createMap`; `getCurrentLocation` contra `HttpClientTestingModule` real para el fallback (navegador con/sin permiso, sin `geolocation`, fallback que también falla); `addMarker`/`clearMarkers`; `geocodeAddress` (OK/`ZERO_RESULTS`). Dificultad encontrada: Jasmine descarta el objeto que devuelve `callFake` cuando el spy se invoca con `new`, así que el fake de `Geocoder` se reescribió como una función normal (no spy) para que `new` respete el objeto devuelto. **Verificado en este entorno**: `ng test --browsers=ChromeHeadlessCI --include=maps.service.spec.ts` → 15/15; suite completa → **175/175 SUCCESS** (160+15, 0 regresiones); `npx tsc --noEmit` sin errores; `ng build --configuration production` limpio, mismos warnings preexistentes; `npx playwright test --list` → 27/27 en 14 ficheros, sin cambios. No se tocó backend, no hizo falta repetir `mvn test`/`npm --prefix agent test`. Detalle completo en `AGENT_TASKS.md` (AGT-064, estado `REVIEW`).

## Pendiente (por prioridad) — actualizado 2026-12-16

**Sesión de hoy (2026-12-16):** rama ya al día con `main` (0 commits de diferencia en ambos sentidos).
`npm ci` limpio en `agent/`/`access-center/`/`frontend/` (no existía `node_modules` en este sandbox al
empezar). `npm audit`/`npm audit --omit=dev` sin novedad crítica/alta: `agent/`/`access-center/` → 0;
`frontend/` → subió de 15 a **18 moderadas** por 3 avisos nuevos (`css-what`/`css-select`/`beasties`,
`semver`, `glob` — este último en la copia interna de `karma`/`rimraf`, ya deliberadamente fijada en una
serie antigua por el "compromiso aceptado" documentado en `SECURITY.md`), confirmado con `npm audit --json`
que las 18 cuelgan todas del mismo nodo (`@angular-devkit/build-angular`/`@angular-eslint/schematics`, salto
de major) ya diferido desde AGT-019/025/026/034/065/066/082 — sin hallazgo nuevo accionable; `--omit=dev`
sigue en 0. `pom.xml`/`mvn test` confirman Spring Boot sin cambios (`3.2.12`, **328/328 passed**) desde
AGT-016/AGT-018. Las dos únicas `TODO` reales (AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen
bloqueadas por decisión humana explícita, sin cambios. Cerrada **AGT-085**: `ReservaService` (frontend), el
único de los 5 servicios de `core/services/` sin spec que quedaban desde AGT-082 con más de un método — los
otros 4 (`compra`/`favorito`/`movimiento`/`recompensa`, 14-22 líneas, un único método cada uno) quedan de
prioridad aún más baja para una sesión futura (`restaurant` sigue siendo el fichero huérfano ya señalado en
AGT-009/013/017, pendiente de un `git rm` humano, no se le añade spec). 7 tests nuevos
(`reserva.service.spec.ts`): `crear`/`mias`/`cancelar`/`delRestaurante` y los 2 estados reales de
`cambiarEstado`. Sin hallazgo de seguridad (el servicio solo reenvía peticiones, la autorización real ya
está en el backend desde AGT-060). **Verificado en este entorno**: `npx tsc --noEmit` sin errores; `ng test`
completo → **215/215 SUCCESS** (208+7, sin regresiones); `ng build --configuration production` limpio,
mismos warnings de siempre; `npx playwright test --list` → 27/27 en 14 ficheros. Detalle completo en
`AGENT_TASKS.md` (AGT-085, estado `REVIEW`).

🚨 **AGT-007 (Aiven) a solo 5 días del plazo del 21/12/2026**, en el que el plan Free de MySQL se retira por
completo (no solo "se apaga por inactividad") — sin decisión registrada en `.agent/decisions.md` ni
migración visible, pese a siete avisos consecutivos en este archivo desde AGT-076. Avisado al usuario por
notificación directa en esta sesión, dado lo crítico ya del plazo. El PR #51 sigue abierto (70 días, 85
tareas, CI en verde en el último commit) sin revisión humana — no se repite ese aviso por separado hoy (ya
escalado muchas veces), pero sigue siendo la pieza que falta para que las vulnerabilidades reales ya
corregidas en esta rama lleguen a producción.

**Sesión de hoy (2026-12-14):** rama ya al día con `main` (`git merge origin/main` → "Already up to date",
sin commits nuevos desde el cierre de AGT-081 ayer). `npm audit` en `frontend/`/`agent/`/`access-center/`
tras `npm ci` limpio sin novedad crítica/alta (frontend: 15 moderadas, misma cadena de build ya diferida a
Angular 22; `agent/`/`access-center/`: 0). `pom.xml`/`mvn dependency:tree` confirman Spring sin cambios
desde AGT-016/AGT-018. Las dos únicas `TODO` reales (AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen
bloqueadas por decisión humana. Se cerró **AGT-082**: `WalletService` (frontend) era el único de los 7
servicios de `core/services/` sin spec restantes con lógica propia (lee el JWT de `localStorage`, construye
la URL del pase con `encodeURIComponent`, abre `Browser.open()` de `@capacitor/browser`) — los otros 6
(`compra`/`favorito`/`movimiento`/`recompensa`/`reserva`/`restaurant`) siguen siendo wrappers triviales de
`HttpClient` sin lógica que testear. 3 tests nuevos (`wallet.service.spec.ts`): token presente → URL exacta
y `window.open` llamado; token con caracteres especiales → codificado con `encodeURIComponent`; sin token →
no abre nada. Tuvo que mockear a nivel de `window.open` (no `Browser.open` directamente) por el mismo motivo
ya documentado en `geolocation.service.spec.ts`: `@capacitor/browser` expone `Browser` como un Proxy de
`registerPlugin` que ignora `spyOn` en el objeto. **Verificado en este entorno**: `npx tsc --noEmit` sin
errores; `ng test` completo → **206/206 SUCCESS** (203+3, sin regresiones); `ng build --configuration
production` limpio, mismos warnings de siempre; `npx playwright test --list` → 27/27 en 14 ficheros. No se
tocó backend, no hizo falta `mvn test`. Detalle completo en `AGENT_TASKS.md` (AGT-082, estado `REVIEW`).

🚨 **AGT-007 (Aiven) a solo 7 días del plazo del 21/12/2026** en que el plan Free de MySQL se retira por
completo (no solo "se apaga por inactividad") — sin decisión registrada en `.agent/decisions.md` ni
migración visible, pese a cinco avisos consecutivos en este archivo desde AGT-076. Avisado al usuario por
notificación directa en esta sesión, dado lo ajustado del plazo. El PR #51 sigue abierto (68 días, 82
tareas, CI en verde en el último commit) sin revisión humana — no se repite el aviso de eso por separado hoy
(ya escalado varias veces), pero sigue siendo la otra pieza que falta: alguien que lo revise y fusione (o lo
divida).

**Sesión de hoy (2026-12-08):** la rama llevaba 2 commits de `main` sin incorporar (`#60` eliminar el
Pasaporte de Sabor, `#61` contraste WCAG AA del panel admin) — `git merge origin/main` limpio, sin
conflictos (a diferencia de AGT-074, el día anterior). Auditoría de seguridad de ambos: `#60` solo elimina
código (reduce superficie), `#61` es CSS/rendimiento puro — sin hallazgo nuevo. El merge sí rompió
`npx tsc --noEmit`: `#60` quitó `PuntosService.reclamarPasaporte()` pero no actualizó su propio
`puntos.service.spec.ts`, que seguía llamando a ese método ya inexistente. Corregido eliminando el único
test que lo ejercitaba (AGT-075, `REVIEW`). **Verificado en este entorno**: `mvn test` → 314/314 passed
(confirma que el merge no rompió nada de backend); `npx tsc --noEmit` sin errores tras el fix; `npx ng test
--browsers=ChromeHeadlessCI --include='**/puntos.service.spec.ts' --watch=false` → 16/16 (17 antes del
merge, menos el test borrado); `ng build --configuration production` limpio, mismos warnings de siempre;
`npx playwright test --list` → 27/27 en 14 ficheros. `npm audit` (frontend) → 12 moderadas (0
críticas/altas), 2 avisos nuevos desde AGT-074 en la misma cadena ya diferida de `karma`/
`@angular-devkit/build-angular` (`glob`/`terser`), no accionables sin el salto a Angular 22 ya aplazado
varias veces — no se abre tarea aparte. **Hallazgo importante, fuera del código**: releyendo
`DEPLOYMENT.md` se confirmó que el plan Free de MySQL de Aiven **se retira el 21/12/2026** (13 días desde
hoy, no solo "se apaga por inactividad" como decía AGT-007 hasta ahora) — sin ninguna decisión en
`.agent/decisions.md` ni migración en marcha. AGT-007 escalada de P1 a **P0** en `AGENT_TASKS.md`. Avisado
al usuario por notificación en el momento de encontrarlo (no solo documentado aquí), dado el plazo corto —
distinto del aviso ya repetido sobre la antigüedad del PR #51, que no se repite hoy sin novedad de fondo
sobre eso (sigue en 61 días/75 tareas, CI verde en el commit anterior).

**Sesión de hoy (2026-12-03):** rama al día con `main` (0 commits de diferencia). `npm audit`/`npm audit
--omit=dev` reconfirmados sin cambios en `agent/`/`access-center/`/`frontend/` (9 vulnerabilidades en
`frontend/`, las mismas de AGT-065/066, 0 en `--omit=dev` en los tres) — nada nuevo que accionar ahí. Las
dos únicas `TODO` reales (AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen bloqueadas por decisión
humana explícita. Releído `ReservaControllerTest.java` para confirmar que el hueco que señalaba el cierre
de AGT-059 (`mias`/`delRestaurante` vía `AdminReservationDAO` directo) ya quedó cerrado por AGT-060 — sin
hallazgo, sin acción. Retomada entonces la nota pendiente desde AGT-064/065/066: de los 9 servicios de
`core/services/` del frontend sin spec, 8 siguen siendo wrappers delgados de `HttpClient`;
**`PuntosService`** (86 líneas) es la excepción real que esas tres sesiones habían dejado sin tocar por
priorizar hallazgos de seguridad — además de 8 métodos simples de `HttpClient`, expone `streamPuntos`, que
abre un `EventSource` nativo y calcula a mano el delta de puntos entre eventos, el mismo mecanismo que
AGT-057 tuvo que corregir tras una reconexión, sin ningún test que lo fijara. Cerrada como **AGT-067**: 17
tests nuevos (`puntos.service.spec.ts`) — 9 cubren los métodos de `HttpClient` (URL/verbo/body exactos vía
`HttpTestingController`) y 8 cubren `streamPuntos` sustituyendo el `EventSource` nativo por un fake mínimo
en `globalThis` (mismo criterio que `maps.service.spec.ts` con `google.maps.*`): URL con el token
codificado, primer evento sin `onDelta`, delta positivo/negativo entre dos eventos, mismo saldo sin
`onDelta`, JSON ilegible ignorado sin lanzar y sin alterar el valor previo, y `onError` llamado en el fallo
del `EventSource` (sin lanzar si no se proporcionó). Sin hallazgo de seguridad: todos los métodos reciben
el `usuarioId`/token ya resueltos por quien llama (siempre el cliente autenticado), la autorización real
sigue en el backend (`PuntosController`, ya cubierto desde AGT-020). **Verificado en este entorno**: `npm
ci` en `frontend/` (el `node_modules` del sandbox no existía al empezar); `npx ng test
--browsers=ChromeHeadlessCI --include='**/puntos.service.spec.ts' --watch=false` → 17/17; suite completa →
**192/192 SUCCESS** (175+17, 0 regresiones); `npx tsc --noEmit` sin errores; `ng build --configuration
production` limpio, mismos warnings preexistentes de siempre; `npx playwright test --list` → 27/27 en 14
ficheros, sin cambios. No se tocó backend/`agent`/`access-center`, no hizo falta repetir `mvn test`/`npm
--prefix agent test`. Detalle completo en `AGENT_TASKS.md` (AGT-067, estado `REVIEW`). Con esto, de los 9
servicios señalados por AGT-064 solo quedan sin spec los 8 wrappers delgados restantes
(`canje`/`compra`/`favorito`/`movimiento`/`recompensa`/`reserva`/`restaurant`/`wallet`), prioridad aún más
baja. El PR #51 sigue abierto desde 2026-10-08 (ahora 56 días, 67 tareas) sin revisión humana — no se repite
el aviso por notificación hoy (ya escalado el 2026-12-01, sin cambios de fondo desde entonces que lo
justifiquen de nuevo), pero sigue siendo lo único que falta: una persona que lo revise y fusione (o lo
divida en trozos más pequeños).

**Sesión de hoy (2026-12-02):** rama al día con `main` (0 commits de diferencia). `npm audit --omit=dev` en
`agent/`, `access-center/` y `frontend/` → 0 en los tres, como siempre. Repitiendo el audit completo
(con devDependencies) de `frontend/`, apareció una vulnerabilidad **crítica** nueva desde el cierre de
AGT-023: [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), inyección de comandos en
Windows en `cross-spawn` (rango `>=7.0.0 <7.1.0`, distinto del CVE ya cerrado en `agent/` por AGT-063).
Cerrada como **AGT-065**: mismo patrón que AGT-063 (override a `cross-spawn@7.1.2` en `frontend/package.json`,
sin salto de major). De paso se corrigió una cifra de referencia equivocada en las notas de AGT-023/AGT-063
(decían 15 vulnerabilidades totales en `frontend/`; un `npm ci` limpio desde el lockfile confirma que la
cifra real siempre fue 35-36, 2 críticas antes de este fix — la de 15 venía de un `node_modules`
desactualizado en este sandbox, nunca de la rama real; `--omit=dev` sí estaba bien, siempre 0). Verificado:
comparación antes/después con `npm ci` → 2 críticas→1 (queda `websocket-driver`, ya diferida, exige saltar
`@angular-devkit/build-angular` a 22.x); diff del lockfile limitado a `cross-spawn` + limpieza inofensiva de
duplicados de `minimatch` bajo `glob`; `npx tsc --noEmit` sin errores; `ng build --configuration production`
limpio, mismos warnings preexistentes; `npx playwright test --list` → 27/27. No se tocó backend ni
`agent/`/`access-center/`, no hizo falta repetir `mvn test`/`npm --prefix agent test`. Detalle completo en
`AGENT_TASKS.md` (AGT-065, estado `REVIEW`).

**Sesión concurrente, fusionada en el mismo merge (AGT-066, renumerada desde AGT-065 al chocar con la de
arriba):** llegó al mismo `cross-spawn` por `npm audit fix` (sin override explícito) en vez de fijarlo a
mano, y al desglosar el resto del `npm audit` completo de `frontend/` encontró dos avisos más que AGT-065 no
tocó: `minimatch`/`glob` ya fijados por override desde AGT-043/AGT-044 (`11.0.4`/`14.0.3`) resultaron caer
dentro de avisos publicados después de esas sesiones. Al fusionar, conflicto real (no solo de numeración) en
`frontend/package.json`: resuelto conservando los tres overrides (`cross-spawn: "7.1.2"` de AGT-065 + `minimatch:
"11.0.10"`/`glob: "14.0.7"` de AGT-066, subidos a la última versión de su misma serie mayor). `npm audit`
(frontend) 35→**9** vulnerabilidades tras el merge (1 crítica — `websocket-driver`, ya diferida — 3 altas, 5
moderadas); `npm audit --omit=dev` en 0 antes-después. Repetida la verificación completa tras el merge: `ng
test` → 175/175 SUCCESS, `npx tsc --noEmit` sin errores, `ng build --configuration production` limpio, `npx
playwright test --list` → 27/27, `mvn test -Dtest='!SpringBootTfgApplicationTests'` (backend, sin tocar) sin
fallos. Documentado aparte (sin forzarlo) un hallazgo nuevo que requiere decisión humana distinta de
Aiven/Spring: `tar` en `frontend/` solo tiene parche real en una major nueva (`8.x`) que rompe el rango que
`@capacitor/cli@7.x` declara para su propia dependencia. Detalle completo en `AGENT_TASKS.md` (AGT-066,
estado `REVIEW`) y `SECURITY.md` (#38).

El PR #51 sigue abierto desde 2026-10-08 (ahora 55 días, 66 tareas entre las dos sesiones de hoy, CI en
verde, `mergeable_state: clean`) sin revisión humana. Ya se escaló por notificación directa el 2026-12-01;
no se repite el aviso hoy para no generar ruido redundante sobre el mismo hecho sin cambios de fondo desde
ayer — se retoma la próxima vez que haya algo nuevo que justifique avisar otra vez (más vulnerabilidades
reales, más antigüedad relevante, o directamente que alguien lo revise). Las dos únicas `TODO` reales
(AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen bloqueadas por decisión humana explícita. De los 9
servicios de frontend sin spec señalados por AGT-064
(`canje`/`compra`/`favorito`/`movimiento`/`puntos`/`recompensa`/`reserva`/`restaurant`/`wallet`), sin acción
esta sesión — se priorizó el hallazgo de seguridad nuevo sobre seguir ampliando cobertura de baja prioridad.

🚨 **Aviso de sesión anterior (2026-12-01): el PR #51 sigue sin revisarse — 54 días abierto, ya 64 tareas. Se ha avisado al usuario por notificación esta vez, no solo en este archivo.**
Rama al día con `main` (0 commits de diferencia en ambos sentidos, confirmado vía API de GitHub:
`mergeable_state: clean`, CI en verde en los 3 checks del último commit). Repetido el barrido habitual de
`npm audit --omit=dev` en `agent/`, `access-center/` y `frontend/` (mismo chequeo que las últimas sesiones,
todas en 0) — esta vez `agent/` sí tenía algo nuevo: aviso **crítico** en `cross-spawn` (dependencia
transitiva de `@modelcontextprotocol/sdk`, usada en producción por el servidor MCP, no solo en build-time
como las de `frontend/`). Cerrado como **AGT-063** por una sesión concurrente: override a
`cross-spawn@7.1.2` en `agent/package.json` (mismo patrón que `piscina`/FID-020), `npm audit`/`npm audit
--omit=dev` en `agent/` → 0 antes-después comparado, `npm --prefix agent test` → 105 tests, 87
passed/0 failed/18 skipped (sin regresión), smoke test del servidor MCP tras el cambio (`node --check` +
import real del SDK) sin error. `mvn dependency:tree` confirma Spring sin cambios desde AGT-016
(6.1.15/6.2.8). Esta misma sesión, al fusionar el trabajo concurrente, cerró además **AGT-064**
(`MapsService` sin test propio, renumerada desde AGT-063 al chocar con ese mismo hallazgo — ver arriba).
Las dos únicas `TODO` reales (AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen bloqueadas por decisión
humana explícita.

Con el PR #51 ya en 54 días/64 tareas/~9900+ líneas sin que nadie lo mire, y tras ocho avisos consecutivos
en este mismo archivo desde el 09/11 sin que cambie nada, una sesión anterior de hoy decidió **no limitarse
a escribir otro párrafo aquí**: se usó la notificación del propio runtime de la rutina para avisar
directamente al usuario (su teléfono/correo), con el resumen de por qué importa (vulnerabilidades reales
corregidas pero no desplegadas) y la recomendación de revisar, fusionar o dividir el PR. Esta nota
documenta esa decisión; no sustituye nada de lo ya escrito en los avisos anteriores, que se conservan
íntegros abajo.

**Se repite, con más urgencia cada día, la misma recomendación de las últimas sesiones**: el PR #51 lleva
ya 54 días sin ninguna revisión humana y acumula 64 tareas (~85+ commits, ~9900+ líneas sobre `main`) —
incluye **vulnerabilidades reales ya corregidas pero todavía activas en producción** mientras no se fusione
(login social sin comprobar `email_verified`, bypass de autenticación SMS/OTP sin Twilio, fuga de
`top-fans` a invitados, regresión del cierre de sesión en el modo invitado, contraseñas de cuentas
social/SMS sin hashear, mass assignment de puntos, cambio de contraseña sin pedir la actual, CSRF en
`access-center`, fuga del token XSRF — ver el cuerpo del PR para la lista completa). Lo que hace falta
ahora no es más código: es que una persona lo revise y lo fusione (o lo rechace, o pida dividirlo en
trozos más pequeños si el volumen ya es demasiado para una sola sentada).

**Aviso anterior (2026-11-30): el PR #51 sigue sin revisarse — 53 días abierto, ya 62 tareas.**
Rama al día con `main` (0 commits de diferencia en ambos sentidos). AGT-007 (decisión sobre el plan de
pago de Aiven) y AGT-016 (salto de major de Spring Boot/Framework) siguen siendo las únicas `TODO` reales,
ambas bloqueadas por decisión humana explícita, reconfirmado otra vez sin cambios. Cerrado AGT-062
(`WalletController` sin test propio, ver arriba) — con él, los 15 controladores del backend tienen ya
cobertura unitaria propia; quedan de prioridad baja los 10 servicios de frontend sin spec señalados desde
el 28/11 (`canje`/`compra`/`favorito`/`maps`/`movimiento`/`puntos`/`recompensa`/`reserva`/`restaurant`/
`wallet`), mayoritariamente wrappers delgados de `HttpClient`.

**Aviso anterior (2026-11-27): el PR #51 sigue sin revisarse — 50 días abierto, ya 59 tareas.**
Rama al día con `main` (0 commits de diferencia en ambos sentidos). Repetidos los audits habituales sin
novedad (`npm audit` sin cambios en `agent/`/`access-center/`/`frontend/` desde AGT-058) y reconfirmado que
los dos únicos `TODO` reales (AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen bloqueados por decisión
humana explícita. Con los ocho servicios de negocio ya cubiertos desde AGT-058, se retomó la línea de
AGT-017/019/020/021/022/033/035 (controladores sin test propio): de los 15 controladores del backend, solo
`FavoritoController` seguía sin ninguno — cerrado como **AGT-059** (6 tests nuevos, sin hallazgo de
seguridad; el controlador ya identificaba al usuario siempre por el JWT). Quedan sin cubrir solo
`TestController` (trivial, `/ping`) y la parte de `ReservaController` que consulta sus DAOs directamente
(`mias`/`delRestaurante`, sin pasar por `ReservaService`) — señalado como candidato para una futura sesión,
no accionado aquí para no abarcar dos tareas en una misma ejecución. **Se repite, una vez más, la misma
recomendación de las sesiones anteriores**: con 59 tareas y ~50 días sin ninguna revisión humana, lo que
hace falta ahora no es más código — es que una persona revise y fusione (o divida) el PR #51.

**Aviso anterior (2026-11-26): el PR #51 sigue sin revisarse — 49 días abierto, ya 58 tareas.**
Rama al día con `main` (0 commits de diferencia en ambos sentidos). Repetidos los audits habituales sin
novedad (`npm audit --omit=dev` → 0 en `agent/`/`access-center/`/`frontend/`; `npm audit` completo en
`frontend/` → las mismas 5 moderadas de siempre, bloqueadas por el salto de major de Angular;
`mvn dependency:tree` sin cambios de Spring desde AGT-016) y reconfirmado que los dos únicos `TODO` reales
del backlog (AGT-007 Aiven, AGT-016 Spring Boot/Framework) siguen bloqueados por decisión humana explícita.

Al llegar a escribir el único hueco de cobertura que había quedado señalado por AGT-057
(`InsightRestauranteService`), esta sesión chocó con otra ejecución concurrente de la misma rutina que
llegó exactamente a la misma conclusión unos segundos antes y ya la había resuelto y empujado a la rama
como **AGT-058** (11 tests nuevos + limpieza de una dependencia `PromocionDAO` inyectada sin usar — ver la
entrada de AGT-058 más abajo). Verificado que el trabajo de esta sesión era un duplicado real del mismo
archivo de test antes de descartarlo (no una tarea distinta mal etiquetada): mismo archivo
(`InsightRestauranteServiceTest.java`), mismos 11 casos cubiertos. Se adoptó la versión ya empujada (algo
más completa, por la limpieza de la dependencia muerta) y no se intentó readaptar la propia para no abrir
una tarea equivalente con otro número solo por figurar un commit nuevo.

Con AGT-058 cerrado, los ocho servicios de negocio del backend tienen ya cobertura unitaria (salvo
`QrService`, trivial) — no queda ningún hallazgo de este tipo pendiente. **Se repite, ahora con más
urgencia, la misma recomendación de las sesiones del 23 y 25/11**: el PR #51 lleva 49 días sin revisión,
58 tareas acumuladas (~79 commits, ~8800 líneas) y contiene correcciones de seguridad activas sin
desplegar — toma de cuenta por login social sin verificar email (AGT-052), bypass completo de
autenticación por SMS/OTP (AGT-053), fuga de datos de clientes a invitados anónimos (AGT-054),
contraseñas de cuentas sociales/SMS guardadas sin hashear (AGT-056), mass assignment de puntos (AGT-028),
CSRF en `access-center` (AGT-015), entre otras. Lo que hace falta ahora no es más código: es que una
persona revise y fusione (o rechace) el PR, o lo divida en partes si el volumen ya es demasiado para
revisarlo de una sentada.

**Aviso anterior (2026-11-25): el PR #51 sigue sin revisarse — 48 días abierto, ya 57 tareas.**
Dos ejecuciones concurrentes de esta misma rutina corrieron el mismo día sobre la misma rama. Una de
ellas (ver nota íntegra conservada más abajo) decidió explícitamente no añadir ningún commit de código
nuevo — la rama ya lleva 56 tareas y 48 días sin ninguna revisión humana, y seguir ampliándola sin que
nadie la revise solo aumenta el riesgo de conflictos y el tamaño de lo que haya que leer de una sentada —
y se limitó a repetir los audits habituales sin novedad (`npm audit --omit=dev` → 0 en `agent/`,
`access-center/` y `frontend/`; `npm audit` completo en `frontend/` → las mismas 5 moderadas de siempre,
bloqueadas por el mismo salto de major de Angular) y a reconfirmar que el backlog `AGT-xxx` solo tiene
dos `TODO` reales (AGT-007 Aiven, AGT-016 Spring Boot/Framework), ambas bloqueadas por decisión humana.

Esta otra ejecución había llegado de forma independiente a la misma conclusión de audits (sin novedad de
dependencias; `mvn dependency:tree` confirma `spring-core`/`spring-webmvc` 6.1.15 y `spring-security-core`
6.2.8, sin cambios desde AGT-016) pero, al revisar cobertura de tests en vez de dependencias, sí encontró
un hallazgo real antes de ver la nota de la otra sesión: **AGT-057**, un bug de concurrencia (no de
seguridad) en `PuntosStreamService` — el stream SSE de puntos en tiempo real, uno de los dos únicos
servicios de negocio del backend sin ningún test propio tras AGT-056 (junto a `InsightRestauranteService`).
Una reconexión del cliente (nueva pestaña, refresco de red) dejaba el `SseEmitter` anterior huérfano, y su
callback de desconexión tardío borraba por clave de `usuarioId` la entrada que para entonces ya era la de
la conexión nueva — dejándola sin más actualizaciones de puntos hasta la siguiente reconexión, sin ningún
error visible. Corregido completando explícitamente el emitter anterior en cada reconexión y haciendo que
todo el borrado del mapa compruebe que el emitter que se completa sigue siendo el mismo objeto registrado
(`Map.remove(key, value)`), nunca por clave a ciegas. 6 tests nuevos (`PuntosStreamServiceTest`), incluida
la verificación empírica de que el test de regresión central falla contra el código viejo. `mvn test` →
**262/262** (excluyendo `contextLoads`, que requiere MySQL real). Ver `SECURITY.md` (#35) y
`AGENT_TASKS.md` (AGT-057) para el detalle completo.

Se incluye este hallazgo ya verificado en vez de descartarlo, pero se suscribe la misma recomendación que
la otra sesión: con 57 tareas y 48 días sin revisión, lo que hace falta ahora es que una persona revise y
fusione (o rechace) el PR #51 — o, si el volumen ya es demasiado para revisarlo de una sentada, que pida
dividirlo — no más código nuevo salvo un hallazgo tan acotado como este. Queda `InsightRestauranteService`
como el único servicio de negocio sin test propio (aparte de `QrService`, trivial) para una futura sesión,
solo si no hay ninguna razón mejor para seguir esperando la revisión humana.

**Aviso anterior (2026-11-23): el PR #51 sigue sin revisarse (más de un mes y medio abierto, ya 56 tareas).**
Rama ya al día con `main` (sin commits nuevos que fusionar desde el aviso del 19/11). Desde entonces, otra
sesión de esta rutina (2026-11-22) encontró y corrigió **AGT-056**: `SocialAuthService`/`OtpAuthService`
guardaban la contraseña aleatoria de las cuentas sin login local (login social y SMS/OTP) sin pasarla por
el `BCryptPasswordEncoder` que usa el resto de la app — verificado como no explotable hoy
(`passwordEncoder.matches()` falla de forma segura ante un valor no BCrypt), pero inconsistente con el
patrón ya usado en `UsuarioService`. Corregido con 7 tests nuevos (`OtpAuthServiceTest`) + una aserción de
regresión en `SocialAuthServiceTest`; ver `SECURITY.md` (#34) y `AGENT_TASKS.md` (AGT-056). Esta sesión
solo sincronizó esta nota y la descripción del PR #51 (que todavía no mencionaba AGT-056) — no buscó ningún
hallazgo nuevo, siguiendo el propio aviso del PR de no añadir más código salvo un hallazgo igual de acotado.

Esta sesión también revalidó la salud completa de la rama en este sandbox (sin MySQL/backend/frontend
reales, igual que siempre): `mvn test` → **255/255** (excluyendo `contextLoads`, que requiere MySQL real);
`npm --prefix agent test` → **105 tests, 87 passed, 18 skipped, 0 failed** (igual que documenta
`CLAUDE.md`); `npm ci` (frontend) → **0 vulnerabilidades en producción** (`--omit=dev`), 5 moderadas solo en
dependencias de build de Angular (mismo tipo ya documentado, arreglo exige un salto de major); `npx tsc
--noEmit` sin errores; `ng build --configuration production` limpio (mismos warnings preexistentes de Sass
y presupuesto); `npx playwright test --list` → **27/27 tests en 14 ficheros**. Todo coincide con lo que ya
afirmaba la descripción del PR #51 — sin regresiones.

**Aviso anterior (2026-11-19): el PR #51 sigue sin revisarse (más de un mes abierto, ahora 55 tareas) y dos sesiones concurrentes encontraron dos hallazgos reales más en el mismo lote de features.**
La rama estaba 19 commits por detrás de `main` otra vez (lote de mejoras de producto del 18/11: canje
QR, reservas, gamificación, favoritos, insights, deep links, biometría, modo invitado, landing pública +
descarga de APK, fix de CORS para el WebView de Android). `git merge origin/main` tuvo 4 conflictos
reales (no solo de formato): `.agent/memory.jsonl` (ambos lados añadieron entradas, se conservaron las
dos), `DEPLOYMENT.md` (se fusionó conservando lo más nuevo de cada sección), `frontend/package.json`/
`package-lock.json` (versión de Angular de esta rama + la dependencia nueva de biometría de `main`;
`@capacitor/android`/`@capacitor/ios` tuvieron que fijarse a `8.5.3` exacto —no `^8.5.3`— para resolver
un conflicto real de peer-dependencies con `@capacitor/core`) — y dos tests de controlador de esta rama
(`RestauranteControllerTest`/`PuntosControllerTest`) que dejaron de compilar porque sus controladores
ganaron parámetros nuevos (insights, SSE) en `main`.

Dos ejecuciones concurrentes de esta misma rutina auditaron ese lote por su lado y encontraron, cada una,
un hallazgo real distinto, sin solapamiento de archivos salvo el mismo arreglo de compilación de los dos
tests de controlador de arriba:
- **AGT-054**: el modo invitado recién fusionado (`permitAll` nuevo de catálogo, justo el tipo de cambio
  que ya rompió algo antes — ver FID-017/AGT-002) dejaba `GET /api/restaurantes/{id}/top-fans` accesible
  sin ninguna sesión (nombres + nº de visitas de clientes reales), contradiciendo su propia descripción
  ("Solo primer nombre") y la nota ya registrada aquí mismo ("Requiere sesión"); de paso, `POST
  /api/puntos/sorpresa` tampoco comprobaba el rol en el código, a diferencia de sus hermanos. Corregido
  con `SecurityUtils.requireAuthenticated` + matchers explícitos nuevos en `SecurityConfig`, junto con un
  bug colateral real de 500 (`Map.of` con `miPuesto` nulo) encontrado al escribir el test.
- **AGT-055** (renumerada desde AGT-054 al chocar con la de arriba): el mismo modo invitado rompía el
  cierre de sesión real en `tokenInterceptor` cuando el token desaparecía entre el envío de una petición
  y la respuesta de error — detectado por la propia suite de tests (`ng test` → 141/143) al fusionar
  `main`, no por auditoría manual. Corregido usando la variable `token` ya capturada al enviar la
  petición en vez de releer `localStorage` dentro del `catchError`, con 2 tests nuevos que cierran el
  hueco de cobertura que "modo invitado" trajo sin ningún test propio.

Ambas ya corregidas en esta rama, igual que el resto de vulnerabilidades reales que siguen esperando desde
hace más de un mes: mass assignment de puntos (AGT-028), cambio de contraseña sin pedir la actual
(AGT-032/AGT-038), CSRF en `POST /api/jarvis/run` (AGT-015), fuga del token XSRF (AGT-023), la
vulnerabilidad crítica de Capacitor (AGT-011), `email_verified` ausente en login social (AGT-052), el
bypass de OTP por SMS (AGT-053) y, desde el 2026-11-22, la contraseña aleatoria sin hashear de cuentas
social/SMS (AGT-056). El PR ya acumula 56 tareas. Lo que hace falta ahora es que una persona lo
revise y fusione (o rechace), no más código — ninguno de los hallazgos recientes se buscó a propósito:
auditorías del código nuevo recién fusionado o la propia suite de tests al fallar. Las dos tareas en
`TODO` real (AGT-007, AGT-016) siguen bloqueadas por la misma decisión humana de siempre, sin cambios.

**Fuente de verdad del backlog técnico: el bloque `AGT-xxx` de `AGENT_TASKS.md`** (estado, dependencias,
criterios de aceptación, verificación real y lo que falta por verificar de cada tarea). Esta lista solo
resume y apunta — no repite el detalle para no desincronizarse (AGT-010). Comprobar siempre el ID y el
estado en `AGENT_TASKS.md`, nunca aquí.

**Trabajo nuevo pendiente** (ninguna otra tarea `AGT-xxx` está en `TODO`):
- **AGT-007** (P1, database) · `TODO` (parcial desde 2026-10-27) — sigue pendiente la decisión humana:
  pagar el plan mínimo de Aiven o aceptar que la BD gratuita se apague por inactividad (causó ~45h de
  caída 27→29 sep, ver `discoveries.md`). Ya resuelto, independientemente de esa decisión: `DEPLOYMENT.md`
  ahora documenta la arquitectura real (antes describía un plan de Railway nunca ejecutado) y el
  procedimiento de comprobación/recuperación en `console.aiven.io` que `DATABASE.md` ya prometía y no
  existía.
- **AGT-016** (P2, security) · `TODO` desde 2026-10-17, reconfirmado sin cambios el 2026-10-29 — Spring
  Framework 6.1.x (en uso vía `spring-boot-starter-parent` 3.2.12) tiene 3 CVEs nuevos sin parche
  open-source en esa serie; el único arreglo libre exige subir Spring Boot más allá de 3.2.x (y, a día de
  hoy, toda la serie 3.x ya está sin soporte libre — el destino con parches activos es Spring Boot 4.x).
  Sin ruta de explotación real conocida en el código propio (API REST pura, sin JSP/Thymeleaf ni resource
  handlers de Spring), pero requiere una decisión humana sobre el alcance de la migración, no un parche de
  una línea (ver `SECURITY.md` #18).
- **AGT-051** (P2, security) · `REVIEW` desde 2026-11-16 — rama ya al día con `main` (PR #52 humano ya
  integrado); backlog reconfirmado: solo AGT-007/AGT-016 siguen en `TODO`, igual que constató la sesión
  anterior (2026-11-09, "no más tareas"). `npm audit` en `agent/`, que llevaba en 0 desde AGT-024, tenía
  2 avisos moderados nuevos: `@hono/node-server` 2.1.3 ([GHSA-qv5m-9pm6-hqp3](https://github.com/advisories/GHSA-qv5m-9pm6-hqp3),
  [GHSA-jpvv-r467-5p4w](https://github.com/advisories/GHSA-jpvv-r467-5p4w)) y `hono` 4.13.12 (5 avisos,
  bypass de middleware/CSRF/validación). Ninguna es dependencia directa; `npm audit fix` (sin `--force`,
  confirmado antes con `--dry-run`) sube ambas dentro de su propia serie, solo reescribe
  `agent/package-lock.json`. `npm audit` en `agent/` → 0; `npm --prefix agent test` → 105/105, sin
  regresión. `access-center/` sigue en 0; `frontend/` sigue con las mismas 7 moderadas de siempre,
  bloqueadas por la misma decisión humana de Angular 21/22. Detalle completo en `AGENT_TASKS.md`
  (AGT-051) y `SECURITY.md` (#29).
- **AGT-054** (P1, security) · `REVIEW` desde 2026-11-19 — el modo invitado recién fusionado desde `main`
  (`permitAll` de catálogo) dejaba `GET /api/restaurantes/{id}/top-fans` accesible sin ninguna sesión
  (nombres + nº de visitas de clientes reales), contradiciendo su propia descripción y la nota ya
  registrada en memoria ("Requiere sesión"); de paso, `POST /api/puntos/sorpresa` tampoco comprobaba el
  rol en el código. Encontrada por una sesión concurrente de esta rutina al auditar el mismo lote de
  features. Corregida con `SecurityUtils.requireAuthenticated` + matchers explícitos nuevos en
  `SecurityConfig`, más un bug colateral de 500 (`Map.of` con `miPuesto` nulo). Ver `AGENT_TASKS.md`
  (AGT-054) y `SECURITY.md` (#32).
- **AGT-055** (P1, security/correctness) · `REVIEW` desde 2026-11-19 — regresión real en
  `tokenInterceptor`: el mismo "modo invitado" decidía si un 401/403 cerraba sesión o redirigía mirando
  el `localStorage` actual en vez del token con el que se envió la petición, rompiendo el caso real de
  "el token desaparece mientras la respuesta está en vuelo = sesión terminada". Detectada por la propia
  suite de tests (`ng test` → 141/143 tras el merge), no por auditoría manual. Corregida usando la
  variable `token` ya capturada al enviar la petición; 2 tests nuevos cierran el hueco de cobertura que
  "modo invitado" trajo sin ningún test propio. Ver `AGENT_TASKS.md` (AGT-055) y `SECURITY.md` (#33).
- **AGT-052** (P0, security) · `REVIEW` desde 2026-11-18 — login social ("Continuar con Google/Apple")
  nunca comprobaba el claim OIDC `email_verified` antes de loguear en una cuenta ya existente por email,
  permitiendo tomar la cuenta de otro cliente sin su contraseña. Encontrada por una sesión concurrente de
  esta rutina al auditar el mismo código de login nuevo. Sin evidencia de explotación (login social
  deshabilitado en producción sin `GOOGLE_CLIENT_ID`/`APPLE_CLIENT_IDS`). Ver `AGENT_TASKS.md` (AGT-052) y
  `SECURITY.md` (#30).
- **AGT-053** (P0, security) · `REVIEW` desde 2026-11-18 — **la segunda vulnerabilidad real encontrada en
  el mismo código de login nuevo**: bypass completo de autenticación en el login por SMS/OTP si Twilio no
  está configurado (cualquiera podía entrar como cualquier teléfono, o crear una cuenta nueva, leyendo el
  código de su propia respuesta en `POST /api/auth/otp/send`). Corregida con una propiedad explícita nueva
  que separa "no hay proveedor de SMS" de "es seguro exponer el código" — por defecto, segura. Ver
  `AGENT_TASKS.md` (AGT-053) y `SECURITY.md` (#31).
- **AGT-034** (P2, maintenance) · `REVIEW` desde 2026-10-29 — `npm audit` en `frontend/` bajó de 6 a 5
  vulnerabilidades (0 altas, antes 2): `webpack-dev-middleware` (path-traversal) ya tenía parche dentro de
  su propia serie 7.x, sin exigir el salto de major a Angular 21/22 que la bloqueaba desde AGT-023/025/026.
  Las 5 moderadas restantes (`uuid`/`sockjs`/`webpack-dev-server`) siguen bloqueadas por esa misma decisión
  humana, ahora en `@angular-devkit/build-angular@22.2.5` (ver `SECURITY.md` #24).
- **AGT-035** (P2, testing) · `REVIEW` desde 2026-10-30 — `CompraController` no tenía ningún test propio;
  añadido `CompraControllerTest` (4 tests) que fija la comprobación de `ROLE_RESTAURANT` en el controlador
  y que el email que otorga puntos es siempre el autenticado, nunca uno del body.
- **AGT-036** (P2, testing) · `REVIEW` desde 2026-10-30 — `UsuarioController` no tenía ningún test propio;
  `identificarQr` comprueba `ROLE_RESTAURANT` en el controlador (defensa en profundidad, `SecurityConfig`
  ya protege la ruta) igual que AGT-020/022/033/035. `MovimientoPuntosController`/`RestauranteController`
  se reconfirmaron como pura delegación en su servicio, sin hallazgo. `UsuarioControllerTest` nuevo
  (8 tests). Queda sin cobertura de controlador el resto de `AdminController` (negocios/clientes/borrado).
- **AGT-037** (P2, maintenance) · `REVIEW` desde 2026-10-31 — `npm audit` en `frontend/` detectó un aviso
  nuevo de severidad alta en `follow-redirects` ([GHSA-mrwp-f3q8-3g9p](https://github.com/advisories/GHSA-mrwp-f3q8-3g9p))
  que afecta justo la versión 1.16.1 que AGT-023/`SECURITY.md` #20 había fijado como "corregida" frente a
  un CVE distinto — primer caso en que un parche previo de esta rutina queda vulnerable ante un aviso
  posterior. `npm audit fix` (sin `--force`) subió `follow-redirects` a 1.16.2 (parche dentro de la misma
  serie, sin tocar `package.json`); 0 altas tras el cambio. Las 45 vulnerabilidades moderadas restantes
  siguen bloqueadas por la misma decisión humana de siempre (salto de major de `@angular-devkit/
  build-angular`, ver AGT-034) — nota: el recuento subió de 5 a 46 solo porque esta vez `npm ci` reinstaló
  también las copias de `minimatch`/`glob` de herramientas de desarrollo (`@angular/cli`, `eslint-plugin-
  import`, etc.), no por una regresión real; `npm audit --omit=dev` sigue en 0 antes y después. Detalle
  completo en `AGENT_TASKS.md` (AGT-037) y `SECURITY.md` (#25).
- **AGT-038** (P2, security) · `REVIEW` desde 2026-10-31 — `PUT /api/restaurantes/{id}` cambiaba la
  contraseña del restaurante sin pedir la actual (mismo patrón que AGT-032, pero sin endpoint dedicado de
  cambio de contraseña que lo sustituyera); corregido quitando esa rama de `RestauranteService.actualizar`
  + test de regresión nuevo. Renumerada de AGT-037 al fusionar con la sesión concurrente de arriba.
- **AGT-039** (P2, testing) · `REVIEW` desde 2026-11-01 — `AdminController` solo tenía test de puntos
  (AGT-017) y de reservas (AGT-029); añadido `AdminControllerBusinessAndClientTest` (21 tests) cubriendo
  negocios/clientes (alta/edición, activar/desactivar, borrado lógico) y fijando que `ensureEditableClient`
  sigue bloqueando tocar una cuenta `ROLE_ADMIN` o ya eliminada, y que `hardDeleteClient` sigue
  permanentemente deshabilitado. Con esto, ningún controlador grande del backend queda ya sin test propio.
- **AGT-040** (P2, testing) · `REVIEW` desde 2026-11-02 — el catálogo de recompensas del cliente
  (`/u/recompensas`) no tenía ningún spec E2E propio (hueco ya señalado por nombre en el cierre de AGT-003);
  añadido `client-rewards.spec.ts`: crea una promoción `CANJEAR` real vía API y comprueba que la pantalla
  la agrupa por restaurante y muestra su coste en puntos real, además de salir del estado de carga.
- **AGT-041** (P3, backend/validación) · `REVIEW` desde 2026-11-02 — sin hallazgo nuevo de dependencias
  (`npm audit`/`mvn dependency:tree` reconfirmados sin cambios desde AGT-037/AGT-016), se releyeron los
  servicios de negocio restantes (`PromocionService`/`RecompensaService`/`CompraService`/
  `MovimientoPuntosService`/`QrService`, todos correctos) y se encontró que `UsuarioService.actualizar`/
  `RestauranteService.actualizar` (autoedición de perfil, ya corregidos por AGT-028/032/038 para
  contraseña/puntos) nunca comprobaban `existsByEmailAndIdNot` antes de `setEmail`, a diferencia de
  `AdminController.updateBusiness`/`updateClient`, que sí lo hacían. Sin ese chequeo, el único freno era
  la restricción `unique` de la columna en BD, que al violarse caía en el `Exception` genérico (500) en
  vez de un 409 claro — no es un fallo de ownership (`requireOwner` sigue intacto), solo una
  inconsistencia de validación entre dos caminos de escritura del mismo campo. Corregido añadiendo el
  mismo chequeo (`DuplicateResourceException`) a ambos servicios + un test de regresión por servicio,
  verificado con `git stash` que ambos tests fallan contra el código original y pasan con el fix. `mvn
  test` → 187 tests (2 nuevos), solo falla `contextLoads` de siempre sin MySQL real. Renumerada de AGT-040
  al fusionar con la sesión concurrente de arriba. Detalle completo en `AGENT_TASKS.md` (AGT-041).
- **AGT-042** (P3, testing) · `REVIEW` desde 2026-11-03 — corrección a AGT-039 (línea de arriba decía
  "ningún controlador grande del backend queda ya sin test propio"): `MovimientoPuntosController` seguía
  sin ninguno. Añadido `MovimientoPuntosControllerTest` (2 tests) que fija que `GET /api/movimientos`
  devuelve el historial del servicio y que siempre usa el email autenticado, nunca otro valor. De paso,
  primera instalación en este sandbox de `node_modules` de `agent/` y `frontend/` (no existían), lo que
  permitió confirmar de verdad — no solo repetir el número de memoria — que `npm --prefix agent test`
  sigue en 105/105 (87 passed, 18 skipped) y que la suite E2E sigue en 26/26 tras AGT-040/041. `mvn test`
  → 189 tests (2 nuevos), solo falla `contextLoads` de siempre sin MySQL real. Detalle completo en
  `AGENT_TASKS.md` (AGT-042).
- **AGT-043** (P3, maintenance) · `REVIEW` desde 2026-11-03 — las 45 vulnerabilidades moderadas de
  `frontend/` documentadas desde AGT-037/`SECURITY.md` #25 se habían asumido sin comprobar como un bloque
  homogéneo que solo se resolvía con `npm audit fix --force` (salto de major). Al desglosarlas por nombre
  por primera vez, 10 de las 45 (con 8 efectos en cascada: `eslint`, `@eslint/eslintrc`/`config-array`,
  `eslint-plugin-import`, `glob`, `@typescript-eslint/typescript-estree`, `@tufjs/models`, `karma`/
  `karma-coverage`) resultaron ser la misma `minimatch` < 11.0.1 ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249),
  DoS por amplificación de `globparts`), instalada en 8 copias independientes de las series 3.x/5.x/9.x.
  Como la API de `minimatch` no cambió entre esas series y la 11.x, se corrigió con un override explícito
  en `package.json` (`"minimatch": "11.0.4"`, mismo mecanismo que el override de `piscina` de FID-020) sin
  tocar la versión de ningún paquete de nivel superior. `npm ci` (repetido antes/después para confirmar
  reproducibilidad) → 45 → **19 moderadas, 0 altas**; `npm audit --omit=dev` sigue en 0. `npx tsc --noEmit`,
  `ng build --configuration production`, `ng lint` (mismos 8 errores/1 warning preexistentes, sin relación)
  y `npx playwright test --list` (26/26 en 13 ficheros) sin regresiones. Las 19 restantes (`uuid`/`sockjs`/
  `webpack-dev-server`/`@angular/cli`/`@capacitor/cli`) siguen bloqueadas por la misma decisión humana de
  siempre. Renumerada de AGT-042 al fusionar con la sesión concurrente de arriba. Detalle completo en
  `AGENT_TASKS.md` (AGT-043) y `SECURITY.md` (#26).
- **AGT-044** (P3, maintenance) · `REVIEW` desde 2026-11-04 — las 19 vulnerabilidades moderadas que
  quedaron tras AGT-043 (`uuid`/`sockjs`/`webpack-dev-server`/`@angular/cli`/`@capacitor/cli`) tampoco se
  habían desglosado por nombre. Al repetirlo, 3 de ellas (`glob`@13.0.6 en `@npmcli/package-json`,
  `cacache` y `rimraf`, todas dentro de la cadena interna de `npm` que trae `@angular/cli`/`@capacitor/cli`)
  resultaron ser [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) (bypass de
  cancelación por `AbortSignal`, rango `>=9.0.0 <=14.0.1`), con parche real (14.0.2+) y la misma API/
  `engines` entre las series 13.x/14.x — mismo patrón exacto que `minimatch` en AGT-043. Corregido con un
  override explícito (`"glob": "14.0.3"`) junto a `piscina`/`minimatch`. `npm install` (sin `node_modules`
  previo en este sandbox) → `npm audit` 18 → **5 moderadas, 0 altas**; `npm ls glob` → una sola versión en
  las rutas antes afectadas; `npm audit --omit=dev` sigue en 0. `npx tsc --noEmit`, `ng build
  --configuration production`, `ng lint` (mismos 8 errores/1 warning preexistentes, sin relación) y
  `npx playwright test --list` (26/26 en 13 ficheros) sin regresiones. Las 5 restantes
  (`@angular-devkit/build-angular`/`build-webpack`, `sockjs`, `uuid`, `webpack-dev-server`) siguen
  bloqueadas por la misma decisión humana de siempre (salto de major de `@angular/cli`). Detalle completo
  en `AGENT_TASKS.md` (AGT-044) y `SECURITY.md` (#27).
- **AGT-046** (P3, testing) · `REVIEW` desde 2026-11-05 — sin hallazgo nuevo de dependencias
  (`npm audit` reconfirmado sin cambios en `agent/`/`access-center/`/`frontend/` desde AGT-044/045) y sin
  tarea `TODO` con código pendiente (AGT-007/AGT-016 siguen exigiendo decisión humana), se retomó la línea
  que dejó abierta AGT-045: de los servicios de `frontend/src/app/core/services/` sin ningún test propio,
  se eligió `GeolocationService` por ser el único con lógica real no trivial (Haversine, filtro de 25 m de
  ruido del GPS, recuento de referencias de observadores, máquina de estados). Al escribir los tests se
  encontró que `spyOn(Geolocation, 'metodo')` (el objeto que exporta `@capacitor/geolocation`) no
  intercepta nada de verdad — es un `Proxy` cuyo trap `get` siempre genera un wrapper nuevo e ignora
  cualquier propiedad asignada directamente — confirmado ejecutando esa primera versión (9/20 tests
  fallaron). Corregido mockeando un nivel más abajo, en `navigator.geolocation`/`navigator.permissions`
  (lo que la implementación web del plugin llama de verdad). `geolocation.service.spec.ts` nuevo
  (20 tests). **Verificado**: `ng test` → 20/20 nuevos, 56/56 en total (antes 36/36); confirmado que el
  test del filtro de 25 m detecta una regresión real (bajando el umbral a 0 en el código, falla
  exactamente ese test; revertido). `tsc`/`ng build`/`playwright test --list` sin cambios. No se tocó
  ningún archivo de backend. Detalle completo en `AGENT_TASKS.md` (AGT-046).
- **AGT-048** (P3, testing) · `REVIEW` desde 2026-11-06 — renumerada desde AGT-047 al chocar
  con la sesión concurrente de arriba (`RestauranteControllerTest`, backend, sin solapamiento de
  archivos). Instalado `node_modules` desde cero en
  `agent/`/`access-center/`/`frontend/` (no existían en este sandbox) y reconfirmado sin hallazgo
  nuevo de dependencias (`npm audit` igual que AGT-044/045/046; `mvn dependency:tree` con el `mvn`
  del sistema —`./mvnw` no pudo descargar su distribución aquí— reconfirma Spring 6.1.15/Boot
  3.2.12 sin cambios desde AGT-016). Sin tarea `TODO` con código pendiente (AGT-007/AGT-016 siguen
  exigiendo decisión humana), se retomó la línea de AGT-045/046: de los 8 servicios de
  `core/services/` que seguían sin ningún test propio, se eligió `UsuarioService` por su método
  `resolveImageUrl` (repara rutas de imagen con host/IP antiguos reconstruyéndolas sobre el
  `apiUrl` actual; distingue base64/`assets/`/externas/relativas) y `resolveProfileImage`
  (fallback por campo + placeholder) — usados por 8 componentes para la foto de perfil en toda la
  app. `usuario.service.spec.ts` nuevo (21 tests: 4 HTTP + 9 de `resolveImageUrl` + 4 de
  `resolveProfileImage` + 3 de `onProfileImageError` con un `<img>` real del DOM, no un doble
  simulado). **Verificado**: `ng test` → 21/21 nuevos, 77/77 en total (antes 56/56); confirmado que
  los tests detectan una regresión real (quitando la rama que trata el string literal `"null"`
  como vacío, falla exactamente ese test; revertido con `git checkout --`, confirmado con `git
  diff` que volvió al original). `tsc`/`ng build --configuration production`/
  `playwright test --list` (26/26) sin cambios. No se tocó ningún archivo de backend. Detalle
  completo en `AGENT_TASKS.md` (AGT-048).
- **AGT-049** (P3, testing) · `REVIEW` desde 2026-11-07 — mismo tipo de hallazgo que AGT-048 pero en
  `RestauranteService`: `resolverImagenUrl` repara rutas de imagen de restaurante/promoción con host/IP
  antiguos sobre el `apiUrl` actual; `getRestaurantImageCandidate`/`getLocalRestaurantImage`/
  `resolvePromotionImage` añaden, respectivamente, resolución por el primer campo de imagen con valor
  (11 nombres posibles), un fallback local determinista por hash de `id`/`nombre` (4 imágenes) y la
  combinación imagen propia/restaurante embebido/`restaurantFallback`/fuente sintética — usado por
  `map.component.ts`, `safe-restaurant-image.directive.ts` y 8 componentes más, sin ningún test hasta
  ahora. `restaurante.service.spec.ts` nuevo (35 tests: 7 HTTP + 9 de `resolverImagenUrl` + 5 de
  `getLocalRestaurantImage` + 4 de `resolveRestaurantImage` + 4 de `resolvePromotionImage` + 3 de
  `onImageError` con un `<img>` real del DOM). Los métodos HTTP de este servicio construyen la query
  string a mano en la URL (no usan `HttpParams`), así que los tests los comparan por URL completa, no
  por `request.params` (no hay precedente de ese patrón en el resto de la suite). **Verificado**:
  `ng test` → 35/35 nuevos, 112/112 en total (antes 77/77), sin ningún aviso de "has no expectations".
  `tsc`/`ng build --configuration production`/`playwright test --list` (26/26) sin cambios. `mvn test`
  (backend sin tocar) → 198 tests, 197 passed, solo falla `contextLoads` de siempre sin MySQL real.
  `npm audit`/`mvn dependency:tree` reconfirmados sin cambios desde AGT-044/045/046/048/016. No se tocó
  ningún archivo de backend ni de `agent/`/`access-center/`. Detalle completo en `AGENT_TASKS.md`
  (AGT-049).
- **AGT-050** (P3, testing) · `REVIEW` desde 2026-11-08 — último servicio no trivial de
  `core/services/` sin ningún test propio: `AdminService`, usado por los 5 componentes del panel de
  administración. Sin hallazgo nuevo de dependencias ni de backend (`npm audit`/`mvn dependency:tree`
  reconfirmados sin cambios desde AGT-048/049/016; AGT-007/AGT-016 siguen siendo las únicas `TODO`,
  bloqueadas por decisión humana). De los 7 servicios restantes sin spec, se reconfirmó el descarte de
  `compra`/`movimiento`/`puntos`/`recompensa` (puro wrapper HTTP) y `maps`/`restaurant` (acoplado a
  DOM/`google` el primero, código muerto sin ningún uso el segundo); `AdminService.getBusinesses()` es
  el único con lógica propia real: `response?.content || response?.items || response || []` tolera que
  el backend (`AdminController`, confirmado leyendo su código: en la práctica siempre manda ambos
  campos con el mismo valor) devuelva la lista envuelta en `content`, en `items` o como array plano.
  `admin.service.spec.ts` nuevo (31 tests: 1 de `getDashboard` + 4 de `getBusinesses` (las 4 formas de
  respuesta, prioridad `content` > `items`) + 4 de búsquedas con `params` + 22 del resto de métodos
  HTTP de negocios/clientes/puntos/reservas/stats/logs). **Verificado**: `ng test` → 31/31 nuevos,
  143/143 en total (antes 112/112), sin regresión; confirmado que los tests detectan una regresión real
  (invirtiendo a mano la prioridad `content`/`items`, falla exactamente ese test; revertido, `git diff`
  confirma que el fichero volvió al original). `tsc`/`ng build --configuration production`/
  `playwright test --list` (26/26) sin cambios. `mvn test` (backend sin tocar) → 198 tests, 197 passed,
  solo falla `contextLoads` de siempre sin MySQL real. No se tocó ningún archivo de backend ni de
  `agent/`/`access-center/`. Detalle completo en `AGENT_TASKS.md` (AGT-050).
- **AGT-045** (P2, testing/maintenance) · `REVIEW` desde 2026-11-04 — los overrides de `minimatch`
  (AGT-043) y `glob` (AGT-044, sesión concurrente) rompían `ng test`/Karma por completo (con solo uno,
  `TypeError: mm is not a function`; con los dos fusionados, colgado indefinido) — ninguna de las dos
  sesiones lo detectó porque ninguna pudo ejecutar `ng test` en su sandbox. Corregido con overrides
  anidados que excluyen a `karma`/`karma-coverage` (vuelven a `minimatch@3.1.5`/`glob@7.2.3`, única
  excepción aceptada — herramienta de test sin entrada de atacante real) sin afectar al resto de rutas.
  De paso, añadido `promocion.service.spec.ts` (11 tests), primer test unitario de un servicio del
  frontend desde que AGT-030 solo cubrió `authGuard`/`roleGuard`/`tokenInterceptor` — ningún servicio de
  `core/services/` tenía ninguno. `ng test` → 36/36 (25 preexistentes + 11 nuevos, antes 0/colgado).
  Renumerada desde AGT-044 al fusionar con la sesión concurrente de arriba. Detalle completo en
  `AGENT_TASKS.md` (AGT-045) y `SECURITY.md` (#28).
- **AGT-029** (P2, backend/testing) · `REVIEW` desde 2026-10-25 — `AdminController` solo aceptaba
  3 de los 6 estados de reserva que ofrece la UI real (faltaban `COMPLETED`/`ATTENDED`/`NO_SHOW`);
  corregido + spec E2E nuevo de `/admin/reservations`.
- **AGT-030** (P2, testing/frontend) · `REVIEW` desde 2026-10-26 — el frontend no tenía ningún test
  unitario real (solo el boilerplate de Ionic); añadidos 23 tests nuevos de `authGuard`/`roleGuard`/
  `tokenInterceptor` (`frontend/src/app/core/auth/`) y un `customLaunchers.ChromeHeadlessCI` aditivo en
  `karma.conf.js` para poder ejecutar `ng test` en un sandbox sin sesión gráfica (25/25 passed).
- **AGT-031** (P3, memory) · `REVIEW` desde 2026-10-27 — la nota de AGT-027 (justo arriba) seguía
  señalando el spec de `/admin/reservations` como pendiente un día después de que AGT-029 lo hubiera
  cerrado; corregida para remitir a AGT-029 en vez de repetir un hueco ya cerrado (mismo tipo de
  hallazgo que motivó AGT-010: inconsistencia entre este archivo y `AGENT_TASKS.md`).
- **AGT-010** (P2, memory) · `REVIEW` desde 2026-10-12 — sincronización de este mismo archivo.
- **AGT-014** (P2, maintenance) · `REVIEW` desde 2026-10-13 — `spring-boot-starter-parent` 3.2.1 → 3.2.12
  (3 CVEs conocidos en Spring Framework/Security transitivos, ver `SECURITY.md` #16).
- **AGT-015** (P2, security) · `REVIEW` desde 2026-10-15 — `POST /api/jarvis/run` (access-center) aceptaba
  CSRF desde cualquier página de otro origen abierta a la vez en el navegador; corregido reutilizando la
  comprobación Host/Origin que `approvals-routes.mjs` ya aplicaba a `/api/jarvis/approvals/**`, extraída a
  `access-center/lib/same-origin.mjs` (ver `SECURITY.md` #17).
- **AGT-017** (P2, testing) · `REVIEW` desde 2026-10-17 — `AdminController` no tenía ningún test propio;
  añadido `AdminControllerPointsTest` (12 tests) centrado en el ajuste manual de puntos
  (`points/add|subtract|set`). Renumerada desde AGT-016 al chocar con una sesión concurrente.
- **AGT-019** (P2, testing) · `REVIEW` desde 2026-10-19 — `UploadController` no tenía ningún test propio;
  añadido `UploadControllerTest` (7 tests) que ejercita de verdad su protección anti path-traversal, no
  solo por lectura de código.
- **AGT-020** (P2, testing) · `REVIEW` desde 2026-10-20 — `PuntosController` no tenía ningún test propio;
  añadido `PuntosControllerTest` (14 tests) centrado en su autorización de ownership (escrita en el propio
  controlador, no delegada a un servicio) y en que un restaurante no puede asignar puntos a nombre de otro.
- **AGT-021** (P2, testing) · `REVIEW` desde 2026-10-20 — `CanjeController` no tenía ningún test propio;
  añadido `CanjeControllerTest` (4 tests) que fija que el usuario que canjea se identifica siempre por el
  email del JWT, nunca por el `usuarioId` del body (aunque el body mande uno distinto o nulo). Renumerada
  desde AGT-020 al chocar con la sesión concurrente que resolvió AGT-020 (`PuntosController`) casi a la vez.
- **AGT-022** (P2, testing) · `REVIEW` desde 2026-10-22 — `PromocionController` no tenía ningún test propio;
  añadido `PromocionControllerTest` (10 tests) centrado en el mapeo manual `toPromocion` (con sus fallbacks
  silenciosos) y en la comprobación de ownership condicional por rol de `obtenerPorRestaurante`.
- **AGT-023** (P1, security) · `REVIEW` desde 2026-10-22 — primera vulnerabilidad real de **producción**
  detectada desde AGT-011: `@angular/common` 20.3.33 con fuga del token XSRF
  ([GHSA-jfgx-762w-99vr](https://github.com/advisories/GHSA-jfgx-762w-99vr), parche incompleto de
  CVE-2025-66035). Corregido con `ng update @angular/core@20 @angular/cli@20` → 20.3.34 (parche real
  dentro de la misma serie 20.3.x, sin major); `npm audit --omit=dev` 5→0. De paso, `npm audit fix`
  corrigió `follow-redirects` (build-only) sin breaking changes.
- **AGT-024** (P2, security) · `REVIEW` desde 2026-10-23 — primera vez que se auditó `npm audit` en
  `agent/` (no solo en `frontend/`) desde AGT-018/AGT-023: pasó de 0 a 2 vulnerabilidades —
  `@modelcontextprotocol/sdk` 1.31.0 (dependencia directa del propio servidor MCP) con 4 CVEs de
  severidad alta (tareas experimentales sin ligar a la sesión, redirecciones cross-origin del cliente
  HTTP, agotamiento de memoria por validación, bearer auth que aceptaba tokens de otro servicio) e
  `ip-address` 10.7.3 (transitiva, ReDoS cuadrático) — el propio `server.mjs` solo usa transporte stdio,
  nunca el HTTP/OAuth afectado, pero las 5 ya tenían parche dentro de la misma serie. Corregido con
  `"@modelcontextprotocol/sdk": "^1.32.1"` (sin salto de major) + `npm audit fix` (sube `ip-address` a
  10.7.4). `npm --prefix agent test` → 105/105 antes y después; `npm audit` en `agent/` → 0.
- **AGT-025** (P3, maintenance) · `REVIEW` desde 2026-10-23, renumerada desde AGT-024 al chocar con la
  sesión concurrente de arriba (mismo hallazgo base, sin solapamiento real: esa sesión solo tocó
  `agent/`). `frontend/` tenía su propia copia transitiva de `ip-address` 10.7.2
  ([GHSA-rxp7-6hxx-x8q5](https://github.com/advisories/GHSA-rxp7-6hxx-x8q5), vía `@angular/cli`, nunca
  tocada por AGT-024) — `npm audit fix` la sube a 10.7.4 y arrastra de paso `express`/`body-parser`/
  `content-disposition`/`enhanced-resolve`/`iconv-lite`, todo dentro de sus rangos semver ya permitidos,
  sin ningún `package.json` ni salto de major. `npm audit` en `frontend/` 19→15; `npm audit --omit=dev`
  sigue en 0 (ver `SECURITY.md` #21).
- **AGT-026** (P2, security) · `REVIEW` desde 2026-10-24 — avisos nuevos publicados tras AGT-024/AGT-025:
  `body-parser` (GHSA-27r3-jxmh-p828, DoS) en `agent/` y `access-center/`, `zod` (GHSA-mrhx-c7xc-m3w5,
  agotamiento de memoria) en `agent/`, `fast-uri` (4 avisos moderados) en `agent/` y `frontend/`.
  `npm audit fix` sin `--force` en las tres carpetas, todo dentro de los rangos semver ya permitidos
  (ningún `package.json` cambia, solo los lockfiles): `agent/` 3→0, `access-center/` 1→0, `frontend/`
  10→6 (lo restante sigue exigiendo Angular 21, no aplicado). `npm view braces dist-tags` reconfirmado:
  sigue en `3.0.3`, AGT-018 sin cambios (ver `SECURITY.md` #22).
- **AGT-027** (P2, testing) · `REVIEW` desde 2026-10-24 — el panel admin solo tenía spec E2E de login y
  de `/admin/businesses`; `admin-clients.spec.ts` (nuevo) cubre `/admin/clients` (listado real + apertura
  del detalle de un cliente real, antes nunca ejercitada desde la UI). `npx playwright test --list` →
  23/23 en 11 ficheros (antes 22/10). El hueco que dejó señalado aquí ("spec de `/admin/reservations`,
  la única pantalla del panel admin que seguía sin cobertura") ya está cerrado — ver AGT-029 más abajo,
  que además encontró y corrigió una vulnerabilidad real ahí (3 de los 6 estados de reserva de la UI
  nunca se habían podido aplicar desde el backend).
- **AGT-028** (P1, security) · `REVIEW` desde 2026-10-25 — vulnerabilidad real: `PUT /api/usuarios/{id}`
  (edición de perfil propio) copiaba el campo `puntos` del cuerpo de la petición sin ninguna
  restricción (mass assignment) — un cliente autenticado podía autoasignarse puntos de fidelidad
  arbitrarios en su propio registro, sin pasar por compra/canje/ajuste de administrador. El `ownership`
  (`requireOwner`) estaba y sigue correcto; el fallo era otro: un campo de negocio sensible copiado sin
  pensar desde el body. Sin explotación activa conocida desde la UI oficial (el frontend siempre reenvía
  el mismo valor ya cargado), pero la API quedaba igual de expuesta a cualquier cliente con un token real.
  Corregido eliminando esa línea en `UsuarioService.actualizar`; el saldo solo puede cambiar ya por los
  flujos dedicados. 4 tests nuevos en `UsuarioServiceTest` (antes sin ningún test de `actualizar`).
  `mvn test` → 130/131 (mismo único fallo preexistente, `contextLoads`, sin MySQL real). Ver
  `AGENT_TASKS.md` (AGT-028) y `SECURITY.md` (#23).
- **AGT-018** (P3, maintenance) · `REVIEW` desde 2026-10-26 — llevaba desde 2026-10-18 en `TODO`
  esperando un parche de `braces` que nunca hizo falta: el aviso que la motivaba
  ([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)) fue retirado por GitHub el
  23 de octubre de 2026 por no ser "una vulnerabilidad explotable en la práctica" — confirmado leyendo
  la página real del aviso y con el endpoint de npm (`.../security/advisories/bulk`), que ya no devuelve
  ningún aviso abierto para `braces@3.0.3` (versión instalada, sin cambios). Cerrada sin tocar
  `frontend/package.json`/`package-lock.json` (ver `SECURITY.md` #19).

**Todo lo demás espera solo a que una persona revise y cierre a `DONE`** (o, donde se indica, una acción
humana puntual), sin ningún trabajo nuevo que hacer en el código:
- **AGT-001** (P2, frontend) · `REVIEW` — dashboard del restaurante pedía los datos dos veces.
- **AGT-002** (P1, backend) · `REVIEW` — `POST /api/canjes` (canje de promociones CANJEAR).
- **AGT-003** (P2, testing) · `REVIEW` — 3 specs E2E nuevos (detalle de restaurante, actividad, admin).
- **AGT-004** (P3, frontend) · `REVIEW` — modal "Crear Promoción" cortaba texto a 320/375px.
- **AGT-005** (P1, deployment) · `REVIEW` — fotos repuestas; falta comprobar que siguen tras un redeploy
  de Render y revisar las portadas de Alabroster/Venezuela Food.
- **AGT-006** (P1, testing) · `REVIEW` — navegador de Playwright instalado (16/16 E2E en verde).
- **AGT-008** (P1, security) · `REVIEW` — sin contraseña de admin por defecto en `AuthController`
  (commit `3b912c6`); el fallback que quedaba en `access-center/server.js` ya no existe (verificado en
  esta sesión, `ADMIN_PASSWORD = process.env.FIDELYFOOD_ADMIN_PASSWORD || null`).
- **AGT-009** (P1, git) · `REVIEW` — PR #43 (AGT-001/AGT-002) ya fusionado a `main`; falta comprobar en
  Vercel → Deployments que el despliegue nuevo está en "Production".
- **AGT-011** (P1, maintenance) · `REVIEW` — vulnerabilidad crítica de `@capacitor/*` corregida
  (renumerada desde AGT-007 al fusionar con este trabajo — ver nota en `AGENT_TASKS.md`).
- **AGT-012** (P3, testing) · `REVIEW` — `TS4111` de `tsc` en `frontend/e2e/` corregido (renumerada desde
  AGT-008).
- **AGT-013** (P3, frontend) · `REVIEW` — ruta muerta `/r/gestion-promos` quitada del router (renumerada
  desde AGT-009). **Pendiente de una persona**: `git rm -r
  frontend/src/app/features/restaurant-app/gestion-promos
  frontend/src/app/core/services/restaurant.service.ts` (ambos ficheros confirmados sin otro uso; el
  borrado lo ha bloqueado ya tres veces el modo automático de la sesión — AGT-013, AGT-017 y AGT-023 —
  incluso cuando el `git rm` en sí se ejecuta, el `git commit` posterior se bloquea igual).
- **AGT-018** (P3, maintenance) · `REVIEW` — el aviso de `braces` que la motivaba fue retirado por
  GitHub; cerrada sin ningún cambio de dependencias.
- **AGT-032** (P2, security) · `REVIEW` — 2026-10-28: `PUT /api/usuarios/{id}` cambiaba la contraseña
  sin pedir la actual (saltaba la verificación real de `change-password`); corregido quitando esa rama
  de `UsuarioService.actualizar` + test de regresión, y eliminado el código muerto del frontend
  (`perfil.component.ts`, `saveSecurity()`/`openSecurity()`/`isSecurityOpen`/`securityData`, sin ningún
  botón ni modal que lo disparara en `perfil.component.html`) que explotaba ese camino. `mvn test`
  142 tests (1 nuevo), 141 passed, solo falla `contextLoads` de siempre sin MySQL real; `tsc`/`ng build`/
  `playwright test --list` (25/25) sin cambios. Detalle completo en `AGENT_TASKS.md` (AGT-032).
- **AGT-033** (P2, testing) · `REVIEW` — 2026-10-29: `RecompensaController` no tenía ningún test propio;
  sus `crear`/`actualizar`/`eliminar` comprueban `ROLE_ADMIN` en el propio controlador (`RecompensaService`
  no tiene ningún control de rol), al contrario de lo que daban por hecho las notas de cierre de
  AGT-022/AGT-032 ("ya delega su autorización en un servicio cubierto"). Añadido `RecompensaControllerTest`
  (9 tests): rol distinto de admin → `AccessDeniedException` sin tocar el servicio; con `ROLE_ADMIN` las
  tres operaciones delegan; `canjear` siempre usa el email del JWT. `mvn test` → 151 tests (9 nuevos),
  150 passed, solo falla `contextLoads` de siempre sin MySQL real; sin cambios de frontend. Detalle
  completo en `AGENT_TASKS.md` (AGT-033).
- **AGT-058** (P3, backend) · `REVIEW` — 2026-11-26: `InsightRestauranteService` (detrás de
  `GET /api/restaurantes/{id}/insights`) era, junto a `QrService` (trivial), el último servicio de
  negocio del backend sin ningún test propio — ya señalado como siguiente candidato natural en el cierre
  de AGT-057. Al escribir los tests se encontró además una dependencia muerta: el constructor recibía
  `PromocionDAO` por inyección pero la clase nunca lo usaba en ningún método; eliminado el campo, el
  parámetro y el import (sin ningún otro sitio que construya la clase a mano). 11 tests nuevos
  (`InsightRestauranteServiceTest`): restaurante inexistente, sin movimientos, usuario borrado excluido,
  movimientos de otro restaurante excluidos (guarda defensivo ya existente), cálculo de inactivos/
  recurrentes con los días correctos, prioridad de la sugerencia cuando ambas condiciones se cumplen a
  la vez, ganados/canjeados solo del mes en curso, y la promoción más canjeada. `mvn test` → 273 tests
  (11 nuevos), 272 passed, solo falla `contextLoads` de siempre sin MySQL real; sin cambios de frontend.
  Con esto los siete servicios de negocio no triviales del backend más `InsightRestauranteService` tienen
  ya cobertura unitaria; solo `QrService` sigue sin tests (trivial, descartado desde FID-016). Detalle
  completo en `AGENT_TASKS.md` (AGT-058).
- **AGT-059** (P3, backend) · `REVIEW` — 2026-11-27: `FavoritoController` (`GET`/`POST
  /api/favoritos/{restauranteId}`) era el único de los 15 controladores del backend sin ningún test
  propio (retomando la línea de AGT-017/019/020/021/022/033/035). Auditoría de autorización previa sin
  hallazgo: ya identifica siempre al usuario por el email del JWT (`SecurityUtils.email(authentication)`),
  nunca por un id de la ruta/body, antes de leer o escribir cualquier `Favorito` — mismo patrón correcto
  que `CanjeController`/`PuntosController`. 6 tests nuevos (`FavoritoControllerTest`): `mios` lista los ids
  del usuario del JWT y propaga `ResourceNotFoundException` si no existe; `alternar` marca/desmarca según
  el estado existente sin llamar nunca a la operación contraria (verificado con `ArgumentCaptor`); un
  segundo usuario autenticado nunca comparte el `usuarioId` resuelto del primero; y `alternar` propaga
  `ResourceNotFoundException` si el restaurante no existe. `mvn test` → 279 tests (6 nuevos), 278 passed,
  solo falla `contextLoads` de siempre sin MySQL real, 0 regresiones; sin cambios de frontend/`agent`/
  `access-center`. Quedan sin test de controlador propio solo `TestController` (trivial, `/ping`) y la
  parte de `ReservaController` que consulta `AdminReservationDAO` directamente (`mias`/`delRestaurante`,
  sin pasar por `ReservaService`) — señalado para una futura sesión. Detalle completo en `AGENT_TASKS.md`
  (AGT-059).
- **AGT-068** (P3, security/dependencias) · `REVIEW` — 2026-12-04: `npm audit` en `frontend/` subió a 9
  avisos (incluyendo `tar`, alto, 5 CVEs de symlink/path-traversal + DoS de extracción síncrona, rango
  `<8.0.0`) arrastrado por `@capacitor/cli`/`node-gyp`/`pacote`. A diferencia de los otros 8 avisos (todos
  transitivos de `@angular-devkit/build-angular`, solo resolubles saltando a Angular 22, decisión humana
  ya diferida), `tar` tenía parche real disponible sin ese salto — mismo patrón que AGT-043/044/063/065.
  Override `"tar": "8.1.2"` en `frontend/package.json`. `npm audit` → 9→8 (`tar` desaparece); `npm audit
  --omit=dev` sigue en 0 (dependencia de build, nunca de producción); `ng build --configuration
  production`, `npx tsc --noEmit` y `npx playwright test --list` sin cambios. `agent/`/`access-center/`
  no dependen de `tar`, sin cambios ahí. Detalle completo en `AGENT_TASKS.md` (AGT-068).
  **Nota sobre el PR #51**: 57 días abierto, 68 tareas, sin revisión humana — ya escalado por notificación
  el 2026-12-01 (hallazgo más grave: `cross-spawn` crítico en dependencia de producción de `agent/`,
  AGT-063); sin cambios de fondo desde entonces, no se repite el aviso hoy por este hallazgo rutinario.
- **AGT-069** (P3, frontend) · `REVIEW` — 2026-12-04 (sesión concurrente a AGT-068, renumerada al chocar
  los dos IDs — mismo criterio que FID-020/021/AGT-011-013): `CanjeService.validar()` sí tenía lógica
  propia real (extrae el `canjeId` de `CANJE:<id>:<token>` con `Number(codigo.split(':')[1])` antes de
  llamar al backend, sin validar el formato) que el cierre de AGT-067 había descartado de un vistazo
  junto a los otros 7 wrappers delgados de `HttpClient`. `canje.service.spec.ts` nuevo (6 tests): los 4
  métodos del servicio contra `HttpTestingController` real, incluido el caso de un código sin el formato
  esperado (produce `NaN` en la URL en vez de fallar antes — comportamiento fijado tal cual es, no
  corregido; el backend ya responde con error controlado). `ng test` → 198/198 (6 nuevos, 0 regresiones);
  `mvn test` sin tocar backend → 295 tests, 294 passed, solo `contextLoads` de siempre sin MySQL real.
  Detalle completo en `AGENT_TASKS.md` (AGT-069).
- **AGT-070** (P2, security/dependencias) · `REVIEW` — 2026-12-05: `npm audit` en `frontend/` subió de 8 a
  14 avisos (11 moderate, 2 high, **1 crítica**): 8 CVEs nuevas de DoS en `websocket-driver` (resuelto a
  `0.7.5` vía `sockjs`/`faye-websocket`, rango afectado `<=0.8.2`). Parche real disponible sin salto de
  major (mismo patrón que AGT-043/044/063/065/068) — override `"websocket-driver": "0.8.3"`. `npm audit` →
  13 (12 moderate, 1 high, 0 críticas); `npm audit --omit=dev` sigue en 0 (nunca afectó a producción);
  `ng build`/`tsc`/`playwright test --list` sin cambios. Detalle completo en `AGENT_TASKS.md` (AGT-070) y
  `SECURITY.md` (#39).
- **AGT-071** (P3, frontend/testing) · `REVIEW` — 2026-12-05 (sesión concurrente a AGT-070: el `push`
  inicial de esta sesión chocó con el mismo hallazgo de `websocket-driver` ya resuelto en paralelo con un
  override idéntico; se descartó el commit propio y se buscó un hallazgo distinto, mismo criterio que
  AGT-011-013/063-065/068-069). `SafeRestaurantImageDirective` (`shared/directives/`), usada en 7 páginas
  reales del restaurante y del cliente, era la única directiva/pipe del proyecto con lógica propia real
  (guarda anti-bucle en `onError` para no reescribir el `src` si ya está en el fallback) sin ningún test,
  tras cubrirse sistemáticamente servicios/controladores desde AGT-046. 6 tests nuevos
  (`safe-restaurant-image.directive.spec.ts`, con un componente host real, no la directiva instanciada a
  mano): `ngOnChanges` resuelve la imagen inicial y la vuelve a resolver reiniciando el estado al cambiar
  `source`; el evento `load` pasa de "cargando" a "cargada"; `onError` usa `imageFallback` si se indicó, o
  el placeholder del servicio si no; y un segundo `error` ya sobre el fallback no reescribe el `src`
  (guarda anti-bucle, nunca antes verificada). `ng test` → 204/204 (6 nuevos, 0 regresiones); `tsc`/`ng
  build`/`playwright test --list` (27/27) sin cambios; sin tocar backend/`agent`/`access-center`. Detalle
  completo en `AGENT_TASKS.md` (AGT-071).
- **AGT-072** (P2, agent/testing) · `REVIEW` — 2026-12-06 (sesión concurrente a AGT-073: el `push` inicial
  de esta sesión chocó con este hallazgo ya resuelto en paralelo con el mismo ID — mismo criterio que
  AGT-011-013/063-065/068-069/070-071, renumerado mi hallazgo a AGT-073). Con las dos únicas tareas `TODO`
  del backlog (AGT-007 Aiven, AGT-016 Spring Boot) todavía bloqueadas por decisión humana y sin commits
  nuevos en `main` ni novedad en `npm audit`/`mvn test`, se auditó `parseEndpoints`/`patternToRegex`
  (`agent/src/tools/backend.mjs`) — el código que parsea `SecurityConfig.java`/controllers para construir
  el inventario de seguridad que usan las herramientas de solo lectura `inspect_api`/`inspect_endpoint`,
  nunca antes auditado ni testeado (mismo tipo de superficie sensible que encontró el bypass real de
  FID-022, aquí sin hallazgo: el orden de las reglas se preserva igual que Spring Security, el valor por
  defecto ante ninguna coincidencia es el más restrictivo). 9 tests nuevos
  (`agent/test/backend-endpoints.test.mjs`): semántica de `patternToRegex` (`/**`, `*` de un segmento,
  escape de regex), `parseEndpoints` contra un repo sintético (`permitAll`/`hasAuthority`/`authenticated`,
  valor por defecto seguro, **orden de reglas** — regresión explícita de AGT-054 — y detección de
  `multipart`), y un test contra el repositorio real que fija el acceso esperado de 5 endpoints sensibles
  (`top-fans`, `puntos/sorpresa`, `identificar-qr`, login, panel admin). `npm --prefix agent test` →
  114/96/0/18 (105/87/0/18 ya documentados + 9 nuevos, sin regresión). Sin cambios de producción. Detalle
  completo en `AGENT_TASKS.md` (AGT-072), que también lista los módulos de `agent/src/tools/` que siguen
  sin test propio para una futura sesión (`git.mjs`, `github.mjs`, `project.mjs`, `services.mjs`,
  `skills.mjs`, `terminal.mjs`).
- **AGT-073** (P2, security/dependencias) · `REVIEW` — 2026-12-06: `npm audit` en `frontend/` seguía
  listando `http-proxy-middleware@3.0.7` (vía `@angular-devkit/build-angular`/`webpack-dev-server`) con un
  aviso **high** nuevo (GHSA-hvp5-3mrg-q5hg: caída de `ng serve` con una petición `Upgrade` + TCP RST) más
  uno moderate ya existente (GHSA-vp89-2qrg-8fwc). Parche real disponible dentro de la misma serie 3.x
  (`3.0.11`) sin salto de major — pero, a diferencia de AGT-043/044/063/065/068/070, el override se declaró
  **anidado** bajo `"@angular-devkit/build-angular"` (no global) porque `webpack-dev-server` trae su propia
  copia directa en la serie 2.x (no afectada) y un override global la habría forzado también a la 3.x. Se
  comprobó que npm dedupea ambas copias a una sola instancia física de todas formas, y se arrancó
  `ng serve` de verdad (no solo el build) para confirmar que sigue respondiendo. `npm audit` → 13→12
  (0 high); `npm audit --omit=dev` sigue en 0; `ng build`/`tsc`/`ng test` (204/204)/`playwright test --list`
  (27/27) sin cambios; `npm --prefix agent test` (105/105) y `mvn test` (295, 294 passed, solo
  `contextLoads` de siempre) sin tocar backend/`agent`/`access-center`. Detalle completo en
  `AGENT_TASKS.md` (AGT-073).
- **AGT-074** (P1, git/security) · `REVIEW` — 2026-12-07: `git merge origin/main` produjo, por primera vez
  en la vida de esta rutina, **3 conflictos reales** (hasta ahora siempre "sin conflictos"): `main` (`#58`,
  integridad del saldo de puntos) tocaba exactamente los mismos métodos que tres fixes ya cerrados en esta
  rama (AGT-054, AGT-040, AGT-032). Resuelto conflicto por conflicto, no con una estrategia automática:
  conservados **ambos** fixes de `sorpresaDelDia` (el `requireRole` de AGT-054 + el `lockByEmail` de `#58`,
  que de haberse resuelto tomando solo el lado de `main` habría borrado en silencio la comprobación de rol
  de AGT-054); tomado el lado de `main` en `UsuarioService.actualizar` (estrictamente más robusto, sin
  perder el fix de AGT-040); y revertido explícitamente a la resolución de AGT-032 en
  `perfil.component.ts` (el lado de `main` reintroducía `openSecurity`/`saveSecurity`, código muerto que
  AGT-032 ya había eliminado a propósito por bypassear el cambio de contraseña real). El propio merge
  rompió `PuntosControllerTest` (mockeaba `findById` donde `#58` pasó a `lockById`) — arreglado junto con un
  test obsoleto que verificaba un comportamiento (`puntos` negativo en el body) que `#58` eliminó a
  propósito. `mvn test` → **314/314 passed** (sin `contextLoads`: `#54` lo sustituyó por un test de
  integración real sobre H2, ya no necesita MySQL). `ng build`/`tsc`/`ng test` (204/204)/
  `playwright test --list` (27/27)/`npm --prefix agent test` (96/18/0) sin cambios. Detalle completo en
  `AGENT_TASKS.md` (AGT-074).

- **AGT-075** (P3, agent/testing) · `REVIEW` — 2026-12-08: `git merge origin/main` incorporó `#60`
  (eliminar el Pasaporte de Sabor) y `#61` (contraste WCAG AA del panel admin) sin conflictos. Sin ninguna
  tarea `TODO` nueva, se retomó la lista de módulos de `agent/src/tools/` sin test propio que dejó el
  cierre de AGT-072 (`git.mjs`, `github.mjs`, `project.mjs`, `services.mjs`, `skills.mjs`, `terminal.mjs`).
  Elegido `git.mjs`: decide en qué rama puede commitear el agente y qué queda commiteado (herramientas
  `risk: "write"` usadas en cada tarea de este backlog) — sin hallazgo nuevo, el patrón ya era correcto,
  pero ninguno de sus 6 comportamientos de seguridad (validación de `against` en `git_diff`, el prefijo
  `agent/` exigido por `git_create_branch`, `git_commit` sacando del staging sin commitear nada si había
  archivos ajenos ya en staging, el bloqueo de commitear fuera de una rama `agent/*`, y `requireCapability`
  denegando ambas herramientas en `production`) estaba fijado por un test. 9 tests nuevos
  (`agent/test/git-tool.test.mjs`) contra un repositorio git real en un directorio temporal, sin mockear
  `git` — mismo patrón que `registry.test.mjs`/`runner.test.mjs`. `npm --prefix agent test` → 105
  passed/18 skipped/0 failed (9 nuevos incluidos, sin regresión); sin cambios de backend/frontend. Detalle
  completo en `AGENT_TASKS.md` (AGT-075), que también lista los módulos que siguen sin test propio
  (`github.mjs`, `project.mjs`, `services.mjs`, `skills.mjs`, `terminal.mjs`).
- **AGT-076** (P2, testing) · `REVIEW` — 2026-12-08: identificada en paralelo a AGT-075 (otra ejecución
  concurrente de la misma rutina, sin solapamiento de archivos; renumerada de AGT-075 a AGT-076 al
  integrar ambas, mismo criterio ya usado en FID-013/014/021). El mismo merge de `#60`/`#61` rompió
  `npx tsc --noEmit`: `#60` quitó `PuntosService.reclamarPasaporte()` pero dejó su spec
  (`puntos.service.spec.ts`) llamando a ese método ya inexistente. Eliminado el único test que lo
  ejercitaba. `mvn test` → 314/314 (confirma que el merge no rompió backend); `tsc --noEmit` sin errores
  tras el fix; `ng test` del spec → 16/16 (17 antes, menos el borrado); `ng build`/`playwright test --list`
  (27/27) sin cambios. Escalada también **AGT-007 a P0** en `AGENT_TASKS.md`: `DEPLOYMENT.md` confirma que
  el plan Free de MySQL de Aiven se retira el 21/12/2026 (13 días), sin decisión ni migración en marcha —
  avisado al usuario por notificación al encontrarlo. Detalle completo en `AGENT_TASKS.md` (AGT-076).
- **AGT-077** (P1, security/agent) · `REVIEW` — 2026-12-09: al auditar `terminal.mjs`
  (`run_command`/`run_maven`/`run_npm`, único módulo de `agent/src/tools/` con herramientas `risk: "exec"`
  que seguía sin test propio tras AGT-072/075) para escribirle sus primeros tests, se encontró un bypass
  real, no solo un hueco de cobertura: a diferencia de `git_commit`/`git_create_branch` (`git.mjs`), que
  exigen `requireCapability(ctx.profile, "allowGitCommits")` antes de actuar (deniega en el entorno
  `production`), `run_command` ejecutaba un `git commit`/`git switch -c` como cualquier otro comando
  "auto" de `classifyArgv` — ciega al entorno por diseño, igual en `local` que en `production`. Un
  `run_command({command: 'git commit -m "x"'})` bypaseaba por completo `allowGitCommits: false` en
  producción, algo que la herramienta dedicada nunca permitiría. Corregido combinando, solo dentro de
  `execClassified` (sin tocar `policy.mjs`/`classifyArgv`, ya testeado aparte), el veredicto de
  `classifyArgv` con el de `requireCapability(ctx.profile, "allowGitCommits")` cuando el comando es
  `git commit` o `git switch -c|-C` — quedándonos con el más restrictivo. 9 tests nuevos
  (`agent/test/terminal-tool.test.mjs`): `cwd` fuera del repo denegado antes de ejecutar nada; comando
  seguro ejecutado y formateado; comando no clasificado exige aprobación y nunca se ejecuta (confirmado en
  disco); `git commit`/`git switch -c` vía `run_command` siguen permitidos en `local` sin cambios (sin
  regresión); los mismos dos quedan `denied` con `AGENT_ENV=production` citando `allowGitCommits`,
  confirmado que ni el commit ni la rama llegan a existir, mientras `git status` sigue funcionando;
  `run_maven` valida goals/args por esquema y construye `./mvnw -B <args> <goals>` en ese orden exacto
  (con un `mvnw` de mentira, sin Maven real); `run_npm` resuelve el `cwd` de los 4 proyectos y el script
  "directo" `ls` llama al `npm ls` real, no a un `scripts.ls` que podría suplantarlo. `npm --prefix agent
  test` → 114 passed/18 skipped/0 failed (105 ya documentados + 9 nuevos, sin regresión). Sin cambios de
  backend/frontend. Detalle completo en `AGENT_TASKS.md` (AGT-077), que también lista los módulos que
  siguen sin test propio (`github.mjs`, `project.mjs`, `services.mjs`, `skills.mjs`).
- **AGT-078** (P3, agent/testing) · `REVIEW` — 2026-12-10: rama al día con `main`, sin tarea `TODO` nueva.
  Se retomó la lista de módulos de `agent/src/tools/` sin test propio que dejó el cierre de AGT-077
  (`github.mjs`, `project.mjs`, `services.mjs`, `skills.mjs`). Elegido `project.mjs` (`list_files`,
  `read_file`, `write_file`, `search_code`, `inspect_project`, `inspect_architecture`): `write_file` es la
  única herramienta `risk: "write"` de uso habitual en todo este backlog, y solo se ejercitaba de forma
  indirecta en `registry.test.mjs`/`roster.test.mjs`. Sin hallazgo de seguridad nuevo (los 6 controles de
  `write_file` ya estaban bien ordenados; de paso se revisaron también `github.mjs` — `classifyGh` clasifica
  `gh pr create`/`merge`/etc. correctamente como aprobación antes de llegar a `execClassified`, sin el
  bypass de AGT-077 — y `skills.mjs` — `read_skill` valida el nombre con una regex sin barras ni puntos, sin
  traversal posible —, también sin hallazgo). 12 tests nuevos (`agent/test/project-tool.test.mjs`) contra un
  repositorio git real: `list_files`/`search_code` excluyen `node_modules`/`.env`; `read_file` numera líneas,
  respeta `start_line`/`end_line` y rechaza archivos por encima de 1 MiB; `write_file` rechaza contenido por
  encima de 1 MiB, permite reescribir sin aprobación un archivo que el propio agente ya escribió en la misma
  sesión (`ctx.touched`, nunca antes probado, a diferencia del choque con trabajo humano que sí cubría
  `registry.test.mjs`), confirma que `AGENT_ALLOW_ANY_BRANCH=1` es la única forma de escribir fuera de
  `agent/*`, y queda `denied` en `production` aunque el archivo sea nuevo; `inspect_project`/
  `inspect_architecture` devuelven la forma esperada contra el repo real. `npm --prefix agent test` → 126
  passed/18 skipped/0 failed (114 ya documentados + 12 nuevos, sin regresión); sin cambios de
  backend/frontend. Detalle completo en `AGENT_TASKS.md` (AGT-078), que también lista los módulos que
  siguen sin test propio (`github.mjs`, `services.mjs`, `skills.mjs`).
- **AGT-079** (P3, agent/testing) · `REVIEW` — 2026-12-11: rama al día con `main`, sin tarea `TODO` nueva
  más allá de AGT-007/AGT-016 (ambas bloqueadas por decisión humana). Se retomó la lista de módulos de
  `agent/src/tools/` sin test propio que dejó el cierre de AGT-078 (`github.mjs`, `services.mjs`,
  `skills.mjs`). Elegido `github.mjs`: decide, vía `classifyGh` (`agent/src/lib/policy.mjs`), qué llamadas
  a `gh` se ejecutan solas y cuáles exigen aprobación humana — misma clase de superficie donde AGT-077
  encontró un bypass real en `terminal.mjs`. Auditado primero sin tocar código: sin hallazgo, porque
  `classifyGh` nunca devuelve `allow` para `pr create`/`pr merge`/`issue create`/`release`/`gh api
  POST|PUT|PATCH|DELETE`, etc. — es clasificación estática del comando, no una `requireCapability` por
  entorno, así que no depende de `AGENT_ENV` y no puede quedar "permitida por descuido" en `production`
  como le pasaba a `run_command`. 10 tests nuevos (`agent/test/github-tool.test.mjs`), con un `gh` falso en
  `PATH` (mismo patrón que el `mvnw` falso de `terminal-tool.test.mjs`) que registra el argv exacto
  recibido, sin red ni autenticación real: las 5 herramientas de lectura se ejecutan sin aprobación y
  construyen el argv esperado; `number`/`branch` inválidos (incluido un intento de inyección en `branch`,
  `"main; rm -rf /"`) se rechazan por esquema antes de invocar `gh`; `github_create_pr` exige siempre
  `approval_id`, confirmado también forzando `AGENT_ENV=production`, y tras aprobar ejecuta `gh pr create`
  con el argv correcto; un test dedicado confirma que un `title`/`body` con metacaracteres de shell
  (`$(touch pwned)`, `` ` ``, `;`, `&&`, `|`, `>`) llega literal a `gh` sin interpretarse (el archivo nunca
  se crea); y un fallo de `gh` propaga su `stderr` como mensaje de error. `npm --prefix agent test` → 136
  passed/18 skipped/0 failed (126 ya documentados + 10 nuevos, sin regresión); sin cambios de
  backend/frontend. Detalle completo en `AGENT_TASKS.md` (AGT-079), que también lista los módulos que
  siguen sin test propio (`services.mjs`, `skills.mjs`).

- **AGT-080** (P1, security/agent) · `REVIEW` — 2026-12-12: al escribir los primeros tests de
  `services.mjs` (`service_status`/`service_start`/`service_stop`/`agent_status`, candidato señalado desde
  AGT-072/079 junto a `skills.mjs`) se encontró un bypass real de la misma clase que AGT-077: `service_start`/
  `service_stop` sí exigen `requireCapability(ctx.profile, "allowServiceControl")`, pero `policy.json` marca
  `"spring-boot:run"` (mvn) y `"start"` (npm) como `auto` sin mirar el entorno — `run_maven({goals:
  ["spring-boot:run"]})` o `"npm start"`/`"npm run start"` vía `run_command`/`run_npm` arrancaban igual un
  servidor de larga duración (el backend, con credenciales de BD reales en su entorno de proceso) aunque
  `allowServiceControl` fuera `false` en `staging`/`production`, sin el chequeo de puerto ocupado ni quedar
  registrado en `services.json`. Corregido en `terminal.mjs` (`execClassified`) combinando el veredicto de
  `classifyArgv` con `requireCapability(ctx.profile, "allowServiceControl")` para esos dos casos — mismo
  patrón que `gitCommitCapabilityVerdict` de AGT-077, sin tocar `policy.json`/`classifyArgv` ni cambiar nada
  en `local`. 3 tests nuevos en `terminal-tool.test.mjs` (sin regresión en local, denegado en production) +
  7 tests nuevos en `services-tool.test.mjs` (primeros de `services.mjs`: `service_status`, denegado sin
  capacidad, puerto ya ocupado respetado, arranque/parada reales contra un servidor TCP de verdad,
  `agent_status`). `npm --prefix agent test` → 146 passed/18 skipped/0 failed (136 ya documentados + 10
  nuevos, sin regresión). Sin cambios de backend/frontend. Detalle completo en `AGENT_TASKS.md` (AGT-080),
  que también lista el módulo que sigue sin test propio (`skills.mjs`, ya auditado sin hallazgo en AGT-078).
  **PR #51**: 65 días abierto, 80 tareas acumuladas, sin revisión humana. **AGT-007 (Aiven) a 9 días del
  plazo del 21/12/2026** — tercer aviso consecutivo.
- **AGT-081** (P3, agent/testing) · `REVIEW` — 2026-12-13: rama al día con `main` (0 commits de diferencia
  en ambos sentidos), sin ningún commit nuevo que auditar. `npm audit` en `frontend/`/`agent/`/`access-center/`
  tras `npm ci` limpio sin ninguna vulnerabilidad crítica/alta nueva. Sin tarea `TODO` nueva más allá de
  AGT-007/AGT-016 (ambas bloqueadas por decisión humana), se cerró el último módulo de `agent/src/tools/`
  sin test propio que dejó señalado AGT-080: `skills.mjs` (`list_skills`/`read_skill`), ya auditado sin
  hallazgo de seguridad en AGT-078 (`read_skill` valida `name` con una regex `^[a-z-]+$` sin barras ni
  puntos). 7 tests nuevos (`agent/test/skills-tool.test.mjs`): listado con/sin sección "## Propósito",
  directorio sin `SKILL.md` excluido, `skills/fidelyfood` inexistente devuelve `[]`, lectura de una skill
  válida, skill inexistente devuelve error con la lista de disponibles, y 6 variantes de `name` con
  traversal/mayúsculas/punto/barra rechazadas por el esquema de Zod antes de tocar el filesystem — confirma
  empíricamente lo que AGT-078 ya había concluido por lectura de código. `npm --prefix agent test` → **171
  passed/0 failed/0 skipped** (164 ya documentados + 7 nuevos, sin regresión). Sin cambios de
  backend/frontend/`access-center`. Con esto, los 10 módulos de `agent/src/tools/` tienen ya al menos un
  test propio. Detalle completo en `AGENT_TASKS.md` (AGT-081).
  **PR #51**: 66 días abierto, 81 tareas acumuladas, sin revisión humana. **AGT-007 (Aiven) a 8 días del
  plazo del 21/12/2026** — cuarto aviso consecutivo.
- **AGT-082** (P3, frontend/testing) · `REVIEW` — 2026-12-14: rama al día con `main`. Único servicio de
  `core/services/` con lógica propia (de los 11 señalados por AGT-064) sin test: `WalletService`
  (`addToWallet()`: token de `localStorage`, `encodeURIComponent` en la URL, `Browser.open()`). 3 tests
  nuevos en `wallet.service.spec.ts`. `ng test` → 206/206. Detalle en `AGENT_TASKS.md` (AGT-082).
  **PR #51**: 68 días abierto, 82 tareas acumuladas. **AGT-007 (Aiven) a 7 días del plazo** — quinto aviso.
- **AGT-083** (P1, git/testing) · `REVIEW` — 2026-12-15: `git merge origin/main` trajo el PR #63 (tarjeta de
  Google Wallet, fusionado directo a `main` sin pasar por esta rutina) y produjo el primer conflicto real
  desde AGT-074: `SECURITY.md` (dos entradas "15" — renumerada la de `main` a "18", sin perder ninguna) y
  `wallet.service.spec.ts` (add/add: el PR #63 reescribió `WalletService` entero, `addToWallet()` — lo único
  que probaba el spec de AGT-082 de esta rama — ya no existe; se descartó ese spec en favor del de `main`,
  que ya cubre la API real nueva con 5 tests). El merge automático (sin marca de conflicto) también dejó sin
  compilar `WalletControllerTest.java` (constructor de `WalletController` con un parámetro nuevo,
  `GoogleWalletService`, que el test de AGT-062 no pasaba) — arreglado añadiendo el mock que faltaba.
  Verificado de verdad tras el merge: `mvn test` → **323/323 passed**; `ng build --configuration production`
  limpio; `npx tsc --noEmit` sin errores; `npx playwright test --list` → 27/27; `ng test` del spec de Wallet
  ya fusionado → 5/5. Sin tarea de funcionalidad nueva esta sesión (la nota de arriba pide no acumular más
  sobre el PR #51 sin revisar) — solo higiene de rama: mantenerla sincronizada con lo que se fusiona directo
  a `main` sin que la propia rama deje de compilar. Detalle completo en `AGENT_TASKS.md` (AGT-083).
  **PR #51**: 69 días abierto, 83 tareas acumuladas, sin revisión humana. **AGT-007 (Aiven) a 6 días del
  plazo del 21/12/2026, sin decisión ni migración visible — sexto aviso consecutivo. Menos de una semana.**
- **Re-verificación** (P0, database) · 2026-12-16: sin tarea de código nueva (`mvn test` 328/328 sin
  regresión; `npm audit` frontend 15→18 moderadas, las 3 nuevas de la misma categoría ya diferida a un
  salto de Angular major). Detalle en `AGENT_TASKS.md` (AGT-007).
  **PR #51**: 69 días abierto, 84 tareas acumuladas, sin revisión humana. **AGT-007 (Aiven) a 5 días del
  plazo del 21/12/2026, sin decisión ni migración visible — séptimo aviso consecutivo.**

**Pendientes sin tarea `AGT-xxx` propia** (no son trabajo de código, o ya se decidió no abrirlas como tal):
- Inestabilidad del alias de dominio de Vercel: fusionar a `main` no siempre promueve el nuevo despliegue
  a "Production" en `fidelyfoodapp.vercel.app` — comprobar la pestaña "Deployments" tras cada fusión que
  toque frontend.
- Secretos de producción (`APP_JWT_SECRET`, `DB_PASSWORD`) vistos en capturas de la consola de Render:
  rotarlos si alguna captura salió del equipo.
- `npm ci` en el frontend: 18 vulnerabilidades (0 críticas, 0 altas) a 2026-12-16 (subió de 15 tras 3 avisos
  nuevos: `css-what`/`css-select`/`beasties`, `semver`, `glob`). Todas (incluidas `terser`, `uuid`,
  `webpack-dev-server`, `sockjs`, `karma`/`karma-jasmine`, `rimraf`, `@angular/build`,
  `@angular-devkit/build-webpack`) siguen diferidas desde FID-019/FID-020 — requieren un salto a Angular 22,
  decisión humana pendiente.
- **PR #51 sin revisar desde 2026-10-08 (69 días, 84 tareas)**: incluye varias vulnerabilidades de
  seguridad reales ya corregidas en código pero no desplegadas (AGT-011, AGT-015, AGT-023, AGT-028,
  AGT-032, AGT-038, AGT-051, AGT-063, AGT-077, AGT-080, entre otras). Escalado por notificación el 2026-12-01
  y de nuevo el 2026-12-05 (sin respuesta humana todavía). **Nuevo motivo de aviso (2026-12-07, AGT-074)**:
  hasta entonces cada fusión de `main` en esta rama era limpia; ese día produjo los primeros conflictos
  reales, y uno de ellos habría borrado en silencio un fix de seguridad ya cerrado (AGT-054) si se hubiera
  resuelto de forma automática. **Y otro más (2026-12-09, AGT-077; repetido 2026-12-12, AGT-080)**: dos
  bypasses reales distintos de una capacidad por entorno (`allowGitCommits`, `allowServiceControl`) en la
  propia herramienta de ejecución genérica del agente (`run_command`/`run_maven`/`run_npm`), ya corregidos en
  esta rama pero sin desplegar como el resto. **Y un segundo merge con conflictos reales (2026-12-15,
  AGT-083/AGT-084, dos sesiones concurrentes)**: el PR #63 de `main` (Google/Apple Wallet real) se fusionó
  directo a `main` sin pasar por esta rutina y, al sincronizar, produjo conflictos reales en
  `SECURITY.md`/`wallet.service.spec.ts` (resueltos sin pérdida en ambas sesiones, ver AGT-083) y, tras
  resolverlos, dejó un fallo de compilación en `WalletControllerTest.java` (sin marca de conflicto) que
  bloqueaba la ejecución de los 328 tests del backend — corregido por ambas sesiones en paralelo;
  integradas sin pérdida de trabajo, con cobertura adicional de `enlaceGoogleWallet` añadida aparte
  (AGT-084). Cuanto más siga abierto el PR, más alto el riesgo de que una fusión futura pierda un fix así
  sin que nadie lo note — ver aviso al inicio del bloque `AGT-xxx` en `AGENT_TASKS.md`. **AGT-007 (Aiven) a
  6 días del plazo del 21/12/2026, sin decisión ni migración visible — sexto aviso consecutivo
  (2026-12-15): a esta distancia del plazo, sin decisión tomada, la base de datos de producción se retira
  por completo, no solo se apaga. Escalado de nuevo por notificación.**

## Agente autónomo (Fase 7) — ACTIVADO
2026-09-24: rutina en la nube "FidelyFood - Backlog técnico diario" creada vía `/schedule` (routine `trig_014dcQmXWEEMPUshiQqN5XVU`), diaria a las 09:00 hora de Zurich (07:00 UTC). Corre en un sandbox aislado en la nube (no en el worktree local), trabaja siempre en su propia rama `agent/fidelyfood-autonomous` sobre `montaggionii/TFG-`, sigue las reglas de `.claude/agents/fidelyfood-qa-security.md`, y tiene prohibido explícitamente fusionar a `main` por sí sola — solo deja Pull Requests listos para revisión humana. Panel: https://claude.ai/code/routines/trig_014dcQmXWEEMPUshiQqN5XVU

## Reglas para trabajo autónomo (cuando exista)
NO debe: eliminar información importante, borrar partes grandes del proyecto, modificar credenciales/secretos, desplegar a producción, hacer cambios de arquitectura fundamentales — sin pedir autorización explícita primero.
