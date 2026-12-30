'use strict';
(() => {
  const panel=document.getElementById('speakerPanel'), content=document.getElementById('speakerContent');
  const source=window.opener, status=document.getElementById('status'), back=document.getElementById('showDemo');
  const targetOrigin=location.protocol==='file:' ? '*' : location.origin;
  const waiting=document.getElementById('waiting');
  function line(tag,text,cls) {
    const node=document.createElement(tag);
    if (cls) node.className=cls;
    node.textContent=text;
    return node;
  }
  function away() {
    status.textContent='Disconnected';
    status.classList.remove('live');
    waiting.hidden=false;
    content.replaceChildren();
    delete panel.dataset.key;
    document.title='Speaker notes · Fleet demo';
  }
  function update(data) {
    if (data.key===panel.dataset.key) return;
    const id=data.key.split('|')[0].replace(/^VDM-L03-/, '');
    const card=FleetNotes[id];
    if (!card) return away();
    const blocks=[line('p',data.stage,'step'),line('h2',data.title)];
    function section(label,text,kind) {
      if (!text) return;
      const block=document.createElement('section');
      block.className=kind;
      block.append(line('h3',label),line('p',text));
      blocks.push(block);
    }
    section('Say',card.say,'say');
    section('On screen',data.question,'recap');
    section('Ask · pause for a reply',card.ask,'ask');
    section('Silent cue',card.cue,'cue');
    section('Listen for',card.listen,'listen');
    section('If needed',card.help,'help');
    for(const text of data.context) blocks.push(line('p',text,'context'));
    content.replaceChildren(...blocks);
    panel.dataset.key=data.key;
    waiting.hidden=true;
    status.textContent='Synced';
    status.classList.add('live');
    document.title=data.stage+' · Speaker notes';
    window.scrollTo(0,0);
  }
  addEventListener('message',event=>{
    if (!source || event.source!==source || (targetOrigin!=='*' && event.origin!==targetOrigin)) return;
    if (event.data?.type==='fleet:slide') update(event.data);
    if (event.data?.type==='fleet:away') away();
  });
  function connect() {
    if(!source||source.closed){back.disabled=true;away();return;}
    source.postMessage({type:'fleet:ready'},targetOrigin);
  }
  back.onclick=()=>{if (source&&!source.closed) source.focus();};
  addEventListener('pageshow',connect);
  addEventListener('focus',connect);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) connect();});
  setInterval(connect,800);
  connect();
})();
