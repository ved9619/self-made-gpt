const $ = s=>document.querySelector(s);
const box=$('textarea'), thread=$('#thread'), notice=$('#notice'), form=$('form');
const first='First message downloads a 365 MB model';
let worker, busy=false, historyTurns=[];
function message(role,text){
  const node=document.createElement('div');
  node.className='message '+role;
  node.textContent=text;
  thread.append(node);
  thread.scrollTop=thread.scrollHeight;
  return node;
}
function finish(status,terminate=false){
  if(terminate){worker?.terminate();worker=null}
  busy=false;
  notice.textContent=status;
  $('#send').textContent='Send ↑';
  box.focus({preventScroll:true});
}
$('#reset').onclick=()=>{
  finish(busy || !worker ? first : 'Ready',busy);
  historyTurns=[];
  thread.replaceChildren();
  box.value='';
  $('#intro').hidden=$('#ideas').hidden=false;
};
$('#ideas').onclick=e=>{
  if(e.target.tagName==='BUTTON'){
    box.value=e.target.textContent;
    box.focus();
  }
};
box.onkeydown=e=>{
  if(e.key==='Enter' && !e.shiftKey && !e.isComposing){
    e.preventDefault();
    if(!busy) form.requestSubmit();
  }
};
form.onsubmit=e=>{
  e.preventDefault();
  if(busy){finish('Stopped',true);return}
  const content=box.value.trim();
  if(!content){box.focus();return}
  box.value='';
  busy=true;
  $('#intro').hidden=$('#ideas').hidden=true;
  $('#send').textContent='Stop';
  notice.textContent=worker?'Thinking…':'Preparing local chat…';
  message('user',content);
  const reply=message('assistant','');
  const fail=()=>{
    reply.textContent='Chat could not start or finish. Check your connection and available memory, then try again.';
    if(!box.value) box.value=content;
    finish('Could not generate a reply',true);
  };
  const question={role:'user',content};
  try{
    worker ??= new Worker('chat-worker.js',{type:'module'});
    worker.onerror=fail;
    worker.onmessage=({data})=>{
      if(data.failed) return fail();
      if(data.status) notice.textContent=data.status;
      if(data.chunk){
        const follow=thread.scrollHeight-thread.scrollTop-thread.clientHeight<60;
        reply.append(data.chunk);
        if(follow) thread.scrollTop=thread.scrollHeight;
        notice.textContent='Writing…';
      }
      if(data.done){
        if(!reply.textContent.trim()) return fail();
        historyTurns.push(question,{role:'assistant',content:reply.textContent});
        while(historyTurns.length>12 || historyTurns.reduce((n,m)=>n+m.content.length,0)>4200)
          historyTurns.splice(0,2);
        finish('Ready');
      }
    };
    worker.postMessage([{role:'system',content:'You are a helpful assistant. Give concise, direct answers.'},...historyTurns,question]);
  }catch{fail()}
};
