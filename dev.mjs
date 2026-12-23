import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync} from 'node:fs';
import worker from './dist/server/index.js';
const file='shiftflow-local.sqlite', fresh=!existsSync(file), sql=new DatabaseSync(file);
if(fresh)sql.exec(readFileSync('0000_initial.sql','utf8'));
const DB={prepare(query){const stmt=sql.prepare(query);return {bind(...values){return {first:async()=>stmt.get(...values),all:async()=>({results:stmt.all(...values)}),run:async()=>stmt.run(...values)}}}}};
createServer(async(req,res)=>{
 try{const chunks=[];for await(const chunk of req)chunks.push(chunk);
 const origin='http://127.0.0.1:8787';
 if(req.headers.origin&&req.headers.origin!==origin){res.writeHead(403);res.end('Invalid origin');return}
 const headers=new Headers(req.headers);headers.set('oai-authenticated-user-id','local-demo');
 const request=new Request(origin+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
 const result=await worker.fetch(request,{DB});
 res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Local server error')}
}).listen(8787,'127.0.0.1',()=>console.log('ShiftFlow local demo: http://127.0.0.1:8787 (local-only, no shared authentication)'));
