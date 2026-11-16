import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';

// Execute the real provider/hook with deterministic hook slots. No DOM, Auth,
// network or additional React test dependency is needed for this state test.
let active, context, save, announcements;
const same = (a,b) => a && b && a.length === b.length && a.every((v,i)=>Object.is(v,b[i]));
globalThis.__preferenceHooks = {
 createContext: value => ({ Provider: 'provider', value }),
 useContext: () => context,
 useRef(value) { const i=active.index++; return active.slots[i] ??= {current:value}; },
 useState(value) { const frame=active,i=frame.index++; frame.slots[i] ??= {value:typeof value==='function'?value():value}; return [frame.slots[i].value, next=>{frame.slots[i].value=typeof next==='function'?next(frame.slots[i].value):next;}]; },
 useCallback(fn,deps) { const i=active.index++,old=active.slots[i]; if (!old || !same(old.deps,deps)) active.slots[i]={deps,fn}; return active.slots[i].fn; },
 useEffect(fn,deps) { const frame=active,i=frame.index++,old=frame.slots[i]; if (!old || !same(old.deps,deps)) frame.effects.push(()=>{old?.cleanup?.();frame.slots[i]={deps,cleanup:fn()};}); },
};
globalThis.__citySave = (...args)=>save(...args);
globalThis.__cityAnnounce = ()=>announcements++;
registerHooks({resolve(specifier,ctx,next) {
 if (specifier==='react' && /(?:experience-provider|use-city-preferences)\.tsx?$/.test(ctx.parentURL ?? '')) return {url:'data:text/javascript,export const {createContext,useCallback,useContext,useEffect,useRef,useState}=globalThis.__preferenceHooks;',shortCircuit:true};
 if (specifier==='../study-continuity/preference-actions' && ctx.parentURL?.endsWith('/use-city-preferences.ts')) return {url:'data:text/javascript,export const saveCityPreference=(...args)=>globalThis.__citySave(...args);',shortCircuit:true};
 if (specifier==='../planning/live-context' && ctx.parentURL?.endsWith('/use-city-preferences.ts')) return {url:'data:text/javascript,export const announceStudyChange=()=>globalThis.__cityAnnounce();',shortCircuit:true};
 return next(specifier,ctx);
}});
const {ExperienceProvider}=await import('../src/features/study-continuity/experience-provider.tsx');
const {useCityPreferences}=await import('../src/features/city/use-city-preferences.ts');
const {experienceDefaults:defaults}=await import('../src/features/study-continuity/preferences.ts');
function setup(t) {
 const previousNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true}});
 t.after(()=>{if(previousNavigator)Object.defineProperty(globalThis,'navigator',previousNavigator);else delete globalThis.navigator;});
 // Only the provider's existing appearance side effect needs this DOM surface.
 const previousDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{dataset:{},style:{setProperty(){},removeProperty(){}}}}});
 t.after(()=>{if(previousDocument)Object.defineProperty(globalThis,'document',previousDocument);else delete globalThis.document;});
 const provider={slots:[],effects:[],index:0}, consumers=[0,1].map(()=>({slots:[],effects:[],index:0}));
 let initial={...defaults}; save=async()=>true;announcements=0;
 function run(frame,fn){active=frame;frame.index=0;frame.effects=[];const result=fn();frame.effects.forEach(fn=>fn());return result;}
 function render(){context=run(provider,()=>ExperienceProvider({initial,children:null})).props.value;return consumers.map(frame=>run(frame,useCityPreferences));}
 async function flush(){await new Promise(resolve=>setTimeout(resolve,5));return render();}
 function refresh(next){initial=next;render();return flush();}
 t.after(()=>provider.slots.forEach(slot=>slot?.cleanup?.()));
 render();return {render,flush,refresh,scheduleRefresh(next){initial=next;render();},get value(){return context.value;},preview(next){context.preview(next);render();}};
}
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};

