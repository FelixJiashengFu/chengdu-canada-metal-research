# 立圣金属询价收单台

[中文询价](https://www.cdlishengmetal.com/#inquiry) · [English RFQ](https://www.cdlishengmetal.com/en/#inquiry) · [业务收单台](https://lisheng-rfq.molastria.workers.dev/admin/) · [微信设置](https://lisheng-rfq.molastria.workers.dev/admin/#wechat)

## 收单与跟进

1. 含微信专属产品的清单由客户核对后自行发送。在线收单只接受 R1 至 R12 和 M1 至 M7。客户在产品照片或材料目录中添加条目，确认规格、数量、交货地点和联系方式。客户确认用途并通过验证后，网页才会发送询价。没有上传图纸或付款的步骤。
2. 收单台登记成功后，客户获得可复制的 `LS-` 单号。提交遇到断网，保留页面、用原清单重试。同一次请求使用相同编号，同内容十分钟内也会合并。打印、导出和保存草稿都不会触发提交。
3. 登录收单台，点击「刷新订单」，通过待跟进、单号或状态筛选。打开单号看联系人、送货要求和明细，跟进后保存状态。需要存档时，在详情内导出单笔 CSV，妥善保管客户数据。
4. 询价按登记时间保留 90 天，随后由后台定期清理。业务人可随时查看「通知待处理」，避免因服务号折叠、推送额度、微信接口失败而漏单。

## 微信绑定

首次通过独立单次邀请开通。管理员先将浏览器生成的登录码存入密码管理器。已开通的设备从「微信与登录」进入。登录状态最长保留 14 天。更换登录码时，先保存新码，再确认更换，其他设备会退出。

- 在电脑上点「前往 Server酱 绑定微信」。请实际收件人用本人微信扫码，关注「方糖 Connect」，确认当前登录的 Server酱 账号属于收件人。
- 使用为立圣单独创建的 AppKey。点「生成」和「复制 Key，然后返回」。若浏览器没有带回授权，从「Key 与在线测试」的应用子密钥区域单独生成，在收单台的「手动填写 AppKey」中粘贴。请勿使用个人主密钥。使用完毕后清除剪贴板中的副本。
- 在收单台点击「发送微信验证码」，从微信卡片中读取 6 位数字，在同一浏览器内输入并点「确认绑定并启用自动通知」。验证码十分钟有效，最多试五次。绑定成功后会显示确认时间，之前排队的询价会开始通知。更换微信需再次验证。
- 确认收件人方便时，点击「发送系统测试」并确认。在付先生的「方糖 Connect」里查看「立圣收单台 · 系统测试」。收单台的「刷新测试状态」只查询已有结果，不会重发。测试是可选的，不影响正常收单和自动通知。
- 闲置设备及时退出。任何登录码、密钥、验证码和回调网址都不要发到聊天、工单或仓库。应用授权不再使用时，先解除绑定，再在 Server酱 撤销对应子密钥。

## 送达状态

| 后台提示 | 业务处理 |
|---|---|
| 待通知 | 核对微信绑定状态及额度。新单已经保存。 |
| 服务已接受 | Server酱 已接收推送请求，可能仍在投递。 |
| 微信接口已受理 | 微信通道返回成功。收件人是否已读只能由本人确认。 |
| 稍后重试 | 网关暂不可用时后台会重试。检测到渠道额度限制时暂停一天。 |
| 回执待核实 | 请先在微信查看该单号，以免重复提醒。 |
| 推送失败 | 核对服务号关注状态、AppKey 有效期和每日额度后，在详情点「重新通知」。 |

服务号使用通道 9。微信提醒只含系统生成的单号、条目数和登录入口。微信接收人还需要在受信任的设备登录才能查看客户资料。免费账户通常每天 5 条，验证和测试会占用额度。以 [Server酱 配额说明](https://sct.ftqq.com/docs/getting-started/faq/)为准。参阅[应用专用密钥](https://sct.ftqq.com/docs/developers/partner/)、[微信服务号提醒](https://sct.ftqq.com/docs/channels/service-account/)和[回执 API](https://sct.ftqq.com/llms.txt)。

## 维护

`site/` 的正式构建仅发布静态客户页面。线上 `SHOP_ORIGIN` 为 `https://www.cdlishengmetal.com`，不含路径或末尾斜线。Turnstile 必须允许 `www.cdlishengmetal.com`，服务端继续按请求来源、验证主机和动作名校验。此目录部署为独立的 Cloudflare Worker。D1 中的联系资料、清单、AppKey 和临时回执采用分别绑定记录用途的 AES-GCM 加密。管理员登录码及会话只在库中保存摘要。公开表单没有读取接口。仅在提交时做服务端字段校验、限流和 [Turnstile 验证](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)，绑定来源主机及动作名。日志不得打印请求正文、Cookie、密钥或推送网址。

- `schema.sql` 定义数据表与索引。只在目标库初始化或进行审查过的增量更新。生产数据库与本机模拟库必须分离。
- `cloudflare.config.ts` 声明绑定、站点来源和五分钟维护周期。收单后即尝试投递。维护过程只补发待通知及可重试消息，查询已有回执并清除过期内容。
- 首次部署需使用服务端机密项 `DATA_KEY`、`RATE_KEY`（两份独立的 32 字节随机值，Base64 编码）、`TURNSTILE_SECRET`、`SETUP_HASH`（一次性随机邀请的 SHA-256 十六进制摘要）和 `SETUP_EXPIRES`（Unix 秒）。更新时保留原有机密项，尤其不要重建 `DATA_KEY`，否则旧单及微信授权将无法读取。另行保留加密备份。单次邀请在开通后作废。
- 开发者不得通过明文数据库导出、共享配置文件或浏览器地址收集业务登录码或 AppKey。维护时只读绑定标志、任务状态和汇总数量即可。
- `notification_check` 供登录后的管理员在收件人同意时对已验证的绑定做定向测试。只允许发送固定的「系统测试」文本，不使用询价单表，失败也不重发。未投递的请求在 15 分钟后失效。记录保留 7 天，期间同一绑定只能发起一次测试。

## 本机验证

在仓库根目录生成公开预览后进入本目录。Node 运行环境需提供 Playwright 和本地 Chrome，测试只访问本机模拟的服务。

```sh
python -B site/build.py --edition public --out ../pages-preview
python -B site/build.py --edition production --out ../company-release
python -B site/tests/verify.py
npm ci --prefix site/tests
cd orders
npm ci
npm run check
NODE_PATH=../site/tests/node_modules node tests/browser.cjs ../../pages-preview
# 传入 production 构建以同时检查收到回执后清除本标签页暂存
NODE_PATH=../site/tests/node_modules node tests/browser.cjs ../../company-release
```

检查通过后还需在已登录并获授权的 Cloudflare 环境按正式配置部署。构建预演不改变线上流量。正式站检查使用未登录浏览器验证询价入口、验证组件与后台登录保护。与真实收件人确认微信消息前，请勿把本地模拟结果当作正式送达。
