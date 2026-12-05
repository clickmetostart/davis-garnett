/**
 * Persistent KV store backed by Upstash Redis using `dg:` key prefixes
 * so `redis-coral-ridge` can safely isolate Davis & Garnett data from other apps.
 * Falls back to local `src/data/*.json` when Redis env vars are absent.
 */

import { Redis } from '@upstash/redis';
import fs from 'fs/promises';
import path from 'path';
import { CRM_SEED_LABELS } from '@/lib/inquiries';
import {
  summarizeProject,
  type ProjectDocument,
  type ProjectSummary,
} from '@/types/projects';
import type {
  CalendarEventItem,
  CmsPost,
  DripCampaign,
  QuickTodoItem,
} from '@/types/cms';

let _redis: Redis | null | undefined;

function getRedis(): Redis | null {
  if (_redis !== undefined) return _redis;

  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.STORAGE_KV_REST_API_URL ||
    process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.STORAGE_KV_REST_API_TOKEN ||
    process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    _redis = null;
    return null;
  }

  _redis = new Redis({ url, token });
  return _redis;
}

export const KEYS = {
  leads: 'dg:leads',
  labels: 'dg:labels',
  settings: 'dg:settings',
  listings: 'dg:listings',
  threads: 'dg:threads',
  imageReviews: 'dg:image_reviews',
  projectsIndex: 'dg:projects:index',
  projectPrefix: 'dg:project:',
  portalTokenPrefix: 'dg:portal_token:',
  quickTodos: 'dg:quick_todos',
  calendarEvents: 'dg:calendar_events',
  cmsContent: 'dg:cms_content',
  drips: 'dg:drips',
  mediaPrefix: 'dg:media:',
  gmailTokenPrefix: 'dg:gmail_tokens:',
  clientChatPrefix: 'dg:client_chat:',
  chatTokenPrefix: 'dg:chat_token:',
  users: 'dg:users',
  loftyToken: 'dg:lofty_token',
  listingFolders: 'dg:listing_folders',
  officeLocations: 'dg:office_locations',
  brandAssets: 'dg:brand_assets',
  signaturePrefix: 'dg:signature:',
} as const;