test('successful City save acknowledges only that field; later server updates synchronize',async t=>{
 const h=setup(t); await h.render()[0].change('city_life',true);
 await h.refresh({...defaults,city_life:true,response_length:'detailed'});
 assert.equal(h.value.city_life,true); assert.equal(h.value.response_length,'detailed');
 await h.refresh({...defaults,city_life:false,response_length:'detailed'});
 assert.equal(h.value.city_life,false); assert.equal(announcements,1);
});
test('failed City save preserves its draft while clean fields refresh',async t=>{
 const h=setup(t);save=async()=>false;await h.render()[0].change('city_life',true);
 assert.equal(h.render()[0].status,'failed');
 await h.refresh({...defaults,density:'compact'});
 assert.equal(h.value.city_life,true);assert.equal(h.value.density,'compact');assert.equal(announcements,0);
});
test('City acknowledgement must not discard unrelated unsaved appearance',async t=>{
 const h=setup(t);h.preview({...h.value,background:'gradient'});
 await h.render()[0].change('city_life',true);
 await h.refresh({...defaults,city_life:true,response_length:'detailed'});
 assert.equal(h.value.background,'gradient');assert.equal(h.value.response_length,'detailed');
});
test('a newer same-field draft survives an older successful request (including ABA edits)',async t=>{
 const h=setup(t),request=deferred();save=()=>request.promise;
 const pending=h.render()[0].change('city_life',true);h.render();
 h.preview({...h.value,city_life:false});h.preview({...h.value,city_life:true});
 request.resolve(true);await pending;await h.refresh({...defaults,density:'compact'});
 assert.equal(h.value.city_life,true);assert.equal(h.value.density,'compact');
});
test('independent City controls patch latest state without clobbering each other',async t=>{
 const h=setup(t),a=deferred(),b=deferred();save=key=>key==='city_life'?a.promise:b.promise;
 const [one,two]=h.render();const first=one.change('city_life',true),second=two.change('city_preview',false);
 h.render();assert.equal(h.value.city_life,true);assert.equal(h.value.city_preview,false);
 b.resolve(true);await second;a.resolve(true);await first;
 await h.refresh({...defaults,city_life:true,city_preview:false,density:'compact'});
 assert.equal(h.value.density,'compact');
});
test('a queued server refresh cannot overwrite an edit made before its timer runs',async t=>{
 const h=setup(t);h.scheduleRefresh({...defaults,density:'compact'});
 h.preview({...h.value,background:'gradient'});await h.flush();
 assert.equal(h.value.background,'gradient');assert.equal(h.value.density,'compact');
});

test('out-of-order successful writes keep the latest same-field draft pending',async t=>{
 const h=setup(t),a=deferred(),b=deferred();let calls=0;save=()=>++calls===1?a.promise:b.promise;
 const [one,two]=h.render();const first=one.change('city_life',true),second=two.change('city_life',false);
 b.resolve(true);await second;a.resolve(true);await first;
 await h.refresh({...defaults,city_life:true,density:'compact'});
 assert.equal(h.value.city_life,false);assert.equal(h.value.density,'compact');
 assert.equal(h.render()[0].status,'failed');
 save=async()=>true;await h.render()[0].change('city_life',false);
 await h.refresh({...defaults,density:'compact'});
 await h.refresh({...defaults,city_life:true,density:'compact'});
 assert.equal(h.value.city_life,true);
});

test('acknowledgement invalidates an already queued stale field refresh',async t=>{
 const h=setup(t),request=deferred();save=()=>request.promise;
 const pending=h.render()[0].change('city_life',true);
 h.scheduleRefresh({...defaults,density:'compact'});
 request.resolve(true);await pending;await h.flush();
 assert.equal(h.value.city_life,true);assert.equal(h.value.density,'compact');
});
test('rejected and offline saves retain local drafts without claiming persistence',async t=>{
 const h=setup(t);save=async()=>{throw Error('transport');};await h.render()[0].change('city_life',true);
 assert.equal(h.render()[0].status,'failed');assert.equal(h.value.city_life,true);
 navigator.onLine=false;save=()=>{throw Error('must not call offline');};await h.render()[0].change('city_preview',false);
 await h.refresh({...defaults,density:'compact'});
 assert.equal(h.value.city_preview,false);assert.equal(h.value.city_life,true);assert.equal(announcements,0);
});

