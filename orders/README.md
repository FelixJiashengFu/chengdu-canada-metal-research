[中美加金属研究](../README.md)　/　[官网与询价](../site/README.md#产品选型与询价)　/　业务后台

# 立圣业务系统

**询价 → 业务单 → 报价与确认 → 备料、加工、发货、安装 → 收款与结单**

[登录后台](https://lisheng-rfq.molastria.workers.dev/admin/) · [员工打卡](https://lisheng-rfq.molastria.workers.dev/admin/#/attendance) · [手机指南](APP.md) · [演示](#先在自己电脑上试) · [测试](#检查)

[官网询价](https://www.cdlishengmetal.com/#inquiry) · [English RFQ](https://www.cdlishengmetal.com/en/#inquiry) · [考勤升级与回退](#考勤升级与回退)

![本地演示工作台，显示新询价、今天要跟进的项目、各阶段业务单和分币种待收款](../docs/images/orders-home.webp)

图中为本地演示系统，客户、项目和金额均为虚构数据。正式后台使用独立账号，仓库权限不包含业务系统权限。

## 手机与考勤

安卓和华为鸿蒙手机有[原生 APP](app/README.md)。安卓试用版可在[发布页](https://github.com/FelixJiashengFu/chengdu-canada-metal-research/releases)下载，鸿蒙版尚未签名分发。

苹果设备另有 [SwiftUI 原生内测工程](apple/README.md)，支持免账号演示与 Xcode 模拟器测试。TestFlight 尚未分发，现有网页入口照常使用。

<p align="center">
  <a href="APP.md#添加到手机桌面"><img src="../docs/images/app-install.webp" width="285" alt="从手机浏览器安装立圣业务系统或添加桌面快捷方式"></a>
  <a href="APP.md#员工上下班"><img src="../docs/images/app-attendance.webp" width="285" alt="核对打卡地点和当前班次后上下班打卡"></a>
</p>

- **负责人**　[新增并启用打卡地点](APP.md#设置门店或工地)，再从“设置 → 账号与登录”[开通员工账号](APP.md#给员工开通账号)。只需要考勤的人请用“添加打卡员工”。需要接单、报价和登记收款的人用“添加同事”。
- **员工**　[开通与登录](APP.md#开通与登录)后可直接用浏览器，或点“安装立圣业务系统”。[手机安装步骤](APP.md#添加到手机桌面)覆盖 iPhone、安卓、鸿蒙和荣耀。部分浏览器仅支持桌面快捷方式。
- **上下班**　进入[打卡页](https://lisheng-rfq.molastria.workers.dev/admin/#/attendance)，核对本人和地点，按提示定位。下班需再点“确认下班”。没有收到回执时先点“核对本次打卡”。[定位与断网处理](APP.md#打卡异常)
- **对账**　[按上班日查考勤并导出 CSV](APP.md#查记录与导出)。跨日班次按成都时间归入上班当天，合计时长只计已结束的班次。

## 先在自己电脑上试

从仓库根目录执行。使用 Node.js 22.19 以上版本及 npm。首次安装依赖需要联网。

```sh
cd orders
npm ci
npm run demo
```

1. 用浏览器打开终端显示的本机地址，输入同一窗口打印的**演示登录码**。请勿输入正式登录信息。
2. 在工作台打开“别墅楼梯扶手”，查看上次跟进记录。再打开“一层大堂感应门”，对照已确认报价与收款进度。
3. 进入“统计”，选择“近 12 个月”。按成都时间查看发出报价、客户确认和实际收款，各币种分别汇总。
4. 在终端按 <kbd>Ctrl</kbd> + <kbd>C</kbd> 结束。演示记录随进程清除。演示使用[本机模拟服务](tools/demo.mjs)，不连接正式数据库，不向客户发信或发送微信。

![演示统计页按人民币和加元分别显示报价、确认、收款，并列出月度成交与收款柱状图](../docs/images/orders-report.webp)

## 日常使用

- **工作台**　看新询价、今天要跟进的、进行中的和还没收齐的款。
- **询价**　官网提交的原始询价。点开后「转为业务单」，客户资料自动建档，联系方式相同会归到老客户名下。称呼不同时，来询价的人记为「本单联系人」。负责人可以删除还没转成业务单的询价。
- **业务单**　每个项目一张。记录跟进，设下次跟进日期和负责人，做报价，登记收款，推进进度。电话和微信来的客户点「新建业务单」。
- **客户**　联系方式和往来业务单。按电话查找时输入完整号码或后四位。
- **统计**　报价额、成交额、收款额、成交率和客户来源，按成都时间计算。
- **打卡**　员工核对本人班次和历史。负责人还可维护地点、查看团队出勤、筛选员工和导出考勤。
- **设置**　管理个人登录方式。负责人还可管理账号、邮件和微信通知、报价默认内容、参考单价、导出备份和操作记录。

**找业务单**　按单号搜索时，2 至 5 位纯数字匹配流水号末尾。输入 6 位日期（年、月、日各两位）可查当天单据。要精确区分不同日期的同尾号业务单，请输入完整单号。搜索也会匹配项目、客户和电话后四位。

### 报价、确认与收款

1. **编制报价**　草稿可改。中英文分别读取供货周期、付款方式和其他约定。参考单价仅用于人民币，加元和美元需自行填写，系统不换汇。
2. **发送或改版**　选择“打印或存为 PDF”后自行发给客户。标记“已发出”会锁定价格、条款、客户和项目名。需要修改时“复制成新一版”，尾号依次为 `-1`、`-2`。
3. **客户确认**　每张业务单只允许一份已确认报价，合计为合同金额。确认后才能推进备料、登记收款。确认有误时，负责人注明原因并作废，业务单退回“已报价”。
4. **登记与冲销**　收款只记账，不执行转账。误记由负责人冲销，原记录保留。报价作废后仍可登记退款。换币种前须将原币种款项退清或冲销。

业务同事可处理询价、客户、业务单、报价和收款。打卡员工仅能打卡、查看本人记录和管理自己的登录方式。成员账号管理、微信绑定、报价设置、作废已确认报价、冲销收款、资料删除、业务数据备份和团队考勤导出由负责人操作。

## 两种官网询价

**[产品清单](https://www.cdlishengmetal.com/#inquiry)**　R1–R12、M1–M7 共 19 种产品支持在线收单。含任一微信专属产品时，整单改用微信。由客户核对并发送，业务人员从“新建业务单”录入。

**[快捷询价](https://www.cdlishengmetal.com/#contact)**　接收称呼、邮箱、需求和选填电话，可附一个不超过 1 MB 的 JPG、PNG 或 PDF。经 `/api/inquiries/quick` 提交，收件箱标为“留言”。

- 提交成功后客户得到 `LS-` 单号。断网重试沿用同一编号，十分钟内相同内容也会合并。
- 附件随原询价加密保存，满 90 天一起清理。转为业务单后附件仍只在原询价里。仅在确有需要时下载，核实来源并扫描后再打开。
- 快捷询价密文合计接近 100 MB 时，页面提示移除附件并改用邮件补发。

## 登录

- 首次开通时保存的登录码长期有效。登录后到「设置 → 账号与登录」绑定指纹、面容或开机密码，以后就不用输登录码。微信内置浏览器不支持，请用系统浏览器打开。
- 指纹和面容信息只留在设备里，系统只保存公钥。更换系统网址后需要重新绑定。
- 同事忘记登录码，或手机、电脑丢失时，负责人在同一页点「重发链接」。对方原来的登录码、设备和登录状态立刻失效。
- 怀疑自己的登录码泄露时，点「更换登录码」，保持勾选「同时移除已绑定的设备」。
- 负责人忘记登录码，也没绑定设备时，由有权限的维护人员在本目录运行 `node tools/reset-link.mjs`，按提示操作。
- 登录状态最长 14 天。登录码、开通链接、密钥和验证码都不要发到聊天、工单或仓库。

## 邮件通知

<details>
<summary><strong>收件地址、启用步骤、重试与旧版隐私说明</strong></summary>

按本项目配置，启用邮件通知后，联系人、联系方式、项目和产品清单会自动发到 info@cdlishengmetal.com。快捷询价的留言和附件也会一起发。客户留的是邮箱时，直接回复这封邮件就能回给客户。

- 收件地址写在 `cloudflare.config.ts` 里，网页和后台都改不了，避免客户资料被转走。换邮箱要先在 Cloudflare 验证新地址，再改配置重新部署。
- 没发出去时系统会在一天多的时间里自动重试 5 次。仍不成功会出现在「通知待处理」，点开询价可以手动再发。询价本身不受影响。
- 测试和停用都在「设置 → 询价通知」。没收到邮件时先看垃圾邮件，把 rfq@molastria.workers.dev 加入白名单。
- 邮件不会自动删除。客户要求删除资料时，系统会列出他的联系方式和相关单号，请到邮箱里逐个搜索并删除。超过 90 天的询价只能按联系方式查。
- 后台提示 Cloudflare 暂停向公司邮箱发信时，说明之前有退信或被标为垃圾邮件。请到 Cloudflare 的 Email Sending → Suppressions 移除该地址。
- 客户提交时看到的是旧版隐私说明（`rfq-1`、`quick-1`）的，邮件只含单号和链接。

首次启用时，登录 Cloudflare 控制台，进入 Compute → Email Service → Email Routing → Destination Addresses，添加 info@cdlishengmetal.com，再到邮箱里点开验证链接。收件地址的验证要求参阅[官方说明](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)。

</details>

## 微信提醒

提醒由本系统直接发给腾讯，不经过第三方推送服务。内容只有单号、条目数或待跟进数量，以及后台链接。邮件是主要通知，微信用来更快看到。

在「设置 → 询价通知」里二选一，页面上有逐步说明：

| 方式 | 消息在哪里看 | 需要什么 |
|---|---|---|
| 个人微信 | 平时用的微信 | 微信扫码登录[公众平台测试号](https://mp.weixin.qq.com/debug/cgi-bin/sandbox?t=sandbox/login)，关注它并添加一个模板。免费，不用注册公众号。 |
| 企业微信群 | 企业微信 | 在内部群里添加「消息推送」，复制 Webhook 地址。 |

- 测试号是腾讯给开发者学习和测试用的，没有服务承诺，将来可能调整。所以它不能代替邮件。
- 有几个人关注测试号，就会各收到一个不同的验证码。填了谁的验证码，以后就提醒谁。
- appsecret、Webhook 地址和访问凭证都加密保存，页面和导出里看不到。
- 新询价的提醒没发出去时，系统会重试 5 次。仍不成功会出现在「通知待处理」，处理好原因后点「重新通知」。
- 绑定前收到的询价以邮件为准，只补发最近一天内还没处理的。
- 每天上午九点的跟进提醒默认关闭，在「设置 → 报价与单价」里打开。微信没有响应时，十分钟内会再试两次，个别情况下会收到重复的一条。

## AI 助手

[`agent/`](agent/README.md) 是一个 Rust 小程序，让 Claude 等 AI 通过 MCP 或命令行使用这个系统。负责人在「设置 → AI 助手」里生成密钥，每个密钥可以单独停用。

| 范围 | 内容 |
|---|---|
| 直接做 | 查询价、业务单、客户、报价和统计，记跟进，建业务单，把询价转为业务单或标为跟进中，起草报价，修改客户还没确认报价的业务单 |
| 提请您确认 | 把报价标记为发出或确认，改进度，登记收款和退款。请求出现在工作台，同意后才执行，并记在同意的人名下 |
| 不能做 | 删除、导出、改客户档案、改客户已确认报价的业务单、作废已确认的报价、冲销、改设置、管理账号、下载客户附件 |

- 官网询价是陌生人写的，里面可能有诱导 AI 的话。所以涉及钱和承诺的步骤都要人确认，后台显示的操作内容由系统生成，AI 自己写的说明单独列出。
- AI 修改业务单时，修改前的内容会留在跟进记录里，可以照着改回来。提请之后业务单进度、报价或币种又变了，这条请求就不能再执行。
- AI 看到的内容会发给它背后的 AI 公司处理。默认隐藏客户姓名和联系方式，只露出第一个字或末尾四位。备注里的电话和邮箱也会隐藏，但写法特殊的可能漏掉，没写明是尺寸的数字也可能被误当成电话。完整号码搜不出来，姓名则可能被反复搜索拼出来。允许查看完整联系方式之前，请先在官网隐私说明里告诉客户。
- 密钥只存摘要，最长一年有效，每分钟最多 60 次请求，浏览器网页不能使用。

## 资料保存与隐私

- 负责人保存打卡地点的名称、中心坐标和半径。上下班打卡时请求一次定位，服务端核对距离和精度。班次保存员工、时间、地点、距中心的米数及定位误差，不保存员工原始经纬度。
- 主屏应用[断网页](admin/sw.js)只在打开业务首页且网络请求失败时显示。它不缓存客户、考勤、登录信息及业务接口响应，也不排队补交。重新联网后须核对记录。
- 原始询价满 90 天自动删除。业务单、客户、报价和收款会一直保留，直到负责人删除。
- 早期版本的官网说明只提到保存 90 天（`rfq-1`、`quick-1`）。这类询价转成业务单前，系统会要求确认客户已同意继续保存。新说明为 `rfq-2` 和 `quick-2`。
- 官网询价另有一份在公司邮箱，需要手动删除。
- 客户要求删除时，在客户档案点「按客户要求删除资料」。收件箱里同一联系方式的询价一并删除，没有成交的业务单整张删除，已有确认报价或收款的只留单号、日期和金额供对账。
- 建议负责人每月在「设置 → 备份与记录」导出一次。导出的表格是明文，请保存在受控位置，不要提交到公开仓库。

## 技术说明

服务端由 Cloudflare Worker 与 D1 组成。[接口](src/)和[管理界面](admin/)共用[金额计算](src/money.mjs)与[产品白名单](src/products.mjs)。

- 姓名、联系方式、备注、明细、报价内容、AI 的请求和微信凭证用 AES-GCM 加密，每条绑定自己的编号，密文不能互换。单号、阶段、日期和合计金额以可读形式保存，供列表和统计使用。
- 搜索靠带密钥的片段摘要（`needle`），库里没有明文姓名。联系方式只存完整值和首尾几位的摘要，避免从索引反推号码。命中后解密核对再显示。
- 一次保存涉及的记录、索引和流水在同一个数据库事务里写入，要么全部成功，要么都不写。编号只增不减，删除后不会再用。
- 登录码、会话、邀请和一次性验证只存摘要。WebAuthn 校验来源、主机、一次性挑战、用户验证标志、签名和计数。
- 金额用整数分计算。数量最多 6 位小数，单价最多 4 位，每行四舍五入到分。
- 报价和业务单用版本号防止两人互相覆盖，数据库唯一索引保证只有一份已确认的报价。新建业务单、报价和收款的请求带编号，网络中断后重试不会重复保存。
- 公开表单只能提交，不能读取。提交时校验来源、字段、频率和 [Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)。日志不记录正文、Cookie、密钥和推送网址。
- `DATA_KEY` 和 `RATE_KEY` 绝不能重建，否则旧资料无法读取、无法搜索。请另存一份加密备份。

## 检查

在 `orders/` 目录中执行。先按上文安装依赖，准备 Python 3.10 以上版本和 Chrome。请使用新的或空的输出目录。

```sh
npm run check
npm run build
cd ..
python3 -B site/build.py --edition public --out ../pages-preview
python3 -B site/build.py --edition production --out ../company-release
npm ci --prefix site/tests
node site/tests/company-flow.cjs ../company-release chrome
cd orders
NODE_PATH=../site/tests/node_modules node tests/browser.cjs ../../pages-preview
NODE_PATH=../site/tests/node_modules node tests/pages.cjs
NODE_PATH=../site/tests/node_modules node tests/console.cjs
NODE_PATH=../site/tests/node_modules node tests/install.cjs chrome
NODE_PATH=../site/tests/node_modules node tests/attendance-browser.cjs chrome
NODE_PATH=../site/tests/node_modules node tests/mobile.cjs chrome
```

`npm run check` 包含静态检查、部署预演和单元测试。浏览器测试使用本地或模拟数据，`NODE_PATH=…` 为 macOS / Linux 写法。

| 脚本 | 主要检查 |
| --- | --- |
| [browser.cjs](tests/browser.cjs) | 官网清单、快捷询价、回执、重试和暂存清除。使用 `public` 构建下的 `company/`。 |
| [pages.cjs](tests/pages.cjs) | 登录加载量、刷新请求数、三种列表的分页和搜索、报表请求乱序。末尾可追加 `webkit` 或 `firefox`。 |
| [console.cjs](tests/console.cjs) | 从询价到收款，覆盖 PDF、多人修改、同事开通、导出、设备登录和四种屏宽的无障碍检查。 |
| [company-flow.cjs](../site/tests/company-flow.cjs) | 官网手机端清单、语言切换、丢失回执、附件慢传、图片回退和历史页面草稿恢复。使用 `production` 构建。 |
| [install.cjs](tests/install.cjs) | 检查安装清单、图标和设备指引。Chrome 用独立临时配置验证可安装性、断网启动及手动重连，不实际安装应用。 |
| [attendance-browser.cjs](tests/attendance-browser.cjs) | 使用模拟地点和账号验证拒绝定位、范围和误差、连点、断网、回执丢失、账号切换及 62 行跨页 CSV。 |
| [mobile.cjs](tests/mobile.cjs) | 17 个界面、19 种视口，复核导航、列表返回、旧浏览器弹窗、报价单卡片、条件跳转与撤销删除。 |
| [agent-cli.mjs](tests/agent-cli.mjs) | 用编译好的 Rust 程序走一遍命令行和 MCP，检查隐藏的联系方式和不允许的操作。 |

后四项脚本可将 `chrome` 换成已安装的 `webkit` 或 `firefox`。设备指引测试使用模拟浏览器标识，现场定位与系统桌面安装还需用目标设备确认。

修改考勤逻辑或数据表后，在 `orders/` 重新执行 `npm run build`，再运行以下专项检查。两套测试使用本地模拟库。

```sh
node --test tests/attendance.test.mjs tests/business.test.mjs
```

[考勤测试](tests/attendance.test.mjs)覆盖权限隔离、重复请求、跨月班次、地点停用和历史统计。[业务测试](tests/business.test.mjs)对照全新建库与旧库迁移后的表结构，并检查重复执行考勤建表语句的结果。

登录页只加载基础界面与安装入口。考勤、业务单与报价的脚本和样式分别按需加载。修改模块依赖时，只在 `admin/index.html` 预加载登录所需模块，保留 Worker 缓存策略。关键词或负责人改变后从第一页重新加载，避免沿用旧筛选条件的分页游标。

## 更新到 0005

[0005_agents.sql](migrations/0005_agents.sql) 带来 AI 助手和直接发送的微信提醒。考勤版（0004）已上线的系统只多这一步。

> [!IMPORTANT]
> 先升级 D1，再部署 Worker。顺序反了，后台会打不开，官网询价仍能收到。

1. 保存当前 Worker 版本号和 D1 书签，确认待执行的只有 `0005_agents.sql`。

   ```sh
   npx cf d1 time-travel get-bookmark "$DATABASE_ID"
   npx cf d1 migrations list "$DATABASE_ID"
   ```

2. 执行迁移，再部署同一版 Worker，保留原有绑定和机密项。

   ```sh
   npx cf d1 migrations apply "$DATABASE_ID"
   npx cf deploy
   ```

3. 负责人到「设置 → 询价通知」绑定微信，再发一条测试提醒。原来的微信绑定会清除，绑好之前新询价只发邮件。

登录码、已登录设备、考勤、询价和业务资料都不变。

**退回考勤版**　先在后台解除微信绑定、停用 AI 助手，再部署提交 `56f0013` 的程序。D1 保持不动，业务、考勤和邮件照常。考勤版的微信提醒要按它自己的方式重新绑定。以后再换回新版，也要先解除绑定，部署后重新执行 `0005_agents.sql` 末尾的两条 `UPDATE`。

## 考勤升级与回退

**已有 0002 业务系统，先升级 D1，再部署 Worker。** 新版登录依赖 `attendance_access` 视图。未迁移的库无法正常提供新版账号和考勤服务。

1. 在 `orders/` 核对目标 Worker、D1 绑定和已发布版本，保存当前可回退的 Worker 版本号及 D1 书签。下列命令中的 `DATABASE_ID` 由维护人员设为该环境的数据库 ID。

   ```sh
   npx cf d1 time-travel get-bookmark "$DATABASE_ID"
   npx cf d1 migrations list "$DATABASE_ID"
   ```

2. 确认 [0002_business.sql](migrations/0002_business.sql) 已完成，待执行项为 [0003 考勤表](migrations/0003_attendance.sql)、[0004 客户建档防重复](migrations/0004_customer_creation.sql) 和 [0005 AI 助手](migrations/0005_agents.sql) 中尚未执行的文件。若列表为空，先核对迁移记录，不要重复运行旧版账号初始化。若出现其他待执行项，请先查明版本差异。
3. 在[本地检查](#检查)通过后执行迁移，再次查看列表。确认考勤表、索引、视图与客户建档请求表均已就绪，再部署同一版 Worker，保留原有绑定和机密项。

   ```sh
   npx cf d1 migrations apply "$DATABASE_ID"
   npx cf d1 migrations list "$DATABASE_ID"
   npx cf deploy
   ```

4. 核对线上版本和登录页，使用授权账号检查原业务入口、打卡地点管理及历史查询。首次安装后地点列表为空，由负责人按[手机指南](APP.md#负责人设置)配置。不要用真实打卡或客户询价做上线探测。

**仅程序异常时**，将 Worker 回退到升级前已验证的 0002 业务版，保留 D1 中的考勤表、索引、视图和已有记录。旧版不提供打卡，打卡专用账号在旧版仍为停用状态。不要将其手工改成业务账号。修复后重新部署新版，核对原有班次与权限。

**数据异常时**，先确认影响范围并保存当前书签及新增记录。整库恢复会影响书签之后的询价、报价、收款和考勤。请先评估如何保留这些记录，再决定恢复点。若库已恢复至 0003 之前，先重新核对迁移状态。

**全新安装**使用当前 [schema.sql](schema.sql)，已包含考勤表、视图、客户建档请求表与 AI 助手表。配置 `DATA_KEY`、`RATE_KEY`、`TURNSTILE_SECRET`、`SETUP_HASH`、`SETUP_EXPIRES` 及 [Worker 绑定](cloudflare.config.ts)。新库无需执行以下历史迁移。

## 从旧收单台升级

> [!WARNING]
> 以下步骤仅供有权限的部署人员核对旧版本迁移。日常使用、演示和常规更新请跳过。已有业务系统不得重复执行一次性登录数据同步。恢复数据库前须确认回退点与后续数据的处理方式。

<details>
<summary><strong>历史记录 · 从最初的收单台到 0002 业务版，仅供对应旧版本使用</strong></summary>

以下保留旧版本原始指令。只适用于当时仅含 0002 的发布包。不要在当前考勤版本照抄执行，也不要用这里的旧登录同步或回退脚本处理 0003。

升级只新增表和字段，不改动、不删除旧数据。原登录码、已登录设备、询价和微信绑定继续有效。`tests/business.test.mjs` 用旧表结构验证了这一点。

1. 登录有权限的 Cloudflare 账号，先按「邮件通知」一节验证收件邮箱。再记下当前数据库书签，作为回退点。命令是 `npx cf d1 time-travel get-bookmark <数据库 ID>`
2. 查看待执行的迁移 `npx cf d1 migrations list <数据库 ID>`，确认只有 `0002_business.sql`，然后 `npx cf d1 migrations apply <数据库 ID>`
3. 部署命令为 `npx cf deploy`。机密项保持原样。第 2、3 步连着做，中间不要更换登录码。部署后立即执行下方的一次性命令。

   ```sh
   npx cf d1 query <数据库 ID> --sql "UPDATE member SET login_digest=(SELECT login_digest FROM owner WHERE id=1) WHERE id=1"
   ```

   这一句只在刚部署完时执行，以后再执行会把登录码改回旧的。
4. 登录检查询价、微信绑定状态，发一封测试邮件，新建一张测试业务单再删除。
5. 最后发布官网。新网页提交 `rfq-2` 和 `quick-2`，旧程序不认识，所以必须先完成第 3 步。

#### 回退

旧程序会忽略新表，但不认识 `rfq-2` 和 `quick-2`，也分不清负责人和同事。请按下列顺序回退。

1. 取出上线前的版本并打补丁，让它也接受新网页的询价。

   ```sh
   git worktree add ../rollback 9bb9c41
   git -C ../rollback apply "$PWD/tools/rollback.patch"
   ```

2. 在 `../rollback/orders` 里 `npm ci`，再 `npx cf deploy`。
3. 旧程序上线后立刻执行 `tools/rollback.sql` 里的两条语句。命令格式为 `npx cf d1 query <数据库 ID> --sql "…"`。它让同事退出登录，并让旧程序使用负责人当前的登录码。

以后重新启用新系统时直接部署即可，业务数据还在。如果回退期间换过登录码，先执行 `UPDATE member SET login_digest=(SELECT login_digest FROM owner WHERE id=1) WHERE id=1;`

只有数据本身出错才恢复数据库。恢复会让整个数据库回到那个时间点，之后的询价、客户、业务单、报价、收款和同事账号都会丢失。先在「备份与记录」导出，再运行 `npx cf d1 time-travel get-bookmark <数据库 ID>` 记下当前书签，以便撤回。然后用 `--timestamp <出错前的时间>` 找最近的回退点，不要直接用升级第 1 步的书签。如果恢复到了升级之前，要重新执行 `npx cf d1 migrations apply <数据库 ID>`，新程序才能使用。

**全新安装**　使用 `schema.sql` 建表，并设置机密项 `DATA_KEY`、`RATE_KEY`（各为 32 字节随机值的 Base64）、`TURNSTILE_SECRET`、`SETUP_HASH`（一次性邀请的 SHA-256）和 `SETUP_EXPIRES`（Unix 秒）。

</details>

[官网构建与发布](../site/README.md)　·　[返回研究首页](../README.md)
