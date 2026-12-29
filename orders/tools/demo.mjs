// A private copy of the console on this computer, filled with invented records.
// Nothing here reaches the live database, WeChat or the internet. Data disappears on exit.
//   npm run demo        then open the printed address
import {createServer} from 'node:http';
import {channel,example,ownerCode,setup,ticket} from '../tests/harness.mjs';

export async function demo({port=8799,seed=true}={}){
  // Let test runs reserve an ephemeral port before starting the local Worker.
  // A busy demo port must not leave an orphaned database runtime behind.
  const server=createServer();
  await new Promise((resolve,reject)=>{server.once('error',reject).listen(port,'127.0.0.1',resolve);});
  const site='http://localhost:'+server.address().port;
  let box,token=null;
  const close=async()=>{server.close();server.closeAllConnections();await box?.mf.dispose();};
  try{
    box=await setup(undefined,{bindings:{INBOX_ORIGIN:site}});
    const {api,db,settings}=box;
    await api('activate',{ticket,code:ownerCode});
    await api('member-save',{id:1,name:'付经理（演示）'});
    if(seed){await fill(api,db,settings);token=await assist(api,box.agent);}
  }catch(error){
    await close();throw error;
  }
  async function relay(request,response){
    const chunks=[];
    for await(const chunk of request){chunks.push(chunk);}
    const reply=await box.mf.dispatchFetch(site+request.url,{method:request.method,headers:request.headers,redirect:'manual',body:chunks.length?Buffer.concat(chunks):undefined});
    const headers=Object.fromEntries(reply.headers);
    delete headers['content-encoding'];delete headers['content-length'];
    response.writeHead(reply.status,headers);response.end(Buffer.from(await reply.arrayBuffer()));
  }
  server.on('request',(request,response)=>{relay(request,response).catch(()=>response.destroy());});
  return {...box,site,code:ownerCode,token,close};
}
const day=offset=>new Date(Date.now()+28_800_000+offset*86_400_000).toISOString().slice(0,10);
export async function fill(api,db,settings){
  await api('pair',channel);
  await api('confirm',{code:settings.messages.at(-1).code});
  const staff=await api('invite',{name:'小陈（演示）'});
  await api('settings-save',{settings:{rate:'13',validDays:15,leadTime:'图纸确认后 25 天',payment:'预付 30%，发货前付 50%，验收后付清',terms:'以双方确认的图纸为准。报价不含现场土建修补。',english:{leadTime:'25 days after drawings are approved',payment:'30% deposit, 50% before shipping, balance after acceptance',terms:'Approved drawings prevail. Site civil works are not included.'},reminder:false,prices:{R1:'680',R13:'420',D3:'12800',C2:'186'}}});
  const inquiries=[['示例客户甲','13800000001','示例大厦大堂','成都高新区',[['R1','38','立柱 304 拉丝，12 mm 夹胶','m'],['R4','6','门套厚 1.5 mm','set']]],
    ['Sample Buyer','+1 416 555 0101','Sample Station canopy','Toronto',[['R5','2','See drawing A-101','set']]],['示例客户乙','13800000002','示例商场中庭','成都锦江区',[['R1','120','','m']]]];
  for(const [i,[name,contact,project,location,rows]] of inquiries.entries()){
    // The first one came in under the earlier privacy notice.
    await api('inquiries',{...example(),policy:i?'rfq-2':'rfq-1',name,contact,method:'phone',project,location,delivery:day(45),notes:'演示数据',rows:rows.map(([id,quantity,spec,unit])=>({id,quantity,spec,unit}))});
  }
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  await api('inquiries/quick',{requestId:crypto.randomUUID(),token:'local-challenge',website:'',consent:true,policy:'quick-2',language:'zh',name:'示例客户戊',email:'sample@example.org',phone:'13800000021',
    notes:'想做一批不锈钢雨棚，附图供参考。\n请先估个价，下周可以量尺。',attachment:{type:'image/png',data:png}});
  const jobs=[
    ['示例装饰公司','李工','13800000011','一层大堂感应门','D3','2','净宽 1800，断电可手推','set','12800','making',.3,2],
    ['示例物业公司','周主任','13800000012','地下车库栏杆','R13','260','管径 50，壁厚 1.5','m','420','done',1,null],
    ['示例设计院','何老师','13800000013','展厅钣金包柱','C2','96','1.2 mm 不锈钢，拉丝','m²','186','quoted',0,0],
    ['','陈女士','13800000014','别墅楼梯扶手','R14','18','','m','','following',0,-2],
    ['Sample Builders Ltd.','Alex Sample','+1 416 555 0102','Lobby glass railing','R1','64','Tempered laminated, 12 mm','m','680','shipping',.8,5],
    ['示例酒店','王经理','13800000015','宴会厅折叠门','D4','4','','set','','lost',0,null]
  ];
  for(const [i,[company,name,phone,title,id,quantity,spec,unit,price,stage,share,due]] of jobs.entries()){
    const rows=[{id,name:'',quantity,spec,unit}],english=/^[A-Z]/.test(name),currency=english?'CAD':'CNY';
    const {number}=await api('deal-new',{requestId:crypto.randomUUID(),source:['wechat','phone','referral','visit','other','wechat'][i],assignee:i%2?staff.id:1,due:due===null?'':day(due),
      newCustomer:{name,company,contacts:[{method:'phone',value:phone}],address:'',notes:'',language:english?'en':'zh'},details:{title,location:english?'Toronto':'成都',delivery:day(40),notes:'',rows}});
    await api('deal-follow',{number,requestId:crypto.randomUUID(),note:['已量尺，等客户定门机品牌。','现场安装完成，资料已交。','报价已发微信，周五回访。','客户想看 304 和 316 的样品。','Shipping to the west gate, call ahead.','预算超出，先不做。'][i],due:due===null?'':day(due),assignee:i%2?staff.id:1});
    if(price){
      const q=await api('quote-save',{number,requestId:crypto.randomUUID(),currency,validUntil:day(15),details:{rows:[{...rows[0],price},{id:'',name:english?'Delivery and installation':'运输与安装',spec:'',quantity:'1',unit:'job',price:'3000'}],discount:i===1?'1200':'',freight:'',tax:'added',rate:'13',language:english?'both':'zh',leadTime:english?'图纸确认后 25 天 / 25 days after drawings are approved':'图纸确认后 25 天',payment:'预付 30%，发货前付 50%，验收后付清'+(english?'\n30% deposit, 50% before shipping, balance after acceptance':''),terms:'以双方确认的图纸为准。'+(english?'\nApproved drawings prevail.':'')}});
      await api('quote-move',{id:q.id,version:1,state:'sent'});
      if(share){
        await api('quote-move',{id:q.id,version:2,state:'accepted'});
        await api('payment-add',{number,amount:(Math.round(q.total*share)/100).toFixed(2),date:day(-i),method:'对公转账',note:'演示',requestId:crypto.randomUUID()});
        await api('deal-move',{number,stage});
      }
      // Spread the invented sales over earlier months so the report has something to show.
      await db.prepare('UPDATE quote SET decided=decided-? WHERE id=? AND decided IS NOT NULL').bind(i*33*86_400,q.id).run();
      await db.prepare('UPDATE payment SET paid_on=? WHERE deal=(SELECT deal FROM quote WHERE id=?)').bind(day(-i*31),q.id).run();
    }else if(stage==='lost'){await api('deal-move',{number,stage,reason:'预算超出'});}
  }
}
/** An assistant at work: a note, a draft and two requests that wait for a person. */
async function assist(api,agent){
  const {token}=await api('agent-new',{name:'演示助手',level:'work',days:30,contacts:false});
  const {deals}=await agent(token,'deals',{stage:'following'}),{deals:[glass]}=await agent(token,'deals',{q:'Lobby glass'});
  const number=deals.at(-1).number;
  await agent(token,'deal-follow',{number,requestId:crypto.randomUUID(),note:'客户说周六下午可以量尺。'});
  const draft=await agent(token,'quote-draft',{number,requestId:crypto.randomUUID(),currency:'CNY',validUntil:day(15),details:{rows:[{id:'R14',name:'',spec:'304 拉丝，圆管 50',quantity:'18',unit:'m',price:'520'}],discount:'',freight:'',tax:'added',rate:'13',language:'zh',leadTime:'图纸确认后 25 天',payment:'预付 30%',terms:''}});
  await agent(token,'propose',{action:'quote-move',quote:draft.id,state:'sent',why:'客户在电话里要正式报价，单价按您昨天说的 520 元。'});
  await agent(token,'propose',{action:'payment-add',number:glass.number,kind:'in',amount:'5000',date:day(0),method:'电汇',why:'客户发来第二笔汇款回单。'});
  return token;
}
if(import.meta.main){
  const {site,code,token}=await demo();
  console.log('演示系统 '+site+'/admin/\n演示登录码 '+code.match(/.{5}/g).join('-')+'\n演示 AI 密钥 '+token+'\n按 Ctrl+C 结束，演示数据随即清除。');
}
