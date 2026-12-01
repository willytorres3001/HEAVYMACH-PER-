import { Schema, timestamps, model } from './helpers.js';
import { ROLES } from '../constants/roles.js';
const schema = new Schema({
  firstName: { type: String, required: [true, 'El nombre es obligatorio.'], trim: true, minlength: 2, maxlength: 80 }, lastName: { type: String, required: [true, 'El apellido es obligatorio.'], trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: [true, 'El correo es obligatorio.'], trim: true, lowercase: true, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'El correo no es válido.'] }, password: { type: String, required: true, select: false },
  googleSubject: { type: String, minlength: 1, maxlength: 255, select: false, immutable: true },
  phone: { type: String, trim: true, match: [/^\+?[0-9 ()-]{7,20}$/, 'El teléfono no es válido.'] }, role: { type: String, enum: Object.values(ROLES), default: ROLES.CLIENT, required: true }, active: { type: Boolean, default: true },
  companyName: { type: String, trim: true, maxlength: 160 }, documentType: { type: String, enum: ['DNI', 'RUC', 'CE'] }, documentNumber: { type: String, trim: true, maxlength: 20 }, lastLogin: Date, passwordChangedAt: Date, tokenVersion: { type: Number, default: 0, min: 0, select: false },
}, timestamps);
schema.index({ googleSubject: 1 }, { unique: true, sparse: true });
schema.index({ email: 1 }, { unique: true }); schema.index({ role: 1, active: 1 }); schema.index({ createdAt: -1 });
export default model('User', schema, 'users');
