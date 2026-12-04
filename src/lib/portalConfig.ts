export interface PortalAdvisor {
  key: 'mark' | 'rachael';
  name: string;
  firstName: string;
  role: string;
  license: string;
  phone: string;
  email: string;
  profilePath: string;
}

export interface PortalConfig {
  brandName: string;
  shortName: string;
  brokerageName: string;
  siteUrl: string;
  kvPrefix: string;
  indexNowKey: string;
  supportEmail: string;
  officeAddress: string;
  advisors: PortalAdvisor[];
  enabledContentTypes: Array<
    'article' | 'guide' | 'question' | 'event' | 'listing' | 'featured_listing'
  >;
}

export const PORTAL_CONFIG: PortalConfig = {
  brandName: 'Davis & Garnett Real Estate Advisors',
  shortName: 'Davis & Garnett',
  brokerageName: 'Align Right Realty Carrollwood',
  siteUrl: 'https://www.davisgarnettsells.com',
  kvPrefix: 'dg',
  indexNowKey: '09302b7fe38476e69ab537321e8efd2e',
  supportEmail: 'list@davisgarnettsells.com',
  officeAddress: '3903 Northdale Blvd Suite 115W, Tampa, FL 33624',
  advisors: [
    {
      key: 'mark',
      name: 'Mark Davis',
      firstName: 'Mark',
      role: 'REALTOR® · Commercial & Residential Advisor',
      license: 'FL Lic. BK3209459',
      phone: '941-737-4127',
      email: 'mark@davisgarnettsells.com',
      profilePath: '/about/mark-davis',
    },
    {
      key: 'rachael',
      name: 'Rachael Garnett',
      firstName: 'Rachael',
      role: 'REALTOR® · Commercial & Residential Advisor',
      license: 'FL Lic. SL3378601',
      phone: '727-808-3344',
      email: 'rachael@davisgarnettsells.com',
      profilePath: '/about/rachael-garnett',
    },
  ],
  enabledContentTypes: [
    'article',
    'guide',
    'question',
    'event',
    'listing',
    'featured_listing',
  ],
};

export function getAdvisorByOwner(owner: 'mark' | 'rachael' | 'both'): PortalAdvisor[] {
  if (owner === 'mark') return [PORTAL_CONFIG.advisors[0]];
  if (owner === 'rachael') return [PORTAL_CONFIG.advisors[1]];
  return PORTAL_CONFIG.advisors;
}

