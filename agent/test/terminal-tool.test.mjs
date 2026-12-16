import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

// terminal.mjs (run_command/run_maven/run_npm) no tenia ningun test propio
// (candidato senalado desde el cierre de AGT-072 junto a github.mjs/
// project.mjs/services.mjs/skills.mjs). Al auditarlo para escribir estos
// tests se encontro un bypass real: a diferencia de git_commit/
// git_create_branch (git.mjs), write_file (project.mjs) o service_start/stop
// (services.mjs), que exigen requireCapability(ctx.profile, "allow...") antes
// de actuar, run_command/run_maven/run_npm solo pasaban por classifyArgv
// (politica estatica de comandos, ciega al entorno). Un "git commit"/
// "git switch -c" vía run_command se permitia siempre ("auto" en
// policy.json), bypaseando por completo allowGitCommits=false en el entorno
// production que git_commit/git_create_branch si respetan. Corregido en
// execClassified combinando el veredicto de classifyArgv con
// requireCapability("allowGitCommits") para esos dos casos, quedandonos con
// el mas restrictivo — sin cambiar nada en local/staging (allowGitCommits:
// true ahi, mismo comportamiento que antes).

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-terminal-tool-"));
const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);
const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" });
git("init", "-q", "-b", "main");
git("config", "user.email", "t@t.t");
git("config", "user.name", "t");
fs.writeFileSync(path.join(repo, "README.md"), "hola\n");
git("add", "-A");
git("commit", "-qm", "init");
git("switch", "-c", "agent/trabajo");

fs.writeFileSync(path.join(repo, "mvnw"), "#!/bin/sh\necho \"ARGV:$@\"\n");
fs.chmodSync(path.join(repo, "mvnw"), 0o755);

for (const [dir, name] of [["frontend", "ff-frontend-fixture"], ["agent", "ff-agent-fixture"], ["access-center", "ff-access-center-fixture"]]) {
  fs.mkdirSync(path.join(repo, dir));
  fs.writeFileSync(
    path.join(repo, dir, "package.json"),
    JSON.stringify({ name, version: "1.0.0", scripts: { probe: "node -e \"console.log('PROBE:'+process.cwd())\"", ls: "node -e \"console.log('CUSTOM_LS_RAN')\"", start: "node -e \"console.log('START_RAN')\"" } }),
  );
}
fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ name: "ff-root-fixture", version: "1.0.0", scripts: { probe: "node -e \"console.log('PROBE:'+process.cwd())\"" } }));

process.env.AGENT_REPO_ROOT = repo;
process.env.AGENT_DATA_DIR = path.join(tmp, "data");
process.env.AGENT_APPROVAL_KEY_FILE = path.join(tmp, "key", "approval.key");
process.env.AGENT_ENV = "local";

let M;
let ctx;
before(async () => {
  M = await import("../src/tools/index.mjs");
  ctx = M.createContext({ agent: "test-terminal" });
});

const call = (name, args) => M.invokeTool(name, args ?? {}, ctx);

test("run_command: resolveInRepo deniega un cwd que escapa del repositorio antes de ejecutar nada", async () => {
  const res = await call("run_command", { command: "echo hola", cwd: ".." });
  assert.equal(res.status, "denied", JSON.stringify(res));
  assert.match(res.error, /fuera del repositorio/);
});

test("run_command: un comando seguro se ejecuta y el resultado se formatea con exit code", async () => {
  const res = await call("run_command", { command: "echo hola_run_command", cwd: "." });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /^exit=0 \d+ms/);
  assert.match(res.output, /hola_run_command/);
});

test("run_command: un comando no clasificado como seguro exige aprobacion humana y nunca se ejecuta", async () => {
  fs.writeFileSync(path.join(repo, "borrame.txt"), "x\n");
  const res = await call("run_command", { command: "rm borrame.txt", cwd: "." });
  assert.equal(res.status, "approval_required", JSON.stringify(res));
  assert.ok(fs.existsSync(path.join(repo, "borrame.txt")), "rm no debia haberse ejecutado sin aprobacion");
  fs.rmSync(path.join(repo, "borrame.txt"));
});

test("run_command: 'git commit'/'git switch -c' en el entorno local se siguen permitiendo igual que antes (sin regresion)", async () => {
  fs.writeFileSync(path.join(repo, "cambio.txt"), "x\n");
  git("add", "cambio.txt");
  const commitRes = await call("run_command", { command: 'git commit -m "via run_command"', cwd: "." });
  assert.equal(commitRes.ok, true, JSON.stringify(commitRes));
  assert.equal(git("log", "-1", "--pretty=%s").trim(), "via run_command");

  const branchRes = await call("run_command", { command: "git switch -c agent/desde-run-command", cwd: "." });
  assert.equal(branchRes.ok, true, JSON.stringify(branchRes));
  assert.equal(git("branch", "--show-current").trim(), "agent/desde-run-command");
  git("switch", "agent/trabajo");
  git("branch", "-D", "agent/desde-run-command");
});

