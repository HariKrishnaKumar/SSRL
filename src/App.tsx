import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CompanySettings,
  InvoiceDraft,
  ScreenId,
  ThemeMode,
  createEmptyDraft,
  hasDraftContent,
} from './types/invoice';
import { recalculateDraft } from './utils/format';
import {
  applyThemeToDom,
  clearDraftStorage,
  loadCompanySettings,
  loadDraft,
  loadThemeMode,
  recordUsedInvoiceNumber,
  saveCompanySettings,
  saveDraft,
  saveThemeMode,
} from './utils/storage';
import { HomeScreen } from './screens/HomeScreen';
import { AddTripRecordScreen } from './screens/AddTripRecordScreen';
import { BulkEntryScreen } from './screens/BulkEntryScreen';
import { RecordsScreen } from './screens/RecordsScreen';
import { CommissionInvoiceScreen } from './screens/CommissionInvoiceScreen';
import { RecordInvoiceScreen } from './screens/RecordInvoiceScreen';
import { UploadHandwrittenScreen } from './screens/UploadHandwrittenScreen';
import { AiPromptHandoffScreen } from './screens/AiPromptHandoffScreen';
import { PasteAiResultScreen } from './screens/PasteAiResultScreen';
import { VerifyEditScreen } from './screens/VerifyEditScreen';
import { InvoicePreviewScreen } from './screens/InvoicePreviewScreen';
import { ExportShareScreen } from './screens/ExportShareScreen';
import { ThemeMenuModal } from './components/ThemeMenuModal';
import { ClearDraftModal } from './components/ClearDraftModal';
import { CompanySettingsModal } from './components/CompanySettingsModal';
import { ToastProvider } from './components/ToastProvider';
import { AppZoomProvider } from './context/AppZoomContext';
import {
  AccentTheme,
  applyAccentTheme,
  loadAccentTheme,
  saveAccentTheme,
} from './utils/accentTheme';
import {
  PendingQueueItem,
  SheetTripRecord,
  TripRecordPayload,
  payloadToOptimisticRecord,
  sheetRecordToForm,
} from './types/tripRecord';
import {
  ActivityLogEntry,
  appendActivityLog,
  loadActivityLog,
} from './utils/activityLog';
import { ACTION, SHEET } from './config/keys';
import { normalizeId } from './utils/normalize';
import {
  deleteRecordFromSheet,
} from './utils/deleteRecord';
import {
  runConfigDiagnostic,
  runRecordIdDiagnostic,
} from './utils/deleteDiagnostics';
import {
  expireOldQueueItems,
  fetchSheetRows,
  getLatestRecords,
  loadCachedSheetRows,
  loadOfflineQueue,
  removePendingByQueueId,
  removePendingByRecord,
  removeRowsByRecordId,
  submitAndVerifyTripRecord,
} from './utils/sheets';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const SCREEN_DEPTH: Record<ScreenId, number> = {
  '01_home': 0,
  '02_manual_entry': 1,
  '03_upload_handwritten_invoice': 1,
  '11_bulk_entry': 1,
  '12_records': 1,
  '13_commission_invoice': 1,
  '04_ai_prompt_handoff': 2,
  '14_record_invoice': 2,
  '05_paste_ai_result': 3,
  '06_verify_edit': 4,
  '07_invoice_preview': 5,
  '08_export_share': 6,
};

function getInitialScreen(): ScreenId {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const hash = raw.split('?')[0];
  const valid: ScreenId[] = [
    '01_home',
    '02_manual_entry',
    '03_upload_handwritten_invoice',
    '04_ai_prompt_handoff',
    '05_paste_ai_result',
    '06_verify_edit',
    '07_invoice_preview',
    '08_export_share',
    '11_bulk_entry',
    '12_records',
    '13_commission_invoice',
    '14_record_invoice',
  ];
  return valid.includes(hash as ScreenId) ? (hash as ScreenId) : '01_home';
}

