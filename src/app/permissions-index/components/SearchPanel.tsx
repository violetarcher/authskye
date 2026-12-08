'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PI_DOCUMENTS, PiDemoUser } from '@/lib/permissions-index-data';

interface SearchPanelProps {
  demoUser: PiDemoUser;
  onDemoUserChange: (user: PiDemoUser) => void;
}

const DEMO_USERS: PiDemoUser[] = ['alice', 'bob', 'charlie'];

export function SearchPanel({ demoUser, onDemoUserChange }: SearchPanelProps) {
  const [accessibleIds, setAccessibleIds] = useState<string[] | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    setAccessibleIds(null);
    setError(false);
    fetch(`/api/permissions-index/accessible-documents?user=${demoUser}`)
      .then((res) => {
        if (!res.ok) throw new Error('failed');
        return res.json();
      })
      .then((data) => setAccessibleIds(data.documentIds))
      .catch(() => {
        setError(true);
        toast.error('Could not load accessible documents');
      });
  }, [demoUser]);

  const accessibleSet = useMemo(() => new Set(accessibleIds ?? []), [accessibleIds]);

  const results = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return PI_DOCUMENTS.filter((doc) => {
      if (!accessibleSet.has(doc.id)) return false;
      if (!term) return true;
      return (
        doc.name.toLowerCase().includes(term) ||
        doc.folderName.toLowerCase().includes(term) ||
        doc.preview.toLowerCase().includes(term)
      );
    });
  }, [accessibleSet, searchTerm]);

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground text-sm">Searching as:</span>
        {DEMO_USERS.map((u) => (
          <Button key={u} size="sm" variant={demoUser === u ? 'secondary' : 'ghost'} onClick={() => onDemoUserChange(u)}>
            {u.charAt(0).toUpperCase() + u.slice(1)}
          </Button>
        ))}
      </div>

      <Input
        placeholder={`Search documents as ${demoUser}...`}
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-xs text-muted-foreground font-mono">Illustrative SQL (not executed)</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-100">
{`SELECT d.* FROM documents d
INNER JOIN permissions_index pi
  ON pi.object_id = 'pi_document:' || d.id
  AND pi.user_id = 'pi-demo-${demoUser}'
  AND pi.relation = 'can_view'${searchTerm.trim() ? `\nWHERE d.name ILIKE '%${searchTerm.trim()}%'` : ''};`}
          </pre>
        </CardContent>
      </Card>

      <div className="grid flex-1 grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Results {accessibleIds !== null && `(${results.length})`}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {error ? (
              <p className="text-sm text-destructive">Couldn&apos;t load results.</p>
            ) : accessibleIds === null ? (
              <p className="text-muted-foreground text-sm">Loading...</p>
            ) : results.length === 0 ? (
              <p className="text-muted-foreground text-sm">No accessible documents match.</p>
            ) : (
              results.map((doc) => (
                <div key={doc.id} className="rounded border p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{doc.name}</span>
                    <span className="text-muted-foreground font-mono text-xs">{doc.folderName}</span>
                  </div>
                  <p className="text-muted-foreground text-sm">{doc.preview}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-mono">documents / permissions_index</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-xs">
              {PI_DOCUMENTS.map((doc) => {
                const accessible = accessibleSet.has(doc.id);
                return (
                  <div key={doc.id} className={`flex justify-between border-b py-1 ${accessible ? '' : 'opacity-30'}`}>
                    <span>pi_document:{doc.id}</span>
                    <span>{doc.name}</span>
                    <span>{accessible ? 'can_view' : '—'}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
