import 'react-native-url-polyfill/auto';
import type { WorkoutPlatform } from './types';

export type ParsedLink = { platform: WorkoutPlatform; url: string; externalId: string | null };

// Keep in step with parseVideoUrl in supabase/functions/workout-video/index.ts.

/**
 * Find the video link in pasted text and tidy it into one standard form, so
 * the same video saved twice is recognised. TikTok short share links
 * (vm.tiktok.com/…) have no video id yet; the server resolves them.
 */
export function parseVideoUrl(text: string): ParsedLink | null {
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  if (!match) return null;
  let u: URL;
  try {
    u = new URL(match[0]);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const on = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  const path = u.pathname;

  if (on('tiktok.com')) {
    const id = path.match(/\/(?:video|photo|v)\/(\d{6,})/)?.[1] ?? null;
    if (id) {
      const clean = path.replace(/\.html$/, '');
      return { platform: 'tiktok', url: `https://www.tiktok.com${clean}`, externalId: id };
    }
    return { platform: 'tiktok', url: u.origin + path, externalId: null };
  }

  if (on('youtu.be') || on('youtube.com')) {
    const idRe = /^[A-Za-z0-9_-]{11}$/;
    let id: string | null = null;
    let shorts = false;
    if (on('youtu.be')) id = path.split('/')[1] ?? null;
    else {
      const m = path.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
      if (m) {
        id = m[2];
        shorts = m[1] === 'shorts';
      } else id = u.searchParams.get('v');
    }
    if (!id || !idRe.test(id)) return null;
    return {
      platform: 'youtube',
      url: shorts ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
      externalId: id,
    };
  }

  if (on('instagram.com')) {
    const m = path.match(/^\/(?:[^/]+\/)?(reels?|p|tv)\/([A-Za-z0-9_-]+)/);
    if (!m) return { platform: 'instagram', url: u.origin + path, externalId: null };
    const kind = m[1] === 'p' ? 'p' : m[1] === 'tv' ? 'tv' : 'reel';
    return { platform: 'instagram', url: `https://www.instagram.com/${kind}/${m[2]}/`, externalId: m[2] };
  }

  return { platform: 'other', url: u.toString(), externalId: null };
}

export const youtubeShortUrl = (videoId: string) => `https://www.youtube.com/shorts/${videoId}`;
