const qs=s=>document.querySelector(s),toc=qs('#toc'), articles=Array.from(document.querySelectorAll('article')),links=Array.from(toc.querySelectorAll('a')),toggle=qs('#nav'),d=qs('dialog');
const menu=o=>{document.body.classList.toggle('show',o);toggle.setAttribute('aria-expanded',String(o));toggle.textContent=o?'关闭':'目录';if(o)toc.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})};
toggle.onclick=()=>menu(toggle.getAttribute('aria-expanded')!=='true');
qs('.veil').onclick=()=>menu(false);
toc.onclick=e=>{if(e.target.closest('a'))menu(false)};
qs('#print').onclick=()=>{menu(false);window.print()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
const spy=()=>{let idx=0;articles.forEach((a,i)=>{if(a.getBoundingClientRect().top<140)idx=i});
if(window.innerHeight+scrollY>=document.documentElement.scrollHeight-2)idx=articles.length-1;
if(!links[idx].hasAttribute('aria-current')){links.forEach(a=>a.removeAttribute('aria-current'));links[idx].setAttribute('aria-current','location');if(window.innerWidth>900){const r=links[idx].getBoundingClientRect();if(r.bottom>innerHeight||r.top<58)toc.scrollTop+=r.top-180;}}};
window.addEventListener('scroll',spy,{passive:true});spy();
document.querySelectorAll('figure button').forEach(b=>b.onclick=()=>{const chart=b.querySelector('svg').cloneNode(true);
chart.querySelectorAll('marker').forEach(m=>{m.id+='-expanded'});
chart.querySelectorAll('[marker-end]').forEach(p=>p.setAttribute('marker-end',p.getAttribute('marker-end').replace(')','-expanded)')));
qs('.window').replaceChildren(chart);setScale(false);d.showModal();qs('.window').scrollTo(0,0)});
qs('#close').onclick=()=>d.close();
document.querySelectorAll('pre').forEach((pre,idx)=>{
  const bar=document.createElement('div'), copy=document.createElement('button');
  bar.className='tool';
  bar.innerHTML='<span>终端命令</span>';
  copy.type='button';
  copy.textContent='复制';
  copy.setAttribute('aria-label','复制第 '+(idx+1)+' 段命令');
  copy.setAttribute('aria-live','polite');
  copy.addEventListener('click',async()=>{
    const code=pre.querySelector('code'), value=code.textContent.trimEnd();
    try{
      await navigator.clipboard.writeText(value);
      copy.textContent='已复制';
    }catch{
      const selection=window.getSelection(), range=document.createRange();
      range.selectNodeContents(code);selection.removeAllRanges();selection.addRange(range);
      copy.textContent='已选中，请手动复制';
      try{if(document.execCommand('copy')){copy.textContent='已复制';selection.removeAllRanges()}}catch{}
    }
    setTimeout(()=>copy.textContent='复制',2600);
  });
  bar.append(copy);
  pre.before(bar);
});

function setScale(expanded){
  d.classList.toggle('expanded',expanded);
  qs('#scale').textContent=expanded?'适合屏幕':'放大细看';
  qs('#scale').setAttribute('aria-pressed',String(expanded));
}
qs('#scale').onclick=()=>setScale(!d.classList.contains('expanded'));