async function readSeedJson<T>(filename: string, fallback: T): Promise<T> {
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', filename);
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function kvGet<T>(key: string, seedFilename: string, fallback: T): Promise<T> {
  const redis = getRedis();
  if (!redis) {
    return readSeedJson<T>(seedFilename, fallback);
  }

  try {
    const val = await redis.get<T>(key);
    if (val === null || val === undefined) {
      const seed = await readSeedJson<T>(seedFilename, fallback);
      await redis.set(key, seed);
      return seed;
    }
    return val;
  } catch (err) {
    console.error(`Redis kvGet(${key}) error, falling back to local seed:`, err);
    return readSeedJson<T>(seedFilename, fallback);
  }
}

async function kvSet<T>(key: string, seedFilename: string, value: T): Promise<void> {
  const redis = getRedis();
  if (redis) {
    await redis.set(key, value);
    return;
  }
  // Local dev fallback only when Redis is not configured
  const filePath = path.join(process.cwd(), 'src', 'data', seedFilename);
  await fs.writeFile(filePath, JSON.stringify(value, null, 2));
}

export async function kv_getLeads(): Promise<any[]> {
  return kvGet<any[]>(KEYS.leads, 'leads.json', []);
}

export async function kv_setLeads(leads: any[]): Promise<void> {
  return kvSet(KEYS.leads, 'leads.json', leads);
}

export async function kv_getLabels(): Promise<any[]> {
  const existing = await kvGet<any[]>(KEYS.labels, 'labels.json', CRM_SEED_LABELS);
  // Ensure the 8 Davis & Garnett inquiry categories exist and match colors cleanly
  const byName = new Map(existing.map((l: any) => [l.name, l]));
  let updated = false;
  for (const seedLabel of CRM_SEED_LABELS) {
    const found = byName.get(seedLabel.name);
    if (!found) {
      existing.push(seedLabel);
      updated = true;
    } else if (found.color !== seedLabel.color) {
      found.color = seedLabel.color;
      found.isSystem = true;
      updated = true;
    }
  }
  if (updated) {
    await kv_setLabels(existing);
  }
  return existing;
}

export async function kv_setLabels(labels: any[]): Promise<void> {
  return kvSet(KEYS.labels, 'labels.json', labels);
}

export async function kv_getSettings(): Promise<Record<string, any>> {
  return kvGet<Record<string, any>>(KEYS.settings, 'settings.json', {
    onboarding: {},
    formRouting: {},
  });
}

export async function kv_setSettings(settings: Record<string, any>): Promise<void> {
  return kvSet(KEYS.settings, 'settings.json', settings);
}

export async function kv_getListings(): Promise<any[]> {
  return kvGet<any[]>(KEYS.listings, 'listings.json', []);
}

export async function kv_setListings(listings: any[]): Promise<void> {
  return kvSet(KEYS.listings, 'listings.json', listings);
}

export async function kv_getThreads(): Promise<any[]> {
  return kvGet<any[]>(KEYS.threads, 'web_inbox.json', []);
}

export async function kv_setThreads(threads: any[]): Promise<void> {
  return kvSet(KEYS.threads, 'web_inbox.json', threads);
}

export interface ImageReviewRecord {
  status: 'approved' | 'flagged' | 'placeholder_queued' | 'replaced' | 'unreviewed';
  note?: string;
  replacementUrl?: string;
  usePlaceholder?: boolean;
  updatedAt: string;
}

export async function kv_getImageReviews(): Promise<Record<string, ImageReviewRecord>> {
  return kvGet<Record<string, ImageReviewRecord>>(KEYS.imageReviews, 'image_reviews.json', {});
}

export async function kv_setImageReviews(reviews: Record<string, ImageReviewRecord>): Promise<void> {
  return kvSet(KEYS.imageReviews, 'image_reviews.json', reviews);
}

/* ── ClickMe Basecamp Client Projects Store ── */

interface LocalProjectsStore {
  index: ProjectSummary[];
  projects: Record<string, ProjectDocument>;
  tokens: Record<string, string>;
}

const LOCAL_PROJECTS_FILE = 'projects_store.json';

async function readLocalProjectsStore(): Promise<LocalProjectsStore> {
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', LOCAL_PROJECTS_FILE);
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      index: Array.isArray(parsed?.index) ? parsed.index : [],
      projects: parsed?.projects && typeof parsed.projects === 'object' ? parsed.projects : {},
      tokens: parsed?.tokens && typeof parsed.tokens === 'object' ? parsed.tokens : {},
    };
  } catch {
    return { index: [], projects: {}, tokens: {} };
  }
}

async function writeLocalProjectsStore(store: LocalProjectsStore): Promise<void> {
  const filePath = path.join(process.cwd(), 'src', 'data', LOCAL_PROJECTS_FILE);
  await fs.writeFile(filePath, JSON.stringify(store, null, 2));
}

export async function kv_getProjectsIndex(): Promise<ProjectSummary[]> {
  const redis = getRedis();
  if (!redis) {
    const store = await readLocalProjectsStore();
    return store.index;
  }
  try {
    const val = await redis.get<ProjectSummary[]>(KEYS.projectsIndex);
    return Array.isArray(val) ? val : [];
  } catch (err) {
    console.error('Redis kv_getProjectsIndex error:', err);
    return [];
  }
}

export async function kv_getProject(id: string): Promise<ProjectDocument | null> {
  const redis = getRedis();
  if (!redis) {
    const store = await readLocalProjectsStore();
    return store.projects[id] || null;
  }
  try {
    const val = await redis.get<ProjectDocument>(`${KEYS.projectPrefix}${id}`);
    return val || null;
  } catch (err) {
    console.error(`Redis kv_getProject(${id}) error:`, err);
    return null;
  }
}

export async function kv_getAllProjects(): Promise<ProjectDocument[]> {
  const index = await kv_getProjectsIndex();
  if (index.length === 0) return [];
  const results = await Promise.all(index.map((s) => kv_getProject(s.id)));
  return results.filter((p): p is ProjectDocument => p !== null);
}

