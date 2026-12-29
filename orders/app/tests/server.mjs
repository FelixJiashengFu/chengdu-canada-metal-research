// The demo system over HTTPS for the phone tests, plus a few switches the tests can reach:
// moving the emulator, touching its fingerprint sensor, cutting the network. Run by phone.sh.
import {execFile} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:https';
import {promisify} from 'node:util';
import {setup,ownerCode,ticket} from '../../tests/harness.mjs';
import {fill} from '../../tools/demo.mjs';

const [folder]=process.argv.slice(2),port=8799,site='https://localhost:'+port,adb=promisify(execFile);
const box=await setup(undefined,{bindings:{INBOX_ORIGIN:site}}),{api}=box;
await api('activate',{ticket,code:ownerCode});
await api('member-save',{id:1,name:'付经理（演示）'});
await fill(api,box.db,box.settings);
const place={latitude:30.6586,longitude:104.0647};
await api('attendance-site-save',{name:'示例门店',radius:200,active:true,...place});
await api('attendance-site-save',{name:'示例工地',radius:300,active:true,latitude:30.7,longitude:104.2});
const worker=await api('invite',{name:'王师傅（演示）',attendanceOnly:true});

let online=true;
const tools={
  here:()=>adb('adb',['emu','geo','fix',String(place.longitude),String(place.latitude)]),
  away:()=>adb('adb',['emu','geo','fix','104.5','30.9']),
  finger:()=>adb('adb',['emu','finger','touch','1']),
  lift:()=>adb('adb',['emu','finger','remove','1']),
  // What the owner does when someone loses a phone.
  revoke:()=>box.db.prepare('DELETE FROM sessions').run(),
  offline:()=>{online=false;},online:()=>{online=true;}
};
const server=createServer({key:await readFile(folder+'/key.pem'),cert:await readFile(folder+'/cert.pem')},async(request,response)=>{
  const [,test,name]=request.url.split('/');
  if(test==='test'){await tools[name]();response.end('ok');return;}
  if(!online){request.destroy();return;}
  const chunks=[];
  for await(const chunk of request){chunks.push(chunk);}
  const reply=await box.mf.dispatchFetch(site+request.url,{method:request.method,headers:request.headers,redirect:'manual',body:chunks.length?Buffer.concat(chunks):undefined});
  const headers=Object.fromEntries(reply.headers);
  delete headers['content-encoding'];delete headers['content-length'];
  response.writeHead(reply.status,headers);response.end(Buffer.from(await reply.arrayBuffer()));
});
server.listen(port,()=>writeFile(folder+'/ready',ownerCode+' '+worker.ticket));
