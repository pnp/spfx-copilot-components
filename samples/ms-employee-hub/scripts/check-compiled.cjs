const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {createRequire} = require('node:module');
const assert = require('node:assert/strict');
const r = createRequire(path.join(process.cwd(), 'package.json'));
const {chromium} = r('playwright-core');
const JSZip = r('jszip');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const hash = b => createHash('sha256').update(b).digest('hex');
const decode = s => s.replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const unique = (list, key) => assert.equal(new Set(list.map(key)).size, list.length);
const stamp = '2026-11-27T09:00:00Z';
const sessionOutput = path.resolve('review/evidence/compiled-host.json');

async function checkFullscreenResize(frame) {
  const story=frame.getByRole('list',{name:'Published stories'}).getByRole('button',{expanded:false}).nth(1);
  const title=await story.locator('strong').innerText();
  await story.click();
  const start=await frame.evaluate(()=>{
    hub.active.requestDisplayModeAsync=async mode=>{
      hub.cap=1120;frameElement.style.height=hub.cap+'px';
      hub.active.hostContext={...hub.active.hostContext,displayMode:mode,containerDimensions:{maxHeight:hub.cap}};
      hub.active.render();return {mode};
    };
    return hub.sizes.length;
  });
  await frame.getByRole('button',{name:/^Expand /}).evaluate(async button=>{
    button.click();
    for(const w of [440,560,680,800,900]){
      frameElement.style.width=w+'px';
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    }
  });
  await frame.locator('main[data-hub-mode="full"][data-route="company/news"]').waitFor();
  await frame.getByRole('article').getByRole('heading',{name:title,exact:true}).waitFor();
  await frame.waitForFunction(()=>hub.fullAutoSizes.at(-1)?.[0]===900);
  const transition=await frame.evaluate(async n=>{
    await new Promise(r=>setTimeout(r,250));
    return {viewport:[innerWidth,innerHeight],automaticHeight:hub.fullAutoSizes.at(-1)[1],explicitRequests:hub.sizes.slice(n)};
  },start);
  assert.deepEqual(transition.explicitRequests,[],'Full-screen Expand must not send a second sizing signal alongside the SDK observer');
  assert.deepEqual(transition.viewport,[900,1120],'Expand must keep the actual viewport allocated by the host');

  const scrollbars=await frame.evaluate(async height=>{
    const start=hub.fullAutoSizes.length,widths=new Set(),overflow=new Set();
    for(let i=0;i<20;i++){
      frameElement.style.height=(i%2?height+100:280)+'px';
      hub.active.hostContext={...hub.active.hostContext,containerDimensions:{width:900,maxHeight:height+100+i}};
      hub.active.render();
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      widths.add(document.querySelector('[data-hub-theme]').getBoundingClientRect().width);
      overflow.add(document.documentElement.scrollHeight>innerHeight);
    }
    await new Promise(r=>setTimeout(r,200));
    return {extraMeasurements:hub.fullAutoSizes.length-start,contentWidths:[...widths],overflow:[...overflow].sort()};
  },transition.automaticHeight);
  assert.deepEqual(scrollbars,{extraMeasurements:0,contentWidths:[883],overflow:[false,true]},'Scrollbar transitions must not reflow the view or change its measured size');

  await frame.evaluate(()=>{
    frameElement.style.height='280px';
    hub.active.hostContext={...hub.active.hostContext,containerDimensions:{maxHeight:280}};
    hub.active.render();
  });
  await frame.getByRole('button',{name:'Microsoft: Go to Home',exact:true}).click();
  await frame.locator('main[data-route="company/home"] [data-layout]').waitFor();
  await frame.waitForFunction(h=>hub.fullAutoSizes.at(-1)[1]>h,transition.automaticHeight);
  const capped=await frame.evaluate(()=>{
    scrollTo(0,100);
    return {viewportHeight:innerHeight,contentHeight:hub.fullAutoSizes.at(-1)[1],canScroll:scrollY>0};
  });
  assert.equal(capped.viewportHeight,280); assert.equal(capped.canScroll,true,'Content must stay reachable inside a maximum-height viewport');
  await frame.getByRole('button',{name:'Back',exact:true}).click();
  await frame.locator('main[data-route="company/news"]').waitFor();
  await frame.evaluate(()=>{
    hub.active.hostContext={...hub.active.hostContext,containerDimensions:{width:900,height:280}};
    hub.active.render();
  });
  await frame.getByRole('navigation',{name:'Workspaces'}).getByRole('button',{name:'HRWeb'}).click();
  await frame.locator('main[data-route="hr/home"] [data-layout]').waitFor();
  const fixed=await frame.evaluate(()=>{
    scrollTo(0,100);return {viewportHeight:innerHeight,canScroll:scrollY>0};
  });
  assert.deepEqual(fixed,{viewportHeight:280,canScroll:true},'Navigation in a fixed full-screen viewport must scroll without reallocating the frame');
  await frame.evaluate(()=>{
    hub.active.hostContext={...hub.active.hostContext,displayMode:'inline',containerDimensions:undefined};
    frameElement.style.width='390px';hub.active.render();
  });
  await frame.waitForFunction(()=>hub.autoSizes.at(-1)?.[0]===390&&document.querySelector('main')?.dataset.hubMode==='inline');
  await frame.evaluate(()=>{
    hub.active.requestDisplayModeAsync=async mode=>{
      frameElement.style.cssText='display:block;width:900px;height:280px;border:0';
      hub.active.hostContext={...hub.active.hostContext,displayMode:mode,containerDimensions:{height:280}};
      hub.active.render();return {mode};
    };
  });
  await frame.getByRole('button',{name:/^Expand /}).click();
  await frame.locator('main[data-hub-mode="full"][data-route="hr/home"] [data-layout]').waitFor();
  await frame.evaluate(()=>new Promise(r=>setTimeout(r,200)));
  const explicitRequests=await frame.evaluate(n=>hub.sizes.slice(n),start);
  assert.deepEqual(explicitRequests,[],'Full-screen navigation, host bounds, collapse and re-expansion must not issue explicit requests');
  return {expandViewport:transition.viewport,detailHeight:transition.automaticHeight,scrollbarTransitions:20,...scrollbars,capped,fixed,inlineWidthAfterCollapse:390,explicitRequests:explicitRequests.length};
}

