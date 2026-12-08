// Idempotently seeds the static demo graph (team->folder, folder->document
// backbone). Requires a real Authskye session (any logged-in user may call
// this) but performs no FGA/RBAC authorization check itself — this route
// only ever acts on the fixed demo dataset, never on session.user.
import { withApiAuthRequired, getSession } from '@auth0/nextjs-auth0';
import { seedPiStaticGraph } from '@/lib/fga-permissions-index-service';

export const POST = withApiAuthRequired(async function POST() {
  try {
    const session = await getSession();
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await seedPiStaticGraph();
    return Response.json({ seeded: true });
  } catch (error: any) {
    console.error('Failed to seed permissions index demo:', error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});
