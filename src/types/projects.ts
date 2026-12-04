export type ProjectType =
  | 'residential_seller'
  | 'residential_buyer'
  | 'commercial'
  | 'land'
  | 'internal';

export type ProjectStatus = 'active' | 'completed' | 'archived';
export type AgentOwner = 'mark' | 'rachael' | 'both';
export type AssigneeRole = 'mark' | 'rachael' | 'client' | 'unassigned';
export type ClientAccessStatus = 'active' | 'paused' | 'revoked';

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  residential_seller: 'Residential Seller',
  residential_buyer: 'Residential Buyer',
  commercial: 'Commercial',
  land: 'Land & Acreage',
  internal: 'Internal / Team',
};

export const PROJECT_STAGES: Record<ProjectType, string[]> = {
  residential_seller: [
    'Discovery & Prep',
    'Staging & Media',
    'Active Marketing',
    'Offer & Negotiation',
    'Under Contract',
    'Closed / Post-Close',
  ],
  residential_buyer: [
    'Pre-Approval & Discovery',
    'Active Touring',
    'Offer & Escrow',
    'Inspection & Financing',
    'Clear to Close',
    'Closed / Homestead',
  ],
  commercial: [
    'Criteria & Site Search',
    'LOI & Negotiation',
    'PSA & Escrow',
    'Due Diligence & Financing',
    'Closing Prep',
    'Closed',
  ],
  land: [
    'Criteria & Site Search',
    'LOI & Negotiation',
    'PSA & Escrow',
    'Due Diligence & Financing',
    'Closing Prep',
    'Closed',
  ],
  internal: ['Planning', 'In Progress', 'Review', 'Complete'],
};

export interface TodoComment {
  id: string;
  authorName: string;
  authorRole: 'agent' | 'client';
  body: string;
  visibleToClient: boolean;
  createdAt: string;
}

export interface TodoItem {
  id: string;
  title: string;
  notes?: string;
  completed: boolean;
  completedBy?: string;
  completedAt?: string;
  assignee: AssigneeRole;
  dueDate?: string;
  visibleToClient: boolean;
  clientCanCheck: boolean;
  comments: TodoComment[];
  createdAt: string;
}

export interface TodoList {
  id: string;
  title: string;
  description?: string;
  position: number;
  visibleToClient: boolean;
  archived: boolean;
  items: TodoItem[];
}

export interface ProjectMessage {
  id: string;
  title: string;
  category: 'Update' | 'Announcement' | 'Question' | 'Decision';
  body: string;
  authorName: string;
  visibleToClient: boolean;
  pinned: boolean;
  comments: TodoComment[];
  createdAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  notes?: string;
  visibleToClient: boolean;
  completed: boolean;
}

export interface ProjectDocLink {
  id: string;
  title: string;
  url: string;
  category: 'Contract' | 'Inspection' | 'Disclosure' | 'Marketing' | 'Other';
  notes?: string;
  visibleToClient: boolean;
  createdAt: string;
}

export interface DealContact {
  id: string;
  role: string;
  name: string;
  company?: string;
  phone?: string;
  email?: string;
  visibleToClient: boolean;
}

