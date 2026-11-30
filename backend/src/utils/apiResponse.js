export function sendSuccess(res, { message, data = {}, statusCode = 200 }) {
  return res.status(statusCode).json({ success: true, message, data });
}

export function sendPaginated(res, { message, data = [], page, limit, total, statusCode = 200 }) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}
