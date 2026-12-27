# 数据目录与使用方法

[总目录](../README.md) · [研究报告](../REPORT.md) · [署名及许可](../ATTRIBUTION.md)

|文件|数据行|用途|
|---|---|---|
|[companies.csv](companies.csv)|400|每省一个经营组合一条，含官网、产品、角色、服务范围、分析和证据编号。|
|[checklist.csv](checklist.csv)|10,000|每条公司档案 × 25 个问题。读者可按记录号筛选。直接依据一列为可用网址，未核项保留限制。|
|[matrix.csv](matrix.csv)|4,000|每条档案 × 10 项，含成都与加方双侧链接。未核说明本次没有正向证据。|
|[matrix-wide.csv](matrix-wide.csv)|400|每条档案一行，适合按产品筛选。七项只计 M1 至 M7。|
|[registry.csv](registry.csv)|400|登记与牌照，含 10 条有明确疑点的主体候选。筛选时分开。|
|[registry-aliases.csv](registry-aliases.csv)|213|魁省在用的其他商号，按 NEQ 和名称去重。部分为候选主体，不能把所有商号归入所列营业品牌。|
|[company-notes.csv](company-notes.csv)|635|逐条拆出的企业历史、规模、案例、标准和业务细节，含具体来源。跨省品牌重复保留同一条披露。|
|[glass-directory.csv](glass-directory.csv)|115|SGCC 产品样本及 IGCC/IGMA、IGMAC 厂别条目。页数为 PDF 物理页。|
|[imports-2024.csv](imports-2024.csv)|163|2024 年主要进口商报告，按省份记录及六位商品代码列示。|
|[public-records.csv](public-records.csv)|85|政府样本按独立记录号去重。金额为加元，日期为记录日期或协议起始日，不能相加估算销售。|
|[sources.csv](sources.csv)|1,306|全部来源与关联记录。来源链接为企业、机构、档案及入口页，含访问限制。|
|[chengdu.csv](chengdu.csv)|41|主体、交易流程、七类物资和两项轨交采购的逐行核查。|

[完整结构化数据](research.json) 内含中文字段说明、企业与证据的嵌套关系。UTF-8 CSV 带 BOM。编号、日期及统一社会信用代码应按文本导入。CSV 中的多网址单元格用空格分隔，浏览原页可使用网页、档案或来源表。

## 连接字段

- 记录号如 ON-003 表示同一组合在某省的一条档案，JSON 中为 id。省码 p 使用 ON、QC、NB、NS、PE、NL。
- 经营组合 group 用于跨省去重。不是官方集团号或法人编号。独立法人与集团、部门、在用商号要分开。相同公司跨省出现不代表全部产品在每地生产。
- 主类别 sector 使用 G、P、W、T。十项矩阵 matrix 为 0 未核、1 部分、2 同类。mrefs 对应正向判断的代表来源，产品详情还应结合 core、facts 和 certs。矩阵不是质量评分。
- r 为登记核对结果，scope 控制是已匹配、未匹配还是主体对应待核。未核的原始 JSON 值为空字符串或空列表。lic 为 RBQ 牌照，emp 只指魁省登记内的雇员区间。
- sources 以标识为键。C、G、S、A、K、H 分别指成都、通用资料、企业资料、资助协议、联邦合同和商品名录。gov 保存政府记录，企业列表 public 为关联标识。C12 是指定失效旧址，正式证据见 C11。
- certs 以目录、厂别、版次、页和样本号解读，IG 为中空玻璃的归类简记。imports 为原名、城市、HS6 及来源。不得把同一公司同时涉及数个商品理解为数个独立法人。

## 使用边界

保留来源署名和原资料的再利用条件，尤其是魁省登记摘编的 CC BY-NC-SA 4.0。详见[完整说明](../ATTRIBUTION.md)。目录未收录原始政府全库、第三方网页镜像、个人联系人和客户私人资料。
