// Disposable PostgreSQL only; includes no URL/credential input.
import {readFileSync} from 'node:fs';
const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const db=new PGlite();
try {
 await db.exec(read('tests/notice_legal_snapshots_fixture.sql'));
 await db.exec(`create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 grant usage on schema auth to authenticated;
 insert into auth.users values ('70000000-0000-0000-0000-000000000001'),('70000000-0000-0000-0000-000000000002');
 create table public.student_study_annotations(
 id uuid not null default gen_random_uuid(),
 user_id uuid not null default auth.uid(),
 target_type text not null,
 target_id uuid not null,
 body text not null default '',
 selected_text text,
 highlight_color text,
 anchor_data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(id),
 foreign key(user_id) references auth.users(id) on delete cascade,
 check(length(body)<=10000),
 check(length(coalesce(selected_text,''))<=1500),
 check(highlight_color in ('yellow','green','pink','blue')),
 check(target_type in ('legal_document','legal_provision','question','explanation','legal_precedent')));
 insert into public.student_study_annotations values
 ('80000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001','legal_provision','20000000-0000-0000-0000-000000000001','legacy preserved','eco','yellow','{"start":6,"end":9,"quote":"eco"}','2026-01-01T12:00:00Z','2026-02-01T12:00:00Z'),
 ('80000000-0000-0000-0000-000000000002','70000000-0000-0000-0000-000000000002','legal_provision','20000000-0000-0000-0000-000000000001','legacy note',null,null,'{}','2026-01-02T12:00:00Z','2026-02-02T12:00:00Z');`);
 const legacySnapshot=async()=>JSON.stringify((await db.query('select to_jsonb(a) as record from public.student_study_annotations a order by id')).rows);
 const legacyBefore=await legacySnapshot();
 await db.exec(read('pending/20261117130000_notice_legal_snapshots.sql'));
 const migration=read('pending/20261122030000_legal_version_annotations.sql');
 await db.exec(migration);await db.exec(migration);
 await db.exec(`insert into public.notice_legal_revisions(id,notice_id,revision,cutoff_on,cutoff_clause,source_url,source_sha256) values
 ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',1,'2024-05-09','synthetic','https://example.test/notice',repeat('a',64)),
 ('30000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',1,'2026-09-03','synthetic','https://example.test/notice2',repeat('b',64));
 insert into public.legal_provision_versions(id,provision_id,valid_from,body,source_url,source_sha256,review_evidence) values
 ('40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','2020-01-01','😀 eco eco','https://example.test/old',repeat('a',64),'synthetic'),
 ('40000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','2026-01-01','eco novo','https://example.test/new',repeat('b',64),'synthetic');
 insert into public.legal_provision_versions(id,provision_id,valid_from,body,revoked,source_url,source_sha256,review_evidence) values
 ('40000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002','2026-01-01',null,true,'https://example.test/revoked',repeat('c',64),'synthetic');
 insert into public.notice_legal_scope values
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','A','40000000-0000-0000-0000-000000000003'),
 ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','A','40000000-0000-0000-0000-000000000001'),
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','A','40000000-0000-0000-0000-000000000002');
 insert into public.notice_legal_releases(revision_id) values ('30000000-0000-0000-0000-000000000001'),('30000000-0000-0000-0000-000000000002');
 set role authenticated;set test.uid='70000000-0000-0000-0000-000000000001';set test.premium='yes';set test.admin='no';`);
 const user='70000000-0000-0000-0000-000000000001', version='40000000-0000-0000-0000-000000000001';
 const r=await db.query('insert into public.student_legal_version_annotations(user_id,version_id,body,selected_text,highlight_color,start_offset,end_offset) values($1,$2,$3,$4,$5,6,9) returning id',[user,version,'comentário antigo','eco','yellow']);
 const id=r.rows[0].id;
 // Progress regression: same disposable database and synthetic versions.
 await db.exec('reset role');
 // Legacy progress fixture: canonical columns and constraints verified 2026-12-12; synthetic rows, no version provenance.
 await db.exec(`create table public.student_legal_progress(
 user_id uuid not null references auth.users(id) on delete cascade,
 provision_id uuid not null references public.legal_provisions(id) on delete cascade,
 study_status text not null default 'not_started' check(study_status in ('not_started','reading','studied','review')),
 last_read_at timestamptz,
 studied_at timestamptz,
 updated_at timestamptz not null default now(),
 primary key(user_id,provision_id));
 insert into public.student_legal_progress values ('70000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','studied','2026-01-01T12:00:00Z','2026-01-02T12:00:00Z','2026-01-03T12:00:00Z');`);
 const legacyProgressSnapshot=async()=>JSON.stringify((await db.query('select * from public.student_legal_progress order by user_id,provision_id')).rows);
 const originalProgress=await legacyProgressSnapshot();
 const legacyProgressBefore=await legacySnapshot();
 await db.exec(read('pending/20261210064000_legal_version_progress.sql'));
 if(await legacySnapshot()!==legacyProgressBefore)throw Error('Progress migration changed legacy annotations');
 await db.exec("set role authenticated;set test.uid='70000000-0000-0000-0000-000000000001';set test.premium='yes';set test.admin='no';");
 const progress='public.student_legal_version_progress';
 const other='70000000-0000-0000-0000-000000000002';
 const newer='40000000-0000-0000-0000-000000000002';
 const rejectProgress=async(sql,args,code)=>{try{await db.query(sql,args);}catch(e){if(e.code===code)return;throw e;}throw Error('Unsafe progress operation accepted: '+sql);};
 const revoked='40000000-0000-0000-0000-000000000003';
 if((await db.query('select id from public.legal_provision_versions where id=$1 and revoked',[revoked])).rows.length!==1)throw Error('Revoked fixture not visible');
 await rejectProgress('insert into '+progress+'(user_id,version_id) values($1,$2)',[user,revoked],'42501');
 await db.exec('reset role');
 await db.query('insert into '+progress+'(user_id,version_id) values($1,$2)',[user,revoked]);
 await db.exec('set role authenticated');
 if((await db.query('update '+progress+' set study_status=$1 where version_id=$2 returning version_id',['studied',revoked])).rows.length)throw Error('Revoked progress updated');
 await db.query('delete from '+progress+' where version_id=$1',[revoked]);
 await db.query('insert into '+progress+'(user_id,version_id,study_status) values($1,$2,$3),($1,$4,$5)',[user,version,'studied',newer,'reading']);
 await rejectProgress('insert into '+progress+'(user_id,version_id) values($1,$2)',[other,version],'42501');
 await rejectProgress('update '+progress+' set version_id=$1 where version_id=$2',[newer,version],'42501');
 await rejectProgress('update '+progress+' set user_id=$1 where version_id=$2',[other,version],'42501');
 await rejectProgress('update '+progress+' set study_status=$1 where version_id=$2',['invalid',version],'23514');
 await db.query('update '+progress+' set study_status=$1 where version_id=$2',['review',version]);
 const rows=(await db.query('select version_id,study_status from '+progress+' order by version_id')).rows;
 if(rows.length!==2||rows[0].study_status!=='review'||rows[1].study_status!=='reading')throw Error('Version progress not independent');
 await db.exec("set test.uid='70000000-0000-0000-0000-000000000002';");
 if((await db.query('select * from '+progress)).rows.length)throw Error('Foreign progress leaked');
 if((await db.query('update '+progress+' set study_status=$1 returning version_id',['studied'])).rows.length)throw Error('Foreign progress updated');
 if((await db.query('delete from '+progress+' returning version_id')).rows.length)throw Error('Foreign progress deleted');
 await db.query('insert into '+progress+'(user_id,version_id) values($1,$2)',[other,version]);
 await db.exec("set test.uid='70000000-0000-0000-0000-000000000001';set test.premium='no';");
 if((await db.query('select * from '+progress)).rows.length)throw Error('Unreadable progress leaked');
 await rejectProgress('insert into '+progress+'(user_id,version_id) values($1,$2)',[user,version],'42501');
 await db.exec("set test.premium='yes';");
 if((await db.query('delete from '+progress+' where version_id=$1 returning version_id',[version])).rows.length!==1)throw Error('Owner progress delete failed');
 console.log('PASS: version progress ownership, version independence, column grants, status constraint, premium visibility');

 const expectError=async(sql,args,codes)=>{try{await db.query(sql,args);}catch(e){if(codes.includes(e.code))return;throw e;}throw Error('Unsafe operation accepted: '+sql);};
 await expectError('update public.student_legal_version_annotations set version_id=$1 where id=$2',['40000000-0000-0000-0000-000000000002',id],['55000']);
 await expectError('update public.student_legal_version_annotations set selected_text=$1 where id=$2',['alterado',id],['22023']);
 await expectError('insert into public.student_legal_version_annotations(user_id,version_id,body,start_offset,end_offset) values($1,$2,$3,0,1)',[user,version,'invalid offsets'],['23514']);
 await expectError('insert into public.student_legal_version_annotations(user_id,version_id,body) values($1,$2,$3)',['70000000-0000-0000-0000-000000000002',version,'intrusion'],['42501']);
 await db.exec("set test.uid='70000000-0000-0000-0000-000000000002';");
 if((await db.query('select * from public.student_legal_version_annotations')).rows.length)throw Error('Foreign notes leaked');
 await db.exec("set test.uid='70000000-0000-0000-0000-000000000001';set test.premium='no';");
 if((await db.query('select * from public.student_legal_version_annotations')).rows.length)throw Error('Unreadable version notes leaked');
 await expectError('insert into public.student_legal_version_annotations(user_id,version_id,body) values($1,$2,$3)',[user,version,'free write'],['42501']);
 const denied=await db.query('update public.student_legal_version_annotations set body=$1 where id=$2 returning id',['free edit',id]);
 if(denied.rows.length)throw Error('Expired premium update accepted');
 await db.exec("set test.admin='yes';");
 const adminNote=await db.query('insert into public.student_legal_version_annotations(user_id,version_id,body) values($1,$2,$3) returning id',[user,version,'admin note']);
 const adminId=adminNote.rows[0].id;
 const adminEdit=await db.query('update public.student_legal_version_annotations set body=$1 where id=$2 returning id',['admin edit',adminId]);
 if(adminEdit.rows.length!==1)throw Error('Admin update denied');
 await expectError('insert into public.student_legal_version_annotations(user_id,version_id,body) values($1,$2,$3)',['70000000-0000-0000-0000-000000000002',version,'admin intrusion'],['42501']);
 await db.query('delete from public.student_legal_version_annotations where id=$1',[adminId]);
 await db.exec("set test.admin='no';set test.premium='yes';");
 const saved=(await db.query('select * from public.student_legal_version_annotations where id=$1',[id])).rows[0];
 if(saved.body!=='comentário antigo'||saved.start_offset!==6)throw Error('Historical anchor changed');
 await db.query('update public.student_legal_version_annotations set body=$1 where id=$2',['comentário editado',id]);
 await db.query('delete from public.student_legal_version_annotations where id=$1',[id]);
 await db.exec('reset role');
 if(await legacyProgressSnapshot()!==originalProgress)throw Error('Synthetic legacy progress changed');
 if(await legacySnapshot()!==legacyBefore)throw Error('Legacy annotations changed (all ten columns compared)');
 console.log('PASS: historical CRUD, Unicode/repeated anchors, version immutability, owner/premium RLS, legacy preservation, migration replay');
}catch(e){console.error(e.message,e.code);process.exitCode=1;}finally{await db.close();}
