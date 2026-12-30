// Opens photos in a full-screen viewer. Without this script, each one opens as a plain image.
{
  const viewer=document.getElementById('viewer'),large=document.getElementById('large'),details=document.getElementById('details');
  const links=[...document.querySelectorAll('.photos a')];
  let current=0;
  const show=n=>{
    current=(n+links.length)%links.length;
    const link=links[current],small=link.querySelector('img');
    // Show the small copy until the large one has loaded.
    large.src=small.src;large.alt=small.alt;
    const full=new Image();
    full.onload=()=>{if(links[current]===link)large.src=full.src};
    full.src=link.href;
    details.replaceChildren(...[...link.parentElement.querySelector('.caption').children].map(x=>x.cloneNode(true)));
  };
  links.forEach((link,i)=>link.onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey)return;
    e.preventDefault();show(i);viewer.showModal();
  });
  document.getElementById('prev').onclick=()=>show(current-1);
  document.getElementById('next').onclick=()=>show(current+1);
  document.getElementById('close').onclick=()=>viewer.close();
  viewer.onkeydown=e=>{
    if(e.key==='ArrowLeft')show(current-1);
    if(e.key==='ArrowRight')show(current+1);
  };
  viewer.onclose=()=>links[current].focus();
}
