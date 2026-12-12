import {spawn} from "node:child_process"
import assert from "node:assert/strict"
const server=spawn(process.execPath,['server/index.js'],{env:{...process.env,PITCH:'1',DB_FILE:':memory:',PORT:'15481',OPENAI_API_KEY:''}})
const base='http://localhost:15481'
let cookies={}
async function req(path,data){
const r=await fetch(base+path,{headers:{cookie:Object.values(cookies).join('; '),'X-Crew':'1','content-type':'application/json'},method:data?'POST':'GET',body:JSON.stringify(data),redirect:'manual'})
for(const c of r.headers.getSetCookie())cookies[c.split('=')[0]]=c.split(';')[0]
if(path==='/vote'){assert.equal(r.headers.get('location'),'/j/HACK');return}
assert.ok(r.ok,path+' '+r.status);return r.json()
}
try{
await new Promise(r=>server.stdout.once('data',r))
await req('/vote');await req('/vote')
await req('/api/join',{code:'HACK'})
let d=await req('/live/data')
for(const q of d.qs)await req('/api/answer',{question_id:q.id,option_id:q.options[0].id})
d=await req('/live/data')
assert.deepEqual([d.visits,d.browsers,d.complete,...d.qs.map(q=>q.total)],[2,1,1,1,1])
console.log('PASS QR and polls')
}finally{server.kill()}
