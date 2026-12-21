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
