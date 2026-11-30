import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Machine from '../models/Machine.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { hashPassword } from '../utils/password.js';
import { solesToCents } from '../utils/money.js';

const demoCategories=[['Excavadoras','excavadoras'],['Retroexcavadoras','retroexcavadoras'],['Cargadores frontales','cargadores-frontales'],['Bulldozers','bulldozers'],['Motoniveladoras','motoniveladoras'],['Rodillos compactadores','rodillos-compactadores'],['Grúas','gruas'],['Minicargadores','minicargadores']];
const brands=['HeavyMach Demo','Andes Demo','Perú Demo','Maqui Demo'];
const locations=['Lima, Perú','Arequipa, Perú','Cusco, Perú','Trujillo, Perú','Piura, Perú','Ica, Perú','Junín, Perú','Tacna, Perú'];
const machines=demoCategories.flatMap(([category,slug],i)=>[1,2].map((n)=>({code:`DEMO-${slug.toUpperCase().replaceAll('-','').slice(0,8)}-${String(n).padStart(2,'0')}`,categorySlug:slug,name:`${category} demostrativa ${n}`,brand:brands[(i+n)%brands.length],model:`HM-${String(i+1).padStart(2,'0')}${n}`,serialNumber:`HM-DEMO-${String(i+1).padStart(2,'0')}-${n}`,year:2021+(i+n)%5,powerHP:90+i*35,operatingWeight:7500+i*4200,hourMeter:500+i*175,dailyRate:650+i*125,location:locations[(i+n)%locations.length],description:'Equipo ficticio de demostración. Tarifa ilustrativa, no constituye precio de mercado.',operationalStatus:'OPERATIONAL',active:true,featured:i<3,images:[]})));
const userDefaults=[['admin.demo@heavymach.test','Admin Demo','ADMIN'],['staff1.demo@heavymach.test','Staff Demo Uno','STAFF'],['staff2.demo@heavymach.test','Staff Demo Dos','STAFF'],['cliente1.demo@heavymach.test','Cliente Demo Uno','CLIENT'],['cliente2.demo@heavymach.test','Cliente Demo Dos','CLIENT'],['cliente3.demo@heavymach.test','Cliente Demo Tres','CLIENT']];
const demoUsers=()=>{if(!process.env.DEMO_USERS_JSON)return [];const value=JSON.parse(process.env.DEMO_USERS_JSON);if(!Array.isArray(value))throw new Error('DEMO_USERS_JSON debe ser un arreglo de credenciales por cuenta.');return value;};
function validateUsers(rows){if(!rows.length)return;if(rows.length!==6)throw new Error('DEMO_USERS_JSON requiere exactamente seis cuentas: un ADMIN, dos STAFF y tres CLIENT.');const expected={ADMIN:1,STAFF:2,CLIENT:3};for(const row of rows){if(!row.email||!row.email.endsWith('.test')||!row.password||typeof row.password!=='string'||row.password.length<8)throw new Error('Cada cuenta requiere correo ficticio .test y contraseña individual de al menos 8 caracteres.');expected[row.role]--;}if(Object.values(expected).some((n)=>n!==0))throw new Error('Roles DEMO_USERS_JSON incorrectos.');if(new Set(rows.map((r)=>r.email.toLowerCase())).size!==6||new Set(rows.map((r)=>r.password)).size!==6)throw new Error('Correos y contraseñas de demostración deben ser únicos.');}
const applying=process.argv.includes('--apply');
let db;
try{
 const users=demoUsers();validateUsers(users);
 if(!applying){console.info(JSON.stringify({mode:'preview-only',willCreate:{users:users.length,categories:demoCategories.length,machines:machines.length},commercialRecords:0,applyCommand:'Set SEED_DEMO_CONFIRM=HEAVYMACH-DEMO-ONLY and provide DEMO_USERS_JSON, then run npm run seed:demo -- --apply.'},null,2));process.exitCode=0;}
 else{
  if(process.env.SEED_DEMO_CONFIRM!=='HEAVYMACH-DEMO-ONLY')throw new Error('Falta confirmación explícita SEED_DEMO_CONFIRM=HEAVYMACH-DEMO-ONLY.');
  if(!process.env.MONGODB_URI)throw new Error('MONGODB_URI es obligatoria.');
  const dbName=new URL(process.env.MONGODB_URI).pathname.replace(/^\//,'').split('?')[0];if(dbName!=='heavymach_db')throw new Error('El URI debe apuntar explícitamente a la base heavymach_db.');
  if(process.env.NODE_ENV==='production'&&process.env.ALLOW_DEMO_SEED_PRODUCTION!=='YES')throw new Error('Seed de demostración bloqueado en producción.');
  await connectDatabase(process.env.MONGODB_URI);db=true;let usersCreated=0,categoriesCreated=0,machinesCreated=0;
  for(const row of users){const email=row.email.trim().toLowerCase();if(await User.exists({email}))continue;await User.create({firstName:row.firstName||row.email.split('@')[0],lastName:row.lastName||'Demo',email,role:row.role,active:true,password:await hashPassword(row.password)});usersCreated++;}
  const bySlug={};for(const [name,slug] of demoCategories){let category=await Category.findOne({slug});if(!category){category=await Category.create({name,slug,description:`Categoría ficticia de demostración: ${name}.`,active:true});categoriesCreated++;}if(category.active)bySlug[slug]=category._id;}
  const admin=await User.findOne({role:'ADMIN',active:true}).select('_id');
  for(const row of machines){if(!bySlug[row.categorySlug]||await Machine.exists({$or:[{code:row.code},{serialNumber:row.serialNumber}]}))continue;const {categorySlug,dailyRate,...fields}=row;await Machine.create({...fields,categoryId:bySlug[categorySlug],dailyRateCents:solesToCents(dailyRate),currency:'PEN',createdBy:admin?._id});machinesCreated++;}
  console.info(JSON.stringify({mode:'applied',usersCreated,categoriesCreated,machinesCreated,commercialRecordsCreated:0},null,2));
 }
}catch(error){console.error(`Seed demo failed: ${error.message}`);process.exitCode=1;}finally{if(db)await disconnectDatabase();if(mongoose.connection.readyState!==0)await mongoose.disconnect();}
