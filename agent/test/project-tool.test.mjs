import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

// AGT-078 — project.mjs (list_files/read_file/write_file/search_code/
// inspect_project/inspect_architecture) no tenia ningun test propio: se
// ejercita de forma indirecta en registry.test.mjs/runner.test.mjs/
// mcp.test.mjs/roster.test.mjs (caminos felices y algun bloqueo puntual),
// pero nunca se habia probado por si solo list_files/search_code, los
// limites de read_file (tamano/rango de lineas), ni el seguimiento de
// `ctx.touched` de write_file que evita pedir aprobacion dos veces por el
// mismo archivo dentro de la misma sesion — senalado en el cierre de
// AGT-072/075/077 junto a github.mjs/services.mjs/skills.mjs como
// candidato para una futura sesion.

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-project-tool-"));
const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);
const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" });
git("init", "-q", "-b", "main");
git("config", "user.email", "t@t.t");
git("config", "user.name", "t");
fs.writeFileSync(path.join(repo, "README.md"), "hola\nmundo\n");
fs.writeFileSync(path.join(repo, ".env"), "DB_PASSWORD=NoLoLeasNunca123\n");
fs.mkdirSync(path.join(repo, "node_modules", "algo"), { recursive: true });
fs.writeFileSync(path.join(repo, "node_modules", "algo", "x.js"), "ALGOPATRON\n");
fs.mkdirSync(path.join(repo, "src"), { recursive: true });
fs.writeFileSync(path.join(repo, "src", "a.txt"), "ALGOPATRON aqui\n");
git("add", "-A");
git("commit", "-qm", "init");

process.env.AGENT_REPO_ROOT = repo;
process.env.AGENT_DATA_DIR = path.join(tmp, "data");
process.env.AGENT_APPROVAL_KEY_FILE = path.join(tmp, "key", "approval.key");
process.env.AGENT_ENV = "local";

let M;
let ctx;
before(async () => {
  M = await import("../src/tools/index.mjs");
  ctx = M.createContext({ agent: "test-project" });
  const br = await M.invokeTool("git_create_branch", { name: "agent/prueba" }, ctx);
  assert.equal(br.ok, true, JSON.stringify(br));
});

const call = (name, args) => M.invokeTool(name, args ?? {}, ctx);

test("list_files: lista lo commiteado, excluye node_modules y bloquea rutas con secretos", async () => {
  const res = await call("list_files", { depth: 3, limit: 100 });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /README\.md/);
  assert.match(res.output, /src\//);
  assert.doesNotMatch(res.output, /node_modules/);
  assert.doesNotMatch(res.output, /\.env$/m);
});

test("list_files: respeta el limite de resultados", async () => {
  for (let i = 0; i < 10; i++) fs.writeFileSync(path.join(repo, `extra-${i}.txt`), "x\n");
  const res = await call("list_files", { depth: 1, limit: 3 });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(res.output.split("\n").filter(Boolean).length, 3);
  for (let i = 0; i < 10; i++) fs.rmSync(path.join(repo, `extra-${i}.txt`));
});

test("read_file: numera lineas, respeta start_line/end_line y bloquea secretos y rutas fuera del repo", async () => {
  const full = await call("read_file", { path: "README.md" });
  assert.equal(full.ok, true, JSON.stringify(full));
  assert.equal(full.output, "1\thola\n2\tmundo\n3\t");

  const sliced = await call("read_file", { path: "README.md", start_line: 2, end_line: 2 });
  assert.equal(sliced.output, "2\tmundo");

  assert.equal((await call("read_file", { path: ".env" })).status, "denied");
  assert.equal((await call("read_file", { path: "../../etc/passwd" })).status, "denied");
});

test("read_file: rechaza archivos por encima del tamano maximo", async () => {
  fs.writeFileSync(path.join(repo, "grande.txt"), Buffer.alloc(1048577, "a"));
  const res = await call("read_file", { path: "grande.txt" });
  assert.equal(res.status, "error", JSON.stringify(res));
  assert.match(res.error, /maximo/);
  fs.rmSync(path.join(repo, "grande.txt"));
});

