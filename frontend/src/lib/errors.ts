export const messages: Record<number, string> = {
  400: "Revisa los datos enviados.", 401: "Inicia sesión para continuar.", 403: "No tienes permiso para realizar esta operación.",
  404: "No se encontró el recurso.", 409: "La operación entra en conflicto con los datos actuales.", 422: "Revisa los campos indicados.",
  429: "Hay demasiadas solicitudes. Intenta nuevamente en unos minutos.", 500: "Ocurrió un error en el servicio.", 503: "El servicio no está disponible temporalmente."
}
export class ServiceError extends Error {
  constructor(public status: number, message = messages[status] || "Ocurrió un error.", public fields?: Record<string, string[]>, public retryAfter?: string) { super(message) }
}
