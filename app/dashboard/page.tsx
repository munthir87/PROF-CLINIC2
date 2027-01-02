
'use client';

import {useEffect,useState} from 'react';
import {supabase} from '@/lib/supabase';
import {Lang,t} from '@/lib/i18n';
import {
  Plus,
  Ticket,
  Clock,
  CheckCircle2,
  LogOut,
  MapPin,
  Headset,
  ArrowUpRight
} from 'lucide-react';

type TicketRow={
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
 const [tickets,setTickets]=useState<TicketRow[]>([]);
 const [user,setUser]=useState<any>(null);
 const [subject,setSubject]=useState('');
 const [category,setCategory]=useState('Hardware');
 const [description,setDescription]=useState('');
 const [officeLocation,setOfficeLocation]=useState('');
 const [priority,setPriority]=useState('Medium');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);

 const ar=lang==='ar';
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
  else setTickets((data||[]) as TicketRow[]);
 }

 useEffect(()=>{void load();},[]);

 async function createTicket(e:React.FormEvent){
  e.preventDefault();

  if(!officeLocation.trim()){
   setNotice(ar?'يرجى إدخال موقع المكتب.':'Please enter your office location.');
   return;
  }

  if(!user){
   setNotice(ar?'يرجى تسجيل الدخول مرة أخرى.':'Please sign in again.');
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

 const openCount=tickets.filter(x=>!['Resolved','Closed'].includes(x.status)).length;
 const resolvedCount=tickets.filter(x=>['Resolved','Closed'].includes(x.status)).length;
 const displayName=user?.user_metadata?.username||user?.email?.split('@')[0]||'Employee';

 return (
  <main className="employee-portal" dir={ar?'rtl':'ltr'}>
   <header className="employee-header">
    <div className="employee-brand">
     <img src="/profclinic-logo.png" alt="ProfClinic" />
     <span>{ar?'بوابة خدمات تقنية المعلومات':'IT SERVICE PORTAL'}</span>
    </div>

    <button className="employee-logout" onClick={logout}>
     <LogOut size={17}/>
     {tr('logout')}
    </button>
   </header>

   <div className="employee-content">
    <section className="employee-welcome">
     <div>
      <span className="employee-eyebrow">
       {ar?'بوابة دعم تقنية المعلومات':'PROFCLINIC · IT SUPPORT'}
      </span>
      <h1>
       {ar?`مرحباً، ${displayName}`:`Welcome back, ${displayName}`}
      </h1>
      <p>
       {ar
        ?'نحن هنا لمساعدتك. يمكنك إرسال طلب دعم ومتابعة حالة طلباتك من هنا.'
        :'How can we help today? Submit a support request and follow its progress right here.'}
      </p>
     </div>
     <div className="employee-welcome-icon">
      <Headset size={54} strokeWidth={1.4}/>
     </div>
    </section>

    {notice&&<div className="employee-notice">{notice}</div>}

    <section className="employee-stats">
     <article className="employee-stat">
      <div className="employee-stat-icon blue"><Ticket size={21}/></div>
      <div>
       <span>{ar?'إجمالي الطلبات':'Total tickets'}</span>
       <strong>{tickets.length}</strong>
      </div>
     </article>

     <article className="employee-stat">
      <div className="employee-stat-icon orange"><Clock size={21}/></div>
      <div>
       <span>{ar?'طلبات قيد المتابعة':'Active tickets'}</span>
       <strong>{openCount}</strong>
      </div>
     </article>

     <article className="employee-stat">
      <div className="employee-stat-icon green"><CheckCircle2 size={21}/></div>
      <div>
       <span>{ar?'طلبات مكتملة':'Completed tickets'}</span>
       <strong>{resolvedCount}</strong>
      </div>
     </article>
    </section>

    <div className="employee-main-grid">
     <section className="employee-card employee-form-card">
      <div className="employee-section-heading">
       <div className="employee-heading-icon"><Plus size={20}/></div>
       <div>
        <h2>{tr('newTicket')}</h2>
        <p>{ar?'أخبرنا كيف يمكننا مساعدتك':'Tell us what you need help with.'}</p>
       </div>
      </div>

      <form className="employee-form" onSubmit={createTicket}>
       <label>
        {tr('subject')}
        <input
         required
         maxLength={160}
         value={subject}
         onChange={e=>setSubject(e.target.value)}
         placeholder={ar?'اكتب عنواناً مختصراً للطلب':'Briefly describe your issue'}
        />
       </label>

       <label>
        {ar?'موقع المكتب':'Office Location'} *
        <div className="employee-input-icon">
         <MapPin size={17}/>
         <input
          required
          type="text"
          maxLength={200}
          value={officeLocation}
          onChange={e=>setOfficeLocation(e.target.value)}
          placeholder={ar?'مثال: المبنى الرئيسي، الطابق الثاني، غرفة 205':'e.g. Main Building, Floor 2, Room 205'}
         />
        </div>
       </label>

       <div className="employee-form-row">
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
       </div>

       <label>
        {tr('description')}
        <textarea
         required
         minLength={10}
         value={description}
         onChange={e=>setDescription(e.target.value)}
         placeholder={ar?'يرجى توضيح المشكلة بالتفصيل...':'Please provide details about the issue...'}
        />
       </label>

       <button className="employee-submit" disabled={busy}>
        {busy
         ? (ar?'جارٍ الإرسال...':'Submitting...')
         : <>{tr('submit')} <ArrowUpRight size={18}/></>}
       </button>
      </form>
     </section>

     <section className="employee-card employee-tickets-card">
      <div className="employee-section-heading">
       <div className="employee-heading-icon"><Ticket size={20}/></div>
       <div>
        <h2>{tr('myTickets')}</h2>
        <p>{ar?'تابع آخر مستجدات طلباتك':'Track your support requests.'}</p>
       </div>
       <span className="employee-ticket-count">{tickets.length}</span>
      </div>

      <div className="employee-ticket-list">
       {tickets.length===0
        ? <div className="employee-empty">
           <Ticket size={35}/>
           <strong>{tr('noTickets')}</strong>
           <span>{ar?'ستظهر طلبات الدعم التي ترسلها هنا':'Your submitted requests will appear here.'}</span>
          </div>
        : tickets.map(x=>(
         <article className="employee-ticket" key={x.id}>
          <div className="employee-ticket-top">
           <span className="employee-ticket-number">#{x.ticket_number}</span>
           <span className={`employee-status ${x.status.toLowerCase().replaceAll(' ','-')}`}>
            {x.status}
           </span>
          </div>

          <h3>{x.subject}</h3>
          <p className="employee-ticket-meta">
           {x.category} <span>·</span> {x.priority}
          </p>

          <p className="employee-ticket-location">
           <MapPin size={14}/> {x.office_location||'—'}
          </p>

          <p className="employee-ticket-description">{x.description}</p>

          {x.admin_note&&(
           <div className="employee-it-update">
            <strong>{ar?'تحديث تقنية المعلومات':'IT update'}</strong>
            <p>{x.admin_note}</p>
           </div>
          )}

          <div className="employee-ticket-date">
           {new Date(x.created_at).toLocaleString(ar?'ar':'en')}
          </div>
         </article>
        ))
       }
      </div>
     </section>
    </div>

    <footer className="employee-footer">
     <span>© ProfClinic</span>
     <span>{ar?'خدمات تقنية المعلومات':'IT Support Services'}</span>
    </footer>
   </div>
  </main>
 );
}
