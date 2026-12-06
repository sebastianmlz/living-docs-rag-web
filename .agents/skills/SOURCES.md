# Skills de Antigravity: de dónde salen

Las skills de terceros están copiadas tal cual de su repo, sin editar. Para actualizar una, se vuelve a copiar desde su fuente (o con `npx skills add <repo> --skill <skill> --agent antigravity --copy`) y se revisa el diff antes de commitear.

| Skill | Usa | Fuente | Commit | Licencia |
| --- | --- | --- | --- | --- |
| `frontend-design` | implementador | [anthropics/skills](https://github.com/anthropics/skills) `skills/frontend-design` | `c82f95b` | Apache-2.0 (`LICENSE.txt`) |
| `systematic-debugging` | implementador | [obra/superpowers](https://github.com/obra/superpowers) `skills/systematic-debugging` | `22f0b46` | MIT |
| `modern-web-guidance` | implementador | [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) `skills/modern-web-guidance` | `9eb7c28` | Apache-2.0 |

De `systematic-debugging` no se copiaron `condition-based-waiting-example.ts` (es de otro proyecto y rompería el typecheck) ni `find-polluter.sh`. Los `.md` todavía los mencionan; no hacen falta.

Skill propia: `implementador` (el rol de Gemini en el flujo SDD). Los MCPs del implementador están en `.agents/plugins/living-docs-rag/`.
