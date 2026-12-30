# 站点图像与标识

## 研究概览

研究页沿用既有的多伦多、材料和焊接示意图。首图原件是 `site/assets/toronto.webp`，保留原比例与 WebP 回退。官网、通用预览和解压版共用小屏与宽屏两种 AVIF，浏览器按视口选择。在仓库根目录安装现有的 `site/tests` 开发依赖后，运行 `node site/tools/research-assets.cjs` 可重建两种尺寸。普通 Python 构建不联网，也不重新编码。

国内项目封面 `site/assets/station.webp` 由立圣的车站现场照片 `site/company/assets/station/detail-20.webp` 裁切压缩而成，1800 × 900 像素，不对应名单中的具体项目。

中国页横幅 `site/assets/china.webp` 取自立圣的站厅现场照片 `site/company/assets/station/detail-13.webp`，裁切为 2000 × 882 像素，另存 `china.avif`。它说明产品类型，不对应名单中的具体项目。

美国页封面 `site/assets/america.webp` 由程序绘制，画的是虚构的城市天际线，不是任何真实街区。场景和相机写在 `site/tools/cover/scene.glsl`，运行 `node site/tools/cover/render.cjs cover.png` 可重新渲染，成品在此基础上提亮后导出为 WebP 和两档 AVIF（`america-wide.avif`、`america-small.avif`）。

首页三张国家卡片用 `station-card.avif`、`toronto-card.avif` 和 `america-card.avif`，由对应的 WebP 裁成 5:6 竖幅，每张不超过 27 KB，手机首屏不必下载大图。

## 公司资料

公司站收录 55 张现场图片。原有 50 张涵盖门窗、护栏、钣金件及车站设施。新增 5 张展示地铁出入口弧形玻璃罩棚、入口柱脚、站厅玻璃分隔栏和装饰格栅的两个视角。原图位于 `site/company/assets/works/` 和 `site/company/assets/station/`。相册对应关系、图注和取景范围在 `site/company/station.js`，审核清单在 `site/tools/company.py`。旧文件名继续提供给曾收到链接的客户。门店图单独维护，不计入上述 55 张。

门店正面图 `assets/works/storefront.webp` 是基于门店实拍资料调整的正面视图。对照斜拍原片及入口局部，用 ImageGen 辅助调整了右侧金属竖牌的比例和字形。沿用门头及公司全称，实际尺寸以现场为准。预览与竖牌放大共用这一版本，原始斜拍参考照片未加入公开构建。更新时同步校对 `index.html` 中的尺寸和竖牌 SVG 视窗、`home.css` 与 `chapters.css` 的比例，以及 `works.css` 的放大布局。网页会按图片内容自动更新版本参数。

`assets/previews/` 下的 640 像素封面、160 或 288 像素缩略图、720 像素门店预览和 1120 像素指南首图均从已有图片生成。首页横幅第一张为 `banner`（宽屏）与 `banner-small`（850 像素以下），优先使用 AVIF，不支持时加载同名 WebP。横幅换图时，同步修改 `site/tools/company.py` 的 `BANNER`、`site/company/station.js` 的 `heroSlides`、模板中的首图地址和 `previews.sh`。窄屏轮播的后三张使用对应的 1120 像素封面，载入失败时尝试一次原图。产品指南在手机上优先使用 640 像素版本，钣金定制保留横向裁切的 `49-guide`。404 页复用 `hero.webp` 与 `hero.avif`。更换原图后，在具备 libwebp 的 `cwebp` 与 Node 的环境中，从仓库根目录运行 `npm ci --prefix site/tests` 和 `sh site/tools/previews.sh`。仅重建 AVIF 时使用固定版本的 Sharp。该脚本按相册已有视窗生成雨棚预览，保留原始文件，不打包照片元数据。日常 Python 构建直接复用这些图片。目录中没有现场照片的 D1 至 D3、C1、C3 使用自绘的产品示意图标。
格栅全景、纹样、扶手接头和截水沟四处另备清晰示意图，存放于 `assets/views/`。相册支持对照原片。示意图用于识别部件，纹样、连接方式及规格按实样和图纸确认。其余局部取景由相册的 SVG 视窗控制。离线版内嵌图片，无需网络。

中文名片 `site/company/assets/contact.png` 和英文名片 `contact-en.png` 均为 1800 × 1080 横版。微信和 WhatsApp 联系码分别为 `qr-wechat.png`、`qr-whatsapp.png`，取自联系人提供的原码，保留码点和中央标志。页面、放大查看和名片共用同一组联系码。只收录二维码及其留白，个人主页截图不进入仓库。名片中的网址以文字印出。

