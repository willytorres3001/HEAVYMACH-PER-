import * as models from '../models/index.js';
for (const [name, Model] of Object.entries(models)) {
  const refs = Object.entries(Model.schema.paths).filter(([, path]) => path.options.ref).map(([field, path]) => `${field} -> ${path.options.ref}`);
  console.log(`${name}: colección=${Model.collection.name}; campos=${Object.keys(Model.schema.paths).join(', ')}`);
  console.log(`  índices=${JSON.stringify(Model.schema.indexes())}`);
  if (refs.length) console.log(`  referencias=${refs.join('; ')}`);
}