export async function kv_saveProject(project: ProjectDocument): Promise<void> {
  const summary = summarizeProject(project);
  const redis = getRedis();

  if (!redis) {
    const store = await readLocalProjectsStore();
    store.projects[project.id] = project;
    store.tokens[project.access.shareToken] = project.id;
    const idxPos = store.index.findIndex((s) => s.id === project.id);
    if (idxPos >= 0) store.index[idxPos] = summary;
    else store.index.unshift(summary);
    await writeLocalProjectsStore(store);
    return;
  }

  await Promise.all([
    redis.set(`${KEYS.projectPrefix}${project.id}`, project),
    redis.set(`${KEYS.portalTokenPrefix}${project.access.shareToken}`, { projectId: project.id }),
  ]);

  const index = await kv_getProjectsIndex();
  const idxPos = index.findIndex((s) => s.id === project.id);
  if (idxPos >= 0) index[idxPos] = summary;
  else index.unshift(summary);
  await redis.set(KEYS.projectsIndex, index);
}

export async function kv_rotatePortalToken(
  projectId: string,
  oldToken: string,
  newToken: string
): Promise<void> {
  const redis = getRedis();
  if (!redis) {
    const store = await readLocalProjectsStore();
    if (oldToken) delete store.tokens[oldToken];
    store.tokens[newToken] = projectId;
    await writeLocalProjectsStore(store);
    return;
  }

  if (oldToken) {
    await redis.del(`${KEYS.portalTokenPrefix}${oldToken}`);
  }
  await redis.set(`${KEYS.portalTokenPrefix}${newToken}`, { projectId });
}

export async function kv_resolvePortalToken(token: string): Promise<ProjectDocument | null> {
  if (!token) return null;
  const redis = getRedis();
  if (!redis) {
    const store = await readLocalProjectsStore();
    const projectId = store.tokens[token];
    return projectId ? store.projects[projectId] || null : null;
  }

  try {
    const mapping = await redis.get<{ projectId: string }>(`${KEYS.portalTokenPrefix}${token}`);
    if (!mapping?.projectId) return null;
    const doc = await kv_getProject(mapping.projectId);
    if (!doc || doc.access.shareToken !== token) return null;
    return doc;
  } catch (err) {
    console.error('Redis kv_resolvePortalToken error:', err);
    return null;
  }
}

export async function kv_deleteProject(id: string): Promise<void> {
  const existing = await kv_getProject(id);
  const redis = getRedis();

  if (!redis) {
    const store = await readLocalProjectsStore();
    if (existing?.access?.shareToken) {
      delete store.tokens[existing.access.shareToken];
    }
    delete store.projects[id];
    store.index = store.index.filter((s) => s.id !== id);
    await writeLocalProjectsStore(store);
    return;
  }

  if (existing?.access?.shareToken) {
    await redis.del(`${KEYS.portalTokenPrefix}${existing.access.shareToken}`);
  }
  await redis.del(`${KEYS.projectPrefix}${id}`);
  const index = await kv_getProjectsIndex();
  await redis.set(
    KEYS.projectsIndex,
    index.filter((s) => s.id !== id)
  );
}

/* ── Quick Daily To-Dos, Calendar Events, Marketing CMS & Drips ── */

export async function kv_getQuickTodos(): Promise<QuickTodoItem[]> {
  return kvGet<QuickTodoItem[]>(KEYS.quickTodos, 'quick_todos.json', []);
}

export async function kv_setQuickTodos(todos: QuickTodoItem[]): Promise<void> {
  return kvSet(KEYS.quickTodos, 'quick_todos.json', todos);
}

export async function kv_getCalendarEvents(): Promise<CalendarEventItem[]> {
  return kvGet<CalendarEventItem[]>(KEYS.calendarEvents, 'calendar_events.json', []);
}

export async function kv_setCalendarEvents(events: CalendarEventItem[]): Promise<void> {
  return kvSet(KEYS.calendarEvents, 'calendar_events.json', events);
}

export async function kv_getCmsPosts(): Promise<CmsPost[]> {
  return kvGet<CmsPost[]>(KEYS.cmsContent, 'cms_content.json', []);
}

