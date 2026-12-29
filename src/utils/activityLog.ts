export interface ActivityLogEntry {
  id: string;
  action: 'delete' | 'delete_pending';
  recordId: string;
  vehicle?: string;
  date?: string;
  party?: string;
  timestamp: string;
  result: string;
  ok: boolean;
}

const LS_ACTIVITY_LOG_KEY = 'ssrl_activity_log_v1';
const MAX_LOG_ENTRIES = 100;

export function loadActivityLog(): ActivityLogEntry[] {
  try {
    const raw = localStorage.getItem(LS_ACTIVITY_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ActivityLogEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendActivityLog(entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>): ActivityLogEntry[] {
  const current = loadActivityLog();
  const next: ActivityLogEntry[] = [
    {
      ...entry,
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    },
    ...current,
  ].slice(0, MAX_LOG_ENTRIES);
  try {
    localStorage.setItem(LS_ACTIVITY_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}
