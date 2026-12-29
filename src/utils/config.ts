import { SHEET } from '../config/keys';

export interface SsrlEntryIds {
  date: string;
  vehicle: string;
  party: string;
  ownerName: string;
  ownerNumber: string;
  driverName: string;
  driverNumber: string;
  totalWeight: string;
  totalWeightPerTon: string;
  to: string;
  tripAmount: string;
  halting: string;
  commission: string;
  mamul: string;
  advance: string;
  total: string;
  recordId: string;
  action: string;
}

export interface SsrlConfig {
  SHEET_ID: string;
  RESPONSES_TAB: string;
  FORM_ID: string;
  DELETE_SCRIPT_URL: string;
  DELETE_SECRET: string;
  ENTRY_IDS: SsrlEntryIds;
}

declare global {
  interface Window {
    SSRL_CONFIG?: Partial<SsrlConfig>;
  }
}

const DEFAULT_CONFIG: SsrlConfig = {
  SHEET_ID: '1qK7l5LS2wpPtAbjJ1JisSfUYIOgtO639GHSS656nfkM',
  RESPONSES_TAB: SHEET.TAB_NAME,
  FORM_ID: '1FAIpQLSc9Dpngtu2Nrg20CzMCU2p1bHQJWRhmL59-5wA0lyWyu1rL2g',
  DELETE_SCRIPT_URL: '',
  DELETE_SECRET: '',
  ENTRY_IDS: {
    date: 'entry.922620585',
    vehicle: 'entry.1951382676',
    party: 'entry.398520096',
    ownerName: 'entry.1475483927',
    ownerNumber: 'entry.1355833324',
    driverName: 'entry.220282579',
    driverNumber: 'entry.1585531039',
    totalWeight: 'entry.468442446',
    totalWeightPerTon: 'entry.1736770922',
    to: 'entry.273782253',
    tripAmount: 'entry.1617747876',
    halting: 'entry.649379870',
    commission: 'entry.897627904',
    mamul: 'entry.2020089830',
    advance: 'entry.1048458040',
    total: 'entry.761646695',
    recordId: 'entry.2051452576',
    action: 'entry.1785584349',
  },
};

export function getSsrlConfig(): SsrlConfig {
  const winCfg = typeof window !== 'undefined' ? window.SSRL_CONFIG : undefined;
  return {
    SHEET_ID: winCfg?.SHEET_ID || DEFAULT_CONFIG.SHEET_ID,
    RESPONSES_TAB: winCfg?.RESPONSES_TAB || DEFAULT_CONFIG.RESPONSES_TAB,
    FORM_ID: winCfg?.FORM_ID || DEFAULT_CONFIG.FORM_ID,
    DELETE_SCRIPT_URL: (winCfg?.DELETE_SCRIPT_URL ?? DEFAULT_CONFIG.DELETE_SCRIPT_URL).trim(),
    DELETE_SECRET: (winCfg?.DELETE_SECRET ?? DEFAULT_CONFIG.DELETE_SECRET).trim(),
    ENTRY_IDS: {
      ...DEFAULT_CONFIG.ENTRY_IDS,
      ...(winCfg?.ENTRY_IDS || {}),
    },
  };
}

export function getSheetCsvUrl(cacheBust = false): string {
  const cfg = getSsrlConfig();
  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(cfg.SHEET_ID)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(cfg.RESPONSES_TAB)}`;
  return cacheBust ? `${base}&_=${Date.now()}` : base;
}

export function getFormResponseUrl(): string {
  const cfg = getSsrlConfig();
  return `https://docs.google.com/forms/d/e/${encodeURIComponent(cfg.FORM_ID)}/formResponse`;
}