export async function kv_setCmsPosts(posts: CmsPost[]): Promise<void> {
  return kvSet(KEYS.cmsContent, 'cms_content.json', posts);
}

export async function kv_getDrips(): Promise<DripCampaign[]> {
  return kvGet<DripCampaign[]>(KEYS.drips, 'drips.json', []);
}

export async function kv_setDrips(drips: DripCampaign[]): Promise<void> {
  return kvSet(KEYS.drips, 'drips.json', drips);
}

/* ── Persistent Media Store (Marketing Studio & Site Photo Review) ── */

export interface StoredMedia {
  id: string;
  mimeType: string;
  base64: string;
  filename: string;
  prompt?: string;
  source: 'ai' | 'upload';
  createdAt: string;
}

const LOCAL_MEDIA_FILE = 'media_store.json';

async function readLocalMediaStore(): Promise<Record<string, StoredMedia>> {
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', LOCAL_MEDIA_FILE);
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredMedia>) : {};
  } catch {
    return {};
  }
}

async function writeLocalMediaStore(store: Record<string, StoredMedia>): Promise<void> {
  try {
    const dataDir = path.join(process.cwd(), 'src', 'data');
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(path.join(dataDir, LOCAL_MEDIA_FILE), JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.warn(`Local media write fallback failed for ${LOCAL_MEDIA_FILE}:`, err);
  }
}

export async function kv_saveMedia(media: StoredMedia): Promise<void> {
  const safeId = media.id.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) {
    throw new Error('Invalid media id');
  }
  const normalized: StoredMedia = { ...media, id: safeId };
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(`${KEYS.mediaPrefix}${safeId}`, normalized);
      return;
    } catch (err) {
      console.error(`Redis SET failed for ${KEYS.mediaPrefix}${safeId}:`, err);
    }
  }
  const store = await readLocalMediaStore();
  store[safeId] = normalized;
  await writeLocalMediaStore(store);
}

export async function kv_getMedia(id: string): Promise<StoredMedia | null> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<StoredMedia>(`${KEYS.mediaPrefix}${safeId}`);
      if (val && typeof val === 'object' && val.base64) {
        return val;
      }
    } catch (err) {
      console.error(`Redis GET failed for ${KEYS.mediaPrefix}${safeId}:`, err);
    }
  }
  const store = await readLocalMediaStore();
  return store[safeId] || null;
}

/* ── Per-Advisor Google Workspace / Gmail OAuth Token Store ── */

export type GmailAdvisorKey = 'mark' | 'rachael';

export interface GmailConnectionRecord {
  advisorKey: GmailAdvisorKey;
  email: string;
  refreshToken: string;
  accessToken?: string;
  expiryDate?: number;
  scope?: string;
  connectedAt: string;
  connectedBy?: string;
}

const LOCAL_GMAIL_FILE = 'gmail_tokens.json';

async function readLocalGmailStore(): Promise<Partial<Record<GmailAdvisorKey, GmailConnectionRecord>>> {
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', LOCAL_GMAIL_FILE);
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeLocalGmailStore(
  store: Partial<Record<GmailAdvisorKey, GmailConnectionRecord>>
): Promise<void> {
  try {
    const dataDir = path.join(process.cwd(), 'src', 'data');
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(path.join(dataDir, LOCAL_GMAIL_FILE), JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.warn(`Local Gmail token write fallback failed:`, err);
  }
}

export async function kv_getGmailConnection(
  advisorKey: GmailAdvisorKey
): Promise<GmailConnectionRecord | null> {
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<GmailConnectionRecord>(`${KEYS.gmailTokenPrefix}${advisorKey}`);
      if (val && typeof val === 'object' && val.refreshToken) {
        return val;
      }
    } catch (err) {
      console.error(`Redis GET failed for ${KEYS.gmailTokenPrefix}${advisorKey}:`, err);
    }
  }
  const store = await readLocalGmailStore();
  return store[advisorKey] || null;
}

