export interface HourHabit {
  hour: number;
  cases: number;
  range: number | null;
}

export interface Weekday {
  day: number;
  cases: number;
  up: number;
  range: number;
  clear: boolean;
}

export interface MonthHabit {
  month: number;
  years: number;
  up: number;
  typical: number;
  best: number;
  worst: number;
  clear: boolean;
}

export interface MarketProfile {
  openHours: number[];
  dayRange: number | null;
  hours: HourHabit[];
  hoursFrom: number | null;
  weekdays: Weekday[];
  months: MonthHabit[];
  monthsFrom: number | null;
}

export interface MarketLinkSet {
  markets: string[];
  pairs: { a: string; b: string; value: number; days: number }[];
}
