import { readFile } from "node:fs/promises";

export async function testStudyContinuity({ db, equal, rejects, asUser }) {
  const owner = 'd0000000-0000-4000-8000-000000000001', other = 'd0000000-0000-4000-8000-000000000002';
  const session = 'd1000000-0000-4000-8000-000000000001', foreignSession = 'd1000000-0000-4000-8000-000000000002';
  await db.exec('reset role');
  const snapshot = async () => {
    const result = [];
    for (const table of ['profiles','user_settings','subjects','tasks','study_blocks','focus_sessions','progression_reward_events','progression_profiles','user_city_buildings','city_construction_parts','city_construction_targets','city_construction_preferences','city_construction_awards','city_transactions'])
      result.push((await db.query(`select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]') as rows from public.${table} t`)).rows[0].rows);
    return result;
  };
  const before = await snapshot();
  const policies = (await db.query("select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies order by schemaname,tablename,policyname")).rows;
  await db.exec(await readFile(new URL('../supabase/migrations/20261010103000_study_continuity.sql', import.meta.url),'utf8'));
  equal(await snapshot(), before, 'continuity migration changes no existing data');
  equal((await db.query("select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where tablename not in ('study_reflections','study_experience_preferences') order by schemaname,tablename,policyname")).rows, policies, 'continuity upgrade preserves all previous policies exactly');
  for (const id of [owner,other]) {
    await db.query('insert into auth.users(id) values($1)',[id]);
    await db.query('update public.profiles set onboarding_completed=true where id=$1',[id]);
  }
  const task = 'd2000000-0000-4000-8000-000000000001';
  await asUser(owner);
  await db.query("insert into public.tasks(id,user_id,title,task_date) values($1,$2,'Continuity test','2026-10-10')",[task,owner]);
  await db.query("select public.focus_transition('start',$1,p_task=>$2,p_minutes=>0)",[session,task]);
  await rejects(`insert into public.study_reflections(user_id,session_id,note) values('${owner}','${session}','too early')`,'42501','running session cannot be assessed as completed');
  await db.exec('reset role');
  await db.query('update public.focus_sessions set running_since=now()-interval \'70 seconds\',started_at=now()-interval \'70 seconds\' where id=$1',[session]);
  await asUser(owner);
  await db.query("select public.focus_transition('finish',$1)",[session]);
  await asUser(other);
  await db.query("select public.focus_transition('start',$1,p_minutes=>0)",[foreignSession]);
  await db.exec('reset role');
  await db.query('update public.focus_sessions set running_since=now()-interval \'70 seconds\',started_at=now()-interval \'70 seconds\' where id=$1',[foreignSession]);
  await asUser(other); await db.query("select public.focus_transition('finish',$1)",[foreignSession]);
  await db.exec('reset role'); const unchanged = await snapshot();
  await asUser(owner);
  await db.query("insert into public.study_reflections(user_id,session_id,note,assessment) values($1,$2,'page 32','practice')",[owner,session]);
  equal((await db.query('select note,assessment from public.study_reflections')).rows,[{note:'page 32',assessment:'practice'}],'own note and assessment persist');
  await db.query("insert into public.study_reflections(user_id,session_id,note,assessment) values($1,$2,'page 33','understood') on conflict(user_id,session_id) do update set note=excluded.note,assessment=excluded.assessment",[owner,session]);
  equal((await db.query('select count(*)::integer as n from public.study_reflections')).rows[0].n,1,'save replay cannot duplicate reflection');
  await rejects(`insert into public.study_reflections(user_id,session_id,note) values('${owner}','${foreignSession}','foreign')`,'42501','own reflection cannot reference foreign session');
  await rejects(`update public.study_reflections set session_id='${foreignSession}' where session_id='${session}'`,'42501','update cannot retarget foreign session');
  await rejects(`insert into public.study_reflections(user_id,session_id,note) values('${other}','${foreignSession}','foreign')`,'42501','foreign owner denied');
  await rejects(`update public.study_reflections set assessment='mastered'`,'23514','unsupported assessment rejected');
  await rejects(`update public.study_reflections set note=repeat('x',1201)`,'23514','oversized note rejected');
  await asUser(other);
  equal((await db.query('select * from public.study_reflections')).rows,[],'cross-user notes invisible');
  equal((await db.query("update public.study_reflections set note='changed' returning session_id")).rows,[],'foreign note update denied');
  equal((await db.query('delete from public.study_reflections returning session_id')).rows,[],'foreign note delete denied');
  await asUser(owner);
  await db.query("insert into public.study_experience_preferences(user_id,glass_opacity,background,response_length,proactive) values($1,88,'gradient','detailed',false)",[owner]);
  equal((await db.query('select glass_opacity,proactive from public.study_experience_preferences')).rows,[{glass_opacity:88,proactive:false}],'explicit preferences persist');
  await rejects('update public.study_experience_preferences set glass_opacity=40','23514','unreadable opacity denied');
  await rejects("update public.study_experience_preferences set response_length='unbounded'",'23514','bounded response preference');
  await asUser(other);
  equal((await db.query('select * from public.study_experience_preferences')).rows,[],'preferences owner isolated');
  await rejects(`insert into public.study_experience_preferences(user_id) values('${owner}')`,'42501','cannot create another owner preferences');
  await asUser(owner);
  await db.query('delete from public.study_reflections'); await db.query('delete from public.study_experience_preferences');
  equal((await db.query('select * from public.study_reflections')).rows,[],'own reflection can be deleted');
  equal((await db.query('select * from public.study_experience_preferences')).rows,[],'own preferences can be reset');
  await db.exec('reset role');
  equal(await snapshot(), unchanged,'notes/preferences writes never change tasks, rewards, progress or City');
  equal((await db.query("select bool_and(relrowsecurity) as safe from pg_class where oid in ('public.study_reflections'::regclass,'public.study_experience_preferences'::regclass)")).rows[0].safe,true,'both new tables RLS protected');
  await db.exec('set role anon');
  await rejects('select * from public.study_reflections','42501','anonymous note read denied');
  await rejects('select * from public.study_experience_preferences','42501','anonymous preferences read denied');
  await db.exec('reset role');
}