export async function kv_setGmailConnection(record: GmailConnectionRecord): Promise<void> {
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(`${KEYS.gmailTokenPrefix}${record.advisorKey}`, record);
      return;
    } catch (err) {
      console.error(`Redis SET failed for ${KEYS.gmailTokenPrefix}${record.advisorKey}:`, err);
    }
  }
  const store = await readLocalGmailStore();
  store[record.advisorKey] = record;
  await writeLocalGmailStore(store);
}

export async function kv_deleteGmailConnection(advisorKey: GmailAdvisorKey): Promise<void> {
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(`${KEYS.gmailTokenPrefix}${advisorKey}`);
      return;
    } catch (err) {
      console.error(`Redis DEL failed for ${KEYS.gmailTokenPrefix}${advisorKey}:`, err);
    }
  }
  const store = await readLocalGmailStore();
  delete store[advisorKey];
  await writeLocalGmailStore(store);
}

export async function kv_getAllGmailConnections(): Promise<
  Record<GmailAdvisorKey, GmailConnectionRecord | null>
> {
  const [mark, rachael] = await Promise.all([
    kv_getGmailConnection('mark'),
    kv_getGmailConnection('rachael'),
  ]);
  return { mark, rachael };
}

/* ── Opt-In VIP Client Instant Messaging Store ── */

export interface ClientChatMessage {
  id: string;
  sender: 'client' | 'advisor';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface ClientChatThread {
  leadId: string;
  token: string;
  enabled: boolean;
  messages: ClientChatMessage[];
  unreadForTeam: number;
  updatedAt: string;
  enabledAt?: string;
}

const LOCAL_CLIENT_CHATS_FILE = 'client_chats.json';

interface LocalClientChatsStore {
  byLead: Record<string, ClientChatThread>;
  tokens: Record<string, string>;
}

async function readLocalClientChatsStore(): Promise<LocalClientChatsStore> {
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', LOCAL_CLIENT_CHATS_FILE);
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      byLead: parsed?.byLead && typeof parsed.byLead === 'object' ? parsed.byLead : {},
      tokens: parsed?.tokens && typeof parsed.tokens === 'object' ? parsed.tokens : {},
    };
  } catch {
    return { byLead: {}, tokens: {} };
  }
}

async function writeLocalClientChatsStore(store: LocalClientChatsStore): Promise<void> {
  try {
    const dirPath = path.join(process.cwd(), 'src', 'data');
    await fs.mkdir(dirPath, { recursive: true });
    await fs.writeFile(
      path.join(dirPath, LOCAL_CLIENT_CHATS_FILE),
      JSON.stringify(store, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn(`Unable to write local ${LOCAL_CLIENT_CHATS_FILE}:`, err);
  }
}

export async function kv_getClientChat(leadId: string): Promise<ClientChatThread | null> {
  const key = `${KEYS.clientChatPrefix}${String(leadId)}`;
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<ClientChatThread>(key);
      if (val && typeof val === 'object') return val;
    } catch (err) {
      console.error(`Redis GET failed for ${key}:`, err);
    }
  }
  const store = await readLocalClientChatsStore();
  return store.byLead[String(leadId)] || null;
}

export async function kv_saveClientChat(thread: ClientChatThread): Promise<void> {
  const leadKey = String(thread.leadId);
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(`${KEYS.clientChatPrefix}${leadKey}`, thread);
      if (thread.token) {
        await redis.set(`${KEYS.chatTokenPrefix}${thread.token}`, leadKey);
      }
      return;
    } catch (err) {
      console.error(`Redis SET failed for ${KEYS.clientChatPrefix}${leadKey}:`, err);
    }
  }
  const store = await readLocalClientChatsStore();
  store.byLead[leadKey] = thread;
  if (thread.token) {
    store.tokens[thread.token] = leadKey;
  }
  await writeLocalClientChatsStore(store);
}

export async function kv_resolveChatToken(token: string): Promise<string | null> {
  if (!token) return null;
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<string>(`${KEYS.chatTokenPrefix}${token}`);
      if (val) return String(val);
    } catch (err) {
      console.error(`Redis GET failed for ${KEYS.chatTokenPrefix}${token}:`, err);
    }
  }
  const store = await readLocalClientChatsStore();
  return store.tokens[token] || null;
}

