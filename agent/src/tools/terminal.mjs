import path from "node:path";
import { z } from "zod";
import { defineTool, guard } from "./registry.mjs";
import { run, javaEnv } from "../lib/exec.mjs";
import { tokenize, classifyArgv, resolveInRepo, requireCapability } from "../lib/policy.mjs";
import { policy } from "../lib/policy.mjs";

const SUBDIRS = { root: ".", frontend: "frontend", agent: "agent", "access-center": "access-center" };

// A diferencia de git_commit/git_create_branch (git.mjs), que exigen
// requireCapability(ctx.profile, "allowGitCommits") antes de commitear o
// crear una rama, run_command ejecuta "git commit"/"git switch -c" como
// cualquier otro comando: classifyArgv los permite siempre ("auto"), sin
// mirar nunca el entorno. Eso bypasea por completo allowGitCommits en
// produccion (allowGitCommits: false) para quien use run_command en vez de
// las herramientas dedicadas. Se combina aqui el mismo requireCapability,
// quedandonos con el veredicto mas restrictivo de los dos.
//
// Mismo problema con service_start/service_stop (services.mjs): si exigen
// requireCapability(ctx.profile, "allowServiceControl") antes de arrancar el
// backend/frontend, pero policy.json marca "spring-boot:run" (mvn.auto) y
// "start" (npm.auto) como comandos "auto" sin mirar el entorno. run_maven
// con goals:["spring-boot:run"], o "npm start"/"npm run start" via
// run_command/run_npm, arrancaban igualmente un servidor de larga duracion
// (con las credenciales de BD del entorno, en el caso del backend) aunque
// allowServiceControl fuera false en staging/production — sin pasar por el
// chequeo de puerto ocupado ni quedar registrados en services.json como
// gestionados por el agente. Se combina aqui el mismo requireCapability.
const SEVERITY = { allow: 0, approval: 1, deny: 2 };
const stricter = (a, b) => (SEVERITY[a.decision] >= SEVERITY[b.decision] ? a : b);

function gitCommitCapabilityVerdict(argv, ctx) {
  if (path.basename(argv[0]) !== "git") return null;
  const sub = argv[1];
  const isCommit = sub === "commit";
  const isBranchCreate = sub === "switch" && (argv.includes("-c") || argv.includes("-C"));
  if (!isCommit && !isBranchCreate) return null;
  return requireCapability(ctx.profile, "allowGitCommits");
}

function serviceControlCapabilityVerdict(argv, ctx) {
  const base = path.basename(argv[0]);
  const args = argv.slice(1);
  const isSpringBootRun = (base === "mvn" || base === "mvnw") && args.includes("spring-boot:run");
  const isNpmStart = base === "npm" && (args[0] === "start" || (args[0] === "run" && args[1] === "start"));
  if (!isSpringBootRun && !isNpmStart) return null;
  return requireCapability(ctx.profile, "allowServiceControl");
}

export async function execClassified(ctx, toolName, argv, { cwd, timeoutMs, auditArgs, env: extraEnv = {}, maxChars }) {
  let verdict = classifyArgv(argv, cwd);
  const gitVerdict = gitCommitCapabilityVerdict(argv, ctx);
  if (gitVerdict) verdict = stricter(verdict, gitVerdict);
  const svcVerdict = serviceControlCapabilityVerdict(argv, ctx);
  if (svcVerdict) verdict = stricter(verdict, svcVerdict);
  await guard(ctx, toolName, auditArgs ?? { argv, cwd }, verdict);
  const env = { ...(/(^|\/)(mvnw?|java)$/.test(argv[0]) ? javaEnv() : {}), ...extraEnv };
  return run(argv, { cwd, env, timeoutMs: Math.min(timeoutMs ?? policy.limits.commandTimeoutMs, policy.limits.commandTimeoutMs), maxChars: maxChars ?? policy.limits.maxOutputChars });
}

export function formatRun(r) {
  const head = `exit=${r.code}${r.timedOut ? " (TIMEOUT)" : ""} ${r.durationMs}ms`;
  return `${head}\n${r.output}`;
}

defineTool({
  name: "run_command",
  description:
    "Ejecuta UN programa (sin shell: no se admiten ; & | < > ` $()). Politica de minimo privilegio: lectura/tests/build/git seguro se ejecutan; push, rm, reset --hard, deploy, publicar, rutas fuera del repo, etc. requieren aprobacion humana.",
  risk: "exec",
  inputSchema: z.object({ command: z.string().min(1), cwd: z.string().default("."), timeout_seconds: z.number().int().min(1).max(600).default(120) }),
  handler: async ({ command, cwd, timeout_seconds }, ctx) => {
    const argv = tokenize(command);
    const abs = resolveInRepo(cwd, ctx.workRoot);
    const r = await execClassified(ctx, "run_command", argv, { cwd: abs, timeoutMs: timeout_seconds * 1000, auditArgs: { command, cwd } });
    return formatRun(r);
  },
});

defineTool({
  name: "run_maven",
  description: "Ejecuta Maven (con JDK 17 autodetectado). Objetivos seguros: compile, test, test-compile, package, verify, clean.",
  risk: "exec",
  inputSchema: z.object({ goals: z.array(z.string().regex(/^[\w:.-]+$/)).min(1), args: z.array(z.string().regex(/^-[\w.=:,*-]+$/)).default([]), timeout_seconds: z.number().int().min(10).max(600).default(300) }),
  handler: async ({ goals, args, timeout_seconds }, ctx) => {
    const argv = ["./mvnw", "-B", ...args, ...goals];
    const r = await execClassified(ctx, "run_maven", argv, { cwd: ctx.workRoot, timeoutMs: timeout_seconds * 1000, auditArgs: { goals, args } });
    return formatRun(r);
  },
});

defineTool({
  name: "run_npm",
  description: "Ejecuta npm run <script> (o ci/install/ls/outdated/audit) en frontend, agent, access-center o la raiz.",
  risk: "exec",
  inputSchema: z.object({ project: z.enum(["frontend", "agent", "access-center", "root"]).default("frontend"), script: z.string().regex(/^[\w:.-]+$/), args: z.array(z.string()).default([]), timeout_seconds: z.number().int().min(10).max(600).default(300) }),
  handler: async ({ project, script, args, timeout_seconds }, ctx) => {
    const cwd = path.join(ctx.workRoot, SUBDIRS[project]);
    const direct = ["ci", "install", "ls", "outdated", "audit", "test"].includes(script);
    const argv = direct ? ["npm", script, ...args] : ["npm", "run", script, ...(args.length ? ["--", ...args] : [])];
    const r = await execClassified(ctx, "run_npm", argv, { cwd, timeoutMs: timeout_seconds * 1000, auditArgs: { project, script, args } });
    return formatRun(r);
  },
});
