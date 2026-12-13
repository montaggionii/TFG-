import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// skills.mjs (list_skills/read_skill) era el unico modulo de agent/src/tools/
// que seguia sin ningun test propio (lista de candidatos senalada desde el
// cierre de AGT-072/075/077/078/079, todos ya cerrados). Se habia auditado
// sin hallazgo en AGT-078 (name se valida con una regex sin barras ni puntos,
// sin traversal posible) pero nunca se habia escrito un test que lo confirme
// ni que ejercite list_skills/el parseo del "## Proposito" por si solos.

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-skills-tool-"));
const skillsDir = path.join(tmp, "skills", "fidelyfood");

function writeSkill(name, body) {
  const dir = path.join(skillsDir, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "SKILL.md"), body);
}

writeSkill(
  "backend",
  "# Skill: backend\n\n## Propósito\nCrear y modificar el backend Spring Boot respetando la arquitectura existente.\n\n## Cuándo usarla\nCualquier tarea que toque src/main/java.\n",
);
writeSkill(
  "sin-proposito",
  "# Skill: sin-proposito\n\n## Cuándo usarla\nNo tiene seccion de Proposito.\n",
);
// Directorio sin SKILL.md: no debe aparecer en list_skills ni poder leerse.
fs.mkdirSync(path.join(skillsDir, "vacia"), { recursive: true });
fs.writeFileSync(path.join(skillsDir, "no-es-skill.txt"), "esto no es una skill\n");

process.env.AGENT_REPO_ROOT = tmp;
process.env.AGENT_DATA_DIR = path.join(tmp, "data");
process.env.AGENT_APPROVAL_KEY_FILE = path.join(tmp, "key", "approval.key");
process.env.AGENT_ENV = "local";

let M;
let ctx;
before(async () => {
  M = await import("../src/tools/index.mjs");
  ctx = M.createContext({ agent: "test-skills" });
});

const call = (name, args) => M.invokeTool(name, args ?? {}, ctx);

test("list_skills: lista solo los directorios con SKILL.md, con su proposito real", async () => {
  const res = await call("list_skills");
  assert.equal(res.ok, true, JSON.stringify(res));
  const body = JSON.parse(res.output);
  assert.equal(body.length, 2);
  const backend = body.find((s) => s.name === "backend");
  assert.ok(backend, JSON.stringify(body));
  assert.equal(backend.purpose, "Crear y modificar el backend Spring Boot respetando la arquitectura existente.");
  assert.ok(!body.some((s) => s.name === "vacia"));
});

test("list_skills: una skill sin seccion '## Propósito' no rompe, proposito queda vacio", async () => {
  const res = await call("list_skills");
  const body = JSON.parse(res.output);
  const sinProposito = body.find((s) => s.name === "sin-proposito");
  assert.ok(sinProposito, JSON.stringify(body));
  assert.equal(sinProposito.purpose, "");
});

test("listSkills: directorio inexistente (sin skills/fidelyfood) devuelve lista vacia, no error", async () => {
  const { listSkills } = await import("../src/tools/skills.mjs");
  const otroTmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-skills-tool-vacio-"));
  assert.deepEqual(listSkills(otroTmp), []);
});

test("read_skill: lee el contenido completo de una skill existente", async () => {
  const res = await call("read_skill", { name: "backend" });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.match(res.output, /^# Skill: backend/);
  assert.match(res.output, /## Propósito/);
});

test("read_skill: skill con nombre valido pero inexistente devuelve error con la lista de disponibles", async () => {
  const res = await call("read_skill", { name: "no-existe" });
  assert.equal(res.status, "error", JSON.stringify(res));
  assert.match(res.error, /No existe la skill "no-existe"/);
  assert.match(res.error, /backend/);
});

test("read_skill: un directorio sin SKILL.md no es legible aunque el nombre sea valido", async () => {
  const res = await call("read_skill", { name: "vacia" });
  assert.equal(res.status, "error", JSON.stringify(res));
  assert.match(res.error, /No existe la skill "vacia"/);
});

test("read_skill: rechaza nombres con traversal o mayusculas en la validacion de esquema, antes de tocar el filesystem", async () => {
  for (const name of ["../../etc/passwd", "backend/../../../etc/passwd", "Backend", "backend.", "backend/x", "con espacio"]) {
    const res = await call("read_skill", { name });
    assert.equal(res.status, "invalid_arguments", `name=${name}: ${JSON.stringify(res)}`);
  }
});