async function checkResize(page,base,file,exportName,mode,landing) {
  const width=mode==='full'?900:390, height=mode==='full'?1120:80;
  const iframe=await page.evaluateHandle(({url,width,height})=>{
    const el=document.createElement('iframe');el.src=url;
    el.style.cssText=`display:block;width:${width}px;height:${height}px;border:0`;document.body.appendChild(el);return el;
  },{url:base,width,height});
  try {
    const frame=await iframe.asElement().contentFrame();
    await frame.waitForFunction(()=>window.hub?.start);
    await frame.addStyleTag({content:'html,body{margin:0}::-webkit-scrollbar{width:17px}'});
    await frame.addScriptTag({url:base+'/ClientSideAssets/'+file});
    let releaseChunk;
    const chunkGate=new Promise(resolve=>{releaseChunk=resolve;});
    const chunk=`**/ClientSideAssets/chunk.hub-${landing||'company'}_*.js`;
    const workspaceChunk=page.waitForRequest(chunk);
    await page.route(chunk,async route=>{await chunkGate;await route.fallback();},{times:1});
    await frame.evaluate(({file,exportName,mode,height,landing})=>{
      hub.sizes=[];hub.autoSizes=[];hub.fullAutoSizes=[];hub.cap=height;
      hub.onSize=async(w,h)=>{
        hub.sizes.push([w,h]);
        frameElement.style.width=w+'px';frameElement.style.height=Math.min(h,hub.cap)+'px';
        dispatchEvent(new Event('resize'));return true;
      };
      // The framework observer stays active across modes. In full screen the host retains its viewport.
      const measure=()=>{
        if(!hub.active)return;
        const full=hub.active.hostContext.displayMode==='fullscreen';
        const sizes=full?hub.fullAutoSizes:hub.autoSizes;
        const height=Math.ceil(document.getElementById('host').getBoundingClientRect().height);
        const last=sizes.at(-1);
        if(!height||(last?.[0]===innerWidth&&last[1]===height))return;
        sizes.push([innerWidth,height]);
        if(!full)frameElement.style.height=Math.min(height,hub.cap)+'px';
      };
      new ResizeObserver(measure).observe(document.getElementById('host'));
      addEventListener('resize',measure);
      hub.start({file,exportName,properties:landing?{landing}:{},mode});
    },{file,exportName,mode,height,landing});
    try {
      await workspaceChunk;
      const loading=await frame.evaluate(async()=>{
        hub.active.render(); // An SDK host-context rerender may arrive while initialization awaits the chunk.
        await new Promise(r=>setTimeout(r,250));
        return {explicit:hub.sizes.length,automatic:hub.autoSizes.length+hub.fullAutoSizes.length,rendered:!!document.querySelector('main')};
      });
      assert.deepEqual(loading,{explicit:0,automatic:0,rendered:false},`A cold ${mode} load must not resize to or show a temporary card`);
    } finally {releaseChunk();}
    if(mode==='full'){
      const expected=landing?`${landing}/home`:'company/news';
      await frame.locator(`main[data-hub-mode="full"][data-route="${expected}"] [data-layout]`).waitFor();
      await frame.waitForFunction(()=>hub.fullAutoSizes.length);
      await frame.evaluate(()=>new Promise(r=>setTimeout(r,200)));
      const cold=await frame.evaluate(()=>({viewport:[innerWidth,innerHeight],measurements:hub.fullAutoSizes.length,explicitRequests:hub.sizes.length}));
      assert.deepEqual(cold,{viewport:[width,height],measurements:1,explicitRequests:0},'A direct full-screen activation must measure only the finished view and preserve the host viewport');
      return cold;
    }
    const stories=frame.getByRole('list',{name:'Published stories'});
    await stories.waitFor();
    await frame.waitForFunction(()=>hub.autoSizes.length);
    const read=()=>frame.evaluate(()=>({calls:hub.autoSizes.length,explicit:hub.sizes.length,width:innerWidth,height:hub.autoSizes.at(-1)[1],contentWidth:document.querySelector('[data-hub-theme]').getBoundingClientRect().width}));
    const initial=await read();
    assert.equal(initial.width,390);assert(initial.contentWidth<390,'Exercise a classic scrollbar gutter, not just overlay scrollbars');
    assert.equal(initial.calls,1,'The mock SDK should measure the finished card once on cold load');
    assert.equal(initial.explicit,0,'The component must not also request the initial inline size');
    assert(await frame.evaluate(()=>{scrollTo(0,100);return scrollY>0;}),'A capped card must remain scrollable');
    await frame.evaluate(async tall=>{
      for(let i=0;i<20;i++){
        frameElement.style.height=(i%2?tall+30:80)+'px';
        await new Promise(r=>requestAnimationFrame(r));
      }
      hub.cap=3000;
    },initial.height);
    await frame.evaluate(()=>new Promise(r=>setTimeout(r,200)));
    const afterScrollbars=await read();
    assert.deepEqual(afterScrollbars,initial,'Scrollbar appearance/disappearance must neither reflow content nor trigger a new size request');
    await stories.getByRole('button',{expanded:false}).first().click();
    await frame.waitForFunction(h=>hub.autoSizes.at(-1)[1]>h,initial.height);
    const open=await read();assert.equal(open.calls,initial.calls+1);
    await stories.getByRole('button',{expanded:true}).first().click();
    await frame.waitForFunction(h=>hub.autoSizes.at(-1)[1]===h,initial.height);
    const closed=await read();assert.equal(closed.calls,open.calls+1);
    await iframe.evaluate(async el=>{
      for(const width of [380,370,360,350,340]){
        el.style.width=width+'px';
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      }
    });
    await frame.waitForFunction(()=>hub.autoSizes.at(-1)[0]===340);
    const final=await read();assert.equal(final.width,340);assert.equal(final.explicit,0);
    await frame.evaluate(()=>new Promise(r=>setTimeout(r,200)));assert.deepEqual(await read(),final);
    const fullscreen=await checkFullscreenResize(frame);
    return {entry:2,width:initial.width,contentWidth:initial.contentWidth,scrollbarTransitions:20,requestsDuringTransitions:afterScrollbars.calls-initial.calls,closedHeight:initial.height,expandedHeight:open.height,finalWidth:final.width,explicitInlineRequests:final.explicit,initialAutomaticMeasurements:initial.calls,fullscreen};
  } finally {await iframe.evaluate(el=>el.remove());}
}

