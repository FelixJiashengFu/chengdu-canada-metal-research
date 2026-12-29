// For a lost login code. Prints a one-time link for the owner and the two values to store in Cloudflare.
// Only someone who can edit the Worker's secrets can use the result. Run it on a private computer.
import {createHash,randomBytes} from 'node:crypto';
const site=new URL(process.argv[2]||'https://lisheng-rfq.molastria.workers.dev').origin;
const ticket=randomBytes(32).toString('hex'),expires=Math.floor(Date.now()/1000)+3600;
console.log(`1. 在 Cloudflare 控制台打开 Workers → lisheng-rfq → 设置 → 变量和机密，添加两个「机密」：

   RESET_HASH      ${createHash('sha256').update(ticket).digest('hex')}
   RESET_EXPIRES   ${expires}

2. 一小时内，请负责人本人用自己的浏览器打开下面的链接，保存页面上的新登录码：

   ${site}/admin/#setup=${ticket}

3. 登录成功后，删除上面两个机密。

链接等同于负责人钥匙，只能用一次。不要发到聊天或工单，用完关闭这个窗口。
负责人的旧登录码、已登录设备和指纹绑定会全部失效，客户和业务资料不受影响。`);
