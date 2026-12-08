'use client';

import { useState } from 'react';
import { useUser } from '@auth0/nextjs-auth0/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Fingerprint, ShieldCheck, Server, Loader2 } from 'lucide-react';

interface Method1Result {
  scopes: string[];
  claims: Record<string, unknown>;
}
interface Method1Error {
  error: string;
  scopes: string[];
}
interface Method2Result {
  roles: string[];
  claims: Record<string, unknown>;
}
interface Method2Error {
  error: string;
}

export default function SamlSsoPage() {
  const { user, isLoading } = useUser();
  const [method1, setMethod1] = useState<Method1Result | Method1Error | null>(null);
  const [method1Loading, setMethod1Loading] = useState(false);
  const [method2, setMethod2] = useState<Method2Result | Method2Error | null>(null);
  const [method2Loading, setMethod2Loading] = useState(false);

  const callMethod1 = async () => {
    setMethod1Loading(true);
    try {
      const res = await fetch('/api/saml-sso/user-info');
      setMethod1(await res.json());
    } finally {
      setMethod1Loading(false);
    }
  };

  const callMethod2 = async () => {
    setMethod2Loading(true);
    try {
      const res = await fetch('/api/saml-sso/user-info-m2m');
      setMethod2(await res.json());
    } finally {
      setMethod2Loading(false);
    }
  };

  const method1HasError = !!method1 && 'error' in method1;
  const method2HasError = !!method2 && 'error' in method2;

  return (
    <div className="space-y-4">
      <header className="mb-4">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Fingerprint className="w-8 h-8 text-primary" />
          SAML SSO
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          IdP-initiated SAML login, then two ways to turn that session into extracted user info.
        </p>
      </header>

      {!user && !isLoading && (
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            Not logged in.{' '}
            <a href="/api/auth/login?returnTo=/saml-sso" className="text-primary hover:underline">
              Log in
            </a>{' '}
            to try both methods below.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Method 1: User-Delegated (scope-gated)
            </CardTitle>
            <CardDescription className="text-xs">
              Calls our own API with your session&apos;s access token. The server checks for the{' '}
              <code className="text-[11px]">read:user_info</code> scope before returning anything.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button onClick={callMethod1} disabled={!user || method1Loading} size="sm">
              {method1Loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Call API with my access token
            </Button>
            {method1 && (
              <div className="text-xs space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-muted-foreground">Scopes:</span>
                  {method1.scopes.map((s) => (
                    <Badge key={s} variant={s === 'read:user_info' ? 'default' : 'secondary'}>
                      {s}
                    </Badge>
                  ))}
                </div>
                {method1HasError ? (
                  <p className="text-red-600">403 — {(method1 as Method1Error).error}</p>
                ) : (
                  <pre className="bg-muted/50 rounded p-2 overflow-auto max-h-64">
                    {JSON.stringify((method1 as Method1Result).claims, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Server className="w-5 h-5 text-primary" />
              Method 2: Client Credentials (automatic)
            </CardTitle>
            <CardDescription className="text-xs">
              Fetches the same user&apos;s profile via the Management API using a service-account
              token (client credentials grant) — no user access token involved at all.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button onClick={callMethod2} disabled={!user || method2Loading} size="sm" variant="outline">
              {method2Loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Fetch via Management API
            </Button>
            {method2 && (
              <div className="text-xs space-y-2">
                {method2HasError ? (
                  <p className="text-red-600">{(method2 as Method2Error).error}</p>
                ) : (
                  <>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-muted-foreground">Roles:</span>
                      {(method2 as Method2Result).roles.map((r) => (
                        <Badge key={r} variant="secondary">
                          {r}
                        </Badge>
                      ))}
                    </div>
                    <pre className="bg-muted/50 rounded p-2 overflow-auto max-h-64">
                      {JSON.stringify((method2 as Method2Result).claims, null, 2)}
                    </pre>
                  </>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
