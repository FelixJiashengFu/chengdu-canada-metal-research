[中加金属研究](../../../README.md)　/　[六省调查](../README.md)　/　数据

# 企业数据与字段

**12 张 CSV 表　·　1 份 JSON　·　2026-12-27 UTC**

[查看研究报告](../REPORT.md)　·　[下载工作簿](../research.xlsx)　·　[结构化数据](research.json)　·　[署名与许可](../ATTRIBUTION.md)

在[离线资料包](../../../README.md#从这里开始)首页打开“资料下载”，选择“十项产品对照表”即可预览前 5 行。预览只显示部分列和截短的文字，请下载完整表格做筛选。

![离线资料下载区预览十项产品对照表，显示前五份档案及产品判断](../../../docs/images/csv-preview.webp)

## 跟一条记录查证据

用 [ON-003 · Alumicor](../provinces/ON-01.md#on-003) 串起四张表。CSV 使用带 BOM 的 UTF-8，建议把编号、日期、信用代码及 HS6 按文本导入。一个单元格有多个网址时以空格分隔。

1. **定位**　查 [companies.csv](companies.csv) 的 `记录号`。`ON-003` 在 Toronto，经营组合为 `B016`。同组另有 `NS-009`、`QC-029`。
2. **筛选**　查 [matrix-wide.csv](matrix-wide.csv) 的产品列。`CW` 幕墙与 `M7` 铝门窗为“同类”，`M3` 铝型材为“部分”，`M4` 玻璃为“未核”。
3. **核对**　查 [matrix.csv](matrix.csv) 的 `记录号` 和 `项目代码`。选择 `ON-003` 和 `CW`，阅读理由与判断限制。加方依据为 `S0007`，成都依据为 `C04`、`C06`。
4. **追溯**　查 [sources.csv](sources.csv) 的 `来源号`，核对 `S0007` 的标题、原网址、整理日与适用范围。再看[核查册第 52 页](../pdf/README.md)。

为什么这份档案的“七项同类数”只有 **1**？该列只统计 `M1` 至 `M7`。`CW` 是幕墙系统，`W` 是隔离网，`T` 是站务设施，三者另列。

## 复现三项产品筛选

在完整离线版“企业名录”中选中 **CW 幕墙、M4 安全玻璃、M7 铝门窗**，设为“同时满足全部”和“仅同类产品”。结果为 **8 条分省记录，7 个经营组合**。点“导出逐项证据”可保留每项的判断和出处。

![三项产品同时筛选后显示 8 条分省记录、7 个经营组合及首批匹配档案](../../../docs/images/product-filter.webp)

<details>
<summary><strong>用 Python 从原始 JSON 得到同一结果</strong></summary>

从本目录运行，只读本地数据，无需额外依赖。

```sh
python3 - <<'PY'
import json
from pathlib import Path

data = json.loads(Path("research.json").read_text(encoding="utf-8-sig"))
items = ("CW", "M4", "M7")
rows = [r for r in data["rows"] if all(r["matrix"][k] == 2 for k in items)]
print(len(rows), len({r["group"] for r in rows}))
print(*(r["id"] for r in rows))
PY
```

第一行输出 `8 7`。第二行输出档案编号，可直接在[分省目录](../README.md#six)复查。放宽到“部分”会改变结果。

</details>

## 文件目录

| 数据表 | 数据行数与用途 |
| --- | --- |
| [companies.csv](companies.csv) | **400 行** · 分省档案、业务角色、服务范围、产品与证据编号 |
| [checklist.csv](checklist.csv) | **10,000 行** · 每份档案 25 题，含依据、网址和未核限制 |
| [matrix.csv](matrix.csv) | **4,000 行** · 每份档案 10 项判断，含成都与加方两侧链接 |
| [matrix-wide.csv](matrix-wide.csv) | **400 行** · 每份一行，适合多列筛选 |
| [registry.csv](registry.csv) | **400 行** · 登记及牌照。139 条已匹配，10 条主体对应待核，251 条未匹配 |
| [registry-aliases.csv](registry-aliases.csv) | **213 行** · 魁省其他在用商号，按 NEQ 和名称去重，保留候选主体 |
| [company-notes.csv](company-notes.csv) | **635 行** · 沿革、规模、案例、标准与业务细节。跨省可能重复 |
| [glass-directory.csv](glass-directory.csv) | **115 行** · SGCC 样本和 IGCC/IGMA、IGMAC 厂别，页码按 PDF 物理页计 |
| [imports-2024.csv](imports-2024.csv) | **163 行** · 2024 年主要进口商，按省份档案与 HS6 列示 |
| [public-records.csv](public-records.csv) | **85 行** · 按记录号去重的政府合同与资助协议，币种为加元 |
| [sources.csv](sources.csv) | **1,306 行** · 来源及关联记录，含检索入口、失效地址和访问限制 |
| [chengdu.csv](chengdu.csv) | **41 行** · 成都主体、成交过程、七项物资及两项轨交采购 |

## 连接字段

[research.json](research.json) 以 `rows` 保存企业档案。`sources` 按来源号索引，`gov` 保存政府记录。未核字段可能为空字符串或空列表。

| JSON 字段 | 读法 |
| --- | --- |
| `id`、`p`、`group` | 分省记录号、省码、跨省经营组合。省码为 ON、QC、NB、NS、PE、NL。经营组合只用于研究去重，不可作为官方法人编号。 |
| `sector` | G 幕墙与门窗、P 专项材料与加工、W 隔离网与围界、T 售票亭与服务窗。 |
| `matrix`、`mrefs` | 0 未核、1 部分、2 同类。`mrefs` 给出正向判断的代表来源，结合 `core`、`facts`、`certs` 阅读。数值不表示质量评级。 |
| `r.scope`、`r.lic`、`r.emp` | 主体匹配状态、RBQ 牌照、魁省登记雇员区间。商号与候选主体须分开看。 |
| `public`、`certs`、`imports` | 政府记录标识、认证目录条目和进口商原名及城市。认证按厂别、版次、页码与样本号解释，IG 为中空玻璃简记。 |

来源号前缀分别指成都资料 `C`、通用资料 `G`、企业资料 `S`、资助协议 `A`、联邦合同 `K`、商品名录 `H`。`C12` 是失效旧址，正式依据见 `C11`。

## 使用边界

政府记录采用记录日或协议起始日，金额不能直接相加估算销售。多项商品不代表多个法人。原始政府全库、第三方网页镜像、个人联系人和客户私人资料均未收录。再利用请保留署名，尤其注意魁省登记摘编的 CC BY-NC-SA 4.0 条件。

[查看完整许可](../ATTRIBUTION.md)　·　[返回企业调查](../README.md)　·　[查看后续复核](../../eastern-markets-20261229/README.md#企业证据复核)
