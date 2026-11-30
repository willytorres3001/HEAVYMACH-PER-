import { Schema, model, objectId } from './helpers.js';
const schema=new Schema({url:{type:String,required:true,trim:true,maxlength:2048},publicId:{type:String,required:true,trim:true,maxlength:255,unique:true},provider:{type:String,enum:['cloudinary'],default:'cloudinary'},format:{type:String,enum:['jpg','jpeg','png','webp'],required:true},bytes:{type:Number,required:true,min:1},width:{type:Number,min:1},height:{type:Number,min:1},uploadedBy:{type:objectId,ref:'User',required:true},status:{type:String,enum:['ACTIVE','DELETING','DELETED'],default:'ACTIVE'},deletedAt:Date}, {timestamps:true,versionKey:false});
schema.index({uploadedBy:1,createdAt:-1}); schema.index({status:1,createdAt:-1});
export default model('MediaAsset',schema,'media_assets');
