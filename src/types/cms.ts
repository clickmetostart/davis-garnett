export interface QuickTodoItem {
  id: string;
  title: string;
  assignee: 'mark' | 'rachael' | 'both';
  dueDate?: string; // YYYY-MM-DD
  completed: boolean;
  googleTaskIds?: Partial<Record<'mark' | 'rachael', { taskListId: string; taskId: string }>>;
  createdAt: string;
}

export type CalendarEventCategory =
  | 'Showing'
  | 'Open House'
  | 'Inspection'
  | 'Closing'
  | 'Meeting'
  | 'Marketing'
  | 'Reminder';

export interface CalendarEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM or "10:00 AM"
  category: CalendarEventCategory;
  assignee: 'mark' | 'rachael' | 'both';
  projectId?: string;
  notes?: string;
  location?: string;
  googleEventId?: string;
  googleCalendarAccount?: 'mark' | 'rachael';
  googleHtmlLink?: string;
  meetLink?: string;
  attendees?: string[];
  completed: boolean;
  createdAt: string;
}

export type CmsContentType =
  | 'guide'
  | 'qa'
  | 'article'
  | 'event'
  | 'listing_spotlight'
  | 'featured_listing';

export type CmsStatus = 'draft' | 'scheduled' | 'published';

export type SocialPlatformKey =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'google_business'
  | 'nextdoor';

export interface SocialPlatformPack {
  caption: string;
  hashtags: string;
  firstComment: string;
  postedAt?: string;
}

export interface CmsPost {
  id: string;
  title: string;
  slug: string;
  contentType: CmsContentType;
  status: CmsStatus;
  scheduledFor?: string; // YYYY-MM-DD
  publishedAt?: string;
  authorName: string;
  excerpt: string;
  bodyMarkdown: string;
  heroImage?: string;
  seoTitle?: string;
  seoDescription?: string;
  linkedListingId?: string;
  emailSubject?: string;
  emailBody?: string;
  social: Partial<Record<SocialPlatformKey, SocialPlatformPack>>;
  createdAt: string;
  updatedAt: string;
}

export interface DripStep {
  dayOffset: number;
  subject: string;
  body: string;
}

export interface DripCampaign {
  id: string;
  name: string;
  audienceLabel: string;
  status: 'active' | 'paused';
  steps: DripStep[];
  enrolledCount: number;
  createdAt: string;
  updatedAt: string;
}

