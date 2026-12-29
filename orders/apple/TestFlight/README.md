[立圣业务](../README.md)　/　员工内测准备

# 员工 TestFlight 内测清单

当前方案为 iPhone 与 iPad 共用的 **立圣业务 1.0.0（1）**。工程可以直接在模拟器验证。本仓库不含团队 ID、签名密钥、员工个人链接或测试账号。没有把构建上传给 Apple。

## 一、选对邀请方式

| 测试人员 | 建议方式 |
| --- | --- |
| 已有 App Store Connect 应用访问权的开发、管理人员 | 设立受限内部测试组，在测试组里指定构建和成员 |
| 普通员工 | 建外部测试组，仅用指定员工邮箱邀请，关闭公开链接。首次外部构建需按 Apple 提示提交 Beta 审核 |

公司内部试用和 Apple 的“内部测试员”是不同概念。员工无需获得公司的开发者管理权限。计划邀请普通员工时，上传时不要选择 **TestFlight Internal Only**。员工能否查看订单仍由业务系统中的账号权限决定。

参阅 Apple 的[内部测试员](https://developer.apple.com/cn/help/app-store-connect/test-a-beta-version/add-internal-testers/)和[邀请外部测试员](https://developer.apple.com/cn/help/app-store-connect/test-a-beta-version/invite-external-testers/)说明。

## 二、在有团队权限的 Mac 上归档

1. 确认公司的 Apple Developer Program 团队有效，负责打包的人可在 Xcode 中选择该团队，且具备相应 App Store Connect 权限。在 Apple 后台确认可用的明确 App ID，创建或选择同标识的 iOS 应用记录。`com.cdlishengmetal.work` 为工程预设，尚未核实注册状态。
2. 使用符合 [Apple 当前上传要求](https://developer.apple.com/news/upcoming-requirements/) 的 Xcode 及 iOS SDK。打开 `Lisheng.xcodeproj`，选 `Lisheng`。可在 `Config/Local.xcconfig` 覆盖团队、标识和新构建号。这个文件已被 Git 忽略，示例如下。

```xcconfig
DEVELOPMENT_TEAM = YOUR_TEAM_ID
LS_BUNDLE_ID = com.cdlishengmetal.work
CURRENT_PROJECT_VERSION = 1
```

3. 将示例替换为已确认的 Team ID、注册的 Bundle ID 和未使用的构建号。每次再次上传都要核对构建号。证书和私钥由 Xcode 或受控钥匙串管理，不要放进工程。
4. 分别选择一个 iPhone 和一个 iPad 模拟器，每个目标按一次 ⌘U。再用受控测试设备核实[真机项目](#四真机验收)。选择通用 iOS 真机目标，执行 **Product → Archive**。打开 Organizer，核对团队、应用标识、版本和签名，先执行 **Validate App**。
5. 确认授权后，选择 **Distribute App → App Store Connect → Upload**。按实际实现和组织要求回答加密、隐私、内容权利等问题。此仓库没有代替公司做合规声明。[Apple 的上传步骤](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)
6. 等待 Apple 完成处理，填写 [Beta 描述及测试重点](BetaNotes.md)，指派构建，只邀请约定的人员。内测完成后在 TestFlight 中管理测试人员并停用不再需要的构建。撤销测试资格不等同于停用业务账号。

## 三、上传前核实数据处理

- 使用测试包的员工可能连接**正式后台**。未获授权的演练一律使用“员工演示”或“负责人演示”。审核演示使用虚构项目和模拟点位。不要把正式员工码、邀请链接或截图里的真实个人资料发给测试员或审核人员。
- 复查 [PrivacyInfo.xcprivacy](../Lisheng/Resources/PrivacyInfo.xcprivacy)。定位用于本次范围核验及负责人保存门店中心。考勤时钟通过系统运行时长估算界面时间差，最终班次按后台时间登记，原因码为 [35F9.1](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype)。
- 业务系统处理登录身份、姓名、联系资料、项目、报价和收款信息。应用不使用广告跟踪或第三方分析 SDK。位置、审核日志、导出及保留期限由公司结合后台和实际使用再核对。App Store Connect 的[隐私问卷](https://developer.apple.com/help/app-store-connect/manage-app-privacy/manage-app-privacy/)需单独确认。
- 由公司提供可接收反馈的邮箱、审核联系人、隐私政策和支持链接，核验现场员工告知流程。遇到审核需要登录的场景，先提供演示路径；如需专门测试账号，单独在隔离环境开通。

## 四、真机验收

下面是待真机核对的项目。模拟器结果不替代实际打卡和钥匙串测试。

| 场景 | 期望结果 |
| --- | --- |
| 小屏、横屏、iPad 分屏、深色和大字号 | 按钮可触达，金额和单位可辨认，表单随键盘滚动 |
| 本人登录与快捷登录 | 错码能纠正，主动退出后快捷入口清除，换账号不会沿用上一份快捷登录 |
| 切换应用与返回 | 客户、报价或邀请单弹窗在后台被遮挡，返回后可继续操作 |
| 负责人现场定位 | 选“使用当前位置”，核实名称和读数，再设置半径。初始 200 米，可调 50 至 2,000 米 |
| 员工打卡 | 确认后仅定位一次。拒绝、取消、低精度、范围外均不显示成功。上下班分别核对时间和个人记录 |
| 弱网、跨日和重复点击 | 未得明确回执先核对。已登记的班次、报价和收款无重复，跨午夜按成都上班日归档 |
| 报价与导出 | 中英双语含税及另加税与网页版一致。导出只保存在批准位置，末页含最后一条明细和约定 |
| 权限和对账 | 员工仅见本人打卡；负责人筛选和导出后核对总数、币种及实收余额 |

**停止条件**　出现重复记录、归属错误、金额不一致或未授权资料显示时，停止分发该构建，保留脱敏的版本号、复现步骤和时间。先使用[现行网页版](https://lisheng-rfq.molastria.workers.dev/admin/)核对状态，再决定后续操作。
