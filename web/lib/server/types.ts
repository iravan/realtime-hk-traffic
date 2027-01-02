export interface Stop {
  id: string;
  mode: string;
  name: string;
  nameTc?: string;
  nameEn?: string;
  latitude: number;
  longitude: number;
  mtrCode?: string;
  mtrLines: string[];
  /** Ids of stops that share this exact coordinate so one pin merges every feed. */
  memberIds: string[];
}

export interface StopOut {
  id: string;
  mode: string;
  name: string;
  name_tc?: string;
  name_en?: string;
  latitude: number;
  longitude: number;
}

export interface Row {
  route: string;
  destination: string;
  minutes?: number;
  time?: string;
  /** The minibus has not left its first stop. */
  not_departed?: boolean;
  /** Ferry operator code: sun, hkkf, star, tsuiwah. */
  operator?: string;
}

export interface Snapshot {
  fetched_at: string;
  live: boolean;
  status?: string;
  note?: string;
  rows: Row[];
}

export interface RouteEnds {
  originTc: string;
  originEn: string;
  destTc: string;
  destEn: string;
}

export interface FerrySailing {
  op: string;
  route: string;
  direction?: string;
  label: string;
  destination: string;
}
