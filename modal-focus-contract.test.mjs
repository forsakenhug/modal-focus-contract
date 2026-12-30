import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {assertModalFocus} from './modal-focus-contract.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.MODAL_PLAYWRIGHT || 'playwright');
let browser;
before(async()=>{browser=await chromium.launch({headless:true,channel:process.env.MODAL_BROWSER || undefined});});
after(async()=>{await browser?.close();});
async function fixture(native=true, restores=true){
  const page=await browser.newPage();
  const tag=native?'dialog':'section';
  await page.setContent('<button id="before">Before</button><button id="open">Open</button><'+tag+' role="dialog" aria-modal="true" aria-label="Shortcuts" '+(native?'':'hidden')+'><input id="search" aria-label="Search"></'+tag+'><button id="after">After</button>');
  const dialog=page.getByRole('dialog',{name:'Shortcuts'});
  const launch=page.getByRole('button',{name:'Open',exact:true});
  const run=(steps=3)=>assertModalFocus(page,{dialog,steps,restoreTo:launch,
    open:async()=>{await launch.focus();await page.evaluate(isNative=>{
      const dialog=document.querySelector('[role=dialog]');
      if(isNative){dialog.showModal(); dialog.onkeydown=(event)=>{if(event.key==="Tab"){event.preventDefault();document.querySelector("#search").focus();}};}else dialog.hidden=false;
      document.querySelector('#search').focus();
    },native);},
    close:async()=>{await page.evaluate(({isNative,restores})=>{
      const dialog=document.querySelector('[role=dialog]');
      if(isNative)dialog.close();else dialog.hidden=true;
      document.querySelector(restores?'#open':'#after').focus();
    },{isNative:native,restores});},
  });
  return {page, run};
}
test('single-input modal with explicit wrapping passes containment and focus restoration',async()=>{const f=await fixture();try{await f.run();}finally{await f.page.close();}});
test('ARIA-only dialog fails in both Tab directions',async()=>{const f=await fixture(false);try{await assert.rejects(f.run(),/Tab step 1 left dialog; Shift\+Tab step 1 left dialog/);}finally{await f.page.close();}});
test('wrong return target fails separately',async()=>{const f=await fixture(true,false);try{await assert.rejects(f.run(),/Focus did not return to expected control/);}finally{await f.page.close();}});
test('unbounded traversal is rejected before opening',async()=>{await assert.rejects(assertModalFocus(null,{steps:41}),RangeError);});

async function alternativeActionFixture(mode, variant) {
  const page=await browser.newPage();
  const html='<!doctype html><button id="open">Open</button><section id="fault" role="alertdialog" aria-modal="true" aria-label="Startup error" hidden>'+
    '<button id="play">Play online</button><button id="reload">Reload</button><button id="copy">Copy details</button></section><button id="after">After</button>'+
    '<script>const fault=document.querySelector("#fault"), play=document.querySelector("#play"), reload=document.querySelector("#reload"), copy=document.querySelector("#copy");'+
    'const local=location.protocol==="file:";play.hidden=!local;reload.hidden=local;'+
    'fault.onkeydown=e=>{if(e.key!=="Tab")return;const order='+
    (variant==="broken"?'[reload,copy]':'[play,reload,copy].filter(el=>!el.hidden)')+';'+
    (variant==="stuck"?'e.preventDefault();return;':'')+
    'const first=order[0],last=order.at(-1),active=document.activeElement;'+
    'if(!e.shiftKey&&active===last){e.preventDefault();first.focus()}else if(e.shiftKey&&active===first){e.preventDefault();last.focus()}};</script>';
  let dispose;
  if(mode==="file"){
    const {mkdtemp,writeFile,rm,rmdir}=await import("node:fs/promises");
    const {join}=await import("node:path");
    const {pathToFileURL}=await import("node:url");
    // Tests own this local directory and remove only the two exact generated paths.
    const dir=await mkdtemp(join(process.cwd(),"modal-order-fixture-"));
    const file=join(dir,"index.html");
    dispose=async()=>{await rm(file,{force:true});await rmdir(dir);};
    await writeFile(file,html);
    await page.goto(pathToFileURL(file).href);
  } else {
    const {createServer}=await import("node:http");
    const server=createServer((req,res)=>res.writeHead(200,{"content-type":"text/html"}).end(html));
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    dispose=()=>new Promise(resolve=>server.close(resolve));
    await page.goto("http://127.0.0.1:"+server.address().port);
  }
  const dialog=page.locator("#fault"), opener=page.locator("#open");
  const execution={dialog,restoreTo:opener,tabOrder:[page.locator(mode==="file"?"#play":"#reload"),page.locator("#copy")],
    open:async()=>{await page.evaluate(()=>{document.querySelector("#fault").hidden=false;document.querySelector(location.protocol==="file:"?"#play":"#reload").focus();});},
    close:async()=>{await page.evaluate(()=>{document.querySelector("#fault").hidden=true;document.querySelector("#open").focus();});}
  };
  return {run:()=>assertModalFocus(page,execution),dispose:async()=>{await page.close();await dispose();}};
}
test("file: and http: use their own two visible actions and wrap exactly",async()=>{
  for(const mode of ["file","http"]){const f=await alternativeActionFixture(mode,"correct");try{await f.run();}finally{await f.dispose();}}
});
test("hidden reload target and missing alternate action cause file: trap failure",async()=>{
  const f=await alternativeActionFixture("file","broken");try{await assert.rejects(f.run(),/Tab step 2.*order index 0.*Shift\+Tab step 1 left dialog/);}finally{await f.dispose();}
});
test("contained but stuck modal must fail exact cycle checking",async()=>{
  const f=await alternativeActionFixture("file","stuck");try{await assert.rejects(f.run(),/Tab step 1.*order index 1/);}finally{await f.dispose();}
});

test('tabOrder rejects an incomplete cycle or invalid locators before opening',async()=>{
  const fake={evaluate:async()=>true};
  await assert.rejects(assertModalFocus(null,{steps:1,tabOrder:[fake,fake]}),RangeError);
  await assert.rejects(assertModalFocus(null,{tabOrder:[null]}),RangeError);
});
