// URL de la API durante los tests e2e. Es un host que no existe a propósito: cada test simula las
// respuestas con `page.route(`${API_URL}/...`)`. Si un test se olvida de simularla, la llamada falla
// en vez de llegar a la API de producción y gastar la cuota real de Gemini.
export const API_URL = "http://api.e2e.test";
