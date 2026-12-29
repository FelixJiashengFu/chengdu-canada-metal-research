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
  cnca:[['全国认证认可信息公共服务平台','National certification and accreditation information platform'],'http://cx.cnca.cn/']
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
const credentialNotes=[
  {id:'labour',until:'2027-04-22',means:['证明企业具备承接施工劳务的资质，不再区分等级。','Shows the company is qualified for construction labour services. This category has no grades.'],
   covers:['提供施工劳务作业','Supplying construction labour'],excludes:['幕墙、钢结构等专业承包另有资质类别','Façade and steel structure contracting fall under other categories'],refs:['jzsc']},
  {id:'safety',from:'2025-03-10',until:'2028-03-10',means:['建筑施工企业从事施工活动前必须取得的许可。','A permit construction companies need before they carry out building work.'],
   covers:['建筑施工','Construction work'],excludes:['不替代具体项目的安全方案和现场交底','Does not replace a project’s own safety plan and site briefing'],refs:['jzsc']},
  {id:'quality',from:'2025-10-29',until:'2028-10-28',means:['第三方审核过企业的质量管理方法，例如怎样核对订单、处理次品。','A third party has audited how the company manages quality, such as checking orders and handling defects.'],
   covers:['不锈钢门窗、栏杆的销售','Sales of stainless steel doors, windows and railings'],excludes:['不是对某一件产品的检测合格证明','Not a test certificate for any single product'],refs:['cnca']},
  {id:'environment',from:'2025-10-29',until:'2028-10-28',means:['第三方审核过企业怎样识别和控制经营活动对环境的影响。','A third party has audited how the company identifies and controls its environmental impact.'],
   covers:['上述销售及其场所的环境管理活动','Environmental activities for those sales and premises'],excludes:['不等于产品环保等级或碳足迹认证','Not a product eco-label or carbon footprint certificate'],refs:['cnca']},
  {id:'health',from:'2025-10-29',until:'2028-10-28',means:['第三方审核过企业怎样预防员工在工作中受伤和患病。','A third party has audited how the company prevents work-related injury and illness.'],
   covers:['上述销售及其场所的职业健康安全活动','Health and safety activities for those sales and premises'],excludes:['不替代施工现场的安全许可和培训记录','Does not replace site permits or training records'],refs:['cnca']}
];
const processNotes=[
  {give:[['平面图、立面图或手绘草图','Plans, elevations or a hand sketch'],['各楼层、洞口或车站的数量','Quantities by floor, opening or station'],['现场照片，画面里放一把尺子','Site photos with a ruler in frame'],['图纸版本号和日期','Drawing revision and date']],
   settle:['供货范围画到哪条线为止','Where the scope of supply stops'],watch:['图纸尺寸和现场尺寸不一致时，先问清以哪个为准。','When drawings and site dimensions disagree, agree which one governs.']},
  {give:[['材质牌号，例如 304 或 316','Material grade, such as 304 or 316'],['饰面，例如拉丝、镜面或喷涂','Finish, such as brushed, mirror or coated'],['节点做法或参考照片','Connection details or reference photos'],['是否需要材质证明','Whether material certificates are needed']],
   settle:['样品或色板由谁确认','Who signs off samples and colours'],watch:['颜色和拉丝方向最好看实物。屏幕上的不锈钢都很上镜。','Check colour and grain on a real sample. Stainless steel is flattering on screen.']},
  {give:[['卸货位置和可进场时间','Unloading point and access hours'],['电梯或吊装口的净尺寸','Clear size of lifts and hoist openings'],['地面、墙面是否已完成','Whether floors and walls are finished'],['现场联系人','Site contact']],
   settle:['成品保护由谁负责到哪一天','Who protects the finished work, and until when'],watch:['先量电梯，再定最长一段。有些构件运回去，不是做错了，是进不去。','Measure the lift before fixing the longest section. Some parts go back only because they would not fit in.']},
  {give:[['验收依据和参加人员','Acceptance criteria and attendees'],['需要的资料清单','Documents required'],['易损件的备用数量','Spare quantities for wear parts'],['日常清洁方式','Cleaning routine']],
   settle:['缺陷记录的格式和处理时限','How defects are logged and by when they are closed'],watch:['清洁不锈钢不要用含氯漂白剂和钢丝球，前者会腐蚀，后者会留锈点。','Keep chlorine bleach and steel wool away from stainless steel. One corrodes it and the other leaves rust spots.']}
];
// Positions are percentages of the photograph and mark visible parts only.
const closeUps=[
  {file:3,title:['玻璃栏杆立柱','Glass railing post'],points:[
    [28,37,'R1',['扶手','Handrail'],['手真正接触的部分。询价时写管径、壁厚和从地面到扶手上沿的高度。','The part hands touch. Give tube diameter, wall thickness and height from floor to top of rail.']],
    [63.5,14,'R1',['分段接缝','Section joint'],['深色细线是两段扶手的接口。注明最长分段，运输和进电梯都受它限制。','The dark line marks where two lengths meet. State the longest section, since transport and lifts limit it.']],
    [51,48,'R1',['盖形螺母','Dome nuts'],['圆头把螺纹包住，不挂衣物。日后松动也能从外侧复紧。','Domed caps cover the threads so clothing does not catch. They can still be tightened from outside.']],
    [43,84,'R1',['玻璃夹','Glass clamp'],['夹住玻璃边部的圆形夹件。金属与玻璃之间需要软垫隔开，硬碰硬容易崩边。','A round clamp at the glass edge. A soft pad must separate metal and glass, or the edge can chip.']],
    [36,60,'M4',['玻璃上沿','Glass edge'],['跟着楼梯坡度走的斜边。钢化后不能再切，角度要在加工前复尺。','The edge follows the stair slope. It cannot be cut after tempering, so check the angle first.']]]},
  {file:20,title:['楼梯玻璃护栏','Stair balustrade'],points:[
    [20.4,60,'R14',['扶手回弯','Returned end'],['端部弯回立柱，袖口和背包带不容易被钩住。','The end bends back to the post, so sleeves and bag straps are less likely to catch.']],
    [36,66,'M4',['斜边玻璃','Raked glass'],['平行四边形的玻璃，每块角度都要跟坡度一致。请提供踏步的高和宽。','Each pane is a parallelogram that matches the slope. Give the riser and tread sizes.']],
    [44.4,46,'R1',['双夹点立柱','Post with two fixings'],['上下两个夹点固定玻璃。立柱间距越大，玻璃和夹具受力越大。','Two fixings hold each pane. Wider post spacing puts more load on glass and clamps.']],
    [9,73,'R14',['踏步前缘','Step edge'],['深浅两色让人看清台阶边缘。量扶手高度时，从踏步前缘垂直往上量。','Contrasting bands make the step edge visible. Measure handrail height straight up from here.']]]},
  {file:33,title:['站务客服中心','Service counter'],points:[
    [25,56,'R3',['低位台面','Lower counter'],['坐轮椅的乘客也能靠近办理。规划时留出台面下方的容膝空间。','Wheelchair users can reach this part. Plan for knee space underneath.']],
    [37.2,54,'R3',['内嵌屏幕','Built-in screen'],['开孔要按设备实物定，背后留散热和检修空间。','Cut the opening to the real device and allow for cooling and access behind it.']],
    [70,53,'R3',['玻璃挡板','Glass screen'],['隔开工作区又不挡视线。说明高度、厚度和是否需要传递口。','Separates the work area without blocking the view. Give height, thickness and any pass-through.']],
    [66.8,33,'R3',['标识立牌','Upright sign'],['中英文竖排，远处也能看到。字体、颜色要按线路的标识手册来。','Vertical bilingual sign, visible from a distance. Follow the line’s signage manual for type and colour.']],
    [58,62,'R3',['台面收口','Counter edge'],['转角做成弧形，减少磕碰。异形台面最好附 1:1 放样图。','Rounded corners reduce knocks. For shaped counters, a full-size template helps.']]]},
  {file:'grid',title:['黑框格栅门','Black-framed doors'],points:[
    [20,42,'D5',['分格条','Glazing bars'],['把大玻璃在视觉上分成小格。说明是贯通的框料还是贴在玻璃上的装饰条。','Divide the pane visually. Say whether they are structural bars or strips fixed to the glass.']],
    [32.5,58,'D5',['拉手与锁','Handle and lock'],['拉手和锁体装在边框上。双扇门要注明哪一扇常开。','Handle and lock sit in the frame. For double doors, say which leaf opens first.']],
    [22,87,'D5',['下部实板','Solid base panel'],['耐踢，也挡住地面杂物。高度可以和室内踢脚线对齐。','Takes kicks and hides clutter. Its height can line up with the skirting.']],
    [92,30,'D5',['门框与墙面交接','Frame to wall'],['缝隙在这里收口。请给出墙面完成厚度，避免框料埋进抹灰。','The gap is closed here. Give the finished wall thickness so plaster does not bury the frame.']]]},
  {file:42,title:['坡道三道扶手','Ramp rails'],points:[
    [33,27.5,'R2',['上层扶手','Upper rail'],['转角处弯成连续圆弧，手可以一直滑过去。','Bent in one smooth curve, so a hand can slide all the way round.']],
    [31,57,'R2',['中层扶手','Middle rail'],['照顾身高较低和坐轮椅的使用者。上下两层的高度要分别写清。','Serves shorter people and wheelchair users. Give the height of each rail separately.']],
    [25,14,'R13',['弯顶立柱','Looped posts'],['扁钢弯成环形，顶部没有尖角，两根并排也更稳。','Flat bar bent into a loop leaves no sharp top, and the paired uprights are steadier.']],
    [55,80.5,'R13',['落地底板','Base plate'],['底板用锚栓固定。室外要说明基础做法和排水，底板边不能长期积水。','Anchored to the ground. For outdoor work, describe the footing and drainage so water does not sit at the plate.']]]}
];