export async function kv_deleteChatToken(token: string): Promise<void> {
  if (!token) return;
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(`${KEYS.chatTokenPrefix}${token}`);
      return;
    } catch (err) {
      console.error(`Redis DEL failed for ${KEYS.chatTokenPrefix}${token}:`, err);
    }
  }
  const store = await readLocalClientChatsStore();
  delete store.tokens[token];
  await writeLocalClientChatsStore(store);
}

/* ── Users & Auth Alias Matching ── */

export async function kv_getUsers(): Promise<any[]> {
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<any[]>(KEYS.users);
      if (Array.isArray(val) && val.length > 0) return val;
      const seedObj = await readSeedJson<{ users?: any[] } | any[]>('users.json', { users: [] });
      const seed = Array.isArray(seedObj) ? seedObj : seedObj.users || [];
      await redis.set(KEYS.users, seed);
      return seed;
    } catch (err) {
      console.error('Redis kv_getUsers error:', err);
    }
  }
  const seedObj = await readSeedJson<{ users?: any[] } | any[]>('users.json', { users: [] });
  return Array.isArray(seedObj) ? seedObj : seedObj.users || [];
}

export async function kv_setUsers(users: any[]): Promise<void> {
  const redis = getRedis();
  if (redis) {
    await redis.set(KEYS.users, users);
    return;
  }
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', 'users.json');
    await fs.writeFile(filePath, JSON.stringify({ users }, null, 2), 'utf8');
  } catch (err) {
    console.warn('Unable to write local users.json:', err);
  }
}

export function findUserByEmailOrAlias(users: any[], email?: string | null): any | null {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return null;
  const exact = users.find((u: any) => String(u?.email || '').toLowerCase() === clean);
  if (exact) return exact;

  const isMark =
    clean === 'mark@davisgarnettsells.com' ||
    clean === 'msdavis118@gmail.com' ||
    clean.split('@')[0]?.includes('mark');
  if (isMark) {
    return (
      users.find((u: any) => {
        const e = String(u?.email || '').toLowerCase();
        return e === 'mark@davisgarnettsells.com' || e === 'msdavis118@gmail.com';
      }) || null
    );
  }

  const isRachael =
    clean === 'rachael@davisgarnettsells.com' ||
    clean === 'rachaellgarnett@gmail.com' ||
    clean.split('@')[0]?.includes('rachael');
  if (isRachael) {
    return (
      users.find((u: any) => {
        const e = String(u?.email || '').toLowerCase();
        return e === 'rachael@davisgarnettsells.com' || e === 'rachaellgarnett@gmail.com';
      }) || null
    );
  }

  return null;
}

/* ── Lofty Token Store ── */

export interface LoftyTokenRecord {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  timestamp: number;
}

export async function kv_getLoftyToken(): Promise<LoftyTokenRecord | null> {
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<LoftyTokenRecord>(KEYS.loftyToken);
      if (val && val.access_token) return val;
    } catch (err) {
      console.error('Redis kv_getLoftyToken error:', err);
    }
  }
  const seed = await readSeedJson<LoftyTokenRecord | null>('loftyToken.json', null);
  return seed && seed.access_token ? seed : null;
}

export async function kv_setLoftyToken(record: LoftyTokenRecord): Promise<void> {
  const redis = getRedis();
  if (redis) {
    await redis.set(KEYS.loftyToken, record);
    return;
  }
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', 'loftyToken.json');
    await fs.writeFile(filePath, JSON.stringify(record, null, 2), 'utf8');
  } catch (err) {
    console.warn('Unable to write local loftyToken.json:', err);
  }
}

export async function kv_deleteLoftyToken(): Promise<void> {
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(KEYS.loftyToken);
      return;
    } catch (err) {
      console.error('Redis kv_deleteLoftyToken error:', err);
    }
  }
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', 'loftyToken.json');
    await fs.unlink(filePath);
  } catch {
    // ignore if absent
  }
}

/* ── Listing Folders Store ── */

const DEFAULT_LISTING_FOLDERS = ['Website Featured', 'Website Normal'];

export async function kv_getListingFolders(): Promise<string[]> {
  return kvGet<string[]>(KEYS.listingFolders, 'listingFolders.json', DEFAULT_LISTING_FOLDERS);
}

