import { ROUTES } from '@shared/constants/routes'

export interface MarketingPageLink {
  path: string
  title: string
  summary: string
  group: 'Features' | 'Use cases' | 'Guides'
}

export const MARKETING_PAGES: MarketingPageLink[] = [
  {
    path: ROUTES.FEATURE_MEETING_NOTES,
    title: 'Meeting notes',
    summary: 'Write notes inside the event they belong to and find them again from the calendar.',
    group: 'Features',
  },
  {
    path: ROUTES.FEATURE_CHANGE_NOTIFICATIONS,
    title: 'Change notifications',
    summary: 'One feed for new events, invitations and cancelled meetings across every connected account.',
    group: 'Features',
  },
  {
    path: ROUTES.FOR_FREELANCERS,
    title: 'For freelancers and consultants',
    summary: 'See every client Google account on one grid without asking anyone to share a calendar.',
    group: 'Use cases',
  },
  {
    path: ROUTES.GUIDE_MERGE_GOOGLE_CALENDARS,
    title: 'How to merge Google Calendars',
    summary: 'Every way to see several Google accounts in one place, and what each one costs you.',
    group: 'Guides',
  },
]
