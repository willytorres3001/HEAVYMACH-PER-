import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openApiSpec } from '../openapi/spec.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../docs/postman');
const requests=[];
for(const [path,methods] of Object.entries(openApiSpec.paths))for(const [method,operation] of Object.entries(methods)){
 const url='{{base_url}}'+path.replaceAll('{id}','{{resource_id}}');
 const request={method:method.toUpperCase(),header:[],url,description:`${operation.summary} ${method==='get'?'':'[Modifica datos]'}`};
 if(operation.security)request.auth={type:'bearer',bearer:[{key:'token',value:'{{access_token}}',type:'string'}]};
 if(operation.requestBody){request.body=path==='/uploads/images'?{mode:'formdata',formdata:[{key:'image',type:'file',src:''}]}:{mode:'raw',raw:'{}',options:{raw:{language:'json'}}};request.header.push({key:'Content-Type',value:'application/json'});}
 const item={name:`${method.toUpperCase()} ${path}`,request,response:[],event:[{listen:'test',script:{type:'text/javascript',exec:["pm.test('HTTP status is documented', function () { pm.expect(pm.response.code).to.be.within(200, 499); });"]}}]};
 if(path==='/auth/login'&&method==='post')item.event[0].script.exec.push("if (pm.response.code === 200) { const data = pm.response.json().data; pm.environment.set('access_token', data.accessToken); pm.environment.set(data.user.role.toLowerCase() + '_token', data.accessToken); }");
 requests.push(item);
}
requests.push({name:'GET /docs',request:{method:'GET',header:[],url:'{{base_url}}/docs',description:'Swagger UI.'},response:[]},{name:'GET /docs.json',request:{method:'GET',header:[],url:'{{base_url}}/docs.json',description:'Especificación OpenAPI.'},response:[]});
const collection={info:{name:'HeavyMach Perú API',description:'Colección generada desde la especificación OpenAPI del backend. Revisa y usa una base aislada; solicitudes marcadas pueden modificar datos.',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},auth:{type:'bearer',bearer:[{key:'token',value:'{{access_token}}',type:'string'}]},variable:[{key:'base_url',value:'http://localhost:5000/api'},{key:'access_token',value:''},{key:'client_token',value:''},{key:'admin_token',value:''},{key:'staff_token',value:''},{key:'resource_id',value:''},{key:'machine_id',value:''},{key:'category_id',value:''},{key:'quote_id',value:''},{key:'reservation_id',value:''},{key:'maintenance_id',value:''}],item:requests};
const environment={name:'HeavyMach local (sin secretos)',values:Object.entries({base_url:'http://localhost:5000/api',access_token:'',client_token:'',admin_token:'',staff_token:'',resource_id:'',machine_id:'',category_id:'',quote_id:'',reservation_id:'',maintenance_id:''}).map(([key,value])=>({key,value,type:'default',enabled:true})),_postman_variable_scope:'environment',_postman_exported_using:'HeavyMach OpenAPI generator'};
await mkdir(root,{recursive:true});
await writeFile(resolve(root,'HeavyMach-API.postman_collection.json'),JSON.stringify(collection,null,2)+'\n');
await writeFile(resolve(root,'HeavyMach-local.postman_environment.json'),JSON.stringify(environment,null,2)+'\n');
console.info(`Generated ${requests.length} requests from ${Object.values(openApiSpec.paths).reduce((n,p)=>n+Object.keys(p).length,0)} OpenAPI operations.`);
