[立圣业务系统](../README.md)　/　手机 APP

# 立圣业务 APP

安卓版和鸿蒙版。登录、打卡、文件、提醒和更新由 APP 自己完成，询价、业务单、报价、客户和统计沿用现有网页。服务器和网页版没有改动，两边数据相同，可以同时使用。

| 手机 | 用哪个 | 目录 |
| --- | --- | --- |
| 荣耀、小米、OPPO、vivo、三星，以及鸿蒙 4 和更早的华为 | 安卓版，安卓 8.0 以上 | [android](android) |
| 鸿蒙 5 和以上的华为 | 鸿蒙版 | [harmony](harmony) |
| iPhone 和 iPad | 苹果版，另一个工程 | [../apple](../apple/README.md) |

## 功能

- **登录**　粘贴开通链接或登录码。可开启指纹登录，密钥留在手机安全硬件里，在“账号与设备”可以移除。手机新增指纹后自动失效。
- **打卡**　点一次读取一次位置，等服务器确认后才显示成功。没有收到确认时先核对，不会重复登记。检测到模拟位置时不能打卡，鸿蒙版要系统 26 以上才能检测。
- **业务**　原有网页去掉重复的菜单后放进 APP。导出的表格和客户附件存进“文件”，报价单用系统打印窗口打印或存为 PDF。
- **文件**　打开、分享、另存、删除。每个账号只看到自己的文件。
- **提醒**　新询价和当天跟进，通知只有数量。安卓版还能提醒上下班打卡。
- **更新**　从公司网站安装的版本可以在 APP 里更新，商店版由商店更新。

提醒靠手机定时检查，安卓约 15 分钟一次，鸿蒙最快 2 小时一次，省电模式下会更晚。要做到即时，需要用公司名义在各手机厂商开通推送服务。

## 上架前必须办的事

**现在的服务器地址不能用于国内上架。** `workers.dev` 在中国大陆[被屏蔽](https://en.greatfire.org/https/workers.dev)，服务器只在境外的应用也[办不了 APP 备案](https://help.aliyun.com/zh/icp-filing/basic-icp-service/user-guide/icp-filing-server-access-information-check)，而国内商店[不能上架未备案的应用](https://www.gov.cn/zhengce/zhengceku/202308/content_6897341.htm)。

1. **开账号**　用公司名义注册各商店和华为开发者账号，主体与营业执照一致。鸿蒙的证书信息从华为后台取得，填备案表时要用。
2. **定签名**　运行 `bash orders/app/tools/make-key.sh ~/立圣签名密钥`。密码自己设，密钥离线存两份。应用名、包名和证书定下后不要再改。
3. **改后台并买服务器**　现在的后台只能运行在 Cloudflare 上，要先改数据库、发邮件、定时任务和访客地址这几处，才能装到普通云服务器。同时用公司名义购买中国内地的云服务器，包年包月累计 3 个月以上，装好后测试，不要开放域名。
4. **备案**　向云服务商提交网站和 APP 备案，填 `备案信息.txt` 里的内容。域名实名要与公司一致。审核最长约 20 个工作日，这期间员工继续用现在的后台。
5. **申请版权证书**　软件著作权或 APP 电子版权证书，名称同样写“立圣业务”。
6. **切换**　拿到备案号后再把域名指向新服务器、迁移数据。新地址写进 `android/gradle.properties` 的 `lisheng.server`，备案号写进 `lisheng.filing`，存放地点写进 `lisheng.storage`，并改好 `legal` 里的隐私政策和共享清单。把 `AppModel.kt` 的 `CONSENT` 加一，员工会重新看到并同意新政策。鸿蒙版在 `harmony/entry/src/main/ets/Config.ets` 改同样几项，然后构建正式包。30 天内办公安联网备案。
7. **提交商店**　先把隐私政策和用户协议放到官网，商店要填网址。准备一个能看到全部功能、只含虚构数据的审核账号。

只供本公司使用时，可以向 [vivo](https://dev.vivo.com.cn/documentCenter/doc/904) 和[华为（限鸿蒙版）](https://developer.huawei.com/consumer/cn/doc/app/agc-help-non-public-release-0000002278016482)申请非公开上架，员工用链接安装。[小米](https://dev.mi.com/xiaomihyperos/documentation/detail?pId=1993)要求公司超过 100 人。荣耀和 OPPO 没有查到同类渠道，只能公开上架。

直接发安装包也会受影响。未备案的应用在多数国产手机上安装时会有提示，华为的增强纯净模式会拦截。

换地址以后，已绑定的指纹需要重新开启。

## 构建

推送后 GitHub 会编译安卓版和鸿蒙版，并在安卓模拟器里走一遍主要流程。结果在仓库的 Actions 页面。

```sh
cd orders/app/android
gradle assembleDirectRelease   # 公司网站下载的版本
gradle assembleStoreRelease    # 国内应用商店
gradle bundleStoreRelease      # Google Play
```

鸿蒙正式包要用华为的 DevEco Studio 打开 `harmony`，选 `harmonyos` 产品，用公司账号的证书签名后构建。GitHub 上生成的鸿蒙包没有签名，只用来检查能否编译，不能装到手机上。鸿蒙版目前没有在手机或模拟器上运行过，提交商店前要先用真机把各项功能走一遍。

正式签名读取环境变量 `LISHENG_KEYSTORE`、`LISHENG_KEYSTORE_PASSWORD`、`LISHENG_KEY_ALIAS`（`lisheng`）和 `LISHENG_KEY_PASSWORD`。没有设置时生成未签名的包。`Trial` 版本用临时密钥签名，只供试用，可与正式版同时安装，但不能升级成正式版。

每次发版把 `lisheng.versionCode` 加一，并改 `lisheng.versionName`。网站下载的版本用 `node orders/app/tools/publish.mjs 安装包 空文件夹 "更新说明"` 生成 `latest.json`，和安装包一起放到官网的 `app/` 目录。官网的发布检查只认固定的文件清单，第一次放之前要先在 `site/tests/production.py` 里放行这个目录。

## 员工申请注销

1. 核实是本人后，先导出这位员工的考勤 CSV，留作法定保存期内的凭证。
2. 在“设置 → 账号与登录”把姓名改为“已注销员工”，再点“停用”。停用后不能改名，顺序不要反。登录码、指纹和登录状态随即删除，以前的跟进和收款记录只显示“已注销员工”。
3. 考勤记录保存期满后，由维护人员删除，编号见申请邮件。

   ```sh
   npx cf d1 query "$DATABASE_ID" --sql "DELETE FROM attendance_shift WHERE member=账号编号"
   ```

## 检查

`orders/app/tests/phone.sh` 在模拟器里安装优化后的安装包，连接本机演示系统，检查登录、附件、打印、打卡、断网核对、通知、指纹和打卡员工权限。所有数据均为虚构。

隐私政策、用户协议和两份清单在 [legal](legal)，两个版本共用。上架前请负责人核对内容，特别是保存期限和服务器地点。
