'use strict';
// Public rendering code. The preview, clean audience window and printed stills share it.
const View = (() => {
  function checked(table) {
    if (!table?.value) return false;
    let hash = 0;
    for (const char of JSON.stringify(table.value)) hash = (Math.imul(hash,31) + char.codePointAt(0)) >>> 0;
    return hash === table.check;
  }
  const lesson = typeof CHAPTERS === 'undefined' ? null : CHAPTERS.value;
  const data = FLEET.value;
  const valid = checked(FLEET) && data.run === 'spc_l03_viz_20261218_r001' &&
    data.version === '1.0.0-draft' && Object.keys(data.views).length === 110 &&
    Object.values(data.views).every(ids => ids.every(id => data.boxes[id]?.text));
  const deckOK = !!lesson && checked(CHAPTERS);
  const canShow = key => !!(valid && (Object.hasOwn(data.views,key) ||
    (deckOK && Object.hasOwn(lesson.views,key))));
  // Only the recorded proposal can change the question on the return view.
  function label(id,key) {
    const b=data.boxes[id];
    if (id!=='VDM-L03-S05.return.question') return b;
    const text=data.recap[key];
    return {...b,text,lines:[text]};
  }
  const publicText = key => data.views[key]?.map(id => label(id,key).text) ||
    (deckOK && lesson.views[key]?.items.map(v => v.text));
  const node = (tag,cls,text) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const coords = (el, [x,y,w,h]) => {
    el.style.setProperty('--x',x+'px');
    el.style.setProperty('--y',y+'px');
    el.style.setProperty('--w',w+'px');
    el.style.setProperty('--h',h+'px');
  };
  // The authored words and their reading order are independent of the studio layout.
  function draw(base, ids, key, missing) {
    const [id,variant]=base.split('.');
    const type=id.slice(8);
    const article=node('article','scene '+type+' v-'+variant);
    const text={}, context=node('div','context');
    for (const name of ids) {
      const kind=name.split('.').at(-1), {text:copy,lines}=label(name,key);
      const el=node(kind==='title'?'h1':'p','read '+kind);
      el.dataset.read=el.id=name;
      if (name.startsWith('proposal.')||name.startsWith('scope_basis.')) {
        el.textContent=copy;
        context.append(el);
        continue;
      }
      if (['north','central','south'].includes(kind))
        el.append(node('strong','',lines[0]),' '+lines.slice(1).join(' '));
      else if(kind==='title' && type==='S01')
        el.append(copy.split('120 robots')[0],node('mark','','120 robots'),'?' );
      else el.textContent=copy;
      text[kind]=el;
    }
    function photo(name,drawn='',slot=0) {
      const box=node('div','plate '+name);
      box.setAttribute('aria-hidden','true');
      box.dataset.equipment=name;
      const still=node('img','model'); still.alt='';
      still.onerror=()=>{
        if(!article.isConnected)return;
        if(['north','central','south'].includes(name)){box.hidden=true;missing(still.getAttribute('src'));return;}
        missing(still.getAttribute('src'));
        box.classList.add('emergency');
        const pieces=Art.parts(base);
        const items=name==='fleet'?pieces:[pieces[slot]];
        box.replaceChildren();
        for(const p of items){
          const pane=node('div','drawing');
          pane.innerHTML='<svg viewBox="'+p.rect.join(' ')+'">'+p.art+'</svg>';
          for (const pic of pane.querySelectorAll('image'))pic.remove();
          for (const g of pane.querySelectorAll('.substitute'))g.removeAttribute('class');
          box.append(pane);
        }
      };
      still.src='fleet-'+name+'.webp';
      box.append(still);
      if(drawn)box.insertAdjacentHTML('beforeend',drawn);
      return box;
    }
    const parts=(cls,...children)=>{
      const el=node('div',cls);
      el.append(...children);
      return el;
    };
    const notes=(...names)=>parts('body-text',...names.filter(n=>text[n]).map(n=>text[n]));
    const spec=data.studio.scenes[base.slice(8)];
    article.dataset.film=spec.clip||'';
    if(type==='S01'){
      const sites=['north','central','south'].map((name,i)=>
        parts('site '+name,photo(name,'',i),text[name]));
      article.append(parts('opening',text.title,text.case),photo('fleet'),parts('strip',...sites),text.limit);
    }else if(type==='S03'||['before','after'].includes(variant)){
      article.classList.add('compare');
      const lost=['lost','after'].includes(variant);
      const lane=(name,letter,i)=>parts('lane lane-'+letter,
        photo(name,Art.route(letter,lost),i),text[letter]);
      article.append(text.title,parts('lanes',lane('site','b',0),lane('board','c',1)),
        parts('gate',photo('gate','',2),text.boundary),notes('status','test','probabilistic_field','deterministic_field'));
      article.querySelector('.gate').dataset.gate='';
    }else{
      const figure=photo(spec.still,Art.overlay(base,spec.still));
      const legends=names=>parts('legends',...names.map(k=>text[k]));
      if(type==='S02'){
        if(variant==='unselected')article.append(text.title,text.definition,figure,text.options,text.record);
        if(variant==='A'||variant==='B'||variant==='C'){
          const ids=({A:['input','boundary','compute'],B:['sensor','link','compute'],C:['input','compute']})[variant];
          article.append(text.title,parts('visual',figure,legends(ids)),notes('raw','diagnostic','management','limit'));
        }
        if(variant==='D')article.append(text.title,figure,notes('new','existing','field'));
      }else if(type==='S04'){
        const group=text.scope?parts('visual',figure,text.scope):figure;
        article.append(text.title,group,notes('choice','eligibility','fixed','signal','threshold','recovery','result','test','cohort_field','recovery_field'));
      }else{
        article.classList.add('reviewing');
        article.append(text.title,notes('status','test','gap','boundary','release'),figure);
        if(text.question)article.append(text.question);
      }
    }
    article.append(context);
    const visible=[...article.querySelectorAll('[data-read]')].map(n=>n.dataset.read);
    if(visible.join('|')!==ids.join('|'))throw Error('Reading order mismatch '+base);
    return article;
  }

  // Decorative one-time shots. No playback event selects a lesson state.
  const active = new WeakMap();
  function film(host,page,missing){
    active.get(host)?.stop();
    const name=page.dataset.film;
    let movie,expiry,paused=false;
    function stop(){
      clearTimeout(expiry);
      if(!movie)return;
      const old=movie;movie=null;
      document.removeEventListener('visibilitychange',visibility);
      old.onplaying=old.onerror=old.onended=null;
      old.pause();old.removeAttribute('src');old.load();old.remove();
      paused=false;
      queueMicrotask(()=>{if(page.isConnected)host.dispatchEvent(new Event('shotend'))});
      page.classList.remove('in-shot');
    }
    function visibility(){if(document.hidden)stop()}
    function pause(value){
      paused=value;
      if(!movie)return;
      if(paused){clearTimeout(expiry);movie.pause();}
      else movie.play().catch(()=>{ if(!paused)stop() });
    }
    function start(){
      if(!name||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      const plate=page.querySelector('.plate.'+name);
      if(!plate || plate.classList.contains('emergency'))return;
      stop();
      const v=movie=node('video','film');
      v.muted=v.defaultMuted=v.playsInline=true;
      v.setAttribute('aria-hidden','true');
      v.tabIndex=-1;
      v.onplaying=()=>{
        if(v!==movie||!page.isConnected)return;
        clearTimeout(expiry);page.classList.add('in-shot');v.classList.add('show');
      };
      v.onended=stop;
      v.onerror=()=>{if(v===movie){missing('fleet-'+name+'.mp4');stop()}};
      v.onwaiting=()=>{clearTimeout(expiry);expiry=setTimeout(stop,900)};
      document.addEventListener('visibilitychange',visibility);
      plate.append(v);
      v.src='fleet-'+name+'.mp4';
      expiry=setTimeout(stop,950);
      v.play().catch(()=>{if(movie===v&&!paused)stop()});
    }
    const controls={start,stop,pause,get active(){return !!movie},get paused(){return paused}};active.set(host,controls);return controls;
  }
  function wrapped(el, lines) {
    lines.forEach((text,i) => {
      if (i) el.append(' ');
      el.append(node('span','wrap-line',text));
    });
  }
  // r003 lesson views retain the original 1280 x 720 coordinate system.
  function slide(key) {
    const view = lesson.views[key];
    const section = node('article','lesson');
    const figure = node('figure','figure');
    figure.innerHTML = view.art;
    figure.setAttribute('aria-hidden','true');
    section.append(node('div','mast','Industrial AI Governance     Lesson 3   /   Chapter '+view.chapter));
    for (const item of view.items) {
      const label = item.role === 'Figure label', title = item.role === 'H2';
      const el = node(title ? 'h1':'p', title ? 'heading' : label ? 'figure-label' : 'paragraph');
      const [x,y,w,h] = item.box;
      el.dataset.read = item.id;
      el.id = item.id;
      coords(el,[x*12.8-(label?704:0),y*7.2-(label?194:0),w*12.8,h*7.2]);
      el.style.textAlign = item.align;
      if (title) {
        const {phrase,color,start_em,end_em} = view.highlight;
        const pos = item.text.indexOf(phrase);
        el.append(item.text.slice(0,pos),node('mark','',phrase),item.text.slice(pos+phrase.length));
        el.style.setProperty('--accent',color);
        el.style.setProperty('--start',start_em+'em');
        el.style.setProperty('--end',end_em+'em');
      } else if (item.lines) {
        const words = item.text.split(' ');
        wrapped(el,item.lines.map(n=>words.splice(0,n).join(' ')));
      } else el.textContent = item.text;
      (label ? figure : section).append(el);
    }
    section.append(figure,node('div','reference',view.ref));
    return section;
  }
  function mount(host,key,missing = () => {}) {
    if (!canShow(key)) { host.replaceChildren(); throw Error('Unknown or incomplete view'); }
    const base = key.split('|')[0], isDemo = !!data.views[key];
    const page = isDemo ? draw(base,data.views[key],key,missing) : slide(key);
    const size = isDemo ? [1440,900] : [1280,720];
    const total = isDemo ? Art.duration(base) : 0;
    host.classList.toggle('deck',!isDemo);
    host.dataset.key = key;
    for (const image of page.querySelectorAll('svg image')) {
      const markError = () => {
        image.style.visibility = 'hidden';
        image.parentNode?.querySelector('.substitute')?.classList.remove('substitute');
        missing(image.getAttribute('href') || image.getAttribute('xlink:href'));
      };
      image.addEventListener('error',markError,{once:true});
    }
    const playback=film(host,page,missing);
    host.replaceChildren(page);
    function fit() {
      if (host.classList.contains('preview') || host.classList.contains('reference-size')) {
        page.style.setProperty('--scale', String(host.clientWidth / size[0]));
      }
      if (!isDemo) {
        const figure = page.querySelector('.figure');
        page.style.setProperty('--figure-scale',Math.min(1,host.clientWidth*.9/512));
        if (figure.clientWidth === 0) page.style.removeProperty('--figure-scale');
      }
    }
    fit();
    const paint = elapsed => {
      if (total) Art.paint(page,base,Math.min(total,elapsed));
    };
    paint(total);
    return {key, page, fit, total, paint,playback};
  }
  function audience(host) {
    let current;
    function fit() {
      const deck = host.classList.contains('deck');
      const width = deck ? 1280 : 1440, h = deck ? 720 : 900;
      const full = deck ? innerWidth >= 1000 : innerWidth >= width && innerHeight >= h;
      host.classList.toggle('reference-size',full);
      if (full) host.style.width = Math.min(document.documentElement.clientWidth, innerHeight*width/h) + 'px';
      else host.style.removeProperty('width');
      current?.fit();
    }
    addEventListener('resize',fit);
    return (key,missing) => {
      host.classList.toggle('deck',key.startsWith('SLD-'));
      fit();
      current = mount(host,key,missing);
      fit();
      scrollTo(0,0);
      return current;
    };
  }
  return {valid, deckOK, checked, canShow, publicText, mount, audience};
})();
