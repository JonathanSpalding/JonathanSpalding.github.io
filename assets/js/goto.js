const API='https://api.goto.com';
// [group, name, method, path, scope, body]. {account}, {weekAgo} and {now} are filled in when sending;
// any other {placeholder} has to be replaced by hand first.
const PRESETS=[
  ['Me','My phone settings','GET','/users/v1/me','users.v1.read'],
  ['Me','My lines','GET','/users/v1/lines','users.v1.lines.read'],
  ['Account','Users and their lines','GET','/users/v1/users?accountKey={account}','users.v1.lines.read'],
  ['Account','Account details','GET','/voice-admin/v1/accounts/{account}','voice-admin.v1.read'],
  ['Account','Phone numbers','GET','/voice-admin/v1/phone-numbers?accountKey={account}','voice-admin.v1.read'],
  ['Account','Extensions','GET','/voice-admin/v1/extensions?accountKey={account}','voice-admin.v1.read'],
  ['Account','Devices','GET','/voice-admin/v1/devices?accountKey={account}','voice-admin.v1.read'],
  ['Account','Locations','GET','/voice-admin/v1/locations?accountKey={account}','voice-admin.v1.read'],
  ['Account','Call queues','GET','/voice-admin/v1/call-queues?accountKey={account}','voice-admin.v1.read'],
  ['Calls','Call history, last 7 days','GET','/call-history/v1/calls?accountKey={account}&startTime={weekAgo}&endTime={now}','cr.v1.read'],
  ['Calls','Call reports, last 7 days','GET','/call-events-report/v1/report-summaries?accountKey={account}&startTime={weekAgo}&endTime={now}','cr.v1.read'],
  ['Calls','Start a call','POST','/calls/v2/calls','calls.v2.initiate',{dialString:'{number to dial}',from:{lineId:'{line id}'}}],
  ['Messages and voicemail','Text conversations','GET','/messaging/v1/conversations?ownerPhoneNumber={your number}','messaging.v1.read'],
  ['Messages and voicemail','Send a text','POST','/messaging/v1/messages','messaging.v1.send',{ownerPhoneNumber:'{your number}',contactPhoneNumbers:['{their number}'],body:'Test message'}],
  ['Messages and voicemail','Voicemail boxes','GET','/voicemail/v1/voicemailboxes?accountKey={account}','voicemail.v1.voicemails.read'],
  ['Messages and voicemail','Faxes','GET','/fax/v1/faxes?accountKey={account}','fax.v1.read'],
];
const $=id=>document.getElementById(id);

const groups={};
PRESETS.forEach(([group,name],i)=>{
  if(!groups[group]){groups[group]=document.createElement('optgroup');groups[group].label=group;$('preset').append(groups[group])}
  groups[group].append(new Option(name,i));
});
function choose(){
  const [,,method,path,scope,body]=PRESETS[$('preset').value];
  $('method').value=method;$('path').value=path;$('body').value=body?JSON.stringify(body,null,2):'';
  $('scope').textContent='Your token needs the scope '+scope+'.';
  toggleBody();fail('');
}
function toggleBody(){$('bodybox').hidden=$('method').value==='GET'}
function fail(message){$('error').textContent=message;$('error').hidden=!message}
$('preset').onchange=choose;$('method').onchange=toggleBody;choose();

for(const id of ['token','account']){
  $(id).value=sessionStorage.getItem('goto-'+id)||'';
  $(id).oninput=()=>sessionStorage.setItem('goto-'+id,$(id).value.trim());
}
$('forget').onclick=()=>{for(const id of ['token','account']){sessionStorage.removeItem('goto-'+id);$(id).value=''}};

function fill(text,encode){
  const values={account:$('account').value.trim(),now:new Date().toISOString(),weekAgo:new Date(Date.now()-7*864e5).toISOString()};
  const filled=text.replace(/\{(account|now|weekAgo)\}/g,(all,key)=>values[key]?encode(values[key]):all);
  if(filled.includes('{account}'))throw Error('Enter your account key first. Sending “My phone settings” fills it in for you.');
  const left=filled.match(/\{[a-z][a-z ]*\}/i);
  if(left)throw Error('Replace '+left[0]+' with a real value first.');
  return filled;
}

$('form').onsubmit=async e=>{
  e.preventDefault();fail('');
  const method=$('method').value,token=$('token').value.trim().replace(/^Bearer\s+/i,'');
  let url,body;
  try{
    if(!token)throw Error('Paste an access token first.');
    url=new URL(fill($('path').value.trim(),encodeURIComponent).replace(/\+/g,'%2B'),API);
    // The token must never go to any other host.
    if(url.origin!==API)throw Error('The path has to be on api.goto.com.');
    if(method!=='GET'&&$('body').value.trim()){
      body=fill($('body').value,s=>s);
      try{JSON.parse(body)}catch(err){throw Error('The body isn’t valid JSON: '+err.message)}
    }
  }catch(err){return fail(err.message)}
  if(method!=='GET'&&!confirm(method+' '+url.pathname+'\n\nThis acts on your live GoTo account. Send it?'))return;

  $('send').disabled=true;$('send').textContent='Sending…';$('result').hidden=true;
  const start=performance.now();
  try{
    const res=await fetch(url,{method,body,credentials:'omit',headers:{Authorization:'Bearer '+token,Accept:'application/json',...(body&&{'Content-Type':'application/json'})}});
    let text=await res.text();
    try{
      const data=JSON.parse(text);text=JSON.stringify(data,null,2);
      const key=res.ok&&(data.accountKey||data.items?.[0]?.accountKey);
      if(key&&!$('account').value){$('account').value=key;sessionStorage.setItem('goto-account',key)}
    }catch{}
    $('status').textContent=[res.status,res.statusText,'in '+Math.round(performance.now()-start)+' ms'].filter(Boolean).join(' ');
    $('status').className=res.ok?'':'bad';
    $('output').textContent=text||'(empty response)';
    $('result').hidden=false;
    if(res.status===401)fail('GoTo rejected the token. It may have expired, since they last about an hour.');
    if(res.status===403)fail('GoTo refused this request. The token may be missing the scope, or your user may need admin rights.');
  }catch{fail('No readable response from GoTo. Check your connection and the path.')}
  finally{$('send').disabled=false;$('send').textContent='Send request'}
};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('output').textContent);$('copy').textContent='Copied'}catch{$('copy').textContent='Copy failed'}
  setTimeout(()=>$('copy').textContent='Copy response',1500);
};
