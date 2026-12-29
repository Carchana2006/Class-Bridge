import { useId, useRef, useState } from 'react';
import { Camera, FileText, Upload, X } from 'lucide-react';
import { ACCEPT_FILE_ATTR, formatFileSize, validateUploadFile } from '../../lib/files';

export function FileUpload({
  label = 'File attachment',
  optional = false,
  file,
  onChange,
  existingFileName,
  existingFileSize,
  onRemoveExisting,
  error: externalError,
  disabled = false,
  allowCamera = true,
}) {
  const inputId = useId();
  const cameraInputId = useId();
  const inputRef = useRef(null);
  const cameraRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleSelected = (selectedFile) => {
    setLocalError('');
    if (!selectedFile) return;
    const validationError = validateUploadFile(selectedFile);
    if (validationError) {
      setLocalError(validationError);
      return;
    }
    onChange?.(selectedFile);
  };

  const errorMessage = externalError || localError;

  return (
    <div className="w-full">
      {label && (
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="block text-sm font-medium text-slate-700">
            {label}
          </label>
          {optional && <span className="text-xs text-slate-400">Optional</span>}
        </div>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT_FILE_ATTR}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          handleSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {allowCamera && (
        <input
          ref={cameraRef}
          id={cameraInputId}
          type="file"
          accept="image/*"
          capture="environment"
          disabled={disabled}
          className="sr-only"
          onChange={(e) => {
            handleSelected(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      )}

      {!file && existingFileName && (
        <div className="mb-2 flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText className="h-4 w-4 shrink-0 text-teal-600" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">{existingFileName}</p>
              <p className="text-xs text-slate-500">
                Current file{existingFileSize ? ` · ${formatFileSize(existingFileSize)}` : ''}
              </p>
            </div>
          </div>
          {onRemoveExisting && (
            <button
              type="button"
              disabled={disabled}
              onClick={onRemoveExisting}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
              aria-label="Remove existing file"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {file ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-teal-200 bg-teal-50/70 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileText className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-navy-900">{file.name}</p>
              <p className="text-xs text-teal-700">{formatFileSize(file.size)} · Ready to upload</p>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange?.(null)}
            className="rounded p-1.5 text-slate-500 hover:bg-white hover:text-rose-600"
            aria-label="Remove selected file"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!disabled) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!disabled) handleSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => !disabled && inputRef.current?.click()}
            role="button"
            tabIndex={disabled ? -1 : 0}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed px-4 py-4 text-center transition-colors ${
              dragging
                ? 'border-teal-500 bg-teal-50/70'
                : errorMessage
                ? 'border-rose-300 bg-rose-50/40'
                : 'border-slate-300 bg-slate-50/60 hover:border-teal-500 hover:bg-teal-50/30'
            } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            <Upload className="h-5 w-5 text-slate-500" aria-hidden="true" />
            <p className="mt-1.5 text-sm font-medium text-slate-700">
              Tap to choose a file <span className="hidden font-normal text-slate-500 sm:inline">or drag &amp; drop</span>
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              PDF, DOCX, PPTX, XLSX, images or TXT · Max 15 MB
            </p>
          </div>

          {allowCamera && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => cameraRef.current?.click()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-teal-200 bg-teal-50/70 px-4 py-2 text-sm font-medium text-teal-800 transition-colors hover:bg-teal-100 disabled:opacity-60 sm:hidden"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Take Photo of Homework (Camera)</span>
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <p className="mt-1.5 text-xs font-medium text-rose-600">{errorMessage}</p>
      )}
    </div>
  );
}
