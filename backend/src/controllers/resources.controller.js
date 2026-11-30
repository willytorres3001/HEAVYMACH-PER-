import { sendPaginated, sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { usersService } from '../services/users.service.js';
import { categoriesService } from '../services/categories.service.js';
import { machinesService } from '../services/machines.service.js';

export function createResourcesController({ users = usersService, categories = categoriesService, machines = machinesService } = {}) {
  return {
    updateMe: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Perfil actualizado.', data: await users.updateMe(req.user._id, req.validated.body) })),
    changePassword: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Contraseña actualizada.', data: await users.changePassword(req.user._id, req.validated.body) })),
    usersList: asyncHandler(async (req, res) => { const result = await users.list(req.query); return sendPaginated(res, { message: 'Usuarios obtenidos.', data: result.rows, ...result }); }),
    userGet: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Usuario obtenido.', data: await users.get(req.params.id) })),
    userCreate: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Usuario creado.', data: await users.create(req.validated.body), statusCode: 201 })),
    userUpdate: asyncHandler(async (req, res) => {
      return sendSuccess(res, { message: 'Usuario actualizado.', data: await users.update(req.params.id, req.validated.body, req.user._id, req.user.role) });
    }),
    userRole: asyncHandler(async (req, res) => {
      if (req.params.id === req.user._id && req.validated.body.role !== 'ADMIN') throw Object.assign(new Error('No puede cambiar su propio rol.'), { statusCode: 409 });
      return sendSuccess(res, { message: 'Rol actualizado.', data: await users.changeRole(req.params.id, req.validated.body.role, req.user._id, req.user.role) });
    }),
    userStatus: asyncHandler(async (req, res) => {
      if (req.params.id === req.user._id && req.validated.body.active === false) throw Object.assign(new Error('No puede desactivar su propia cuenta.'), { statusCode: 409 });
      return sendSuccess(res, { message: 'Estado actualizado.', data: await users.changeStatus(req.params.id, req.validated.body.active, req.user._id, req.user.role) });
    }),
    categoriesList: asyncHandler(async (req, res) => { const result = await categories.list(req.query, { admin: req.user?.role === 'ADMIN' }); return sendPaginated(res, { message: 'Categorías obtenidas.', data: result.rows, ...result }); }),
    categoryGet: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Categoría obtenida.', data: await categories.get(req.params.id, { admin: req.user?.role === 'ADMIN' }) })),
    categoriesAdminList: asyncHandler(async (req, res) => { const result = await categories.list(req.query, { admin: true }); return sendPaginated(res, { message: 'Categorías obtenidas.', data: result.rows, ...result }); }),
    categoryAdminGet: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Categoría obtenida.', data: await categories.get(req.params.id, { admin: true }) })),
    categoryCreate: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Categoría creada.', data: await categories.create(req.validated.body), statusCode: 201 })),
    categoryUpdate: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Categoría actualizada.', data: await categories.update(req.params.id, req.validated.body) })),
    categoryRemove: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Categoría desactivada.', data: await categories.remove(req.params.id) })),
    machinesPublicList: asyncHandler(async (req, res) => { const internal = ['ADMIN', 'STAFF'].includes(req.user?.role); const result = await machines.list(req.query, { internal }); return sendPaginated(res, { message: 'Maquinaria obtenida.', data: result.rows, ...result }); }),
    machinePublicGet: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Maquinaria obtenida.', data: await machines.get(req.params.id, { internal: ['ADMIN', 'STAFF'].includes(req.user?.role) }) })),
    machineAvailability: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Disponibilidad consultada.', data: await machines.availability(req.params.id, req.validated.query) })),
    machineCreate: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Maquinaria creada.', data: await machines.create(req.validated.body, req.user._id, { admin: req.user.role === 'ADMIN' }), statusCode: 201 })),
    machineUpdate: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Maquinaria actualizada.', data: await machines.update(req.params.id, req.validated.body, req.user._id, { admin: req.user.role === 'ADMIN' }) })),
    machineRemove: asyncHandler(async (req, res) => sendSuccess(res, { message: 'Maquinaria desactivada.', data: await machines.remove(req.params.id, req.user._id) })),
  };
}
export const resourcesController = createResourcesController();
