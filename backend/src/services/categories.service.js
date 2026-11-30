import Category from '../models/Category.js';
import Machine from '../models/Machine.js';
import AppError from '../utils/AppError.js';
import { parsePagination, safeSearch, validObjectIdOrThrow } from '../utils/query.js';
import { serializeCategory } from '../utils/serializers.js';
import { withIntegrityTransaction } from '../utils/integrityTransaction.js';

export function makeSlug(name) { return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
const duplicate = (e) => { if (e?.code === 11000) throw new AppError('Ya existe una categoría con ese nombre o slug.', 409); throw e; };
export function createCategoriesService({ CategoryModel = Category, MachineModel = Machine, withTransaction = withIntegrityTransaction } = {}) {
  return {
    async list(query, { admin = false } = {}) {
      const { page, limit, skip } = parsePagination(query); const filter = admin ? {} : { active: true };
      if (query.search || query.q) filter.name = { $regex: safeSearch(query.search ?? query.q), $options: 'i' };
      if (admin && query.active !== undefined) { if (!['true', 'false'].includes(query.active)) throw new AppError('El filtro active no es válido.', 422); filter.active = query.active === 'true'; }
      const sorts = { name: 'name', slug: 'slug', createdAt: 'createdAt' }; const by = query.sortBy ?? 'name';
      if (!sorts[by]) throw new AppError('El orden solicitado no es válido.', 422); const order = query.sortOrder ?? 'asc';
      if (!['asc', 'desc'].includes(order)) throw new AppError('El orden solicitado no es válido.', 422);
      const [rows, total] = await Promise.all([CategoryModel.find(filter).sort({ [sorts[by]]: order === 'asc' ? 1 : -1, _id: 1 }).skip(skip).limit(limit), CategoryModel.countDocuments(filter)]);
      return { rows: rows.map(serializeCategory), page, limit, total };
    },
    async get(id, { admin = false } = {}) { validObjectIdOrThrow(id); const filter = { _id: id, ...(admin ? {} : { active: true }) }; const row = await CategoryModel.findOne(filter); if (!row) throw new AppError('Categoría no encontrada.', 404); return serializeCategory(row); },
    async create(input) { const slug = makeSlug(input.name); if (!slug) throw new AppError('El nombre no genera un slug válido.', 422); try { const row = await CategoryModel.create({ ...input, slug, active: true }); return serializeCategory(row); } catch (e) { duplicate(e); } },
    async update(id, input) {
      validObjectIdOrThrow(id);
      const patch = { ...input }; if (patch.name) { patch.slug = makeSlug(patch.name); if (!patch.slug) throw new AppError('El nombre no genera un slug válido.', 422); }
      try {
        if (patch.active === false) return await withTransaction('category-machine-integrity', async (session) => {
          const current = await CategoryModel.findById(id).session(session); if (!current) throw new AppError('Categoría no encontrada.', 404);
          if (await MachineModel.exists({ categoryId: id, active: true }).session(session)) throw new AppError('No se puede desactivar una categoría con maquinaria activa.', 409);
          const row = await CategoryModel.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true, session }); return serializeCategory(row);
        });
        const row = await CategoryModel.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }); if (!row) throw new AppError('Categoría no encontrada.', 404); return serializeCategory(row);
      } catch (e) { duplicate(e); }
    },
    async remove(id) { return this.update(id, { active: false }); },
  };
}
export const categoriesService = createCategoriesService();
