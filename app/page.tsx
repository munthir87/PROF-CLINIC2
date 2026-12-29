import Link from 'next/link';
export default function Home(){return <main className="auth-wrap"><section className="panel auth-panel"><div className="brand">ProfClinic IT Helpdesk</div><h1>Employee support portal</h1><p>Submit and track IT support requests.</p><p><Link href="/login">Sign in</Link> · <Link href="/register">Create account</Link></p></section></main>}
