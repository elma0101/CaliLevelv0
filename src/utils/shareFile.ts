/** Hands a file to the user: a download on the web; on the phone, the share sheet (Files, Drive, a message). */
import { Capacitor } from '@capacitor/core';

export type ShareResult = 'done' | 'cancelled' | 'failed';

export async function shareFile(name: string, text: string): Promise<ShareResult> {
  try {
    if (Capacitor.isNativePlatform()) return await shareOnPhone(name, text);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'done';
  } catch (error) {
    console.error(error);
    return 'failed';
  }
}

async function shareOnPhone(name: string, text: string): Promise<ShareResult> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: name, files: [uri] });
    return 'done';
  } catch (error) {
    // Closing the share sheet rejects with "Share canceled". That is not an error, and not a backup.
    if (/cancel/i.test(error instanceof Error ? error.message : String(error))) return 'cancelled';
    throw error;
  }
}
