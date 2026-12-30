// Fresh deployment test - December 30, 2026
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

function clients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anon || !service) {
    throw new Error('Server Supabase configuration is incomplete.');
  }

  return {
    authClient: createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false }
    }),
    admin: createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  };
}

async function requireAdmin(request: NextRequest) {
  const token = request.headers
    .get('authorization')
    ?.replace(/^Bearer\s+/i, '');

  if (!token) {
    return {
      error: NextResponse.json(
        { error: 'Authentication required.' },
        { status: 401 }
      )
    };
  }

  const { authClient, admin } = clients();

  const { data: { user }, error } =
    await authClient.auth.getUser(token);

  if (error || !user) {
    return {
      error: NextResponse.json(
        { error: 'Invalid session.' },
        { status: 401 }
      )
    };
  }

  const { data: profile, error: profileError } =
    await admin
      .from('profiles')
      .select('id,email,role')
      .eq('id', user.id)
      .maybeSingle();

  if (profileError) {
    return {
      error: NextResponse.json(
        { error: 'Profile lookup failed: ' + profileError.message },
        { status: 500 }
      )
    };
  }

  if (!profile) {
    return {
      error: NextResponse.json(
        { error: 'No profile found for authenticated user.' },
        { status: 403 }
      )
    };
  }

  if (profile.role !== 'admin') {
    return {
      error: NextResponse.json(
        { error: 'User role is: ' + profile.role },
        { status: 403 }
      )
    };
  }

  return { admin, user };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);

    if ('error' in auth) return auth.error;

    const { data: authData, error: usersError } =
      await auth.admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000
      });

    if (usersError) {
      return NextResponse.json(
        { error: usersError.message },
        { status: 400 }
      );
    }

    const { data: profiles, error: profilesError } =
      await auth.admin
        .from('profiles')
        .select('id,username,email,role,created_at')
        .order('created_at', { ascending: false });

    if (profilesError) {
      return NextResponse.json(
        { error: profilesError.message },
        { status: 400 }
      );
    }

    const authById = new Map(
      authData.users.map(user => [user.id, user])
    );

    const users = (profiles || []).map(profile => ({
      ...profile,
      last_sign_in_at:
        authById.get(profile.id)?.last_sign_in_at || null
    }));

    return NextResponse.json({
      users,
      currentUserId: auth.user.id
    });

  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : 'Unexpected server error.'
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);

    if ('error' in auth) return auth.error;

    const body = await request.json().catch(() => ({}));
    const userId =
      typeof body.userId === 'string' ? body.userId : '';

    if (!userId) {
      return NextResponse.json(
        { error: 'A user ID is required.' },
        { status: 400 }
      );
    }

    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: 'You cannot delete your own administrator account.' },
        { status: 400 }
      );
    }

    const { data: target, error: targetError } =
      await auth.admin
        .from('profiles')
        .select('id,role,email')
        .eq('id', userId)
        .maybeSingle();

    if (targetError || !target) {
      return NextResponse.json(
        { error: 'User not found.' },
        { status: 404 }
      );
    }

    if (target.role === 'admin') {
      const { count, error: countError } =
        await auth.admin
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'admin');

      if (countError) {
        return NextResponse.json(
          { error: countError.message },
          { status: 400 }
        );
      }

      if ((count || 0) <= 1) {
        return NextResponse.json(
          { error: 'The last administrator cannot be deleted.' },
          { status: 400 }
        );
      }
    }

    const { error: ticketsError } =
      await auth.admin
        .from('tickets')
        .delete()
        .eq('created_by', userId);

    if (ticketsError) {
      return NextResponse.json(
        { error: `Could not remove the user's tickets: ${ticketsError.message}` },
        { status: 400 }
      );
    }

    const { error: deleteError } =
      await auth.admin.auth.admin.deleteUser(userId);

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      deletedEmail: target.email
    });

  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : 'Unexpected server error.'
      },
      { status: 500 }
    );
  }
}
export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);

    if ('error' in auth) return auth.error;

    const body = await request.json().catch(() => ({}));

    const userId =
      typeof body.userId === 'string' ? body.userId : '';

    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!userId || !newPassword) {
      return NextResponse.json(
        { error: 'User ID and new password are required.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    if (userId === auth.user.id) {
      return NextResponse.json(
        { error: 'Use the normal password-change process for your own account.' },
        { status: 400 }
      );
    }

    const { data: target, error: targetError } =
      await auth.admin.auth.admin.getUserById(userId);

    if (targetError || !target.user) {
      return NextResponse.json(
        { error: 'Employee account not found.' },
        { status: 404 }
      );
    }

    const { error: updateError } =
      await auth.admin.auth.admin.updateUserById(userId, {
        password: newPassword
      });

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error
          ? error.message
          : 'Unexpected server error.'
      },
      { status: 500 }
    );
  }
}
