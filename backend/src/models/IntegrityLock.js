import { Schema, model } from './helpers.js';
const schema = new Schema({ _id: { type: String }, version: { type: Number, default: 0 } }, { versionKey: false });
export default model('IntegrityLock', schema, 'integrity_locks');
