// Hook PreToolUse de agy para este repo. Decide antes de cada herramienta:
// - Siempre: niega lo que nombre un archivo .env* (AGENTS.md: los agentes no leen secretos).
// - Si el pedido nombra el rol del implementador: solo las herramientas de su frontmatter
//   (.agents/agents/implementador.md) y Context7. Orca lanza agy sin `--agent`, así que esto
//   reemplaza la lista de herramientas de ese agente.
// - Si el pedido nombra el rol del auditor: solo lectura (sin escribir ni editar, y comandos
//   de lectura).
// El rol sale de `lastUserInput`, que en un worker de Orca es el pedido entero.
// Ojo: agy deja pasar la herramienta si el hook se cae; por eso los errores se responden con deny.

const ENV_FILE = /(^|[\\/\s"'`=:(,;|&<>])\.env(\b|$)/i;

const IMPLEMENTER = {
  tools: new Set(["run_command", "read_file", "write_file", "edit_file", "manage_task"]),
  mcpServers: new Set(["context7"]),
};
const AUDITOR = {
  tools: new Set(["run_command", "read_file", "manage_task"]),
  mcpServers: new Set(["context7"]),
};
// Comandos de solo lectura del auditor, uno por cada parte de una cadena (`a && b | c`).
const READ_ONLY_COMMAND =
  /^(git (diff|log|show|status|rev-parse|branch|ls-files|grep)\b|orca orchestration |(cat|type|head|tail|wc|ls|dir|rg|grep|findstr|sort|uniq|sed -n)\b)/i;

function roleOf(request) {
  if (/^Rol:.*\.agents\/agents\/implementador\.md/m.test(request)) return IMPLEMENTER;
  if (/\.codex\/roles\/auditor\.md/.test(request)) return AUDITOR;
  return null;
}

function strings(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

function readOnly(commandLine) {
  const command = commandLine.replace(/\s2>(&1|nul|\/dev\/null)/gi, "");
  if (/>/.test(command)) return false;
  return command
    .split(/&&|\|\||[;|]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .every((part) => READ_ONLY_COMMAND.test(part));
}

function decide(input) {
  const { name, args } = input.toolCall ?? {};
  if (strings(args).some((text) => ENV_FILE.test(text))) {
    return "Los archivos .env* están bloqueados en este repo (AGENTS.md). No los nombres en comandos ni mensajes.";
  }
  const role = roleOf(input.lastUserInput ?? "");
  if (!role) return null;
  if (name === "call_mcp_tool") {
    return role.mcpServers.has(args?.ServerName) ? null : `Tu rol no usa el MCP ${args?.ServerName}.`;
  }
  if (!role.tools.has(name)) return `Tu rol no usa la herramienta ${name}.`;
  if (role === AUDITOR && name === "run_command" && !readOnly(String(args?.CommandLine ?? ""))) {
    return "El auditor solo corre comandos de lectura (git diff, git log, cat...).";
  }
  return null;
}

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  let reason;
  try {
    reason = decide(JSON.parse(input));
  } catch {
    reason = "El hook no pudo leer la herramienta: se niega por las dudas.";
  }
  process.stdout.write(JSON.stringify(reason ? { decision: "deny", reason } : {}));
});
