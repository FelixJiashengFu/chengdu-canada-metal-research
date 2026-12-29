'use strict';
// These are prompts to look up the CBSA product definition, not rules for assigning duty.
const marketScope = state => {
  const { $, t, build, link } = marketKit;
  const desk = $('scope-desk');
  desk.hidden = state.mode !== 'trade';
  if (desk.hidden) return;
  const code = state.item;
  const panel = $('scope-detail'),
    references = JSON.parse($('official-links').textContent);
  const source = (k, label) => {
    const a = link(label + ' ↗', references[k]);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  };
  const ae = ['760421', '760429', '761010', '761090'].includes(code);
  const uwm = ['700800', '761010', '761090'].includes(code);
  const metal = /^(73|76)/.test(code);
  desk.querySelector('summary span').textContent =
    'HS ' +
    code +
    ' · ' +
    t('进口前复核', 'Pre-import checks') +
    (ae || uwm ? ' · ' + [ae ? 'AE' : '', uwm ? 'UWM' : ''].filter(Boolean).join(' / ') : '');
  panel.replaceChildren(
    build(
      'p',
      t(
        '截至 2026 年 12 月 29 日。六位编码用于市场统计，不能决定某一批货适用的税率或贸易措施。逐票核对商品定义、排除条款、原产地、出口地和进口日期。',
        'Reviewed on 29 December 2026. A six-digit statistical code cannot determine duties for a shipment. Check the product definition, exclusions, origin, export country and import date.'
      )
    )
  );
  function topic(key, title, text) {
    const s = build('section');
    s.append(build('h3', title), build('p', text), source(key, t('查官方原文', 'Official details')));
    panel.append(s);
  }
  if (ae)
    topic(
      'AE',
      t('AE · 铝挤压材', 'AE · Aluminium extrusions'),
      t(
        '加拿大边境服务局的涉华铝挤压材条目列有这一税号前缀。需比对加工方式、合金系列、截面尺寸、壁厚、每米重量及具体排除项。不能只凭门窗用途判断。',
        'The CBSA entry for certain extrusions from China lists this tariff prefix. Check the process, alloy, section size, wall thickness, mass per metre and exclusions. End use alone is insufficient.'
      )
    );
  if (uwm)
    topic(
      'UWM',
      t('UWM · 单元式墙体', 'UWM · Unitized wall modules'),
      t(
        '这一前缀也见于涉华单元式墙体条目。先确认出运时是独立材料还是装配框架，再对照模块连接和填充形式。该定义区分单元式与构件式、点支式系统。',
        'This prefix appears in the CBSA entry for certain unitized modules from China. Document the frame, assembly, connection and infill at shipment. The definition distinguishes unitized, stick and point-fixed systems.'
      )
    );
  if (metal)
    topic(
      'finance',
      t('钢铝附加税与配额', 'Steel and aluminium measures'),
      t(
        '核对完整税号、适用日期、配额及例外。向进口方确认是否需要钢材熔炼浇铸地或铝材冶炼铸造地证明。附加税和反倾销、反补贴措施须分开复核。',
        'Check the full tariff item, effective dates, quota and exceptions. Ask the importer about supporting metal production records. Review surtaxes separately from anti-dumping and countervailing measures.'
      )
    );
  panel.append(
    build(
      'p',
      t(
        '以下入口供复核，未列出的项目也需查最新清单。具体适用范围以生效裁定为准。',
        'Consult the full list even where no example is shown here. The applicable order or finding governs.'
      )
    ),
    source('SIMA', t('现行措施清单', 'Measures in force')),
    source('scope', t('范围裁定程序', 'Scope rulings'))
  );
};
