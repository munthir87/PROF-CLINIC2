
'use client';

import { useCallback, useEffect, useState } from 'react';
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
  updated_at: string;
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

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');

    const db = supabase();
    const { data: authData, error: authError } = await db.auth.getUser();

    if (authError || !authData.user) {
      router.replace('/');
      return;
    }

    const { data: profile, error: profileError } = await db
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .single();

    if (profileError || profile?.role !== 'technician') {
      router.replace('/');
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
        updated_at,
        first_response_at,
        resolved_at,
        profiles!tickets_created_by_fkey(username,email)
      `)
      .eq('assigned_to', authData.user.id)
      .order('created_at', { ascending: false });

    if (ticketError) {
      setError(ticketError.message);
    } else {
      setTickets((data || []) as unknown as Ticket[]);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const pending = tickets.filter(
    t => !['Resolved', 'Closed'].includes(t.status)
  ).length;

  const completed = tickets.filter(
    t => ['Resolved', 'Closed'].includes(t.status)
  ).length;

  const responded = tickets.filter(t => t.first_response_at).length;

  async function signOut() {
    await supabase().auth.signOut();
    router.replace('/');
  }

  if (loading) {
    return <main className="container"><p>Loading technician dashboard...</p></main>;
  }

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Technician Dashboard</h1>
          <p className="small">Manage tickets assigned to you.</p>
        </div>

        <div className="actions">
          <button onClick={loadTickets}>Refresh</button>
          <button onClick={signOut}>Sign out</button>
        </div>
      </div>

      {error && <div className="notice">{error}</div>}

      <div className="stats-grid">
        <div className="card">
          <h3>Assigned Tickets</h3>
          <h2>{tickets.length}</h2>
        </div>

        <div className="card">
          <h3>Pending</h3>
          <h2>{pending}</h2>
        </div>

        <div className="card">
          <h3>Resolved / Closed</h3>
          <h2>{completed}</h2>
        </div>

        <div className="card">
          <h3>First Response Recorded</h3>
          <h2>{responded}</h2>
        </div>
      </div>

      <section className="card">
        <h2>My Assigned Tickets</h2>

        {tickets.length === 0 ? (
          <p className="small">No tickets are currently assigned to you.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Subject</th>
                  <th>Employee</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {tickets.map(ticket => (
                  <tr key={ticket.id}>
                    <td>#{ticket.ticket_number}</td>
                    <td>{ticket.subject}</td>
                    <td>
                      {ticket.profiles?.username ||
                        ticket.profiles?.email ||
                        'Employee'}
                    </td>
                    <td>{ticket.category}</td>
                    <td>{ticket.priority}</td>
                    <td>{ticket.status}</td>
                    <td>
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <Link href={`/technician/tickets/${ticket.id}`}>
                        Open ticket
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

