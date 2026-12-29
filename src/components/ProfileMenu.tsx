import React, { useEffect, useRef, useState } from 'react';

export const PROFILE_NAME_KEY = 'ssrl_profile_name';

export function loadProfileName(): string {
  try {
    const raw = localStorage.getItem(PROFILE_NAME_KEY);
    if (raw && raw.trim()) return raw.trim();
  } catch {
    // Ignore storage errors
  }
  return 'Admin';
}

export function saveProfileName(name: string): string {
  const clean = (name || '').trim() || 'Admin';
  try {
    localStorage.setItem(PROFILE_NAME_KEY, clean);
  } catch {
    // Ignore storage errors
  }
  return clean;
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface ProfileMenuProps {
  name: string;
  onSaveName: (next: string) => void;
  onOpenTheme: () => void;
  onOpenSettings: () => void;
  hasSavedDraft?: boolean;
  onResetDraft?: () => void;
}

export const ProfileMenu: React.FC<ProfileMenuProps> = ({
  name,
  onSaveName,
  onOpenTheme,
  onOpenSettings,
  hasSavedDraft = false,
  onResetDraft,
}) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const containerRef = useRef<HTMLDivElement>(null);

  const initials = getInitials(name);

  useEffect(() => {
    setDraftName(name);
  }, [name]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setEditing(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const commitName = () => {
    const saved = saveProfileName(draftName);
    onSaveName(saved);
    setEditing(false);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        aria-label="Profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setEditing(false);
        }}
        className="w-10 h-10 ml-1 rounded-full bg-primary hover:bg-primary-hover text-on-primary font-label text-[13px] font-bold tracking-wide inline-flex items-center justify-center shadow-sm transition-transform duration-150 active:scale-95 shrink-0 ring-2 ring-primary/20"
      >
        {initials ? (
          <span>{initials}</span>
        ) : (
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            person
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Profile options"
          className="ssrl-sheet-enter absolute right-0 top-12 z-40 w-64 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface shadow-xl p-2 flex flex-col gap-1"
        >
          {/* User name header with inline edit */}
          <div className="px-3 py-2.5 border-b border-light-outline-variant dark:border-dark-outline-variant">
            {editing ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={draftName}
                  maxLength={32}
                  placeholder="Your name"
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitName();
                    if (e.key === 'Escape') {
                      setDraftName(name);
                      setEditing(false);
                    }
                  }}
                  className="min-h-[36px] flex-1 min-w-0 rounded-lg border border-primary bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface px-2.5 font-body text-body-sm"
                />
                <button
                  type="button"
                  aria-label="Save name"
                  onClick={commitName}
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    check
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-label text-[12px] font-bold inline-flex items-center justify-center shrink-0">
                    {initials || (
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        person
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                      {name || 'Admin'}
                    </span>
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Operator profile
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Edit display name"
                  onClick={() => setEditing(true)}
                  className="min-h-[32px] min-w-[32px] rounded-lg inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    edit
                  </span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenTheme();
            }}
            className="min-h-[42px] w-full px-3 rounded-xl flex items-center gap-3 text-left font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[19px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
              palette
            </span>
            <span>Theme</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenSettings();
            }}
            className="min-h-[42px] w-full px-3 rounded-xl flex items-center gap-3 text-left font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors duration-150"
          >
            <span className="material-symbols-outlined text-[19px] text-light-on-surface-variant dark:text-dark-on-surface-variant" aria-hidden="true">
              settings
            </span>
            <span>Company settings</span>
          </button>

          {hasSavedDraft && onResetDraft && (
            <>
              <div className="my-1 border-t border-light-outline-variant dark:border-dark-outline-variant" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onResetDraft();
                }}
                className="min-h-[42px] w-full px-3 rounded-xl flex items-center gap-3 text-left font-label text-label-md text-error hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors duration-150"
              >
                <span className="material-symbols-outlined text-[19px]" aria-hidden="true">
                  restart_alt
                </span>
                <span>Reset draft</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
