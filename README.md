# ProfClinic IT Helpdesk — Vercel + Supabase

A bilingual (English/Arabic) employee ticket portal built with Next.js and Supabase Auth/Postgres. Employees register, select their preferred language, sign in, submit tickets and see their own ticket history. IT managers can review all tickets, change priority/status and add an internal response.

## Important authentication note

This implementation uses **Supabase Auth email + password** for secure authentication and stores a separate unique username in the profile. Registration requires username, work email and password. The username is displayed in the IT console; sign-in uses the registered email address. Supabase Auth does not natively authenticate arbitrary usernames. Do not replace this with plaintext password storage or a homemade password system.

## 1. Create the Supabase project

1. Create a Supabase project in the region approved by your organisation.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Authentication → URL Configuration**, set the Site URL to your production Vercel URL and add local/preview redirect URLs as needed.
4. In **Authentication → Providers → Email**, choose whether email confirmation is required. Configure SMTP for reliable production delivery and password resets.
5. Copy the Project URL and publishable/anon key from **Project Settings → API**.

## 2. Configure local environment

Copy `.env.example` to `.env.local` and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```

Only the publishable/anon key belongs in `NEXT_PUBLIC_`. Never put a service-role key in browser code or commit secrets to GitHub.

## 3. Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## 4. Create the first IT manager

1. Register your designated IT manager through `/register` using their work email.
2. In Supabase SQL Editor, run the following, replacing the email with the exact registered email:

```sql
update public.profiles
set role = 'admin'
where lower(email) = lower('it.manager@profclinic.sa');
```

3. Sign out and sign back in. The admin page is `/admin`.

Only a trusted Supabase project administrator should grant the `admin` role. Do not expose role changes in the employee UI.

## 5. Deploy to Vercel and GitHub

1. Push this project to a private GitHub repository.
2. In Vercel, choose **Add New → Project**, import the repository, and keep the Next.js preset.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under Vercel Project Settings → Environment Variables for Production and Preview.
4. Add `SUPABASE_SERVICE_ROLE_KEY` as a server-only Vercel Environment Variable. Use the Supabase secret/service-role key for this value; never add a `NEXT_PUBLIC_` prefix and never put it in browser code. The admin user-management API verifies the signed-in user and their `profiles.role = admin` before using this key.
5. Deploy. Set Supabase Auth Site URL and redirect allow-list to the final domain.
6. Add the custom domain in Vercel and configure the DNS records Vercel provides.

## Features

- Employee registration with unique username, email and password.
- Language selector: English and Arabic; Arabic screens use RTL layout.
- Employee ticket creation with subject, category, description and priority.
- Employee-only ticket history and IT responses.
- IT manager console: all tickets, status/priority updates, admin notes, ticket deletion, user list/search, user deletion and password-reset email requests.
- User deletion also permanently deletes that user's tickets; the current admin account and the last remaining administrator are protected.
- Supabase Row Level Security: employees see only their own tickets; admin role sees all tickets and can update them.
- Ticket numbering and timestamps.

## Production hardening before real use

- Require strong passwords and email confirmation; configure a trusted SMTP provider and password-reset flow.
- Require MFA for IT managers and restrict admin access through your organisation's identity policy.
- Configure Supabase backups/PITR, monitoring, alerting, retention and restore testing.
- Add file attachments only with private storage buckets, strict policies, size/type limits and malware scanning.
- Add assignment workflow, notifications, SLA rules and audit/event history if required by your IT operations.
- Review RLS and run security/penetration tests before production.
- Confirm data residency, privacy, retention and cross-border transfer approvals. Vercel and Supabase region choices must be checked against your organisation's policy; do not assume Saudi data residency.

## Known scope

This is a working application foundation, not a certified enterprise ITSM product. Sign-in is email/password (username is captured as the unique profile/display name). The admin notes are visible to the ticket owner as IT responses, not private internal notes. No attachment upload or email notification is included in this baseline.

## Admin user and deletion setup

To enable ticket deletion, run the following in Supabase SQL Editor (safe to re-run):

```sql
drop policy if exists "admin deletes tickets" on public.tickets;
create policy "admin deletes tickets" on public.tickets
  for delete to authenticated using (public.is_helpdesk_admin());
grant delete on public.tickets to authenticated;
```

In Vercel → Project → Settings → Environment Variables, add `SUPABASE_SERVICE_ROLE_KEY` with the secret/service-role key from the same Supabase project. Select Production (and Preview if you need it), save, then redeploy. This key is server-only and must never be prefixed with `NEXT_PUBLIC_`, committed to GitHub, or pasted into chat.

The admin console can send a Supabase password-reset email to an employee. The employee chooses their own new password through the reset link; administrators never see existing passwords. Add the production URL `https://helpdesk.profclinic.sa/reset-password` to Supabase → Authentication → URL Configuration → Redirect URLs (also add the matching Vercel preview URL if testing there).

Deleting a ticket is permanent. Deleting a user permanently deletes that user's tickets first, then their account. The API blocks deleting the signed-in administrator and the last remaining administrator.
