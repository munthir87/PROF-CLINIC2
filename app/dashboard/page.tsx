
'use client';

import {useEffect,useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {Lang,t} from '@/lib/i18n';

type Ticket={
 id:string;
 ticket_number:number;
 subject:string;
 category:string;
 description:string;
 priority:string;
 status:string;
 created_at:string;
 admin_note:string|null;
 office_location:string|null;
};

export default function Dashboard(){
 const [lang,setLang]=useState<Lang>('en');
 const [tickets,setTickets]=useState<Ticket[]>([]);
 const [user,setUser]=useState<any>(null);
 const [subject,setSubject]=useState('');
 const [category,setCategory]=useState('Hardware');
 const [description,setDescription]=useState('');
 const [officeLocation,setOfficeLocation]=useState('');
 const [priority,setPriority]=useState('Medium');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);

 const tr=(k:Parameters<typeof t>[1])=>t(lang,k);

 async function load(){
  const db=supabase();
  const {data:{user:u}}=await db.auth.getUser();

  if(!u){
   location.href='/login';
   return;
  }

  setUser(u);

  const {data:p}=await db
   .from('profiles')
   .select('preferred_language')
   .eq('id',u.id)
   .maybeSingle();

  const l=(p?.preferred_language||u.user_metadata?.preferred_language||'en') as Lang;
  setLang(l);

  const {data,error}=await db
   .from('tickets')
   .select('*')
   .eq('created_by',u.id)
   .order('created_at',{ascending:false});

  if(error)setNotice(error.message);
  else setTickets((data||[]) as Ticket[]);
 }

 useEffect(()=>{void load();},[]);

 async function createTicket(e:React.FormEvent){
  e.preventDefault();

  if(!officeLocation.trim()){
   setNotice(
    lang==='ar'
     ? 'يرجى إدخال موقع المكتب.'
     : 'Please enter your office location.'
   );
   return;
  }

  if(!user){
   setNotice('Please sign in again.');
   return;
  }

  setBusy(true);
  setNotice('');

  const db=supabase();

  const {error}=await db.from('tickets').insert({
   subject,
   category,
   description,
   priority,
   office_location:officeLocation.trim(),
   created_by:user.id
  });

  if(error){
   setNotice(error.message);
  }else{
   setNotice(tr('ticketCreated'));
   setSubject('');
   setDescription('');
   setOfficeLocation('');
   setPriority('Medium');
   await load();
  }

  setBusy(false);
 }

 async function logout(){
  await supabase().auth.signOut();
  location.href='/login';
 }

 return (
  <main className="shell" dir={lang==='ar'?'rtl':'ltr'}>
   <header className="topbar">
    <h1>{tr('dashboard')}</h1>
    <div className="inline">
     <Link href="/admin">{tr('itAdmin')}</Link>
     <button onClick={logout}>{tr('logout')}</button>
    </div>
   </header>

   {notice&&<p className="notice-bar">{notice}</p>}

   <div className="grid">
    <section className="panel">
     <h2>{tr('newTicket')}</h2>

     <form className="stack" onSubmit={createTicket}>
      <label>
       {tr('subject')}
       <input
        required
        maxLength={160}
        value={subject}
        onChange={e=>setSubject(e.target.value)}
       />
      </label>

      <label>
       {lang==='ar'?'موقع المكتب':'Office Location'} *
       <input
        required
        type="text"
        maxLength={200}
        value={officeLocation}
        onChange={e=>setOfficeLocation(e.target.value)}
        placeholder={
         lang==='ar'
          ? 'مثال: المبنى الرئيسي، الطابق الثاني، غرفة 205'
          : 'e.g. Main Building, Floor 2, Room 205'
        }
       />
      </label>

      <label>
       {tr('category')}
       <select value={category} onChange={e=>setCategory(e.target.value)}>
        {['Hardware','Software','Network','Email / Microsoft 365','Access / Account','Printer','Other'].map(x=><option key={x}>{x}</option>)}
       </select>
      </label>

      <label>
       {tr('priority')}
       <select value={priority} onChange={e=>setPriority(e.target.value)}>
        {['Low','Medium','High','Urgent'].map(x=><option key={x}>{x}</option>)}
       </select>
      </label>

      <label>
       {tr('description')}
       <textarea
        required
        minLength={10}
        value={description}
        onChange={e=>setDescription(e.target.value)}
       />
      </label>

      <button disabled={busy}>
       {busy
        ? (lang==='ar'?'جارٍ الإرسال...':'Submitting...')
        : tr('submit')}
      </button>
     </form>
    </section>

    <section className="panel">
     <h2>{tr('myTickets')}</h2>

     {tickets.length===0
      ? <p className="muted">{tr('noTickets')}</p>
      : tickets.map(x=>(
       <article className="ticket" key={x.id}>
        <div className="ticket-head">
         <strong>#{x.ticket_number} · {x.subject}</strong>
         <span className="pill">{x.status}</span>
        </div>

        <p className="small">
         {x.category} · {x.priority} · {new Date(x.created_at).toLocaleString(lang==='ar'?'ar':'en')}
        </p>

        <p>
         <strong>{lang==='ar'?'موقع المكتب:':'Office Location:'}</strong>
         {' '}{x.office_location||'—'}
        </p>

        <p>{x.description}</p>

        {x.admin_note&&(
         <p><strong>IT update:</strong> {x.admin_note}</p>
        )}
       </article>
      ))
     }
    </section>
   </div>
  </main>
 );
}
