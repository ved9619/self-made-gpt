const el = id=>document.getElementById(id);
const run=el('run'), promptBox=el('prompt'), story=el('story');
let worker, chars, busy=false, index=0;
const starts=[promptBox.value, 'HAMLET:\nTo be, or not to be', 'JULIET:\nO Romeo, Romeo!', 'KING RICHARD:\nMy kingdom for a horse!'];
el('shuffle').onclick=()=>{promptBox.value=starts[++index%starts.length];el('status').textContent=''};
el('temp').oninput=e=>el('value').textContent=Number(e.target.value).toFixed(2);
el('copy').onclick=async()=>{
  try {
    await navigator.clipboard.writeText(story.textContent);
    el('copy').textContent='Copied!';
    setTimeout(()=>el('copy').textContent='Copy text',1600);
  } catch { el('status').textContent='Select the passage to copy it manually.' }
};
function toggle(active){
  busy=active;
  run.textContent=active?'Stop  ■':'Generate  ✦';
  for(const name of ['prompt','temp','length','shuffle']) el(name).disabled=active;
}
function init(){
  run.disabled=true;
  worker=new Worker('worker.js');
  const fail=()=>{
    toggle(false);
    run.disabled=true;
    el('local').textContent='Model unavailable';
    el('status').textContent='Could not run the model. Refresh to try again.';
  };
  worker.onerror=fail;
  worker.onmessage=({data})=>{
    if(data.error) return fail();
    if(data.chars){
      chars=data.chars;
      run.disabled=false;
      toggle(false);
      el('local').textContent='Runs in your browser';
    }
    if(data.token) story.append(data.token);
    if(data.done) toggle(false);
  };
}
run.onclick=()=>{
  if(busy){ worker.terminate();toggle(false);init();return }
  const text=promptBox.value.replace(/[‘’]/g,"'").replace(/[–—]/g,'-');
  const bad=[...new Set([...text].filter(c=>!chars.includes(c)))];
  el('status').textContent=!text.trim()?'Enter an opening line.':bad.length?'Remove unsupported characters: '+bad.join(' '):'';
  if(el('status').textContent) return;
  toggle(true);
  story.textContent=text;
  el('result').hidden=false;
  worker.postMessage({text,temp:Number(el('temp').value),count:Number(el('length').value)});
  el('result').scrollIntoView({block:'nearest'});
};
init();
