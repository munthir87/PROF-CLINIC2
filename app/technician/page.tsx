
'use client';

import {useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {Lang,t} from '@/lib/i18n';

type Row={
 id:string;
 ticket_number:number;
 subject:string;
 category:string;
 description:string;
 priority:string;
 status:string;
 office_location:string|null;
 created_at:string;
 profiles:{username:string;email:string}|null;
};

export default function Technician(){
 const [lang,setLang]=useState<Lang>('en');
 const [rows,setRows]=useState<Row[]>([]);
 const [notice,setNotice]=useState('Loading…');
 const [allowed,setAllowed]=useState(false);
 const [search,setSearch]=useState('');
 const [statusFilter,setStatusFilter]=useState('All');
 const [priorityFilter,setPriorityFilter]=useState('All');

 const tr=(k:Parameters<typeof t>[1])=>t(lang,k);

 async function load(){
  const db=supabase();
  const {data:{user}}=await db.auth.getUser();

  if(!user){location.href='/login';return;}

  const {data:p}=await db
   .from('profiles')
   .select('role,preferred_language')
   .eq('id',user.id)
   .single();

  setLang((p?.preferred_language||'en') as Lang);

  if(p?.role!=='technician'){
   setNotice(tr('accessDenied'));
   return;
  }

  setAllowed(true);

  const {data,error}=await db
   .from('tickets')
   .select('*,profiles!tickets_created_by_fkey(username,email)')
   .eq('assigned_to',user.id)
   .order('created_at',{ascending:false});

  if(error){
   setNotice(error.message);
  }else{
   setRows((data||[]) as Row[]);
   setNotice('');
  }
 }

 useEffect(()=>{void load()},[]);

 async function logout(){
  await supabase().auth.signOut();
  location.href='/login';
 }

 const filtered=useMemo(()=>rows.filter(r=>{
  const term=search.trim().toLowerCase();

  const matches=!term||[
   r.ticket_number,
   r.subject,
   r.category,
   r.description,
   r.office_location,
   r.profiles?.username,
   r.profiles?.email
  ].join(' ').toLowerCase().includes(term);

  return matches&&
   (statusFilter==='All'||r.status===statusFilter)&&
   (priorityFilter==='All'||r.priority===priorityFilter);
 }),[rows,search,statusFilter,priorityFilter]);

 const openCount=rows.filter(r=>r.status==='Open').length;
 const progressCount=rows.filter(r=>r.status==='In Progress').length;
 const waitingCount=rows.filter(r=>r.status==='Waiting for User').length;
 const resolvedCount=rows.filter(r=>r.status==='Resolved'||r.status==='Closed').length;

 
 return (
  <main className="shell premium-admin" dir={lang==='ar'?'rtl':'ltr'}>
   <header className="admin-header">
    <div className="admin-brand">
     <img src="/profclinic-logo.png" alt="ProfClinic" />
     <div>
      <h1>IT Service Management</h1>
      <p>ProfClinic · Technician Workspace</p>
     </div>
    </div>

    <div className="admin-header-actions">
     <Link href="/dashboard">{tr('back')}</Link>
     <button onClick={logout}>{tr('logout')}</button>
    </div>
   </header>

   {notice&&<p className="notice-bar" role="status">{notice}</p>}

   {allowed&&<>
    <section className="admin-welcome">
     <div>
      <span className="admin-eyebrow">TECHNICIAN WORKSPACE</span>
      <h2>My Support Dashboard</h2>
      <p>Manage your assigned support requests and keep employees updated.</p>
     </div>
     <div className="admin-date">
      {new Date().toLocaleDateString(lang==='ar'?'ar-SA':'en-GB',{
       weekday:'long',year:'numeric',month:'long',day:'numeric'
      })}
     </div>
    </section>

    <section className="admin-stats">
     <article className="admin-stat">
      <span>Assigned Tickets</span>
      <strong>{rows.length}</strong>
      <small>Your total assigned workload</small>
     </article>
     <article className="admin-stat">
      <span>Open</span>
      <strong>{openCount}</strong>
      <small>Awaiting your action</small>
     </article>
     <article className="admin-stat">
      <span>In Progress</span>
      <strong>{progressCount}</strong>
      <small>Currently being handled</small>
     </article>
     <article className="admin-stat">
      <span>Waiting for User</span>
      <strong>{waitingCount}</strong>
      <small>Awaiting employee response</small>
     </article>
     <article className="admin-stat">
      <span>Resolved / Closed</span>
      <strong>{resolvedCount}</strong>
      <small>Completed requests</small>
     </article>
    </section>

    <section className="panel premium-admin-section">
     <div className="admin-section-heading">
      <div>
       <span className="admin-eyebrow">YOUR WORK QUEUE</span>
       <h2>My Assigned Tickets</h2>
       <p>{filtered.length} matching tickets out of {rows.length}</p>
      </div>
     </div>

     <div className="admin-filters">
      <input
       aria-label="Search tickets"
       placeholder="Search ticket, employee, subject…"
       value={search}
       onChange={e=>setSearch(e.target.value)}
      />

      <select
       aria-label="Filter by status"
       value={statusFilter}
       onChange={e=>setStatusFilter(e.target.value)}
      >
       <option>All</option>
       {['Open','In Progress','Waiting for User','Resolved','Closed'].map(s=><option key={s}>{s}</option>)}
      </select>

      <select
       aria-label="Filter by priority"
       value={priorityFilter}
       onChange={e=>setPriorityFilter(e.target.value)}
      >
       <option>All</option>
       {['Low','Medium','High','Urgent'].map(p=><option key={p}>{p}</option>)}
      </select>
     </div>

     <div className="admin-table-wrap">
      <table className="admin-table premium-table">
       <thead>
        <tr>
         <th>Ticket</th>
         <th>Employee</th>
         <th>Office Location</th>
         <th>Issue</th>
         <th>Priority</th>
         <th>Status</th>
         <th>Created</th>
         <th>Actions</th>
        </tr>
       </thead>

       <tbody>
        {filtered.map(r=>(
         <tr key={r.id}>
          <td>
           <Link href={`/technician/tickets/${r.id}`} className="admin-ticket-link">
            <strong>#{r.ticket_number}</strong>
            <small>{r.category}</small>
            <small>View / Update →</small>
           </Link>
          </td>

          <td>
           <strong>{r.profiles?.username||'Employee'}</strong>
           <small>{r.profiles?.email||'—'}</small>
          </td>

          <td>
           <div className="admin-location">
            {r.office_location||'Not provided'}
           </div>
          </td>

          <td>
           <strong>{r.subject}</strong>
           <small className="issue-description">{r.description}</small>
          </td>

          <td>
           <span className={`admin-priority priority-${r.priority.toLowerCase()}`}>
            {r.priority}
           </span>
          </td>

          <td>
           <span className="admin-role">{r.status}</span>
          </td>

          <td>
           {new Date(r.created_at).toLocaleString(lang==='ar'?'ar-SA':'en-GB')}
          </td>

          <td>
           <Link href={`/technician/tickets/${r.id}`} className="admin-ticket-link">
            Open Ticket →
           </Link>
          </td>
         </tr>
        ))}

        {!filtered.length&&<tr>
         <td colSpan={8} className="small">No matching assigned tickets.</td>
        </tr>}
       </tbody>
      </table>
     </div>
    </section>
   </>}
  </main>
 );
}
