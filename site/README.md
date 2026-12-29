# 网站维护

## 页面和资料

|位置|作用|
|---|---|
|`index.html`（仓库根目录）|源码包里的离线研究首页。当前仓库公开，切勿提交客户清单和登录信息。|
|`site/overview.html`、`site/public.js`|公开研究概览模板与中英文交互，地图展示按省、按方向汇总的档案数。|
|`site/explore.js`、`explore-data.js`、`explore.css`|两个首页共用的互动部分：省份详情、幕墙拆解、章节柱图、通话时间、术语和小题。文字与链接在 `explore-data.js`，数量在构建时由研究数据汇总。|
|`site/sections/`|两个首页共用的 HTML 片段。|
|`site/company/`|公司站源码，可直接打开。`app.js` 负责初始化和切换语言，`interface.js` 负责导航、弹窗与复制，`inquiry.js` 处理清单、草稿和导出，`submit.js` 仅用于联网收单。|
|`site/portal.html`、`portal.js`、`search.js`|成员首页、筛选与本地搜索。跨页面链接会带到省份、产品、公司、章节、检查项或出处。|
|`site/generated/`|交付时生成的成员页、完整搜索索引与阅读器。原始单文件报告及其校验值保持不变。|
|`site/study-extension-list.js`、`guide-extension-tools.js`|阅读器的名单概况、档案前后翻页、术语提示、分章进度和现金曲线读数。|
|`site/tools/`|从研究数据生成首页、成员资料包和独立公司页。`overview.py` 生成通用预览，`production.py` 生成域名站点，两个目录使用各自的公开文件清单。|

公司资料取自企业提供的营业执照、建筑业企业资质证书、安全生产许可证和三项管理体系认证证书。页面只写企业级别的业务范围与证载日期。证书有效性仍需按发证机构和监督审核结果核实。证件原图、个人身份、账户、印鉴、税务材料及原始投标文件不进入站点。

`products.js` 里的产品说明是通用选型知识，不代表库存、认证或已完成的供货。工程背景取自公开报道，按项目名称查得，只介绍整个项目。引用的网址须同时列入 `site/tools/company.py` 的 `CITED`，否则测试不通过。

公司站展示 17 项工程和 47 张实拍。门店照片标明 AI 辅助正面示意。原有的 19 个产品编号（R1 至 R12、M1 至 M7）可以在线提交。含 R13 至 R19、D1 至 D5 或 C1 至 C3 中任意一项时，整单切换到微信询价。客户核对后自行复制并发送给付先生。删除这些项目后恢复在线提交。分流逻辑位于前端，收单服务的编号白名单保持原样。

在仓库根目录运行 `node site/tests/quote-routes.cjs ../pages-preview chrome` 检查两种询价方式。该测试使用本地公开构建并阻止订单请求。部署到 GitHub Pages 后可将目录参数改成 `--live`，只读取公司站的静态文件。临时测试链接、私人审阅包和收单服务目录均不在发布清单内。

项目公示分开标明成交与推荐。实景照片用于说明产品类型，不能据图将具体站点、后续供货或施工验收归到某一公告。联系电话和微信使用企业指定的公开口径：中国 +86 182 0047 5850（同时是微信号），北美 +1 416 457 3476。更新后请同步复核名片图片、拨号链接、电子联系人、打印抬头和双语页面。

## 本地构建

在仓库根目录使用 Python 3.10 及以上版本。生成器仅用标准库，不联网，输出目录须新建或为空。下列五种输出相互独立。

```sh
python -B site/build.py --edition production --out ../company-release
python -B site/build.py --edition public   --out ../pages-preview
python -B site/build.py --edition private  --out ../member-portal
python -B site/build.py --edition company  --out ../company-portable
python -B site/build.py --edition checkout --out ../repo-preview
```

- `production` 是正式发布目录。保留 `.nojekyll`、`CNAME`、百度验证文件、`robots.txt` 和 `sitemap.xml`。在该目录运行 `python -m http.server 8000 --bind 127.0.0.1`，从网站根路径预览。
- `public` 提供原有研究首页与 `company/`，用于通用预览、兼容性测试和本机模拟收单。
- `private` 是自包含的多文件成员资料包，含完整索引和 18 个资料文件。该构建名称沿用历史用语，不提供访问控制。解压后打开 `index.html`，无需本地服务器。
- `company` 把样式、脚本、照片和双语名片内嵌进 `index.html`。这一个文件可单独使用。外部公告和二维码指向的网页需要联网。
- `checkout` 生成六个相对路径文件，供维护者审查后更新根目录 `index.html` 和 `site/generated/`。这个版本复用仓库中的原始资料及图片，须在完整仓库中打开。

## 更新公司内容

