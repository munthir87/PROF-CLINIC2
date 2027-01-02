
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
 office_location:string|null;
 priority:string;
 status:string;
 admin_note:string|null;
 assigned_to:string|null;
 created_at:string;
 profiles:{username:string;email:string}|null
};

type AdminUser={
 id:string;
 username:string;
 email:string;
 role:string;
 created_at:string;
 last_sign_in_at:string|null
};

type Technician={
 id:string;
 username:string;
 email:string
};

export default function Admin(){
 const [lang,setLang]=useState<Lang>('en');
 const [rows,setRows]=useState<Row[]>([]);
 const [notice,setNotice]=useState('Loading…');
 const [allowed,setAllowed]=useState(false);
 const [search,setSearch]=useState('');
 const [statusFilter,setStatusFilter]=useState('All');
 const [priorityFilter,setPriorityFilter]=useState('All');
 const [users,setUsers]=useState<AdminUser[]>([]);
 const [technicians,setTechnicians]=useState<Technician[]>([]);
 const [currentUserId,setCurrentUserId]=useState('');
 const [userSearch,setUserSearch]=useState('');
 const [selectedUser,setSelectedUser]=useState<AdminUser|null>(null);
 const [newPassword,setNewPassword]=useState('');
 const [confirmPassword,setConfirmPassword]=useState('');
 const [resetting,setResetting]=useState(false);
 const [resetError,setResetError]=useState('');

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

  if(p?.role!=='admin'){
   setNotice(tr('accessDenied'));
   return;
  }

  setAllowed(true);
  setCurrentUserId(user.id);

  await loadUsers(user.id);

  const {data:techData,error:techError}=await db
   .from('profiles')
   .select('id,username,email')
   .eq('role','technician')
   .order('username');

  if(techError){
   setNotice('Could not load technicians: '+techError.message);
  }else{
   setTechnicians((techData||[]) as Technician[]);
  }

  const {data,error}=await db
   .from('tickets')
   .select('*,profiles!tickets_created_by_fkey(username,email)')
   .order('created_at',{ascending:false});

  if(error){
   setNotice(error.message);
  }else{
   setRows((data||[]) as Row[]);
   setNotice('');
  }
 }

 useEffect(()=>{void load()},[]);

 async function adminRequest(
  method:'GET'|'DELETE'|'PATCH',
  body?:{userId:string;newPassword?:string}
 ){
  const {data:{session},error:sessionError}=await supabase().auth.getSession();

  if(!session)throw new Error('Your session has expired. Please sign in again.');
  if(sessionError)throw sessionError;

  const response=await fetch('/api/admin/users',{
   method,
   headers:{
    Authorization:`Bearer ${session.access_token}`,
    'Content-Type':'application/json'
   },
   body:body?JSON.stringify(body):undefined
  });

  const result=await response.json();

  if(!response.ok)throw new Error(result.error||'Administrator request failed.');

  return result;
 }

 async function loadUsers(fallbackId?:string){
  try{
   const result=await adminRequest('GET');
   setUsers(result.users||[]);

   if(result.currentUserId)setCurrentUserId(result.currentUserId);
   else if(fallbackId)setCurrentUserId(fallbackId);
  }catch(error){
   setNotice(error instanceof Error?error.message:'Could not load users.');
  }
 }

 async function assignTechnician(ticket:Row,technicianId:string){
  const {error}=await supabase()
   .from('tickets')
   .update({assigned_to:technicianId||null})
   .eq('id',ticket.id);

  if(error){
   setNotice('Assignment failed: '+error.message);
  }else{
   setNotice(
    technicianId
     ? `Technician assigned to ticket #${ticket.ticket_number}.`
     : `Technician removed from ticket #${ticket.ticket_number}.`
   );
   await load();
  }
 }

 async function deleteTicket(r:Row){
  if(!window.confirm(`Permanently delete ticket #${r.ticket_number}? This cannot be undone.`))return;

  const {error}=await supabase().from('tickets').delete().eq('id',r.id);

  if(error)setNotice(error.message);
  else{
   setNotice(`Ticket #${r.ticket_number} deleted.`);
   await load();
  }
 }

 async function deleteUser(u:AdminUser){
  if(!window.confirm(`Permanently delete ${u.username} (${u.email}) and ALL tickets created by this user? This cannot be undone.`))return;

  try{
   await adminRequest('DELETE',{userId:u.id});
   setNotice(`User ${u.email} and their tickets were deleted.`);
   await loadUsers();
   await load();
  }catch(error){
   setNotice(error instanceof Error?error.message:'Could not delete user.');
  }
 }

 async function resetEmployeePassword(){
  if(!selectedUser)return;

  setResetError('');

  if(newPassword.length<8){
   setResetError('Password must be at least 8 characters.');
   return;
  }

  if(newPassword!==confirmPassword){
   setResetError('Passwords do not match.');
   return;
  }

  if(!window.confirm(`Reset the password for ${selectedUser.email}?`))return;

  try{
   setResetting(true);

   await adminRequest('PATCH',{
    userId:selectedUser.id,
    newPassword
   });

   setNotice(`Password successfully reset for ${selectedUser.email}.`);
   setSelectedUser(null);
   setNewPassword('');
   setConfirmPassword('');
   setResetError('');
  }catch(error){
   setResetError(error instanceof Error?error.message:'Could not reset password.');
  }finally{
   setResetting(false);
  }
 }

 async function update(id:string,form:HTMLFormElement){
  const fd=new FormData(form);

  const {error}=await supabase()
   .from('tickets')
   .update({
    status:String(fd.get('status')),
    priority:String(fd.get('priority')),
    admin_note:String(fd.get('admin_note')||'')
   })
   .eq('id',id);

  if(error)setNotice(error.message);
  else{
   setNotice(tr('updated'));
   await load();
  }
 }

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
   r.profiles?.username,
   r.profiles?.email
  ].join(' ').toLowerCase().includes(term);

  return matches&&
   (statusFilter==='All'||r.status===statusFilter)&&
   (priorityFilter==='All'||r.priority===priorityFilter);
 }),[rows,search,statusFilter,priorityFilter]);

 return <main className="shell" dir={lang==='ar'?'rtl':'ltr'}>
  <header className="topbar">
   <div>
    <h1>{tr('itAdmin')}</h1>
    <p className="small">{tr('allTickets')} · {filtered.length} / {rows.length}</p>
   </div>
   <div className="inline">
    <Link href="/dashboard">{tr('back')}</Link>
    <button onClick={logout}>{tr('logout')}</button>
   </div>
  </header>

  {notice&&<p className="notice-bar" role="status">{notice}</p>}

  {allowed&&<section className="panel admin-list">
   <h2>{tr('allTickets')}</h2>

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
    <table className="admin-table">
     <thead>
      <tr>
       <th>Ticket</th>
       <th>Employee</th>
       <th>Issue</th>
       <th>Priority</th>
       <th>Status / Update</th>
       <th>Assigned Technician</th>
       <th>Created</th>
       <th>Actions</th>
      </tr>
     </thead>

     <tbody>
      {filtered.map(r=><tr key={r.id}>
       <td>
        <Link href={`/admin/tickets/${r.id}`}>
         <strong>#{r.ticket_number}</strong>
         <div className="small">{r.category}</div>
         <span className="small">View / Manage →</span>
        </Link>
       </td>

       <td>
        {r.profiles?.username||'Employee'}
        <div className="small">{r.profiles?.email||'—'}</div>
       </td>

       <td>
 <strong>{r.subject}</strong>

 <div className="small issue-description">
  {r.description}
 </div>

 <div className="small" style={{
  marginTop:'8px',
  padding:'7px',
  background:'#edf5f7',
  borderRadius:'6px',
  color:'#24566a'
 }}>
  <strong>Office Location:</strong>{' '}
  {r.office_location||'Not provided'}
 </div>
</td>

       <td><span className="pill">{r.priority}</span></td>

       <td>
        <form
         className="stack row-update"
         onSubmit={e=>{
          e.preventDefault();
          void update(r.id,e.currentTarget);
         }}
        >
         <select name="status" defaultValue={r.status} aria-label={`Status for ticket ${r.ticket_number}`}>
          {['Open','In Progress','Waiting for User','Resolved','Closed'].map(s=><option key={s}>{s}</option>)}
         </select>

         <select name="priority" defaultValue={r.priority} aria-label={`Priority for ticket ${r.ticket_number}`}>
          {['Low','Medium','High','Urgent'].map(s=><option key={s}>{s}</option>)}
         </select>

         <textarea
          name="admin_note"
          defaultValue={r.admin_note||''}
          placeholder="IT notes / response"
          aria-label={`IT notes for ticket ${r.ticket_number}`}
         />

         <button type="submit">{tr('save')}</button>
        </form>
       </td>

       <td>
        <select
         aria-label={`Assign technician to ticket ${r.ticket_number}`}
         value={r.assigned_to||''}
         onChange={e=>void assignTechnician(r,e.target.value)}
        >
         <option value="">Unassigned</option>
         {technicians.map(tech=>
          <option key={tech.id} value={tech.id}>
           {tech.username} ({tech.email})
          </option>
         )}
        </select>
       </td>

       <td>{new Date(r.created_at).toLocaleString(lang==='ar'?'ar-SA':'en-GB')}</td>

       <td>
        <button
         type="button"
         className="danger-button"
         onClick={()=>void deleteTicket(r)}
        >
         Delete ticket
        </button>
       </td>
      </tr>)}

      {!filtered.length&&<tr><td colSpan={8} className="small">No matching tickets.</td></tr>}
     </tbody>
    </table>
   </div>
  </section>}

  {allowed&&<section className="panel admin-list">
   <h2>User management</h2>
   <p className="small">Send password reset emails or permanently remove employee accounts. Deleting a user also deletes all tickets they created.</p>

   <input
    aria-label="Search users"
    placeholder="Search users by name or email…"
    value={userSearch}
    onChange={e=>setUserSearch(e.target.value)}
   />

   <div className="admin-table-wrap">
    <table className="admin-table">
     <thead>
      <tr>
       <th>Employee</th>
       <th>Role</th>
       <th>Created</th>
       <th>Last sign in</th>
       <th>Actions</th>
      </tr>
     </thead>

     <tbody>
      {users.filter(u=>`${u.username} ${u.email}`.toLowerCase().includes(userSearch.toLowerCase())).map(u=><tr key={u.id}>
       <td>
        <strong>{u.username}</strong>
        <div className="small">{u.email}</div>
       </td>
       <td>{u.role}</td>
       <td>{new Date(u.created_at).toLocaleDateString()}</td>
       <td>{u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString():'Never'}</td>
       <td>
        <div className="inline">
         <button
          type="button"
          onClick={()=>{
           setSelectedUser(u);
           setNewPassword('');
           setConfirmPassword('');
           setNotice('');
          }}
         >
          Reset password
         </button>

         <button
          type="button"
          className="danger-button"
          disabled={u.id===currentUserId}
          onClick={()=>void deleteUser(u)}
         >
          Delete user
         </button>
        </div>
       </td>
      </tr>)}

      {!users.length&&<tr><td colSpan={5} className="small">No users found.</td></tr>}
     </tbody>
    </table>
   </div>
  </section>}

  {selectedUser&&<div className="modal-overlay">
   <section className="panel password-modal">
    <h2>Reset employee password</h2>

    {resetError&&<p role="alert" style={{color:'red'}}>{resetError}</p>}

    <p className="small">
     Employee: <strong>{selectedUser.username}</strong><br/>
     Email: {selectedUser.email}
    </p>

    <form onSubmit={e=>{
     e.preventDefault();
     void resetEmployeePassword();
    }}>
     <label htmlFor="new-password">New password</label>
     <input
      id="new-password"
      type="password"
      autoComplete="new-password"
      minLength={8}
      required
      value={newPassword}
      onChange={e=>setNewPassword(e.target.value)}
      placeholder="Enter new password"
     />

     <label htmlFor="confirm-password">Confirm new password</label>
     <input
      id="confirm-password"
      type="password"
      autoComplete="new-password"
      minLength={8}
      required
      value={confirmPassword}
      onChange={e=>setConfirmPassword(e.target.value)}
      placeholder="Confirm new password"
     />

     <div className="inline">
      <button type="submit" disabled={resetting}>
       {resetting?'Resetting...':'Save new password'}
      </button>

      <button
       type="button"
       disabled={resetting}
       onClick={()=>{
        setSelectedUser(null);
        setNewPassword('');
        setConfirmPassword('');
       }}
      >
       Cancel
      </button>
     </div>
    </form>
   </section>
  </div>}
 </main>;
}
