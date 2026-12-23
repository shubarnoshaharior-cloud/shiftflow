import page from './page.js';
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
const err=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const text=(v,max=80)=>typeof v==='string'&&v.trim().length<=max&&v.trim().length>0?v.trim():err('Enter a valid name or role.');
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max?v:err('Number outside permitted range.');
const isoDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v?v:err('Invalid date.');
const minutes=v=>{if(typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))err('Invalid time.');return Number(v.slice(0,2))*60+Number(v.slice(3))};
const uuid=()=>crypto.randomUUID();
export default {async fetch(request,env){
 const url=new URL(request.url),path=url.pathname,method=request.method;
 if(path==='/')return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
 if(!path.startsWith('/api/'))return new Response('Not found',{status:404});
 const owner=request.headers.get('oai-authenticated-user-id');if(!owner)return response({error:'Sign in to continue.'},401);
 if(!env.DB)return response({error:'Database not available.'},503);
 if(method!=='GET'&&request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return response({error:'Invalid origin.'},403);
 const db=env.DB,one=(sql,...args)=>db.prepare(sql).bind(...args).first(),all=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results,run=(sql,...args)=>db.prepare(sql).bind(...args).run();
 const employee=async id=>{const e=await one('SELECT * FROM employees WHERE owner=? AND id=?',owner,id);if(!e)err('Employee not found.',404);return e};
 try{
  if(path==='/api/state'&&method==='GET'){
   const [employees,shifts,attendance]=await Promise.all([all('SELECT id,name,role,rate,active FROM employees WHERE owner=? ORDER BY created',owner),all('SELECT id,employee_id,day,start_time,end_time,break_minutes FROM shifts WHERE owner=? ORDER BY day,start_time',owner),all('SELECT id,employee_id,clock_in,clock_out,break_minutes,rate FROM attendance WHERE owner=? ORDER BY clock_in DESC',owner)]);
   return response({employees,shifts,attendance});
  }
  if(method!=='POST')return response({error:'Not found'},404);
  let b;try{b=await request.json()}catch{err('Invalid request.')}
  if(path==='/api/employees'){
   const name=text(b.name),role=text(b.role),rate=integer(b.rate,0,100000);
   if(b.id){await employee(b.id);await run('UPDATE employees SET name=?,role=?,rate=? WHERE id=? AND owner=?',name,role,rate,b.id,owner)}
   else await run('INSERT INTO employees (id,owner,name,role,rate,created) VALUES (?,?,?,?,?,?)',uuid(),owner,name,role,rate,new Date().toISOString());
  }else if(path==='/api/employees/archive'){
   const e=await employee(b.id);if(e.active&&await one('SELECT id FROM attendance WHERE owner=? AND employee_id=? AND clock_out IS NULL',owner,e.id))err('Clock out before archiving.');
   await run('UPDATE employees SET active=? WHERE id=? AND owner=?',e.active?0:1,e.id,owner);
  }else if(path==='/api/shifts'){
   const e=await employee(b.employee_id);if(!e.active)err('Employee is archived.');
   const day=isoDay(b.day),start=minutes(b.start_time),end=minutes(b.end_time);if(end<=start)err('End must follow start. Overnight shifts are not supported.');
   const br=integer(b.break_minutes,0,end-start-1);
   if(await one('SELECT id FROM shifts WHERE owner=? AND employee_id=? AND day=? AND start_time<? AND end_time>? AND id<>?',owner,e.id,day,b.end_time,b.start_time,b.id||''))err('This overlaps an existing shift.',409);
   if(b.id){if(!await one('SELECT id FROM shifts WHERE owner=? AND id=?',owner,b.id))err('Shift not found.',404);await run('UPDATE shifts SET employee_id=?,day=?,start_time=?,end_time=?,break_minutes=? WHERE id=? AND owner=?',e.id,day,b.start_time,b.end_time,br,b.id,owner)}
   else await run('INSERT INTO shifts VALUES (?,?,?,?,?,?,?)',uuid(),owner,e.id,day,b.start_time,b.end_time,br);
  }else if(path==='/api/shifts/delete'){
   await run('DELETE FROM shifts WHERE id=? AND owner=?',b.id,owner);
  }else if(path==='/api/clock'){
   const e=await employee(b.employee_id);if(!e.active)err('Employee is archived.');const now=new Date().toISOString();
   const clock=await one('SELECT * FROM attendance WHERE owner=? AND employee_id=? AND clock_out IS NULL',owner,e.id);
   if(b.action==='in'){if(clock)err('Already clocked in.',409);await run('INSERT INTO attendance (id,owner,employee_id,clock_in,rate) VALUES (?,?,?,?,?)',uuid(),owner,e.id,now,e.rate)}
   else if(b.action==='out'){if(!clock)err('No open attendance record.',409);const elapsed=Math.floor((Date.parse(now)-Date.parse(clock.clock_in))/60000);const br=integer(b.break_minutes??0,0,Math.max(0,elapsed));await run('UPDATE attendance SET clock_out=?,break_minutes=? WHERE owner=? AND id=? AND clock_out IS NULL',now,br,owner,clock.id)}
   else err('Unknown clock action.');
  }else if(path==='/api/attendance/edit'){
    const row=await one('SELECT id FROM attendance WHERE id=? AND owner=? AND clock_out IS NOT NULL',b.id,owner);if(!row)err('Completed record not found.',404);
    const begin=Date.parse(b.clock_in),end=Date.parse(b.clock_out);if(!Number.isFinite(begin)||!Number.isFinite(end)||end<=begin||end>Date.now()||end-begin>86400000)err('Enter valid times within one 24-hour period.');
    const br=integer(b.break_minutes,0,Math.floor((end-begin)/60000));await run('UPDATE attendance SET clock_in=?,clock_out=?,break_minutes=? WHERE id=? AND owner=?',new Date(begin).toISOString(),new Date(end).toISOString(),br,b.id,owner);
  }else return response({error:'Not found'},404);
  return response({ok:true});
 }catch(e){return response({error:e.status?e.message:'Database request failed. Please try again.'},e.status||500)}
}};
