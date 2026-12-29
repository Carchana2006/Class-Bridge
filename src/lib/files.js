import { supabase } from './supabase';

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export const ALLOWED_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'txt',
];

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'text/plain',
];

export const ACCEPT_FILE_ATTR = ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(',');

export function getFileExtension(fileName = '') {
  const parts = String(fileName).split('.');
  if (parts.length < 2) return '';
  return parts.pop().toLowerCase();
}

export function getFileTypeLabel(fileName = '', mime = '') {
  const ext = getFileExtension(fileName);
  if (ext === 'pdf' || mime === 'application/pdf') return 'PDF';
  if (['doc', 'docx'].includes(ext) || mime.includes('word')) return 'Word';
  if (['ppt', 'pptx'].includes(ext) || mime.includes('powerpoint') || mime.includes('presentation')) {
    return 'PowerPoint';
  }
  if (['xls', 'xlsx'].includes(ext) || mime.includes('excel') || mime.includes('spreadsheet')) {
    return 'Excel';
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) || mime.startsWith('image/')) {
    return 'Image';
  }
  if (ext === 'txt' || mime === 'text/plain') return 'Text';
  return ext ? ext.toUpperCase() : 'File';
}

export function sanitizeFileName(fileName = 'file') {
  const clean = String(fileName)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 120);
  return clean || 'file';
}

export function formatFileSize(bytes) {
  if (!bytes || Number.isNaN(Number(bytes))) return '—';
  const size = Number(bytes);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateUploadFile(file) {
  if (!file) return 'Please choose a file.';
  if (file.size === 0) return 'The selected file is empty.';
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File exceeds the maximum allowed size of ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`;
  }
  const ext = getFileExtension(file.name);
  const extOk = ALLOWED_EXTENSIONS.includes(ext);
  const mimeOk = !file.type || ALLOWED_MIME_TYPES.includes(file.type);
  if (!extOk || !mimeOk) {
    return 'Unsupported file type. Allowed: PDF, Word, PowerPoint, Excel, images, or TXT.';
  }
  return null;
}

export async function uploadPrivateFile({ bucket, path, file, upsert = true }) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || undefined,
    upsert,
    cacheControl: '3600',
  });
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }
  return {
    path,
    name: file.name,
    mime: file.type || 'application/octet-stream',
    size: file.size,
  };
}

export async function removePrivateFile(bucket, path) {
  if (!supabase || !path) return;
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    console.warn(`Could not remove file ${path} from ${bucket}:`, error.message);
  }
}

export async function downloadPrivateFile(bucket, path, downloadName) {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!path) throw new Error('No file is attached.');

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, 120, { download: downloadName || true });

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Could not generate download link.');
  }

  const link = document.createElement('a');
  link.href = data.signedUrl;
  link.download = downloadName || path.split('/').pop() || 'download';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
