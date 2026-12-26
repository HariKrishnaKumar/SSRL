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
import { ManualEntryScreen } from './screens/ManualEntryScreen';
import { UploadHandwrittenScreen } from './screens/UploadHandwrittenScreen';
import { AiPromptHandoffScreen } from './screens/AiPromptHandoffScreen';
import { PasteAiResultScreen } from './screens/PasteAiResultScreen';
import { VerifyEditScreen } from './screens/VerifyEditScreen';
import { InvoicePreviewScreen } from './screens/InvoicePreviewScreen';
import { ExportShareScreen } from './screens/ExportShareScreen';
import { ThemeMenuModal } from './components/ThemeMenuModal';
import { ClearDraftModal } from './components/ClearDraftModal';
import { CompanySettingsModal } from './components/CompanySettingsModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getInitialScreen(): ScreenId {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  const valid: ScreenId[] = [
    '01_home',
    '02_manual_entry',
    '03_upload_handwritten_invoice',
    '04_ai_prompt_handoff',
    '05_paste_ai_result',
    '06_verify_edit',
    '07_invoice_preview',
    '08_export_share',
  ];
  return valid.includes(hash as ScreenId) ? (hash as ScreenId) : '01_home';
}

export const App: React.FC = () => {
  const [screen, setScreen] = useState<ScreenId>(getInitialScreen);
  const [draft, setDraft] = useState<InvoiceDraft>(() => createEmptyDraft('manual'));
  const [hydrated, setHydrated] = useState(false);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => loadThemeMode());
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

  const saveTimerRef = useRef<number | null>(null);

  // Sync URL hash for clean screen navigation & reload
  const navigate = useCallback((next: ScreenId) => {
    setScreen(next);
    window.history.replaceState(null, '', `#${next}`);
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
    const onHash = () => setScreen(getInitialScreen());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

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

  const handleStartManual = async () => {
    const fresh = createEmptyDraft('manual');
    await clearDraftStorage();
    setDraft(fresh);
    navigate('02_manual_entry');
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

  return (
    <>
      {screen === '01_home' && (
        <HomeScreen
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onStartManual={handleStartManual}
          onStartUpload={handleStartUpload}
          savedDraft={savedDraft}
          onContinueDraft={handleContinueDraft}
          canInstall={Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
        />
      )}

      {screen === '02_manual_entry' && (
        <ManualEntryScreen
          draft={draft}
          resolvedTheme={resolvedTheme}
          onOpenTheme={() => setThemeOpen(true)}
          onBack={() => navigate('01_home')}
          onChangeDraft={updateDraft}
          onReview={() => navigate('06_verify_edit')}
          onNavigateStep={handleNavigateStep}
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

      <ThemeMenuModal
        open={themeOpen}
        currentMode={themeMode}
        onSelect={setThemeMode}
        onOpenSettings={() => setSettingsOpen(true)}
        onClose={() => setThemeOpen(false)}
      />

      <CompanySettingsModal
        open={settingsOpen}
        settings={companySettings}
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
    </>
  );
};
