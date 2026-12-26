import React, { useRef, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { InvoiceDraft } from '../types/invoice';

interface UploadHandwrittenScreenProps {
  draft: InvoiceDraft;
  resolvedTheme: 'light' | 'dark';
  onOpenTheme: () => void;
  onBack: () => void;
  onSelectImage: (dataUrl: string, name: string, type: string) => void;
  onRemoveImage: () => void;
  onContinue: () => void;
  onNavigateStep: (step: 1 | 2 | 3 | 4) => void;
}

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export const UploadHandwrittenScreen: React.FC<UploadHandwrittenScreenProps> = ({
  draft,
  resolvedTheme,
  onOpenTheme,
  onBack,
  onSelectImage,
  onRemoveImage,
  onContinue,
  onNavigateStep,
}) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrorMsg('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorMsg('Image exceeds the 10 MB limit. Please choose a smaller photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelectImage(reader.result, file.name, file.type);
      }
    };
    reader.onerror = () => {
      setErrorMsg('Could not read the selected image. Try again.');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen flex flex-col max-w-md md:max-w-none mx-auto">
      <AppHeader
        activeStep={1}
        resolvedTheme={resolvedTheme}
        onBack={onBack}
        backLabel="Back to home"
        onOpenTheme={onOpenTheme}
        onNavigateStep={onNavigateStep}
        maxWidthClass="md:max-w-3xl lg:max-w-5xl"
      />

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <main className="flex-1 w-full md:max-w-3xl lg:max-w-5xl mx-auto px-page-margin md:px-gutter-xl py-gutter-lg md:py-gutter-xl pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        <h1
          className="font-headline text-headline-md lg:text-headline-lg text-light-on-background dark:text-dark-on-background"
          data-design-text-token="headline-md"
        >
          Upload handwritten invoice
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          <div className="md:col-span-5 flex flex-col gap-gutter-lg">
            <div className="grid grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-gutter-sm">
              <button
                data-component-id="button-with-icon"
                data-component-type="button"
                data-component-variant="with-icon"
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[44px] px-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  photo_camera
                </span>
                <span data-design-text-token="label-md">Take photo</span>
              </button>
              <button
                data-component-id="button-with-icon"
                data-component-type="button"
                data-component-variant="with-icon"
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[44px] px-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  photo_library
                </span>
                <span data-design-text-token="label-md">Choose from gallery</span>
              </button>
            </div>

            <p
              className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
              data-design-text-token="body-sm"
            >
              Accepted: JPEG, PNG, WebP · Maximum 10 MB.
            </p>

            {errorMsg && (
              <section
                role="alert"
                className="rounded-lg border border-error bg-light-error-container dark:bg-dark-error-container p-gutter-md flex items-start gap-gutter-sm"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-light-on-error-container dark:text-dark-on-error-container shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  error
                </span>
                <p className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                  {errorMsg}
                </p>
              </section>
            )}

            <div className="hidden md:flex rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-sm items-start gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5"
                aria-hidden="true"
              >
                info
              </span>
              <p
                className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                data-design-text-token="body-sm"
              >
                The image is not sent automatically. You attach it manually in your AI app.
              </p>
            </div>

            <button
              data-component-id="button-primary"
              data-component-type="button"
              data-component-variant="primary"
              type="button"
              onClick={onContinue}
              className="hidden md:inline-flex min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg items-center justify-center transition-colors duration-state-change ease-state-change"
            >
              <span data-design-text-token="label-lg">Continue to AI prompt</span>
            </button>
          </div>

          <div className="md:col-span-7 flex flex-col gap-gutter-lg">
            <section
              data-component-id="card-action"
              data-component-type="card"
              data-component-variant="action"
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md shadow-sm flex flex-col gap-gutter-md"
            >
              {draft.sourceImageDataUrl ? (
                <>
                  <div className="rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container">
                    <img
                      src={draft.sourceImageDataUrl}
                      alt="Selected handwritten transport invoice preview"
                      className="w-full h-72 md:h-96 object-cover"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        refresh
                      </span>
                      <span data-design-text-token="label-lg">Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRemoveImage}
                      className="min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-error-container dark:text-error font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs hover:bg-light-error-container dark:hover:bg-dark-error-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete
                      </span>
                      <span data-design-text-token="label-lg">Remove</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-md border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container h-72 md:h-96 flex flex-col items-center justify-center gap-gutter-sm px-gutter-lg text-center">
                  <span
                    className="material-symbols-outlined text-[36px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    aria-hidden="true"
                  >
                    image
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No invoice image selected yet. Take a photo or choose one from your gallery.
                  </p>
                </div>
              )}
            </section>

            <div className="md:hidden rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5"
                aria-hidden="true"
              >
                info
              </span>
              <p
                className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                data-design-text-token="body-sm"
              >
                The image is not sent automatically. You attach it manually in your AI app.
              </p>
            </div>
          </div>
        </div>
      </main>

      <div className="md:hidden sticky bottom-0 z-20 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant dark:border-dark-outline-variant p-page-margin">
        <button
          data-component-id="button-primary"
          data-component-type="button"
          data-component-variant="primary"
          type="button"
          onClick={onContinue}
          className="min-h-[44px] w-full rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change"
        >
          <span data-design-text-token="label-lg">Continue to AI prompt</span>
        </button>
      </div>
    </div>
  );
};
