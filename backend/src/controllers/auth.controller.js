import { authService } from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeAuthenticatedUser } from '../utils/serializers.js';

export function createAuthController(service = authService) {
  return {
    register: async (req, res, next) => {
      try { const user = await service.register(req.validated.body); return sendSuccess(res, { message: 'Usuario registrado correctamente', data: user, statusCode: 201 }); } catch (error) { return next(error); }
    },
    login: async (req, res, next) => {
      try { const data = await service.login(req.validated.body); return sendSuccess(res, { message: 'Inicio de sesión exitoso', data }); } catch (error) { return next(error); }
    },
    google: async (req, res, next) => {
      try {
        const data = await service.loginWithGoogle(req.validated.body);
        res.set('Cache-Control', 'no-store');
        return sendSuccess(res, { message: 'Inicio de sesión exitoso', data });
      } catch (error) { return next(error); }
    },
    me: (req, res) => sendSuccess(res, { message: 'Usuario autenticado correctamente', data: serializeAuthenticatedUser(req.user) }),
  };
}
