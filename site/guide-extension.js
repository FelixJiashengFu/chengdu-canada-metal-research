addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
const rail=$('rail');
document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||!document.body.classList.contains('open-book'))return;
  const stops=all('button,a[href]',rail).filter(el=>el.getClientRects().length);
  if(e.shiftKey&&document.activeElement===stops[0]){
    e.preventDefault();stops.at(-1).focus();
  }else if(!e.shiftKey&&document.activeElement===stops.at(-1)){
    e.preventDefault();stops[0].focus();
  }
});
const rememberedTitle=document.title;
function titleBySection(){
  const title=document.querySelector('#topnav a[aria-current]');
  document.title=title&&title.hash!=='#report'?title.textContent+' · 中加金属研究':rememberedTitle;
}
addEventListener('hashchange',titleBySection);
titleBySection();
