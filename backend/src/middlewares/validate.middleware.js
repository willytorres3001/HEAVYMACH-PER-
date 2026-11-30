import AppError from '../utils/AppError.js';

export function validateRequest(schema, target = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const errors = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || target;
        errors[key] ??= [];
        errors[key].push(issue.message);
      }
      return next(new AppError('Error de validación', 422, errors));
    }
    req.validated ??= {};
    req.validated[target] = result.data;
    if (target === 'body') req.body = result.data;
    return next();
  };
}