- `company/products.js` 中的 JSON 数组供中英文产品目录、详情、清单和静态指南共用。保留产品编号，按中、英顺序填写 `label`、`hint`、`what`、`use` 和 `tip`，搜索别名放入 `aliases`。新增类别要在 `tools/guides.py` 分配指南，并在 `details.js` 添加筛选按钮。
- 项目和场景在 `company/portfolio.js`，背景资料、证书、标准和流程在 `company/notes.js`，相册及产品关系在 `company/station.js`。修改图片请参阅[图片与标识说明](ASSETS.md)。
- 公司模板的 `data-en` 只用于纯文字节点。对应占位符、可访问名称、替代文字紧挨着 `data-ph`、`data-label`、`data-alt`。英文页由构建器直接生成，在浏览器中切换语言会保留已填写的清单。
- 正式站只请求合并后的样式和脚本。新增文件须同时登记在 `tools/company.py` 的资源清单与模板，检查单文件离线版。直接编辑发布目录里的 `website.js` 或 `website.css` 会在下次构建时丢失。

## 验证

```sh
python -B canada-construction-entry/methods/verify.py
python -B site/tests/verify.py
python -B site/tests/production.py ../company-release
npm ci --prefix site/tests
npm --prefix site/tests run format:check
node site/tests/production.cjs ../company-release chrome
node site/tests/quote-routes.cjs ../company-release chrome
node site/tests/browser.cjs ../pages-preview ../member-portal
node site/tests/browser.cjs - .
```

前两步分别检查研究数据、内部链接、所有检索目标、PDF 校验值、汇总统计、引用网址和公开文件范围，并确认公开首页没有企业名称。Linux 上先设 `LC_ALL=C.UTF-8`，否则中文下载名会变成 `download`。浏览器测试使用本机可用的 Node、Playwright 和 Chrome，可把 `msedge` 作为第三个参数。它逐一打开 34 种产品、17 项工程、7 类材料、17 章和 21 个术语，在回环地址或解压目录中运行，不提交询价、不访问第三方业务系统。

发布校验检查正式目录、产品分组、域名、双语和规范链接、站点地图、结构化数据、内部跳转与收单来源。浏览器套件拦截所有请求，使用本地文件和模拟验证组件。要复测更多内核，可运行 `site/tests/node_modules/.bin/playwright install webkit firefox`，再把 `production.cjs` 最后的浏览器参数分别改为 `webkit`、`firefox`。Chrome 额外运行 axe。发布前还应使用读屏软件抽查动态状态、焦点返回和图片替代说明。

## 正式发布

GitHub Pages 的源是 `company-home` 分支根目录。只同步 `production` 构建。发布前拉取最新远端提交，在独立工作树内核对变动，运行 `python -B site/tests/production.py <工作树目录>` 做逐文件比对，再以快进方式推送。请保留现有域名、验证文件和历史图片链接。发布异常时可在该分支回退本次发布提交并重新验证。研究原文、完整搜索索引、预览包、订单后台都不进入官网构建。

- [中文首页](https://www.cdlishengmetal.com/)与[英文首页](https://www.cdlishengmetal.com/en/)直接提供正文。`/company/` 和旧名片的 `?lang=en` 链接继续可用。
- [公开研究概览](https://www.cdlishengmetal.com/research.html)沿用原研究资源。离线资料包与网站发布清单分开维护。
- [站点地图](https://www.cdlishengmetal.com/sitemap.xml)列出两个首页和五组双语产品指南。[抓取规则](https://www.cdlishengmetal.com/robots.txt)指向该地图。百度验证材料在 `site/domain/`，原样发布。
- 发布后核对 Pages 构建提交、首页正文、旧链接和询价入口，再到[百度普通收录](https://ziyuan.baidu.com/linksubmit/index)按配额提交可直接访问的规范网址。提交与实际收录是两个状态。不要把平台的 API 凭据写入项目或网站。

## 询价入口

公开公司站可直接打开[中文询价单](https://www.cdlishengmetal.com/#inquiry)或[英文询价单](https://www.cdlishengmetal.com/en/#inquiry)。客户在清单中添加产品，进入确认页填写联系方式并同意用途后才能提交。提交成功会返回可复制的询价编号。验证服务不可用时，可返回清单复制后交给联系人。

`overview.py` 为 `public` 与 `production` 构建装配提交页和联网限制。脚本只允许在受支持的 `https://www.cdlishengmetal.com` 首页路径启用。更改公开域名时需同时调整来源白名单、页面连接策略、Turnstile 域名和链接测试。客户资料、微信应用密钥、后台入口邀请和员工登录码不写入静态文件。服务配置见[后台说明](../orders/README.md)。

成员版和单文件版均保留离线编辑。JSON 草稿用于恢复，CSV 用于交换，复制和打印供线下沟通。草稿保存在用户选择的本地位置，不应提交至仓库。
