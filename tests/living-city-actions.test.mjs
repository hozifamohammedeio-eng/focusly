import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
// Default is OFF (frozen City). The tests in this file cover the construction-enabled path, which must stay exactly the current behavior.
process.env.FOCUSLY_CITY_CONSTRUCTION = "true";
let client;
globalThis.__livingStoryClient=()=>client;
registerHooks({resolve(specifier,context,nextResolve){if(specifier==='@/features/study-companion/data')return {url:'data:text/javascript,export const companionStudent=async()=>{const client=globalThis.__livingStoryClient();const result=await client.auth.getUser();return result.data.user?{client,user:result.data.user}:null};',shortCircuit:true};if(specifier==='next/cache')return {url:'data:text/javascript,export const revalidatePath=()=>{};',shortCircuit:true};if(specifier==='@/lib/supabase/server')return {url:'data:text/javascript,export const createClient=async()=>globalThis.__livingStoryClient();',shortCircuit:true};return nextResolve(specifier,context);}});
const {getBuildingStory}=await import('../src/features/city/building-story-actions.ts');
const value={key:'focus_tower',recordedSessions:0,recordedSeconds:0,historyComplete:false,firstRecordedAt:null,completedAt:null,contributions:[]};
test('story read requires verified server identity, not untrusted session data',async()=>{
 client={auth:{getUser:async()=>({data:{user:null},error:null})},rpc:()=>{throw Error('Must not read anonymously')}};
 assert.equal(await getBuildingStory('focus_tower'),null);
});
test('missing RPC/schema and read failures never invent zero history',async()=>{
 client={auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},rpc:async()=>({data:null,error:{code:'missing'}})};
 assert.equal(await getBuildingStory('focus_tower'),null);
 client.rpc=async()=>{throw Error('offline')};assert.equal(await getBuildingStory('focus_tower'),null);
});
test('owned story reads send only building key and never call reward RPCs',async()=>{
 const calls=[];client={auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},rpc:async(name,args)=>{calls.push([name,args]);return {data:value,error:null}}};
 assert.deepEqual(await getBuildingStory('focus_tower'),value);
 assert.deepEqual(calls,[['get_city_building_story',{p_key:'focus_tower'}]]);
});
test('unknown building and malformed provider data fail closed',async()=>{
 client={auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},rpc:async()=>({data:{key:'focus_tower'},error:null})};
 assert.equal(await getBuildingStory('unknown'),null);assert.equal(await getBuildingStory('focus_tower'),null);
});
const {saveCityPreference}=await import('../src/features/study-continuity/preference-actions.ts');
test('City flag save cannot persist appearance drafts or supplied ownership',async()=>{
 const calls=[];
 const query={eq:(key,id)=>{calls.push(['owner',key,id]);return {select:()=>({maybeSingle:async()=>({data:{user_id:'a'},error:null})})};}};
 client={auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},from:()=>({
   upsert:async(...args)=>{calls.push(['ensure',...args]);return {error:null};},
   update(value){calls.push(['update',value]);return query;}
 })};
 assert.equal(await saveCityPreference('city_preview',false),true);
 assert.deepEqual(calls[0],['ensure',{user_id:'a'},{onConflict:'user_id',ignoreDuplicates:true}]);
 assert.equal(calls[1][1].city_preview,false);assert.equal('glass_opacity' in calls[1][1],false);
 assert.deepEqual(calls[2],['owner','user_id','a']);
});
test('City flag validates key, boolean and verified owner before writing',async()=>{
 client={auth:{getUser:async()=>({data:{user:null},error:null})},from:()=>{throw Error('No write allowed')}};
 assert.equal(await saveCityPreference('city_preview',false),false);
 assert.equal(await saveCityPreference('glass_opacity',true),false);
 assert.equal(await saveCityPreference('city_life','yes'),false);
});
test('City flag save failure never claims a successful persistent choice',async()=>{
 client={auth:{getUser:async()=>({data:{user:{id:'a'}},error:null})},from:()=>({upsert:async()=>({error:{code:'missing'}})})};
 assert.equal(await saveCityPreference('city_life',true),false);
});