(async () => {
  const {toolDescription}=await import('./routing.mjs');
  const {reviewBrowserPath}=await import('./review.mjs');
  const rows = read('config/hub-catalog.json'), cases = read('review/routing-cases.json'), starters = read('config/conversation-starters.json');
  const bytes = fs.readFileSync('sharepoint/solution/ms-employee-hub.sppkg'), zip = await JSZip.loadAsync(bytes);
  const members = Object.values(zip.files).filter(f => !f.dir);
  const manifests = await Promise.all(members.filter(f => /\/(?:CopilotComponent|WebPart)_[\da-f-]+\.xml$/i.test(f.name)).map(async f => {
    const raw = await f.async('string');
    return JSON.parse(decode(raw.match(/ComponentManifest="([^"]+)"/)[1]));
  }));
  const tools = manifests.filter(m => m.componentType === 'CopilotComponent'), webParts=manifests.filter(m => m.componentType === 'WebPart');
  assert.equal(tools.length,30); assert.equal(webParts.length,34); unique(manifests,m=>m.id); unique(tools,m=>m.loaderConfig.exportName); unique(webParts,m=>m.loaderConfig.exportName);
  assert.equal(read('config/copilot-agent.json').agents.length,1);
  assert.deepEqual(read('config/copilot-agent.json').agents[0].components.toSorted(),tools.map(m=>m.id).toSorted());
  unique(rows,c=>c.tool); unique(rows,c=>c.route); unique(rows,c=>c.examplePrompt.toLowerCase()); unique(rows,c=>c.description.toLowerCase()); unique(cases,c=>c.alternate.toLowerCase());
  assert.equal(new Set(rows.flatMap(c=>{const alt=cases.find(x=>x.id===c.id);return [c.examplePrompt.toLowerCase(),alt.alternate.toLowerCase()]})).size,60);
  const agentBytes = await members.find(f=>f.name.endsWith('.zip')).async('nodebuffer'), a = await JSZip.loadAsync(agentBytes);
  const decl = JSON.parse(await a.file('declarativeAgent.json').async('string'));
  const expectedStarters=[3,9,7,4,15,17,12,22,25,27,8,29];
  assert.deepEqual(starters.map(s=>s.entry),expectedStarters); assert.deepEqual(decl.conversation_starters,starters.map(({title,text})=>({title,text})));
  const homes={MicrosoftHomeWorkspaceWebPart:'company',HRwebWorkspaceWebPart:'hr',TechWebWorkspaceWebPart:'tech',BusinessSltWorkspaceWebPart:'business'};
  for(const tool of tools) {
    assert.equal(tool.tools.length,1);
    const t=tool.tools[0], row=rows.find(c=>c.tool===t.name); assert(row, t.name);
    assert.equal(t.description.default,toolDescription(row));
    assert.deepEqual(Object.keys(t.propertiesSchema.properties),row.fields); assert.deepEqual(t.propertiesSchema.required||[],[]); assert.equal(t.propertiesSchema.additionalProperties,false);
    assert(!row.fields.some(k=>/^(?:actor|viewer|userId|confirm|approved|decision|role|grant)$/i.test(k)));
  }
  const matrix=read('review/evidence/visual-matrix.json'); assert.deepEqual(matrix.errors,[]);
  for(const row of rows) {
    const m=matrix.routedExamples.filter(e=>e.entry===row.id);
    assert.equal(m.length,1); assert.equal(m[0].route,row.id===30?`${m[0].inputs.landing}/home`:row.route); assert.deepEqual(m[0].inputs,cases.find(c=>c.id===row.id).inputs);
  }
  const scriptBytes = new Map(await Promise.all(members.filter(f=>f.name.startsWith('ClientSideAssets/') && !/\.(?:zip|txt)$/.test(f.name)).map(async f=>['/'+f.name,await f.async('nodebuffer')])));
  const sdk = `<script>
    const hub={}; window.hub=hub; hub.snapshots=[]; hub.messages=[]; hub.modules={};
    window.define=(deps,factory)=>{
      const modules={
        react:React,'react-dom/client':ReactDOM,
        '@microsoft/sp-copilot-component':{BaseCopilotComponent:function(){},createCopilotTextContent:text=>({type:'text',text})},
        '@microsoft/sp-webpart-base':{BaseClientSideWebPart:function(){}},
        '@microsoft/sp-property-pane':{PropertyPaneDropdown:(...args)=>args,PropertyPaneTextField:(...args)=>args}
      };hub.modules[document.currentScript.src.split('/').pop()]=factory(...deps.map(n=>{if(!modules[n])throw Error(n);return modules[n]}));
    };
    hub.start=async({file,exportName,kind,properties,mode})=>{
      if(hub.active)hub.active.onDispose();
      const el=document.getElementById('host');
      hub.snapshots=[];hub.messages=[];hub.active=undefined;
      const mod=hub.modules[file][exportName], clazz=mod.default||mod, obj=new clazz();
      const instanceId=crypto.randomUUID();
      Object.assign(obj,{properties,instanceId,domElement:el,hostContext:{theme:'light',displayMode:mode==='full'?'fullscreen':'inline',availableDisplayModes:['inline','fullscreen']},
        context:{pageContext:{user:{displayName:'Test colleague',loginName:'fixture-a'}},instanceId,domElement:el,copilotBridge:{
          updateModelContextAsync:async arg=>hub.snapshots.push(arg),sendFollowUpMessageAsync:async arg=>{hub.messages.push(arg);return {isError:false}}}},
        requestSizeChangeAsync:(w,h)=>hub.onSize?hub.onSize(w,h):Promise.resolve(true),requestDisplayModeAsync:async()=>({mode:'fullscreen'})});
      hub.active=obj;if(kind!=='WebPart')await obj.onInit?.();obj.render();return {entry:obj.entry,landing:obj.landing};
    };
  </script>`;
  const rb=fs.readFileSync('node_modules/react/umd/react.production.min.js'), db=fs.readFileSync('node_modules/react-dom/umd/react-dom.production.min.js');
  const base='http://localhost:41335', errors=[], visited=[], snapshots=[], unknownReferences=[], stateProbes=[];
  let resizeProbe;
  const browser=await chromium.launch({executablePath:await reviewBrowserPath(),headless:true,ignoreDefaultArgs:['--hide-scrollbars']});
  try{
    const page=await browser.newPage({viewport:{width:1024,height:900},reducedMotion:'reduce'});page.setDefaultTimeout(7500);
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('**/*',async request=>{
      const u=new URL(request.request().url()), p=u.pathname;
      if(u.origin!==base){errors.push('Unexpected off-origin request: '+u.origin);return request.abort();}
      if(p==='/')return request.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><div id="host"></div><script src="/react.js"></script><script src="/dom.js"></script>${sdk}`});
      const b=p==='/react.js'?rb:p==='/dom.js'?db:scriptBytes.get(p);
      if(!b){errors.push('Unknown package member: '+p);return request.fulfill({status:404,body:''});}
      return request.fulfill({contentType:p.endsWith('.js')?'application/javascript':p.endsWith('.png')?'image/png':p.endsWith('.svg')?'image/svg+xml':'image/jpeg',body:b});
    });
    await page.clock.setFixedTime(new Date(stamp));
    for (const [kind,list] of [['CopilotComponent',tools],['WebPart',webParts]]){
      await page.goto(base);
      const first=list[0].loaderConfig;
      const file=first.scriptResources[first.entryModuleId].path;
      await page.addScriptTag({url:base+'/ClientSideAssets/'+file});
      for (const m of list){
        const c=kind==='CopilotComponent'?rows.find(c=>c.tool===m.tools[0].name):rows.find(c=>(c.part+'WebPart').toLowerCase()===m.alias.toLowerCase())||rows.find(c=>c.id===30&&homes[m.alias]);
        assert(c,`No matching entry for packaged alias ${m.alias}`);
        const fix=homes[m.alias], isC=kind==='CopilotComponent', inputs=cases.find(x=>x.id===c.id).inputs;
        const check=async(properties,mode)=>{
          const route=c.id===30?(fix||(isC?properties.landing:undefined)||'company')+'/home':c.route;
          const config=m.loaderConfig;assert.equal(config.scriptResources[config.entryModuleId].path,file);
          const active=await page.evaluate(a=>hub.start(a),{file,exportName:config.exportName,kind,properties,mode});assert.equal(active.entry,c.id); assert.equal(active.landing,fix);
          await page.locator(`main[data-route="${route}"][data-hub-mode="${!isC&&c.id===30?'full':mode}"]`).waitFor();
          await page.waitForFunction(()=>!Array.from(document.querySelectorAll('[role=status]')).some(e=>e.innerText.startsWith('Opening ')) && document.querySelectorAll('main h2,main h3,main h1').length);
          await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));
          const result=await page.evaluate(()=>({mains:document.querySelectorAll('main').length, route:document.querySelector('main').dataset.route,layout:document.querySelector('main [data-layout]')?.dataset.layout,
            headings:[...document.querySelectorAll('main h1,main h2,main h3')].filter(e=>e.checkVisibility()).map(e=>e.innerText).slice(0,3),
            last:hub.snapshots.at(-1)?.structuredContent, passiveMessages:hub.messages.length, tabs:[...document.querySelectorAll('nav[aria-label="Workspaces"] button')].map(e=>e.textContent),
            activeTab:document.querySelector('nav[aria-label="Workspaces"] [aria-current="page"]')?.textContent}));
          assert.equal(result.mains,1);assert.equal(result.passiveMessages,0);assert(result.headings.length);
          if(isC){assert.equal(result.last?.tool,c.tool,`${m.alias} reported ${result.last?.tool}`);assert.equal(result.last.route,route);assert(!['denied','unavailable','receipt'].includes(result.last.stage),`${m.alias}: ${result.last.stage}`);}
          else assert.equal(result.last,undefined);
          if(mode==='full'&&!fix){
            const labels={company:'Home',hr:'HRWeb',tech:'TechWeb',business:'Business'};
            assert.deepEqual(result.tabs,Object.values(labels));assert.equal(result.activeTab,labels[c.id===29?'company':route.split('/')[0]],`${m.alias} selected the wrong workspace`);
          }else if(fix||c.id!==30)assert.deepEqual(result.tabs,[]);
          visited.push({kind,id:c.id,alias:m.alias,guid:m.id,mode,route:result.route,primaryTab:result.activeTab,parameters:Object.keys(properties).length>0,headings:result.headings,layout:result.layout});
        };
        if(isC) {await check({},'inline');await check(inputs,'inline');await check(inputs,'full');}
        else await check(c.id===30?{}:inputs,c.id===30?'full':'inline');
        if(!isC && c.id===30 && (!fix || fix==='tech')){
          const nav=page.getByRole('navigation',{name:'Workspaces',exact:true});
          if(!fix)await nav.getByRole('button',{name:'TechWeb',exact:true}).click();
          await page.getByRole('button',{name:'Get IT help',exact:true}).click();await page.getByLabel('What happened?').waitFor();
          if(fix)assert.equal(await nav.count(),0);else assert.equal(await nav.locator('[aria-current="page"]').innerText(),'TechWeb');
          await page.getByRole('button',{name:fix?'Microsoft: Go to TechWeb home':'Microsoft: Go to Home',exact:true}).click();
          await page.locator(`main[data-route="${fix||'company'}/home"]`).waitFor();
        }
        if(isC&&c.id===2){
          resizeProbe=await checkResize(page,base,file,m.loaderConfig.exportName,'inline');
          resizeProbe.fullscreen.coldFocused=await checkResize(page,base,file,m.loaderConfig.exportName,'full');
          const instance=await page.evaluate(()=>hub.active.instanceId);
          await page.getByRole('button',{name:'Save for later',exact:true}).click();
          await page.getByRole('button',{name:'Remove bookmark',exact:true}).waitFor();
          await page.evaluate(()=>{hub.active.hostContext.theme='dark';hub.active.render();});
          await page.locator('[data-hub-theme="dark"]').waitFor(); await page.getByRole('button',{name:'Remove bookmark',exact:true}).waitFor();
          await page.evaluate(()=>{hub.active.properties={topic:'Saved'};hub.active.render();});
          await page.getByRole('heading',{name:'Saved stories'}).waitFor();
          await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));
          assert.equal(await page.evaluate(()=>hub.active.instanceId),instance);
          await page.getByRole('button',{name:'Remove bookmark',exact:true}).waitFor();
          await page.evaluate(()=>{hub.active.context.pageContext.user.loginName='fixture-b';hub.active.render();});
          await page.getByText('No stories in this edition.',{exact:true}).waitFor();
          stateProbes.push({id:2,sameInstance:true,bookmarkSurvivedTheme:true,retainedInSavedFilter:true,isolatedOnIdentityChange:true});
        }
        if(isC && [14,21].includes(c.id)){
          await check({},'inline'); const name=c.id===14?'Next year':'Next step';
          const before=await page.evaluate(()=>({msg:JSON.stringify(hub.snapshots.at(-1)),ui:document.querySelector('main').innerText}));
          await page.getByRole('button',{name,exact:true}).click();
          await page.waitForFunction(txt=>document.querySelector('main').innerText!==txt,before.ui);
          await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));
          const current=await page.evaluate(()=>hub.snapshots.at(-1));assert.notEqual(before.msg,JSON.stringify(current));
          if(c.id===14)assert.equal(current.structuredContent.filters.period,'next');else assert.equal(current.structuredContent.progress.current,2);
          assert.equal(await page.evaluate(()=>hub.messages.length),0);
          snapshots.push({id:c.id,control:name,visibleUiChanged:true,publishedContextChanged:true});
        }
        if(isC&&c.id===30){
          resizeProbe.fullscreen.coldLauncher=await checkResize(page,base,file,m.loaderConfig.exportName,'full','hr');
          for(const landing of ['company','hr','tech','business'])await check({landing},'full');
          const cut=await page.evaluate(()=>hub.snapshots.at(-1).structuredContent);
          assert.equal(cut.filters.marketId,'DE');assert.equal(cut.bookings.booked,3200000);assert.equal(cut.bookings.phasedPlan,4800000);
        }
        if(isC){
          const activate=properties=>page.evaluate(a=>hub.start(a),{file,exportName:m.loaderConfig.exportName,kind,properties,mode:'inline'});
          await activate({confirm:true});
          await page.getByRole('alert').filter({hasText:'input is not supported'}).waitFor();
          assert.equal(await page.locator('main').count(),0);
          await page.waitForFunction(()=>hub.snapshots.at(-1)?.structuredContent.stage==='unavailable');
          const k={1:'eventId',2:'storyId',3:'marketId',4:'officeId',5:'resourceId',6:'evidenceId',7:'marketId',9:'marketId',10:'courseId',13:'awardId',16:'teamId',17:'requestId',19:'deviceId',20:'serviceId',21:'guideId',22:'deviceId',23:'ticketId',24:'itemId',25:'requestId',26:'teamId',27:'queueId',28:'appId'}[c.id];
          if(k){await activate({[k]:'ZZ-UNKNOWN-98765'});await page.locator('main').waitFor();
            await page.waitForFunction(()=>!Array.from(document.querySelectorAll('[role=status]')).some(e=>e.innerText.startsWith('Opening ')) && document.querySelectorAll('main h2,main h3,main h1').length);
            await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));
            const details=await page.evaluate(()=>({stage:hub.snapshots.at(-1)?.structuredContent.stage,feedback:document.querySelector('main').innerText.slice(0,480),passiveMessages:hub.messages.length}));
            assert.equal(details.passiveMessages,0);
            if(c.id===4){assert.equal(details.stage,'draft');assert.equal(await page.getByRole('button',{name:'Search available rooms'}).isEnabled(),false);}
            else if(c.id===22){assert.equal(details.stage,'draft');assert.match(details.feedback,/unavailable|not assigned|not available|unknown/i);}
            else assert(['unavailable','denied'].includes(details.stage),`#${c.id} silently accepted an unknown ${k}`);
            unknownReferences.push({id:c.id,key:k,stage:details.stage});}
        }
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
  assert(resizeProbe);
  const summary={sha256:hash(bytes),bytes:bytes.length,simulation:'Packaged JS with local synthetic SPFx/bridge callbacks; no authenticated host or model',uniqueComponents:new Set(visited.map(x=>x.guid)).size,completed:visited.length,semanticProbes:snapshots,stateProbes,resizeProbe,unknownReferences,errors,visited};
  assert.equal(summary.uniqueComponents,64);assert.equal(unknownReferences.length,22);
  fs.writeFileSync(sessionOutput,JSON.stringify(summary,null,2)+'\n');console.log(`Proved ${summary.uniqueComponents} compiled exports in ${visited.length} activations, ${unknownReferences.length} unknown records and per-identity isolation.`);
})().catch(err=>{console.error(err);process.exitCode=1;});
