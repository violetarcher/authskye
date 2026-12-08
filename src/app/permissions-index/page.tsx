'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { IntroPanel } from './components/IntroPanel';
import { GraphPanel } from './components/GraphPanel';
import { SearchPanel } from './components/SearchPanel';
import type { PiDemoUser } from '@/lib/permissions-index-data';

export default function PermissionsIndexPage() {
  const [demoUser, setDemoUser] = useState<PiDemoUser>('alice');

  return (
    <div className="container mx-auto flex flex-1 flex-col py-6">
      <h1 className="mb-1 text-2xl font-bold">FGA Permissions Index</h1>
      <p className="text-muted-foreground mb-6">
        Precomputed authorization for instant permission-aware queries.
      </p>

      <Tabs defaultValue="intro" className="flex flex-1 flex-col">
        <TabsList className="grid w-full max-w-lg grid-cols-3">
          <TabsTrigger value="intro">Intro</TabsTrigger>
          <TabsTrigger value="graph">Permissions Index</TabsTrigger>
          <TabsTrigger value="search">Enterprise Search</TabsTrigger>
        </TabsList>

        <TabsContent value="intro" className="mt-4 flex-1">
          <IntroPanel />
        </TabsContent>
        <TabsContent value="graph" className="mt-4 flex-1">
          <GraphPanel demoUser={demoUser} onDemoUserChange={setDemoUser} />
        </TabsContent>
        <TabsContent value="search" className="mt-4 flex-1">
          <SearchPanel demoUser={demoUser} onDemoUserChange={setDemoUser} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
