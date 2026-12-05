export type FundRow = {
  scheme_code: number;
  scheme_name: string;
  fund_house: string | null;
  amfi_category: string | null;
  role_label: string | null;
  benchmark_key: string | null;
  benchmark_stated: string | null;
  peer_group_key: string | null;
  units: number | null;
  invested_amount: number | null;
  is_active: boolean;
  display_order: number;
  added_at: string;
};

export type BenchmarkRow = {
  key: string;
  name: string;
  provider: "yahoo" | "yahoo_fx" | "none";
  symbol: string | null;
  fx_symbol: string | null;
  is_proxy: boolean;
  is_tri: boolean;
  note: string | null;
};

export type PeerGroupRow = {
  key: string;
  label: string;
  amfi_category: string;
  name_filter: string | null;
  member_codes: number[];
  method: string;
  updated_at: string;
};

export type JobRunRow = {
  id: string;
  job: string;
  trigger: string;
  status: "running" | "success" | "partial" | "failed";
  started_at: string;
  finished_at: string | null;
  detail: Record<string, unknown> | null;
};

export const MARKET_INDICES = [
  { key: "NIFTY50", label: "Nifty 50", plain: "India's 50 biggest companies" },
  { key: "MIDCAP150", label: "Nifty Midcap 150", plain: "The next 150 mid-sized companies" },
  { key: "SMALLCAP100", label: "Nifty Smallcap 100", plain: "100 smaller, faster-moving companies" },
] as const;
