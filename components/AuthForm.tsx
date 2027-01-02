
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { Lang, t } from '@/lib/i18n';

export default function AuthForm({mode}:{mode:'login'|'register'}) {
 const [lang,setLang]=useState<Lang>('en');
 const [username,setUsername]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [rememberMe,setRememberMe]=useState(true);
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);

 const tr=(key:Parameters<typeof t>[1])=>t(lang,key);
 const ar=lang==='ar';

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  setBusy(true);
  setNotice('');

  try{
   const db=supabase();
   const cleanEmail=email.trim().toLowerCase();

   if(mode==='register'){
    const cleanUsername=username.trim();
    if(cleanUsername.length<3)throw new Error('Username must contain at least 3 characters.');
    if(password.length<8)throw new Error('Password must contain at least 8 characters.');

    const {data,error}=await db.auth.signUp({
     email:cleanEmail,
     password,
     options:{data:{username:cleanUsername,preferred_language:lang}}
    });

    if(error)throw error;
    if(!data.user)throw new Error('Account creation did not complete. Please try again.');

    setNotice(data.session?'Account created successfully. You can now sign in.':'Account created. Please check your email for the confirmation link before signing in.');
    setUsername('');
    setEmail('');
    setPassword('');
   }else{
    const loginDb=supabase(rememberMe);
    const {data,error}=await loginDb.auth.signInWithPassword({
     email:cleanEmail,
     password
    });

    if(error)throw error;

    const {data:profile,error:profileError}=await loginDb
     .from('profiles')
     .select('role')
     .eq('id',data.user.id)
     .single();

    if(profileError)throw new Error('Could not verify your account role: '+profileError.message);

    if(profile.role==='admin'){
     window.location.href='/admin';
    }else if(profile.role==='technician'){
     window.location.href='/technician';
    }else{
     window.location.href='/dashboard';
    }
    return;
   }
  }catch(error:unknown){
   const message=error instanceof Error?error.message:'Authentication failed. Please try again.';
   setNotice(message);
   console.error('Helpdesk authentication error:',error);
  }finally{
   setBusy(false);
  }
 }

 async function sendReset(){
  const cleanEmail=email.trim().toLowerCase();

  if(!cleanEmail){
   setNotice(ar?'أدخل بريدك الإلكتروني أولاً.':'Enter your email address first, then select Forgot password.');
   return;
  }

  setBusy(true);
  setNotice('');

  try{
   const {error}=await supabase().auth.resetPasswordForEmail(cleanEmail,{
    redirectTo:`${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/reset-password`
   });

   if(error)throw error;

   setNotice(ar?'إذا كان الحساب موجوداً، فستصلك رسالة تحتوي على رابط إعادة تعيين كلمة المرور.':'If an account exists for this email, a password reset link will be sent.');
  }catch(error:unknown){
   setNotice(error instanceof Error?error.message:'Could not request a password reset. Please try again.');
  }finally{
   setBusy(false);
  }
 }

 return (
  <main className="auth-wrap premium-auth" dir={ar?'rtl':'ltr'}>
   <div className="auth-layout">

    <section className="auth-visual">
     <div className="visual-brand">
  <img
    src="/profclinic-logo.png"
    alt="ProfClinic"
    className="official-logo"
  />
</div>

     <div className="visual-content">
      <span className="visual-tag">
       {ar?'بوابة الدعم التقني':'IT SUPPORT PORTAL'}
      </span>

      <h1>
       {ar?'دعم تقني موثوق.':'Technology support.'}
       <br/>
       {ar?'في كل خطوة.':'Every step of the way.'}
      </h1>

      <p>
       {ar
        ?'منصة الدعم التقني لموظفي بروف كلينك. نحن هنا لمساعدتك على مواصلة العمل.'
        :'Your central place for IT assistance, service requests and technical support.'}
      </p>

      <div className="visual-decoration">
       <div className="decoration-ring ring-one"></div>
       <div className="decoration-ring ring-two"></div>
       <div className="decoration-center">+</div>
      </div>
     </div>

     <div className="visual-footer">
      <span>PROFCLINIC IT HELPDESK</span>
      <span>{ar?'بوابة الموظفين':'EMPLOYEE PORTAL'}</span>
     </div>
    </section>

    <section className="auth-form-side">
     <div className="auth-form-top">
      <span className="mobile-brand">
       <span className="brand-symbol">+</span> PROFCLINIC
      </span>

      <label className="language-control">
       <span>{tr('language')}</span>
       <select value={lang} onChange={e=>setLang(e.target.value as Lang)}>
        <option value="en">English</option>
        <option value="ar">العربية</option>
       </select>
      </label>
     </div>

     <div className="auth-form-content">
      <div className="form-eyebrow">
       {ar?'مرحباً بك':'WELCOME TO PROFCLINIC'}
      </div>

      <h2>{mode==='login'?tr('login'):tr('register')}</h2>

      <p className="form-description">
       {mode==='login'
        ?(ar?'سجّل الدخول للوصول إلى خدمات الدعم التقني.':'Sign in to access your IT support portal.')
        :(ar?'أنشئ حسابك للوصول إلى خدمات الدعم التقني.':'Create your account to access IT support.')}
      </p>

      <form onSubmit={submit} className="premium-form">
       {mode==='register'&&(
        <label>
         {tr('username')}
         <input
          required
          minLength={3}
          maxLength={40}
          value={username}
          onChange={e=>setUsername(e.target.value)}
          autoComplete="username"
          placeholder={ar?'أدخل اسم المستخدم':'Enter your username'}
         />
        </label>
       )}

       <label>
        {tr('email')}
        <input
         required
         type="email"
         value={email}
         onChange={e=>setEmail(e.target.value)}
         autoComplete="email"
         placeholder="name@profclinic.sa"
        />
       </label>

       <label>
        {tr('password')}
        <input
         required
         type="password"
         minLength={8}
         value={password}
         onChange={e=>setPassword(e.target.value)}
         autoComplete={mode==='login'?'current-password':'new-password'}
         placeholder={ar?'أدخل كلمة المرور':'Enter your password'}
        />
       </label>

       {mode==='login'&&(
        <div className="premium-options">
         <label className="remember-row">
          <input
           type="checkbox"
           checked={rememberMe}
           onChange={e=>setRememberMe(e.target.checked)}
          />
          {ar?'تذكرني':'Remember me'}
         </label>

         <button className="text-button" type="button" onClick={sendReset} disabled={busy}>
          {ar?'نسيت كلمة المرور؟':'Forgot password?'}
         </button>
        </div>
       )}

       <button className="premium-submit" type="submit" disabled={busy}>
        {busy
         ?(ar?'يرجى الانتظار...':'Please wait...')
         :mode==='login'
          ?(ar?'تسجيل الدخول':'Sign in')
          :(ar?'إنشاء الحساب':'Create account')}
        <span>→</span>
       </button>
      </form>

      {notice&&<p className="notice premium-notice" role="status">{notice}</p>}

      <p className="auth-switch">
       {mode==='login'
        ?(ar?'ليس لديك حساب؟ ':'Don’t have an account? ')
        :(ar?'لديك حساب بالفعل؟ ':'Already have an account? ')}
       <Link href={mode==='login'?'/register':'/login'}>
        {mode==='login'?tr('register'):tr('login')}
       </Link>
      </p>
     </div>

     <div className="auth-bottom">
      © {new Date().getFullYear()} ProfClinic · IT Helpdesk
     </div>
    </section>

   </div>
  </main>
 );
}
