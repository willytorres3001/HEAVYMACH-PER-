import multer from 'multer';
import AppError from '../utils/AppError.js';
const allowed=new Set(['image/jpeg','image/png','image/webp']);
const mb=Number(process.env.UPLOAD_MAX_SIZE_MB||5);const maxSize=Number.isFinite(mb)&&mb>=1&&mb<=10?mb*1024*1024:5*1024*1024;
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:maxSize,files:1,fields:0,parts:1},fileFilter(_req,file,cb){if(!allowed.has(file.mimetype))return cb(new AppError('Solo se permiten imágenes JPEG, PNG o WebP.',422));return cb(null,true);}}).single('image');
export function receiveImage(req,res,next){upload(req,res,(error)=>{if(!error)return next();if(error instanceof multer.MulterError){const status=error.code==='LIMIT_FILE_SIZE'?413:422;return next(new AppError(error.code==='LIMIT_FILE_SIZE'?'La imagen supera el tamaño máximo permitido.':'La petición debe incluir un único archivo en el campo image.',status));}return next(error);});}
