import { Schema, timestamps, model } from './helpers.js';
const schema = new Schema({ name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 }, slug: { type: String, required: true, trim: true, lowercase: true, match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'El slug no es válido.'] }, description: { type: String, required: true, trim: true, maxlength: 1000 }, image: { type: String, trim: true, maxlength: 2048 }, active: { type: Boolean, default: true } }, timestamps);
schema.index({ slug: 1 }, { unique: true }); schema.index({ active: 1, name: 1 });
export default model('Category', schema, 'categories');
