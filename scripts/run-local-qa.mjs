import {spawn} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {localQAEnvironment} from './local-qa-env.mjs';
const source=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const unconfigured=process.argv.includes('--unconfigured');
const env=localQAEnvironment(process.env,unconfigured);
if(!unconfigured){
 let ok=false;try {const health=await fetch(new URL('/auth/v1/health',env.NEXT_PUBLIC_SUPABASE_URL),{headers:{apikey:env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY},signal:AbortSignal.timeout(5000)});ok=health.ok;}catch { /* Never log request headers or credentials. */ }
 if(!ok)throw new Error('Isolated Auth health failed; the app was not started.');
}
console.log(unconfigured?'Unconfigured local preview: Auth, persistence and rewards are unavailable.':'Isolated local stack connected. AI provider intentionally disabled for QA.');
const child=spawn(process.execPath,[resolve(source,'node_modules/next/dist/bin/next'),'dev','--experimental-next-config-strip-types','--hostname','127.0.0.1','--port','3000'],{cwd:source,env,stdio:'inherit',windowsHide:true});
child.on('error',()=>{console.error('Local Next process could not start.');process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
process.on('SIGINT',()=>child.kill());process.on('SIGTERM',()=>child.kill());
