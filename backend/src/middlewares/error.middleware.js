export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) return next(error);

  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const response = {
    success: false,
    message: statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Error interno del servidor.'
      : (error.message || 'Error interno del servidor.'),
  };
  if (error.errors) response.errors = error.errors;

  if (statusCode >= 500) console.error(error);
  return res.status(statusCode).json(response);
}
