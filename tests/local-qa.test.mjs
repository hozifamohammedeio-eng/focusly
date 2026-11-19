import test from 'node:test';
import assert from 'node:assert/strict';
import {localQAEnvironment} from '../scripts/local-qa-env.mjs';
const inherited={NEXT_PUBLIC_SUPABASE_URL:'https://production.example',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'not-a-real-key',GEMINI_API_KEY:'not-a-real-key',FOCUSLY2_REWARDS_ENABLED:'true',VERCEL_TOKEN:'not-a-real-token',SUPABASE_SECRET_KEY:'not-a-real-key'};
test('unconfigured preview clears hosted Auth, provider and privileged credentials',()=>{
 const env=localQAEnvironment(inherited,true);
 for(const key of ['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','GEMINI_API_KEY','SUPABASE_SECRET_KEY','VERCEL_TOKEN'])assert.equal(env[key],'');
 assert.equal(env.FOCUSLY2_REWARDS_ENABLED,'false');assert.equal(env.SITE_URL,'http://127.0.0.1:3000');assert.equal(inherited.NEXT_PUBLIC_SUPABASE_URL,'https://production.example');
});
test('connected QA rejects hosted, credential-bearing and unexpected local targets',()=>{
 const key='sb_publishable_test_only_not_valid_remote';
 for(const url of ['https://production.example','http://127.0.0.1:54321','http://localhost:55321/remote','http://user:pass@localhost:55321','http://localhost:55321?key=wrong'])assert.throws(()=>localQAEnvironment({LOCAL_SUPABASE_URL:url,LOCAL_SUPABASE_PUBLISHABLE_KEY:key}));
 assert.throws(()=>localQAEnvironment({}));
});
test('known isolated targets override hosted settings and never expose Admin credentials',()=>{
 const env=localQAEnvironment({...inherited,LOCAL_SUPABASE_URL:'http://127.0.0.1:55321',LOCAL_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test_only_not_valid_remote'});
 assert.equal(env.NEXT_PUBLIC_SUPABASE_URL,'http://127.0.0.1:55321');assert.equal(env.FOCUSLY2_REWARDS_ENABLED,'true');assert.equal(env.SUPABASE_SECRET_KEY,'');
 assert.equal(env.GEMINI_API_KEY,'');assert.equal(env.FOCUSLY_AI_ENABLED,'false');assert.equal(env.NODE_ENV,'development');
});