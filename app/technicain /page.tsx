
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type Ticket = {
  id: string;
  ticket_number: number;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  first_response_at: string | null;
  resolved_at: string | null;
  profiles: {
    username: string;
    email: string;
  } | null;
};

export default function TechnicianDashboard() {
  const router = useRouter();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    setError('');

    try {
      const db = supabase();
      const { data: authData, error: authError } =
        await db.auth.getUser();

      if (authError || !authData.user) {
        router.replace('/login');
        return;
      }

      setEmail(authData.user.email || '');

      const { data: profile, error: profileError } = await db
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single();

      if (profileError || profile?.role !== 'technician') {
        router.replace('/dashboard');
        return;
      }

      const { data, error: ticketError } = await db
        .from('tickets')
        .select(`
          id,
          ticket_number,
          subject,
          category,
          priority,
          status,
          created_at,
          first_response_at,
          resolved_at,
          profiles!tickets_created_by_fkey (
            username,
            email
          )
        `)
        .eq('assigned_to', authData.user.id)
        .order('created_at', { ascending: false });

      if (ticketError) throw ticketError;

      setTickets((data || []) as unknown as Ticket[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load technician dashboard.'
      );
    } finally {
      setLoading(false);
    }
  }

  const openCount = tickets.filter(
    t => !['Resolved', 'Closed'].includes(t.status)
  ).length;

  const resolvedCount = tickets.filter(
    t => t.status === 'Resolved' || t.status === 'Closed'
  ).length;

  const respondedCount = tickets.filter(
    t => t.first_response_at !== null
  ).length;

  function duration(date: string | null) {
    if (!date) return 'Not yet';
    const minutes = Math.max(
      0,
      Math.floor((Date.now() - new Date(date).getTime()) / 60000)
    );

    if (minutes < 60) return `${minutes} min`;
    if (minutes < 1440)
      return `${Math.floor(minutes / 60)} hr`;
    return `${Math.floor(minutes / 1440)} days`;
  }

  if (loading) {
    return <main className="container"><p>Loading dashboard...</p></main>;
  }

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>IT Technician Dashboard</h1>
          <p className="small">{email}</p>
        </div>
        <div className="actions">
          <button onClick={loadDashboard}>Refresh</button>
          <button
            onClick={async () => {
              await supabase().auth.signOut();
              router.replace('/login');
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      {error && <p className="notice">{error}</p>}

      <section className="stats-grid">
        <div className="card">
          <h3>Assigned Tickets</h3>
          <h2>{tickets.length}</h2>
        </div>
        <div className="card">
          <h3>Pending Tickets</h3>
          <h2>{openCount}</h2>
        </div>
        <div className="card">
          <h3>Resolved / Closed</h3>
          <h2>{resolvedCount}</h2>
        </div>
        <div className="card">
          <h3>IT Responded</h3>
          <h2>{respondedCount}</h2>
        </div>
      </section>

      <section className="card">
        <h2>My Assigned Tickets</h2>

        {tickets.length === 0 ? (
          <p>No tickets assigned to you yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Employee</th>
                  <th>Subject</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>First Response</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map(ticket => (
                  <tr key={ticket.id}>
                    <td>#{ticket.ticket_number}</td>
                    <td>
                      {ticket.profiles?.username || 'Employee'}
                      <div className="small">
                        {ticket.profiles?.email || ''}
                      </div>
                    </td>
                    <td>{ticket.subject}</td>
                    <td>{ticket.priority}</td>
                    <td>{ticket.status}</td>
                    <td>
                      {ticket.first_response_at
                        ? duration(ticket.first_response_at) + ' ago'
                        : 'Awaiting response'}
                    </td>
                    <td>
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <Link href={`/technician/tickets/${ticket.id}`}>
                        View / Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

