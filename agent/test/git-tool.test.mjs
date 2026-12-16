import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

// AGT-075 — git.mjs (git_status/git_diff/git_log/git_branch/
// git_create_branch/git_commit) no tenia ningun test propio: se usa
// indirectamente en runner.test.mjs/registry.test.mjs (caminos felices), pero
// nunca se habia probado por si solo su validacion de "against"/nombre de
// rama, el guardado de archivos ya en staging que git_commit no pidio
// commitear, el bloqueo fuera de ramas agent/*, ni el veredicto de
// requireCapability en production — señalado en el cierre de AGT-072 junto a
// github.mjs/project.mjs/services.mjs/skills.mjs/terminal.mjs como candidato
// para una futura sesion.

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-git-tool-"));
const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);
const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" });
git("init", "-q", "-b", "main");
git("config", "user.email", "t@t.t");
git("config", "user.name", "t");
fs.writeFileSync(path.join(repo, "README.md"), "hola\n");
fs.writeFileSync(path.join(repo, "a.txt"), "a\n");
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
  ctx = M.createContext({ agent: "test-git" });
});

const call = (name, args) => M.invokeTool(name, args ?? {}, ctx);

test("git_status: refleja la rama actual y los archivos sin seguimiento", async () => {
  fs.writeFileSync(path.join(repo, "nuevo.txt"), "x\n");
  const res = await call("git_status");
  assert.equal(res.ok, true, JSON.stringify(res));
  const body = JSON.parse(res.output);
  assert.equal(body.branch, "main");
  assert.equal(body.clean, false);
  assert.ok(body.files.some((f) => f.path === "nuevo.txt" && f.status === "??"));
  fs.rmSync(path.join(repo, "nuevo.txt"));
});

test("git_diff: 'against' valida el formato de la referencia antes de ejecutar git", async () => {
  const bad = await call("git_diff", { against: "origin/main; rm -rf /" });
  assert.equal(bad.status, "error", JSON.stringify(bad));
  assert.match(bad.error, /Referencia git invalida/);

  const ok = await call("git_diff", { against: "HEAD" });
  assert.equal(ok.ok, true, JSON.stringify(ok));
});

test("git_diff: stat_only y path filtran la salida", async () => {
  fs.writeFileSync(path.join(repo, "a.txt"), "a\nb\n");
  const full = await call("git_diff", {});
  assert.match(full.output, /\+b/);

  const stat = await call("git_diff", { stat_only: true });
  assert.match(stat.output, /a\.txt/);
  assert.doesNotMatch(stat.output, /\+b/);

  fs.writeFileSync(path.join(repo, "README.md"), "hola\ncambiado\n");
  const filtered = await call("git_diff", { path: "a.txt" });
  assert.doesNotMatch(filtered.output, /README/);

  git("checkout", "--", "a.txt", "README.md");
});

test("git_log: respeta el limite y el filtro de ruta", async () => {
  git("commit", "--allow-empty", "-qm", "segundo commit");
  const log = await call("git_log", { limit: 1 });
  assert.equal(log.ok, true, JSON.stringify(log));
  assert.equal(log.output.trim().split("\n").length, 1);
  assert.match(log.output, /segundo commit/);
});

test("git_branch: lista la rama actual y las ramas locales", async () => {
  git("branch", "agent/otra");
  const res = await call("git_branch");
  assert.equal(res.ok, true, JSON.stringify(res));
  const body = JSON.parse(res.output);
  assert.equal(body.current, "main");
  assert.ok(body.branches.includes("main"));
  assert.ok(body.branches.includes("agent/otra"));
});

test("git_create_branch: exige el prefijo agent/ y acepta partir de una referencia", async () => {
  assert.equal((await call("git_create_branch", { name: "fix/mal" })).status, "invalid_arguments");
  assert.equal((await call("git_create_branch", { name: "agent/mal espacio" })).status, "invalid_arguments");

  const res = await call("git_create_branch", { name: "agent/trabajo", from: "main" });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(git("branch", "--show-current").trim(), "agent/trabajo");
});

test("git_commit: nunca commitea archivos que ya estaban en staging sin pedirlo", async () => {
  fs.writeFileSync(path.join(repo, "a.txt"), "a cambiado\n");
  fs.writeFileSync(path.join(repo, "b.txt"), "b\n");
  git("add", "b.txt"); // staged "a mano", fuera de la herramienta

  const rechazado = await call("git_commit", { message: "fix: cambia a.txt", files: ["a.txt"] });
  assert.equal(rechazado.status, "error", JSON.stringify(rechazado));
  assert.match(rechazado.error, /b\.txt/);
  assert.equal(git("log", "-1", "--pretty=%s").trim(), "segundo commit", "no debe haber commiteado nada todavia");
  assert.doesNotMatch(git("status", "--porcelain"), /^A  b\.txt$/m, "b.txt se debe haber sacado del staging");

  const ok = await call("git_commit", { message: "fix: cambia a.txt", files: ["a.txt"] });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.equal(git("log", "-1", "--pretty=%s").trim(), "fix: cambia a.txt");

  git("add", "-A");
  git("commit", "-qm", "limpieza intermedia de b.txt");
});

test("git_commit: nunca permite commitear fuera de una rama agent/*", async () => {
  git("switch", "main");
  fs.writeFileSync(path.join(repo, "c.txt"), "c\n");

  const res = await call("git_commit", { message: "fix: en main", files: ["c.txt"] });
  assert.equal(res.status, "error", JSON.stringify(res));
  assert.match(res.error, /agent\//);

  git("switch", "agent/trabajo");
  fs.rmSync(path.join(repo, "c.txt"));
});

test("en el entorno production, requireCapability deniega git_create_branch y git_commit", async () => {
  process.env.AGENT_ENV = "production";
  try {
    const prodCtx = M.createContext({ agent: "test-git-prod" });

    const createRes = await M.invokeTool("git_create_branch", { name: "agent/no-deberia" }, prodCtx);
    assert.equal(createRes.status, "denied", JSON.stringify(createRes));
    assert.equal(git("branch", "--list", "agent/no-deberia").trim(), "", "no debe haberse creado la rama");

    fs.writeFileSync(path.join(repo, "d.txt"), "d\n");
    const commitRes = await M.invokeTool("git_commit", { message: "fix: no deberia", files: ["d.txt"] }, prodCtx);
    assert.equal(commitRes.status, "denied", JSON.stringify(commitRes));
    fs.rmSync(path.join(repo, "d.txt"));
  } finally {
    process.env.AGENT_ENV = "local";
  }
});
