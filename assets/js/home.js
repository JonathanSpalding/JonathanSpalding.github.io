// The star map behind the home page heading.
const c=document.getElementById('sky'),x=c.getContext('2d'),still=matchMedia('(prefers-reduced-motion: reduce)').matches,away={x:-999,y:-999};
let w,h,stars,m=away;
function size(){
  const r=devicePixelRatio||1;w=c.clientWidth;h=c.clientHeight;c.width=w*r;c.height=h*r;x.setTransform(r,0,0,r,0,0);
  stars=Array.from({length:Math.floor(Math.min(140,w*h/7500))},()=>({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.3,vy:(Math.random()-.5)*.3,r:Math.random()*1.6+.5}));
}
function link(a,b,max,color){
  const d=Math.hypot(a.x-b.x,a.y-b.y);
  if(d<max){x.strokeStyle=color;x.globalAlpha=(1-d/max)*.6;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke();x.globalAlpha=1}
}
function draw(){
  x.clearRect(0,0,w,h);x.fillStyle='#fff';
  stars.forEach((s,i)=>{
    if(!still){s.x=(s.x+s.vx+w)%w;s.y=(s.y+s.vy+h)%h}
    x.beginPath();x.arc(s.x,s.y,s.r,0,7);x.fill();
    for(let j=i+1;j<stars.length;j++)link(s,stars[j],110,col.link);
    link(s,m,190,col.star);
  });
  if(!still)requestAnimationFrame(draw);
}
const hero=c.parentElement;
hero.onpointermove=e=>{const b=c.getBoundingClientRect();m={x:e.clientX-b.left,y:e.clientY-b.top}};
hero.onpointerleave=()=>m=away;
addEventListener('resize',()=>{if(c.clientWidth!==w){size();if(still)draw()}});
const col={},root=document.documentElement;
function paint(){const s=getComputedStyle(root);col.link=s.getPropertyValue('--link').trim();col.star=s.getPropertyValue('--star').trim()}
paint();size();draw();
addEventListener('themechange',()=>{paint();if(still)draw()});
