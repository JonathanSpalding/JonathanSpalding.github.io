// Address of the request server, e.g. 'https://requests.jonspalding.com'.
// It has to be HTTPS on a jonspalding.com subdomain, or browsers won't keep people signed in.
const SERVER='';

const $=id=>document.getElementById(id);
const el=(tag,props,...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
let me,searchId=0,loginId=0;

function say(text,bad){$('message').textContent=text;$('message').className=bad?'bad':'';$('message').hidden=!text}
function signedOut(){me=null;$('app').hidden=$('who').hidden=true;$('signin').hidden=false;clearSearch();$('q').value='';$('mine').replaceChildren();if($('seasons').open)$('seasons').close()}

async function api(path,body){
  let res;
  try{
    res=await fetch(SERVER+'/api/v1'+path,{credentials:'include',...(body&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  }catch{throw Error('Can’t reach the Plex request server right now. Try again later.')}
  const data=await res.json().catch(()=>({}));
  if(!res.ok||res.status===202){
    const err=Error(data.message||'Something went wrong. Try again.');err.status=res.status;
    if(me&&(res.status===401||(res.status===403&&data.error))){signedOut();err.message='You’ve been signed out. Sign in again.';say(err.message,true)}
    throw err;
  }
  return data;
}

// --- Sign in ---
const wait=ms=>new Promise(done=>setTimeout(done,ms));
async function plexToken(popup,current){
  let id=localStorage.getItem('plex-client');
  if(!id)localStorage.setItem('plex-client',id=crypto.randomUUID());
  const headers={Accept:'application/json','X-Plex-Product':"Jon's Plex requests",'X-Plex-Client-Identifier':id};
  const plex=async(path,method)=>{const r=await fetch('https://plex.tv/api/v2/pins'+path,{method,headers});if(!r.ok)throw Error('Plex sign-in isn’t responding. Try again.');return r.json()};
  const pin=await plex('?strong=true','POST');
  popup.location.href='https://app.plex.tv/auth/#!?'+new URLSearchParams({clientID:id,code:pin.code,'context[device][product]':headers['X-Plex-Product']}).toString().replace(/\+/g,'%20');
  // popup.closed can't be trusted once Plex loads, so keep checking until the time is up or a newer attempt starts.
  for(const end=Date.now()+10*60e3;Date.now()<end&&current();){
    await wait(1500);
    const {authToken}=await plex('/'+pin.id,'GET');
    if(authToken)return authToken;
  }
  throw Error('Plex sign-in timed out. Try again.');
}
$('login').onclick=async()=>{
  const popup=open('','plex-login','width=600,height=700');
  if(!popup)return say('Your browser blocked the Plex window. Allow pop-ups for this site and try again.',true);
  const id=++loginId,current=()=>id===loginId;
  say('Finish signing in in the Plex window. If you closed it, press the button again.');
  try{
    const authToken=await plexToken(popup,current);popup.close();
    if(!current())return;
    say('Signing you in…');
    await api('/auth/plex',{authToken});
    await start();
  }catch(err){
    if(!current())return;
    popup.close();
    say(err.status===403?'That Plex account doesn’t have access to Jon’s Plex. Ask Jon to share it with you.':err.message,true);
  }
};
$('logout').onclick=async()=>{
  try{await api('/auth/logout',{});signedOut();say('You’re signed out.')}catch(err){say(err.message,true)}
};

// --- Titles ---
const MOVIE_STATE={2:'Requested',3:'On its way',4:'On Plex',5:'On Plex',6:'Not available'};
const TV_STATE={5:'On Plex',6:'Not available'};
function card(item,type,action){
  const name=item.title||item.name,year=(item.releaseDate||item.firstAirDate||'').slice(0,4);
  const poster=item.posterPath?el('img',{className:'poster',alt:'',loading:'lazy',src:'https://image.tmdb.org/t/p/w342'+item.posterPath}):el('div',{className:'poster',textContent:'No poster'});
  return el('article',{className:'title'},poster,el('div',{},el('h3',{textContent:name}),el('span',{className:'note',textContent:[type==='tv'?'TV show':'Movie',year].filter(Boolean).join(', ')}),action));
}
const state=text=>el('span',{className:'state',textContent:text});
function requestAction(item){
  const type=item.mediaType,done=(type==='tv'?TV_STATE:MOVIE_STATE)[item.mediaInfo?.status];
  if(done)return state(done);
  const name=item.title||item.name;
  const button=el('button',{type:'button',textContent:type==='tv'?'Choose seasons':'Request'});
  button.setAttribute('aria-label',button.textContent+': '+name);
  button.onclick=async()=>{
    button.disabled=true;say('');
    try{
      if(type==='tv')await chooseSeasons(item.id,name);
      else{
        await api('/request',{mediaType:'movie',mediaId:item.id});
        button.replaceWith(state('Requested'));say('Requested '+name+'.');loadMine();
      }
    }catch(err){say(err.message,true)}
    finally{button.disabled=false}
  };
  return button;
}

// --- Find a title: suggestions come from the server, and only a chosen match can be requested ---
let matches=[],active=-1,timer;
const nameOf=item=>item.title||item.name;
const about=(item,type)=>[type==='tv'?'TV show':'Movie',(item.releaseDate||item.firstAirDate||'').slice(0,4)].filter(Boolean).join(', ');
function thumb(item,size){
  return item.posterPath?el('img',{className:'poster',alt:'',src:'https://image.tmdb.org/t/p/'+size+item.posterPath}):el('div',{className:'poster'});
}
function closeList(){$('matches').hidden=true;$('q').setAttribute('aria-expanded','false');highlight(-1)}
function openList(){if(matches.length){$('matches').hidden=false;$('q').setAttribute('aria-expanded','true')}}
function highlight(n){
  active=n;
  [...$('matches').children].forEach((li,i)=>li.setAttribute('aria-selected',i===n));
  if(n<0)$('q').removeAttribute('aria-activedescendant');
  else{$('q').setAttribute('aria-activedescendant','match'+n);$('matches').children[n].scrollIntoView({block:'nearest'})}
}
function clearSearch(){clearTimeout(timer);searchId++;matches=[];$('matches').replaceChildren();closeList();$('found').textContent='';$('choice').hidden=true;$('choice').replaceChildren()}
$('q').oninput=()=>{
  clearSearch();
  const q=$('q').value.trim();
  if(q.length>1)timer=setTimeout(()=>suggest(q),300);
};
async function suggest(q){
  const id=++searchId,imdb=q.match(/\btt\d{7,}\b/);
  $('found').textContent='Searching…';
  try{
    const query=encodeURIComponent(imdb?'imdb:'+imdb[0]:q).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
    const {results}=await api('/search?query='+query);
    if(id!==searchId)return;
    matches=results.filter(r=>r.mediaType==='movie'||r.mediaType==='tv').slice(0,8);
    $('matches').replaceChildren(...matches.map((item,i)=>{
      const li=el('li',{id:'match'+i},thumb(item,'w92'),el('span',{},el('strong',{textContent:nameOf(item)}),el('span',{className:'note',textContent:about(item,item.mediaType)})));
      li.setAttribute('role','option');li.setAttribute('aria-selected','false');
      li.onmousedown=e=>e.preventDefault();
      li.onclick=()=>choose(item);
      return li;
    }));
    $('found').textContent=matches.length?matches.length+(matches.length===1?' match':' matches'):'No movies or shows match that. Check the spelling, or paste an IMDb link.';
    openList();
  }catch(err){if(id===searchId){$('found').textContent='';say(err.message,true)}}
}
$('q').onkeydown=e=>{
  if(e.key==='Escape')return closeList();
  if(e.key==='Enter'){
    e.preventDefault();
    if(active>=0)choose(matches[active]);else openList();
    return;
  }
  if((e.key!=='ArrowDown'&&e.key!=='ArrowUp')||!matches.length)return;
  e.preventDefault();openList();
  const step=e.key==='ArrowDown'?1:-1;
  highlight(active<0?(step>0?0:matches.length-1):(active+step+matches.length)%matches.length);
};
$('q').onfocus=()=>{if($('choice').hidden)openList()};
$('q').onblur=closeList;

async function choose(item){
  const type=item.mediaType,id=++searchId;
  closeList();$('q').value=nameOf(item);$('found').textContent='Loading details…';say('');
  try{
    const full=await api('/'+type+'/'+item.id);
    if(id!==searchId)return;
    const imdb=full.externalIds?.imdbId||full.imdbId,actions=el('div',{className:'row'},requestAction({...full,mediaType:type}));
    actions.style.alignItems='center';
    if(/^tt\d+$/.test(imdb||''))actions.append(el('a',{href:'https://www.imdb.com/title/'+imdb+'/',target:'_blank',rel:'noopener noreferrer',textContent:'View on IMDb'}));
    $('choice').replaceChildren(thumb(full,'w342'),el('div',{},el('h2',{id:'choicename',textContent:nameOf(full)}),el('p',{className:'note',textContent:about(full,type)}),el('p',{textContent:full.overview||'No description available.'}),actions));
    $('found').textContent='';$('choice').hidden=false;$('choice').focus();
  }catch(err){if(id===searchId){$('found').textContent='';say(err.message,true)}}
}

let show;
async function chooseSeasons(id,name){
  const tv=await api('/tv/'+id),info=tv.mediaInfo||{},states={};
  // Status 3 is a declined request, 4 a failed one, 5 a finished one: none of those are waiting.
  (info.requests||[]).filter(r=>!r.is4k&&r.status<3).forEach(r=>(r.seasons||[]).forEach(s=>states[s.seasonNumber]='Requested'));
  (info.seasons||[]).forEach(s=>{const t={2:'Requested',3:'On its way',4:'Partly on Plex',5:'On Plex'}[s.status];if(t)states[s.seasonNumber]=t});
  const seasons=tv.seasons.filter(s=>s.seasonNumber>0);
  show={id,name};$('show').textContent=name;$('pickerror').hidden=true;
  $('list').replaceChildren(...seasons.map(s=>{
    const taken=states[s.seasonNumber];
    return el('label',{},el('input',{type:'checkbox',value:s.seasonNumber,disabled:!!taken}),el('span',{textContent:'Season '+s.seasonNumber}),...(taken?[el('span',{className:'note',textContent:taken})]:[]));
  }));
  const open=[...$('list').querySelectorAll('input:enabled')];
  if(open.length>1){
    const all=el('input',{type:'checkbox'});
    all.onchange=()=>open.forEach(b=>b.checked=all.checked);
    open.forEach(b=>b.onchange=()=>all.checked=open.every(o=>o.checked));
    $('list').prepend(el('label',{},all,el('strong',{textContent:'All seasons'})));
  }
  if(!open.length)$('list').append(el('p',{className:'note',textContent:'There are no more seasons to request.'}));
  $('ask').hidden=!open.length;
  $('seasons').showModal();
}
$('cancel').onclick=()=>$('seasons').close();
$('pick').onsubmit=async e=>{
  e.preventDefault();
  const picked=[...$('list').querySelectorAll('input[value]:checked:enabled')].map(b=>+b.value).filter(Boolean);
  const problem=t=>{$('pickerror').textContent=t;$('pickerror').hidden=!t};
  if(!picked.length)return problem('Pick at least one season.');
  problem('');$('ask').disabled=true;
  try{
    await api('/request',{mediaType:'tv',mediaId:show.id,seasons:picked});
    $('seasons').close();say('Requested '+show.name+'.');loadMine();
  }catch(err){$('seasons').open?problem(err.message):say(err.message,true)}
  finally{$('ask').disabled=false}
};

async function loadMine(){
  try{
    const {results}=await api('/request?take=12&requestedBy='+me.id);
    const cards=await Promise.all(results.map(async r=>{
      const item=await api('/'+r.type+'/'+r.media.tmdbId).catch(()=>null);
      const text={1:'Waiting for approval',3:'Declined',4:'Something went wrong'}[r.status]||{4:'Partly on Plex',5:'On Plex'}[r.media.status]||'On its way';
      return item&&card(item,r.type,state(text));
    }));
    if(!me)return;
    $('mine').replaceChildren(...cards.filter(Boolean));$('empty').hidden=!!results.length;
  }catch(err){if(me)say(err.message,true)}
}

async function start(){
  me=await api('/auth/me');
  $('name').textContent=me.displayName||me.plexUsername||'';
  $('signin').hidden=true;$('app').hidden=$('who').hidden=false;say('');loadMine();
}
if(!SERVER)say('Requests aren’t open yet. Check back soon.');
else start().catch(err=>{
  if(err.status===401||err.status===403)$('signin').hidden=false;
  else say(err.message,true);
});