export async function kv_setListingFolders(folders: string[]): Promise<void> {
  return kvSet(KEYS.listingFolders, 'listingFolders.json', folders);
}

/* ── Office & Google Locations Store ── */

export interface OfficeLocationRecord {
  id: string;
  title: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  hours?: string;
  googleMapsUrl?: string;
  googleReviewUrl?: string;
  isPrimary?: boolean;
}

const DEFAULT_OFFICE_LOCATIONS: OfficeLocationRecord[] = [
  {
    id: 'carrollwood-hq',
    title: 'Davis & Garnett · Align Right Realty Carrollwood',
    street: '3903 Northdale Blvd Suite 115W',
    city: 'Tampa',
    state: 'FL',
    zip: '33624',
    phone: '727-808-3344',
    hours: 'Mon–Sun 8:00 AM – 7:00 PM',
    googleMapsUrl: 'https://maps.google.com/?q=3903+Northdale+Blvd+Suite+115W+Tampa+FL+33624',
    googleReviewUrl: 'https://g.page/r/davisgarnettsells/review',
    isPrimary: true,
  },
];

export async function kv_getOfficeLocations(): Promise<OfficeLocationRecord[]> {
  return kvGet<OfficeLocationRecord[]>(
    KEYS.officeLocations,
    'office_locations.json',
    DEFAULT_OFFICE_LOCATIONS
  );
}

export async function kv_setOfficeLocations(locations: OfficeLocationRecord[]): Promise<void> {
  return kvSet(KEYS.officeLocations, 'office_locations.json', locations);
}

/* ── Brand Assets KV Store (for serverless uploads/folders) ── */

export interface KvBrandAssetFile {
  id: string;
  name: string;
  folder: string;
  url: string;
  size: number;
  type: string;
  createdAt: string;
}

export interface KvBrandAssetsStore {
  folders: string[];
  files: KvBrandAssetFile[];
}

export async function kv_getBrandAssets(): Promise<KvBrandAssetsStore> {
  return kvGet<KvBrandAssetsStore>(KEYS.brandAssets, 'brand_assets.json', {
    folders: [],
    files: [],
  });
}

export async function kv_setBrandAssets(store: KvBrandAssetsStore): Promise<void> {
  return kvSet(KEYS.brandAssets, 'brand_assets.json', store);
}

/* ── Email Signature KV Store ── */

export interface EmailSignatureRecord {
  signature: string;
  signatureData: any;
  updatedAt?: string;
}

export async function kv_getEmailSignature(advisorKey: string): Promise<EmailSignatureRecord> {
  const safeKey = advisorKey.replace(/[^a-zA-Z0-9_-]/g, '') || 'admin';
  const redis = getRedis();
  if (redis) {
    try {
      const val = await redis.get<EmailSignatureRecord>(`${KEYS.signaturePrefix}${safeKey}`);
      if (val && typeof val === 'object') return val;
    } catch (err) {
      console.error('Redis kv_getEmailSignature error:', err);
    }
  }
  const store = await readSeedJson<Record<string, EmailSignatureRecord>>('signatures.json', {});
  return store[safeKey] || { signature: '', signatureData: null };
}

export async function kv_setEmailSignature(
  advisorKey: string,
  record: EmailSignatureRecord
): Promise<void> {
  const safeKey = advisorKey.replace(/[^a-zA-Z0-9_-]/g, '') || 'admin';
  const payload = { ...record, updatedAt: new Date().toISOString() };
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(`${KEYS.signaturePrefix}${safeKey}`, payload);
      return;
    } catch (err) {
      console.error('Redis kv_setEmailSignature error:', err);
    }
  }
  try {
    const filePath = path.join(process.cwd(), 'src', 'data', 'signatures.json');
    const existing = await readSeedJson<Record<string, EmailSignatureRecord>>('signatures.json', {});
    existing[safeKey] = payload;
    await fs.writeFile(filePath, JSON.stringify(existing, null, 2), 'utf8');
  } catch (err) {
    console.warn('Unable to write local signatures.json:', err);
  }
}

