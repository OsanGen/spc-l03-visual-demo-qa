'use strict';
(() => {
  if (!Session.complete()) return;
  const $ = id => document.getElementById(id);
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const storage = 'spc-l03-fleet.public.v1';
  const lesson = 'https://osangen.github.io/industrial-ai-governance-class-3/';
  const titles = ['Fleet','Placement','Wireless','Scope','Return'];
  const choices = {A:'Remote',B:'Site',C:'Onboard',D:'Hold'};
  const reduced = () => media.matches || $('reduced').checked;
  let fresh=true;
  let state = Session.start(), view, frame, elapsed = 0, start = 0;
  function note(text='') {
    $('message').hidden = !text;
    $('message').textContent = text;
  }
  function save() {
    try {
      sessionStorage.setItem(storage,JSON.stringify({snapshot:Session.snapshot(state),reduce:$('reduced').checked}));
    } catch { /* Storage is optional. Saving to a file is still available. */ }
  }
  function restore() {
    try {
      const text = sessionStorage.getItem(storage);
      if (!text) return;
      const data = JSON.parse(text);
      const value = Session.restore(data.snapshot);
      if (!value) throw Error('Invalid snapshot');
      state = value; fresh=false;
      $('reduced').checked = data.reduce === true;
    } catch {
      note('The saved session could not be opened. Choose Start over to continue.');
      state = null;
    }
  }
  // This is a display preference. The validated demo state remains the sole
  // source of the current slide, proposal, comparison and closing question.
  const notesKey = storage + '.showNotes';
  const panel = $('speakerPanel'), notesBody = $('speakerContent');
  const docked = () => !panel.hidden && innerWidth >= 1100;
  function fit() {
    const large = docked() || (innerWidth >= 1440 && innerHeight >= 1030);
    const available = innerWidth - (docked() ? panel.offsetWidth : 0);
    $('stage').classList.toggle('reference-size',large);
    $('stage').style.width = large ? Math.min(available, Math.max(760,1.6*(innerHeight-130)))+'px' : '';
    view?.fit();
  }
  function syncNotes() {
    if (panel.hidden || !view || !state || panel.dataset.key===view.key) return;
    const id = state.base_key.replace(/^VDM-L03-/, '');
    const card = typeof FleetNotes==='undefined' ? null : FleetNotes[id];
    const stage = Session.stage(state), index = Session.stages.indexOf(stage);
    function line(tag, text, cls) {
      const el=document.createElement(tag);
      if (cls) el.className=cls;
      el.textContent=text;
      return el;
    }
    const tag = index < 0 ? $('still').textContent : '0'+(index+1)+' / 05  ·  '+titles[index];
    const blocks=[line('p',tag,'speaker-step'),line('h2',view.page.querySelector('h1').textContent)];
    function section(label,text,kind) {
      if (!text) return;
      const block=document.createElement('section');
      block.className='speaker-block '+kind;
      block.append(line('h3',label),line('p',text));
      blocks.push(block);
    }
    if (card) {
      section('Say',card.say,'say');
      section('On screen',view.page.querySelector('.question')?.textContent,'recap');
      section('Ask · pause for a reply',card.ask,'ask');
      section('Silent cue',card.cue,'cue');
      section('Listen for',card.listen,'listen');
      section('If needed',card.help,'help');
    } else {
      blocks.push(line('p','Notes could not load. Refresh this page to try again.'));
    }
    for (const item of view.page.querySelectorAll('.context p')) {
      blocks.push(line('p',item.textContent,'speaker-status'));
    }
    notesBody.replaceChildren(...blocks);
    notesBody.scrollTop=0;
    panel.dataset.key=view.key;
  }
  function toggleNotes(open) {
    panel.hidden=!open;
    $('speaker').setAttribute('aria-expanded',String(open));
    $('canvas').classList.toggle('has-notes',open);
    if (!open) {
      delete panel.dataset.key;
      notesBody.replaceChildren();
    }
    try { sessionStorage.setItem(notesKey, open ? '1' : '0'); } catch {}
    fit();
    if (open) syncNotes();
  }
  $('speaker').onclick=()=>toggleNotes(panel.hidden);
  $('speakerClose').onclick=()=>{toggleNotes(false);$('speaker').focus({preventScroll:true});};
  function movement() {
    const busy = !state.read_ready;
    $('stage').setAttribute('aria-busy',String(busy));
    const shot=view.playback.active;
    $('replay').hidden = busy || shot || (!view.total && !view.page.dataset.film) || reduced();
    $('pause').hidden = $('finish').hidden = !busy && !shot;
    $('pause').textContent = state.motion_status === 'paused' || view.playback.paused ? 'Resume' : 'Pause';
    $('next').disabled = busy && state.base_key.endsWith('.return');
  }
  function finish() {
    cancelAnimationFrame(frame);
    view.paint(view.total);
    state = {...state,read_ready:true,motion_status:'settled'};
    movement();
    save();
  }
  function run(now) {
    elapsed = Math.max(0,now-start);
    if (elapsed >= view.total) return finish();
    view.paint(elapsed);
    frame = requestAnimationFrame(run);
  }
  function play() {
    state = {...state,read_ready:false,motion_status:'playing'};
    start = performance.now()-elapsed;
    movement();
    frame = requestAnimationFrame(run);
  }
  function button(label,type,value,pressed) {
    const b=document.createElement('button');
    b.textContent=label;
    b.dataset.action=type;
    if (value) b.dataset.value=value;
    if (pressed !== undefined) b.setAttribute('aria-pressed',pressed);
    $('choices').append(b);
    return b;
  }
  function caption(label) {
    const item=document.createElement('small');
    item.textContent=label;
    $('choices').append(item);
  }
  function controls() {
    const stage = Session.stage(state), fallback = stage === 'FALLBACK';
    $('steps').hidden = fallback;
    $('still').hidden = !fallback;
    $('static').hidden = fallback;
    if (fallback) $('still').textContent = 'Static comparison · '+(Session.staticKeys.indexOf(state.base_key)+1)+' of 3';
    for (const b of $('steps').children) {
      if (b.dataset.stage === stage) b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
    }
    $('choices').replaceChildren();
    if (stage === 'S02') {
      caption('Preview');
      for (const [id,name] of Object.entries(choices)) {
        button(id+' · '+name,'PREVIEW_PLACEMENT',id,id===state.preview_placement);
      }
      const value=state.preview_placement;
      const recorded=value!=='NONE' && value===state.recorded_proposal;
      const record=button(recorded?'Recorded '+value:'Record proposal','RECORD_PROPOSAL',value);
      record.disabled = value==='NONE' || recorded;
      record.className='record';
    } else if (stage === 'S03') {
      caption('Robot wireless link');
      button('Connected','SET_LINK','connected',state.robot_link==='connected');
      button('Remove link','SET_LINK','lost',state.robot_link==='lost');
    } else if (stage === 'S04') {
      if (state.scope_basis==='NONE') {
        caption('Compare only');
        for (const id of ['A','B','C']) button(id+' · '+choices[id],'CHOOSE_SCOPE_BASIS',id);
      } else {
        caption('Comparing '+state.scope_basis);
        for (const [v,label] of [['none','No change'],['limited','Limited'],['wider','Wider']]) {
          button(label,'SET_SCOPE',v,state.scope_comparison===v);
        }
        button('Change option','REOPEN_SCOPE_BASIS');
      }
    }
    $('back').disabled = !state.route_history.length;
    $('next').querySelector('span').textContent = state.base_key.endsWith('.return') ? 'Return to slides' : 'Next';
    $('next').title = state.base_key.endsWith('.return') ? 'Continue to chapter 16' : 'Next stage (Right arrow)';
  }
  function render(animate=false,focus=false,shot=false) {
    cancelAnimationFrame(frame);
    fit();
    view=View.mount($('stage'),Session.key(state));
    if(shot&&!reduced())view.playback.start();
    controls();
    syncNotes();
    if (!panel.hidden && !docked()) scrollTo(0,0);
    elapsed=0;
    if (animate && view.total && !reduced()) {
      view.paint(0);
      play();
    } else finish();
    save();
    if (focus) {
      const heading=view.page.querySelector('h1');
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      scrollTo(0,0);
    }
  }
  function dispatch(type,fields={}) {
    const result=Session.apply(state,{type,...fields});
    note(result.message);
    if (result.state === state) return;
    if (result.emit) {
      view.playback.stop();
      // Keep the terminal view for the browser's Back action.
      const route=state.fallback_reason ? 'demo_unavailable' : 'main';
      state=result.state;
      location.assign(lesson+'#'+route+'/'+result.emit);
      return;
    }
    const before = state && Session.stage(state);
    state = result.state;
    if (type === 'PAUSE') {
      view.playback.pause(true);
      cancelAnimationFrame(frame);
      movement();
    } else if (type === 'PLAY') {view.playback.pause(false);play();}
    else if (type === 'SHOW_FINAL') {view.playback.stop();finish();}
    else render(result.animate || type==='REPLAY', type!=='REPLAY' &&
         (before!==Session.stage(state) || ['NEXT','BACK','FULL_RESTART','RELOAD'].includes(type)),
         !['RELOAD','BACK','RECORD_PROPOSAL','RESET_STAGE','REOPEN_SCOPE_BASIS'].includes(type));
  }
  function next(explicit) {
    if (!state.base_key.endsWith('.return')) dispatch('NEXT');
    else if (explicit && state.read_ready) dispatch('RETURN_TO_SLIDES');
    else note('Select Return to slides to continue to chapter 16.');
  }
  for (const [index,stage] of Session.stages.entries()) {
    const b=document.createElement('button'), n=document.createElement('span');
    n.textContent=String(index+1);
    b.append(n,titles[index]);
    b.dataset.stage=stage;
    b.onclick=()=>dispatch('JUMP_STAGE',{stage});
    $('steps').append(b);
  }
  $('choices').onclick=e=>{
    const b=e.target.closest('button');
    if (!b || b.disabled) return;
    const {action,value}=b.dataset;
    dispatch(action,value?{value}:{});
    const match=Array.from($('choices').children).find(n=>!n.disabled &&
      n.dataset.action===action && n.dataset.value===value);
    (match || $('choices').querySelector('[aria-pressed=true]') || $('choices').querySelector('button'))?.focus({preventScroll:true});
  };
  $('next').onclick=()=>next(true);
  $('back').onclick=()=>dispatch('BACK');
  $('replay').onclick=()=>dispatch('REPLAY');
  $('stage').addEventListener('shotend',()=>{if(state)movement()});
  $('pause').onclick=()=>{
    if(state.read_ready && view.playback.active){
      view.playback.pause(!view.playback.paused);
      movement();
    }else dispatch(state.motion_status==='paused'?'PLAY':'PAUSE');
  };
  $('finish').onclick=()=>dispatch('SHOW_FINAL');
  $('tools').onclick=()=>$('options').showModal();
  $('static').onclick=()=>{ $('options').close();dispatch('ENTER_FALLBACK',{reason:'presenter_selected_static'}); };
  $('reset').onclick=()=>{ $('options').close();dispatch('RESET_STAGE'); };
  $('restart').onclick=()=>{ $('options').close();$('confirm').showModal(); };
  $('yes').onclick=()=>dispatch('FULL_RESTART',{confirm:true});
  $('confirm').onclose=()=>{
    if (!state) $('confirm').showModal();
  };
  $('reduced').onchange=()=>{view.playback.stop();finish();save();};
  media.addEventListener('change',()=>view?.playback.stop());
  media.addEventListener('change',()=>{if (state) finish();});
  $('save').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(Session.snapshot(state))],{type:'application/json'}));
    a.download='fleet-snapshot.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    $('options').close();
  };
  $('restore').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    let snapshot;
    try{snapshot=JSON.parse(await file.text());}catch{snapshot=null;}
    e.target.value='';
    $('options').close();
    dispatch('RELOAD',{snapshot});
  };
  async function fullscreen() {
    if (!document.fullscreenEnabled) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {note('Use the full screen command in your browser menu.');}
  }
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=fullscreen;
  addEventListener('keydown',e=>{
    if (!state || e.repeat || e.defaultPrevented || e.metaKey || e.altKey || e.shiftKey || e.ctrlKey ||
      e.isComposing || document.querySelector('dialog[open]') || e.target.closest('input,select,textarea,[contenteditable]')) return;
    if (e.key==='Escape' && !panel.hidden) { $('speakerClose').click();return; }
    if (e.key.toLowerCase()==='n') { e.preventDefault();toggleNotes(panel.hidden);return; }
    if (['ArrowRight','ArrowLeft','f','F'].includes(e.key)) {
      e.preventDefault();
      if (e.key==='ArrowRight') next(false);
      else if(e.key==='ArrowLeft') dispatch('BACK');
      else fullscreen();
    }
  });
  addEventListener('resize',fit);
  addEventListener('beforeprint',()=>{
    if (!view) return;
    finish();
    $('stage').classList.add('reference-size');
  });
  addEventListener('afterprint',fit);
  addEventListener('pageshow',e=>{if(e.persisted && state?.return_emitted){restore();render();}});
  restore();
  try { if (sessionStorage.getItem(notesKey)==='1') toggleNotes(true); } catch {}
  if (state) render(false,false,fresh);
  else {
    $('confirm').querySelector('p').textContent='The saved session is incompatible. Start over to clear it and return to the fleet overview.';
    $('confirm').querySelector('button').hidden=true;
    $('confirm').showModal();
  }
})();
