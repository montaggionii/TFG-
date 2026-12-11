import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// github.mjs (github_repo_info/github_list_issues/github_get_issue/
// github_list_prs/github_get_pr/github_list_commits/github_list_branches/
// github_create_pr) no tenia ningun test propio — ultimo modulo de
// agent/src/tools/ en esa lista tras AGT-075/077/078 (git.mjs/terminal.mjs/
// project.mjs ya cubiertos). Al auditarlo se confirma lo que ya apuntaba el
// cierre de AGT-078: todas las llamadas de lectura pasan por classifyGh
// (policy.mjs) con "pr list/view", "issue list/view", "repo view" y
// "api <método GET>" en autoPrefixes/apiApprovalMethods, y
// github_create_pr ("pr create") esta en la lista approval de classifyGh —
// a diferencia del bypass real de AGT-077 (run_command/git commit), aqui no
// hay forma de ejecutar "gh pr create" sin aprobacion humana porque
// classifyArgv nunca devuelve "allow" para ese subcomando en ningun entorno
// (no depende de requireCapability/AGENT_ENV, es una clasificacion estatica
// del comando) — sin hallazgo nuevo, solo cobertura. Se sustituye el binario
// real "gh" por un fake en PATH (mismo patron que el "mvnw" de
// terminal-tool.test.mjs) para no depender de red ni de autenticacion real,
// y para poder inspeccionar el argv exacto que de verdad le llega (title/body
// con metacaracteres de shell incluidos, para confirmar que execFile sin
// shell los pasa literales, nunca interpretados).

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-github-tool-"));
const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);

const bin = path.join(tmp, "bin");
fs.mkdirSync(bin);
const ghLog = path.join(tmp, "gh-calls.jsonl");
fs.writeFileSync(
  path.join(bin, "gh"),
  [
    "#!/usr/bin/env node",
    "const fs = require('node:fs');",
    `fs.appendFileSync(${JSON.stringify(ghLog)}, JSON.stringify(process.argv.slice(2)) + '\\n');`,
    "if (process.env.FAKE_GH_FAIL === '1') { process.stderr.write('fake gh failure\\n'); process.exit(1); }",
    "const a = process.argv.slice(2);",
    "if (a[0] === 'pr' && a[1] === 'create') console.log('https://github.com/org/repo/pull/999');",
    "else if (a[0] === 'api') console.log('fake-api-output');",
    "else console.log(JSON.stringify({ fake: true, argv: a }));",
  ].join("\n"),
);
fs.chmodSync(path.join(bin, "gh"), 0o755);
process.env.PATH = `${bin}${path.delimiter}${process.env.PATH}`;

process.env.AGENT_REPO_ROOT = repo;
process.env.AGENT_DATA_DIR = path.join(tmp, "data");
process.env.AGENT_APPROVAL_KEY_FILE = path.join(tmp, "key", "approval.key");
process.env.AGENT_ENV = "local";

const readGhCalls = () => (fs.existsSync(ghLog) ? fs.readFileSync(ghLog, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const resetGhLog = () => fs.rmSync(ghLog, { force: true });

let M;
let A;
let ctx;
before(async () => {
  M = await import("../src/tools/index.mjs");
  A = await import("../src/lib/approvals.mjs");
  ctx = M.createContext({ agent: "test-github" });
});

const call = (name, args) => M.invokeTool(name, args ?? {}, ctx);

test("github_repo_info: clasificado como lectura, se ejecuta directo y devuelve el JSON parseado", async () => {
  resetGhLog();
  const res = await call("github_repo_info");
  assert.equal(res.ok, true, JSON.stringify(res));
  const calls = readGhCalls();
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 2), ["repo", "view"]);
  assert.deepEqual(JSON.parse(res.output), { fake: true, argv: calls[0] });
});

test("github_list_issues: 'issue list' se permite sin aprobacion y respeta state/limit", async () => {
  resetGhLog();
  const res = await call("github_list_issues", { state: "closed", limit: 5 });
  assert.equal(res.ok, true, JSON.stringify(res));
  const [argv] = readGhCalls();
  assert.deepEqual(argv.slice(0, 2), ["issue", "list"]);
  assert.ok(argv.includes("--state") && argv.includes("closed"));
  assert.ok(argv.includes("--limit") && argv.includes("5"));
});

test("github_get_issue: numero invalido se rechaza por esquema antes de llamar a gh", async () => {
  resetGhLog();
  const bad = await call("github_get_issue", { number: -1 });
  assert.equal(bad.status, "invalid_arguments", JSON.stringify(bad));
  assert.equal(readGhCalls().length, 0, "no debia haberse invocado gh");

  const ok = await call("github_get_issue", { number: 42 });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const [argv] = readGhCalls();
  assert.deepEqual(argv.slice(0, 3), ["issue", "view", "42"]);
});

