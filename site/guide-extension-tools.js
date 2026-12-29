// Chapter-to-chapter reading, term notes, per-chapter progress and a readable cash chart.
{
  const total=new Map(),railLinks=all('#toc a');
  for(const task of tasks)total.set(task.dataset.step,(total.get(task.dataset.step)||0)+1);
  chapters.forEach((chapter,i)=>{
    const nav=el('nav','chapter-foot'),number=k=>String(k+1).padStart(2,'0');nav.setAttribute('aria-label','第 '+number(i)+' 章的前后章节');
    const link=(k,word)=>{const a=el('a',word==='下一章'?'next':'');a.href='#'+chapters[k].id;a.append(el('small','',word),el('span','',number(k)+'　'+chapters[k].querySelector('h2').textContent));return a;};
    if(i)nav.append(link(i-1,'上一章'));
    if(i<chapters.length-1)nav.append(link(i+1,'下一章'));
    chapter.append(nav);
    const length=chapter.textContent.replace(/\s+/g,'').length;
    chapter.querySelector('.chapter-top>span').append('　约 '+Math.max(1,Math.round(length/400))+' 分钟读完');
  });
  // One note per term and chapter, on the first mention only.
  const notes=new Map(exploreText.terms.map(([code,zh,en,text])=>[code,[zh+'，'+en,text[0]]]));
  const words=['LMIA','NOC','CWB','WPS','WPQ','TSSA','CCQ','RBQ','WSIB','R105','CoQ','Red Seal'];
  const pattern=new RegExp('(^|[^A-Za-z0-9])('+words.join('|')+')(?![A-Za-z0-9])');
  for(const chapter of chapters){
    const seen=new Set(),walker=document.createTreeWalker(chapter,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement.closest('a,button,h2,h3,summary,.chapter-top,.chapter-foot')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
    const texts=[];while(walker.nextNode())texts.push(walker.currentNode);
    for(let node of texts){
      let found,from=0;
      while((found=pattern.exec(node.data.slice(from)))){
        const word=found[2],at=from+found.index+found[1].length;
        if(seen.has(word)){from=at+word.length;continue;}
        seen.add(word);
        const rest=node.splitText(at);rest.data=rest.data.slice(word.length);
        const b=el('button','term-note',word);b.type='button';b.setAttribute('aria-expanded','false');
        rest.before(b);node=rest;from=0;
      }
    }
  }
  const tip=el('div','term-tip');tip.hidden=true;tip.setAttribute('role','status');document.body.append(tip);
  let owner=null;
  const hideTip=()=>{if(owner)owner.setAttribute('aria-expanded','false');owner=null;tip.hidden=true;};
  document.addEventListener('click',e=>{
    const b=e.target.closest('.term-note');
    if(!b){if(!tip.contains(e.target))hideTip();return;}
    if(owner===b){hideTip();return;}
    hideTip();owner=b;b.setAttribute('aria-expanded','true');
    const [name,text]=notes.get(b.textContent);
    tip.replaceChildren(el('b','',b.textContent),el('span','',name),el('p','',text));tip.hidden=false;
    const r=b.getBoundingClientRect(),w=Math.min(340,innerWidth-32);
    tip.style.width=w+'px';tip.style.left=Math.min(Math.max(16,r.left-20),innerWidth-w-16)+scrollX+'px';
    const below=r.bottom+tip.offsetHeight+16<innerHeight;
    tip.style.top=(below?r.bottom+10:r.top-tip.offsetHeight-10)+scrollY+'px';
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&owner){const b=owner;hideTip();b.focus();}});
  addEventListener('hashchange',hideTip);
  // Progress beside each chapter; finishing one is worth a small celebration.
  const finished=new Set(),basic=progress;
  function sparks(target){
    if(matchMedia('(prefers-reduced-motion:reduce)').matches||!target?.animate)return;
    const r=target.getBoundingClientRect(),layer=el('div','sparks');layer.style.left=r.left+r.width/2+'px';layer.style.top=r.top+r.height/2+'px';document.body.append(layer);
    for(let i=0;i<18;i++){
      const s=el('i'),angle=Math.PI*(1.05+.9*Math.random()),d=36+Math.random()*70,x=Math.cos(angle)*d,y=Math.sin(angle)*d,turn=Math.atan2(y,x)*180/Math.PI;layer.append(s);
      s.animate([{transform:'rotate('+turn+'deg) scaleX(.4)',opacity:1},{transform:'translate('+x+'px,'+y+'px) rotate('+turn+'deg)',opacity:1,offset:.55},{transform:'translate('+x*1.25+'px,'+(y*.75+50)+'px) rotate(75deg) scaleX(.3)',opacity:0}],{duration:700+Math.random()*350,easing:'cubic-bezier(.15,.7,.4,1)',fill:'forwards'});
    }
    setTimeout(()=>layer.remove(),1150);
  }
  const marks=railLinks.map(a=>{const m=el('em','chapter-count');a.append(m);return m;});
  function perChapter(quiet){
    const counts=new Map();
    for(const {dataset:{step,flag}} of tasks){
      if(flag==='done'||flag==='na')counts.set(step,(counts.get(step)||0)+1);
    }
    railLinks.forEach((a,i)=>{
      const step=String(i+1).padStart(2,'0'),closed=counts.get(step)||0,all_=total.get(step);
      const text=closed?closed+'/'+all_:'';
      if(marks[i].textContent!==text)marks[i].textContent=text;
      marks[i].classList.toggle('full',closed===all_);
      if(closed===all_&&!finished.has(step)){
        finished.add(step);
        if(!quiet){toast('第 '+step+' 章的 '+all_+' 项都处理完了。记得导出进度。');sparks($('done-count'));}
      }else if(closed<all_)finished.delete(step);
    });
  }
  progress=function(){basic();perChapter(progress.quiet);};
  const upload=$('read-progress').onchange;
  $('read-progress').onchange=async e=>{progress.quiet=true;try{await upload(e);}finally{progress.quiet=false;}};
  perChapter(true);
  // Slide along the cash curve to read any day.
  const plot=$('plot');
  plot.style.touchAction='pan-y';plot.tabIndex=0;plot.setAttribute('aria-describedby','plotlegend');
  let day=null,flow;
  const svgEl=(tag,props)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(props))n.setAttribute(k,v);return n;};
  function readDay(d){
    if(!lastFlow.length)return;
    const end=lastFlow.at(-1)[0],selected=Math.max(0,Math.min(end,Math.round(d)));
    if(flow===lastFlow&&selected===day)return;
    flow=lastFlow;day=selected;
    const past=lastFlow.filter(r=>r[0]<=day),row=past.at(-1),today=past.filter(r=>r[0]===day);
    const values=[0,...lastFlow.map(r=>r[4])],high=Math.max(...values),low=Math.min(...values),range=Math.max(1,high-low);
    const x=85+437*day/end,y=20+186*(high-row[4])/range;
    plot.querySelector('.cursor')?.remove();
    const g=svgEl('g',{class:'cursor'});
    g.append(svgEl('line',{x1:x,x2:x,y1:14,y2:210,stroke:'#c92b32','stroke-width':1.4}),svgEl('circle',{cx:x,cy:y,r:5.5,fill:'#c92b32',stroke:'white','stroke-width':1.6}));plot.append(g);
    $('plotlegend').textContent='第 '+day+' 天，累计 '+currency(row[4])+(row[5]>0?'，另有留置款 '+currency(row[5])+' 未收':'')+(today.length?'。当天：'+[...new Set(today.map(r=>r[1]))].join('、'):'')+'。';
  }
  const fromPointer=e=>{const box=plot.getScreenCTM();if(!box||!lastFlow.length)return;const px=(e.clientX-box.e)/box.a;readDay((px-85)/437*lastFlow.at(-1)[0]);};
  plot.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)fromPointer(e);});
  plot.addEventListener('pointerdown',fromPointer);
  plot.addEventListener('keydown',e=>{
    if(!lastFlow.length)return;
    const start=flow===lastFlow?day:0;
    const target={ArrowLeft:start-7,ArrowRight:start+7,Home:0,End:lastFlow.at(-1)[0]}[e.key];
    if(typeof target!=='number')return;
    e.preventDefault();readDay(target);
  });
  plot.after(el('p','fine chart-hint','按住曲线左右滑，可以看任意一天的余额。键盘方向键每次移动 7 天。'));
}
