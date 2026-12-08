// Real FGA Check call, used by the Graph tab to reconcile an optimistic
// edge write against the actual authorization result.
import { NextRequest } from 'next/server';
import { withApiAuthRequired, getSession } from '@auth0/nextjs-auth0';
import { checkPiDocumentAccess } from '@/lib/fga-permissions-index-service';
import { PI_DEMO_USERS, PiDemoUser } from '@/lib/permissions-index-data';

export const GET = withApiAuthRequired(async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const demoUser = request.nextUrl.searchParams.get('user');
    const documentId = request.nextUrl.searchParams.get('document');

    if (!demoUser || !PI_DEMO_USERS.includes(demoUser as PiDemoUser)) {
      return Response.json({ error: 'Invalid or missing user parameter' }, { status: 400 });
    }
    if (!documentId) {
      return Response.json({ error: 'Missing document parameter' }, { status: 400 });
    }

    const allowed = await checkPiDocumentAccess(demoUser as PiDemoUser, documentId);
    return Response.json({ allowed });
  } catch (error: any) {
    console.error('Failed to check permissions index access:', error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});
