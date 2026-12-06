// Hook PostToolUse de Claude Code (Edit|Write): después de cada edición de un archivo TypeScript,
// corre ESLint sobre ese archivo y tsc sobre el proyecto, y muestra solo los errores del archivo
// editado. Si hay errores sale con 2: Claude Code se los muestra al agente para que los arregle
// antes de seguir. Corre los binarios con node, sin shell, para que funcione igual en Windows.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const file = JSON.parse(input).tool_input?.file_path ?? "";
const rel = relative(root, file).replaceAll("\\", "/");

const isTs = /\.(ts|tsx|mts)$/.test(rel);
const outside = rel.startsWith("..") || /^(node_modules|\.next)\//.test(rel);
const generated = rel === "src/lib/api/schema.d.ts";
if (!isTs || outside || generated) process.exit(0);

function run(script, args) {
  try {
    execFileSync(process.execPath, [join(root, script), ...args], { cwd: root, stdio: "pipe" });
    return "";
  } catch (error) {
    return `${error.stdout ?? ""}${error.stderr ?? ""}`;
  }
}

const problems = [];

const lint = run("node_modules/eslint/bin/eslint.js", [
  "--cache",
  "--cache-location",
  "node_modules/.cache/eslint/",
  rel,
]).trim();
if (lint) problems.push(lint);

// Los tipos de las rutas (LayoutProps, PageProps) los genera Next: sin ellos tsc falla en todo.
if (!existsSync(join(root, ".next/types"))) run("node_modules/next/dist/bin/next", ["typegen"]);
const isTest = /\.(test|spec)\.tsx?$/.test(rel);
const types = run("node_modules/typescript/bin/tsc", ["--noEmit", "--pretty", "false"])
  .split(/\r?\n/)
  .filter((line) => line.replaceAll("\\", "/").startsWith(`${rel}(`))
  // En TDD el test se escribe antes que el módulo: que todavía no exista es lo esperado.
  .filter((line) => !(isTest && line.includes("TS2307")));
if (types.length) problems.push(types.join("\n"));

if (problems.length) {
  console.error(`Errores en ${rel}:\n\n${problems.join("\n\n")}`);
  process.exit(2);
}
