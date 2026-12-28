# 网站维护

## 页面和资料

|位置|作用|
|---|---|
|`index.html`（仓库根目录）|下载并解压私有仓库后的成员首页。会员权限由 GitHub 仓库控制。|
|`site/overview.html`、`site/public.js`|公开研究概览模板与中英文交互，地图展示按省、按方向汇总的档案数。|
|`site/explore.js`、`explore-data.js`、`explore.css`|两个首页共用的互动部分：省份详情、幕墙拆解、章节柱图、通话时间、术语和小题。文字与链接在 `explore-data.js`，数量在构建时由研究数据汇总。|
|`site/sections/`|两个首页共用的 HTML 片段。|
|`site/company/`|公司站源文件，可独立在浏览器打开。相册与各产品的对应关系在 `station.js`，询价逻辑在 `app.js`。产品、工程、证书和流程的说明文字在 `notes.js`，弹窗和照片看点在 `details.js`。|
|`site/portal.html`、`portal.js`、`search.js`|成员首页、筛选与本地搜索。跨页面链接会带到省份、产品、公司、章节、检查项或出处。|
|`site/generated/`|交付时生成的成员页、完整搜索索引与阅读器。原始单文件报告及其校验值保持不变。|
|`site/study-extension-list.js`、`guide-extension-tools.js`|阅读器的名单概况、档案前后翻页、术语提示、分章进度和现金曲线读数。|
|`site/tools/`|从研究数据生成首页、成员资料包和独立公司页。仅 `overview.py` 组装公开文件清单。|

公司资料取自企业提供的营业执照、建筑业企业资质证书、安全生产许可证和三项管理体系认证证书。页面只写企业级别的业务范围与证载日期。证书有效性仍需按发证机构和监督审核结果核实。证件原图、个人身份、账户、印鉴、税务材料及原始投标文件不进入站点。

`notes.js` 里的产品说明是通用选型知识，不代表库存、认证或已完成的供货。工程背景取自公开报道，按项目名称查得，只介绍整个项目。引用的网址须同时列入 `site/tools/company.py` 的 `CITED`，否则测试不通过。

公司站展示 17 项工程和 47 张实拍。门店照片标明 AI 辅助正面示意。原有的 19 个产品编号（R1 至 R12、M1 至 M7）可以在线提交。含 R13 至 R19、D1 至 D5 或 C1 至 C3 中任意一项时，整单切换到微信询价。客户核对后自行复制并发送给付先生。删除这些项目后恢复在线提交。分流逻辑位于前端，收单服务的编号白名单保持原样。

在仓库根目录运行 `node site/tests/quote-routes.cjs ../pages-preview msedge` 检查两种询价方式。该测试使用本地公开构建并阻止订单请求。部署到 GitHub Pages 后可将目录参数改成 `--live`，只读取公司站的静态文件。临时测试链接、私人审阅包和收单服务目录均不在发布清单内。

项目公示分开标明成交与推荐。实景照片用于说明产品类型，不能据图将具体站点、后续供货或施工验收归到某一公告。联系电话和微信使用企业指定的公开口径：中国 +86 182 0047 5850（同时是微信号），北美 +1 416 457 3476。更新后请同步复核名片图片、拨号链接、电子联系人、打印抬头和双语页面。

## 本地构建

在仓库根目录使用 Python 3.10 及以上版本。生成器仅用标准库，不联网，输出目录须新建或为空。下列四种输出相互独立。

```sh
python -B site/build.py --edition public   --out ../pages-preview
python -B site/build.py --edition private  --out ../member-portal
python -B site/build.py --edition company  --out ../company-portable
python -B site/build.py --edition checkout --out ../repo-preview
```

- `public` 仅组成公开概览和公司站。部署时从此输出目录的根目录提供文件，保留 `.nojekyll`。公司站路径为 `company/`。
- `private` 是自包含的多文件成员资料包，含完整索引和 18 个资料文件。只向有权限的成员交付。解压后打开 `index.html`，无需本地服务器。
- `company` 把样式、脚本、照片和双语名片内嵌进 `index.html`。这一个文件可单独使用。外部公告和二维码指向的网页需要联网。
- `checkout` 生成六个相对路径文件，供维护者审查后更新根目录 `index.html` 和 `site/generated/`。这个版本复用仓库中的原始资料及图片，须在完整仓库中打开。

## 验证

```sh
python -B canada-construction-entry/methods/verify.py
python -B site/tests/verify.py
node site/tests/browser.cjs ../pages-preview ../member-portal
node site/tests/browser.cjs - .
```

前两步分别检查研究数据、内部链接、所有检索目标、PDF 校验值、汇总统计、引用网址和公开文件范围，并确认公开首页没有企业名称。Linux 上先设 `LC_ALL=C.UTF-8`，否则中文下载名会变成 `download`。浏览器测试使用本机可用的 Node、Playwright 和 Chrome，可把 `msedge` 作为第三个参数。它逐一打开 34 种产品、17 项工程、7 类材料、17 章和 21 个术语，在回环地址或解压目录中运行，不提交询价、不访问第三方业务系统。

## 发布范围

GitHub Pages 当前只从专用 `gh-pages` 分支根目录发布。该分支不继承私有资料的提交历史。发布前检查 `public` 构建中的文件清单和实际图片，只同步审查通过的公开输出。不要把仓库根目录、`main`、成员包、`site/generated/` 或调查原文直接用作 Pages 发布源。更新后核对 Pages 所指的提交，并以未登录浏览器访问两个网址。

- [公开研究首页](https://felixjiashengfu.github.io/chengdu-canada-metal-research/)
- [公司站中文入口](https://felixjiashengfu.github.io/chengdu-canada-metal-research/company/)
- [公司站英文入口](https://felixjiashengfu.github.io/chengdu-canada-metal-research/company/?lang=en)

## 询价入口

公开公司站可直接打开[中文询价单](https://felixjiashengfu.github.io/chengdu-canada-metal-research/company/#inquiry)或[英文询价单](https://felixjiashengfu.github.io/chengdu-canada-metal-research/company/?lang=en#inquiry)。客户在清单中添加产品，进入确认页填写联系方式并同意用途后才能提交。提交成功会返回可复制的询价编号。验证服务不可用时，可返回清单复制后交给联系人。

`overview.py` 仅在 `public` 构建中装配提交页、样式、脚本和联网限制。脚本只在指定的 GitHub Pages 路径启用。更改公开域名时需同时调整来源白名单、页面连接策略、Turnstile 域名和链接测试。客户资料、微信应用密钥、后台入口邀请和员工登录码不写入静态文件。服务配置见[后台说明](../orders/README.md)。

成员版和单文件版均保留离线编辑。JSON 草稿用于恢复，CSV 用于交换，复制和打印供线下沟通。草稿保存在用户选择的本地位置，不应提交至仓库。
