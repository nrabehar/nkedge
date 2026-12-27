export interface BiasEvent {
  sourceId: string;
  code: string;
  title: string;
  subject: string;
  importance: number;
  scheduledAt: Date;
  actualAt: Date | null;
  firstActual: number | null;
  consensus: number | null;
  consensusAt: Date | null;
}

export interface ScoredEvent {
  subject: string;
  title: string;
  importance: number;
  scheduledAt: number;
  knownAt: number;
  z: number;
}

export interface BiasObservation {
  period: number;
  value: number;
  firstValue: number;
  availableAt: number;
  revisedAt: number | null;
}

export interface BiasSeries {
  key: string;
  subject: string;
  kind: string;
  observations: readonly BiasObservation[];
}

export interface ToneObservation {
  subject: string;
  kind: string;
  title: string;
  knownAt: number;
  score: number;
  confidence: number;
}

export interface UpcomingEvent {
  subject: string;
  title: string;
  scheduledAt: number;
  consensus: number;
  consensusAt: number;
}

export interface BiasDataset {
  events: readonly ScoredEvent[];
  upcoming: readonly UpcomingEvent[];
  series: readonly BiasSeries[];
  tones: readonly ToneObservation[];
}

export interface Driver {
  factor: string;
  title: string;
  at: string;
  value: number;
}
