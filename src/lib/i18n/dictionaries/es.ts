import { SITE_NAME } from "../locales";

export const es = {
  meta: {
    title: `${SITE_NAME}: pregúntale a la documentación de FastAPI`,
    description:
      "Haz preguntas sobre la documentación de FastAPI y recibe respuestas que citan sus fuentes.",
  },
  header: {
    languageNav: "Idioma",
  },
  theme: {
    toDark: "Cambiar a modo oscuro",
    toLight: "Cambiar a modo claro",
  },
  welcome: {
    logoLabel: "Logo de FastAPI",
    title: "¿Qué quieres saber de FastAPI?",
    subtitle:
      "Las respuestas salen de la documentación oficial y citan sus fuentes.",
  },
  footer: {
    apiUnavailable: "no disponible",
    disclaimer: "Proyecto independiente, no afiliado a FastAPI.",
  },
} as const;

type WidenStrings<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : WidenStrings<T[K]>;
};

export type Dictionary = WidenStrings<typeof es>;
