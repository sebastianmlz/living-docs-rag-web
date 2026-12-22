import { SITE_NAME } from "../locales";

export const es = {
  meta: {
    title: `${SITE_NAME}: pregúntale a la documentación de FastAPI`,
    description:
      "Haz preguntas sobre la documentación de FastAPI y recibe respuestas que citan sus fuentes.",
  },
  header: {
    languageNav: "Idioma",
    home: "ir al inicio",
  },
  theme: {
    toDark: "Cambiar a modo oscuro",
    toLight: "Cambiar a modo claro",
  },
  history: {
    title: "Historial",
    close: "Cerrar historial",
    empty:
      "Tus respuestas van a aparecer aquí, para leerlas de nuevo sin volver a preguntar.",
    note: "Se guarda solo en este navegador.",
    busy: "Podrás abrir una cuando termine la respuesta en curso.",
    remove: "Borrar: {question}",
    clear: "Borrar todo",
    clearConfirm: "¿Borrar todo el historial?",
    clearYes: "Sí, borrar",
    cancel: "Cancelar",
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
    stop: "Detener",
    stopped: "Respuesta detenida",
    waking: "Preparando el buscador…",
    wakingHint: "La primera pregunta puede tardar unos segundos más.",
    examples: {
      label: "Pregunta con un clic:",
      questions: [
        "¿Cómo declaro un parámetro de query opcional?",
        "¿Cómo comparto lógica entre endpoints con Depends?",
        "¿Cómo lanzo varios workers de Uvicorn?",
      ],
    },
    searching: "Buscando en la documentación…",
    generating: "Generando respuesta…",
    elapsed: "{seconds} s",
    complete: "Respuesta completa en {seconds} s",
    searchTime: "Búsqueda: {seconds} s",
    savedAnswer: "Respuesta guardada el {date}",
    copyCode: "Copiar código",
    copyAnswer: "Copiar respuesta",
    copyLink: "Copiar enlace",
    copied: "Copiado",
    copyFailed: "No se pudo copiar",
    footnotes: "Notas al pie",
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
    },
    retry: "Reintentar",
    rateLimit: {
      resetsAt: "Se renueva a las {time} (en {remaining}).",
      hoursMinutes: "{hours} h {minutes} min",
      hours: "{hours} h",
      minutes: "{minutes} min",
      lessThanMinute: "menos de 1 min",
      expired: "Ya puedes preguntar de nuevo.",
    },
    failures: {
      rate_limited: {
        title: "Llegaste al límite de preguntas de hoy",
        body: "Esta demo tiene un límite diario de preguntas por visitante.",
        hint: "Vuelve más tarde.",
      },
      quota_exhausted: {
        title: "La demo agotó sus preguntas de hoy",
        body: "El modelo que responde tiene un límite diario compartido por todos los visitantes, y ya se alcanzó.",
        hint: "Vuelve mañana.",
      },
      unavailable: {
        title: "El modelo no está disponible ahora",
        body: "El servidor respondió, pero no pudo generar la respuesta.",
        hint: "Intenta de nuevo en un momento.",
      },
      network: {
        title: "No se pudo conectar con el servidor",
        body: "La pregunta no llegó al servidor: puede ser tu conexión, o que el servidor esté arrancando.",
        hint: "Intenta de nuevo en un momento.",
      },
      generic: {
        title: "No se pudo completar la respuesta",
        body: "Algo falló al consultar la documentación: puede ser la conexión o el servidor.",
        hint: "Intenta de nuevo en un momento.",
      },
    },
  },
  footer: {
    disclaimer: "Proyecto independiente, no afiliado a FastAPI.",
    sourceCode: "Código en GitHub",
  },
} as const;

type WidenStrings<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : WidenStrings<T[K]>;
};

export type Dictionary = WidenStrings<typeof es>;
