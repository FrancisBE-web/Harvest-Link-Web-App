import axios from 'axios';
import { ApiError } from './errors';
import type { IssuePhotoUpload } from './types';

const uploader = axios.create({ timeout: 60_000, withCredentials: false });

const BROWSER_CONTROLLED = new Set(['content-length', 'host', 'connection', 'origin', 'referer']);

function uploadHeaders(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(headers).filter(([name]) => !BROWSER_CONTROLLED.has(name.toLowerCase())));
}

export async function uploadToPresignedUrl(
  target: IssuePhotoUpload['upload'],
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  try {
    await uploader.request({
      method: target.method,
      url: target.url,
      data: file,
      headers: uploadHeaders(target.headers),
      transformRequest: [(data: unknown) => data],
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
  } catch (err) {
    const base = ApiError.from(err);
    if (base.isNetwork) throw base;
    throw new ApiError({
      status: base.status,
      code: 'UPLOAD_FAILED',
      message: base.status === 403 ? 'The upload link expired. Try again.' : "The photo didn't upload. Try again.",
    });
  }
}