test("run_command: en produccion (allowGitCommits=false) 'git commit' y 'git switch -c' quedan denegados aunque classifyArgv los marque 'auto'", async () => {
  process.env.AGENT_ENV = "production";
  try {
    const prodCtx = M.createContext({ agent: "test-terminal-prod" });

    fs.writeFileSync(path.join(repo, "cambio2.txt"), "x\n");
    git("add", "cambio2.txt");
    const commitRes = await M.invokeTool("run_command", { command: 'git commit -m "no deberia pasar"', cwd: "." }, prodCtx);
    assert.equal(commitRes.status, "denied", JSON.stringify(commitRes));
    assert.match(commitRes.error, /allowGitCommits/);
    assert.equal(git("log", "-1", "--pretty=%s").trim(), "via run_command", "no debia haber un commit nuevo");
    git("reset", "-q", "--", "cambio2.txt");
    fs.rmSync(path.join(repo, "cambio2.txt"));

    const branchRes = await M.invokeTool("run_command", { command: "git switch -c agent/no-deberia", cwd: "." }, prodCtx);
    assert.equal(branchRes.status, "denied", JSON.stringify(branchRes));
    assert.match(branchRes.error, /allowGitCommits/);
    assert.equal(git("branch", "--list", "agent/no-deberia").trim(), "", "la rama no debia haberse creado");

    const statusRes = await M.invokeTool("run_command", { command: "git status --porcelain", cwd: "." }, prodCtx);
    assert.equal(statusRes.ok, true, "operaciones de solo lectura siguen funcionando en production");
  } finally {
    process.env.AGENT_ENV = "local";
  }
});

test("run_maven: goles/args invalidos se rechazan por esquema antes de tocar el proceso", async () => {
  const res = await call("run_maven", { goals: ["x; rm -rf /"] });
  assert.equal(res.status, "invalid_arguments", JSON.stringify(res));
});

test("run_maven: construye argv como ./mvnw -B <args> <goals>, en ese orden exacto", async () => {
  const res = await call("run_maven", { goals: ["compile"], args: ["-q"] });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /ARGV:-B -q compile/);
});

test("run_npm: SUBDIRS resuelve el cwd correcto para cada proyecto", async () => {
  for (const [project, dir] of [["frontend", "frontend"], ["agent", "agent"], ["access-center", "access-center"], ["root", "."]]) {
    const res = await call("run_npm", { project, script: "probe" });
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.match(res.output, new RegExp(`PROBE:${path.resolve(repo, dir).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), `${project} -> ${dir}`);
  }
});

test("run_npm: los scripts 'directos' (ls/ci/install/outdated/audit/test) llaman al subcomando real de npm, no a scripts.<nombre> del package.json", async () => {
  const res = await call("run_npm", { project: "frontend", script: "ls" });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.doesNotMatch(res.output, /CUSTOM_LS_RAN/, "debe ejecutar 'npm ls', no 'npm run ls'");
});

test("run_maven: 'spring-boot:run' en local (allowServiceControl=true) se sigue permitiendo igual que antes (sin regresion)", async () => {
  const res = await call("run_maven", { goals: ["spring-boot:run"] });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /ARGV:-B spring-boot:run/);
});

test("run_npm: 'start' (directo o via 'npm run start') en local se sigue permitiendo igual que antes (sin regresion)", async () => {
  const direct = await call("run_command", { command: "npm start", cwd: "frontend" });
  assert.equal(direct.ok, true, JSON.stringify(direct));
  assert.match(direct.output, /START_RAN/);

  const viaRunNpm = await call("run_npm", { project: "frontend", script: "start" });
  assert.equal(viaRunNpm.ok, true, JSON.stringify(viaRunNpm));
  assert.match(viaRunNpm.output, /START_RAN/);
});

test("run_maven/run_npm: en produccion (allowServiceControl=false) 'spring-boot:run'/'start' quedan denegados aunque policy.json los marque 'auto'", async () => {
  process.env.AGENT_ENV = "production";
  try {
    const prodCtx = M.createContext({ agent: "test-terminal-prod-svc" });

    const mavenRes = await M.invokeTool("run_maven", { goals: ["spring-boot:run"] }, prodCtx);
    assert.equal(mavenRes.status, "denied", JSON.stringify(mavenRes));
    assert.match(mavenRes.error, /allowServiceControl/);

    const npmRunRes = await M.invokeTool("run_npm", { project: "frontend", script: "start" }, prodCtx);
    assert.equal(npmRunRes.status, "denied", JSON.stringify(npmRunRes));
    assert.match(npmRunRes.error, /allowServiceControl/);

    const npmDirectRes = await M.invokeTool("run_command", { command: "npm start", cwd: "frontend" }, prodCtx);
    assert.equal(npmDirectRes.status, "denied", JSON.stringify(npmDirectRes));
    assert.match(npmDirectRes.error, /allowServiceControl/);

    // Objetivos/scripts no relacionados con arrancar servidores siguen funcionando en production.
    const compileRes = await M.invokeTool("run_maven", { goals: ["compile"] }, prodCtx);
    assert.equal(compileRes.ok, true, "mvn compile no debe verse afectado por el fix de allowServiceControl");
  } finally {
    process.env.AGENT_ENV = "local";
  }
});
