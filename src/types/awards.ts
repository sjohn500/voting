export type AwardRole =
  | 'male_musician'
  | 'female_musician'
  | 'drummer'
  | 'bass_guitarist';

export type RoleFilter = 'all' | AwardRole;

export interface RoleDefinition {
  id: AwardRole;
  fullTitle: string;
  shortLabel: string;
  discipline: string;
}

export interface Nominee {
  id: string;
  ownerId: string;
  name: string;
  role: AwardRole;
  instrument: string;
  bio: string;
  imageKey: string;
  votes: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const NOMINEE_CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  ID_MAX: 64,
  NAME_MAX: 80,
  INSTRUMENT_MAX: 80,
  BIO_MAX: 400,
  IMAGE_KEY_MAX: 500,
  PORTRAIT_DATA_MAX: 90000,
} as const;
