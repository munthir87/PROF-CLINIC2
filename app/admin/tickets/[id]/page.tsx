
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Ticket = {
  id: string;
  ticket_number: number;
  subject: string;
  category: string;
  description: string;
  priority: string;
  status: string;
  admin_note: string | null;
  office_location: string | null;
  created_at: string;
  profiles: {
    username: string;
    email: string;
  } | null;
};

export default function TicketConsole() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [status, setStatus] = useState('Open');
  const [priority, setPriority] = useState('Medium');
  const [adminNote, setAdminNote] = useState('');
  const [notice, setNotice] = useState('Loading ticket...');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadTicket() {
      const db = supabase();

      const { data: { user } } = await db.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const { data: profile } = await db
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();

      if (profile?.role !== 'technician') {
        setNotice('Access denied.');
        return;
      }

      const { data, error } = await db
        .from('tickets')
        .select('*,profiles!tickets_created_by_fkey(username,email)')
        .eq('id', id)
        .eq('assigned_to', user.id)
        .single();

      if (error || !data) {
        setNotice(error?.message || 'Ticket not found or not assigned to you.');
        return;
      }

      const row = data as unknown as Ticket;

      setTicket(row);
      setStatus(row.status);
      setPriority(row.priority);
      setAdminNote(row.admin_note || '');
      setNotice('');
    }

    if (id) void loadTicket();
  }, [id, router]);

  async function saveTicket(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ticket) return;

    setSaving(true);
    setNotice('');

    const db = supabase();

    const { data: { user } } = await db.auth.getUser();

    if (!user) {
      router.replace('/login');
      return;
    }

    const { data, error } = await db
      .from('tickets')
      .update({
        status,
        priority,
        admin_note: adminNote
      })
      .eq('id', ticket.id)
      .eq('assigned_to', user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      setNotice(error.message);
    } else if (!data) {
      setNotice('Ticket could not be updated. Please check that it is still assigned to you.');
    } else {
      setNotice('Ticket updated successfully.');
      setTicket({
        ...ticket,
        status,
        priority,
        admin_note: adminNote
      });
    }

    setSaving(false);
  }

  async function logout() {
    await supabase().auth.signOut();
    router.push('/login');
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <h1>Ticket Management</h1>
          <p className="small">ProfClinic IT Helpdesk Technician Console</p>
        </div>

        <div className="inline">
          <Link href="/technician">Back to Technician Dashboard</Link>
          <button onClick={logout}>Logout</button>
        </div>
      </header>

      {notice && (
        <p className="notice-bar" role="status">{notice}</p>
      )}

      {ticket && (
        <section className="panel">
          <h2>Ticket #{ticket.ticket_number}</h2>

          <p className="small">
            Created: {new Date(ticket.created_at).toLocaleString()}
          </p>

          <hr />

          <h3>Employee information</h3>
          <p>
            <strong>Name:</strong> {ticket.profiles?.username || 'Employee'}
          </p>
          <p>
            <strong>Email:</strong> {ticket.profiles?.email || '—'}
          </p>
          <p>
            <strong>Office location:</strong> {ticket.office_location || '—'}
          </p>

          <hr />

          <h3>Ticket information</h3>
          <p><strong>Subject:</strong> {ticket.subject}</p>
          <p><strong>Category:</strong> {ticket.category}</p>

          <p><strong>Description:</strong></p>
          <p style={{ whiteSpace: 'pre-wrap' }}>
            {ticket.description}
          </p>

          <hr />

          <h3>Manage ticket</h3>

          <form className="stack" onSubmit={saveTicket}>
            <label htmlFor="ticket-status">Status</label>
            <select
              id="ticket-status"
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              {['Open', 'In Progress', 'Waiting for User', 'Resolved', 'Closed'].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <label htmlFor="ticket-priority">Priority</label>
            <select
              id="ticket-priority"
              value={priority}
              onChange={e => setPriority(e.target.value)}
            >
              {['Low', 'Medium', 'High', 'Urgent'].map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <label htmlFor="admin-note">
              IT notes / Response to employee
            </label>

            <textarea
              id="admin-note"
              rows={6}
              value={adminNote}
              onChange={e => setAdminNote(e.target.value)}
              placeholder="Enter IT response or notes..."
            />

            <div className="inline">
              <button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}
