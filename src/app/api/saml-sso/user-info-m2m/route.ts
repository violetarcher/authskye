import { NextRequest } from 'next/server';
import { getSession, withApiAuthRequired } from '@auth0/nextjs-auth0';
import { managementClient } from '@/lib/auth0-mgmt-client';

export const GET = withApiAuthRequired(async function GET(_request: NextRequest) {
  const session = await getSession();
  const userId = session?.user?.sub;

  if (!userId) {
    return Response.json({ error: 'No user in session' }, { status: 401 });
  }

  try {
    const [{ data: user }, { data: roles }] = await Promise.all([
      managementClient.users.get({ id: userId }),
      managementClient.users.getRoles({ id: userId }),
    ]);

    return Response.json({
      roles: roles.map((role) => role.name),
      claims: {
        user_id: user.user_id,
        name: user.name ?? null,
        email: user.email ?? null,
        email_verified: user.email_verified ?? null,
        identities: user.identities ?? [],
        app_metadata: user.app_metadata ?? {},
        created_at: user.created_at ?? null,
        last_login: user.last_login ?? null,
        logins_count: user.logins_count ?? null,
      },
    });
  } catch (error: any) {
    return Response.json(
      { error: error.message || 'Failed to fetch user from Management API' },
      { status: 500 }
    );
  }
});
