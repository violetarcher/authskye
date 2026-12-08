// FGA operations for the Permissions Index demo tab. Kept separate from
// fga-service.ts — this demo uses an isolated pi_* module (pi_team,
// pi_folder, pi_document) rather than the app's real document-management
// types, so it never shares helpers with that model.
import fgaClient from './fga-client';
import {
  PiDemoUser,
  PI_TEAMS,
  PI_FOLDERS,
  PI_TEAM_FOLDER_EDGES,
  PI_FOLDER_DOCUMENT_EDGES,
} from './permissions-index-data';

export interface PiEdgeTarget {
  type: 'team' | 'folder';
  id: string;
}

export function formatPiUserId(demoUser: PiDemoUser): string {
  return `user:pi-demo-${demoUser}`;
}

export function formatPiTeamId(teamId: string): string {
  return `pi_team:${teamId}`;
}

export function formatPiFolderId(folderId: string): string {
  return `pi_folder:${folderId}`;
}

export function formatPiDocumentId(documentId: string): string {
  return `pi_document:${documentId}`;
}

function formatPiEdgeObject(target: PiEdgeTarget): string {
  return target.type === 'team' ? formatPiTeamId(target.id) : formatPiFolderId(target.id);
}

/**
 * Write a user -> team (member) or user -> folder (viewer) tuple.
 * Used for the demo's drag-and-drop graph edits.
 */
export async function writePiEdge(demoUser: PiDemoUser, target: PiEdgeTarget): Promise<void> {
  try {
    await fgaClient.write({
      writes: [
        {
          user: formatPiUserId(demoUser),
          relation: target.type === 'team' ? 'member' : 'viewer',
          object: formatPiEdgeObject(target),
        },
      ],
    });
  } catch (error) {
    console.error('FGA write pi edge error:', error);
    throw new Error('Failed to write permissions index edge');
  }
}

export async function deletePiEdge(demoUser: PiDemoUser, target: PiEdgeTarget): Promise<void> {
  try {
    await fgaClient.write({
      deletes: [
        {
          user: formatPiUserId(demoUser),
          relation: target.type === 'team' ? 'member' : 'viewer',
          object: formatPiEdgeObject(target),
        },
      ],
    });
  } catch (error) {
    console.error('FGA delete pi edge error:', error);
    throw new Error('Failed to delete permissions index edge');
  }
}

/**
 * List the direct team-membership and folder-viewer edges a demo user has
 * added (does not include the static seeded backbone — only user-added
 * edges, read via FGA Read against each team/folder object).
 */
export async function listPiUserEdges(demoUser: PiDemoUser): Promise<PiEdgeTarget[]> {
  try {
    const userId = formatPiUserId(demoUser);
    const edges: PiEdgeTarget[] = [];

    for (const team of PI_TEAMS) {
      const response = await fgaClient.read({ object: formatPiTeamId(team.id), relation: 'member' });
      const tuples = response.tuples || [];
      if (tuples.some((t: any) => t.key.user === userId)) {
        edges.push({ type: 'team', id: team.id });
      }
    }

    for (const folder of PI_FOLDERS) {
      const response = await fgaClient.read({ object: formatPiFolderId(folder.id), relation: 'viewer' });
      const tuples = response.tuples || [];
      if (tuples.some((t: any) => t.key.user === userId)) {
        edges.push({ type: 'folder', id: folder.id });
      }
    }

    return edges;
  } catch (error) {
    console.error('FGA list pi user edges error:', error);
    throw new Error('Failed to list permissions index edges');
  }
}

export async function checkPiDocumentAccess(demoUser: PiDemoUser, documentId: string): Promise<boolean> {
  try {
    const response = await fgaClient.check({
      user: formatPiUserId(demoUser),
      relation: 'can_view',
      object: formatPiDocumentId(documentId),
    });
    return response.allowed || false;
  } catch (error) {
    console.error('FGA check pi document access error:', error);
    throw new Error('Failed to check permissions index access');
  }
}

export async function listPiAccessibleDocumentIds(demoUser: PiDemoUser): Promise<string[]> {
  try {
    const response = await fgaClient.listObjects({
      user: formatPiUserId(demoUser),
      relation: 'can_view',
      type: 'pi_document',
    });
    return (response.objects || []).map((obj) => obj.replace('pi_document:', ''));
  } catch (error) {
    console.error('FGA list pi accessible documents error:', error);
    throw new Error('Failed to list accessible documents');
  }
}

/**
 * Idempotently write the static team->folder and folder->document backbone.
 * Safe to call on every page load — FGA write of an already-existing tuple
 * is a no-op, not an error.
 */
export async function seedPiStaticGraph(): Promise<void> {
  try {
    const writes = [
      ...PI_TEAM_FOLDER_EDGES.map((edge) => ({
        user: `${formatPiTeamId(edge.teamId)}#member`,
        relation: 'viewer' as const,
        object: formatPiFolderId(edge.folderId),
      })),
      ...PI_FOLDER_DOCUMENT_EDGES.map((edge) => ({
        user: formatPiFolderId(edge.folderId),
        relation: 'parent' as const,
        object: formatPiDocumentId(edge.documentId),
      })),
    ];
    await fgaClient.write({ writes });
  } catch (error: any) {
    // FGA returns an error if ALL tuples in a write already exist; treat
    // that specific case as success since the seed is idempotent by design.
    if (error?.message?.includes('already exists') || error?.responseData?.code === 'write_failed_due_to_invalid_input') {
      return;
    }
    console.error('FGA seed pi static graph error:', error);
    throw new Error('Failed to seed permissions index demo graph');
  }
}