function getHashVehicleParam(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const qIdx = raw.indexOf('?');
  if (qIdx === -1) return '';
  const params = new URLSearchParams(raw.slice(qIdx + 1));
  return (params.get('vehicle') || '').trim();
}

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenId>(getInitialScreen);
  const [selectedVehicleForEntry, setSelectedVehicleForEntry] = useState<string>(getHashVehicleParam);
  const [navDir, setNavDir] = useState<'forward' | 'back'>('forward');
  const [draft, setDraft] = useState<InvoiceDraft>(() => createEmptyDraft('manual'));
  const [hydrated, setHydrated] = useState(false);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());
  const [accentTheme, setAccentTheme] = useState<AccentTheme>(() => loadAccentTheme());
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    applyThemeToDom(loadThemeMode())
  );
  const [themeOpen, setThemeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() =>
    loadCompanySettings()
  );
  const [clearOpen, setClearOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Google Sheet cached records & offline sync queue
  const [allSheetRows, setAllSheetRows] = useState<SheetTripRecord[]>(() => loadCachedSheetRows().rows);
  const [sheetUpdatedAt, setSheetUpdatedAt] = useState<string | null>(() => loadCachedSheetRows().updatedAt);
  const [sheetLoading, setSheetLoading] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [pendingQueue, setPendingQueue] = useState<PendingQueueItem[]>(() =>
    expireOldQueueItems()
  );
  const [selectedRecordForPrint, setSelectedRecordForPrint] = useState<SheetTripRecord | null>(null);
  const [optimisticMap, setOptimisticMap] = useState<Record<string, SheetTripRecord>>({});
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>(() => loadActivityLog());
  const [deleteFeedback, setDeleteFeedback] = useState<{
    state: 'idle' | 'sending' | 'synced' | 'failed';
    title?: string;
    message?: string;
    error?: string;
    record?: SheetTripRecord;
  }>({ state: 'idle' });

  const saveTimerRef = useRef<number | null>(null);
  const syncingQueueRef = useRef(false);
  const screenRef = useRef<ScreenId>(screen);
  screenRef.current = screen;
  const syncedTimersRef = useRef<Record<string, number>>({});
  const deleteFeedbackTimerRef = useRef<number | null>(null);

  const confirmedSheetIds = React.useMemo(
    () => new Set(allSheetRows.map((r) => normalizeId(r.recordId))),
    [allSheetRows]
  );

  const latestRecords = React.useMemo(() => {
    const base = getLatestRecords(allSheetRows);
    const byId = new Map<string, SheetTripRecord>();
    for (const r of base) {
      byId.set(normalizeId(r.recordId), { ...r, isPendingOnly: false });
    }
    for (const opt of Object.values(optimisticMap)) {
      const id = normalizeId(opt.recordId);
      byId.set(id, { ...opt, isPendingOnly: !confirmedSheetIds.has(id) });
    }
    for (const item of pendingQueue) {
      const id = normalizeId(item.payload.recordId);
      if (!byId.has(id)) {
        const rec = payloadToOptimisticRecord(
          item.payload,
          (item.status || 'pending') === 'pending' ? 'syncing' : 'failed',
          item.lastError || 'Pending sync to Google Sheet.'
        );
        rec.isPendingOnly = true;
        rec.optimisticAction = 'save';
        byId.set(id, rec);
      }
    }
    return Array.from(byId.values())
      .filter((r) => r.action !== ACTION.DELETED && !deletingIds.has(normalizeId(r.recordId)))
      .sort((a, b) => {
        if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
        return b.rowIndex - a.rowIndex;
      });
  }, [allSheetRows, optimisticMap, pendingQueue, confirmedSheetIds, deletingIds]);

  const handleOptimisticUpdate = useCallback(
    (payload: TripRecordPayload, status: 'syncing' | 'synced' | 'failed', error?: string) => {
      const id = normalizeId(payload.recordId);
      const rec = payloadToOptimisticRecord(payload, status, error);
      rec.optimisticAction = 'save';
      setOptimisticMap((prev) => ({ ...prev, [id]: rec }));

      if (syncedTimersRef.current[id]) {
        window.clearTimeout(syncedTimersRef.current[id]);
        delete syncedTimersRef.current[id];
      }
      if (status === 'synced') {
        syncedTimersRef.current[id] = window.setTimeout(() => {
          setOptimisticMap((prev) => {
            if (!prev[id] || prev[id].optimisticStatus !== 'synced') return prev;
            const next = { ...prev };
            delete next[id];
            return next;
          });
          delete syncedTimersRef.current[id];
        }, 6000);
      }
    },
    []
  );

  const scheduleDeleteFeedbackClear = useCallback(() => {
    if (deleteFeedbackTimerRef.current) {
      window.clearTimeout(deleteFeedbackTimerRef.current);
    }
    deleteFeedbackTimerRef.current = window.setTimeout(() => {
      setDeleteFeedback((prev) => (prev.state === 'synced' ? { state: 'idle' } : prev));
      deleteFeedbackTimerRef.current = null;
    }, 6000);
  }, []);

  const markDeleteStart = useCallback((rec: SheetTripRecord) => {
    const id = normalizeId(rec.recordId);
    if (deleteFeedbackTimerRef.current) {
      window.clearTimeout(deleteFeedbackTimerRef.current);
      deleteFeedbackTimerRef.current = null;
    }
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setDeleteFeedback({
      state: 'sending',
      title: 'Deleting',
      message: `Deleting ${rec.vehicle || id}${rec.date ? ` · ${rec.date}` : ''} from Google Sheet...`,
    });
  }, []);

  const markDeleteSuccess = useCallback(
    (rec: SheetTripRecord, removed: number) => {
      const id = normalizeId(rec.recordId);
      const count = Number.isFinite(Number(removed)) ? Number(removed) : 0;
      const rowLabel = count === 1 ? '1 row' : `${count} rows`;
      const msg = `Deleted from sheet (${rowLabel})`;

      setAllSheetRows((prev) => removeRowsByRecordId(prev, id));
      setPendingQueue(removePendingByRecord(id));
      setOptimisticMap((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setActivityLog(
        appendActivityLog({
          action: 'delete',
          recordId: id,
          vehicle: rec.vehicle,
          date: rec.date,
          party: rec.party,
          result: msg,
          ok: true,
        })
      );
      setDeleteFeedback({
        state: 'synced',
        title: 'Deleted',
        message: msg,
      });
      scheduleDeleteFeedbackClear();
    },
    [scheduleDeleteFeedbackClear]
  );

  const markDeleteFail = useCallback((rec: SheetTripRecord, reason: string) => {
    const id = normalizeId(rec.recordId);
    // Roll back optimistic removal and keep record visible with red cross & Retry
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setOptimisticMap((prev) => ({
      ...prev,
      [id]: {
        ...rec,
        isPendingOnly: false,
        optimisticStatus: 'failed',
        optimisticAction: 'delete',
        optimisticError: reason,
      },
    }));
    setActivityLog(
      appendActivityLog({
        action: 'delete',
        recordId: id,
        vehicle: rec.vehicle,
        date: rec.date,
        party: rec.party,
        result: `Failed: ${reason}`,
        ok: false,
      })
    );
    setDeleteFeedback({
      state: 'failed',
      title: 'Delete failed',
      error: reason,
      record: rec,
    });
  }, []);

  const handleDeleteRecord = useCallback(
    async (rec: SheetTripRecord) => {
      const id = normalizeId(rec.recordId);
      const isPendingOnly = Boolean(rec.isPendingOnly || !confirmedSheetIds.has(id));

      if (deleteFeedbackTimerRef.current) {
        window.clearTimeout(deleteFeedbackTimerRef.current);
        deleteFeedbackTimerRef.current = null;
      }

      if (isPendingOnly) {
        runConfigDiagnostic('delete_click');
        runRecordIdDiagnostic(rec.recordId, 'local pending queue');
        // Pending record not yet in the Google Sheet: remove from queue only (no script call)
        setPendingQueue(removePendingByRecord(id));
        setOptimisticMap((prev) => {
          if (!prev[id]) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
        setActivityLog(
          appendActivityLog({
            action: 'delete_pending',
            recordId: id,
            vehicle: rec.vehicle,
            date: rec.date,
            party: rec.party,
            result: 'Removed from pending queue only',
            ok: true,
          })
        );
        setDeleteFeedback({
          state: 'synced',
          title: 'Removed from queue',
          message: `Removed ${rec.vehicle || id} from pending queue only.`,
        });
        scheduleDeleteFeedbackClear();
        return;
      }

      markDeleteStart(rec);
      try {
        const removed = await deleteRecordFromSheet(id);
        markDeleteSuccess(rec, removed);
        if (typeof navigator === 'undefined' || navigator.onLine !== false) {
          fetchSheetRows(true)
            .then((rows) => {
              setAllSheetRows(rows);
              setSheetUpdatedAt(new Date().toISOString());
            })
            .catch(() => {});
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Delete failed.';
        markDeleteFail(rec, reason);
      }
    },
    [confirmedSheetIds, scheduleDeleteFeedbackClear, markDeleteStart, markDeleteSuccess, markDeleteFail]
  );

  useEffect(() => {
    return () => {
      Object.values(syncedTimersRef.current).forEach((t) => window.clearTimeout(t));
      if (deleteFeedbackTimerRef.current) {
        window.clearTimeout(deleteFeedbackTimerRef.current);
      }
    };
  }, []);

  const refreshQueueState = useCallback(() => {
    setPendingQueue(loadOfflineQueue());
  }, []);

  const refreshSheet = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    setSheetLoading(true);
    setSheetError('');
    try {
      const rows = await fetchSheetRows(true);
      setAllSheetRows(rows);
      setSheetUpdatedAt(new Date().toISOString());
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Failed to refresh Google Sheet.');
    } finally {
      setSheetLoading(false);
    }
  }, []);

  const retryPendingQueue = useCallback(async () => {
    if (syncingQueueRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const queue = expireOldQueueItems().filter((item) => (item.status || 'pending') === 'pending');
    if (queue.length === 0) {
      setPendingQueue(loadOfflineQueue());
      return;
    }

    syncingQueueRef.current = true;
    try {
      for (const item of queue) {
        const res = await submitAndVerifyTripRecord(item.payload);
        if (res.status === 'synced' && res.rows) {
          setAllSheetRows(res.rows);
          setSheetUpdatedAt(new Date().toISOString());
        }
      }
    } finally {
      syncingQueueRef.current = false;
      setPendingQueue(loadOfflineQueue());
    }
  }, []);

  const handlePushQueueItem = useCallback(
    async (item: PendingQueueItem, onStatus?: (msg: string) => void) => {
      handleOptimisticUpdate(item.payload, 'syncing');
      const res = await submitAndVerifyTripRecord(item.payload, onStatus);
      if (res.status === 'synced' && res.rows) {
        setAllSheetRows(res.rows);
        setSheetUpdatedAt(new Date().toISOString());
        handleOptimisticUpdate(item.payload, 'synced');
      } else if (res.status === 'synced') {
        handleOptimisticUpdate(item.payload, 'synced');
      } else {
        handleOptimisticUpdate(
          item.payload,
          'failed',
          res.reason || 'Row not confirmed in sheet.'
        );
      }
      setPendingQueue(loadOfflineQueue());
      return res;
    },
    [handleOptimisticUpdate]
  );

  const handleRetryOptimistic = useCallback(
    async (rec: SheetTripRecord) => {
      if (rec.optimisticAction === 'delete') {
        await handleDeleteRecord(rec);
        return;
      }
      const payload: TripRecordPayload = {
        date: rec.date,
        vehicle: rec.vehicle,
        party: rec.party,
        ownerName: rec.ownerName,
        ownerNumber: rec.ownerNumber,
        driverName: rec.driverName,
        driverNumber: rec.driverNumber,
        totalWeight: rec.totalWeight,
        totalWeightPerTon: rec.totalWeightPerTon,
        to: rec.to,
        tripAmount: rec.tripAmount,
        halting: rec.halting,
        commission: rec.commission,
        mamul: rec.mamul,
        advance: rec.advance,
        total: rec.total,
        recordId: rec.recordId,
        action: rec.action,
      };
      handleOptimisticUpdate(payload, 'syncing');
      const res = await submitAndVerifyTripRecord(payload);
      setPendingQueue(loadOfflineQueue());
      if (res.status === 'synced') {
        if (res.rows) {
          setAllSheetRows(res.rows);
          setSheetUpdatedAt(new Date().toISOString());
        }
        handleOptimisticUpdate(payload, 'synced');
      } else {
        handleOptimisticUpdate(
          payload,
          'failed',
          res.reason || 'Row not confirmed in sheet.'
        );
      }
    },
    [handleOptimisticUpdate, handleDeleteRecord]
  );

  const handleRemoveQueueItem = useCallback((queueId: string) => {
    setPendingQueue(removePendingByQueueId(queueId));
  }, []);

  // Load latest sheet rows in background on boot + retry pending queue when coming online
  useEffect(() => {
    runConfigDiagnostic('app_start');
    refreshSheet();
    retryPendingQueue();
    const onOnline = () => {
      refreshSheet();
      retryPendingQueue();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [refreshSheet, retryPendingQueue]);

  // Sync URL hash for clean screen navigation & reload
  const navigate = useCallback((next: ScreenId, vehicleParam?: string) => {
    const prevDepth = SCREEN_DEPTH[screenRef.current] ?? 0;
    const nextDepth = SCREEN_DEPTH[next] ?? 0;
    setNavDir(nextDepth < prevDepth ? 'back' : 'forward');
    setScreen(next);
    if (next === '02_manual_entry' && vehicleParam) {
      setSelectedVehicleForEntry(vehicleParam);
      window.history.replaceState(
        null,
        '',
        `#${next}?vehicle=${encodeURIComponent(vehicleParam)}`
      );
    } else {
      if (next !== '02_manual_entry') {
        setSelectedVehicleForEntry('');
      }
      window.history.replaceState(null, '', `#${next}`);
    }
    window.scrollTo({ top: 0 });
  }, []);

  // Hydrate saved draft once on boot
  useEffect(() => {
    let active = true;
    loadDraft().then((saved) => {
      if (!active) return;
      if (saved) {
        const inferredSource =
          saved.source ||
          (saved.hasAiExtraction
            ? 'ai'
            : saved.sourceImageDataUrl
            ? 'upload'
            : 'manual');
        const inferredOrigin: 'manual' | 'upload' =
          saved.sourceOrigin ||
          (saved.sourceImageDataUrl && inferredSource !== 'manual' ? 'upload' : 'manual');
        const normalized: InvoiceDraft = {
          ...saved,
          source: inferredSource,
          sourceOrigin: inferredOrigin,
          ...(inferredSource === 'manual' || inferredOrigin !== 'upload'
            ? {
                sourceImageDataUrl: undefined,
                sourceImageName: undefined,
                sourceImageType: undefined,
              }
            : {}),
        };
        setDraft(recalculateDraft(normalized));
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save draft changes (debounced)
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      if (hasDraftContent(draft)) {
        saveDraft(draft).catch(() => {});
      }
    }, 250);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [draft, hydrated]);

  // Listen to hash changes (browser back/forward)
  useEffect(() => {
    const onHash = () => {
      const next = getInitialScreen();
      const prevDepth = SCREEN_DEPTH[screenRef.current] ?? 0;
      const nextDepth = SCREEN_DEPTH[next] ?? 0;
      setNavDir(nextDepth < prevDepth ? 'back' : 'forward');
      setScreen(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Colour accent theme application & persistence
  useEffect(() => {
    applyAccentTheme(accentTheme);
    saveAccentTheme(accentTheme);
  }, [accentTheme]);

  // Theme application + system preference listener
  useEffect(() => {
    setResolvedTheme(applyThemeToDom(themeMode));
    saveThemeMode(themeMode);

    if (themeMode !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setResolvedTheme(applyThemeToDom('system'));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themeMode]);

  // Capture PWA install prompt
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice.catch(() => {});
    setInstallPrompt(null);
  };

  const updateDraft = useCallback((updater: (prev: InvoiceDraft) => InvoiceDraft) => {
    setDraft((prev) => recalculateDraft(updater(prev)));
  }, []);

  const handleStartManual = () => {
    setSelectedVehicleForEntry('');
    navigate('02_manual_entry');
  };

  const handleBillVehicle = (vehicle: string) => {
    const clean = vehicle === 'NO VEHICLE' ? '' : vehicle;
    setSelectedVehicleForEntry(clean);
    navigate('02_manual_entry', clean || undefined);
  };

  const handleStartTripInvoice = async () => {
    if (!hasDraftContent(draft)) {
      const fresh = createEmptyDraft('manual');
      await clearDraftStorage();
      setDraft(fresh);
    }
    navigate('06_verify_edit');
  };

  const handleLoadRecordIntoInvoice = (rec: SheetTripRecord) => {
    const f = sheetRecordToForm(rec);
    const fresh = createEmptyDraft('manual');
    const dateParts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(f.date);
    const iso = dateParts ? `${dateParts[3]}-${dateParts[2]}-${dateParts[1]}` : fresh.invoiceDate;
    const tripAmtNum = Number(f.tripAmount) || 0;
    const mapped = recalculateDraft({
      ...fresh,
      invoiceDate: iso,
      toLocation: f.to,
      customerName: f.party,
      ownerName: f.ownerName,
      ownerNumber: f.ownerNumber,
      driverName: f.driverName,
      driverNumber: f.driverNumber,
      totalWeightEnabled: f.totalWeightEnabled,
      totalWeight: f.totalWeight,
      weightPerTon: f.totalWeightPerTon,
      totalHireInput: f.tripAmount,
      haltingEnabled: f.haltingEnabled,
      haltingDescription: f.haltingDescription,
      haltingAmountInput: f.haltingAmount,
      commissionInput: f.commission,
      mamulEnabled: f.mamulEnabled,
      mamulNote: f.mamulNote,
      mamulAmountInput: f.mamulAmount,
      advanceEnabled: f.advanceEnabled,
      advanceInput: f.advanceAmount,
      totalManuallyEdited: f.totalManuallyEdited,
      totalOverrideInput: f.totalOverride,
      vehicles: [
        {
          id: fresh.vehicles[0].id,
          vehicleNumber: f.vehicle,
          rows: [
            {
              id: fresh.vehicles[0].rows[0].id,
              date: iso,
              dateDisplay: f.date,
              dateConfirmed: true,
              particulars: f.to ? `BANGALORE to ${f.to}` : 'Trip',
              trips: 1,
              tripsInput: '1',
              rate: tripAmtNum,
              rateInput: f.tripAmount,
              amount: tripAmtNum,
            },
          ],
        },
      ],
    });
    setDraft(mapped);
    navigate('06_verify_edit');
  };

  const handleStartUpload = async () => {
    const fresh = createEmptyDraft('upload');
    await clearDraftStorage();
    setDraft(fresh);
    navigate('03_upload_handwritten_invoice');
  };

  const handleContinueDraft = () => {
    if (draft.status === 'exported') {
      navigate('08_export_share');
    } else if (draft.status === 'verified') {
      navigate('07_invoice_preview');
    } else if (draft.source === 'ai' || draft.hasAiExtraction) {
      navigate('06_verify_edit');
    } else if (draft.source === 'upload') {
      navigate('03_upload_handwritten_invoice');
    } else {
      navigate('02_manual_entry');
    }
  };

  const handleConfirmClear = async () => {
    setClearOpen(false);
    await clearDraftStorage();
    setDraft(createEmptyDraft('manual'));
    navigate('01_home');
  };

  const handleNavigateStep = (step: 1 | 2 | 3 | 4) => {
    if (step === 1) {
      navigate(
        draft.source === 'upload'
          ? '03_upload_handwritten_invoice'
          : draft.source === 'ai'
          ? '05_paste_ai_result'
          : '02_manual_entry'
      );
    } else if (step === 2) {
      navigate('06_verify_edit');
    } else if (step === 3) {
      navigate('07_invoice_preview');
    } else {
      navigate('08_export_share');
    }
  };

  const savedDraft = hydrated && hasDraftContent(draft) ? draft : null;
  const pageAnimClass = navDir === 'back' ? 'ssrl-page-back' : 'ssrl-page-forward';

  return (
    <ToastProvider>
    <AppZoomProvider>
      <div key={screen} className={`${pageAnimClass} print:animate-none`}>
      {screen === '01_home' && (
        <HomeScreen
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onRequestClear={() => setClearOpen(true)}
          onStartManual={handleStartManual}
          onBillVehicle={handleBillVehicle}
          onStartTripInvoice={handleStartTripInvoice}
          onStartBulkEntry={() => navigate('11_bulk_entry')}
          onOpenRecords={() => navigate('12_records')}
          onOpenCommission={() => navigate('13_commission_invoice')}
          onStartUpload={handleStartUpload}
          onSyncNow={() => {
            refreshSheet();
            retryPendingQueue();
          }}
          pendingCount={pendingQueue.length}
          pendingQueue={pendingQueue}
          recentRecords={latestRecords}
          sheetLoading={sheetLoading}
          sheetError={sheetError}
          sheetUpdatedAt={sheetUpdatedAt}
          onPushQueueItem={handlePushQueueItem}
          onRemoveQueueItem={handleRemoveQueueItem}
          onRetryOptimistic={handleRetryOptimistic}
          savedDraft={savedDraft}
          onContinueDraft={handleContinueDraft}
          canInstall={Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
        />
      )}

      {screen === '02_manual_entry' && (
        <AddTripRecordScreen
          resolvedTheme={resolvedTheme}
          latestRecords={latestRecords}
          sheetLoading={sheetLoading}
          pendingCount={pendingQueue.length}
          onRefreshSheet={refreshSheet}
          onSheetUpdated={(rows) => {
            setAllSheetRows(rows);
            setSheetUpdatedAt(new Date().toISOString());
          }}
          onOptimisticUpdate={handleOptimisticUpdate}
          onQueueChanged={refreshQueueState}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onOpenCommissionView={() => navigate('13_commission_invoice')}
          onOpenRecords={() => navigate('12_records')}
          onOpenBulkEntry={() => navigate('11_bulk_entry')}
          initialVehicle={selectedVehicleForEntry}
        />
      )}

      {screen === '11_bulk_entry' && (
        <BulkEntryScreen
          resolvedTheme={resolvedTheme}
          pendingCount={pendingQueue.length}
          onSheetUpdated={(rows) => {
            setAllSheetRows(rows);
            setSheetUpdatedAt(new Date().toISOString());
          }}
          onOptimisticUpdate={handleOptimisticUpdate}
          onQueueChanged={refreshQueueState}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onOpenRecords={() => navigate('12_records')}
          onOpenCommission={() => navigate('13_commission_invoice')}
        />
      )}

      {screen === '12_records' && (
        <RecordsScreen
          resolvedTheme={resolvedTheme}
          latestRecords={latestRecords}
          sheetLoading={sheetLoading}
          sheetError={sheetError}
          lastUpdated={sheetUpdatedAt}
          pendingQueue={pendingQueue}
          onRefreshSheet={refreshSheet}
          onSheetUpdated={(rows) => {
            setAllSheetRows(rows);
            setSheetUpdatedAt(new Date().toISOString());
          }}
          onOptimisticUpdate={handleOptimisticUpdate}
          onRetryOptimistic={handleRetryOptimistic}
          onDeleteRecord={handleDeleteRecord}
          onDeleteStart={markDeleteStart}
          onDeleteSuccess={markDeleteSuccess}
          onDeleteFail={markDeleteFail}
          deleteFeedback={deleteFeedback}
          onDismissDeleteFeedback={() => setDeleteFeedback({ state: 'idle' })}
          onRetryPending={retryPendingQueue}
          onQueueChanged={refreshQueueState}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onOpenCommission={() => navigate('13_commission_invoice')}
          onPrintRecord={(rec) => {
            setSelectedRecordForPrint(rec);
            navigate('14_record_invoice');
          }}
          onLoadIntoInvoice={handleLoadRecordIntoInvoice}
        />
      )}

      {screen === '14_record_invoice' && selectedRecordForPrint && (
        <RecordInvoiceScreen
          record={selectedRecordForPrint}
          companySettings={companySettings}
          resolvedTheme={resolvedTheme}
          pendingCount={pendingQueue.length}
          onOpenTheme={() => setThemeOpen(true)}
          onBackToRecords={() => navigate('12_records')}
          onGoHome={() => navigate('01_home')}
          onSheetUpdated={(rows) => {
            setAllSheetRows(rows);
            setSheetUpdatedAt(new Date().toISOString());
          }}
          onSavedReturnToRecords={(recordId) => {
            refreshSheet();
            setDeleteFeedback({
              state: 'synced',
              title: 'Saved',
              message: `${SHEET.RECORD_ID_HEADER} ${normalizeId(recordId)} updated in ${SHEET.TAB_NAME}.`,
            });
            scheduleDeleteFeedbackClear();
            navigate('12_records');
          }}
          onOptimisticUpdate={handleOptimisticUpdate}
          onQueueChanged={refreshQueueState}
        />
      )}

      {screen === '14_record_invoice' && !selectedRecordForPrint && (
        <RecordsScreen
          resolvedTheme={resolvedTheme}
          latestRecords={latestRecords}
          sheetLoading={sheetLoading}
          sheetError={sheetError}
          lastUpdated={sheetUpdatedAt}
          pendingQueue={pendingQueue}
          onRefreshSheet={refreshSheet}
          onSheetUpdated={(rows) => {
            setAllSheetRows(rows);
            setSheetUpdatedAt(new Date().toISOString());
          }}
          onOptimisticUpdate={handleOptimisticUpdate}
          onRetryOptimistic={handleRetryOptimistic}
          onDeleteRecord={handleDeleteRecord}
          onDeleteStart={markDeleteStart}
          onDeleteSuccess={markDeleteSuccess}
          onDeleteFail={markDeleteFail}
          deleteFeedback={deleteFeedback}
          onDismissDeleteFeedback={() => setDeleteFeedback({ state: 'idle' })}
          onRetryPending={retryPendingQueue}
          onQueueChanged={refreshQueueState}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onOpenCommission={() => navigate('13_commission_invoice')}
          onPrintRecord={(rec) => {
            setSelectedRecordForPrint(rec);
            navigate('14_record_invoice');
          }}
          onLoadIntoInvoice={handleLoadRecordIntoInvoice}
        />
      )}

      {screen === '13_commission_invoice' && (
        <CommissionInvoiceScreen
          resolvedTheme={resolvedTheme}
          latestRecords={latestRecords}
          sheetLoading={sheetLoading}
          pendingCount={pendingQueue.length}
          onRefreshSheet={refreshSheet}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onOpenRecords={() => navigate('12_records')}
          onOpenAddRecord={() => navigate('02_manual_entry')}
        />
      )}

      {screen === '03_upload_handwritten_invoice' && (
        <UploadHandwrittenScreen
          draft={draft}
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onSelectImage={(dataUrl, name, type) =>
            updateDraft((prev) => ({
              ...prev,
              source: 'upload',
              sourceOrigin: 'upload',
              sourceImageDataUrl: dataUrl,
              sourceImageName: name,
              sourceImageType: type,
            }))
          }
          onRemoveImage={() =>
            updateDraft((prev) => ({
              ...prev,
              source: 'upload',
              sourceOrigin: 'upload',
              sourceImageDataUrl: undefined,
              sourceImageName: undefined,
              sourceImageType: undefined,
            }))
          }
          onContinue={() => navigate('04_ai_prompt_handoff')}
          onNavigateStep={handleNavigateStep}
        />
      )}

      {screen === '04_ai_prompt_handoff' && (
        <AiPromptHandoffScreen
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('03_upload_handwritten_invoice')}
          onContinue={() => navigate('05_paste_ai_result')}
          onNavigateStep={handleNavigateStep}
        />
      )}

      {screen === '05_paste_ai_result' && (
        <PasteAiResultScreen
          draft={draft}
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('04_ai_prompt_handoff')}
          onParsedDraft={(parsed) => {
            const cameFromUpload =
              draft.source === 'upload' || draft.sourceOrigin === 'upload';
            const nextDraft: InvoiceDraft = recalculateDraft({
              ...parsed,
              source: 'ai',
              sourceOrigin: cameFromUpload ? 'upload' : 'manual',
              ...(cameFromUpload
                ? {
                    sourceImageDataUrl: draft.sourceImageDataUrl,
                    sourceImageName: draft.sourceImageName,
                    sourceImageType: draft.sourceImageType,
                  }
                : {
                    sourceImageDataUrl: undefined,
                    sourceImageName: undefined,
                    sourceImageType: undefined,
                  }),
            });
            setDraft(nextDraft);
            saveDraft(nextDraft).catch(() => {});
          }}
          onOpenVerification={() => navigate('06_verify_edit')}
          onNavigateStep={handleNavigateStep}
        />
      )}

      {screen === '06_verify_edit' && (
        <VerifyEditScreen
          draft={draft}
          companySettings={companySettings}
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() =>
            navigate(
              draft.source === 'manual'
                ? '02_manual_entry'
                : '05_paste_ai_result'
            )
          }
          onChangeDraft={updateDraft}
          onApprove={() => {
            updateDraft((prev) => ({ ...prev, status: 'verified' }));
            navigate('07_invoice_preview');
          }}
          onNavigateStep={handleNavigateStep}
        />
      )}

      {screen === '07_invoice_preview' && (
        <InvoicePreviewScreen
          draft={draft}
          companySettings={companySettings}
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('06_verify_edit')}
          onToggleTripColumn={(next) =>
            updateDraft((prev) => ({ ...prev, showTripColumn: next }))
          }
          onToggleGst={(next) =>
            updateDraft((prev) => ({ ...prev, addGst: next }))
          }
          onContinueToExport={() => navigate('08_export_share')}
          onNavigateStep={handleNavigateStep}
        />
      )}

      {screen === '08_export_share' && (
        <ExportShareScreen
          draft={draft}
          companySettings={companySettings}
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('07_invoice_preview')}
          onGoHome={() => navigate('01_home')}
          onMarkExported={(format, filename, sizeLabel, dataUrl) =>
            updateDraft((prev) => {
              const id = prev.instanceId || prev.id;
              recordUsedInvoiceNumber(prev.invoiceNumber, id);
              return {
                ...prev,
                status: 'exported',
                lastExportFormat: format,
                lastExportFilename: filename,
                lastExportSizeLabel: sizeLabel,
                lastExportDataUrl: dataUrl ?? prev.lastExportDataUrl,
              };
            })
          }
          onRequestClear={() => setClearOpen(true)}
          onNavigateStep={handleNavigateStep}
        />
      )}

      </div>

      <ThemeMenuModal
        open={themeOpen}
        currentMode={themeMode}
        currentAccent={accentTheme}
        onSelect={setThemeMode}
        onSelectAccent={setAccentTheme}
        onOpenSettings={() => setSettingsOpen(true)}
        onClose={() => setThemeOpen(false)}
      />

      <CompanySettingsModal
        open={settingsOpen}
        settings={companySettings}
        pendingQueue={pendingQueue}
        pendingLoading={sheetLoading && pendingQueue.length === 0 && latestRecords.length === 0}
        activityLog={activityLog}
        onPushQueueItem={handlePushQueueItem}
        onRemoveQueueItem={handleRemoveQueueItem}
        onTestSynced={refreshSheet}
        onSave={(next) => {
          setCompanySettings(next);
          saveCompanySettings(next);
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <ClearDraftModal
        open={clearOpen}
        onCancel={() => setClearOpen(false)}
        onConfirm={handleConfirmClear}
      />
    </AppZoomProvider>
    </ToastProvider>
  );
};
