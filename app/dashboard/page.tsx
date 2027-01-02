'use client';

import {useEffect,useState} from 'react';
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
 const [loading,setLoading]=useState(true);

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
  else setTickets((data||[]) as Ticket[]);

  setLoading(false);
 }

 useEffect(()=>{void load();},[]);

 async function createTicket(e:React.FormEvent){
  e.preventDefault();

  if(!officeLocation.trim()){
   setNotice(ar?'يرجى إدخال موقع المكتب.':'Please enter your office location.');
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

 const openCount=tickets.filter(x=>x.status==='Open').length;
 const progressCount=tickets.filter(x=>x.status==='In Progress').length;
 const resolvedCount=tickets.filter(x=>['Resolved','Closed'].includes(x.status)).length;

 function statusLabel(status:string){
  if(ar){
   const labels:Record<string,string>={
    'Open':'مفتوحة',
    'In Progress':'قيد التنفيذ',
    'Waiting for User':'بانتظار الموظف',
    'Resolved':'تم الحل',
    'Closed':'مغلقة'
   };
   return labels[status]||status;
  }
  return status;
 }

 function statusClass(status:string){
  return status.toLowerCase().replaceAll(' ','-');
 }

 return (
  <main className="employee-portal" dir={ar?'rtl':'ltr'}>

   <header className="employee-header">
    <div className="employee-brand">
     <img src="/profclinic-logo.png" alt="ProfClinic" />
     <div>
      <strong>PROFCLINIC</strong>
      <span>{ar?'بوابة خدمات تقنية المعلومات':'IT SERVICE PORTAL'}</span>
     </div>
    </div>

    <button className="employee-logout" onClick={logout}>
     {ar?'تسجيل الخروج':'Sign Out'}
    </button>
   </header>

   <section className="employee-welcome">
    <div>
     <span className="employee-eyebrow">
      {ar?'بوابة دعم تقنية المعلومات':'EMPLOYEE IT SUPPORT'}
     </span>
     <h1>
      {ar?'مرحباً بك في بوابة الدعم':'Welcome to your IT Helpdesk'}
     </h1>
     <p>
      {ar
       ?'يمكنك إرسال طلب دعم ومتابعة حالة طلباتك بسهولة.'
       :'Submit support requests and keep track of your IT tickets in one place.'}
     </p>
    </div>
    <div className="employee-welcome-icon">✦</div>
   </section>

   <section className="employee-stats">
    <article className="employee-stat">
     <span className="employee-stat-icon">▤</span>
     <div>
      <span>{ar?'إجمالي الطلبات':'Total Tickets'}</span>
      <strong>{tickets.length}</strong>
     </div>
    </article>

    <article className="employee-stat">
     <span className="employee-stat-icon open-icon">○</span>
     <div>
      <span>{ar?'مفتوحة':'Open'}</span>
      <strong>{openCount}</strong>
     </div>
    </article>

    <article className="employee-stat">
     <span className="employee-stat-icon progress-icon">◷</span>
     <div>
      <span>{ar?'قيد التنفيذ':'In Progress'}</span>
      <strong>{progressCount}</strong>
     </div>
    </article>

    <article className="employee-stat">
     <span className="employee-stat-icon resolved-icon">✓</span>
     <div>
      <span>{ar?'تم الحل':'Resolved'}</span>
      <strong>{resolvedCount}</strong>
     </div>
    </article>
   </section>

   {notice&&(
    <div className="employee-notice">{notice}</div>
   )}

   <div className="employee-content">

    <section className="employee-card employee-form-card">
     <div className="employee-section-heading">
      <div>
       <span className="employee-eyebrow">
        {ar?'نحن هنا لمساعدتك':'WE ARE HERE TO HELP'}
       </span>
       <h2>{ar?'إنشاء طلب دعم جديد':tr('newTicket')}</h2>
       <p>
        {ar
         ?'أدخل تفاصيل المشكلة وسيتولى فريق تقنية المعلومات متابعة طلبك.'
         :'Tell us what you need help with and our IT team will assist you.'}
       </p>
      </div>
      <span className="employee-heading-icon">＋</span>
     </div>

     <form className="employee-form" onSubmit={createTicket}>

      <label>
       {tr('subject')}
       <input
        required
        maxLength={160}
        value={subject}
        onChange={e=>setSubject(e.target.value)}
        placeholder={ar?'اكتب عنوان الطلب':'Briefly describe your issue'}
       />
      </label>

      <label>
       {ar?'موقع المكتب':'Office Location'} *
       <input
        required
        type="text"
        maxLength={200}
        value={officeLocation}
        onChange={e=>setOfficeLocation(e.target.value)}
        placeholder={
         ar
          ?'مثال: المبنى الرئيسي، الطابق الثاني، غرفة 205'
          :'e.g. Main Building, Floor 2, Room 205'
        }
       />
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
        rows={5}
        value={description}
        onChange={e=>setDescription(e.target.value)}
        placeholder={ar?'اشرح المشكلة بالتفصيل...':'Please provide details about the issue...'}
       />
      </label>

      <button className="employee-submit" disabled={busy}>
       {busy
        ?(ar?'جارٍ الإرسال...':'Submitting...')
        :(ar?'إرسال طلب الدعم':'Submit Support Request')}
       <span>→</span>
      </button>
     </form>
    </section>

    <section className="employee-card employee-tickets-card">
     <div className="employee-section-heading">
      <div>
       <span className="employee-eyebrow">
        {ar?'متابعة الطلبات':'REQUEST TRACKING'}
       </span>
       <h2>{tr('myTickets')}</h2>
       <p>
        {ar?'تابع آخر تحديثات طلبات الدعم الخاصة بك.':'View the latest updates on your support requests.'}
       </p>
      </div>
      <span className="employee-heading-icon">▤</span>
     </div>

     {loading?(
      <div className="employee-empty">
       {ar?'جارٍ تحميل الطلبات...':'Loading your tickets...'}
      </div>
     ):tickets.length===0?(
      <div className="employee-empty">
       <span>▤</span>
       <strong>{tr('noTickets')}</strong>
       <p>{ar?'ستظهر طلبات الدعم التي ترسلها هنا.':'Your submitted support requests will appear here.'}</p>
      </div>
     ):(
      <div className="employee-ticket-list">
       {tickets.map(x=>(
        <article className="employee-ticket" key={x.id}>
         <div className="employee-ticket-top">
          <strong>#{x.ticket_number}</strong>
          <span className={`employee-status ${statusClass(x.status)}`}>
           {statusLabel(x.status)}
          </span>
         </div>

         <h3>{x.subject}</h3>

         <div className="employee-ticket-meta">
          <span>{x.category}</span>
          <span>{ar?'الأولوية':'Priority'}: {x.priority}</span>
         </div>

         <p className="employee-ticket-date">
          {new Date(x.created_at).toLocaleString(ar?'ar':'en')}
         </p>

         <div className="employee-ticket-location">
          <strong>{ar?'موقع المكتب:':'Office Location:'}</strong>
          {' '}{x.office_location||'—'}
         </div>

         <p className="employee-ticket-description">{x.description}</p>

         {x.admin_note&&(
          <div className="employee-it-update">
           <strong>{ar?'تحديث فريق تقنية المعلومات':'IT Team Update'}</strong>
           <p>{x.admin_note}</p>
          </div>
         )}
        </article>
       ))}
      </div>
     )}
    </section>

   </div>

   <footer className="employee-footer">
    <span>PROFCLINIC</span>
    <span>{ar?'بوابة دعم الموظفين':'Employee IT Support Portal'}</span>
   </footer>

  </main>
 );
}
