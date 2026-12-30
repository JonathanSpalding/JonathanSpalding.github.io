// Loaded in the head so a saved theme applies before the page is drawn.
(()=>{
  const themes={aurora:'Aurora',nebula:'Nebula',sunset:'Sunset',lunar:'Lunar'},root=document.documentElement;
  let theme='aurora';
  try{const saved=localStorage.getItem('theme');if(Object.hasOwn(themes,saved))theme=saved}catch{}
  root.dataset.theme=theme;
  addEventListener('DOMContentLoaded',()=>{
    const label=document.createElement('label'),text=document.createElement('span'),select=document.createElement('select');
    label.className='theme';text.textContent='Theme';
    for(const key in themes)select.add(new Option(themes[key],key));
    select.value=theme;
    select.onchange=()=>{
      root.dataset.theme=select.value;
      try{localStorage.setItem('theme',select.value)}catch{}
      dispatchEvent(new Event('themechange'));
    };
    label.append(text,select);document.querySelector('nav .wrap').append(label);
  });
})();