test("github_list_prs / github_get_pr: 'pr list'/'pr view' se permiten sin aprobacion", async () => {
  resetGhLog();
  const list = await call("github_list_prs", { state: "merged", limit: 3 });
  assert.equal(list.ok, true, JSON.stringify(list));
  assert.deepEqual(readGhCalls()[0].slice(0, 2), ["pr", "list"]);

  resetGhLog();
  const view = await call("github_get_pr", { number: 51 });
  assert.equal(view.ok, true, JSON.stringify(view));
  assert.deepEqual(readGhCalls()[0].slice(0, 3), ["pr", "view", "51"]);
});

test("github_list_commits: el esquema de 'branch' bloquea un intento de inyeccion antes de tokenizar nada", async () => {
  resetGhLog();
  const bad = await call("github_list_commits", { branch: "main; rm -rf /" });
  assert.equal(bad.status, "invalid_arguments", JSON.stringify(bad));
  assert.equal(readGhCalls().length, 0);

  const ok = await call("github_list_commits", { branch: "feature/x", limit: 7 });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  const [argv] = readGhCalls();
  assert.equal(argv[0], "api");
  assert.match(argv[1], /per_page=7&sha=feature\/x$/);
});

test("github_list_branches: 'api <GET>' se clasifica como lectura (sin -X/-f) y se permite", async () => {
  resetGhLog();
  const res = await call("github_list_branches");
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(readGhCalls()[0][0], "api");
});

test("github_create_pr: 'pr create' SIEMPRE exige aprobacion humana, en cualquier entorno, y gh nunca se invoca sin ella", async () => {
  resetGhLog();
  const args = { title: "fix: algo concreto", body: "Descripcion suficientemente larga.", base: "main", head: "agent/rama" };

  const denied = await call("github_create_pr", args);
  assert.equal(denied.status, "approval_required", JSON.stringify(denied));
  assert.equal(readGhCalls().length, 0, "no debia haberse ejecutado gh sin aprobacion");

  process.env.AGENT_ENV = "production";
  try {
    const prodCtx = M.createContext({ agent: "test-github-prod" });
    const deniedProd = await M.invokeTool("github_create_pr", args, prodCtx);
    assert.equal(deniedProd.status, "approval_required", JSON.stringify(deniedProd));
    assert.equal(readGhCalls().length, 0, "tampoco en production sin aprobacion");
  } finally {
    process.env.AGENT_ENV = "local";
  }

  A.decide(denied.approval_id, "approved");
  const approved = await call("github_create_pr", { ...args, approval_id: denied.approval_id });
  assert.equal(approved.ok, true, JSON.stringify(approved));
  assert.equal(approved.output, "https://github.com/org/repo/pull/999");
  const [argv] = readGhCalls();
  assert.deepEqual(argv, ["pr", "create", "--title", args.title, "--body", args.body, "--base", args.base, "--head", args.head]);
});

test("github_create_pr: title/body con metacaracteres de shell llegan literales a gh (sin shell, sin inyeccion)", async () => {
  resetGhLog();
  const args = {
    title: "fix: algo $(touch pwned) raro",
    body: "cuerpo `con` ; metacaracteres && de | shell > aqui.",
    base: "main",
    head: "agent/otra-rama",
  };
  const req = await call("github_create_pr", args);
  assert.equal(req.status, "approval_required", JSON.stringify(req));
  A.decide(req.approval_id, "approved");
  const res = await call("github_create_pr", { ...args, approval_id: req.approval_id });
  assert.equal(res.ok, true, JSON.stringify(res));
  const [argv] = readGhCalls();
  assert.equal(argv[argv.indexOf("--title") + 1], args.title);
  assert.equal(argv[argv.indexOf("--body") + 1], args.body);
  assert.ok(!fs.existsSync(path.join(tmp, "pwned")), "el $(...) del titulo no debia haberse ejecutado");
});

test("github_create_pr: base/head con formato invalido se rechaza por esquema", async () => {
  resetGhLog();
  const res = await call("github_create_pr", { title: "fix: algo concreto", body: "Descripcion suficientemente larga.", base: "main", head: "agent/rama con espacio" });
  assert.equal(res.status, "invalid_arguments", JSON.stringify(res));
  assert.equal(readGhCalls().length, 0);
});

test("la propagacion de errores de gh conserva la salida (stderr) como mensaje", async () => {
  resetGhLog();
  process.env.FAKE_GH_FAIL = "1";
  try {
    const res = await call("github_repo_info");
    assert.equal(res.status, "error", JSON.stringify(res));
    assert.match(res.error, /fake gh failure/);
  } finally {
    delete process.env.FAKE_GH_FAIL;
  }
});
