
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

type Ticket = {
  id: string;
  ticket_number: number;
  created_by: string;
  subject: string;
  category: string;
  description: string;
  priority: string;
  status: string;
  created_at: string;
  first_assigned_at: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  profiles: {
    username: string;
    email: string;
  } | null;
};

type Response = {
  id: string;
  message: string;
  author_id: string | null;
  created_at: string;
};

type Activity = {
  id: string;
  event_type: string;
  details: Record<string, unknown>;
  created_at: string;
};

export default function TechnicianTicketPage() {
  const params = useParams();
  const router = useRouter();
  const ticketId = String(params.id);

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [responses, setResponses] = useState<Response[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [status, setStatus] = useState('Open');
  const [priority, setPriority] = useState('Medium');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');

  const loadTicket = useCallback(async () => {
    setLoading(true);
    setNotice('');

    try {
      const db = supabase();

      const { data: authData, error: authError } =
        await db.auth.getUser();

      if (authError || !authData.user) {
        router.replace('/login');
        return;
      }

      const { data: profile, error: profileError } = await db
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single();

      if (profileError || profile?.role !== 'technician') {
        router.replace('/dashboard');
        return;
      }

      const { data: ticketData, error: ticketError } = await db
        .from('tickets')
        .select(`
          *,
          profiles!tickets_created_by_fkey(username,email)
        `)
        .eq('id', ticketId)
        .eq('assigned_to', authData.user.id)
        .single();

      if (ticketError) throw ticketError;

      setTicket(ticketData as unknown as Ticket);
      setStatus(ticketData.status);
      setPriority(ticketData.priority);

      const { data: responseData, error: responseError } = await db
        .from('ticket_responses')
        .select('id,message,author_id,created_at')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (responseError) throw responseError;
      setResponses(responseData || []);

      const { data: activityData, error: activityError } = await db
        .from('ticket_activity')
        .select('id,event_type,details,created_at')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (activityError) throw activityError;
      setActivity((activityData || []) as Activity[]);

    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to load ticket.'
      );
    } finally {
      setLoading(false);
    }
  }, [ticketId, router]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  async function saveChanges() {
    if (!ticket || saving) return;

    setSaving(true);
    setNotice('');

    try {
      const db = supabase();

      const { data: authData } = await db.auth.getUser();

      if (!authData.user) throw new Error('Please sign in again.');

      const { error } = await db
        .from('tickets')
        .update({ status, priority })
        .eq('id', ticket.id)
        .eq('assigned_to', authData.user.id);

      if (error) throw error;

      setNotice('Ticket updated successfully.');
      await loadTicket();

    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to update ticket.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function sendResponse() {
    if (!ticket || sending || !message.trim()) return;

    setSending(true);
    setNotice('');

    try {
      const db = supabase();

      const { data: authData, error: authError } =
        await db.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Please sign in again.');
      }

      const { error } = await db
        .from('ticket_responses')
        .insert({
          ticket_id: ticket.id,
          author_id: authData.user.id,
          message: message.trim()
        });

      if (error) throw error;

      setMessage('');
      setNotice('Response sent successfully.');
      await loadTicket();

    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to send response.'
      );
    } finally {
      setSending(false);
    }
  }

  function formatDate(value: string | null) {
    return value ? new Date(value).toLocaleString() : 'Not recorded';
  }

  function activityLabel(item: Activity) {
    if (item.event_type === 'status_changed') {
      return `Status: ${item.details.old_status || 'Unknown'} → ${item.details.new_status || 'Unknown'}`;
    }

    if (item.event_type === 'assignment_changed') {
      return 'Ticket assignment changed';
    }

    return item.event_type.replaceAll('_', ' ');
  }

  if (loading) {
    return <main className="container"><p>Loading ticket...</p></main>;
  }

  if (!ticket) {
    return (
      <main className="container">
        <p>{notice || 'Ticket not found or not assigned to you.'}</p>
        <Link href="/technician">Back to dashboard</Link>
      </main>
    );
  }

  return (
    <main className="container">
      <div className="page-header">
        <div>
          <h1>Ticket #{ticket.ticket_number}</h1>
          <p className="small">Technician Ticket Management</p>
        </div>
        <Link href="/technician">← Back to Dashboard</Link>
      </div>

      {notice && <p className="notice">{notice}</p>}

      <section className="card">
        <h2>Ticket Information</h2>
        <p><strong>Subject:</strong> {ticket.subject}</p>
        <p><strong>Category:</strong> {ticket.category}</p>
        <p><strong>Employee:</strong> {ticket.profiles?.username || 'Employee'}</p>
        <p><strong>Email:</strong> {ticket.profiles?.email || 'Not available'}</p>
        <p><strong>Description:</strong></p>
        <p style={{ whiteSpace: 'pre-wrap' }}>{ticket.description}</p>
        <p><strong>Created:</strong> {formatDate(ticket.created_at)}</p>
      </section>

      <section className="card">
        <h2>Update Ticket</h2>

        <label>Status</label>
        <select value={status} onChange={e => setStatus(e.target.value)}>
          <option>Open</option>
          <option>In Progress</option>
          <option>Waiting for User</option>
          <option>Resolved</option>
          <option>Closed</option>
        </select>

        <label>Priority</label>
        <select value={priority} onChange={e => setPriority(e.target.value)}>
          <option>Low</option>
          <option>Medium</option>
          <option>High</option>
          <option>Urgent</option>
        </select>

        <button onClick={saveChanges} disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </section>

      <section className="card">
        <h2>Response History</h2>

        {responses.length === 0 ? (
          <p>No responses yet.</p>
        ) : (
          responses.map(response => (
            <div
              key={response.id}
              style={{ padding: '12px 0', borderBottom: '1px solid #ddd' }}
            >
              <strong>
                {response.author_id === ticket.created_by
                  ? 'Employee'
                  : 'IT Staff'}
              </strong>
              <p style={{ whiteSpace: 'pre-wrap' }}>{response.message}</p>
              <p className="small">{formatDate(response.created_at)}</p>
            </div>
          ))
        )}

        <h3>Reply to Employee</h3>

        <textarea
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Write your response..."
          rows={5}
          maxLength={10000}
        />

        <button
          onClick={sendResponse}
          disabled={sending || !message.trim()}
        >
          {sending ? 'Sending...' : 'Send Response'}
        </button>
      </section>

      <section className="card">
        <h2>Ticket Timing</h2>
        <p><strong>First Assigned:</strong> {formatDate(ticket.first_assigned_at)}</p>
        <p><strong>First IT Response:</strong> {formatDate(ticket.first_response_at)}</p>
        <p><strong>Resolved:</strong> {formatDate(ticket.resolved_at)}</p>
        <p><strong>Closed:</strong> {formatDate(ticket.closed_at)}</p>
      </section>

      <section className="card">
        <h2>Activity Timeline</h2>

        {activity.length === 0 ? (
          <p>No activity recorded yet.</p>
        ) : (
          activity.map(item => (
            <div key={item.id} style={{ padding: '10px 0' }}>
              <strong>{activityLabel(item)}</strong>
              <p className="small">{formatDate(item.created_at)}</p>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
