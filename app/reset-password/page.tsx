'use client';
import {useState} from 'react';
import Link from 'next/link';
import {supabase} from '@/lib/supabase';

export default function ResetPassword(){
 const [password,setPassword]=useState('');
 const [confirm,setConfirm]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(password.length<8){setNotice('Password must contain at least 8 characters.');return;}
  if(password!==confirm){setNotice('Passwords do not match.');return;}
  setBusy(true);setNotice('');
  try{
   const {data:{session},error:sessionError}=await supabase().auth.getSession();
   if(sessionError)throw sessionError;
   if(!session){throw new Error('This reset link is invalid or has expired. Request a new password reset email.');}
   const {error}=await supabase().auth.updateUser({password});
   if(error)throw error;
   setNotice('Password updated successfully. You can now sign in with your new password.');
   setPassword('');setConfirm('');
   await supabase().auth.signOut();
  }catch(error:unknown){setNotice(error instanceof Error?error.message:'Could not update password. Please request a new reset link.');}
  finally{setBusy(false);}
 }
 return <main className="auth-wrap"><section className="panel auth-panel">
  <div className="brand">ProfClinic IT Helpdesk</div><h1>Set a new password</h1>
  <form className="stack" onSubmit={submit}>
   <label>New password<input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <label>Confirm new password<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
   <button disabled={busy}>{busy?'Please wait…':'Update password'}</button>
  </form>
  {notice&&<p className="notice" role="status">{notice}</p>}
  <p><Link href="/login">Return to sign in</Link></p>
 </section></main>;
}
