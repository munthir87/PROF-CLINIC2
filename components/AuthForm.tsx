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

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{
   const db=supabase();const cleanEmail=email.trim().toLowerCase();
   if(mode==='register'){
    const cleanUsername=username.trim();
    if(cleanUsername.length<3)throw new Error('Username must contain at least 3 characters.');
    if(password.length<8)throw new Error('Password must contain at least 8 characters.');
    const {data,error}=await db.auth.signUp({email:cleanEmail,password,options:{data:{username:cleanUsername,preferred_language:lang}}});
    if(error)throw error;if(!data.user)throw new Error('Account creation did not complete. Please try again.');
    setNotice(data.session?'Account created successfully. You can now sign in.':'Account created. Please check your email for the confirmation link before signing in.');
    setUsername('');setEmail('');setPassword('');
   }else{
    const loginDb = supabase(rememberMe);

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
  }catch(error:unknown){const message=error instanceof Error?error.message:'Authentication failed. Please try again.';setNotice(message);console.error('Helpdesk authentication error:',error);}
  finally{setBusy(false);}
 }

 async function sendReset(){
  const cleanEmail=email.trim().toLowerCase();
  if(!cleanEmail){setNotice(lang==='ar'?'أدخل بريدك الإلكتروني أولاً.':'Enter your email address first, then select Forgot password.');return;}
  setBusy(true);setNotice('');
  try{
   const {error}=await supabase().auth.resetPasswordForEmail(cleanEmail,{redirectTo:`${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/reset-password`});
   if(error)throw error;
   setNotice(lang==='ar'?'إذا كان الحساب موجوداً، فستصلك رسالة تحتوي على رابط إعادة تعيين كلمة المرور.':'If an account exists for this email, a password reset link will be sent.');
  }catch(error:unknown){setNotice(error instanceof Error?error.message:'Could not request a password reset. Please try again.');}
  finally{setBusy(false);}
 }

 return <main className="auth-wrap" dir={lang==='ar'?'rtl':'ltr'}>
  <section className="panel auth-panel">
   <div className="brand">{tr('brand')}</div>
   <label>{tr('language')}<select value={lang} onChange={e=>setLang(e.target.value as Lang)}><option value="en">{tr('english')}</option><option value="ar">{tr('arabic')}</option></select></label>
   <h1>{mode==='login'?tr('login'):tr('register')}</h1>
   <form onSubmit={submit} className="stack">
    {mode==='register'&&<label>{tr('username')}<input required minLength={3} maxLength={40} value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username"/></label>}
    <label>{tr('email')}<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label>
    <label>{tr('password')}<input required type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'}/></label>
    {mode==='login'&&(
  <label className="remember-row">
    <input
      type="checkbox"
      checked={rememberMe}
      onChange={e=>setRememberMe(e.target.checked)}
    />
    Remember me
  </label>
)}
    {mode==='login'&&<div className="forgot-row"><button className="text-button" type="button" onClick={sendReset} disabled={busy}>{lang==='ar'?'نسيت كلمة المرور؟':'Forgot password?'}</button></div>}
    <button type="submit" disabled={busy}>{busy?'Please wait...':mode==='login'?tr('signIn'):tr('create')}</button>
   </form>
   {notice&&<p className="notice" role="status">{notice}</p>}
   <p className="muted">{mode==='login'?tr('signInHint'):''}</p>
   <p>{mode==='login'?<Link href="/register">{tr('register')}</Link>:<Link href="/login">{tr('login')}</Link>}</p>
  </section>
 </main>;
}
