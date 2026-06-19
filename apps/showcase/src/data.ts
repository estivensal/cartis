export interface Company {
  id: number;
  name: string;
  ticker: string;
  sector: string;
  revenue: number; // in $M
  growth: number; // YoY %
  margin: number; // %
  employees: number;
  status: "active" | "watchlist" | "declining";
}

export const COMPANIES: Company[] = [
  { id: 1, name: "Meridian Systems", ticker: "MSYS", sector: "Technology", revenue: 4821, growth: 23.4, margin: 34.2, employees: 12400, status: "active" },
  { id: 2, name: "Vantage Analytics", ticker: "VANG", sector: "Finance", revenue: 2340, growth: 15.1, margin: 41.8, employees: 3200, status: "active" },
  { id: 3, name: "Axiom Health", ticker: "AXHC", sector: "Healthcare", revenue: 1890, growth: -3.2, margin: 18.5, employees: 8700, status: "watchlist" },
  { id: 4, name: "Apex Logistics", ticker: "APLX", sector: "Industrials", revenue: 3450, growth: 8.7, margin: 12.3, employees: 24000, status: "active" },
  { id: 5, name: "Solara Energy", ticker: "SLRE", sector: "Energy", revenue: 5120, growth: 41.2, margin: 28.9, employees: 5600, status: "active" },
  { id: 6, name: "Nexus Capital", ticker: "NXCP", sector: "Finance", revenue: 1230, growth: -8.1, margin: 52.1, employees: 890, status: "declining" },
  { id: 7, name: "Citadel Robotics", ticker: "CTDR", sector: "Technology", revenue: 890, growth: 67.3, margin: 22.4, employees: 1200, status: "active" },
  { id: 8, name: "Harbor Marine", ticker: "HRMR", sector: "Industrials", revenue: 2100, growth: 4.5, margin: 9.8, employees: 18000, status: "watchlist" },
  { id: 9, name: "Quantum Bio", ticker: "QNTB", sector: "Healthcare", revenue: 450, growth: 89.2, margin: 15.3, employees: 340, status: "active" },
  { id: 10, name: "Stratos Media", ticker: "STMS", sector: "Communications", revenue: 3780, growth: 12.8, margin: 31.7, employees: 9200, status: "active" },
  { id: 11, name: "Cerulean Mining", ticker: "CERM", sector: "Materials", revenue: 6720, growth: -1.4, margin: 8.9, employees: 45000, status: "watchlist" },
  { id: 12, name: "Flux Semiconductors", ticker: "FLXS", sector: "Technology", revenue: 2890, growth: 34.6, margin: 44.8, employees: 4100, status: "active" },
  { id: 13, name: "Renova Power", ticker: "RNVP", sector: "Energy", revenue: 1560, growth: 28.9, margin: 21.3, employees: 2800, status: "active" },
  { id: 14, name: "Delphi Insurance", ticker: "DLPH", sector: "Finance", revenue: 4200, growth: 6.3, margin: 18.9, employees: 11500, status: "active" },
  { id: 15, name: "Onyx Pharma", ticker: "ONXP", sector: "Healthcare", revenue: 780, growth: -12.3, margin: 38.4, employees: 620, status: "declining" },
];

export function formatRevenue(n: number): string {
  return n >= 1000 ? `$${(n / 1000).toFixed(1)}B` : `$${n}M`;
}
