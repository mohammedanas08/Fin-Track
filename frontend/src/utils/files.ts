import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const isNative = () => Capacitor.isNativePlatform();

/**
 * Save a file. In the browser this downloads it; in the Android app it writes the
 * file to the app cache and opens the share sheet (save to Drive/Files, send, etc.).
 * `data` is plain text, or a data: URL for binary files such as receipts.
 */
export async function saveFile(name: string, data: string, mime = 'text/plain') {
  const dataUrl = data.startsWith('data:');
  if (isNative()) {
    const written = await Filesystem.writeFile({
      path: name,
      directory: Directory.Cache,
      data: dataUrl ? data.slice(data.indexOf(',') + 1) : data,
      ...(dataUrl ? {} : { encoding: Encoding.UTF8 }),
    });
    await Share.share({ title: name, files: [written.uri], dialogTitle: 'Save or share ' + name });
    return;
  }
  const href = dataUrl ? data : URL.createObjectURL(new Blob([data], { type: mime }));
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  if (!dataUrl) setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** Largest receipt or document the app stores (kept in on-device storage as a data URL). */
export const MAX_FILE_BYTES = 3 * 1024 * 1024;

/** Returns a warning to show when the file is too big, or '' when it can be attached. */
export function fileProblem(file?: File | null) {
  if (!file || !file.size) return '';
  if (file.size > MAX_FILE_BYTES) return `"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. Choose a file up to 3 MB (a photo at lower quality or a screenshot works).`;
  return '';
}

export function readAsDataUrl(file: File) {
  return new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(file); });
}
