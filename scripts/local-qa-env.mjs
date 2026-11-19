/** Only localhost QA or explicitly unconfigured preview; never inherit hosted credentials. */
export function localQAEnvironment(input, unconfigured = false) {
 const localURL=input.LOCAL_SUPABASE_URL, localKey=input.LOCAL_SUPABASE_PUBLISHABLE_KEY;
 if(!unconfigured) {
  let url;try {url=new URL(localURL);}catch {throw new Error('Set LOCAL_SUPABASE_URL for the isolated stack.');}
  if(url.protocol!=='http:' || !['127.0.0.1','localhost'].includes(url.hostname) || !['55321','56321'].includes(url.port) || url.username || url.password || url.search || url.hash || url.pathname!=='/')throw new Error('QA requires the isolated loopback API on port 55321 or 56321.');
  if(typeof localKey!=='string' || !localKey.startsWith('sb_publishable_') || localKey.length<24 || localKey==='sb_publishable_your-key')throw new Error('Set the actual isolated stack publishable key; do not use a hosted or Admin key.');
 }
 return {...input,NODE_ENV:'development',NEXT_PUBLIC_SUPABASE_URL:unconfigured?'':localURL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:unconfigured?'':localKey,SITE_URL:'http://127.0.0.1:3000',FOCUSLY2_REWARDS_ENABLED:unconfigured?'false':'true',GEMINI_API_KEY:'',FOCUSLY_AI_PLANNER_MODEL:'',FOCUSLY_AI_ENABLED:'false',SUPABASE_SERVICE_ROLE_KEY:'',SUPABASE_SECRET_KEY:'',SUPABASE_ACCESS_TOKEN:'',VERCEL_TOKEN:''};
}