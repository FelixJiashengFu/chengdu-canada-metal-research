el('tray-compare').onclick=compare;
 for(const region of all('.region[data-prov]')){
   const label=region.querySelector('.areaName');
   if(!label)continue;
   region.setAttribute('aria-description',region.getAttribute('aria-label'));
   region.setAttribute('aria-label',label.textContent);
 }
 setupBundle();
 el('tray-clear').onclick=()=>{sel.clear();renderSel();};
