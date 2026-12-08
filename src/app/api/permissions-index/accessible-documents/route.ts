// Real FGA ListObjects call, backs the Enterprise Search tab's results.
import { NextRequest } from 'next/server';
import { withApiAuthRequired, getSession } from '@auth0/nextjs-auth0';
import { listPiAccessibleDocumentIds } from '@/lib/fga-permissions-index-service';
import { PI_DEMO_USERS, PiDemoUser } from '@/lib/permissions-index-data';

export const GET = withApiAuthRequired(async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const demoUser = request.nextUrl.searchParams.get('user');
    if (!demoUser || !PI_DEMO_USERS.includes(demoUser as PiDemoUser)) {
      return Response.json({ error: 'Invalid or missing user parameter' }, { status: 400 });
    }

    const documentIds = await listPiAccessibleDocumentIds(demoUser as PiDemoUser);
    return Response.json({ documentIds });
  } catch (error: any) {
    console.error('Failed to list accessible documents:', error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});
