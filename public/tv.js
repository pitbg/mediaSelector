(() => {
  if (!/QueverTV\//i.test(navigator.userAgent)) return;
  document.documentElement.classList.add('quever-tv');
  const selector='button:not([disabled]),a[href],input:not([disabled]),summary,[tabindex="0"]';
  const visible=e=>e instanceof HTMLElement && e.getClientRects().length>0 && !e.closest('[hidden],[inert]') && getComputedStyle(e).visibility!=='hidden';
  const targets=()=>Array.from(document.querySelectorAll(selector)).filter(visible);
  const focus=e=>{if(!e)return; e.focus({preventScroll:true}); e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});};
  function preferred(){
    const screen=document.querySelector('#screen');
    return Array.from(screen?.querySelectorAll('.plex-link,.option,.media button,.actions button')||[]).find(visible)||targets().find(e=>e.id==='refresh')||targets()[0];
  }
  function recover(){
    if(!visible(document.activeElement)||document.activeElement===document.body||!document.activeElement.matches(selector)){
      const next=preferred();if(visible(next))focus(next);
    }
  }
  let scheduled=false;
  new MutationObserver(()=>{
    if(scheduled)return;scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;recover();});
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','hidden','data-mode']});
  document.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;
    const active=document.activeElement;
    if(active instanceof HTMLInputElement && ['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    if(!active?.matches(selector)||!visible(active)){recover();return;}
    const r=active.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight',sign=(e.key==='ArrowLeft'||e.key==='ArrowUp')?-1:1;
    let best=null,score=Infinity;
    for(const node of targets()){
      if(node===active)continue;
      const b=node.getBoundingClientRect(),dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;
      const main=(horizontal?dx:dy)*sign, cross=Math.abs(horizontal?dy:dx);
      if(main<=3)continue;
      const overlap=horizontal?Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top):Math.min(r.right,b.right)-Math.max(r.left,b.left);
      const cost=main+cross*(overlap>0?0.45:3)+((overlap<=0)?40:0);
      if(cost<score){score=cost;best=node;}
    }
    if(best)focus(best);
    else if(!horizontal)window.scrollBy(0,sign*170);
  },true);
  window.addEventListener('load',recover);
  recover();
})();
