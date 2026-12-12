import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { execFileSync } from "node:child_process";

// services.mjs (service_status/service_start/service_stop/agent_status) no
// tenia ningun test propio (candidato senalado desde el cierre de AGT-072
// junto a github.mjs/project.mjs/skills.mjs, ya cerrados). Al escribirle sus
// primeros tests se encontro que el chequeo de capacidad
// (requireCapability(ctx.profile, "allowServiceControl")) que service_start/
// service_stop ya hacian bien, no cubria dos vias equivalentes: run_maven
// con goals:["spring-boot:run"] y "npm start"/"npm run start" via
// run_command/run_npm, porque policy.json los marca como "auto" sin mirar el
// entorno (ver el fix en terminal.mjs, misma clase de bypass que AGT-077
// encontro para "git commit"). Este archivo cubre services.mjs en si mismo:
// service_status (detecta puerto abierto / gestionado por el agente),
// service_start (denegado sin capacidad, respeta un puerto ya ocupado sin
// tocarlo, arranca de verdad y queda en services.json), service_stop
// (nada que detener, mata el proceso gestionado y libera el puerto) y
// agent_status (forma esperada, incluye aprobaciones pendientes).

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-services-tool-"));
const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);
const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8" });
git("init", "-q", "-b", "main");
git("config", "user.email", "t@t.t");
git("config", "user.name", "t");
fs.writeFileSync(path.join(repo, "README.md"), "hola\n");
git("add", "-A");
git("commit", "-qm", "init");

// mvnw falso: no abre ningun puerto, solo se queda vivo (como un servidor que
// arranca lento) hasta que lo matan.
fs.writeFileSync(path.join(repo, "mvnw"), "#!/bin/sh\nwhile true; do sleep 1; done\n");
fs.chmodSync(path.join(repo, "mvnw"), 0o755);

// "frontend" real: un servidor TCP de verdad que escucha en --port, para
// poder probar el camino feliz de service_start/service_stop sin depender de
// Angular/npm estar instalados en el entorno de test.
fs.mkdirSync(path.join(repo, "frontend"));
fs.writeFileSync(
  path.join(repo, "frontend", "server.mjs"),
  `import net from "node:net";
const i = process.argv.indexOf("--port");
const port = Number(process.argv[i + 1]);
net.createServer((s) => s.end()).listen(port, "127.0.0.1");
`,
);
fs.writeFileSync(
  path.join(repo, "frontend", "package.json"),
  JSON.stringify({ name: "ff-frontend-fixture", version: "1.0.0", scripts: { start: "node server.mjs" } }),
);

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });
}

process.env.AGENT_REPO_ROOT = repo;
process.env.AGENT_DATA_DIR = path.join(tmp, "data");
process.env.AGENT_APPROVAL_KEY_FILE = path.join(tmp, "key", "approval.key");
process.env.AGENT_ENV = "local";

let M;
let ctx;
const spawned = [];
before(async () => {
  M = await import("../src/tools/index.mjs");
  ctx = M.createContext({ agent: "test-services" });
});

after(async () => {
  // red de seguridad: nos asegura no dejar procesos huerfanos si algun test falla.
  for (const svc of ["backend", "frontend"]) {
    try {
      await M.invokeTool("service_stop", { service: svc }, ctx);
    } catch {
      /* ya estaba detenido */
    }
  }
  for (const pid of spawned) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      /* ya habia terminado */
    }
  }
});

const call = (name, args) => M.invokeTool(name, args ?? {}, ctx);
// invokeTool siempre serializa el resultado del handler a texto (JSON.stringify)
// en result.output, incluso cuando el handler devuelve un objeto: hay que
// volver a parsearlo para los tools que no devuelven ya una cadena (p.ej.
// service_start en su camino feliz, a diferencia de sus mensajes de texto).
const callJson = async (name, args) => {
  const res = await call(name, args);
  return { ...res, output: JSON.parse(res.output) };
};

test("service_status: con nada arrancado, ambos servicios aparecen no escuchando y no gestionados", async () => {
  const res = await callJson("service_status");
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(res.output.backend.listening, false);
  assert.equal(res.output.backend.managedByAgent, false);
  assert.equal(res.output.frontend.listening, false);
  assert.equal(res.output.frontend.managedByAgent, false);
});

test("service_start: en un entorno sin allowServiceControl queda denegado y no se registra ni arranca nada", async () => {
  process.env.AGENT_ENV = "production";
  try {
    const prodCtx = M.createContext({ agent: "test-services-prod" });
    const res = await M.invokeTool("service_start", { service: "backend" }, prodCtx);
    assert.equal(res.status, "denied", JSON.stringify(res));
    assert.match(res.error, /allowServiceControl/);
    const status = JSON.parse((await M.invokeTool("service_status", {}, prodCtx)).output);
    assert.equal(status.backend.managedByAgent, false, "no debia quedar nada registrado");
  } finally {
    process.env.AGENT_ENV = "local";
  }
});

test("service_start: si el puerto ya esta ocupado, no lo toca (puede ser el entorno del usuario) y no registra nada", async () => {
  const busyPort = await freePort();
  const holder = net.createServer((s) => s.end());
  await new Promise((resolve) => holder.listen(busyPort, "127.0.0.1", resolve));
  try {
    const res = await call("service_start", { service: "frontend", port: busyPort, wait_seconds: 5 });
    assert.equal(res.ok, true, JSON.stringify(res));
    assert.match(res.output, /ya esta en uso/);
    const status = await callJson("service_status");
    assert.equal(status.output.frontend.managedByAgent, false, "no debia registrarse nada si no se arranco proceso propio");
  } finally {
    holder.close();
  }
});

test("service_start: arranca de verdad el proceso, espera a que el puerto responda y queda registrado como gestionado por el agente", async () => {
  const port = await freePort();
  const res = await callJson("service_start", { service: "frontend", port, wait_seconds: 20 });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(res.output.started, true, JSON.stringify(res));
  assert.equal(res.output.port, port);
  spawned.push(res.output.pid);

  const status = await callJson("service_status");
  assert.equal(status.output.frontend.listening, true);
  assert.equal(status.output.frontend.managedByAgent, true);
  assert.equal(status.output.frontend.managedPort, port);
  assert.equal(status.output.frontend.pid, res.output.pid);
});

test("service_stop: detiene el proceso que arranco service_start y libera el puerto", async () => {
  const before = await callJson("service_status");
  assert.equal(before.output.frontend.managedByAgent, true, "depende del test anterior: debe haber un frontend gestionado");
  const port = before.output.frontend.managedPort;

  const res = await call("service_stop", { service: "frontend" });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /detenido/);

  const after = await callJson("service_status");
  assert.equal(after.output.frontend.listening, false);
  assert.equal(after.output.frontend.managedByAgent, false);

  // el puerto queda libre de verdad (no solo "olvidado" en el registro).
  const s = net.createServer();
  await new Promise((resolve, reject) => {
    s.once("error", reject);
    s.listen(port, "127.0.0.1", resolve);
  });
  s.close();
});

test("service_stop: si no hay nada gestionado por el agente, lo dice y no falla", async () => {
  const res = await call("service_stop", { service: "backend" });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /No hay un backend gestionado/);
});

test("agent_status: devuelve el estado con la forma esperada, incluidas las aprobaciones pendientes", async () => {
  const res = await callJson("agent_status");
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.ok(Array.isArray(res.output.pendingApprovals), "pendingApprovals debe ser un array");
  assert.equal(res.output.agentStatus, "IDLE", JSON.stringify(res));
  assert.ok("tokens" in res.output && "filesChanged" in res.output, JSON.stringify(res));
});
