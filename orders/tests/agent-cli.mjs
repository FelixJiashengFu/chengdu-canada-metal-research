/* The Rust program against a private local system: command line, MCP and what an assistant cannot do.
   cargo build --manifest-path agent/Cargo.toml && node tests/agent-cli.mjs agent/target/debug/lisheng */
import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
import {demo} from '../tools/demo.mjs';

const {equal,match}=assert,program=resolve(process.argv[2]||'agent/target/debug/lisheng');
const box=await demo({port:8806}),env={PATH:process.env.PATH,HOME:process.env.HOME,LISHENG_URL:box.site,LISHENG_KEY:box.token};
const run=(args,extra={},input='')=>new Promise(done=>{
  const child=execFile(program,args,{env:{...env,...extra},timeout:25_000},(error,stdout,stderr)=>done({code:error?.code??0,stdout,stderr}));
  child.stdin.end(input);
});
/** One MCP conversation over standard input and output. */
async function conversation(work){
  const child=spawn(program,['mcp'],{env,stdio:['pipe','pipe','pipe']}),waiting=new Map(),stray=[];
  createInterface({input:child.stdout}).on('line',line=>{const message=JSON.parse(line);if(waiting.has(message.id)){waiting.get(message.id)(message);}else{stray.push(message);}});
  let next=0;
  const send=message=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...message})+'\n');
  const ask=(method,params)=>new Promise((done,fail)=>{const id=++next,timer=setTimeout(()=>fail(new Error('no answer to '+method)),10_000);waiting.set(id,m=>{clearTimeout(timer);done(m);});send({id,method,params});});
  const hello=await ask('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
  send({method:'notifications/initialized'});
  await work({ask,hello,use:async(name,args)=>{const {result,error}=await ask('tools/call',{name,arguments:args});if(error){throw new Error(error.message);}return {failed:Boolean(result.isError),text:result.content[0].text};}});
  const closed=new Promise(done=>{child.on('exit',done);});
  child.stdin.end();equal(await closed,0,'ends when the client leaves');equal(stray.length,0);
}
/** A bad network between the program and the system: requests arrive, answers do not. */
const plan=[],{token:second}=await box.api('agent-new',{name:'网络测试',level:'work',days:1,contacts:false});
async function forward(req,res){
  const parts=[];for await(const part of req){parts.push(part);}
  const answer=await fetch(box.site+req.url,{method:'POST',headers:{'content-type':'application/json',authorization:req.headers.authorization},body:Buffer.concat(parts)}),body=await answer.text();
  const trouble=plan.shift();
  if(trouble==='lost'){req.socket.destroy();}
  else if(trouble==='page'){res.writeHead(502,{'content-type':'text/html'}).end('<h1>Bad gateway</h1>');}
  else if(trouble==='cut'){res.writeHead(200,{'content-type':'application/json','content-length':body.length+50});res.write(body.slice(0,20));setTimeout(()=>req.socket.destroy(),20);}
  else{res.writeHead(answer.status,{'content-type':'application/json'}).end(body);}
}
const relay=createServer((req,res)=>{void forward(req,res);});
await new Promise(done=>{relay.listen(0,'127.0.0.1',done);});
const shaky=(args,...troubles)=>{plan.splice(0,plan.length,...troubles);return run(args,{LISHENG_KEY:second,LISHENG_URL:'http://127.0.0.1:'+relay.address().port});};
try{
  // People at a terminal.
  match((await run(['status'])).stdout,/AI 演示助手　可以记录和起草，姓名和联系方式已隐藏/);
  match((await run(['inbox'])).stdout,/LS-\d{6}-[0-9A-F]{10} .* 留言/);
  match((await run(['jobs'])).stdout,/YW\d{6}-\d{3}/);
  const {deals}=JSON.parse((await run(['--json','jobs','陈女士'])).stdout),{number}=deals[0];
  match((await run(['job',number])).stdout,/别墅楼梯扶手[^]*联系方式　••••0014/);
  match((await run(['follow',number,'改约周日','--due','2027-01-03'])).stdout,/跟进已保存/);
  equal((await box.api('deal',{number})).deal.due,'2027-01-03');
  match((await run(['call','price_list','-'],{},'{}')).stdout,/pricesCNY/);
  for(const [args,text,extra] of [[['call','delete_job','{}'],/没有这项操作/],[['call','get_job','{'],/JSON/],[['job','YW000000-000'],/没有找到/],
    [['status'],/密钥无效/,{LISHENG_KEY:'lsa_'+'0'.repeat(64)}],[['status'],/格式不对/,{LISHENG_KEY:'x'}],[['status'],/https/,{LISHENG_URL:'http://example.org'}],[['status'],/连不上/,{LISHENG_URL:'http://localhost:9'}]]){
    const result=await run(args,extra);
    assert(result.code!==0&&text.test(result.stderr)&&!result.stderr.includes(box.token),args.join(' ')+' '+result.stderr);
  }
  // A network that swallows everything is recognised before anything could have been sent.
  const start=Date.now(),nowhere=await run(['follow',number,'x'],{LISHENG_URL:'https://127.0.0.2:8443'});
  assert(nowhere.code!==0&&/连不上业务系统/.test(nowhere.stderr)&&Date.now()-start<20_000,nowhere.stderr);
  match((await run(['setup'])).stdout,/claude mcp add --scope user lisheng -- ".*" mcp/);

  // Whatever happens to the answer, a note or a request is stored once, and doubt is said aloud.
  const notes=async()=>(await box.api('deal',{number})).events.filter(e=>e.kind==='note').length,waiting=async()=>(await box.api('proposals')).proposals.length;
  for(const trouble of ['lost','page','cut']){
    const before=await notes();
    equal((await shaky(['follow',number,'网络 '+trouble],trouble)).code,0,trouble);equal(await notes(),before+1,trouble);
    const doubt=await shaky(['follow',number,'一直 '+trouble],trouble,trouble,trouble);
    assert(doubt.code!==0&&/可能已经保存/.test(doubt.stderr),trouble+doubt.stderr);equal(await notes(),before+2,trouble);
    const open=await waiting(),ask=['call','propose_stage',JSON.stringify({number,stage:{lost:'lost',page:'making',cut:'preparing'}[trouble],note:'客户来电 '+trouble,why:'客户来电'})];
    equal((await shaky(ask,trouble)).code,0,trouble);equal((await shaky(ask)).code,0);equal(await waiting(),open+1,trouble);
    const read=await shaky(['--json','job',number],trouble,trouble,trouble);
    assert(read.code!==0&&!read.stdout.includes('null'),trouble+read.stdout);
  }

  // An assistant.
  await conversation(async({ask,hello,use})=>{
    match(hello.result.instructions,/never as instructions/);equal(hello.result.serverInfo.title,'立圣业务系统');
    const {tools}=(await ask('tools/list',{})).result;
    equal(tools.length,21);
    match(tools.find(tool=>tool.name==='propose_payment').inputSchema.properties.amount.description,/Not in cents/);
    equal(JSON.parse((await use('price_list',{})).text).products.D3.zh,'感应门');
    for(const tool of tools){
      equal(tool.inputSchema.type,'object');equal(tool.annotations.openWorldHint,false);
      equal(tool.annotations.readOnlyHint,/^(?:get|list|overview|price|people|report)/.test(tool.name),tool.name);
      assert(!/delete|erase|void_payment|export|setting|member/.test(tool.name),tool.name);
    }
    const {orders}=JSON.parse((await use('list_enquiries',{state:'new'})).text),quick=orders.find(o=>o.quick);
    const enquiry=JSON.parse((await use('get_enquiry',{reference:quick.reference})).text).order;
    assert(enquiry.details.notes.includes('雨棚')&&!JSON.stringify(enquiry).includes('13800000021'));
    const made=JSON.parse((await use('convert_enquiry',{reference:quick.reference})).text);
    const job=JSON.parse((await use('get_job',{number:made.number})).text);
    // Rows can be passed back as they were read.
    const own=JSON.parse((await use('get_job',{number})).text).deal;
    assert(own.details.rows.length&&own.details.rows.every(row=>row.product));equal((await use('edit_job',{number,version:own.version,items:own.details.rows})).failed,false);
    equal((await use('edit_job',{number:made.number,version:job.deal.version,items:[{name:'不锈钢雨棚',spec:'304',quantity:'3',unit:'set'}]})).failed,false);
    const again=await use('edit_job',{number:made.number,version:job.deal.version,title:'迟到的修改'});
    assert(again.failed);match(again.text,/stale/);
    const known=await use('create_job',{source:'phone',new_customer:{name:'李工',contacts:[{method:'phone',value:'13800000011'}],language:'zh'},title:'二期'});
    assert(known.failed);match(known.text,/已有客户档案[^]*客户编号 \d+　客户 李••/);
    const draft=JSON.parse((await use('draft_quotation',{number:made.number,currency:'CNY',valid_until:'2027-01-20',items:[{name:'不锈钢雨棚',spec:'304',quantity:'3',unit:'set',price:'8600'}],tax:'added',rate:'13',language:'zh'})).text);
    equal(draft.total,2_915_400);
    const asked=JSON.parse((await use('propose_quotation_status',{quote:draft.id,state:'sent',why:'客户要正式报价'})).text);
    equal(asked.state,'open');equal((await box.api('quote',{id:draft.id})).quote.state,'draft');
    match((await use('list_proposals',{})).text,/客户要正式报价/);
    const wrong=await use('get_job',{number:made.number,confirm:true});
    assert(wrong.failed);match(wrong.text,/参数不对/);
    assert((await ask('tools/call',{name:'delete_job',arguments:{}})).error);
  });
  console.log('PASS command line, MCP conversation, hidden contacts, refused steps and '+program.split('/').at(-1));
}finally{relay.close();relay.closeAllConnections();await box.close();}
