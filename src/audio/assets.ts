/**
 * Audio-by-key pipeline (§12), mirroring the art assets pipeline. Real sound lives under
 * `src/assets/audio/<key>.<ext>` and is discovered at build time; a key with no file falls back to a
 * generated (synthesized) sound. Keys: `sfx/<name>` (e.g. `sfx/attack`) and `music/theme`.
 */
const modules = import.meta.glob('/src/assets/audio/**/*.{mp3,ogg,wav,m4a}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const AUDIO: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const match = /\/assets\/audio\/(.+)\.[a-z0-9]+$/i.exec(path);
  if (match?.[1]) AUDIO[match[1]] = url;
}

/** URL of the real audio for a key, or `undefined` if none is bundled (→ use the synth). */
export function audioUrl(key: string): string | undefined {
  return AUDIO[key];
}
