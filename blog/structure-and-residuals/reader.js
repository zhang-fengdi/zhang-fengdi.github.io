(() => {
 'use strict';
 const root=document.documentElement;
 const canonical=document.querySelector('link[rel="canonical"]').href;
 const image=document.querySelector('.essay figure img');
 const englishAlt=image.alt;
 const count=document.querySelector('[data-count]');
 let views=null;
 function renderCount(){
   if(views===null)return;
   const number=views.toLocaleString('en-US');
   count.textContent=number+(getLang()==='zh'?' 次浏览':views===1?' view':' views');
 }
 const getLang=()=>root.dataset.language;
 const at=()=>document.querySelector('.reading-bar').getBoundingClientRect().height+24;
 const blocks=()=>Array.from(document.querySelectorAll('[data-sync]'));
 const measure=()=>{
   if(scrollY<7)return {id:'top',part:0};
   if(scrollY+innerHeight>=root.scrollHeight-4)return {id:'bottom',part:0};
   const elements=blocks(),pos=at();
   let i=0;
   for(let j=0;j<elements.length;j++)if(elements[j].getBoundingClientRect().top<=pos)i=j;
   const b=elements[i].getBoundingClientRect();
   const end=elements[i+1]?.getBoundingClientRect().top??b.bottom;
   const part=Math.min(1,Math.max(0,(pos-b.top)/Math.max(1,end-b.top)));
   return {id:elements[i].dataset.sync,part}
 };
 // The shorter translation can run out of scroll range near the last paragraphs.
 // Keep the same line in view using only temporary space below the last control.
 let tail=0;
 const resetTail=()=>{if(tail){document.body.style.removeProperty('padding-bottom');tail=0}};
 addEventListener('scroll',()=>{
   if(tail&&scrollY+innerHeight<root.scrollHeight-tail-1)resetTail();
 },{passive:true});
 addEventListener('resize',resetTail);
 function restore(mark){
   if(!mark)return;
   resetTail();
   let y=0;
   if(mark.id==='bottom')y=root.scrollHeight;
   else if(mark.id!=='top'){
     const all=blocks(),i=all.findIndex(el=>el.dataset.sync===mark.id);
     if(i<0)return;
     const b=all[i].getBoundingClientRect();
     const next=all[i+1]?.getBoundingClientRect().top??b.bottom;
     y=scrollY+b.top+mark.part*(next-b.top)-at();
     const needed=Math.ceil(y+innerHeight-root.scrollHeight+8);
     if(needed>0){tail=needed;document.body.style.paddingBottom=tail+'px'}
   }
   window.scrollTo({top:y,behavior:'instant'});
 }
 let pending=0;
 const clearCopy=()=>{
    clearTimeout(pending);
    document.querySelector('#copy-fallback').hidden=true;
    document.querySelector('#feedback').textContent='';
 };
 function update(lang){
   root.dataset.language=lang;
   root.lang=lang==='zh'?'zh-CN':'en';
   document.title=document.querySelector('.story-head h1 > span[lang="'+root.lang+'"]').textContent+' — Fengdi Zhang';
   for(const a of document.querySelectorAll('[data-lang]')){
     a.setAttribute('aria-current',String(a.dataset.lang===lang));
   }
   image.alt=lang==='zh'?image.dataset.altZh:englishAlt;
   renderCount();
   clearCopy();
   document.querySelector('[data-copy]').title=lang==='zh'?'复制链接':'Copy link';
   document.querySelector('#copy-fallback').setAttribute('aria-label',lang==='zh'?'文章链接':'Article link');
   document.querySelector('.skip').textContent=lang==='zh'?'跳至文章':'Skip to article';
   document.querySelector('.languages').setAttribute('aria-label',lang==='zh'?'切换语言':'Language');
 }
 const address=lang=>new URL(lang==='zh'?'./?lang=zh':'./',location.href);
 function change(lang){
    if(lang===getLang()||!['en','zh'].includes(lang))return;
    const mark=measure(),dest=address(lang);
    if(/^#(?:(?:p|section-)\d+|essay|top)$/.test(location.hash))dest.hash=location.hash;
    try{history.replaceState(null,'',dest.href)}catch{
      // Restore the reading position if in-place URL changes are unavailable.
      dest.hash='read-'+mark.id+'-'+Math.round(10000*mark.part);
      location.replace(dest.href);return
    }
    update(lang);
    restore(mark);
    document.fonts.ready.then(()=>{if(getLang()===lang)restore(mark)});
 }
 for(const a of document.querySelectorAll('[data-lang]')){
   a.addEventListener('click',e=>{
    if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();change(a.dataset.lang)
   });
 }
 update(getLang());
 const deep=location.hash.match(/^#read-(\d+|top|bottom|head|image|end|h[123])-(\d+)$/);
 if(deep){
  const mark={id:deep[1],part:Math.min(1,Number(deep[2])/10000)};
  addEventListener('load',()=>document.fonts.ready.then(()=>{
     restore(mark);try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  }),{once:true});
 }
 const copy=document.querySelector('[data-copy]');
 copy.addEventListener('click',async()=>{
    clearCopy();
    const zh=getLang()==='zh';
    const uri=canonical+(zh?'?lang=zh':'');
    const out=document.getElementById('feedback');
    try{
      await navigator.clipboard.writeText(uri);
      if(zh!==(getLang()==='zh'))return;
      out.textContent=zh?'链接已复制。':'Link copied.';
      pending=setTimeout(clearCopy,3600);
    }catch{
      if(zh!==(getLang()==='zh'))return;
      const box=document.getElementById('copy-fallback');
      box.value=uri;box.hidden=false;box.focus();box.select();
      out.textContent=zh?'请复制下方链接。':'Copy the link below.';
    }
 });

 // Count one visible article load. Both languages share the same public URL.
 // Adapted from Busuanzi 3.6.9. No query, fragment or referring page is sent.
 const articleURL=new URL(canonical);
 let sent=false;
 async function recordView(){
   if(sent || document.visibilityState!=='visible' || document.prerendering)return;
   sent=true;
   document.removeEventListener('visibilitychange',recordView);
   document.removeEventListener('prerenderingchange',recordView);
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),8000);
   try{
     const response=await fetch('https://cdn.busuanzi.cc/api.php',{
       method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
       signal:controller.signal,body:JSON.stringify({url:canonical,referrer:''})
     });
     if(!response.ok)return;
     const value=(await response.json()).busuanzi_page_pv;
     if(!/^\d+$/.test(String(value)))return;
     const n=Number(value);
     if(!Number.isSafeInteger(n)||n<1)return;
     views=n;
     renderCount();
   }catch{
     // A blocked or unavailable counter must not interrupt reading.
   }finally{
     clearTimeout(timer);
     if(views===null)count.hidden=true;
   }
 }
 if(location.origin===articleURL.origin && location.pathname.replace(/index\.html$/,'')===articleURL.pathname && window.top===window){
   document.addEventListener('visibilitychange',recordView);
   document.addEventListener('prerenderingchange',recordView);
   recordView();
 }
})();
