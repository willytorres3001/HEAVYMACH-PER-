export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);

  const isDuplicate = error?.code === 11000;
  const isValidation = error?.name === 'ValidationError' || error?.name === 'CastError';
  const isDatabaseError = error?.name === 'MongoServerError' || error?.name === 'MongoNetworkError';
  const statusCode = isDuplicate ? 409 : isValidation ? 422 : isDatabaseError ? 500 : Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const response = {
    success: false,
    message: isDuplicate ? 'El recurso entra en conflicto con un registro existente.'
      : isValidation ? 'Error de validación.'
        : statusCode >= 500 && (process.env.NODE_ENV === 'production' || isDatabaseError)
          ? 'Error interno del servidor.'
          : (error.message || 'Error interno del servidor.'),
  };
  if (isValidation && error.errors) {
    response.errors = Object.fromEntries(Object.entries(error.errors).map(([field, detail]) => [field, [detail.message || 'Valor no válido.']]));
  } else if (error.errors) response.errors = error.errors;

  if (statusCode >= 500) console.error(isDatabaseError ? 'Fallo de base de datos.' : error);
  return res.status(statusCode).json(response);
}