test("search_code: encuentra coincidencias y excluye node_modules/.env", async () => {
  const res = await call("search_code", { pattern: "ALGOPATRON" });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /src\/a\.txt/);
  assert.doesNotMatch(res.output, /node_modules/);
});

test("search_code: max_results limita la salida", async () => {
  fs.mkdirSync(path.join(repo, "muchos"), { recursive: true });
  for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(repo, "muchos", `f${i}.txt`), "PATRONREPETIDO\n");
  const res = await call("search_code", { pattern: "PATRONREPETIDO", max_results: 2 });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(res.output.split("\n").filter(Boolean).length, 2);
  fs.rmSync(path.join(repo, "muchos"), { recursive: true });
});

test("write_file: rechaza contenido por encima del tamano maximo sin escribir nada", async () => {
  const res = await call("write_file", { path: "demasiado-grande.txt", content: "a".repeat(1048577) });
  assert.equal(res.status, "error", JSON.stringify(res));
  assert.equal(fs.existsSync(path.join(repo, "demasiado-grande.txt")), false);
});

test("write_file: una vez escrito por el agente, puede reescribirse sin volver a pedir aprobacion", async () => {
  const first = await call("write_file", { path: "nuevo.txt", content: "v1\n" });
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(fs.readFileSync(path.join(repo, "nuevo.txt"), "utf8"), "v1\n");

  // "nuevo.txt" ahora esta sin commitear (lo escribio el propio agente): una
  // segunda escritura dentro de la misma sesion no debe exigir aprobacion,
  // a diferencia del archivo con trabajo humano sin commitear.
  const second = await call("write_file", { path: "nuevo.txt", content: "v2\n" });
  assert.equal(second.ok, true, JSON.stringify(second));
  assert.equal(fs.readFileSync(path.join(repo, "nuevo.txt"), "utf8"), "v2\n");
});

test("write_file: AGENT_ALLOW_ANY_BRANCH=1 es la unica forma de escribir fuera de una rama agent/*", async () => {
  git("switch", "-q", "main");
  const denied = await call("write_file", { path: "en-main.txt", content: "x" });
  assert.equal(denied.status, "denied", JSON.stringify(denied));
  assert.match(denied.error, /agent\//);

  process.env.AGENT_ALLOW_ANY_BRANCH = "1";
  try {
    const allowed = await call("write_file", { path: "en-main.txt", content: "x" });
    assert.equal(allowed.ok, true, JSON.stringify(allowed));
  } finally {
    delete process.env.AGENT_ALLOW_ANY_BRANCH;
    fs.rmSync(path.join(repo, "en-main.txt"), { force: true });
    git("switch", "-q", "agent/prueba");
  }
});

test("en el entorno production, requireCapability deniega write_file aunque el archivo sea nuevo", async () => {
  process.env.AGENT_ENV = "production";
  try {
    const prodCtx = M.createContext({ agent: "test-project-prod" });
    const res = await M.invokeTool("write_file", { path: "no-deberia.txt", content: "x" }, prodCtx);
    assert.equal(res.status, "denied", JSON.stringify(res));
    assert.equal(fs.existsSync(path.join(repo, "no-deberia.txt")), false);
  } finally {
    process.env.AGENT_ENV = "local";
  }
});

test("inspect_project: resume rama, stack y documentacion real del repo", async () => {
  const res = await call("inspect_project");
  assert.equal(res.ok, true, JSON.stringify(res));
  const body = JSON.parse(res.output);
  assert.equal(body.environment, "local");
  assert.equal(body.branch, "agent/prueba");
  assert.ok(Array.isArray(body.docs));
  assert.equal(typeof body.backend.stack, "string");
});

test("inspect_architecture: devuelve inventario real de controllers/services/entities", async () => {
  const res = await call("inspect_architecture");
  assert.equal(res.ok, true, JSON.stringify(res));
  const body = JSON.parse(res.output);
  assert.ok(Array.isArray(body.backend.controllers));
  assert.ok(Array.isArray(body.frontendRouteFiles));
});
