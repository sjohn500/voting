import { AwardRole, RoleDefinition } from '../types/awards';

export const ADMIN_EMAIL = 'johnserahnaomi@gmail.com';

export const AWARD_ROLES: RoleDefinition[] = [
  {
    id: 'male_musician',
    fullTitle: 'All Outstanding Male Musician',
    shortLabel: 'Male Musician',
    discipline: 'Vocals & Multi-Instrument',
  },
  {
    id: 'female_musician',
    fullTitle: 'All Outstanding Female Musician',
    shortLabel: 'Female Musician',
    discipline: 'Vocals & Songcraft',
  },
  {
    id: 'drummer',
    fullTitle: 'All Outstanding Drummer',
    shortLabel: 'Drummer',
    discipline: 'Percussion & Timekeeping',
  },
  {
    id: 'bass_guitarist',
    fullTitle: 'All Outstanding Bass Guitarist',
    shortLabel: 'Bass Guitarist',
    discipline: 'Low-End & Harmony',
  },
];

export const ROLE_MAP: Record<AwardRole, RoleDefinition> = AWARD_ROLES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AwardRole, RoleDefinition>,
);
