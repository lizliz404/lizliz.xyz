const AUDIO_CACHE = 'public, max-age=31536000, immutable';
const ZIP_CACHE = 'public, max-age=300';

function mediaKey(pathname) {
  const key = decodeURIComponent(pathname).replace(/^\/+/, '');
  if (key.startsWith('audio/') && key.endsWith('.mp3')) return key;
  if (!key.includes('/') && key.endsWith('.zip')) return key;
  return null;
}

function cacheFor(key) {
  return key.endsWith('.zip') ? ZIP_CACHE : AUDIO_CACHE;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const key = mediaKey(url.pathname);
    if (!key) return env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const object = await env.MEDIA.get(key, {
      onlyIf: request.headers,
      range: request.headers,
    });
    if (!object) return new Response('Not found', { status: 404 });
    if (!object.body) return new Response(null, { status: 304 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('cache-control', cacheFor(key));
    headers.set('x-content-type-options', 'nosniff');
    headers.set('accept-ranges', 'bytes');

    const ranged = Boolean(object.range) && !(object.range.offset === 0 && object.range.length === object.size);
    const status = ranged ? 206 : 200;
    if (ranged) {
      const end = object.range.offset + object.range.length - 1;
      headers.set('content-range', `bytes ${object.range.offset}-${end}/${object.size}`);
      headers.set('content-length', String(object.range.length));
    } else {
      headers.set('content-length', String(object.size));
    }

    return new Response(object.body, { status, headers });
  },
};
