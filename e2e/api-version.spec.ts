import { expect, test } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

import { API_URL } from "./support/api";

const cors = { "Access-Control-Allow-Origin": "*" };

const languages = [
  { lang: "es", unavailable: "no disponible" },
  { lang: "en", unavailable: "unavailable" },
] as const;

function apiVersion(page: Page) {
  return page.getByRole("contentinfo").getByTestId("api-version");
}

const failures: { name: string; handle: (route: Route) => Promise<void> }[] = [
  {
    name: "503",
    handle: (route) =>
      route.fulfill({
        status: 503,
        contentType: "text/plain",
        body: "Service Unavailable",
        headers: cors,
      }),
  },
  { name: "red", handle: (route) => route.abort() },
  {
    name: "no JSON",
    handle: (route) =>
      route.fulfill({
        status: 200,
        contentType: "text/plain",
        body: "ok",
        headers: cors,
      }),
  },
  {
    name: "sin version",
    handle: (route) =>
      route.fulfill({ status: 200, json: { status: "ok" }, headers: cors }),
  },
];

for (const { lang, unavailable } of languages) {
  test(`CA-6: en /${lang} el pie muestra los primeros 7 caracteres de la versión de la API`, async ({
    page,
  }) => {
    await page.route(`${API_URL}/health`, (route) =>
      route.fulfill({
        status: 200,
        json: {
          status: "ok",
          version: "6e6ba69c1d2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b",
        },
        headers: cors,
      }),
    );

    await page.goto(`/${lang}`);

    await expect(apiVersion(page)).toHaveText("API: 6e6ba69");
  });

  for (const { name, handle } of failures) {
    test(`CA-6: en /${lang} el pie muestra que la API no está disponible (${name})`, async ({
      page,
    }) => {
      await page.route(`${API_URL}/health`, handle);

      await page.goto(`/${lang}`);

      await expect(apiVersion(page)).toHaveText(`API: ${unavailable}`);
    });
  }
}
