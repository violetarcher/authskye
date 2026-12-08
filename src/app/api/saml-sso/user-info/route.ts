import { NextRequest } from 'next/server';
import { getAccessToken, getSession, withApiAuthRequired } from '@auth0/nextjs-auth0';

const REQUIRED_SCOPE = 'read:user_info';

function decodeJwtPayload(token: string): Record<string, unknown> {
  const parts = token.split('.');
  if (parts.length < 2) return {};
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return {};
  }
}

export const GET = withApiAuthRequired(async function GET(_request: NextRequest) {
  const session = await getSession();
  const scopes = session?.accessTokenScope?.split(' ') ?? [];

  if (!scopes.includes(REQUIRED_SCOPE)) {
    return Response.json(
      { error: `Missing required scope: ${REQUIRED_SCOPE}`, scopes },
      { status: 403 }
    );
  }

  const { accessToken } = await getAccessToken();
  const claims = accessToken ? decodeJwtPayload(accessToken) : {};

  return Response.json({ scopes, claims });
});