export interface CallLogEntry {
  id: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface ClientActivityEntry {
  id: string;
  type: 'todo_checked' | 'todo_unchecked' | 'comment_added' | 'portal_visited';
  actorName: string;
  summary: string;
  targetUrl?: string;
  createdAt: string;
}

export interface ClientAccessConfig {
  status: ClientAccessStatus;
  shareToken: string;
  pin?: string;
  expiresAt?: string;
  lastClientVisitAt?: string;
}

export interface ProjectDocument {
  id: string;
  title: string;
  type: ProjectType;
  status: ProjectStatus;
  stage: string;
  ownerAgent: AgentOwner;
  linkedLeadId?: string | number;
  linkedListingId?: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  propertyAddress?: string;
  contractSignedDate?: string;
  todoLists: TodoList[];
  messages: ProjectMessage[];
  milestones: ProjectMilestone[];
  docLinks: ProjectDocLink[];
  dealTeam: DealContact[];
  callLog: CallLogEntry[];
  recentClientActivity: ClientActivityEntry[];
  access: ClientAccessConfig;
  lastAgentTouchAt: string;
  lastClientUpdateAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSummary {
  id: string;
  title: string;
  type: ProjectType;
  status: ProjectStatus;
  stage: string;
  stageIndex: number;
  stageCount: number;
  ownerAgent: AgentOwner;
  linkedLeadId?: string | number;
  linkedListingId?: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  propertyAddress?: string;
  clientAccessStatus: ClientAccessStatus;
  shareToken: string;
  todoDone: number;
  todoTotal: number;
  nextDueDate?: string;
  lastAgentTouchAt: string;
  lastClientUpdateAt?: string;
  lastClientVisitAt?: string;
  createdAt: string;
  updatedAt: string;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Adds calendar days to YYYY-MM-DD and rolls Saturday/Sunday to next Monday */
function addCalendarDaysRollBusiness(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  if (!y || !m || !d) return baseIso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  const dow = dt.getUTCDay();
  if (dow === 6) dt.setUTCDate(dt.getUTCDate() + 2);
  else if (dow === 0) dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Plain-English Florida Contract Deadlines helper.
 * Every milestone starts Team Only (visibleToClient: false) until shared.
 */
export function buildFloridaContractDeadlines(
  contractSignedIso: string
): ProjectMilestone[] {
  const clean = contractSignedIso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return [];

  const specs: Array<{ days: number; title: string; notes: string }> = [
    {
      days: 0,
      title: 'Contract Signed (Day 0)',
      notes: 'Effective date — all contract clocks start from today.',
    },
    {
      days: 3,
      title: 'Escrow Deposit Due to Title',
      notes: 'Confirm earnest money deposit wire/check received and obtain written receipt.',
    },
    {
      days: 15,
      title: 'Inspection Period Ends',
      notes: 'Complete general, 4-point, wind mitigation, WDO/termite, and seawall/dock inspections.',
    },
    {
      days: 18,
      title: 'Condo / HOA Document Review',
      notes: 'Review association bylaws, rules, budget, and reserves if applicable.',
    },
    {
      days: 30,
      title: 'Loan Approval Due',
      notes: 'Verify formal underwriting loan commitment letter with lender.',
    },
    {
      days: 35,
      title: 'Title & Survey Check',
      notes: 'Review title commitment, boundary survey, elevation certificate, and insurance binder.',
    },
    {
      days: 42,
      title: 'Final Walkthrough & Closing Day',
      notes: 'Schedule final walkthrough, review Closing Disclosure, and coordinate signing.',
    },
  ];

  return specs.map((s) => ({
    id: makeId('ms'),
    title: s.title,
    date: addCalendarDaysRollBusiness(clean, s.days),
    notes: s.notes,
    visibleToClient: false,
    completed: s.days === 0,
  }));
}

export function buildStarterTemplate(
  type: ProjectType,
  owner: AgentOwner,
  contractSignedDate?: string
): { todoLists: TodoList[]; milestones: ProjectMilestone[] } {
  const now = new Date().toISOString();
  const defaultAssignee: AssigneeRole =
    owner === 'mark' ? 'mark' : owner === 'rachael' ? 'rachael' : 'mark';

  const makeList = (
    title: string,
    description: string,
    position: number,
    items: Array<{ title: string; notes?: string; assignee?: AssigneeRole }>
  ): TodoList => ({
    id: makeId('list'),
    title,
    description,
    position,
    visibleToClient: false,
    archived: false,
    items: items.map((it) => ({
      id: makeId('todo'),
      title: it.title,
      notes: it.notes,
      completed: false,
      assignee: it.assignee || defaultAssignee,
      visibleToClient: false,
      clientCanCheck: false,
      comments: [],
      createdAt: now,
    })),
  });

  let todoLists: TodoList[] = [];

  if (type === 'residential_seller') {
    todoLists = [
      makeList('Pre-Listing Prep & Pricing', 'Walkthrough, pricing comps, and seller paperwork', 0, [
        { title: 'Complete property walkthrough & repair checklist', assignee: 'client' },
        { title: 'Prepare Seller Property Disclosure & HOA/CDD details', assignee: 'client' },
        { title: 'Finalize pricing strategy & CMA packet', assignee: defaultAssignee },
      ]),
      makeList('Media, Staging & Launch', 'Photos, drone, listing copy, and MLS go-live', 1, [
        { title: 'Schedule architectural photos, drone & floor plan', assignee: defaultAssignee },
        { title: 'Approve listing copy & feature highlights', assignee: 'client' },
        { title: 'Publish MLS listing & activate Marketing Studio campaign', assignee: defaultAssignee },
      ]),
      makeList('Contract to Closing', 'Showings, offers, inspections, and closing day prep', 2, [
        { title: 'Confirm buyer escrow deposit receipt with Title', assignee: defaultAssignee },
        { title: 'Coordinate buyer inspection access window', assignee: defaultAssignee },
        { title: 'Schedule utility disconnection & moving logistics', assignee: 'client' },
      ]),
    ];
  } else if (type === 'residential_buyer') {
    todoLists = [
      makeList('Pre-Approval & Home Search', 'Budget, pre-approval letter, and neighborhood tours', 0, [
        { title: 'Send updated lender pre-approval or proof of funds', assignee: 'client' },
        { title: 'Confirm top must-haves, flood zone & HOA/no-HOA preference', assignee: 'client' },
        { title: 'Schedule private showing tour route', assignee: defaultAssignee },
      ]),
      makeList('Inspections, Insurance & Financing', 'Keep contract deadlines on track', 1, [
        { title: 'Send escrow deposit to Title Company', assignee: 'client' },
        { title: 'Book home, 4-point & wind mitigation inspections', assignee: defaultAssignee },
        { title: 'Bind homeowner & flood insurance quote before loan approval', assignee: 'client' },
      ]),
      makeList('Closing & Florida Move-In', 'Walkthrough, keys, utilities, and Homestead prep', 2, [
        { title: 'Review Closing Disclosure (CD) numbers with Title & Lender', assignee: 'client' },
        { title: 'Complete final walkthrough prior to signing', assignee: defaultAssignee },
        { title: 'Set up TECO / Duke / Water & March 1 Florida Homestead reminder', assignee: 'client' },
      ]),
    ];
  } else if (type === 'commercial' || type === 'land') {
    todoLists = [
      makeList('LOI, Contract & Initial Escrow', 'Deal structure, offering review, and escrow setup', 0, [
        { title: 'Confirm entity signing authority & earnest money instructions', assignee: 'client' },
        { title: 'Distribute executed PSA & Key Dates to Title and Lender', assignee: defaultAssignee },
      ]),
      makeList('Due Diligence & Inspections', 'Environmental, survey, zoning, permits, and leases', 1, [
        { title: 'Order Phase I Environmental Site Assessment (ESA) & Boundary/ALTA Survey', assignee: defaultAssignee },
        { title: 'Verify county zoning, flood zone & open municipal permits', assignee: defaultAssignee },
        { title: 'Review rent roll, leases, estoppels & trailing financials', assignee: 'client' },
      ]),
      makeList('Financing, Title & Closing', 'Underwriting, title clearance, and 1031 / closing prep', 2, [
        { title: 'Deliver appraisal & SBA/commercial underwriting package', assignee: 'client' },
        { title: 'Clear title exceptions & finalize settlement statement', assignee: defaultAssignee },
      ]),
    ];
  } else {
    todoLists = [
      makeList('Action Items', 'Core tasks for this project', 0, [
        { title: 'Add initial checklist items and deadlines', assignee: defaultAssignee },
      ]),
    ];
  }

  const milestones = contractSignedDate
    ? buildFloridaContractDeadlines(contractSignedDate)
    : [];

  return { todoLists, milestones };
}

export function summarizeProject(doc: ProjectDocument): ProjectSummary {
  let todoDone = 0;
  let todoTotal = 0;
  const upcomingDates: string[] = [];
  const todayIso = new Date().toISOString().slice(0, 10);

  for (const list of doc.todoLists || []) {
    if (list.archived) continue;
    for (const item of list.items || []) {
      todoTotal++;
      if (item.completed) todoDone++;
      else if (item.dueDate && item.dueDate >= todayIso) {
        upcomingDates.push(item.dueDate);
      }
    }
  }

  for (const ms of doc.milestones || []) {
    if (!ms.completed && ms.date && ms.date >= todayIso) {
      upcomingDates.push(ms.date);
    }
  }

  upcomingDates.sort();
  const stages = PROJECT_STAGES[doc.type] || PROJECT_STAGES.internal;
  const stageIdx = Math.max(0, stages.indexOf(doc.stage));

  return {
    id: doc.id,
    title: doc.title,
    type: doc.type,
    status: doc.status,
    stage: doc.stage || stages[0],
    stageIndex: stageIdx,
    stageCount: stages.length,
    ownerAgent: doc.ownerAgent,
    linkedLeadId: doc.linkedLeadId,
    linkedListingId: doc.linkedListingId,
    clientName: doc.clientName,
    clientEmail: doc.clientEmail,
    clientPhone: doc.clientPhone,
    propertyAddress: doc.propertyAddress,
    clientAccessStatus: doc.access.status,
    shareToken: doc.access.shareToken,
    todoDone,
    todoTotal,
    nextDueDate: upcomingDates[0],
    lastAgentTouchAt: doc.lastAgentTouchAt || doc.updatedAt,
    lastClientUpdateAt: doc.lastClientUpdateAt,
    lastClientVisitAt: doc.access.lastClientVisitAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export interface ClientPortalProject {
  id: string;
  title: string;
  type: ProjectType;
  stage: string;
  stages: string[];
  ownerAgent: AgentOwner;
  clientName: string;
  propertyAddress?: string;
  todoLists: Array<{
    id: string;
    title: string;
    description?: string;
    items: Array<{
      id: string;
      title: string;
      notes?: string;
      completed: boolean;
      completedBy?: string;
      completedAt?: string;
      assignee: AssigneeRole;
      dueDate?: string;
      clientCanCheck: boolean;
      comments: TodoComment[];
    }>;
  }>;
  messages: Array<{
    id: string;
    title: string;
    category: ProjectMessage['category'];
    body: string;
    authorName: string;
    pinned: boolean;
    comments: TodoComment[];
    createdAt: string;
  }>;
  milestones: Array<{
    id: string;
    title: string;
    date: string;
    notes?: string;
    completed: boolean;
  }>;
  docLinks: Array<{
    id: string;
    title: string;
    url: string;
    category: ProjectDocLink['category'];
    notes?: string;
  }>;
  dealTeam: Array<{
    id: string;
    role: string;
    name: string;
    company?: string;
    phone?: string;
    email?: string;
  }>;
  updatedAt: string;
}

/**
 * Strictly strips every Team-Only list, item, whisper comment, message, milestone,
 * doc link, contact, PIN, and internal call log before data leaves the server.
 */
export function stripProjectForClient(doc: ProjectDocument): ClientPortalProject {
  const stages = PROJECT_STAGES[doc.type] || PROJECT_STAGES.internal;
  return {
    id: doc.id,
    title: doc.title,
    type: doc.type,
    stage: doc.stage || stages[0],
    stages,
    ownerAgent: doc.ownerAgent,
    clientName: doc.clientName,
    propertyAddress: doc.propertyAddress,
    todoLists: (doc.todoLists || [])
      .filter((l) => !l.archived && l.visibleToClient)
      .sort((a, b) => a.position - b.position)
      .map((l) => ({
        id: l.id,
        title: l.title,
        description: l.description,
        items: (l.items || [])
          .filter((it) => it.visibleToClient)
          .map((it) => ({
            id: it.id,
            title: it.title,
            notes: it.notes,
            completed: it.completed,
            completedBy: it.completedBy,
            completedAt: it.completedAt,
            assignee: it.assignee,
            dueDate: it.dueDate,
            clientCanCheck: it.clientCanCheck,
            comments: (it.comments || []).filter((c) => c.visibleToClient),
          })),
      })),
    messages: (doc.messages || [])
      .filter((m) => m.visibleToClient)
      .map((m) => ({
        id: m.id,
        title: m.title,
        category: m.category,
        body: m.body,
        authorName: m.authorName,
        pinned: m.pinned,
        comments: (m.comments || []).filter((c) => c.visibleToClient),
        createdAt: m.createdAt,
      })),
    milestones: (doc.milestones || [])
      .filter((ms) => ms.visibleToClient)
      .map((ms) => ({
        id: ms.id,
        title: ms.title,
        date: ms.date,
        notes: ms.notes,
        completed: ms.completed,
      })),
    docLinks: (doc.docLinks || [])
      .filter((d) => d.visibleToClient)
      .map((d) => ({
        id: d.id,
        title: d.title,
        url: d.url,
        category: d.category,
        notes: d.notes,
      })),
    dealTeam: (doc.dealTeam || [])
      .filter((c) => c.visibleToClient)
      .map((c) => ({
        id: c.id,
        role: c.role,
        name: c.name,
        company: c.company,
        phone: c.phone,
        email: c.email,
      })),
    updatedAt: doc.updatedAt,
  };
}

