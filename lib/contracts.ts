export const CATEGORIES = ["1ra", "2da", "3ra", "4ta", "5ta", "6ta", "7ta", "Fem C", "Fem D"] as const;
export const MODALITIES = ["Masculino", "Femenino", "Mixto"] as const;
export const TOURNAMENT_STATUSES = ["open", "closed", "completed", "cancelled"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Modality = (typeof MODALITIES)[number];
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];
export type Role = "player" | "club";

export interface Player {
  id: string;
  name: string;
  role: Role;
  clubName: string | null;
  category: Category | null;
  declaredCategory: Category | null;
  suggestedCategory: Category | null;
  points: number;
  votesReceived: number;
  rank: number | null;
  isSample: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  clubName: string;
  location: string;
  description: string;
  startsAt: string;
  category: Category;
  modality: Modality;
  capacity: number;
  enrolledCount: number;
  status: TournamentStatus;
  isSample: boolean;
  isOwned: boolean;
}

export interface Vote {
  playerId: string;
  category: Category;
  updatedAt: string;
}

export interface Entry {
  tournamentId: string;
  playerId: string;
  playerName: string;
  place: number | null;
}

export interface PadelState {
  viewer: Player | null;
  players: Player[];
  tournaments: Tournament[];
  votes: Vote[];
  entries: Entry[];
}

export interface ProfileInput {
  declaredCategory: Category;
}

export type VoteInput = Omit<Vote, "updatedAt">;

export interface TournamentInput {
  name: string;
  location: string;
  description?: string;
  startsAt: string;
  category: Category;
  modality: Modality;
  capacity: number;
}

export interface EnrollInput {
  tournamentId: string;
}

export interface TournamentStatusInput extends EnrollInput {
  status: TournamentStatus;
}

export interface ResultInput extends EnrollInput {
  playerId: string;
  place: number | null;
}

export interface ApiError {
  error: string;
}
