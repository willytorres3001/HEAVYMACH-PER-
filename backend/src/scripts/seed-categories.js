import 'dotenv/config';
import mongoose from 'mongoose';
import Category from '../models/Category.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { makeSlug } from '../services/categories.service.js';

const names = ['Excavadoras', 'Cargadores frontales', 'Retroexcavadoras', 'Bulldozers', 'Motoniveladoras', 'Rodillos compactadores', 'Grúas', 'Minicargadores'];

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI es obligatoria.');
  await connectDatabase(process.env.MONGODB_URI);
  let created = 0;
  for (const name of names) {
    const slug = makeSlug(name);
    if (await Category.exists({ slug })) continue;
    await Category.create({ name, slug, description: name, active: true });
    created += 1;
  }
  console.info(`Seed terminado: ${created} categorías nuevas.`);
} catch (error) {
  console.error(`No se pudo inicializar categorías: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
