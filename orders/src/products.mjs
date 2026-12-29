// Codes, names and default units from site/company/products.js. A test keeps the two in step.
export const products={
  R1:['不锈钢玻璃栏杆','Glass and stainless steel railings','m'],
  R2:['无障碍与盲文扶手','Accessible and tactile handrails','m'],
  R3:['智慧客服中心','Station service counter','set'],
  R4:['不锈钢门窗及门套','Stainless steel doors, windows and surrounds','set'],
  R5:['出入口金属构件','Entrance metalwork','set'],
  R6:['分流隔离栏','Queue barriers','set'],
  R7:['伸缩带栏杆','Retractable belt barriers','set'],
  R8:['站台座椅','Platform benches','set'],
  R9:['单程票回收箱','Ticket return boxes','pc'],
  R10:['分类回收箱','Recycling bins','set'],
  R11:['防汛备品柜','Flood equipment cabinets','set'],
  R12:['地面嵌槽与检修盖板','Floor channels and access covers','set'],
  R13:['不锈钢护栏','Stainless steel guardrails','m'],
  R14:['不锈钢楼梯扶手','Stainless steel stair handrails','m'],
  D1:['平开门','Hinged doors','set'],
  D2:['地弹门','Floor-spring doors','set'],
  D3:['感应门','Automatic sensor doors','set'],
  R15:['无障碍卫生间电动门','Powered accessible toilet doors','set'],
  R16:['蜂窝铝板无障碍卫生间门','Accessible toilet doors with honeycomb panels','set'],
  R17:['不锈钢逃生门','Stainless steel emergency exit doors','set'],
  R18:['防洪挡板','Flood barriers','set'],
  R19:['不锈钢截水沟','Stainless steel drainage channels','m'],
  R20:['地铁出入口弧形玻璃罩棚','Arched glass canopy for metro entrances','set'],
  R21:['站厅玻璃分隔栏','Station concourse glass dividers','m'],
  C1:['定制不锈钢构件','Custom stainless steel components','pc'],
  D4:['折叠玻璃门','Folding glass doors','set'],
  D5:['金属框玻璃门组','Metal-framed glass doors','set'],
  C2:['钣金加工件','Formed sheet metal','pc'],
  C3:['定制展柜','Custom display cabinets','set'],
  C4:['镂空金属装饰格栅','Decorative metal screens with pierced motifs','m²'],
  M1:['热镀锌钢板加工件','Hot-dip galvanized plates','t'],
  M2:['钢矩管','Rectangular steel tubes','t'],
  M3:['建筑铝型材','Architectural aluminium extrusions','t'],
  M5:['铝单板','Solid aluminium panels','m²'],
  M4:['钢化玻璃与钢化夹胶玻璃','Tempered and laminated glass','m²'],
  M6:['铝合金地弹门','Aluminium floor-spring doors','m²'],
  M7:['成品铝合金气窗与门窗','Aluminium vents, windows and doors','m²']
};
// Only these can be sent from the public form. The others arrive by WeChat and are entered by hand.
export const onlineProduct=/^(R([1-9]|1[0-2])|M[1-7])$/;
export const units={m:['米','m'],'m²':['平方米','m²'],t:['吨','t'],kg:['千克','kg'],set:['套','set'],pc:['件','pc'],job:['项','job']};
export const productName=row=>row.name||products[row.id]?.[0]||'';
export const unitName=unit=>units[unit]?.[0]||unit;
