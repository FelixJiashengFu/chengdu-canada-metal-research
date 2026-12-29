// The full enquiry goes to the company's own mailbox. The binding in cloudflare.config.ts allows
// no other recipient, so nothing typed on the website or in the console can redirect it.
import {audit,BEIJING,fail,json,now,openSealed,quota,sql} from './common.mjs';
import {ownerOnly} from './identity.mjs';
import {products,units} from './products.mjs';

const waits=[300,900,3600,21_600,86_400];
const suffixes={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'};
const channels={phone:'电话',wechat:'微信',email:'邮箱'};
const escaped=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const lines=value=>escaped(value).replaceAll('\n','<br>');
const oneLine=value=>String(value).replaceAll(/\s+/g,' ').trim();

/** A mistyped address in Reply-To would make the whole email fail, so only a well-formed one is used. */
const wellFormed=/^(?=.{3,254}$)(?=[^@]{1,64}@)[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

export function compose(order,d,env){
  const link=env.INBOX_ORIGIN+'/admin/#ref='+order.reference,received=new Date((order.received+BEIJING)*1000).toISOString().slice(0,16).replace('T',' ');
  const from={email:env.MAIL_FROM,name:'立圣官网询价'},to=env.MAIL_TO;
  if(!d){
    // The notice this customer saw did not mention email, so the details stay in the system.
    const text='官网收到一份新询价，共 '+order.items+' 项。\n\n单号　'+order.reference+'\n收单时间　'+received+'（北京时间）\n\n这位客户看到的是旧版隐私说明，联系人和清单请登录查看：\n'+link;
    return {from,to,replyTo:to,subject:'新询价 '+order.items+' 项　'+order.reference,text};
  }
  const quick=d.kind==='quick',list='产品清单，共 '+order.items+' 项',file=d.attachment&&{type:d.attachment.type,name:order.reference+'.'+suffixes[d.attachment.type]};
  const facts=[['单号',order.reference],['收单时间',received+'（北京时间）'],['联系人',d.name],[channels[d.method],d.contact],['电话',d.phone],['项目',d.project],
    ['交货地点',d.location],['期望交期',d.delivery],[quick?'询价内容':'其他要求',d.notes],['附件',file&&file.name],['网页语言',d.language==='en'?'英文':'']].filter(([,value])=>value);
  const rows=d.rows.map((row,i)=>[String(i+1),products[row.id]?.[0]||row.id,row.spec||'规格待沟通',(row.quantity||'待定')+' '+(units[row.unit]?.[0]||row.unit)]);
  const direct=d.method==='email'&&wellFormed.test(d.contact);
  const next=direct?'直接回复这封邮件，就会发给客户。':d.method==='email'?'客户留的邮箱格式有误，直接回复到不了客户，请核对后再联系。':'客户留的是'+channels[d.method]+'，请直接联系，不要回复这封邮件。';
  const caution='以上内容由客户在官网填写。里面如有网址'+(file?'或附件':'')+'，请核实后再打开。';
  const cell='padding:8px 10px;border-bottom:1px solid #d5dde6;text-align:left;vertical-align:top';
  return {
    from,to,replyTo:direct?d.contact:to,
    subject:('新询价　'+oneLine(d.project||d.name)).slice(0,80)+'　'+(quick?'留言':order.items+' 项')+'　'+order.reference,
    ...(file?{attachments:[{content:d.attachment.data,filename:file.name,type:file.type,disposition:'attachment'}]}:null),
    text:['官网收到一份新询价。','',...facts.map(([key,value])=>key+'　'+value),'',
      ...(rows.length?[list,...rows.map(([no,name,spec,amount])=>no+'. '+name+'　'+spec+'　'+amount),'']:[]),'打开业务系统　'+link,'',next,caution].join('\n'),
    html:'<!doctype html><html lang="zh-Hans"><body style="margin:0;padding:20px;color:#14283f;font:15px/1.7 -apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif">'+
      '<h1 style="font-size:20px;margin:0 0 12px;color:#062a57">官网收到一份新询价</h1><table style="border-collapse:collapse">'+
      facts.map(([key,value])=>'<tr><td style="padding:4px 16px 4px 0;color:#5a6b7d;white-space:nowrap;vertical-align:top">'+key+'</td><td style="padding:4px 0">'+lines(value)+'</td></tr>').join('')+
      '</table>'+(rows.length?'<h2 style="font-size:16px;margin:22px 0 8px">'+list+'</h2><table style="border-collapse:collapse;width:100%;max-width:760px"><tr>'+
      ['序号','产品','规格','数量'].map(name=>'<th style="'+cell+';background:#eaf0f7">'+name+'</th>').join('')+'</tr>'+
      rows.map(row=>'<tr>'+row.map(value=>'<td style="'+cell+'">'+lines(value)+'</td>').join('')+'</tr>').join('')+'</table>':'')+
      '<p style="margin:22px 0 6px"><a href="'+link+'" style="color:#0b4a92">打开业务系统，转为业务单</a></p><p style="margin:0">'+next+'</p><p style="margin:14px 0 0;color:#5a6b7d;font-size:13px">'+caution+'</p></body></html>'
  };
}
/** Only the kind of failure is kept. Provider messages can repeat addresses. */
function reason(error){
  const code=String(error?.code||error?.message||'');
  return /SUPPRESSED/.test(code)?'mail_suppressed':/RECIPIENT/.test(code)?'mail_recipient':/SENDER|SENDING|SUSPENDED/.test(code)?'mail_sender':'mail_failed';
}
async function mailOne(env,seq){
  const stamp=now();
  // One conditional claim covers the immediate and the scheduled attempt.
  const row=await sql(env.DB,
    "UPDATE rfq SET mail='sending',mail_at=?,mail_tries=mail_tries+1 WHERE seq=? AND mail='waiting' AND mail_at<=? AND test=0 RETURNING reference,items,received,details,consent_version,mail_tries",
    stamp+180,seq,stamp).first();
  if(!row){return;}
  let state='sent',note=null,at=stamp;
  try{
    const details=row.consent_version.endsWith('-1')?null:await openSealed(env,'order:'+row.reference,row.details);
    await env.MAIL.send(compose(row,details,env));
  }catch(error){
    const wait=waits[row.mail_tries-1];
    state=wait?'waiting':'failed';note=reason(error);at=stamp+(wait||0);
    console.error(JSON.stringify({event:'rfq_mail_failed',note,again:Boolean(wait)}));
  }
  await sql(env.DB,"UPDATE rfq SET mail=?,mail_note=?,mail_at=? WHERE seq=? AND mail='sending' AND mail_tries=?",state,note,at,seq,row.mail_tries).run();
}
/** Send one enquiry now, or whatever is due. An interrupted attempt is repeated: twice is better than never. */
export async function deliverMail(env,seq=null){
  if(!env.MAIL){return;}
  if(seq!==null){await mailOne(env,seq);return;}
  const stamp=now();
  await sql(env.DB,"UPDATE rfq SET mail='waiting' WHERE mail='sending' AND mail_at<=?",stamp).run();
  const due=await sql(env.DB,"SELECT seq FROM rfq WHERE mail='waiting' AND mail_at<=? AND test=0 ORDER BY seq LIMIT 3",stamp).all();
  for(const order of due.results){await mailOne(env,order.seq);}
}
export const mailOn="COALESCE((SELECT body FROM setting WHERE name='mail'),'on')='on'";
export async function mailStatus(env,active){
  if(!env.MAIL){return null;}
  if(active===undefined){active=(await sql(env.DB,'SELECT '+mailOn+' AS active').first()).active;}
  return {to:env.MAIL_TO,on:Boolean(active)};
}
export async function switchMail(env,who,body){
  ownerOnly(who);
  if(typeof body.on!=='boolean'){fail(400,'invalid_fields');}
  await env.DB.batch([
    sql(env.DB,"INSERT INTO setting(name,body,updated) VALUES('mail',?,?) ON CONFLICT(name) DO UPDATE SET body=excluded.body,updated=excluded.updated",body.on?'on':'off',now()),
    // Enquiries that were waiting do not arrive in a heap when it is switched on again.
    sql(env.DB,"UPDATE rfq SET mail='off' WHERE mail='waiting' AND ?",Number(!body.on)),
    audit(env,who,body.on?'mail_on':'mail_off')
  ]);
  return json({ok:true});
}
export async function testMail(env,who){
  ownerOnly(who);
  if(!env.MAIL){fail(409,'mail_missing');}
  await quota(env,'mail','owner',3600,6);
  try{
    await env.MAIL.send({from:{email:env.MAIL_FROM,name:'立圣官网询价'},to:env.MAIL_TO,replyTo:env.MAIL_TO,subject:'立圣业务系统　邮件测试',
      text:'这是一封测试邮件。能收到它，说明新的官网询价会自动发到这个邮箱。\n\n如果它在垃圾邮件里，请把发件地址 '+env.MAIL_FROM+' 加入白名单。\n\n'+env.INBOX_ORIGIN+'/admin/'});
  }catch(error){fail(502,reason(error));}
  return json({ok:true});
}
/** Send the email of one enquiry again, for example after a failure or when it was deleted by mistake. */
export async function sendAgain(env,reference){
  const status=await mailStatus(env);
  if(!status){fail(409,'mail_missing');}
  if(!status.on){fail(409,'mail_off');}
  await quota(env,'mail-again','all',600,20);
  const row=await sql(env.DB,"UPDATE rfq SET mail='waiting',mail_at=0,mail_tries=0,mail_note=NULL WHERE reference=? AND mail<>'sending' AND test=0 RETURNING seq",reference).first();
  if(!row){fail(409,'not_retryable');}
  await deliverMail(env,row.seq);
  const after=await sql(env.DB,'SELECT mail,mail_note FROM rfq WHERE seq=?',row.seq).first();
  if(after.mail!=='sent'){fail(502,after.mail_note||'mail_failed');}
  return json({ok:true});
}
