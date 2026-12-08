// Static demo graph for the Permissions Index tab. Mirrors the reference
// prototype's INITIAL_NODES / STATIC_EDGES / ALL_DOCUMENTS, with pi_-
// prefixed FGA IDs instead of folder:/document:.

export const PI_DEMO_USERS = ['alice', 'bob', 'charlie'] as const;
export type PiDemoUser = (typeof PI_DEMO_USERS)[number];

export interface PiTeam {
  id: string;
  name: string;
}

export interface PiFolder {
  id: string;
  name: string;
}

export interface PiDocument {
  id: string;
  name: string;
  folderId: string;
  folderName: string;
  preview: string;
}

export const PI_TEAMS: PiTeam[] = [
  { id: 'design', name: 'Design' },
  { id: 'product', name: 'Product' },
  { id: 'engineering', name: 'Engineering' },
];

export const PI_FOLDERS: PiFolder[] = [
  { id: '1', name: 'Brand & Identity' },
  { id: '2', name: 'UX Assets' },
  { id: '3', name: 'Product Strategy' },
  { id: '4', name: 'Infrastructure' },
  { id: '5', name: 'Dev Practices' },
  { id: '6', name: 'Architecture' },
];

export const PI_DOCUMENTS: PiDocument[] = [
  { id: '1-1', name: 'Brand Guidelines v4', folderId: '1', folderName: 'Brand & Identity', preview: 'How many shades of blue becomes excessive?' },
  { id: '1-2', name: 'App Redesign Mockups', folderId: '1', folderName: 'Brand & Identity', preview: 'Rounded corners make everything better' },
  { id: '2-1', name: 'Icon Library Audit', folderId: '2', folderName: 'UX Assets', preview: '47 slightly different hamburger menus' },
  { id: '3-1', name: 'Product Roadmap H2', folderId: '3', folderName: 'Product Strategy', preview: 'Definitely shipping all of this on time' },
  { id: '3-2', name: 'Feature Prioritization', folderId: '3', folderName: 'Product Strategy', preview: 'Everything is P0, obviously' },
  { id: '4-1', name: 'Developer Onboarding', folderId: '4', folderName: 'Infrastructure', preview: "Welcome! Here's 47 Slack channels" },
  { id: '4-2', name: 'Microservices Map', folderId: '4', folderName: 'Infrastructure', preview: "It's not spaghetti, it's distributed spaghetti" },
  { id: '5-1', name: 'Tech Debt Tracker', folderId: '5', folderName: 'Dev Practices', preview: "We'll fix it next sprint. Pinky promise." },
  { id: '5-2', name: 'Load Testing Results', folderId: '5', folderName: 'Dev Practices', preview: 'The system survived. Barely.' },
  { id: '6-1', name: 'Architecture Decisions', folderId: '6', folderName: 'Architecture', preview: 'Why we chose this and regret nothing' },
];

export const PI_TEAM_FOLDER_EDGES: { teamId: string; folderId: string }[] = [
  { teamId: 'design', folderId: '1' },
  { teamId: 'design', folderId: '2' },
  { teamId: 'product', folderId: '3' },
  { teamId: 'engineering', folderId: '4' },
  { teamId: 'engineering', folderId: '5' },
  { teamId: 'engineering', folderId: '6' },
];

export const PI_FOLDER_DOCUMENT_EDGES: { folderId: string; documentId: string }[] =
  PI_DOCUMENTS.map((doc) => ({ folderId: doc.folderId, documentId: doc.id }));
