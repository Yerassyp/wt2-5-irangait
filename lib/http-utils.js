import { Buffer } from 'node:buffer';

export const MAX_BODY_BYTES = 10 * 1024; // 10 KB limit per R3 / R4

export class PayloadTooLargeError extends Error {
  constructor(limitBytes = MAX_BODY_BYTES) {
    super(`Request payload exceeds the ${limitBytes}-byte limit.`);
    this.name = 'PayloadTooLargeError';
    this.statusCode = 413;
  }
}

/**
 * Sends an HTML response with explicit UTF-8 Content-Type and byte Content-Length.
 */
export function sendHtml(res, statusCode, html, extraHeaders = {}) {
  const body = String(html);
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Sends a formatted JSON response with explicit UTF-8 Content-Type.
 */
export function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Sends plain text, CSS, or CSV responses with explicit Content-Type and Content-Length.
 */
export function sendText(
  res,
  statusCode,
  text,
  contentType = 'text/plain; charset=utf-8',
  extraHeaders = {},
) {
  const body = String(text);
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Content-Length': Buffer.byteLength(body, 'utf8'),
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Parses pathname and query string using the standard WHATWG URL API.
 */
export function parseQuery(reqUrl = '/') {
  const parsedUrl = new URL(reqUrl, 'http://localhost');
  return {
    pathname: parsedUrl.pathname,
    searchParams: parsedUrl.searchParams,
    query: Object.fromEntries(parsedUrl.searchParams.entries()),
  };
}

/**
 * Reads a streamed application/x-www-form-urlencoded request body chunk by chunk,
 * enforcing a strict 10 KB ceiling and parsing fields via URLSearchParams.
 */
export function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let exceeded = false;

    req.on('data', (chunk) => {
      if (exceeded) {
        return;
      }

      const bufferChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += bufferChunk.length;

      if (totalBytes > maxBytes) {
        exceeded = true;
        req.pause();
        reject(new PayloadTooLargeError(maxBytes));
        return;
      }

      chunks.push(bufferChunk);
    });

    req.on('end', () => {
      if (exceeded) {
        return;
      }

      const rawBody = Buffer.concat(chunks, totalBytes).toString('utf8');
      const params = new URLSearchParams(rawBody);
      resolve(Object.fromEntries(params.entries()));
    });

    req.on('error', (err) => {
      if (!exceeded) {
        reject(err);
      }
    });
  });
}