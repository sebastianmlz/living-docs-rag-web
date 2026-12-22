import { describe, expect, test } from "vitest";

import { citedIds } from "./cited-ids";
import { separateFenceCitations } from "./fences";

describe("separateFenceCitations", () => {
  test("una cita pegada al cierre pasa a su propio párrafo", () => {
    expect(
      separateFenceCitations("Así:\n\n```python\nx = 1\n``` [1]\n\nTambién [2]:"),
    ).toBe("Así:\n\n```python\nx = 1\n```\n\n[1]\n\nTambién [2]:");
  });

  test.each([
    ["sin espacio", "```\nx\n```[1]", "```\nx\n```\n\n[1]"],
    ["varias citas", "```\nx\n``` [1][2, 3].", "```\nx\n```\n\n[1][2, 3]."],
    ["con texto después", "```\nx\n``` [1] Luego", "```\nx\n```\n\n[1] Luego"],
    ["con virgulillas", "~~~\nx\n~~~ [1]", "~~~\nx\n~~~\n\n[1]"],
    ["cierre más largo", "```\nx\n```` [1]", "```\nx\n````\n\n[1]"],
    ["dentro de una lista", "- a\n\n  ```\n  x\n  ``` [1]", "- a\n\n  ```\n  x\n  ```\n\n  [1]"],
    ["dos bloques", "```\nx\n``` [1]\n```\ny\n``` [2]", "```\nx\n```\n\n[1]\n```\ny\n```\n\n[2]"],
  ])("%s", (_name, text, expected) => {
    expect(separateFenceCitations(text)).toBe(expected);
  });

  test.each([
    ["un bloque bien cerrado", "```python\nx = [1]\n```\n\nListo [1]."],
    ["un bloque sin cerrar", "```python\nx = [1]"],
    ["la línea que abre el bloque", "``` [1]\nx\n```"],
    ["un cierre más corto que la apertura", "````md\n```\nx\n``` [1]\n````"],
    ["un cierre de otro tipo", "~~~\nx\n``` [1]\n~~~"],
    ["una línea de código con un índice", "```python\nitems [1]\n```"],
    ["un texto sin código", "Usa `None` [1]."],
  ])("no cambia %s", (_name, text) => {
    expect(separateFenceCitations(text)).toBe(text);
  });

  // La cita puede llegar partida: si el bloque no se cierra ya, el código parpadea.
  test.each(["```\nx\n``` [", "```\nx\n``` [1", "```\nx\n``` [1, "])(
    "cierra el bloque con la cita a medio llegar: %j",
    (text) => {
      expect(separateFenceCitations(text)).toMatch(/^```\nx\n```\n\n\[/);
    },
  );
});

test("citedIds cuenta las citas pegadas al cierre y las que vienen después", () => {
  const text = "```\nx\n``` [1]\n\nTambién [2]:\n\n```\ny\n``` [3]";
  expect([...citedIds(text, new Set([1, 2, 3, 4]))]).toEqual([1, 2, 3]);
});