在仓库根目录运行 `npm ci --prefix site/tests`，再用 `node site/tools/contact-cards.cjs ../new-cards` 从首页公开信息和两枚原码生成双语名片。输出目录须为空。发布前应从两张成品名片和官网实际页面分别扫码，比对原始分享链接，并核对中英文姓名职务、邮箱、电话、微信和注册地址。复核后替换图片及 `site/tools/company.py` 中的校验值。旧版审阅页的名片和 `previews/lisheng/build.py` 校验值也需同步更新。

`site/company/mark.svg` 为本站设计的 LS 字母组合，`site/brand.svg` 为研究页面设计的图形标识。二者均由矢量路径绘制，未经商标登记核查。页面中的实景不等同于特定公告所涉项目的履约证明。

## 中文字体

研究页的楷体取自[霞鹜文楷 GB](https://github.com/lxgw/LxgwWenKaiGB) Medium 1.530，由 LXGW 在 Klee One 基础上制作，采用 SIL Open Font License 1.1，可以免费商用和随网站分发。许可规定改动后的字体不能沿用原名，所以裁切后的文件改名为 Lisheng Kai，原作者的版权声明保留在字体文件内，许可全文见 [assets/kai-OFL.txt](assets/kai-OFL.txt)。

字体文件是 `site/assets/kai-core.woff2`、`kai-home.woff2`、`kai-research.woff2`、`kai-names.woff2` 和 `kai-offline.woff2`，由 `site/tools/make_kaiti.py` 从 npm 包 `lxgw-wenkai-gb-web` 裁切。最后一个只放进离线资料包。

## 项目分布图

公司首页采用[天地图·北京标准地图服务](https://beijing.tianditu.gov.cn/bzdt/)提供的[中国地图原图](https://beijing.tianditu.gov.cn/bzdt/img/homeimg/china.jpg)。自然资源部监制，底图审图号 GS（2016）2923 号。原图为 800 × 604 像素，完整保存在 `site/company/assets/china-gs2016-2923.jpg`，保留原有图例、南海诸岛附图和署名。联网版从本站加载，离线版内嵌同一份原图。`site/tools/company.py` 的 `MAP_DIGEST` 用于检查原图是否发生变化。

地图旁的城市索引和图上的按钮由 `site/company/portfolio.js` 的 `cityList` 同步生成。`at` 对应原图上城市符号的像素位置，仅用于按城市查阅项目，不代表施工现场坐标。17 项工程中，14 项可以归到 7 座城市。成德线、成眉线车站项目计入成都，煎茶车辆段依据公开报道归入成都。其余 3 项保留在工程列表中。更换底图时请重新核对来源、使用要求、审图号、图幅、城市位置和校验值。

## 版式参考

首页的版块顺序和比例按公司要求参考了一家钢构企业的官网（2026 年 12 月）。文字、照片、图标和标识均为立圣自有或本仓库绘制，未使用该网站的素材。

资质与认证参考[东南网架](https://www.dongnanwangjia.com/ryzz.html)和[金螳螂](https://www.goldmantis.com/about/company-profile)按类别列示资质的方式。项目分布参考[中建六局城建公司](https://6bcj.cscec.com/gywm/ywfb/)的业务分布栏目，使用上列公共底图和立圣自己的项目资料。

## 地图

研究站复用原研究按 Natural Earth 省界生成的地图，公开版只保留地理形状和汇总数字。来源及许可见[研究署名说明](../research/lisheng-eastern-canada-20261227/ATTRIBUTION.md)。

## 幕墙分层图

首页的分层图由 `site/explore.js` 按坐标绘制，没有使用图片。它只说明七类材料的大致位置，不对应西江河项目的实际节点。

## 示意图

以下图像由内置 ImageGen 工具生成，转换为 WebP 后供网站使用。未使用外部图片生成服务或命令行 API。研究站城市天际线、型材与焊接封面，以及公司站工程材料栏的四幅图为示意图。公司现场相册独立使用企业提供的照片。

### `site/assets/toronto.webp`

A single ultra-wide cinematic 3:1 panoramic architectural editorial photograph, edge to edge. Toronto waterfront at the very end of golden hour, early blue hour. From high up right alongside a sleek glass curtain-wall tower overlooking Lake Ontario, looking across the harbour to the Toronto skyline. The main subject in the rightmost 32 percent is a very close, sharply detailed oblique perspective of the building's reflective dark steel-blue glass facade with crisp repeating slim brushed silver aluminium mullions and horizontal transoms, strong diagonal perspective, catching luminous warm apricot and pale gold streaks of sunset and soft reflected cloud. One continuous facade rising out of frame at the upper and right edges. In the open space immediately left of this facade, at about 62% width of frame, one clear and recognizable slender CN Tower stands out with a detailed downtown skyline on the far shore, just starting to twinkle, and layered soft glowing salmon and orange sunset clouds on the horizon behind. Horizon about 70% of image height. Broad calm deep-blue water below with delicate reflections. Left third is quiet open dark blue sky and water with only a distant dim low shoreline — deliberately subdued and atmospheric for type to be added later. Deep navy, slate blue and muted cyan palette, glowing warm light near the right. Professional architectural photography for a premium printed industry journal, real-world glass reflections and natural subtle film grain, full photographic detail, no illustration. Horizontally elongated photo. No lettering, no text, no type, no graphics, no signage, no logos, no people, no borders, no interface.

### `site/assets/profiles.webp`

An exceptionally wide 3:1 landscape panoramic industrial editorial photograph. Precise macro still life of silver aluminium curtain-wall extrusion profiles in a dark metalworking factory, a finite neat organized small stack of bright satin brushed aluminium window and mullion sections, closely spaced geometric hollow cross-sections and grooves facing diagonally toward the viewer on the right, long parallel lengths receding to the top-right. At least two unmistakeable hollow rectangular metal box profiles. Oblique three-quarter from above, beautiful silver light on cut ends, subtle bronze-orange rim highlights and deep steel navy shadows. The product detail is concentrated in the middle-right third of the frame. Left 45 percent of the frame is a simple soft-focus dark blue slate workbench, receding into an out-of-focus factory in the deep background. One coherent composition with the sharp detail on the right and dark open negative space on the left. Premium architectural engineering journal, tactile and photoreal, true-to-life machining marks and reflections, cinematic natural side light, realistic straight lines. No words, no labels, no signage, no logos, no typography, no interface or diagrams, no people, no frame.

### `site/assets/welding.webp`

A single ultra-wide 3:1 horizontal panoramic professional industrial editorial photograph. Inside a large Canadian structural steel fabrication workshop. One adult expert welder doing a small bright MIG weld on the flange of a heavy structural steel beam, close up in the right third of frame, facing down and to the left. Wearing correct full face matte black welding helmet with a dark rectangular visor lowered, sturdy dark navy protective flame resistant work jacket and thick tan leather welding gloves, guiding the torch with both hands. Blue-white arc at 67 percent across image at about 65 percent of height throws a modest dramatic fan of fine natural amber sparks. A blue haze of welding smoke in cool blue-grey light, softly blurred factory structure and high industrial windows in background. The left 45 percent is quiet deep midnight blue negative space of out of focus steel beams, softly shadowed, no light sources there. Brilliant cinematic photographic quality, restrained steel blue palette with orange sparks, real skin-free PPE, precise true-to-life work, one continuous scene, no lettering, logos, text, graphic overlays, no interface, no frame.

### `site/company/assets/materials.webp`

A refined industrial design photography contact sheet, perfectly divided into FOUR equal rectangular PHOTOGRAPHS laid out as an exact 2 by 2 grid with no gutters or borders and NO TEXT. Overall aspect ratio landscape 3:2. The four images are individual tightly cropped macro product studies of engineering materials for a high-end architectural metals catalogue. All photographs use the same soft silver-grey neutral studio backdrop and raking softbox light from upper left, elegant precise geometry, convincing texture and small details. The objects in each photograph fill 85 percent of its frame and go off its edges, with no margin. Top left photo: a small stack of parallel charcoal grey galvanized rectangular hollow structural STEEL tubes, with cut ends facing the camera at a three quarter angle, light on the brushed grey cut faces, dark rectangular openings, realistic galvanized metal texture. Top right photo: a cluster of bright satin SILVER ALUMINIUM extrusion window-frame sections, intricate architectural glazing channels and slots clearly visible on the faces of the cut lengths, parallel three-quarter angle. Lower left photo: extremely fine diagonal closeup on the POLISHED EDGES of a neat offset stack of perfectly clear aqua tinted laminated architectural glass sheets with pale blue-green caustics and translucent glossy layers, viewed from above at a shallow angle, sophisticated minimalist. Lower right photo: a CLOSEUP DETAIL of the lower MITRED CORNER of a black anodised aluminium casement WINDOW SASH, modern black hardware and handle, a pane of glazing in smooth dark aluminium channels, not an exploded cross section. Ensure unmistakably different materials in all four shots, realistic and tactile. No type, no captions, no marks, no numbers, no letters, no logos, no frame, no people, no window between panels. All quadrants equal, the four images meet directly at the vertical and horizontal center lines.
