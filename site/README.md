[中美加金属研究](../README.md)　/　网站

# 立圣金属官网与研究站

**37 种产品　·　17 项工程　·　55 张现场图片**

[中文官网](https://www.cdlishengmetal.com/) · [English](https://www.cdlishengmetal.com/en/) · [研究站](https://www.cdlishengmetal.com/research.html) · [构建](#本地构建) · [测试](#验证) · [发布](#正式发布)

[![立圣金属官网首页，展示工程实景、产品目录、工程项目与企业资料入口](../docs/images/lisheng-home.webp)](https://www.cdlishengmetal.com/)

## 横向浏览与首页入口

| 顶栏入口 | 中文 | English | 内容 |
| --- | --- | --- | --- |
| 关于立圣 | [发展历程](https://www.cdlishengmetal.com/about/) | [About Lisheng](https://www.cdlishengmetal.com/en/about/) | 2007 年成立、2022 年材料采购成交、2025 年许可及认证、工程与服务 |
| 产品体系 | [产品体系](https://www.cdlishengmetal.com/products/) | [Products](https://www.cdlishengmetal.com/en/products/) | 五类产品可逐页查看。可按分类打开目录、对比产品、看照片和填写询价清单。 |

点击年份或产品分类、左右箭头，或用触屏、鼠标拖动、触控板横滑。用键盘时，左右方向键切换，标签上的 Home、End 跳到首尾。系统启用减少动态效果时即时切换。

- [首页纵向产品区](https://www.cdlishengmetal.com/#applications)保留搜索、场景和多选功能。[公司简介与登记信息](https://www.cdlishengmetal.com/#about)仍可通过旧链接访问。
- [门窗系统](https://www.cdlishengmetal.com/products/?slide=doors)和[许可及认证](https://www.cdlishengmetal.com/about/?slide=2025)可直接分享。切换语言保留当前页，浏览器后退可返回离开时的位置。在同一页面实例内切换两个栏目和首页会保留询价清单，跨文档刷新仍遵循原有暂存规则。
- 右侧微信与 WhatsApp 图标、联系区与电子名片共用一个双语弹窗。打开后可保存原码、打开对应聊天链接或复制付经理的微信号或电话。

## 现场示意图

在[现场示意图](https://www.cdlishengmetal.com/#closeup)按场景找照片，点击编号查看构件与关联产品。共 **4 类场景、10 张示意图、41 个标注**。“查看全图”可打开大图。

<p align="center">
  <a href="https://www.cdlishengmetal.com/?diagram=fins&amp;point=3#closeup"><img width="27%" src="../docs/images/mobile-grille.webp" alt="手机示意图选中装饰格栅的 3 号底部回弯"></a>
  <a href="https://www.cdlishengmetal.com/#product-M4"><img width="32%" src="../docs/images/mobile-glass.webp" alt="M4 玻璃详情选择双片钢化夹胶"></a>
  <a href="https://www.cdlishengmetal.com/#inquiry"><img width="32%" src="../docs/images/mobile-rfq.webp" alt="示例项目的询价清单已带入双片钢化夹胶，数量为 36 平方米"></a>
</p>
<p align="center"><sub>手机视图　·　格栅构件、玻璃选型与示例清单</sub></p>

| 操作 | 可以复现的结果 |
| --- | --- |
| [看格栅底部回弯](https://www.cdlishengmetal.com/?diagram=fins&point=3#closeup) | 选中 ③，查看构件说明和关联产品。复制点位链接，切换到[英文版](https://www.cdlishengmetal.com/en/?diagram=fins&point=3#closeup)核对同一位置。 |
| [看地铁出入口罩棚](https://www.cdlishengmetal.com/?diagram=arch#closeup) | 查看弧形立柱、竖向边框和玻璃安装位。也可在[产品目录](https://www.cdlishengmetal.com/#catalogue)搜“黑立柱加玻璃”，定位 `R20`。 |
| [试选玻璃规格](https://www.cdlishengmetal.com/#product-M4) | 选“双片钢化夹胶”，点“加入询价清单”，再查看清单。规格自动带入。图中手动填入 36 平方米，未提交。 |

示意图链接仅含图片编号、点位及语言路径。产品链接不会带入他人的选型、数量或项目资料。实际规格以设计图与双方确认为准。

## 产品选型与询价

[![官网产品对比同时展示 D1 平开门、D2 地弹门和 D3 感应门的适用位置、规格与量尺要求](../docs/images/door-comparison.webp)](https://www.cdlishengmetal.com/#compare-D1,D2,D3)

- 首页搜索按空格分词，可组合中英文、用途与编号。完整编号和产品名排在前面。搜索与对比在浏览器中完成。切换分类或勾选“仅在线询价”不会清空已选产品。
- [门窗对比示例](https://www.cdlishengmetal.com/#compare-D1,D2,D3)支持 2 至 3 个不同编号。分享只复制规范网址和编号片段，不含项目资料、数量、联系信息和来源参数。五类指南的常用对比在 `tools/guides.py` 的 `COMPARISONS` 中维护，每个编号必须出自相应分类。
- 从对比加入清单会跳过已有产品。同一产品需要多种规格时，用“复制一行”再修改。批量添加前检查剩余容量，超过 100 行时整批不添加。数量按单位分别汇总，用整数处理六位小数，空白保留为待定。

| 清单内容 | 提交方式 |
| --- | --- |
| 只有 R1–R12、M1–M7 | 这 19 个编号支持官网在线询价，确认后留存单号回执。 |
| 含任意 R13–R21、D1–D5 或 C1–C4 | 整单切换到微信。客户核对后手动复制、发送。移除这些产品后恢复在线入口。 |
| 解压资料包或单文件公司站 | 保留本地编辑、草稿、CSV、复制和打印。 |

<details>
<summary><strong>清单暂存、复制与清除规则</strong></summary>

- 默认只保留当前页面内存中的清单。在官网主动勾选“在此标签页暂存清单”后，本标签页的 `sessionStorage` 会保存现有草稿格式中的四个项目字段和产品行。不会持久化联系表单、同意选项或验证信息。备注可能包含客户自行填写的敏感内容，共用设备请勿开启。
- 取消勾选、清空清单或成功取得线上回执时删除暂存。微信复制没有线上收单回执，须自行清除。浏览器禁用存储时，仍可导入和下载 JSON 草稿。

成员版和单文件版均保留离线编辑。JSON 草稿用于恢复，CSV 用于交换，复制和打印供线下沟通。草稿保存在用户选择的本地位置，不应提交至仓库。

</details>

## 询价入口

[联系我们](https://www.cdlishengmetal.com/#contact)提供带原始标志的微信和 WhatsApp 联系码、公司邮箱和快速询价表单。客户可在独立表单中写明需求，选附一个不超过 1 MB 的 PDF、JPG 或 PNG。只有核对内容、同意使用并确认提交后，表单才会发送到现有收单台。单号回执和产品清单独立管理。未启用脚本或离线使用时，保留直接联系及邮件入口。

公开公司站可直接打开[中文询价单](https://www.cdlishengmetal.com/#inquiry)或[英文询价单](https://www.cdlishengmetal.com/en/#inquiry)。客户在清单中添加产品，进入确认页填写联系方式并同意用途后才能提交。提交成功会返回可复制的询价编号。验证服务不可用时，可返回清单复制后交给联系人。

`overview.py` 为 `public` 与 `production` 构建装配提交页和联网限制。脚本只在 `https://www.cdlishengmetal.com` 的首页、旧公司入口及中英文横向浏览页启用。更改公开域名时需同时调整来源白名单、页面连接策略、Turnstile 域名和链接测试。客户资料、微信应用密钥、后台入口邀请和员工登录码不写入静态文件。服务配置见[后台说明](../orders/README.md)。

## 本地构建

在仓库根目录使用 Python 3.10 及以上版本。生成器仅用标准库，不联网，输出目录须新建或为空。下列五种输出相互独立。只预览正式官网时，执行第一条构建命令即可。

```sh
python3 -B site/build.py --edition production --out ../company-release
python3 -B site/build.py --edition public   --out ../pages-preview
python3 -B site/build.py --edition private  --out ../member-portal
python3 -B site/build.py --edition company  --out ../company-portable
python3 -B site/build.py --edition checkout --out ../repo-preview
```

| 版本 | 输出和使用方式 |
| --- | --- |
| production | 正式域名站，从根路径访问。保留域名、验证和索引文件。 |
| public | 研究首页与 `company/`，供旧路径预览、兼容测试和本机模拟收单。 |
| private | 含完整索引和 26 个资料文件的离线包。解压后打开 `index.html`。名称沿用历史用语，不提供访问控制。 |
| company | 样式、脚本、照片和双语名片内嵌于 `index.html`，可单独打开。访问外部公告及二维码目标需联网。 |
| checkout | 生成 9 个使用相对路径的文件。复核后更新仓库根目录 `index.html` 和[生成目录](generated/)。依赖完整仓库的原始资料与图片。 |

发布目录中请保留 `.nojekyll`、`CNAME`、百度验证文件、`robots.txt` 和 `sitemap.xml`。

在仓库根目录运行以下命令，然后打开 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。本地预览不会向正式收单台提交询价。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory ../company-release
```

## 页面和资料

| 要改什么 | 维护入口 |
| --- | --- |
| 公司首页与产品 | [company/](company/) 的 `app.js` 初始化并切换语言，`interface.js` 负责导航、弹窗和复制，`catalogue.js` 处理搜索与对比，`details.js` 渲染产品详情和现场示意图。 |
| 横向浏览 | [company/pages.js](company/pages.js) 管理网址、返回位置和同页切换，[company/chapters.js](company/chapters.js) 管理年份、分类、手势与操作。[tools/chapters.py](tools/chapters.py) 提供独立入口、页面标题和禁用脚本时的链接。 |
| 清单、暂存与联网 | [inquiry.js](company/inquiry.js) 处理清单与导出，[drafts.js](company/drafts.js) 校验与暂存，[submit.js](company/submit.js) 仅用于联网收单。 |
| 公开研究页 | [overview.html](overview.html) 和 [public.js](public.js) 提供中英文研究概览及企业分布地图。 |
| 研究页左右切换 | [views.js](views.js) 把每个栏目做成独立页面，管理顶栏、二级栏目、滑动方向、网址、后退位置、手指拖动和方向键，样式在 [views.css](views.css)。禁用脚本时按网址锚点显示对应栏目。 |
| 美国部分与三国对比 | [tools/america.py](tools/america.py) 读取[美国数据表](../research/us-market-20261230/README.md)并校验，模板是 [sections/america.html](sections/america.html)、[sections/compare.html](sections/compare.html) 和 [sections/markets3.html](sections/markets3.html)，交互和样式在 [america/](america/)。 |
| 中文字体 | [tools/kaiti.py](tools/kaiti.py) 把楷体按用到的字分成五个文件并写入各页样式，[tools/make_kaiti.py](tools/make_kaiti.py) 在新增汉字后重新裁切，字表是 [assets/kai.json](assets/kai.json)。 |
| 首页共用交互 | [sections/](sections/) 提供片段。[explore.js](explore.js)、[explore-data.js](explore-data.js) 与 [explore.css](explore.css) 管理省份、幕墙、章节图、通话时间、术语及小题。数量来自构建汇总。 |
| 离线入口与索引 | [根目录首页](../index.html) 由 [portal.html](portal.html)、[portal.js](portal.js)、[search.js](search.js) 和研究资料生成。检索目标包括省份、产品、企业、章节、检查项和出处。 |
| 阅读器 | [generated/](generated/) 为生成结果。名单、翻页、术语、进度与现金曲线工具见 [study-extension-list.js](study-extension-list.js) 和 [guide-extension-tools.js](guide-extension-tools.js)。 |
| 构建与发布 | [tools/](tools/) 按清单生成各版网站。[overview.py](tools/overview.py) 负责通用预览，[production.py](tools/production.py) 负责正式站。 |

## 更新公司内容

**示意图与产品选项**

- 在 [company/notes.js](company/notes.js) 的 `closeUps` 中维护中英文标题、分类、图片编号和点位。坐标按整张示意图的百分比填写，`crop` 两个值分别是可视区域的上缘和高度。更新图片后请逐一核对编号位置。
- 产品的 `types` 提供双语选型参考。更新产品编号、名称或计量单位时，同时检查 [收单产品表](../orders/src/products.mjs)。项目案例和点位的产品关联分别由 `portfolio.js` 和 `notes.js` 管理。
- 官网照片和品牌资料见[图片与标识说明](ASSETS.md)。README 截图单独保存在 [docs/images](../docs/images/)，不加入官网发布目录。更新截图时请实际打开对应构建或本地演示，勿使用客户资料。

<details>
<summary><strong>产品资料、页面样式、相册与双语模板</strong></summary>

- [company/products.js](company/products.js) 中的 JSON 数组供中英文产品目录、详情、清单和静态指南共用。保留产品编号，按中、英顺序填写 `label`、`hint`、`what`、`use` 和 `tip`，搜索别名放入 `aliases`。新增类别要在 [tools/guides.py](tools/guides.py) 分配指南，并在 [company/catalogue.js](company/catalogue.js) 的 `families` 中登记名称。没有实拍也不属于材料示意图的产品，可在模板放置 `drawing-编号` 矢量图标。
- 首页各版块的样式集中在 [company/home.css](company/home.css)，颜色变量在 [company/style.css](company/style.css) 开头。弹窗、清单和目录的样式在其余文件。横幅四张图的标题与说明在 [company/station.js](company/station.js) 的 `heroSlides`，第一张须与模板中的主标题一致。宽屏下横幅每 6.5 秒切换，访客操作后停止，系统设为减少动态效果时不自动切换。
- 项目、场景和城市分布在 [company/portfolio.js](company/portfolio.js)，背景资料、证书、标准和流程在 [company/notes.js](company/notes.js)，相册及产品关系在 [company/station.js](company/station.js)。修改图片请参阅[图片与标识说明](ASSETS.md)。
- 公司模板的 `data-en` 只用于纯文字节点。对应占位符、可访问名称、替代文字紧挨着 `data-ph`、`data-label`、`data-alt`。英文页由构建器直接生成，在浏览器中切换语言会保留已填写的清单。
- 正式首页把合并后的 CSS 写入页面，延迟执行带版本标识的脚本。选型页和 404 页内嵌压缩后的指南样式并校验内容摘要。保留 `guide.css` 兼容旧链接。新增文件须同时登记在 [tools/company.py](tools/company.py) 的资源清单与模板，检查单文件离线版。直接编辑发布目录里的 `website.js` 或 `website.css` 会在下次构建时丢失。

</details>

<details>
<summary><strong>证照、项目依据与联系资料</strong></summary>

公司资料取自企业提供的营业执照、建筑业企业资质证书、安全生产许可证和三项管理体系认证证书。页面只写企业级别的业务范围与证载日期。证书有效性仍需按发证机构和监督审核结果核实。证件原图、个人身份、账户、印鉴、税务材料及原始投标文件不进入站点。

首页证照入口和“资质与认证”栏目共用同一份详情。更新时应同时核对 [company/index.html](company/index.html) 的公开摘要、[company/notes.js](company/notes.js) 的证载范围、起止日期及核实平台。只记录到期日的证书保留单个日期。页面不根据设备日期推断证书状态。项目地图的底图来源、审图号和城市归类见[图片与标识说明](ASSETS.md#项目分布图)。

`products.js` 里的产品说明是通用选型知识，不代表库存、认证或已完成的供货。工程背景取自公开报道，按项目名称查得，只介绍整个项目。引用的网址须同时列入 [site/tools/company.py](tools/company.py) 的 `CITED`，否则测试不通过。

项目公示分开标明成交与推荐。实景照片用于说明产品类型，不能据图将具体站点、后续供货或施工验收归到某一公告。公司对外电话为 +86 182 0047 5850，微信号为 18200475850，邮箱为 info@cdlishengmetal.com。更新后请同步复核微信和 WhatsApp 二维码、名片、拨号与邮件链接、电子联系人、打印抬头、产品指南和双语页面的结构化数据。

门店图注用“立圣金属门店”，图像来源与处理说明见 [ASSETS.md](ASSETS.md)。实景与公告的对应关系请分别核对。业务系统中的编号白名单由 [orders/src/products.mjs](../orders/src/products.mjs) 维护。

</details>

## 2026 年 12 月 30 日研究更新

研究页改为中国、美国、加拿大三国口径。顶栏以白色为主，点击栏目时整页左右滑动，不再沿一条长页面往下滚。

| 顶栏 | 二级栏目 | 锚点 |
| --- | --- | --- |
| 概览 | | `#home` |
| 中国 | 工程项目、市场与规则 | `#china`、`#china-context` |
| 美国 | 市场、关税测算、准入规则、各州与企业 | `#us`、`#us-duty`、`#us-rules`、`#us-states` |
| 加拿大 | 市场数据、产品对照、六省分布，离线版另有采购证据 | `#market`、`#match`、`#provinces`、`#procurement` |
| 中美加对比 | 市场与规则、通话时间 | `#compare`、`#calls` |
| 工程 | 幕墙拆解、工程手册、术语与小题 | `#facade`、`#journey`（离线版 `#handbook`）、`#terms` |
| 资料 | | `#members`（离线版 `#library`） |

- 旧链接照常可用。锚点落在某个栏目里面时，先打开该栏目，再停在对应位置。浏览器后退会回到离开时的滚动位置。
- 触屏在页面中部横向拖动可翻到相邻栏目，屏幕两侧各留 26 像素给系统的返回手势。图表、滑块和可横滚的表格不响应翻页。系统启用减少动态效果时即时切换。
- 关税测算可直接链接到一类货品，例如 `research.html?duty=window#us-duty`。填写的完税价格只留在当前页面。
- 公开网页只显示美国企业样本的分类数量，名单收在离线版。正文引用的数字由 `america.py` 从表格代入，模板里不手写。

### 中文楷体

研究页、市场简报和离线资料包的中文统一用楷体，数字和英文仍用 Helvetica 或 Arial。公司首页和产品页不受影响。多数安卓手机没有楷体，所以字体随网页下发，不靠访客的设备。

- 字体文件只收页面用到的字，共 1,949 个。首屏只下载约 62 KB，访客第一次点按、滚动或按键后再取其余栏目的字，项目名单用到的字在打开名单时才取。英文页只为语言按钮下载 1 KB。
- 手机首次打开中文研究页的传输量因此从约 252 KB 增至约 315 KB，之后由浏览器缓存。
- 改动文案后运行 `python3 -B site/tests/verify.py`。提示缺字时，按 [tools/make_kaiti.py](tools/make_kaiti.py) 开头的三条命令重新裁切，再重建各版本。平时构建不需要联网，也不需要字体工具。
- `views.cjs` 会逐个核对 16 个页面里的中文，确认浏览器实际画出来的是这套楷体。

字体来源与许可见[图片与标识说明](ASSETS.md#中文字体)。

## 2026 年 12 月 29 日研究更新

官网的研究入口为 [中文](https://www.cdlishengmetal.com/research.html) 与 [English](https://www.cdlishengmetal.com/en/research.html)，各有一份可打印的六页简报。旧版 `?lang=en` 继续可用。公司站和收单接口单独维护。本轮统计版本、可复现脚本与企业补充查询见[研究说明](../research/eastern-markets-20261229/README.md)。

- [tools/markets.py](tools/markets.py) 从三个提取表读取数值，验证时间轴、统计档位、CN 子集与数据总数。企业产品证据只编译为省份、主营方向、同类与部分相关的标志组合及其频数。公开构建不放入企业、商号、证据编号或登记资料。
- [markets/series.js](markets/series.js) 计算区间、同比和导出原值，`plot.js` 与 `market.js` 生成图表和等价表格。图内可点击或拖动，也可聚焦后按方向键、Home 或 End 逐点读取。自选区间最长 12 个月。
- [markets/pack.js](markets/pack.js) 用最短集合覆盖计算需要查阅的档案下限，`match.js` 做产品交集或并集。复算时固定“同类”阈值并报告缺项。切换普通筛选的“部分相关”不会改变拆分计算。
- [tools/brief.py](tools/brief.py) 和 [markets/brief.css](markets/brief.css) 从相同快照生成双语简报，打印采用 A4。快照更新时需重审解读段落、贸易措施、引用、链接与自动化测试基准。
- [tools/domestic.py](tools/domestic.py) 把[国内项目](../research/china-projects-20261229/README.md)的四张表编译成名单与汇总，检查产品编号、日期、双语字段和出处。[domestic/projects.js](domestic/projects.js) 负责表格、筛选、导出和直达链接，样式在 [domestic/projects.css](domestic/projects.css)，版块模板是 [sections/domestic.html](sections/domestic.html)。完整名单按语言分成 `assets/china-projects.js` 和 `assets/china-projects-en.js`，访客滚动到该版块附近才下载当前语言的一份。正式站给两份都加版本号和完整性校验值。投标截止日按北京时间判断，过期的招标自动移出“可投标”。
- 国内项目可直接链接到一条记录，例如 `research.html?cn=CN-001#china`。筛选链接使用 `cn-family`、`cn-owner`、`cn-stage`、`cn-area` 和 `cn-basis`，不带关键词。
- `study-bundle.js` 在离线阅读器中解析白名单参数，提供多项筛选、补充证据卡和逐项导出。档案补充引用来自 [reviews.json](../research/eastern-markets-20261229/reviews.json)，不更改原始研究和校验清单。官网复制的链接只带公开筛选字段。

## 验证

在仓库根目录，先完成[本地构建](#本地构建)，再运行下面的检查。静态校验使用 Python，浏览器套件使用 Node.js、Playwright 和已安装的 Chrome。Linux 请先设置 `LC_ALL=C.UTF-8` 以处理中文下载名。

```sh
python3 -B canada-construction-entry/methods/verify.py
python3 -B site/tests/verify.py
python3 -B site/tests/production.py ../company-release
npm ci --prefix site/tests
npm --prefix site/tests run format:check
node site/tests/production.cjs ../company-release chrome
node site/tests/field-details.cjs ../company-release ../company-portable chrome
node site/tests/company-flow.cjs ../company-release chrome
node site/tests/reader-flow.cjs ../company-release ../member-portal chrome
node site/tests/phone-widths.cjs ../company-release ../member-portal chrome
node site/tests/mobile.cjs ../company-release
node site/tests/quote-routes.cjs ../company-release chrome
node site/tests/browser.cjs ../pages-preview ../member-portal
node site/tests/browser.cjs - .
```

- **数据与链接**　核验章节、原始数据、PDF 摘要、检索目标、引用和产品统计，确认公开研究页不含加方和美方企业名称。国内项目另按名单重算每格数字，并拒绝电话和邮箱。
- **官网与离线包**　浏览器覆盖 37 种产品、17 项工程、7 类材料、17 章和 28 个术语。`browser.cjs` 可传 `msedge` 作为第三个参数。
- **询价与后台**　使用 `node site/tests/quote-routes.cjs ../pages-preview chrome` 检查两种询价方式。该测试使用本地公开构建并阻止订单请求。部署到 GitHub Pages 后可将目录参数改成 `--live`，只读取公司站的静态文件。临时测试链接、私人审阅包和收单服务目录均不在发布清单内。
- **发布清单**　发布校验检查正式目录、产品分组、域名、双语和规范链接、站点地图、结构化数据、内部跳转与收单来源。浏览器套件拦截所有请求，使用本地文件和模拟验证组件。要复测更多内核，可运行 `site/tests/node_modules/.bin/playwright install webkit firefox`，再把 `production.cjs` 最后的浏览器参数分别改为 `webkit`、`firefox`。Chrome 额外运行 axe。发布前还应使用读屏软件抽查动态状态、焦点返回和图片替代说明。

`production.cjs` 同时运行 `chapters.cjs`、`company-profile.cjs` 和 `buyer-journey.cjs`。横滑页测试覆盖移动端触摸、鼠标拖动、键盘、前进后退、全目录映射、扫码入口、禁用脚本的备用链接及清单保留。`company-profile.cjs` 检查五项证照的证载日期、核实链接、信用代码复制、键盘焦点与七座城市的项目切换，`buyer-journey.cjs` 检查搜索词序、对比链接、不同单位、从详情加行、暂存与清除、存储不可用及 99 至 101 行边界。收单成功后清除暂存另由 `orders/tests/browser.cjs` 在生产构建副本和本机模拟库上检查。

<details>
<summary><strong>研究页专项测试与统计模型</strong></summary>

发布前从仓库根目录运行以下检查。测试模拟本机站点与剪贴板，不访问业务接口。

```sh
node site/tests/views.cjs ../company-release ../member-portal chrome
node site/tests/domestic.cjs ../company-release ../member-portal chrome
node site/tests/market-model.cjs ../company-release
node site/tests/research.cjs ../company-release ../member-portal chrome
node site/tests/research.cjs ../company-release . chrome
node site/tests/mobile.cjs ../company-release --research
```

市场专项回归可追加 `chrome`、`webkit` 或 `firefox` 作为第三个参数。2026-12-29 版覆盖 320、390、768、1024 与 1440 像素，测试统计切换、日期校验、内容搜索、双语跳转、链接、导出、拆分与离线明细。模型测试独立核对 528 种统计视图、342 个自选月份区间、20,460 组产品筛选及 420 个拆分案例。

`views.cjs` 检查楷体、左右滑动和美国部分：滑动方向、前进后退与停留位置、连续点击、方向键、手指横拖、减少动态效果、停用脚本、带编号的直达链接和手机菜单，按公布税率逐项重算 12 种产品在三种货值下的关税，核对图表排序、规则筛选和导出行数，并用 axe 检查两种语言的全部 16 个页面。

</details>

## 加载策略和回归测试

- [全站屏宽测试](tests/phone-widths.cjs)覆盖 20 个官网规范网址、404 页和 4 个离线入口。每个页面连续切换 19 种视口，检查页宽、导航、图表触控区和关键标题。可将参数 `chrome` 换成 `webkit` 或 `firefox`。
- [官网交互](tests/company-flow.cjs)核对首图与全图回退、目录按需下载、选型、跨语言重试与清单恢复。[离线阅读与统计](tests/reader-flow.cjs)核对超时重试、市场简报、章节跳转及现金流水。
- [生产构建压缩](tools/compact.py)只用于正式发布，调整 CSS、脚本和地图路径的编码。指南和 404 的样式摘要由构建器写入页面，勿手改输出文件。

- 官网研究页内置非住宅投资、HS 761010 和全部经营地点数据。其他月度序列从同域的 `assets/market-monthly.js` 按需载入。文件由 `tools/production.py` 从同一批统计表生成，版本与完整性校验值写入双语页面。载入期间隐藏旧数字并禁用导出，失败可重试。不可单独替换数据脚本。
- 解压版与仓库版保留完整月度序列。打开搜索时才载入本地索引，加载失败仍有快捷入口。重建工程手册请先执行 `python3 -B canada-construction-entry/methods/build.py`，再构建 `checkout` 并同步根目录首页与 `site/generated/`。只重建网页时不需改动原始调查资料。
- `tests/resilience.cjs` 验证数据请求延迟和失败、快速切换、跨日和夏令时、图片回退、长询价单、搜索索引重试、检查单阅读器与流水。使用独立浏览器上下文，本地模拟网站和文件故障。第三个参数可换成已安装的 `webkit` 或 `firefox`。

### 移动端性能复测

`mobile.cjs` 在回环地址提供 gzip 静态文件，使用本机 Chrome、390 × 844 视口、2 倍像素密度、125 毫秒延迟、每秒下载 220000 字节、上传 125000 字节及 4 倍 CPU 降速。每次运行创建三个独立浏览上下文，输出首次内容绘制（FCP）、最大内容绘制（LCP）、累计布局偏移（CLS）、资源清单与传输量的中位数。对比版本时请保持环境一致，注意真实访客和其他网络条件下的表现会有差异。

在仓库根目录用同一版本的正式和离线构建运行以下命令。性能测试逐个执行，避免多个浏览器同时争用处理器。

```sh
node site/tests/resilience.cjs ../company-release ../member-portal chrome
for profile in home en products en-products about en-about research en-research doors en-doors railings en-railings materials en-materials custom en-custom transit en-transit brief en-brief 404; do
  node site/tests/mobile.cjs ../company-release "--$profile" || exit 1
done
for profile in member handbook reader member-brief; do
  node site/tests/mobile.cjs ../member-portal "--$profile" || exit 1
done
```

各入口的传输量预算在 `tests/mobile.cjs` 顶部。测试同时检查页面错误、HTTP 错误、布局偏移，以及初次加载是否提前下载了搜索索引或扩展月度序列。输出中的 `dom` 是 DOMContentLoaded 事件结束时间，`blocking` 是观测期内各长任务超过 50 毫秒部分的合计，单位均为毫秒。

<details>
<summary><strong>历史性能对照与取舍 · 仅供相同环境复测时参考</strong></summary>

### 2026-12-29 本机对照

对照版本为 `5100604`。以下是用 Chrome 159、390 × 844 视口、4 倍 CPU 降速与限速网络，从本机提供 gzip 文件时的三次冷启动中位数。实际访问受网络、设备和缓存影响。成员资料包以本机静态服务测传输量，双击打开时资源从磁盘读取。

|页面与指标|调整前|调整后|
|---|---:|---:|
|中文官网首页 LCP|556 ms|476 ms|
|中文官网首页传输|138,198 B|139,450 B|
|中文研究页传输|177,807 B|122,289 B|
|中文门窗指南传输|约 55 KB|约 31 KB|
|成员首页传输|约 710 KB|约 191 KB|
|工程手册 CLS|0.727|0|
|业务后台登录页传输|约 59 KB|约 39 KB|

首页脚本移到正文后，给首图优先使用带宽。试过在文档头提前请求脚本，首图显示更慢，未采用。首页增加了轮播失败回退和清单校验，首次传输略有增加。窄屏上依次查看另外三张轮播图片，正常加载共用 211,314 字节的封面，原图合计 835,804 字节。

首次查看其他投资或进口序列时还需载入约 59 KB 的压缩数据。中英文切换和同页重复筛选复用已加载的序列。研究页 LCP 在两次测试间变化不足 10 毫秒，主要收益是减少首次传输。目录和相册的原图、查询明细和导出内容均保留。

询价单保留原有输入框，只更新受影响的行号和关联说明。曾试用 `content-visibility: auto` 跳过不可见行的布局，WebKit 快速滚动后撤销按钮出现位置偏移，已取消该做法。长清单的回归包含删除、复制、撤销、双语切换、无效草稿与分单位合计。

在本次性能调整之前，研究功能上线时曾采用下文相同的移动网络和 CPU 设置，Chrome 159 各测三次。原版研究页 LCP 中位数为 1,460 ms，传输 259,074 字节。增加数据后使用两档 AVIF 与内联样式，最终生产目录的 LCP 为 780 ms、FCP 为 568 ms、CLS 为 0，传输 178,084 字节。该结果只用于相同环境下对照。浏览器、缓存、硬件和实际网络均会改变结果。

下表为早期首页首图与内联样式的独立试验。各组来自当时功能相同的本地构建。

|试验|LCP 中位数|结论|
|---|---:|---|
|新增功能后，沿用外部样式与 WebP 首图|716 ms|对照|
|只改 AVIF 首图|840 ms|放弃单独替换|
|仅内联首页样式|536 ms|保留|
|内联首页样式并优先使用 AVIF|472 ms|保留两项，支持 WebP 回退|

当时的正式版本地对照为 672 ms，完成门店照片按需加载、文字重排和浏览器回归后测得 440 ms。英文与中文首页的 HTML 会随内联样式变大。脚本和选型页样式仍按独立资源缓存。检查移动端传输量和布局稳定性时，以复测结果为准。

</details>

## 正式发布

GitHub Pages 的源是 `company-home` 分支根目录。只同步 `production` 构建。发布前拉取最新远端提交，在独立工作树内核对变动，运行 `python3 -B site/tests/production.py <工作树目录>` 做逐文件比对，再以快进方式推送。请保留现有域名、验证文件和历史图片链接。发布异常时可在该分支回退本次发布提交并重新验证。研究原文、完整搜索索引、预览包、订单后台都不进入官网构建。

- [中文首页](https://www.cdlishengmetal.com/)与[英文首页](https://www.cdlishengmetal.com/en/)直接提供正文。`/company/` 和旧名片的 `?lang=en` 链接继续可用。
- [公开研究概览](https://www.cdlishengmetal.com/research.html)采用独立的双语研究模板，站点地图同时收录两个研究页和两份简报。离线资料包与网站发布清单分开维护。
- [站点地图](https://www.cdlishengmetal.com/sitemap.xml)列出两个首页、两组双语横向浏览页、五组双语产品指南、两种语言的研究页与市场简报，共 20 个规范网址。[抓取规则](https://www.cdlishengmetal.com/robots.txt)指向该地图。百度验证材料在 `site/domain/`，原样发布。
- 发布后核对 Pages 构建提交、首页正文、旧链接和询价入口，再到[百度普通收录](https://ziyuan.baidu.com/linksubmit/index)按配额提交可直接访问的规范网址。提交与实际收录是两个状态。不要把平台的 API 凭据写入项目或网站。

[返回研究首页](../README.md)　·　[业务后台部署与维护](../orders/README.md)　·　[历史审阅版](../previews/lisheng/README.md)
