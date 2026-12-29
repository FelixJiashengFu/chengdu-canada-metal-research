'use strict';
// Reference copy for the detail sheets. Product notes are general trade guidance for preparing a
// request. They do not describe stock, certification or work already completed by the company.
// Figures below were read from the linked pages on 27–28 Dec 2026. They help compare drawings and do not replace design.
const codeNotes={
  guard:{text:['中国 GB 55031-2022 第 6.6.1 条：临空部位栏杆垂直高度不小于 1.10 m。加拿大国家建筑规范第 3.4.6.6 条：疏散楼梯、坡道及平台的护栏不低于 1,070 mm，开口不能让直径 100 mm 的球通过。',
      'China, GB 55031-2022 clause 6.6.1: guards at drops are at least 1.10 m high. Canada, National Building Code 3.4.6.6: guards on exit stairs, ramps and landings are at least 1,070 mm, with no opening that passes a 100 mm sphere.'],refs:['cn-civil','ca-guard']},
  laminated:{text:['中国 GB 55031-2022 第 6.6.2 条：楼梯、阳台、中庭等临空部位的玻璃栏板应采用夹层玻璃。','China, GB 55031-2022 clause 6.6.2: glass balustrades at stairs, balconies and atriums must be laminated.'],refs:['cn-civil']},
  handrail:{text:['中国 GB 55019-2021 第 2.8.1 条：单层扶手高 850–900 mm，双层扶手的下层高 650–700 mm。加拿大 CAN-ASC-2.3 第 5.1.6 条：上层 850–1,000 mm，下层 600–750 mm。',
      'China, GB 55019-2021 clause 2.8.1: 850–900 mm for a single rail, with a second rail at 650–700 mm. Canada, CAN-ASC-2.3 clause 5.1.6: upper rail 850–1,000 mm, lower rail 600–750 mm.'],refs:['cn-access','ca-rail']},
  stairwall:{text:['中国 GB 55031-2022 第 5.3.3 条：靠墙扶手边缘距墙面完成面净距不小于 40 mm。加拿大 CAN-ASC-2.3 第 5.1.6.6 条：扶手上部 270° 范围内至少留 60 mm。','China, GB 55031-2022 clause 5.3.3: at least 40 mm between a wall rail and the finished wall. Canada, CAN-ASC-2.3 clause 5.1.6.6: at least 60 mm clear around the top 270° of the rail.'],refs:['cn-civil','ca-rail']},
  ramp:{text:['中国 GB 55019-2021 第 2.3 节：轮椅坡道纵坡不大于 1:12，通行净宽不小于 1.20 m，每段提升高度不大于 750 mm。','China, GB 55019-2021 section 2.3: wheelchair ramps no steeper than 1:12, at least 1.20 m clear, with no more than 750 mm rise per run.'],refs:['cn-access']},
  door:{text:['中国 GB 55019-2021 第 2.5.4 条：新建和扩建建筑的无障碍门，开启后通行净宽不小于 900 mm，改造时不小于 800 mm。','China, GB 55019-2021 clause 2.5.4: accessible doors give at least 900 mm clear in new and extended buildings, 800 mm in alterations.'],refs:['cn-access']},
  autodoor:{text:['中国 GB 55019-2021 第 2.5.5 条：无障碍自动门开启后的通行净宽不小于 1.00 m。','China, GB 55019-2021 clause 2.5.5: accessible automatic doors give at least 1.00 m clear.'],refs:['cn-access']},
  desk:{text:['中国 GB 55019-2021 第 3.6.4 条：低位服务设施上表面高 700–850 mm，下方留出容膝容脚空间。','China, GB 55019-2021 clause 3.6.4: low service counters are 700–850 mm high with knee and toe space below.'],refs:['cn-access']},
  tender:{text:['这类材料见于西江河项目的公开采购清单。清单列出需求量，不代表最终交付量。','This material appears in the public Xijiang River tender schedule. Quantities there are requirements, not delivered amounts.'],refs:['tender']}
};
const references={
  'cn-civil':[['北京市规划自然资源委 · 标准摘录 2022 年第 3 期','Beijing planning authority · Standards digest 2022-3'],'https://ghzrzyw.beijing.gov.cn/biaozhunguanli/bzzl/202209/P020220929592779805981.pdf'],
  'cn-access':[['北京市规划自然资源委 · 标准摘录 2021 年第 4 期','Beijing planning authority · Standards digest 2021-4'],'https://ghzrzyw.beijing.gov.cn/biaozhunguanli/bzzl/202112/P020211228345970190464.pdf'],
  'ca-guard':[['加拿大国家研究委员会 · 3.4.6.6 护栏条文','National Research Council Canada · 3.4.6.6 Guards'],'https://nrc.canada.ca/en/certifications-evaluations-standards/codes-canada/codes-development-process/public-review/2022/pcfs/nbc20_divb_03.04.06.06._000361.html'],
  'ca-rail':[['加拿大无障碍标准 CAN-ASC-2.3','Accessibility Standards Canada · CAN-ASC-2.3'],'https://accessible.canada.ca/node/454'],
  tender:[['山东高速采购网 · 材料清单','Shandong Hi-Speed procurement · Material schedule'],'http://zbcg.sdhsg.com/article/92933'],
  award:[['山东高速采购网 · 成交公告','Shandong Hi-Speed procurement · Award notice'],'http://zbcg.sdhsg.com/article/94599'],
  cd30a:[['每日经济新闻 · 2025.12.16','National Business Daily · 16 Dec 2025'],'https://www.nbd.com.cn/articles/2025-12-16/4183337.html'],
  cd30b:[['凤凰网 · 30 号线一期亮相','ifeng.com · Line 30 Phase I'],'https://news.ifeng.com/c/8oBzI84miAN'],
  cd8:[['光明网 · 2024.12.18','Guangming Online · 18 Dec 2024'],'https://m.gmw.cn/toutiao/2024-12/18/content_1303926103.htm'],
  s11:[['网易 · 成德线、成眉线进展','NetEase · S11 and S5 progress'],'https://c.m.163.com/news/a/L2UIVVLT0514FD4Q.html'],
  s5:[['人民日报 · 2026.12.03','People’s Daily · 3 Dec 2026'],'https://www.peopleapp.com/column/30053686634-500007813366'],
  sy6:[['沈阳晚报 · 初步设计调整获批','Shenyang Evening News · Revised design approved'],'https://finance.sina.cn/2023-03-02/detail-imyinyii7765765.d.html'],
  b1:[['天津经济广播 · 2026.04.10','Tianjin Economic Radio · 10 Apr 2026'],'https://finance.sina.cn/2026-04-10/detail-inhtyrvy1370076.d.html?vt=4'],
  gz13:[['广州市政府 · 开通公告','Guangzhou government · Opening notice'],'https://www.gz.gov.cn/zwfw/zxfw/jtfw/content/post_11159360.html'],
  tfu:[['中国新闻网 · 2021.06.27','China News · 27 Jun 2021'],'https://www.chinanews.com.cn/cj/2021/06-27/9508223.shtml'],
  hz:[['杭州网 · 2026.11.15','Hangzhou Online · 15 Nov 2026'],'https://hznews.hangzhou.com.cn/jingji/content/2026-11/15/content_9371886.htm'],
  jzsc:[['全国建筑市场监管公共服务平台','National construction market supervision platform'],'https://jzsc.mohurd.gov.cn/'],
  cnca:[['全国认证认可信息公共服务平台','National certification and accreditation information platform'],'https://cx.cnca.cn/CertECloud/index/index/page']
};
// Public reports describe the whole line or building, never this company's share of it.
const projectNotes={
  cd30:{place:['成都','Chengdu'],facts:[[['开通','Opened'],['2025 年 12 月 16 日','16 Dec 2025']],[['长度','Length'],['27.76 km','27.76 km']],[['车站','Stations'],['24 座，均在地下','24, all underground']]],
    text:['一期从双流机场 2 航站楼东站到龙泉站，东西向穿过四个区。','Phase I runs east to west from Shuangliu Airport Terminal 2 East to Longquan.'],refs:['cd30a','cd30b']},
  cd8:{place:['成都','Chengdu'],facts:[[['开通','Opened'],['2024 年 12 月 19 日','19 Dec 2024']],[['新增长度','Added length'],['7.61 km','7.61 km']],[['换乘','Interchange'],['龙港站接 19 号线','Line 19 at Longgang']]],
    text:['二期把既有的 8 号线向西南、东北两端延长，开通后全线贯通运行。','Phase II extends the original line at both its south-west and north-east ends.'],refs:['cd8']},
  nanfeihong:{place:['西安','Xi’an'],facts:[],text:['公司提供了这处双扇玻璃门的实拍，可以直接放大看门框、拉手和地面交接。','The company supplied a site photograph. Zoom in on the frame, handles and floor junction.'],refs:[]},
  xian:{place:['西安','Xi’an'],facts:[],text:['公司资料列明为平开门。','Listed by the company as hinged doors.'],refs:[]},
  guomao19:{place:['国贸地产','Guomao Real Estate'],facts:[],text:['公司资料列明为建筑栏杆，以 19 亩地块命名。','Listed by the company as architectural railings, named after the 19-mu site.'],refs:[]},
  guomao39:{place:['国贸地产','Guomao Real Estate'],facts:[],text:['公司资料列明为建筑栏杆，以 39 亩地块命名。','Listed by the company as architectural railings, named after the 39-mu site.'],refs:[]},
  guiyang:{place:['贵阳','Guiyang'],facts:[],text:['公司资料列明为地弹门。','Listed by the company as floor-spring doors.'],refs:[]},
  hangzhou:{place:['杭州','Hangzhou'],facts:[[['位置','Area'],['钱江新城','Qianjiang New City']],[['高度','Height'],['249.98 m','249.98 m']],[['外立面','Façade'],['分段玻璃幕墙','Segmented glass curtain wall']]],
    text:['公开报道把它的立面比作竹节与风帆。公司资料列明的是感应门。','Press reports liken its façade to bamboo and sails. The company lists automatic sensor doors.'],refs:['hz']},
  sw:{place:['西南电力院','Southwest Electric Power Institute'],facts:[],text:['公司资料列明为护栏。','Listed by the company as guardrails.'],refs:[]},
  cd:{place:['成都至德阳','Chengdu to Deyang'],facts:[[['线路','Line'],['市域铁路 S11','Regional line S11']],[['长度','Length'],['70.87 km','70.87 km']],[['车站','Stations'],['15 座','15']]],
    text:['从成都韦家碾站到德阳北站。公开报道显示 2026 年仍在建设。','From Weijianian in Chengdu to Deyang North. Reports in 2026 show it still under construction.'],refs:['s11']},
  cm:{place:['成都至眉山','Chengdu to Meishan'],facts:[[['线路','Line'],['市域铁路 S5','Regional line S5']],[['起止','Route'],['红莲站至眉山东站','Honglian to Meishan East']],[['进度','Progress'],['2026 年 12 月全线贯通','Structure joined up in Dec 2026']]],
    text:['最后一榀箱梁落位后全线贯通，通车后两市之间最快 30 分钟。','The last box girder is in place. Once open, the fastest trip between the two cities will take 30 minutes.'],refs:['s5']},
  jc:{place:['成都','Chengdu'],facts:[[['所属线路','Line'],['市域铁路 S5 成眉线','Regional line S5']]],text:['车辆段是列车停放、清洗和检修的地方。','A depot is where trains are parked, washed and maintained.'],refs:['s5']},
  sy:{place:['沈阳','Shenyang'],facts:[[['一期长度','Phase I length'],['34.51 km','34.51 km']],[['车站','Stations'],['29 座，其中 14 座换乘','29, including 14 interchanges']],[['敷设','Alignment'],['全部在地下','Entirely underground']]],
    text:['南北向骨干线，也是首条通向苏家屯区的地铁。数据取自 2023 年获批的调整方案。','A north–south trunk line and the first metro to Sujiatun. Figures come from the revised design approved in 2023.'],refs:['sy6']},
  tj:{place:['天津滨海新区','Binhai, Tianjin'],facts:[[['一期长度','Phase I length'],['31.5 km','31.5 km']],[['车站','Stations'],['22 座','22']],[['敷设','Alignment'],['全部在地下','Entirely underground']]],
    text:['北起黄港欣嘉园，南至中部新城，串联滨海西站和于家堡。2026 年仍在建设。','Runs from Xinjiayuan south through Binhai West Station and Yujiapu. Still under construction in 2026.'],refs:['b1']},
  gz:{place:['广州','Guangzhou'],facts:[[['二期西段','Phase II west'],['25.3 km，19 座车站','25.3 km, 19 stations']],[['公告开通时间','Announced opening'],['2026 年 12 月 30 日 12 时','30 Dec 2026, noon']],[['贯通后全长','Full length'],['约 60.6 km','About 60.6 km']]],
    text:['从鸦岗到天河公园的西段接通后，13 号线横贯广州六个区。','Once the Yagang to Tianhe Park section joins, Line 13 crosses six districts of Guangzhou.'],refs:['gz13']},
  air:{place:['成都','Chengdu'],facts:[[['投运','Opened'],['2021 年 6 月 27 日','27 Jun 2021']],[['航站楼','Terminals'],['71 万平方米','710,000 m²']],[['跑道','Runways'],['本期 3 条','3 in the first phase']]],
    text:['距成都市中心约 50 公里，由地铁 18 号线连接市区。','About 50 km from the city centre and linked to it by Metro Line 18.'],refs:['tfu']},
  park:{place:['成都','Chengdu'],facts:[],text:['公司资料只列出项目名称。','The company lists the project name only.'],refs:[]}
};
// Only certificate fields already disclosed in the public company profile.
const credentialNotes = [
  {
    id: 'labour', icon: 'i-shield', until: '2027-04-22',
    scope: ['施工劳务不分等级', 'Construction labour services, ungraded'],
    note: ['幕墙、钢结构等专业承包资质另行核定。', 'Façade and structural steel contracting require separate qualifications.'],
    registry: 'jzsc'
  },
  {
    id: 'safety', icon: 'i-helmet', from: '2025-03-10', until: '2028-03-10',
    scope: ['建筑施工', 'Construction work'],
    note: ['各项目须另行编制安全方案并开展现场交底。', 'Each project requires its own safety plan and on-site safety briefing.'],
    registry: 'jzsc'
  },
  {
    id: 'quality', from: '2025-10-29', until: '2028-10-28',
    scope: ['不锈钢门窗、栏杆的销售', 'Sales of stainless steel doors, windows and railings'],
    note: ['本认证适用于质量管理体系，单项产品质量以相应检测报告为准。', 'Certification covers the quality management system. Product test results are documented separately.'],
    registry: 'cnca'
  },
  {
    id: 'environment', from: '2025-10-29', until: '2028-10-28',
    scope: ['不锈钢门窗、栏杆的销售及相关场所涉及的环境管理活动', 'Environmental management of stainless steel door, window and railing sales and the associated premises'],
    note: ['认证范围不含产品环保等级或碳足迹评价。', 'Product environmental ratings and carbon footprint assessments are outside the scope of this certificate.'],
    registry: 'cnca'
  },
  {
    id: 'health', from: '2025-10-29', until: '2028-10-28',
    scope: ['不锈钢门窗、栏杆的销售及相关场所涉及的职业健康安全管理活动', 'Occupational health and safety management of stainless steel door, window and railing sales and the associated premises'],
    note: ['施工现场安全许可与人员培训记录另行管理。', 'Site safety permits and training records are maintained separately.'],
    registry: 'cnca'
  }
];
const processNotes=[
  {give:[['平面图、立面图或手绘草图','Plans, elevations or a hand sketch'],['各楼层、洞口或车站的数量','Quantities by floor, opening or station'],['带尺寸参照的现场照片','Site photos with a ruler in frame'],['图纸版本号和日期','Drawing revision and date']],
   settle:['供货范围及专业界面','Scope of supply and trade interfaces'],watch:['图纸与现场尺寸有差异时，先确认尺寸依据。','Resolve discrepancies between drawings and site measurements.']},
  {give:[['材质牌号，例如 304 或 316','Material grade, such as 304 or 316'],['饰面，例如拉丝、镜面或喷涂','Finish, such as brushed, mirror or coated'],['节点做法或参考照片','Connection details or reference photos'],['是否需要材质证明','Whether material certificates are needed']],
   settle:['样品或色板由谁确认','Who signs off samples and colours'],watch:['饰面颜色和拉丝方向以实样为准。','Check colour and grain against an approved sample.']},
  {give:[['卸货位置和可进场时间','Unloading point and access hours'],['电梯或吊装口的净尺寸','Clear size of lifts and hoist openings'],['地面、墙面是否已完成','Whether floors and walls are finished'],['现场联系人','Site contact']],
   settle:['成品保护责任及期限','Who protects the finished work, and until when'],watch:['按运输通道及电梯净尺寸确定构件分段。','Confirm access and lift clearances before defining section lengths.']},
  {give:[['验收依据和参加人员','Acceptance criteria and attendees'],['需要的资料清单','Documents required'],['易损件的备用数量','Spare quantities for wear parts'],['日常清洁方式','Cleaning routine']],
   settle:['缺陷记录的格式和处理时限','How defects are logged and by when they are closed'],watch:['不锈钢清洁应避免含氯漂白剂和钢丝球。','Avoid chlorine bleach and steel wool on stainless steel.']}
];
// Positions are percentages of the photograph and mark visible parts only.
const closeUps=[
  {"file":"arch","kind":"entry","title":["弧形罩棚","Arched canopy"],"crop":[6,50],"points":[
    [32,30,"R20",["弧形立柱","Curved post"],["黑色弧形立柱构成罩棚骨架，玻璃待安装。","Black curved posts form the canopy frame. Glazing is pending."]],
    [81,42,"R5",["竖向边框","Vertical jamb"],["边框限定洞口净宽，与弧形骨架衔接。","The jamb defines the clear opening alongside the curved frame."]],
    [65,46,"R20",["玻璃安装位","Glazing opening"],["玻璃分格及边部固定方式以深化图为准。","Shop drawings define panel sizes and edge fixings."]]
  ]},
  {"file":"partition","kind":"rail","title":["站厅分隔栏","Glass divider"],"points":[
    [48,35,"R21",["通长扶手","Continuous rail"],["扶手沿分隔栏通长布置，转角处单独分段。","The top rail follows the divider, with separate corner sections."]],
    [29,63,"R21",["方形立柱","Square post"],["立柱间距决定相邻栏板的分格。","Post spacing sets the panel layout."]],
    [72,47,"R1",["玻璃夹件","Glass clamp"],["夹件将玻璃边部固定在立柱上。","Clamps secure the panel edges to the posts."]],
    [58,74,"M4",["透明栏板","Clear panel"],["透明栏板分隔通道，保持视线通透。","Clear panels separate walkways while preserving sightlines."]]
  ]},
  {"file":"fins","kind":"decor","title":["装饰格栅","Metal fins"],"crop":[20,76],"points":[
    [48,43,"C4",["竖向格栅","Vertical fins"],["竖片按模数排布，间距控制立面通透度。","Fin spacing controls visibility through the screen."]],
    [73,35,"C4",["镂空饰件","Pierced inserts"],["镂空饰件分层布置，形成连续纹样。","Staggered inserts form a repeating pattern."]],
    [77,86,"C2",["底部回弯","Curved return"],["竖片下端弧形回折，形成圆弧收边。","The fins curve back at the base to form a rounded edge."]],
    [86,54,"C4",["石材收口","Stone interface"],["格栅边缘与石材完成面之间预留接缝。","The screen meets the stone finish at a recessed joint."]]
  ]},
  {"file":"column","kind":"entry","title":["入口柱脚","Post bases"],"points":[
    [40,37,"R5",["金属立柱","Metal post"],["立柱沿洞口布置，柱位以轴线定位。","The post centreline locates the frame in the opening."]],
    [47,82,"R5",["柱脚底板","Base plate"],["底板连接立柱与基层，尺寸按节点图核定。","The plate joins the post to the base. Verify dimensions against the detail."]],
    [83,88,"C2",["固定孔位","Fixing holes"],["孔位按中心距和板边距标注。","Locate holes by their centres and edge distances."]],
    [67,72,"R5",["地面交接","Floor interface"],["柱脚收口以地面完成标高为基准。","Finished floor level sets the post trim height."]]
  ]},
  {"file":"lattice","kind":"decor","title":["镂空纹样","Pierced motif"],"crop":[6,75],"points":[
    [30,23,"C4",["镂空回纹","Geometric cut-outs"],["回纹按单元重复，开孔方向与立面图一致。","The geometric motif repeats in the direction shown on the elevation."]],
    [59,24,"C4",["连接杆","Connecting rod"],["连接杆横向贯穿相邻格栅单元。","The rod spans adjacent fins."]],
    [59,65,"C4",["圆角底边","Rounded edge"],["饰件底部采用圆角过渡。","The insert has a rounded lower edge."]],
    [44,58,"C2",["竖片折边","Folded edge"],["折边形成竖向轮廓，宽度见截面图。","The fold defines the fin profile. See the section for its width."]]
  ]},
  {"file":3,"kind":"rail","title":["玻璃栏杆立柱","Glass railing post"],"points":[
    [25,39,"R1",["扶手","Handrail"],["圆管扶手沿楼梯坡度连续布置。","The tubular rail follows the stair pitch."]],
    [44,27,"R1",["分段接缝","Rail joint"],["接缝连接相邻扶手管段。","The joint connects adjacent rail sections."]],
    [51,47,"R1",["盖形螺母","Cap nut"],["圆头封闭外露螺纹，减少勾挂。","The domed cap covers exposed threads."]],
    [44,83,"R1",["玻璃夹","Glass clamp"],["夹件位于栏板边缘，与立柱连接。","Clamps connect the glass edge to the post."]],
    [31,62,"M4",["玻璃上沿","Top edge"],["栏板上沿与扶手平行，按实测坡度放样。","The glass edge follows the measured handrail slope."]]
  ]},
  {"file":20,"kind":"rail","title":["楼梯玻璃护栏","Stair balustrade"],"points":[
    [21,60,"R14",["扶手回弯","Returned end"],["扶手端部向立柱回弯收口。","The handrail returns to the end post."]],
    [36,66,"M4",["斜边玻璃","Raked glass"],["玻璃斜边按楼梯坡度分段放样。","The pane profile follows the stair pitch."]],
    [45,46,"R1",["双夹点立柱","Twin-clamp post"],["立柱上下两处夹件固定栏板。","Upper and lower clamps secure the glass panel."]],
    [9,74,"R14",["踏步前缘","Stair nosing"],["踏步前缘为扶手高度的测量基准。","The stair nosing is the reference for handrail height."]]
  ]},
  {"file":33,"kind":"station","title":["站务客服中心","Service counter"],"points":[
    [23,55,"R3",["低位台面","Lower counter"],["低位服务台预留轮椅靠近空间。","The lower counter accommodates a seated approach."]],
    [39,44,"R3",["内嵌屏幕","Display"],["屏幕开孔按设备外形和安装尺寸定位。","The display cut-out follows the equipment dimensions."]],
    [81,45,"R3",["玻璃挡板","Glass screen"],["透明挡板分隔服务区与操作区。","A transparent screen separates the public and staff areas."]],
    [67,30,"R3",["导向标识","Wayfinding sign"],["竖向标识用于识别站务服务点。","The upright sign identifies the service point."]],
    [59,63,"R3",["台面收口","Counter edge"],["台面转角采用弧形过渡。","A rounded return finishes the counter corner."]]
  ]},
  {"file":"grid","kind":"entry","title":["黑框格栅门","Black-framed doors"],"points":[
    [22,39,"D5",["门扇分格","Glazing bars"],["金属框条将玻璃立面划分为小格。","Metal bars divide the glazed door into smaller sections."]],
    [62,56,"D5",["门扇拉手","Door pull"],["拉手沿活动扇竖框布置。","The handle runs along the door stile."]],
    [28,86,"D5",["下部实板","Lower panel"],["门扇下部实板与上部玻璃分区。","A solid lower panel sits beneath the glazing."]],
    [91,39,"D5",["门框收口","Frame junction"],["门框边缘与墙面饰层交接。","The outer frame meets the wall finish."]]
  ]},
  {"file":42,"kind":"rail","title":["坡道三道扶手","Ramp rails"],"points":[
    [55,27,"R2",["上层扶手","Upper rail"],["上层扶手沿坡道连续设置。","The upper handrail follows the ramp."]],
    [31,57,"R2",["中层扶手","Middle rail"],["中层扶手提供较低的握持位置。","The middle rail offers a lower grip."]],
    [30,14,"R13",["弯顶立柱","Looped post"],["立柱顶部弯折成连续圆弧。","The post forms a continuous loop at the top."]],
    [55,81,"R13",["柱脚底板","Post base"],["底板连接立柱与坡道基层。","The base plate connects the post to the ramp."]]
  ]}
];
