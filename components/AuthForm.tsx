'use client';
import {useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';
import {Lang,t} from '@/lib/i18n';
export default function AuthForm({mode}:{mode:'login'|'register'}){
 const [lang,setLang]=useState<Lang>('en'); const [username,setUsername]=useState(''); const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [notice,setNotice]=useState(''); const [busy,setBusy]=useState(false); const tr=(k:Parameters<typeof t>[1])=>t(lang,k);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setNotice('');const db=supabase();
  if(mode==='register'){
   const {error}=await db.auth.signUp({email,password,options:{data:{username,preferred_language:lang}}});
   if(error)setNotice(error.message);else setNotice(tr('created'));
  }else{const {error}=await db.auth.signInWithPassword({email,password});if(error)setNotice(error.message);else window.location.href='/dashboard';}
  setBusy(false);
 }
 return <main className="auth-wrap" dir={lang==='ar'?'rtl':'ltr'}><section className="panel auth-panel"><div className="brand">{tr('brand')}</div><label>{tr('language')}<select value={lang} onChange={e=>setLang(e.target.value as Lang)}><option value="en">{tr('english')}</option><option value="ar">{tr('arabic')}</option></select></label><h1>{mode==='login'?tr('login'):tr('register')}</h1><form onSubmit={submit} className="stack">{mode==='register'&&<label>{tr('username')}<input required minLength={3} maxLength={40} value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username"/></label>}<label>{tr('email')}<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email"/></label><label>{tr('password')}<input required type="password" minLength={8} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'}/></label><button disabled={busy}>{busy?'…':mode==='login'?tr('signIn'):tr('create')}</button></form>{notice&&<p className="notice">{notice}</p>}<p className="muted">{mode==='login'?tr('signInHint'):''}</p><p>{mode==='login'?<Link href="/register">{tr('register')}</Link>:<Link href="/login">{tr('login')}</Link>}</p></section></main>
}
