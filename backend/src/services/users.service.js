import User from '../models/User.js';
import { ROLES } from '../constants/roles.js';
import AppError from '../utils/AppError.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { parsePagination, safeSearch, validObjectIdOrThrow } from '../utils/query.js';
import { serializeUser, serializeUserProfile } from '../utils/serializers.js';
import { withIntegrityTransaction } from '../utils/integrityTransaction.js';
import { recordTransactionalAudit } from '../utils/transactionalAudit.js';

const fields = ['firstName', 'lastName', 'email', 'phone', 'companyName', 'documentType', 'documentNumber'];
const updatesFrom = (input, allowed = fields) => Object.fromEntries(Object.entries(input).filter(([key]) => allowed.includes(key)));
const duplicate = (e) => { if (e?.code === 11000) throw new AppError('Ya existe un usuario con ese correo.', 409); throw e; };

export function createUsersService({ UserModel = User, passwordHasher = hashPassword, passwordComparer = comparePassword, withTransaction = withIntegrityTransaction } = {}) {
  return {
    async updateMe(id, input) {
      const user = await UserModel.findByIdAndUpdate(id, { $set: updatesFrom(input, fields.filter((field) => field !== 'email')) }, { new: true, runValidators: true });
      if (!user || !user.active) throw new AppError('Usuario no encontrado.', 404);
      return serializeUserProfile(user);
    },
    async changePassword(id, { currentPassword, newPassword }) {
      const user = await UserModel.findById(id).select('+password');
      if (!user || !user.active) throw new AppError('Usuario no encontrado.', 404);
      if (!(await passwordComparer(currentPassword, user.password))) throw new AppError('La contraseña actual es incorrecta.', 401);
      if (await passwordComparer(newPassword, user.password)) throw new AppError('La nueva contraseña debe ser distinta de la actual.', 422);
      const password = await passwordHasher(newPassword, Number(process.env.BCRYPT_ROUNDS ?? 12));
      const result = await UserModel.updateOne({ _id: id, password: user.password }, { $set: { password, passwordChangedAt: new Date() }, $inc: { tokenVersion: 1 } }, { runValidators: true });
      if (result.modifiedCount !== 1) throw new AppError('La contraseña cambió en otra solicitud. Inténtelo nuevamente.', 409);
      return { message: 'Contraseña actualizada. Inicia sesión nuevamente.' };
    },
    async list(query) {
      const { page, limit, skip } = parsePagination(query);
      const filter = {};
      if (query.role) { if (!Object.values(ROLES).includes(query.role)) throw new AppError('El rol no es válido.', 422); filter.role = query.role; }
      if (query.active !== undefined) { if (!['true', 'false'].includes(query.active)) throw new AppError('El filtro active no es válido.', 422); filter.active = query.active === 'true'; }
      if (query.search || query.q) { const q = safeSearch(query.search ?? query.q); filter.$or = ['firstName', 'lastName', 'email'].map((key) => ({ [key]: { $regex: q, $options: 'i' } })); }
      const sorts = { createdAt: 'createdAt', firstName: 'firstName', lastName: 'lastName', email: 'email', role: 'role' };
      const requestedSort = query.sortBy ?? query.sort;
      const sortKey = sorts[requestedSort] || 'createdAt';
      if (requestedSort && !sorts[requestedSort]) throw new AppError('El orden solicitado no es válido.', 422);
      const order = query.sortOrder ?? query.order ?? 'desc'; if (!['asc', 'desc'].includes(order)) throw new AppError('El orden solicitado no es válido.', 422);
      const sort = { [sortKey]: order === 'asc' ? 1 : -1, _id: 1 };
      const [rows, total] = await Promise.all([UserModel.find(filter).sort(sort).skip(skip).limit(limit), UserModel.countDocuments(filter)]);
      return { rows: rows.map(serializeUser), page, limit, total };
    },
    async get(id) { validObjectIdOrThrow(id); const user = await UserModel.findById(id); if (!user) throw new AppError('Usuario no encontrado.', 404); return serializeUser(user); },
    async create(input) {
      const email = input.email.trim().toLowerCase();
      if (await UserModel.findOne({ email })) throw new AppError('Ya existe un usuario con ese correo.', 409);
      try { const user = await UserModel.create({ ...input, email, password: await passwordHasher(input.password, Number(process.env.BCRYPT_ROUNDS ?? 12)), role: input.role ?? ROLES.CLIENT, active: true }); return serializeUser(user); }
      catch (error) { duplicate(error); }
    },
    async update(id, input, actorId, actorRole) {
      validObjectIdOrThrow(id);
      const patch = updatesFrom(input, [...fields, 'role', 'active']);
      try {
        const guarded = patch.role !== undefined || patch.active !== undefined;
        const write = async (session) => {
          const beforeQuery = UserModel.findById(id);
          const before = await (session ? beforeQuery.session(session) : beforeQuery);
          if (!before) throw new AppError('Usuario no encontrado.', 404);
          if (before.role === ROLES.ADMIN && before.active && (patch.role && patch.role !== ROLES.ADMIN || patch.active === false)) {
            const countQuery = UserModel.countDocuments({ role: ROLES.ADMIN, active: true });
            const activeAdminCount = await (session ? countQuery.session(session) : countQuery);
            if (activeAdminCount <= 1) throw new AppError('Debe permanecer al menos un administrador activo.', 409);
          }
          const user = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true, ...(session ? { session } : {}) });
          if (session && (patch.role !== undefined || patch.active !== undefined)) await recordTransactionalAudit(session, { actorId, actorRole, action: patch.role !== undefined ? 'ROLE_CHANGE' : patch.active ? 'ACTIVATE' : 'DEACTIVATE', resourceType: 'USER', resourceId: user._id, description: 'Rol o estado de usuario modificado.', before, after: user });
          return serializeUser(user);
        };
        return guarded ? await withTransaction('active-admin-integrity', write) : await write();
      }
      catch (error) { duplicate(error); }
    },
    async changeRole(id, role, actorId, actorRole) { return this.update(id, { role }, actorId, actorRole); },
    async changeStatus(id, active, actorId, actorRole) { return this.update(id, { active }, actorId, actorRole); },
  };
}
export const usersService = createUsersService();
