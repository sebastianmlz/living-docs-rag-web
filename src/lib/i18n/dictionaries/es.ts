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
  compact: {
    title: "Búsqueda en la documentación de FastAPI",
  },
  ask: {
    label: "Tu pregunta",
    placeholder: "Pregunta algo sobre FastAPI…",
    submit: "Preguntar",
    searching: "Buscando en la documentación…",
    generating: "Generando respuesta…",
    elapsed: "{seconds} s",
    complete: "Respuesta completa en {seconds} s",
    copyCode: "Copiar código",
    copied: "Copiado",
    sourcesTitle: "Fuentes",
    citationLabel: "Fuente {id}: {title}",
    uncited: "no citada",
    notifications: "Notificaciones",
    dismiss: "Cerrar aviso",
    notFound: {
      title: "No encontré esto en la documentación",
      body: "La búsqueda no trajo ninguna sección de la documentación de FastAPI relacionada con tu pregunta.",
      bodyReviewedOne:
        "Revisé 1 sección de la documentación, pero no responde tu pregunta.",
      bodyReviewedOther:
        "Revisé {count} secciones de la documentación, pero ninguna responde tu pregunta.",
      hint: "Prueba reformulando la pregunta con términos más específicos.",
      hintReviewed:
        "Prueba reformulando la pregunta con términos más específicos, o lee las secciones revisadas.",
      sourcesTitle: "Secciones revisadas",
    },
    errorTitle: "No se pudo completar la respuesta",
    errorBody:
      "Algo falló al consultar la documentación: puede ser la conexión o el servidor.",
    errorHint: "Intenta de nuevo en un momento.",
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
