import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { patternToRegex, parseEndpoints } from "../src/tools/backend.mjs";

const REPO_ROOT = path.resolve(fileURLToPath(new URL(".", import.meta.url)), "..", "..");

function fakeRepo(securityLines, controllers) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ff-backend-"));
  const secDir = path.join(dir, "src/main/java/progresa/springboot_tfg/security");
  const ctrlDir = path.join(dir, "src/main/java/progresa/springboot_tfg/controller");
  fs.mkdirSync(secDir, { recursive: true });
  fs.mkdirSync(ctrlDir, { recursive: true });
  fs.writeFileSync(path.join(secDir, "SecurityConfig.java"), securityLines.join("\n"));
  for (const [name, lines] of Object.entries(controllers)) {
    fs.writeFileSync(path.join(ctrlDir, name), lines.join("\n"));
  }
  return dir;
}

test("patternToRegex: '/**' casa con cualquier ruta (semantica AntPathMatcher)", () => {
  const re = patternToRegex("/api/admin/**");
  assert.equal(re.test("/api/admin"), true);
  assert.equal(re.test("/api/admin/"), true);
  assert.equal(re.test("/api/admin/clientes/1"), true);
  assert.equal(re.test("/api/adminx"), false);
  assert.equal(re.test("/api/adminx/1"), false);
});

test("patternToRegex: '*' simple solo casa un segmento", () => {
  const re = patternToRegex("/api/reservas/*/cancelar");
  assert.equal(re.test("/api/reservas/1/cancelar"), true);
  assert.equal(re.test("/api/reservas/1/2/cancelar"), false);
  assert.equal(re.test("/api/reservas/cancelar"), false);
});

test("patternToRegex escapa caracteres especiales de regex en la parte literal", () => {
  const re = patternToRegex("/v3/api-docs/**");
  assert.equal(re.test("/v3/api-docs/swagger-config"), true);
  assert.equal(re.test("/v3xapi-docs/swagger-config"), false);
});

test("parseEndpoints: permitAll, hasAuthority y 'authenticated' explicito", () => {
  const dir = fakeRepo(
    [
      "class SecurityConfig {",
      '  .requestMatchers("/", "/ping").permitAll()',
      '  .requestMatchers("/api/admin/**").hasAuthority("ROLE_ADMIN")',
      '  .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/top-fans").authenticated()',
      "}",
    ],
    {
      "TestController.java": [
        '@RequestMapping("/api/admin")',
        "class TestController {",
        '  @GetMapping("/clientes")',
        "  public void clientes() {}",
        "}",
      ],
    },
  );
  const eps = parseEndpoints(dir);
  const admin = eps.find((e) => e.path === "/api/admin/clientes");
  assert.equal(admin.access, "ROLE_ADMIN");
  assert.equal(admin.ruleLine, 3);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("parseEndpoints: una regla sin HttpMethod explicito ignora el metodo real", () => {
  const dir = fakeRepo(
    ['class SecurityConfig {', '  .requestMatchers("/api/auth/**").permitAll()', "}"],
    {
      "AuthController.java": [
        '@RequestMapping("/api/auth")',
        "class AuthController {",
        '  @PostMapping("/login")',
        "  public void login() {}",
        "}",
      ],
    },
  );
  const eps = parseEndpoints(dir);
  assert.equal(eps[0].access, "permitAll");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("parseEndpoints: sin ninguna regla que case, cae al valor por defecto seguro 'authenticated (anyRequest)'", () => {
  const dir = fakeRepo(
    ['class SecurityConfig {', '  .requestMatchers("/api/publico/**").permitAll()', "}"],
    {
      "WalletController.java": [
        '@RequestMapping("/api/wallet")',
        "class WalletController {",
        '  @GetMapping("/pase")',
        "  public void pase() {}",
        "}",
      ],
    },
  );
  const eps = parseEndpoints(dir);
  assert.equal(eps[0].access, "authenticated (anyRequest)");
  assert.equal(eps[0].ruleLine, null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("parseEndpoints: orden de reglas importa (gana la primera, igual que Spring Security) — regresion AGT-054", () => {
  // Mismo patron real que corrigio AGT-054: una regla especifica y mas estricta
  // (GET .../top-fans -> authenticated) declarada ANTES de una regla generica y
  // mas laxa (GET /api/restaurantes/** -> permitAll). Si alguien invirtiera el
  // orden por error, este test debe fallar.
  const dir = fakeRepo(
    [
      "class SecurityConfig {",
      '  .requestMatchers(HttpMethod.GET, "/api/restaurantes/*/top-fans").authenticated()',
      '  .requestMatchers(HttpMethod.GET, "/api/restaurantes/**").permitAll()',
      "}",
    ],
    {
      "RestauranteController.java": [
        '@RequestMapping("/api/restaurantes")',
        "class RestauranteController {",
        '  @GetMapping("/{id}/top-fans")',
        "  public void topFans() {}",
        '  @GetMapping("/{id}")',
        "  public void detalle() {}",
        "}",
      ],
    },
  );
  const eps = parseEndpoints(dir);
  const topFans = eps.find((e) => e.path === "/api/restaurantes/{id}/top-fans");
  const detalle = eps.find((e) => e.path === "/api/restaurantes/{id}");
  assert.equal(topFans.access, "authenticated");
  assert.equal(detalle.access, "permitAll");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("parseEndpoints detecta multipart/json en @PostMapping segun el header literal de la linea", () => {
  const dir = fakeRepo(
    ['class SecurityConfig {', '  .requestMatchers("/api/upload/**").hasAuthority("ROLE_USER")', "}"],
    {
      "UploadController.java": [
        '@RequestMapping("/api/upload")',
        "class UploadController {",
        '  @PostMapping(value = "/foto", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)',
        "  public void foto() {}",
        "}",
      ],
    },
  );
  const eps = parseEndpoints(dir);
  assert.equal(eps[0].consumes, "multipart");
  fs.rmSync(dir, { recursive: true, force: true });
});

test("parseEndpoints sobre el repositorio real: endpoints sensibles conocidos mantienen el acceso esperado", () => {
  const eps = parseEndpoints(REPO_ROOT);
  assert.ok(eps.length > 30, "deberia encontrar decenas de endpoints reales");

  const find = (method, p) => eps.find((e) => e.method === method && e.path === p);

  // AGT-054: top-fans exige sesion, no es publico aunque el resto de GET de
  // restaurantes/promociones sea permitAll.
  assert.equal(find("GET", "/api/restaurantes/{id}/top-fans").access, "authenticated");
  // AGT-054: /api/puntos/sorpresa exige rol de cliente, no esta sin proteger.
  assert.equal(find("POST", "/api/puntos/sorpresa").access, "ROLE_USER");
  // Identificar a un cliente por QR solo lo puede hacer un restaurante autenticado.
  assert.equal(find("POST", "/api/usuarios/identificar-qr").access, "ROLE_RESTAURANT");
  // Login es siempre publico.
  assert.equal(find("POST", "/api/auth/login").access, "permitAll");
  // El panel de administracion nunca es de acceso publico.
  const adminClients = find("GET", "/api/admin/clients");
  assert.ok(adminClients, "GET /api/admin/clients deberia existir en AdminController");
  assert.equal(adminClients.access, "ROLE_ADMIN");
});
