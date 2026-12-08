// Reads/writes/deletes the demo user's drag-and-drop team/folder edges.
// Requires a real Authskye session; performs no FGA/RBAC authorization
// check of its own — the acted-upon identity is always the demoUser
// request param, never session.user.
import { NextRequest } from 'next/server';
import { withApiAuthRequired, getSession } from '@auth0/nextjs-auth0';
import { listPiUserEdges, writePiEdge, deletePiEdge } from '@/lib/fga-permissions-index-service';
import { piEdgeMutationSchema } from '@/lib/validations';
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

    const edges = await listPiUserEdges(demoUser as PiDemoUser);
    return Response.json({ edges });
  } catch (error: any) {
    console.error('Failed to list permissions index edges:', error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});

export const POST = withApiAuthRequired(async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = piEdgeMutationSchema.safeParse(body);
    if (!validation.success) {
      return Response.json({ error: 'Validation error', details: validation.error.issues }, { status: 400 });
    }

    await writePiEdge(validation.data.demoUser, validation.data.target);
    return Response.json({ written: true });
  } catch (error: any) {
    console.error('Failed to write permissions index edge:', error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});

export const DELETE = withApiAuthRequired(async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = piEdgeMutationSchema.safeParse(body);
    if (!validation.success) {
      return Response.json({ error: 'Validation error', details: validation.error.issues }, { status: 400 });
    }

    await deletePiEdge(validation.data.demoUser, validation.data.target);
    return Response.json({ deleted: true });
  } catch (error: any) {
    console.error('Failed to delete permissions index edge:', error);
    return Response.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
});
