import { MEDIA_IDS, mediaKb } from '../content/media';

/** The phone apps carry every clip and drawing inside the app, so there's nothing to download or remove. */
export const BUNDLED = true;
export const supported = () => false;
export const saved = async () => new Map(MEDIA_IDS.map((id) => [id, mediaKb(id) * 1024]));
export const download = async (_ids: string[], _progress?: (done: number, total: number) => void) => 0;
export const remove = async (_ids?: string[]) => {};
export const prune = async () => {};
export const preload = (_id: string) => {};
export const space = async (): Promise<{ used: number; quota: number } | null> => null;
