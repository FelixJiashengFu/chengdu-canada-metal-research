[立圣业务系统](../README.md)　/　苹果原生内测工程

<p align="center">
  <img src="Lisheng/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png" width="76" alt="立圣业务">
</p>
<h1 align="center">立圣业务 · iPhone 与 iPad</h1>
<p align="center">
  <strong>员工考勤　·　询价跟进　·　报价收款</strong><br>
  SwiftUI　/　iOS 17 起　/　1.0.0（1）
</p>

<p align="center">
  <a href="Lisheng.xcodeproj">Xcode 工程</a>　·
  <a href="TestFlight/README.md">员工内测清单</a>　·
  <a href="TestFlight/BetaNotes.md">测试说明</a>　·
  <a href="https://github.com/FelixJiashengFu/chengdu-canada-metal-research/actions/runs/52612948397">Xcode 验证记录</a>
</p>

**当前为员工内测工程，尚未开放 TestFlight 邀请。** 日常办公可继续使用[在线业务系统](https://lisheng-rfq.molastria.workers.dev/admin/)和[手机主屏版](../APP.md)。

<p align="center">
  <a href="Screens/clock.png"><img src="Screens/clock.png" width="236" alt="员工在示例门店确认上班，打卡页显示回执"></a>
  <a href="Screens/dashboard.png"><img src="Screens/dashboard.png" width="236" alt="负责人工作台显示待跟进、询价和待收款"></a>
  <a href="Screens/site.png"><img src="Screens/site.png" width="236" alt="负责人新增打卡地点，初始半径 200 米"></a>
</p>

上图为 iPhone 17 模拟器实测截图，客户、金额和点位均为虚构样例。点击可查看原图。另可查看 [iPad 报价](Screens/quote-ipad.png)、[大字体与深色模式](Screens/large-text.png)及 [iPhone SE 横屏打卡](Screens/landscape.png)。

## 用三种身份试用

在装有 iOS 模拟器的 Xcode 26 或更新版本中打开 [Lisheng.xcodeproj](Lisheng.xcodeproj)，选择共享方案 **Lisheng**、iPhone 或 iPad 模拟器，再按 ⌘R。工程仅依赖 Apple 系统框架。模拟器无需开发者团队、真实员工账号或现场位置。

| 登录页入口 | 可走通的操作 |
| --- | --- |
| 员工演示 | 选门店或工地，确认上班，核对回执，确认下班，查看本人记录 |
| 业务同事演示 | 跟进客户、制作报价、登记收款，打卡页只显示本人记录 |
| 负责人演示 | 工作台查看待办，从询价转入业务单，跟进、报价、登记收款，查看客户及分币种统计 |
| 负责人演示 → 打卡 | 新增地点，使用模拟位置，调整默认 200 米半径，筛选员工并导出考勤表 |

演示数据仅在本次会话生效。点“我的 → 退出演示”可清空并切换角色。导出到文件的副本由使用者保管。**使用真实邀请或个人登录码会连接正式后台，写入对公司生效。** 演示无需输入登录码。账号维护、通知设置和高级管理保留在网页版。

### 员工首次开通

1. 负责人在“我的 → 员工与权限”选择打卡员工或业务同事，单独把个人开通链接交给本人。
2. 本人在登录页选择“首次开通或忘记登录码 → 使用个人开通链接”，粘贴链接，在本机生成登录码，保存到自己的密码管理器，再确认开通。也可继续使用原来的 Safari 开通方式。
3. 若连接未建立，请联网后用原来的资料重试。若提交后未收到明确回执，请先用刚保存的登录码核对。只有后台明确未识别该码时，才会再次提供手动开通选项。遗失登录码时，请负责人核实身份后在网页版重新开通。

## 验证

- 在 Xcode 按 ⌘U 运行 XCTest 与 XCUITest。测试使用内存样例，覆盖登录状态、角色隔离、考勤、重试、询价、业务单、报价及收款。
- 在本目录运行 `bash Tools/verify-ios.sh`，用本机可用的 iPhone 和 iPad 模拟器运行测试，并构建未签名的 iOS Release 版本。终端会列出结果目录。模拟器应用仅供模拟器使用。
- 仓库的 [iOS 手动校验](../../.github/workflows/apple-check.yml) 使用只读权限，按需运行。结果含模拟器截图和测试摘要，不上传至 Apple。
- 在手动校验里选 `current` 运行常规机型，选 `compact` 检查 iOS 18 的第三代 iPhone SE 和 iPad。若在本机运行 `LS_IOS_PROFILE=compact bash Tools/verify-ios.sh`，请先在 Xcode 中安装相应模拟器。
- Mac 只看演示时可运行 `bash Tools/make-mac-preview.sh`，再打开命令最后列出的应用。这个版本不提供正式登录，使用当前机器生成的本地签名，仅供本机演练。

### 模拟器实测

每款模拟设备运行相同的 36 项单元测试和 7 项界面测试，含横屏打卡、切回前台、深色大字体与权限隔离。四款设备共执行 **172 次，零失败、零跳过**。点击机型可查对应的 Xcode 记录。

| 模拟设备 | 系统 / Xcode | 通过 |
| --- | --- | ---: |
| [iPhone 17](https://github.com/FelixJiashengFu/chengdu-canada-metal-research/actions/runs/52612948397) | 26.5 / 26.6 | 43/43 |
| [iPad mini（A17 Pro）](https://github.com/FelixJiashengFu/chengdu-canada-metal-research/actions/runs/52612948397) | 26.5 / 26.6 | 43/43 |
| [iPhone SE（第三代）](https://github.com/FelixJiashengFu/chengdu-canada-metal-research/actions/runs/52612942902) | 18.6 / 26.3 | 43/43 |
| [iPad（第十代）](https://github.com/FelixJiashengFu/chengdu-canada-metal-research/actions/runs/52612942902) | 18.6 / 26.3 | 43/43 |

真机目标已用 Release 配置完成未签名构建。正式签名、真实 GPS 边界、面容或指纹登录及现场网络需按[真机清单](TestFlight/README.md#四真机验收)另行验证。

### 与后台联合验收

从完整仓库的 `orders` 目录执行以下命令，需安装 Node.js、npm 和 macOS Swift 工具链。仅下载苹果工程时可直接在 Xcode 运行上面的独立测试。

```sh
npm ci
bash apple/Tools/verify-worker.sh
```

脚本先核对 37 个产品和 1,508 组报价计算，再构建本地 Worker。它在临时数据库内执行 50 组响应解码与 77 个 Swift 双向请求，包括 11 次故意丢弃成功写入的回执。检查个人邀请、重复记录、点位切换、客户变更后的旧报价、分笔结清、多收 1 分及结单后的过期操作。样例无需公司账号或真实定位。

## 正式打卡与资料保护

只在确认打卡或负责人选择“使用当前位置”时申请一次位置。员工原始坐标供服务器即时验距，考勤记录保存打卡点、时间、距离和误差。负责人设置的点位中心会保存。定位和网络未确认时请先核对记录，应用不离线排队补交。

登录会话在内存中保留。本人可选用本机钥匙串和面容或指纹快捷登录，主动退出会移除快捷登录。不得将个人登录码、开通链接、客户资料、员工记录或签名材料提交到仓库。
