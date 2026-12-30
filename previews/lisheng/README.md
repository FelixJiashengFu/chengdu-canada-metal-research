[中美加金属研究](../../README.md)　/　[现行站点](../../site/README.md)　/　历史审阅

# 立圣金属官网 · 历史审阅版

**5 类场景　·　17 项工程　·　47 张实拍　·　34 种产品**

> [!NOTE]
> 这里保留早期内部审阅用的单文件版本。查看最新产品、现场示意图或提交询价，请前往[立圣金属官网](https://www.cdlishengmetal.com/)。请勿转发历史审阅包。

![历史单文件页面的真实首页，顶部显示内部审阅标记，主图为不锈钢扶手与玻璃连接件](../../docs/images/preview-home.webp)

## 选择预览方式

- **手机**　[演示视频](wechat/tour.mp4)和[微信长图](wechat/overview.jpg)展示首页、实拍、项目与门店。视频录自本地审阅文件。
- **电脑**　[下载单文件](preview.html?raw=true)后用浏览器打开 `preview.html`，试用相册、项目筛选和本地清单。GitHub 文件页只显示源码。
- **现行网站**　进入[产品目录](https://www.cdlishengmetal.com/#catalogue)或[现场示意图](https://www.cdlishengmetal.com/#closeup)查当前产品规格、构件标注与询价方式。

<details>
<summary><strong>展开手机分图 · 4 张历史画面</strong></summary>

| [01　首页与轨道交通](wechat/01-home.jpg) | [02　门窗与护栏实拍](wechat/02-doors.jpg) |
| --- | --- |
| [![首页与工程场景](wechat/01-home.jpg)](wechat/01-home.jpg) | [![西安南飞鸿商贸中心等工程现场](wechat/02-doors.jpg)](wechat/02-doors.jpg) |
| **[03　工程名录](wechat/03-projects.jpg)** | **[04　门店与入口竖牌](wechat/04-store.jpg)** |
| [![17 项工程名录](wechat/03-projects.jpg)](wechat/03-projects.jpg) | [![门店正面示意和入口竖牌](wechat/04-store.jpg)](wechat/04-store.jpg) |

</details>

## 版本范围

- **实拍归属**　西安南飞鸿商贸中心对应金属框双扇玻璃门。西安云拓中心另列为平开门。
- **门店资料**　门店正面为 AI 辅助示意。在“关于立圣”可放大入口竖牌。视频里的原片核对入口只保留在原电脑。自检照片、门店原片和临时邀请均未收入此目录。
- **本地清单**　可整理、导出和打印。页面不会提交订单或发送微信。电子名片提供微信、WhatsApp 和官网二维码。

## 重建与验证

历史版源码在 [company/](company/)，独立于[正式官网构建](../../site/README.md#本地构建)。如需重建，从仓库根目录安装测试依赖后进入此目录。构建会改写历史版 `preview.html`。

```sh
npm ci --prefix site/tests
cd previews/lisheng
python3 -X utf8 -B build.py
NODE_PATH=../../site/tests/node_modules node verify.cjs preview.html chrome
```

以上命令适用于 macOS 或 Linux。已安装 Edge 时，可将 `chrome` 换成 `msedge`。验证脚本在断网模式下检查五种屏宽、相册、筛选与本地清单。

[返回研究首页](../../README.md)　·　[查看现行网站维护说明](../../site/README.md)
