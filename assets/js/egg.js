// Shh: up up down down left right left right B A
{
  const code='ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a';
  let keys=[];
  addEventListener('keydown',e=>{
    if(e.repeat||!e.key)return;
    keys=[...keys,e.key.length===1?e.key.toLowerCase():e.key].slice(-10);
    if(keys.join(' ')!==code||document.querySelector('.dog'))return;
    const dog=document.createElement('div'),img=new Image();
    dog.className='dog';img.src='/assets/img/rottweiler.svg';img.alt='A dancing Rottweiler';
    dog.append(img);document.body.append(dog);
    setTimeout(()=>dog.remove(),24000);
  });
}
