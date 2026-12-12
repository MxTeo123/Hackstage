import {db,one,all,run} from './db.js'
import QRCode from 'qrcode'
import cookieParser from 'cookie-parser'
import {randomUUID} from 'node:crypto'
import {pollResults} from './stats.js'
export function installPitch(app,api,base){
db.exec('CREATE TABLE IF NOT EXISTS audience(browser TEXT PRIMARY KEY, visits INTEGER, uid TEXT, first_seen INTEGER)')
app.get('/vote',cookieParser(),(req,res)=>{
 if(req.method!=='GET')return res.sendStatus(204)
 const b=/^[a-f0-9-]{36}$/.test(req.cookies.pitch)?req.cookies.pitch:randomUUID()
 run('INSERT INTO audience VALUES(?,1,NULL,?) ON CONFLICT(browser) DO UPDATE SET visits=visits+1',b,Date.now())
 res.set('Cache-Control','no-store').cookie('pitch',b,{httpOnly:true,sameSite:'lax',maxAge:86400000}).redirect('/j/HACK')
})
api.use((req,res,next)=>{
 const b=req.cookies.pitch
 if(b&&req.user&&!req.user.is_seed)run('UPDATE audience SET uid=? WHERE browser=? AND uid IS NULL',req.user.id,b)
 next()
})
app.get('/live',(_,res)=>res.sendFile('panel.html',{root:new URL('../pitch/',import.meta.url).pathname}))
app.get('/live/qr',async(req,res)=>res.type('png').set('Cache-Control','no-store').send(await QRCode.toBuffer(base(req)+'/vote',{width:900})))
app.get('/live/data',(req,res)=>{
 const qs=pollResults('room').slice(0,2)
 const active='select distinct uid from audience join users on users.id=uid where users.is_seed=0'
 const tally=one('select count(*) browsers,coalesce(sum(visits),0) visits from audience')
 const votes=all('select question_id q,option_id o,count(*) n from answers where user_id in ('+active+') group by question_id,option_id')
 for(const q of qs){
  for(const o of q.options){o.n=votes.find(v=>v.q===q.id&&v.o===o.id)?.n||0;delete o.share}
  q.total=q.options.reduce((n,o)=>n+o.n,0)
 }
 const complete=qs.length===2?one('select count(*) n from (select user_id from answers where user_id in ('+active+') and question_id in (?,?) group by user_id having count(*)=2)',qs[0].id,qs[1].id).n:0
 const sales=one("select coalesce(sum(qty),0) tickets, coalesce(sum(total),0) revenue from tickets where status='paid' and user_id in ("+active+")")
 res.set('Cache-Control','no-store').json({...tally,...sales,complete,qs,url:base(req)+'/vote'})
})
}
