[中美加金属研究](../../README.md)　/　[工程手册](../README.md)　/　复核方法

# 数据口径与复核

**2026-12-27 UTC**　·　[测算输入](../data/scenarios.csv)　·　[基准结果](../data/baseline.csv)　·　[逐笔流水](../data/cashflows.csv)　·　[来源索引](../data/sources.csv)

用同一组输入核对网页与 CSV，再追溯法规或统计的版本。金额除注明外均为加元，示例只用于比较假设。

## 计算模型

**如何从 577,320 算到 715,286.96？** 在[离线手册](../index.html?raw=true)的“资金测算”中载入 B 档混合班组，保留 6 人、24 周、开票后 65 天回款。第 28 天首次开票，第 93 天首次到账。

| 计算项 | 金额（加元） |
| --- | ---: |
| 第 14 周经营现金缺口峰值 | 577,320.00 |
| 加上冻结现金 | 50,000.00 |
| 加上风险准备 | 46,056.00 |
| **含质押及准备** | **673,376.00** |
| 加上税金缓冲 | 41,910.96 |
| **含税金缓冲** | **715,286.96** |

税金缓冲按两期非留置进度款乘以 13% 的示例税率计算。

![实际测算页的回款压力比较，35、65、95 天回款分别对应第 63、93、123 天首次到账](../../docs/images/payment-delays.webp)

网页按整加元显示，对账请使用 CSV 中保留两位小数的金额。点“逐笔现金流水”可展开收支，点“导出本次流水 CSV”可保存当前参数的结果。

<details>
<summary><strong>字段、时间顺序与模型限制</strong></summary>

- [scenarios.csv](../data/scenarios.csv) 中 `_CAD` 表示金额，`per4w` 表示每四周。比例用小数保存，网页以百分数输入。每人每周按 40 小时计，不含加班。
- [baseline.csv](../data/baseline.csv) 中 `prestart` 为开工前支出，不含受限担保。报价为税前金额，启动、发薪、差旅和融资项目不得重复计入。
- `peak_pre_receipt` 是经营缺口峰值。加 `collateral`（冻结现金）与 `reserves`（风险准备）得到 `cash_facility`。再加税金缓冲得到 `with_hst_bridge`。
- [cashflows.csv](../data/cashflows.csv) 从第 0 天记录 `prestart`、`week_start`、`invoice`、`payment` 和 `illustrative_release`。示例假定完工后第 112 天释放留置款，同日先收后付。
- `net_cash_excl_collateral_reserve_sales_tax` 为累计流入减累计支出，负数表示尚未弥补的缺口，不含冻结担保、准备及销售税。`holdback_receivable` 为未收留置。内部计算保留精度，输出按分展示。
- 可单独设置报价、回款延时、现金担保、留置和整笔非居民服务预扣。只有部分服务适用时需拆分付款后重排。预扣不预测退款或最终应纳税额，税金缓冲仅作压力测试。

</details>

## 本地复核与重建

从仓库根目录执行。Python 3.10 及以上即可，使用标准库，无需网络。

```sh
cd canada-construction-entry
python3 -B methods/verify.py
```

[校验脚本](verify.py)读取 3 档输入、9 组结果和 360 条流水，核对章节、检查项与来源。编辑正文、模板或数据并通过校验后，在同一目录执行以下命令重建单文件手册。该步骤会改写 `canada-construction-entry/index.html`。

```sh
python3 -B methods/build.py
```

[构建脚本](build.py)将章节、数据、交互脚本和打印版式内嵌到同一文件。打印时可选全部资料或指定部分。更新整套离线入口还需按[网站构建说明](../../site/README.md#本地构建)重建 `checkout`。

## LMIA

将 2026 年[第一季](https://open.canada.ca/data/en/dataset/90fed587-1364-4f33-a9ee-208181dc0b97/resource/4ee7a4e0-ffc3-47af-94e7-30929d1eeb67) 与 [第二季](https://open.canada.ca/data/en/dataset/90fed587-1364-4f33-a9ee-208181dc0b97/resource/2b94f80d-fa27-4d2e-9b90-6f67fe69bf50) 的英文工作簿按季度顺序交给[复算脚本](recount_lmia.py)。脚本只读第一张表，筛选职业代码 `72106`，按业务地点和渠道汇总。境外总部保留单列。

| [分组表](../data/lmia-72106.csv) | 获批 LMIA | 获批岗位 |
| --- | ---: | ---: |
| 第一季度 | 179 | 232 |
| 第二季度 | 172 | 229 |
| **合计** | **351** | **461** |

将示例文件名替换为两个本地文件的实际路径。在上一步的手册目录运行，全部分组吻合时输出 `All grouped counts match the report.`

```sh
python3 -B methods/recount_lmia.py tfwp_2026q1_pos_en.xlsx tfwp_2026q2_pos_en.xlsx
```

两季直接相加，不按公司去重。原数据未披露部分姓名记录、拒绝申请和雇员国籍，不能据此估算入境人数或成功率。

## 法律及政策

[资料索引](../data/sources.csv)有 330 个编号，包含同一机构的不同入口与少量报价。按项目适用的法律、规例和生效令核对官方指南，再查主管机构及实际合同。日期栏优先给出生效日、公告日、表版或页面更新日，资料不足时列查阅日。办理时请保存递交日适用版本。

原调查最后一轮直连检查有 **17 个编号**未取得 HTTP 200，含访问限制、跳转和临时网络错误。网页可访问性和规定效力须分别判断。请按资料标题与编号核对现行文本。

<details>
<summary><strong>展开旧链接的备用入口与原调查日期说明</strong></summary>

- C28、C34、C51、M14、M15、R10 为联邦法库。另参阅 C02、C29、M01、M12、R09 和司法部相应法名条号。
- P21 有 P31 的同文备用入口。P25、P30 为安省工程师主管机关。R04 为阿省土地登记清单，可交叉核对 R02、R03 和 R43 适用范围。
- R31、R34、R38 为大西洋工伤机构。T30、T33 为省税务页面。Z28、Z30 为中国法律页面，Z17 有相同法律的司法机关文本，劳动合同另参见 Z09、Z11。
- 统计工作簿和动态 IRCC 数据即使访问返回 200 也会更新。M30 的 work / CN 快照值为 5 weeks，lastupdated 为 2026-12-09。不采用同期 study / CN 的 7 周。M09 为 2026 年 11 月平均工作日，二者不代表共同申请队列，也不能做成功率预测。

对魁省简化低工资期限、PEI 焊工小时、NB 安全焊缝和资格证层次、BC 快速付款法生效日期等差异，应取得适用项目的书面结论。对外投资与工程备案分开核对。

</details>

[返回手册](../README.md)　·　[第 14 章 · 报价](../chapters/14-pricing.md)　·　[第 15 章 · 现金流](../chapters/15-cash.md)
