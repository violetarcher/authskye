'use client';

import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PI_TEAMS, PI_FOLDERS, PiDemoUser } from '@/lib/permissions-index-data';

interface PiEdgeTarget {
  type: 'team' | 'folder';
  id: string;
}

interface GraphPanelProps {
  demoUser: PiDemoUser;
  onDemoUserChange: (user: PiDemoUser) => void;
}

const DEMO_USERS: PiDemoUser[] = ['alice', 'bob', 'charlie'];

export function GraphPanel({ demoUser, onDemoUserChange }: GraphPanelProps) {
  const [edges, setEdges] = useState<PiEdgeTarget[]>([]);
  const [loading, setLoading] = useState(false);
  const [simulated, setSimulated] = useState(false);
  const [simRows, setSimRows] = useState<{ id: number; user: string; object: string }[]>([]);

  const refetchEdges = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/permissions-index/edges?user=${demoUser}`);
      if (!res.ok) throw new Error('Failed to load edges');
      const data = await res.json();
      setEdges(data.edges);
    } catch {
      toast.error('Could not load permissions index edges');
    } finally {
      setLoading(false);
    }
  }, [demoUser]);

  useEffect(() => {
    fetch('/api/permissions-index/seed', { method: 'POST' }).catch(() => {
      toast.error('Could not seed the Permissions Index demo graph');
    });
  }, []);

  useEffect(() => {
    refetchEdges();
  }, [refetchEdges]);

  useEffect(() => {
    if (!simulated) {
      setSimRows([]);
      return;
    }
    const id = setInterval(() => {
      setSimRows((prev) => [
        { id: Math.random(), user: `user:${Math.random().toString(36).slice(2, 10)}`, object: `pi_document:${Math.random().toString(36).slice(2, 8)}` },
        ...prev,
      ].slice(0, 15));
    }, 200);
    return () => clearInterval(id);
  }, [simulated]);

  const toggleTeamEdge = async (teamId: string) => {
    const exists = edges.some((e) => e.type === 'team' && e.id === teamId);
    const target: PiEdgeTarget = { type: 'team', id: teamId };

    // Optimistic update
    setEdges((prev) => (exists ? prev.filter((e) => !(e.type === 'team' && e.id === teamId)) : [...prev, target]));

    try {
      const res = await fetch('/api/permissions-index/edges', {
        method: exists ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demoUser, target }),
      });
      if (!res.ok) throw new Error('write failed');
    } catch {
      toast.error('Could not update the permissions index graph');
      // Revert optimistic update on failure
      refetchEdges();
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="text-muted-foreground text-sm">Demo user:</span>
        {DEMO_USERS.map((u) => (
          <Button key={u} size="sm" variant={demoUser === u ? 'secondary' : 'ghost'} onClick={() => onDemoUserChange(u)}>
            {u.charAt(0).toUpperCase() + u.slice(1)}
          </Button>
        ))}
      </div>

      <div className="grid flex-1 grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Teams — click to toggle membership for {demoUser}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {PI_TEAMS.map((team) => {
              const active = edges.some((e) => e.type === 'team' && e.id === team.id);
              return (
                <Button key={team.id} variant={active ? 'default' : 'outline'} className="justify-start" onClick={() => toggleTeamEdge(team.id)} disabled={loading}>
                  {team.name}
                  {active && <Badge className="ml-auto">member</Badge>}
                </Button>
              );
            })}
            <p className="text-muted-foreground mt-2 text-xs">
              Each team already has access to its folders ({PI_FOLDERS.length} total) via the seeded graph.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">permissions_index (live from FGA)</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setSimulated((s) => !s)}>
              {simulated ? 'Show demo' : 'Show production scale (simulated)'}
            </Button>
          </CardHeader>
          <CardContent>
            {simulated ? (
              <div className="font-mono text-xs">
                <p className="text-muted-foreground mb-2 italic">Simulated — not real data</p>
                {simRows.map((row) => (
                  <div key={row.id} className="flex justify-between border-b py-1">
                    <span>{row.user}</span>
                    <span>can_view</span>
                    <span>{row.object}</span>
                  </div>
                ))}
              </div>
            ) : edges.length === 0 ? (
              <p className="text-muted-foreground text-sm">No edges yet — toggle a team on the left.</p>
            ) : (
              <div className="font-mono text-xs">
                {edges.map((edge) => (
                  <div key={`${edge.type}-${edge.id}`} className="flex justify-between border-b py-1">
                    <span>user:pi-demo-{demoUser}</span>
                    <span>{edge.type === 'team' ? 'member' : 'viewer'}</span>
                    <span>pi_{edge.type}:{edge.id}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
