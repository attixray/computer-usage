const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {parseHTML} = require('linkedom');

(async () => {
  const {window} = parseHTML('<html><body><div id="compusage-cards-preview"></div></body></html>');
  const document = window.document;
  // LinkeDOM models the DOM without launching a browser or interacting with the real clipboard.
  let receive, clipboard = '', writes = 0, calls = [], meetingUndo=null, failComment=false, previewPartials=[];
  let openedWorkbooks=0, failOpen=false, failCommit=false, failOpenPreference=false;
  const time = (display, exact) => ({display,exact,date:'2026.10.16'});
  let state = {settings:{dayStart:'04:00:00',expectedLunch:'11:30:00',minimumLunchMinutes:15,splitBreakMinutes:10,minimumWorkMinutes:6,ignoreDailyMeeting:false,meetingStartFrom:'09:25:00',meetingStartUntil:'09:40:00',maximumMeetingMinutes:20,historyDays:60,workbookPath:'C:\\test\\work.xlsx',fontScale:1.15,rememberView:true,language:'hu',theme:'auto',lockTimeSource:'lock',remoteIdleMinutes:10},logging:true,permissions:{readAccessRequired:false},activity:{enabled:false,running:false,registered:true},user:'Test',expanded:[],scroll:0,refreshed:'2026.10.19 14:00:00',oldest:null,workbook:{available:true,lastDate:'2026.10.15',days:1,rows:2,partials:0},days:[{key:'2026-10-16',date:'2026.10.16',weekday:'péntek',status:'Lezárt',ongoing:false,incomplete:false,issues:[],first:time('8:02','08:02:14'),last:time('16:48','16:48:09'),manual:false,none:false,undo:false,lunch:{id:'lunch',from:time('11:32','11:32:05'),to:time('11:51','11:51:34'),minutes:19},pairs:[{id:'short',from:time('10:16','10:16:03'),to:time('10:20','10:20:09'),minutes:4},{id:'lunch',from:time('11:32','11:32:05'),to:time('11:51','11:51:34'),minutes:19}],sections:[{date:'2026.10.16',from:time('8:02','08:02:14'),to:time('11:32','11:32:05'),duration:'03:30',open:false,copy:'2026.10.16\t08:02:14\t11:32:05'},{date:'2026.10.16',from:time('11:51','11:51:34'),to:time('16:48','16:48:09'),duration:'04:57',open:false,copy:'2026.10.16\t11:51:34\t16:48:09'}],copy:'2026.10.16\t08:02:14\t11:32:05\r\n2026.10.16\t11:51:34\t16:48:09',eventCopy:'events',events:[]}]};
  const clone = value => JSON.parse(JSON.stringify(value));
  state.version='1.2.5';state.settings.openSavedWorkbook=true;
  state.settings.promptForWorkDescription=false;state.settings.promptForBreakDescription=false;
  for(const day of state.days)day.sections.forEach((s,i)=>{s.id=day.key+'|'+i;s.comment='';s.durationExact=i?'4:56:35':'3:29:51';});
  function applyActivityReply(message) {
    state.activity.enabled=message.data.activityEnabled;
    state.activity.running=message.data.activityEnabled;
    const day=state.days[0], active=state.settings.lockTimeSource==='activity';
    day.lastFromActivity=active;
    day.last=active?time('16:40','16:40:37'):time('16:48','16:48:09');
    day.sections[1].to=clone(day.last);
    day.sections[1].copy=`2026.10.16\t11:51:34\t${day.last.exact}`;
    day.copy=day.sections.map(s=>s.copy).join('\r\n');
  }

  window.chrome = {webview:{addEventListener(name,handler){receive=handler;},postMessage(message){calls.push(message);let result=true;try{switch(message.command){case 'load':case 'refresh':result=clone(state);break;case 'copy':clipboard=message.data.text;break;case 'paste':result=clipboard;break;case 'settings':state.settings=clone(message.data.settings);state.logging=message.data.logging;applyActivityReply(message);result=clone(state);break;case 'history':state.settings.historyDays=message.data.days;result=clone(state);break;case 'commentsPending':case 'commentsFailed':break;case 'sectionComment':{if(failComment)throw Error('Comment save failed');const row=state.days.flatMap(d=>d.sections).find(s=>s.id===message.data.sectionId);row.comment=message.data.comment;break;}case 'preview':result={token:'plan',rows:clone(state.days[0].sections),partials:clone(previewPartials)};break;case 'openSavedWorkbook':if(failOpenPreference)throw Error('Preference save failed');state.settings.openSavedWorkbook=message.data.enabled;result=message.data.enabled;break;case 'commit':if(failCommit)throw Error('Workbook is locked');writes++;if(state.settings.openSavedWorkbook&&!failOpen)openedWorkbooks++;result={state:clone(state),backup:'C:\\test\\backup.xlsx',openError:state.settings.openSavedWorkbook&&failOpen?'No file association':null};break;case 'lunch':state.days[0].manual=message.data.value!==null;state.days[0].undo=true;result=clone(state);break;case 'meeting':{
      const day=state.days[0];meetingUndo=clone(day);day.manualMeeting=message.data.value!==null;day.noMeeting=message.data.value==='none';
      const pair=message.data.value===null?day.pairs[0]:day.pairs.find(p=>p.id===message.data.value);
      day.meeting=pair?{id:pair.id,from:clone(pair.from),to:clone(pair.to),minutes:pair.minutes}:null;
      if(day.meeting?.id===day.lunch?.id){day.lunch=null;day.manual=false;}day.undo=true;result=clone(state);break;
    }case 'removeManualEvent':{const day=state.days.find(d=>d.events.some(e=>e.correctionId===message.data.id));if(!day)throw Error('Missing correction');day.events=day.events.filter(e=>e.correctionId!==message.data.id);day.hasCorrections=day.events.some(e=>e.correctionId);result=clone(state);break;}case 'undo':if(meetingUndo){state.days[0]=meetingUndo;meetingUndo=null;}state.days[0].manual=false;state.days[0].undo=false;result=clone(state);break;case 'breakReason':{const pair=state.days.flatMap(d=>d.pairs).find(p=>p.id===message.data.pairId);if(!pair)throw Error('Nincs ilyen szünetpár.');const day=state.days.find(d=>d.pairs.includes(pair));pair.reason=message.data.reason==='none'?null:message.data.reason;pair.reasonText=message.data.text||'';pair.reasonManual=message.data.reason!==null;day.manual=false;day.manualMeeting=false;day.noMeeting=false;day.undo=false;const slot=p=>p&&{id:p.id,from:clone(p.from),to:clone(p.to),minutes:p.minutes};if(pair.reason==='lunch')day.lunch=slot(pair);else if(day.lunch?.id===pair.id)day.lunch=null;if(state.settings.ignoreDailyMeeting){if(pair.reason==='standup')day.meeting=slot(pair);else if(day.meeting?.id===pair.id)day.meeting=null;}result=clone(state);break;}case 'previewTheme':break;case 'grantReadAccess':state.permissions.readAccessRequired=false;state.logging=true;result=clone(state);break;case 'view':break;default:throw Error(message.command);}queueMicrotask(()=>receive({data:{id:message.id,ok:true,result}}));}catch(error){queueMicrotask(()=>receive({data:{id:message.id,ok:false,error:error.message}}));}}}};
  window.scrollY=0;window.scrollTo=(_x,y)=>{window.scrollY=y;};window.getSelection=()=>({toString:()=>''});
  const context={window,document,NodeFilter:{SHOW_TEXT:4},Event:window.Event,console,setTimeout:()=>0,clearTimeout(){},Map,Set};
  vm.runInNewContext(fs.readFileSync('src/CompUsage.App/Ui/i18n.js','utf8'),context);
  vm.runInNewContext(fs.readFileSync('src/CompUsage.App/Ui/app.js','utf8'),context);
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  await flush();
  let count=0;
  async function check(name,fn){await fn();count++;console.log('PASS '+name);}
  function node(selector){const n=document.querySelector(selector);assert.ok(n,'Missing '+selector);return n;}
  async function click(selector){node(selector).dispatchEvent(new window.Event('click',{bubbles:true}));await flush();}
  async function input(selector,value){const n=node(selector);Object.defineProperty(n,'value',{value,writable:true,configurable:true});n.dispatchEvent(new window.Event('input',{bubbles:true}));await flush();}
  await check('Native bridge loads real-state-shaped data without sample records',()=>{assert.equal(document.querySelectorAll('[data-day]').length,1);assert.ok(calls.some(c=>c.command==='refresh'));assert.match(document.body.textContent,/Munkaszakaszok:/);});
  await check('Disabled logging warns at the top and opens its settings without enabling it',async()=>{assert.equal(document.querySelector('[data-logging-warning]'),null);state.logging=null;await click('[data-refresh]');assert.equal(document.querySelector('[data-logging-warning]'),null);state.logging=false;await click('[data-refresh]');assert.match(node('[data-logging-warning]').textContent,/nem kerülnek rögzítésre/);await click('[data-settings="logging"]');assert.equal(node('[data-tab="time"]').getAttribute('aria-selected'),'true');assert.equal(node('#panel-time').hasAttribute('hidden'),false);assert.equal(state.logging,false);const toggle=node('[data-logging]');toggle.checked=true;toggle.dispatchEvent(new window.Event('input',{bubbles:true}));await click('[data-save]');assert.equal(state.logging,true);assert.equal(document.querySelector('[data-logging-warning]'),null);});
  await check('Large-time and work-section buttons copy exact native payloads',async()=>{await click('[data-copy="08:02:14"]');assert.equal(clipboard,'08:02:14');const section=document.querySelector('.cu-work-copy');section.dispatchEvent(new window.Event('click',{bubbles:true}));await flush();assert.equal(clipboard,'2026.10.16\t08:02:14\t11:32:05');});
  await check('Daily copy has no header and retains the two work sections',async()=>{await click('.cu-day-head>[data-copy]');assert.equal(clipboard,state.days[0].copy);assert.equal(clipboard.split('\r\n').length,2);});
  await check('Expanding a day shows lunch in the reason list instead of separate radio columns, and choosing it sends the reason',async()=>{
    const original=clone(state.days[0]);await click('[data-expand]');
    assert.equal(document.querySelector('[data-lunch]'),null);assert.equal(document.querySelector('[data-meeting]'),null);assert.equal(document.body.textContent.includes('Kijelölés'),false);
    assert.ok(node('[data-break-reason="lunch"] option[value="lunch"]').hasAttribute('selected'));assert.ok(node('[data-break-reason="short"] option[value=""]').hasAttribute('selected'));
    const select=node('[data-break-reason="short"]');Object.defineProperty(select,'value',{value:'lunch',writable:true,configurable:true});select.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:'short',reason:'lunch'}));
    assert.equal(state.days[0].lunch.id,'short');if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
    assert.ok(node('[data-break-reason="short"] option[value="lunch"]').hasAttribute('selected'));
    state.days[0]=original;await click('[data-refresh]');if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
  });
  await check('Cancel discards edited settings and restores the theme',async()=>{await click('[data-settings]');await input('[data-setting="dayStart"]','05:00');await click('[data-tab="display"]');await input('[data-setting="theme"]','dark');assert.equal(document.documentElement.style.colorScheme,'dark');assert.equal(calls.findLast(c=>c.command==='previewTheme').data.theme,'dark');await click('[data-cancel]');assert.equal(calls.findLast(c=>c.command==='previewTheme').data.theme,'auto');assert.equal(state.settings.dayStart,'04:00:00');assert.equal(document.documentElement.style.colorScheme,'light dark');});
  await check('Palette, accent and intensity preview live, cancel together and persist on save',async()=>{
    const open=async()=>{await click('[data-settings]');await click('[data-tab="display"]');};
    await open();
    assert.equal(document.querySelectorAll('[data-appearance="accentColor"]').length,8);
    await click('[data-choice="stability"]');await click('[data-choice="system"]');await click('[data-choice="low"]');
    const preview=()=>calls.findLast(c=>c.command==='previewTheme').data;
    assert.equal(preview().colorScheme,'stability');assert.equal(preview().accentColor,'system');assert.equal(preview().colorIntensity,'low');
    assert.equal(node('[data-choice="system"]').getAttribute('aria-pressed'),'true');
    assert.equal(node('[data-choice="orange"]').getAttribute('aria-pressed'),'false');
    receive({data:{command:'palette',colors:{bg:'#131518',brand:'#70B7FF','swatch-system':'#123456'}}});
    assert.equal(node('#compusage-cards-preview').style.getPropertyValue('--cu-swatch-system'),'#123456');
    await click('[data-cancel]');assert.equal(preview().colorScheme,'barbarian');assert.equal(preview().accentColor,'orange');assert.equal(preview().colorIntensity,'medium');
    await open();await click('[data-choice="stability"]');await click('[data-choice="purple"]');await click('[data-choice="high"]');
    await click('[data-save]');assert.equal(state.settings.colorScheme,'stability');assert.equal(state.settings.accentColor,'purple');assert.equal(state.settings.colorIntensity,'high');
    await open();assert.equal(node('[data-choice="purple"]').getAttribute('aria-pressed'),'true');await click('[data-cancel]');
  });
  await check('Saved English language and light theme update the whole rendered UI',async()=>{await click('[data-settings]');await click('[data-tab="display"]');await input('[data-setting="language"]','en');await input('[data-setting="theme"]','light');await click('[data-save]');assert.equal(state.settings.language,'en');assert.equal(document.documentElement.lang,'en');assert.equal(document.documentElement.style.colorScheme,'light');assert.equal(node('h1').textContent,'Work log');assert.match(document.body.textContent,/First unlock/);assert.match(document.body.textContent,/Work sections:/);assert.equal(node('[data-copy="08:02:14"]').getAttribute('data-copy'),'08:02:14');});
  await check('English settings retain Hungarian and English choices and all three themes',async()=>{await click('[data-settings]');await click('[data-tab="display"]');assert.equal(node('[data-setting="theme"]').querySelectorAll('option').length,3);assert.match(document.body.textContent,/Follow OS/);assert.match(document.body.textContent,/Language/);await click('[data-cancel]');});
  await check('Update notifications keep the current edit intact and never restart without an explicit request',async()=>{
    await click('[data-settings]');await click('[data-tab="display"]');
    assert.equal(node('[data-accent-name]').textContent,'Purple');
    assert.equal(node('[data-choice="system"]').getAttribute('aria-label'),'System');
    await click('[data-tab="updates"]');assert.equal(node('[data-update-action]').hidden,true);
    const status=phase=>receive({data:{command:'updateStatus',status:{phase,version:phase==='ready'?'1.3.1':null}}});
    status('idle');await click('[data-update-action]');assert.equal(calls.at(-1).command,'checkUpdates');
    status('checking');assert.equal(node('[data-update-action]').disabled,true);
    status('failed');assert.match(node('[data-update-status]').textContent,/failed/);
    await click('[data-tab="display"]');await click('[data-choice="green"]');
    status('ready');assert.equal(node('[data-accent-name]').textContent,'Green');
    await click('[data-tab="updates"]');assert.equal(node('[data-update-action]').disabled,true);
    assert.ok(!calls.some(c=>c.command==='restartForUpdate'));
    await click('[data-cancel]');await click('[data-settings="updates"]');
    assert.equal(node('[data-update-action]').textContent,'Restart to update');
    assert.match(node('[data-update-status]').textContent,/1\.3\.1/);
    await click('[data-update-action]');assert.equal(calls.at(-1).command,'restartForUpdate');
    await click('[data-cancel]');status('current');assert.equal(node('[data-settings="updates"]').hidden,true);
  });
  await check('Disabled-logging warning is localized and remains a settings shortcut',async()=>{state.logging=false;await click('[data-refresh]');const warning=node('[data-logging-warning]');assert.match(warning.textContent,/logging is disabled/);assert.match(warning.textContent,/new locks and unlocks are not recorded/);assert.match(warning.textContent,/Enable logging in Settings/);await click('[data-settings="logging"]');assert.equal(node('[data-tab="time"]').getAttribute('aria-selected'),'true');assert.match(node('#panel-time').textContent,/Windows lock\/unlock logging/);await click('[data-cancel]');state.logging=true;await click('[data-refresh]');assert.equal(document.querySelector('[data-logging-warning]'),null);});
  await check('Activity monitor defaults off and its settings switch the endpoint used by copy actions',async()=>{
    assert.equal(state.activity.enabled,false);
    await click('[data-settings]');
    assert.equal(Boolean(node('[data-activity-enabled]').checked),false);
    assert.match(node('#panel-time').textContent,/Disabled by default/);
    const toggle=node('[data-activity-enabled]');toggle.checked=true;toggle.dispatchEvent(new window.Event('input',{bubbles:true}));
    await input('[data-setting="lockTimeSource"]','activity');await click('[data-save]');
    assert.equal(calls.findLast(c=>c.command==='settings').data.activityEnabled,true);
    assert.match(node('[data-day]').textContent,/Last input/);
    assert.match(document.body.textContent,/Activity monitor running/);
    await click('[data-copy="16:40:37"]');assert.equal(clipboard,'16:40:37');
    const sections=document.querySelectorAll('.cu-work-copy');sections[1].dispatchEvent(new window.Event('click',{bubbles:true}));await flush();
    assert.equal(clipboard,'2026.10.16\t11:51:34\t16:40:37');
    await click('[data-settings]');const off=node('[data-activity-enabled]');off.checked=false;off.dispatchEvent(new window.Event('input',{bubbles:true}));
    await input('[data-setting="lockTimeSource"]','lock');await click('[data-save]');
    assert.equal(state.activity.enabled,false);assert.match(document.body.textContent,/Activity monitor disabled/);
    assert.ok(document.querySelector('[data-copy="16:48:09"]'));
  });
  await check('Activity fallback and exact observation details remain visible and selectable',async()=>{
    state.settings.lockTimeSource='activity';state.days[0].lastFromActivity=false;
    state.days[0].pairs[0].activity={lastInput:time('10:12','10:12:23'),idle:'0:03:40'};
    await click('[data-refresh]');
    assert.match(document.body.textContent,/No activity data · using lock time/);
    assert.ok(document.querySelector('input[value="0:03:40"]'));
    await click('[data-copy="10:12:23"]');assert.equal(clipboard,'10:12:23');
    state.settings.lockTimeSource='lock';await click('[data-refresh]');
  });
  await check('The RDP time source is offered, saved and labelled separately from the activity mode',async()=>{
    await click('[data-settings]');assert.ok(document.querySelector('[data-setting="lockTimeSource"] option[value="remote"]'));
    await input('[data-setting="lockTimeSource"]','remote');await input('[data-setting="remoteIdleMinutes"]','15');await click('[data-save]');
    assert.equal(calls.findLast(c=>c.command==='settings').data.settings.lockTimeSource,'remote');
    assert.equal(calls.findLast(c=>c.command==='settings').data.settings.remoteIdleMinutes,15);
    state.settings.lockTimeSource='remote';state.days[0].lastFromActivity=true;await click('[data-refresh]');
    assert.match(node('[data-day]').textContent,/Aktivitás alapján \(RDP\)|From last input \(RDP\)/);
    state.days[0].lastFromActivity=false;await click('[data-refresh]');
    assert.doesNotMatch(node('[data-day] .cu-metrics').textContent,/Nincs aktivitási adat|No activity data/);
    assert.match(node('[data-day] .cu-metrics').textContent,/Windows-esemény alapján|From the Windows event/);
    state.settings.lockTimeSource='lock';await click('[data-refresh]');
  });
  await check('Minimum work has a numeric default, localizes, persists, cancels and rejects invalid input',async()=>{
    await click('[data-settings]');
    const selector='[data-setting="minimumWorkMinutes"]';
    assert.equal(node(selector).value,'6');
    assert.equal(node(selector).parentElement.parentElement,node('[data-setting="remoteIdleMinutes"]').parentElement.parentElement);
    assert.match(node(selector).parentElement.textContent,/Minimum work to record/);
    await input(selector,'9');await click('[data-cancel]');assert.equal(state.settings.minimumWorkMinutes,6);
    await click('[data-settings]');await input(selector,'0');await click('[data-save]');
    assert.equal(calls.findLast(c=>c.command==='settings').data.settings.minimumWorkMinutes,0);
    await click('[data-settings]');assert.equal(node(selector).value,'0');
    const saves=calls.filter(c=>c.command==='settings').length;
    for(const invalid of ['-1','1.5','1441']){
      await input(selector,invalid);await click('[data-save]');
      assert.equal(calls.filter(c=>c.command==='settings').length,saves);
      assert.match(node('[data-dialog-error]').textContent,/whole number of minutes/);
    }
    await input(selector,'6');await click('[data-save]');
    const language=state.settings.language;state.settings.language='hu';await click('[data-refresh]');await click('[data-settings]');
    assert.match(node(selector).parentElement.textContent,/Minimum feljegyzendő munka \(perc\)/);
    assert.match(node('#panel-time').textContent,/0 = nincs szűrés/);
    await click('[data-cancel]');state.settings.language=language;await click('[data-refresh]');
  });
  await check('Read access is configured only by its explicit settings action, preserving unknown audit state on ordinary saves',async()=>{
    state.permissions.readAccessRequired=true;state.logging=null;await click('[data-refresh]');
    assert.ok(document.querySelector('[data-read-access-warning]'));
    const grantCount=calls.filter(c=>c.command==='grantReadAccess').length;
    await click('[data-settings="permissions"]');assert.equal(node('[data-logging]').indeterminate,true);
    assert.match(node('#panel-time').textContent,/entire Security log/);
    await click('[data-save]');assert.equal(calls.findLast(c=>c.command==='settings').data.logging,null);
    assert.equal(calls.filter(c=>c.command==='grantReadAccess').length,grantCount);
    await click('[data-settings="permissions"]');await click('[data-grant-read-access]');
    assert.equal(calls.filter(c=>c.command==='grantReadAccess').length,grantCount+1);
    await click('[data-cancel]');assert.equal(document.querySelector('[data-read-access-warning]'),null);
  });
  await check('Excel preview never writes until the commit button is pressed',async()=>{await click('[data-append]');assert.equal(writes,0);assert.ok(document.querySelector('[data-commit]'));await click('[data-commit]');assert.equal(writes,1);assert.equal(calls.findLast(c=>c.command==='commit').data.token,'plan');});
  await check('Saved-workbook opening is remembered even when the preview is cancelled',async()=>{
    assert.equal(node('[data-version]').textContent,'v1.2.5');
    assert.equal(openedWorkbooks,1);
    await click('[data-append]');assert.ok(node('[data-open-saved-workbook]').hasAttribute('checked'));
    const toggle=node('[data-open-saved-workbook]');toggle.checked=false;
    toggle.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(state.settings.openSavedWorkbook,false);
    await click('[data-close-plan]');await click('[data-append]');
    assert.equal(node('[data-open-saved-workbook]').hasAttribute('checked'),false);
    const before=openedWorkbooks;await click('[data-commit]');assert.equal(openedWorkbooks,before);
    await click('[data-append]');const enable=node('[data-open-saved-workbook]');enable.checked=true;
    enable.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();await click('[data-commit]');
    assert.equal(openedWorkbooks,before+1);
  });
  await check('Preference failures roll back the checkbox and file-open failures do not repeat a successful save',async()=>{
    const originalLanguage=state.settings.language;
    state.settings.language='hu';await click('[data-refresh]');
    await click('[data-append]');failOpenPreference=true;
    const toggle=node('[data-open-saved-workbook]');toggle.checked=false;
    toggle.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(toggle.checked,true);assert.equal(state.settings.openSavedWorkbook,true);failOpenPreference=false;
    failOpen=true;const before=writes;await click('[data-commit]');
    assert.equal(writes,before+1);assert.equal(document.querySelector('[data-commit]'),null);
    assert.match(node('[data-error]').textContent,/A fájl mentése sikerült/);
    assert.match(node('[data-toast]').textContent,/Mentés kész/);failOpen=false;
    await click('[data-append]');failCommit=true;const openedBefore=openedWorkbooks;
    await click('[data-commit]');assert.equal(writes,before+1);assert.equal(openedWorkbooks,openedBefore);
    failCommit=false;await click('[data-close-plan]');
    state.settings.language='en';await click('[data-refresh]');await click('[data-append]');
    assert.match(node('.cu-save-actions').textContent,/Open saved workbook/);
    assert.equal(node('[data-version]').getAttribute('title'),'Application version');
    state.settings.language=originalLanguage;await click('[data-close-plan]');await click('[data-refresh]');
  });
  await check('Refresh preserves expanded days and the current scroll position',async()=>{window.scrollY=150;await click('[data-refresh]');assert.equal(window.scrollY,150);assert.equal(node('[data-expand]').getAttribute('aria-expanded'),'true');});
  await check('Localization never rewrites clipboard attributes or user-entered paths',()=>{const div=document.createElement('div');div.innerHTML='<input value="C:\\Munkaidőnapló\\x.xlsx"><button data-copy="Dátum">Dátum</button>';window.i18n.apply(div,'en');assert.equal(div.querySelector('button').textContent,'Date');assert.equal(div.querySelector('button').getAttribute('data-copy'),'Dátum');assert.equal(div.querySelector('input').getAttribute('value'),'C:\\Munkaidőnapló\\x.xlsx');});
  await check('Daily meeting is off by default and its dedicated tab saves the exact defaults and enabled state',async()=>{
    assert.equal(state.settings.ignoreDailyMeeting,false);assert.equal(document.querySelector('[data-meeting-summary]'),null);
    await click('[data-settings]');await click('[data-tab="meeting"]');
    assert.match(node('#panel-meeting').textContent,/Ignore daily meeting/);
    assert.equal(Boolean(node('[data-setting="ignoreDailyMeeting"]').checked),false);
    assert.equal(node('[data-setting="meetingStartFrom"]').value,'09:25');assert.equal(node('[data-setting="meetingStartUntil"]').value,'09:40');
    assert.equal(node('[data-setting="maximumMeetingMinutes"]').value,'20');
    const toggle=node('[data-setting="ignoreDailyMeeting"]');toggle.checked=true;toggle.dispatchEvent(new window.Event('input',{bubbles:true}));
    await click('[data-save]');
    const saved=calls.findLast(c=>c.command==='settings').data.settings;
    assert.equal(saved.ignoreDailyMeeting,true);assert.equal(saved.meetingStartFrom,'09:25:00');assert.equal(saved.meetingStartUntil,'09:40:00');assert.equal(saved.maximumMeetingMinutes,20);
    assert.ok(document.querySelector('[data-meeting-summary]'));
  });
  await check('The daily meeting is chosen as stand-up in the reason list and shown in the meeting summary',async()=>{
    const original=clone(state.days[0]);
    if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
    assert.equal(document.querySelector('[data-meeting]'),null);
    const select=node('[data-break-reason="short"]');Object.defineProperty(select,'value',{value:'standup',writable:true,configurable:true});select.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:'short',reason:'standup'}));
    assert.equal(state.days[0].meeting.id,'short');
    assert.match(node('[data-meeting-summary]').textContent,/Counts as work/);assert.match(node('[data-meeting-summary]').textContent,/Manual selection/);
    const exact=state.days[0].meeting.from.exact;await click(`[data-copy="${exact}"]`);assert.equal(clipboard,exact);
    state.settings.language='hu';await click('[data-refresh]');assert.match(node('[data-meeting-summary]').textContent,/Napi meeting/);assert.match(node('[data-meeting-summary]').textContent,/Munkaidőnek számít/);
    state.settings.language='en';state.settings.ignoreDailyMeeting=false;state.days[0]=original;meetingUndo=null;await click('[data-refresh]');
    assert.equal(document.querySelector('[data-meeting-summary]'),null);
  });
  await check('Cancel keeps daily meeting settings unchanged and invalid meeting times cannot reach native settings',async()=>{
    await click('[data-settings]');await click('[data-tab="meeting"]');await input('[data-setting="meetingStartUntil"]','09:55');await click('[data-cancel]');
    assert.equal(state.settings.meetingStartUntil,'09:40:00');
    await click('[data-settings]');await click('[data-tab="meeting"]');await input('[data-setting="meetingStartFrom"]','invalid');
    const count=calls.filter(c=>c.command==='settings').length;await click('[data-save]');
    assert.equal(calls.filter(c=>c.command==='settings').length,count);assert.match(node('[data-dialog-error]').textContent,/HH:mm/);await click('[data-cancel]');
  });
  await check('Expandable work-section table precedes raw events and copies individual fields and only three time columns',async()=>{
    state.days[0].sections[1].open=true;await click('[data-refresh]');
    const details=node('[data-section-details]');assert.match(details.querySelector('summary').textContent,/Work sections \(2\)/);
    const children=[...details.parentElement.children];assert.ok(children.indexOf(details)<children.findIndex(n=>n.querySelector('summary')?.textContent.startsWith('All log events')));
    assert.equal(details.querySelectorAll('tbody tr').length,2);assert.equal(details.querySelectorAll('[data-section-copy]:disabled').length,1);
    assert.equal(details.querySelectorAll('[data-comment-copy]').length,2);
    const status=node('[data-comment-status="2026-10-16|0"]');
    assert.equal(status.parentElement.className,'cu-comment-actions');
    assert.equal(status.previousElementSibling.getAttribute('data-comment-copy'),'2026-10-16|0');
    assert.equal(status.parentElement.parentElement.querySelector('textarea').getAttribute('data-section-comment'),'2026-10-16|0');
    assert.equal(details.hasAttribute('open'),true);assert.equal(node('[data-pair-details]').hasAttribute('open'),false);
    assert.match(node('[data-pair-details] summary').textContent,/Lock \/ unlock pairs \(\d+\)/);
    details.open=false;details.dispatchEvent(new window.Event('toggle',{bubbles:true}));await click('[data-refresh]');assert.equal(node('[data-section-details]').hasAttribute('open'),false);
    const pairs=node('[data-pair-details]');pairs.open=true;pairs.dispatchEvent(new window.Event('toggle',{bubbles:true}));
    const restore=node('[data-section-details]');restore.open=true;restore.dispatchEvent(new window.Event('toggle',{bubbles:true}));
    await click('[data-refresh]');assert.equal(node('[data-section-details]').hasAttribute('open'),true);assert.equal(node('[data-pair-details]').hasAttribute('open'),true);
    assert.equal(document.querySelector('.cu-footer'),null);
    await click('[data-section-copy="2026-10-16|0"]');assert.equal(clipboard,'2026.10.16\t08:02:14\t11:32:05');
    await click('[data-copy="3:29:51"]');assert.equal(clipboard,'3:29:51');state.days[0].sections[1].open=false;
  });
  await check('Comments save without replacing the editor, survive refresh, but never reach the Excel preview, which writes only Date/From/To',async()=>{
    const editor=node('[data-section-comment="2026-10-16|0"]');const comment='Árvíztűrő "review"\tnext\nsecond line';
    editor.value=comment;editor.dispatchEvent(new window.Event('input',{bubbles:true}));await flush();await flush();
    assert.equal(node('[data-section-comment="2026-10-16|0"]'),editor);assert.equal(calls.findLast(c=>c.command==='sectionComment').data.comment,comment);
    assert.equal(node('[data-comment-status="2026-10-16|0"]').textContent,'Saved');
    await click('[data-comment-copy="2026-10-16|0"]');assert.equal(clipboard,comment);
    await click('[data-section-copy="2026-10-16|0"]');assert.equal(clipboard,'2026.10.16\t08:02:14\t11:32:05');
    await click('[data-refresh]');assert.equal(node('[data-section-comment="2026-10-16|0"]').value,comment);
    await click('[data-append]');assert.ok(!node('[data-import]').textContent.includes(comment));assert.match(node('[data-import]').textContent,/A–C/);assert.equal(node('[data-import] thead').textContent,'DateFromTo');await click('[data-close-plan]');
    const updated=node('[data-section-comment="2026-10-16|0"]');updated.value='Hossz';updated.dispatchEvent(new window.Event('input',{bubbles:true}));
    
    state.settings.language='hu';await click('[data-refresh]');assert.match(node('[data-section-details] summary').textContent,/Munkaszakaszok/);
    assert.equal(node('[data-section-comment="2026-10-16|0"]').value,'Hossz');state.settings.language='en';await click('[data-refresh]');
  });
  await check('Failed comment saves retain the draft and block export until retry succeeds; close requests flush drafts',async()=>{
    failComment=true;const editor=node('[data-section-comment="2026-10-16|0"]');editor.value='Unsaved note';editor.dispatchEvent(new window.Event('input',{bubbles:true}));await flush();await flush();
    assert.equal(editor.value,'Unsaved note');assert.match(node('[data-comment-status="2026-10-16|0"]').textContent,/Save failed/);
    const previews=calls.filter(c=>c.command==='preview').length;await click('[data-append]');assert.equal(calls.filter(c=>c.command==='preview').length,previews);
    failComment=false;receive({data:{command:'saveCommentsBeforeClose'}});await flush();await flush();
    assert.equal(calls.findLast(c=>c.command==='commentsPending').data.pending,false);assert.equal(state.days[0].sections[0].comment,'Unsaved note');
    await click('[data-append]');assert.ok(node('[data-import] thead'));await click('[data-close-plan]');
  });
  await check('Connections stay visible in the raw log while the first metric uses the actual unlock',async()=>{
    const day=state.days[0];day.hasSessionEvents=true;day.firstFromSession=false;day.lastFromSession=true;day.lastFromActivity=false;
    day.events=[{time:time('8:02','08:02:07'),eventId:4778,label:'Munkamenet csatlakoztatása',isLock:false},
      {time:time('8:02','08:02:14'),eventId:4801,label:'Feloldás',isLock:false},
      {time:time('16:48','16:48:09'),eventId:4779,label:'Munkamenet leválasztása',isLock:true}];
    day.eventCopy='2026.10.16\t08:02:07\tMunkamenet csatlakoztatása\t4778';
    await click('[data-refresh]');
    assert.match(document.body.textContent,/First unlock/);assert.match(document.body.textContent,/Last disconnect/);
    assert.doesNotMatch(node('.cu-metrics').textContent,/First connection/);
    assert.match(document.body.textContent,/Session connected/);assert.match(document.body.textContent,/Session disconnected/);
    assert.match(document.body.textContent,/Connecting alone does not start work/);
    await click('[data-copy="08:02:14"]');assert.equal(clipboard,'08:02:14');
    const logButton=[...document.querySelectorAll('[data-copy]')].find(b=>b.getAttribute('data-copy')===day.eventCopy);
    assert.ok(logButton);logButton.dispatchEvent(new window.Event('click',{bubbles:true}));await flush();assert.equal(clipboard,day.eventCopy);
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(document.body.textContent,/Első feloldás/);assert.match(document.body.textContent,/Utolsó leválasztás/);
    assert.match(document.body.textContent,/A csatlakozás önmagában nem munkakezdés/);
    assert.match(document.body.textContent,/Munkamenet csatlakoztatása/);
  });
  await check('A connection without a verified unlock has a localized warning and no copyable work',async()=>{
    const original=clone(state.days[0]),language=state.settings.language;
    Object.assign(state.days[0],{incomplete:true,issues:['A csatlakozás után nem található igazolt feloldás.'],first:null,sections:[],copy:''});
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(node('[data-day]').textContent,/A csatlakozás után nem található igazolt feloldás/);
    assert.equal(node('.cu-day-head>[data-copy]').disabled,true);
    state.settings.language='en';await click('[data-refresh]');
    assert.match(node('[data-day]').textContent,/No confirmed unlock was found after connecting/);
    state.days[0]=original;state.settings.language=language;await click('[data-refresh]');
  });
  await check('Sign-in and shutdown endpoints have accurate localized labels',async()=>{
    const day=state.days[0];day.hasSessionEvents=false;day.hasSignInEvents=true;day.firstFromSession=false;day.lastFromSession=false;
    day.firstFromSignIn=true;day.lastFromSignOut=true;day.lastFromActivity=false;
    day.events=[{time:time('14:46','14:46:50'),eventId:4624,label:'Bejelentkezés',isLock:false},
      {time:time('17:33','17:33:07'),eventId:4647,label:'Kijelentkezés / leállítás',isLock:true}];
    state.settings.language='en';await click('[data-refresh]');
    assert.match(document.body.textContent,/First sign-in/);assert.match(document.body.textContent,/Sign-out \/ shutdown/);
    assert.match(document.body.textContent,/Sign-in/);assert.match(document.body.textContent,/the new session continues the same day/);
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(document.body.textContent,/Első bejelentkezés/);assert.match(document.body.textContent,/Kijelentkezés \/ leállítás/);
  });
  await check('Details append is disabled with a reason when no closed day can be appended',async()=>{
    const original={...state.workbook};state.workbook={...original,days:0,rows:0,partials:0};await click('[data-refresh]');
    assert.equal(node('[data-append]').disabled,true);assert.match(node('[data-append-empty]').textContent,/Nincs hozzáfűzhető lezárt nap/);
    state.workbook=original;await click('[data-refresh]');assert.equal(node('[data-append]').disabled,false);assert.equal(document.querySelector('[data-append-empty]'),null);
  });
  await check('A partial preview shows the open section and the following rows of the day',async()=>{
    const section=state.days[0].sections[0];
    previewPartials=[{row:2,section:{...section,open:false},following:[{...section,id:'f1',open:true}]}];
    await click('[data-append]');const text=node('[data-import]').textContent;
    assert.match(text,/Utána új sorként/);assert.equal(document.querySelectorAll('[data-partial-following]').length,1);assert.match(text,/üresen marad \(folyamatban\)/);
    assert.match(text,/legfeljebb 3 perccel/);previewPartials=[];await click('[data-close-plan]');
  });
  await check('A prepared date-only row is selected in the preview, can be unchecked and keeps an open end explicit',async()=>{
    const section=clone(state.days[0].sections[0]),language=state.settings.language,sections=clone(state.days[0].sections);
    state.days[0].sections=[];previewPartials=[{row:6457,section:{...section,open:false},following:[section],fillsStart:true,completesRow:true}];
    state.settings.language='hu';await click('[data-refresh]');await click('[data-append]');
    const checkbox=node('[data-partial="6457"]');assert.ok(checkbox.hasAttribute('checked'));
    assert.equal(node('[data-commit]').disabled,false);assert.match(node('[data-import]').textContent,/Előkészített sor kitöltése \(6457\. sor\)/);
    assert.match(node('[data-import]').textContent,/következő hiányzó munkaszakasz/);assert.equal(document.querySelectorAll('[data-partial-following]').length,1);
    checkbox.removeAttribute('checked');checkbox.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();assert.equal(node('[data-commit]').disabled,true);
    await click('[data-close-plan]');state.settings.language='en';await click('[data-refresh]');
    previewPartials[0].section.open=true;await click('[data-append]');
    assert.match(node('[data-import]').textContent,/Fill prepared row \(row 6457\)/);assert.match(node('[data-import]').textContent,/left blank \(in progress\)/);
    assert.match(node('[data-import]').textContent,/empty start and end/);
    await click('[data-commit]');assert.equal(JSON.stringify(calls.findLast(c=>c.command==='commit').data.partials),'[6457]');
    previewPartials=[];state.days[0].sections=sections;state.settings.language=language;await click('[data-refresh]');
  });
  await check('Calendar carry uses explicit labels without adding fake Windows records to the event list',async()=>{
    const original=clone(state.days[0]),language=state.settings.language,day=state.days[0];
    Object.assign(day,{first:time('4:00','04:00:00'),last:time('4:00','04:00:00'),firstSystem:'Áthúzódó munkaszakasz',lastSystem:'Munkanap vége (naphatár)'});
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(node('.cu-metrics').textContent,/Áthúzódó munkaszakasz/);assert.match(node('.cu-metrics').textContent,/Munkanap vége \(naphatár\)/);
    state.settings.language='en';await click('[data-refresh]');
    assert.match(node('.cu-metrics').textContent,/Work carried over from the previous day/);assert.match(node('.cu-metrics').textContent,/End of workday \(day boundary\)/);
    assert.ok(day.events.every(e=>e.eventId!==90005&&e.eventId!==90006));
    state.days[0]=original;state.settings.language=language;await click('[data-refresh]');
  });
  await check('Measurement details distinguish healthy idle sampling, actual input updates, gaps and unavailable old evidence',async()=>{
    const original=clone(state.days[0]),language=state.settings.language,day=state.days[0];
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(node('[data-measurement]').textContent,/nincs mérési folytonossági adat/);
    const span=(kind,updates,samples)=>({from:time('8:00','08:00:00'),to:time('8:01','08:01:00'),kind,session:'1',remote:true,updates,samples,lastInput:kind==='sampling'?time('8:00','08:00:14'):null});
    day.measurement={available:true,updates:2,rows:[span('sampling',0,60),span('gap',0,0),span('sampling',2,60),span('unknown',0,0)]};
    await click('[data-refresh]');
    assert.match(node('[data-measurement]').textContent,/Aktív mintavételezés/);assert.match(node('[data-measurement]').textContent,/Mérési kimaradás/);
    assert.equal(node('[data-measurement] tbody').children.length,4);
    state.settings.language='en';await click('[data-refresh]');
    const text=node('[data-measurement]').textContent;
    assert.match(text,/Sampling input time/);assert.match(text,/Measurement gap/);assert.match(text,/No measurement data/);assert.match(text,/Windows input-time updates: 2/);
    assert.match(text,/Samples/);assert.match(text,/does not prove human work/);
    day.measurement={available:false,rows:[]};await click('[data-refresh]');assert.match(node('[data-measurement]').textContent,/Earlier activity cannot be verified retrospectively/);
    state.days[0]=original;state.settings.language=language;await click('[data-refresh]');
  });
  await check('Activation and the minute timer refresh silently, never over an open preview, and are throttled',async()=>{
    const refreshes=()=>calls.filter(c=>c.command==='refresh').length;
    await click('[data-append]');const before=refreshes();
    receive({data:{command:'autoRefresh'}});await flush();assert.equal(refreshes(),before);
    await click('[data-close-plan]');const toast=node('[data-toast]');toast.hidden=true;
    receive({data:{command:'autoRefresh'}});await flush();await flush();
    assert.equal(refreshes(),before+1);assert.equal(toast.hidden,true);
    receive({data:{command:'autoRefresh'}});await flush();assert.equal(refreshes(),before+1);
  });
  await check('An automatic refresh answer that arrives after editing started is dropped',async()=>{
    // app.js runs in its own context, so the throttle clock is moved there.
    const clock=vm.runInContext('Date',context);const realNow=clock.now;let fake=realNow()+60000;clock.now=()=>fake;
    try{
      const post=window.chrome.webview.postMessage;let hold;
      window.chrome.webview.postMessage=function(message){if(message.command==='refresh'){calls.push(message);hold=()=>receive({data:{id:message.id,ok:true,result:clone(state)}});return;}return post.call(this,message);};
      receive({data:{command:'autoRefresh'}});await flush();assert.ok(hold);
      const rendered=document.querySelector('[data-day]');rendered.dispatchEvent(new window.Event('input',{bubbles:true}));
      hold();await flush();await flush();
      assert.equal(document.querySelector('[data-day]'),rendered);
      fake+=60000;hold=null;receive({data:{command:'autoRefresh'}});await flush();hold();await flush();await flush();
      assert.notEqual(document.querySelector('[data-day]'),rendered);
      window.chrome.webview.postMessage=post;
    }finally{clock.now=realNow;}
  });
  await check('Sleep and unexpected-shutdown endpoints use the system event labels',async()=>{
    const day=state.days[0];day.hasSignInEvents=false;day.hasSystemEvents=true;day.firstFromSignIn=false;day.lastFromSignOut=false;
    day.firstSystem='Ébredés';day.lastSystem='Váratlan leállás (becsült)';
    day.events=[{time:time('8:10','08:10:04'),eventId:1,label:'Ébredés',isLock:false},
      {time:time('15:31','15:31:19'),eventId:6008,label:'Váratlan leállás (becsült)',isLock:true}];
    state.settings.language='en';await click('[data-refresh]');
    assert.match(document.body.textContent,/Wake/);assert.match(document.body.textContent,/Unexpected shutdown \(estimated\)/);
    assert.match(document.body.textContent,/its time is estimated/);
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(document.body.textContent,/Váratlan leállás \(becsült\)/);
  });
  await check('Verified desktop observations have their own localized label and exact clipboard time',async()=>{
    const original=clone(state.days[0]);const day=state.days[0];
    day.firstSystem='Feloldott állapot észlelve';day.first=time('9:01','09:01:52');
    day.events=[{time:time('9:01','09:01:52'),eventId:90003,label:'Feloldott állapot észlelve',isLock:false}];
    state.settings.language='en';await click('[data-refresh]');
    assert.match(document.body.textContent,/Unlocked session observed/);
    await click('[data-copy="09:01:52"]');assert.equal(clipboard,'09:01:52');
    state.settings.language='hu';await click('[data-refresh]');
    assert.match(document.body.textContent,/Feloldott állapot észlelve/);
    state.days[0]=original;await click('[data-refresh]');
  });
  await check('Manual estimates are labelled and only the correction has an undo action',async()=>{
    const original=clone(state.days[0]),language=state.settings.language,day=state.days[0];
    day.hasCorrections=true;
    day.events=[{time:time('9:02','09:02:00'),eventId:90004,label:'Kézi feloldás (becsült)',isLock:false,correctionId:'-123'},
      {time:time('9:30','09:30:29'),eventId:4800,label:'Zárolás',isLock:true}];
    state.settings.language='en';await click('[data-refresh]');
    assert.match(document.body.textContent,/Includes manual correction/);assert.match(document.body.textContent,/Manual unlock \(estimated\)/);
    assert.equal(document.querySelectorAll('[data-remove-correction]').length,1);
    await click('[data-remove-correction]');
    assert.equal(calls.findLast(c=>c.command==='removeManualEvent').data.id,'-123');
    assert.equal(document.querySelector('[data-remove-correction]'),null);
    state.days[0]=original;state.settings.language=language;await click('[data-refresh]');
  });
  await check('Break prompts default on in their own tab and the pairs table edits the reason, including free text',async()=>{
    await click('[data-settings]');await click('[data-tab="breaks"]');
    assert.equal(node('#panel-breaks').hasAttribute('hidden'),false);
    assert.ok(node('[data-setting="breakPrompt"]').hasAttribute('checked'));
    assert.equal(node('[data-setting="breakPromptSeconds"]').value,'40');assert.equal(node('[data-setting="coffeeBreakMaxMinutes"]').value,'25');
    assert.match(node('#panel-breaks').textContent,/\(10 perc\)/);
    await input('[data-setting="breakPromptSeconds"]','45');await input('[data-setting="coffeeBreakMaxMinutes"]','20');await click('[data-save]');
    const saved=calls.findLast(c=>c.command==='settings').data.settings;
    assert.equal(saved.breakPrompt,true);assert.equal(saved.breakPromptSeconds,45);assert.equal(saved.coffeeBreakMaxMinutes,20);
    if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
    const pair=state.days[0].pairs[1];pair.reason='coffee';pair.reasonAutomatic=false;state.days[0].lunch=null;await click('[data-refresh]');
    if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
    assert.equal(node(`[data-break-reason="${pair.id}"]`).value,'coffee');assert.match(node('.cu-reason-cell').parentElement.parentElement.textContent,/Felugró ablakból/);
    const select=node(`[data-break-reason="${pair.id}"]`);Object.defineProperty(select,'value',{value:'other',writable:true,configurable:true});select.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:pair.id,reason:'other'}));
    const text=node(`[data-break-text="${pair.id}"]`);Object.defineProperty(text,'value',{value:'Orvos',writable:true,configurable:true});text.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:pair.id,reason:'other',text:'Orvos'}));
    assert.match(document.body.textContent,/Kézi választás/);
    await click(`[data-break-reset="${pair.id}"]`);
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:pair.id,reason:null}));
  });
  await check('Popup descriptions default off, save independently, cancel cleanly and have English labels',async()=>{
    const toggle=(key,value)=>{const control=node(`[data-setting="${key}"]`);control.checked=value;control.dispatchEvent(new window.Event('input',{bubbles:true}));};
    const open=async()=>{await click('[data-settings]');await click('[data-tab="breaks"]');};
    await open();
    assert.ok(!node('[data-setting="promptForWorkDescription"]').hasAttribute('checked'));
    assert.ok(!node('[data-setting="promptForBreakDescription"]').hasAttribute('checked'));
    assert.match(node('#panel-breaks').textContent,/Leírás kérése az „Egyéb munka” gombnál/);
    toggle('promptForWorkDescription',true);await click('[data-save]');
    let saved=calls.findLast(c=>c.command==='settings').data.settings;
    assert.equal(saved.promptForWorkDescription,true);assert.equal(saved.promptForBreakDescription,false);
    await open();assert.ok(node('[data-setting="promptForWorkDescription"]').hasAttribute('checked'));
    toggle('promptForBreakDescription',true);await click('[data-cancel]');
    assert.equal(state.settings.promptForBreakDescription,false);
    await open();toggle('promptForWorkDescription',false);toggle('promptForBreakDescription',true);await click('[data-save]');
    saved=calls.findLast(c=>c.command==='settings').data.settings;
    assert.equal(saved.promptForWorkDescription,false);assert.equal(saved.promptForBreakDescription,true);
    const language=state.settings.language;state.settings.language='en';await click('[data-refresh]');await open();
    assert.match(node('#panel-breaks').textContent,/Ask for a description for Other work/);
    assert.match(node('#panel-breaks').textContent,/Ask for a description for Other break/);
    assert.match(node('#panel-breaks').textContent,/save immediately and close the popup/);
    toggle('promptForBreakDescription',false);await click('[data-save]');
    state.settings.language=language;await click('[data-refresh]');
  });
  await check('The monitor status counts break prompts as a reason to run',async()=>{
    state.activity={enabled:false,running:true,prompts:true,registered:true};await click('[data-refresh]');
    assert.match(node('.cu-activity-status').textContent,/Háttérfigyelő működik/);
    state.activity={enabled:false,running:false,prompts:true,registered:true};await click('[data-refresh]');
    assert.ok(document.querySelector('[data-start-activity]'));
    state.activity={enabled:false,running:false,prompts:false,registered:true};await click('[data-refresh]');
    assert.match(node('.cu-activity-status').textContent,/Háttérfigyelő kikapcsolva/);assert.equal(document.querySelector('[data-start-activity]'),null);
  });
  await check('The summary page shows weekly and monthly totals against the goal, and the log page keeps its own controls',async()=>{
    const reasons={standup:'0:15',meeting:'0:00',work:'1:00',lunch:'0:30',coffee:'0:20',other:'0:00'};
    state.summary={goal:480,weeks:[{from:'2026.10.19',to:'2026.10.25',year:2026,month:10,days:1,incomplete:1,worked:'6:10',expected:'8:00',balance:'-1:50',ahead:false,reasons,unanswered:'0:12',partial:false,ongoing:true}],
      months:[{from:'2026.10.01',to:'2026.10.31',year:2026,month:10,days:12,incomplete:0,worked:'97:30',expected:'96:00',balance:'1:30',ahead:true,reasons,unanswered:'0:00',partial:true,ongoing:true}]};
    state.settings.language='hu';await click('[data-refresh]');
    assert.equal(node('[data-page="log"]').getAttribute('aria-selected'),'true');assert.ok(document.querySelector('[data-day]'));
    await click('[data-page="summary"]');
    assert.equal(document.querySelector('[data-day]'),null);assert.equal(document.querySelector('[data-history]'),null);assert.equal(document.querySelector('[data-copy-all]'),null);
    const rows=document.querySelectorAll('[data-summary-row]');assert.equal(rows.length,2);
    assert.match(rows[0].textContent,/2026\.10\.19 – 2026\.10\.25/);assert.match(rows[0].textContent,/\+1 hiányos/);assert.match(rows[0].textContent,/-1:50/);assert.ok(rows[0].querySelector('.cu-behind'));
    assert.match(rows[1].textContent,/2026\. október/);assert.match(rows[1].textContent,/\+1:30/);assert.match(rows[1].textContent,/részleges adat/);
    assert.match(node('[data-summary]').textContent,/Napi cél: 8:00/);assert.equal(node('h1').textContent,'Munkaidő összesítés');
    state.settings.language='en';await click('[data-refresh]');assert.match(rows[1].textContent+node('[data-summary]').textContent,/Daily goal: 8:00/);assert.match(node('[data-summary]').textContent,/October 2026/);
    state.summary.goal=0;await click('[data-refresh]');assert.equal(node('[data-summary] thead').textContent.includes('Goal'),false);
    assert.equal(node('h1').textContent,'Work summary');
    state.settings.language='hu';await click('[data-page="log"]');assert.ok(document.querySelector('[data-day]'));assert.match(node('h1').textContent,/^(Munkaidőnapló|Work log)$/);assert.ok(document.querySelector('[data-history]'));
  });
  await check('The daily goal tab and the suggestion lists save exact values, and invalid goals never reach native settings',async()=>{
    await click('[data-settings]');await click('[data-tab="goal"]');
    assert.equal(node('[data-goal]').value,'8:00');assert.equal(node('[data-setting="weekStart"]').value,'1');assert.ok(node('[data-setting="goalNotification"]').hasAttribute('checked'));
    await input('[data-goal]','25:00');const before=calls.filter(c=>c.command==='settings').length;await click('[data-save]');
    assert.equal(calls.filter(c=>c.command==='settings').length,before);assert.match(node('[data-dialog-error]').textContent,/napi cél|daily goal/i);
    await input('[data-goal]','7:30');await input('[data-setting="weekStart"]','0');
    await click('[data-tab="breaks"]');assert.equal(node('[data-list="workSuggestions"]').value,'Megbeszélés');
    await input('[data-list="workSuggestions"]','Megbeszélés\n  Code review \n\n');await input('[data-list="breakSuggestions"]','Orvos');
    await click('[data-save]');
    const sent=calls.findLast(c=>c.command==='settings').data;
    assert.equal(sent.settings.dailyGoalMinutes,450);assert.equal(sent.settings.weekStart,0);assert.equal('goal' in sent,false);
    assert.equal(JSON.stringify(sent.settings.workSuggestions),JSON.stringify(['Megbeszélés','Code review']));assert.equal(JSON.stringify(sent.settings.breakSuggestions),JSON.stringify(['Orvos']));
  });
  await check('Other work in the pairs table sends its own reason and offers the work suggestions',async()=>{
    if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
    const pair=state.days[0].pairs[1];
    const select=node(`[data-break-reason="${pair.id}"]`);assert.ok([...select.querySelectorAll('option')].some(o=>o.getAttribute('value')==='work'));
    Object.defineProperty(select,'value',{value:'work',writable:true,configurable:true});select.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:pair.id,reason:'work'}));
    if(!document.querySelector('[data-break-reason]'))await click('[data-expand]');
    const text=node(`[data-break-text="${pair.id}"]`);assert.equal(text.getAttribute('list'),'cu-work-suggestions');
    assert.ok(node('#cu-work-suggestions option[value="Code review"]'));
    Object.defineProperty(text,'value',{value:'Code review',writable:true,configurable:true});text.dispatchEvent(new window.Event('change',{bubbles:true}));await flush();
    assert.equal(JSON.stringify(calls.findLast(c=>c.command==='breakReason').data),JSON.stringify({pairId:pair.id,reason:'work',text:'Code review'}));
    assert.match(document.body.textContent,/Kézi választás · munkaidő|Manual selection · work time/);
  });
  await check('The account row above the header is gone; the title row starts with the work log heading',async()=>{
    assert.equal(document.body.textContent.includes('Saját Windows-fiók'),false);assert.equal(document.querySelector('.cu-titlebar'),null);
    assert.equal(node('main').firstElementChild.tagName,'HEADER');
  });
  console.log(`${count} DOM/bridge checks passed (no browser, native clipboard, log, or user workbook access).`);
})().catch(error=>{console.error(error);process.exitCode=1;});
