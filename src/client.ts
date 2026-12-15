import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { APIError, APIConnectionError, parseRetryAfter } from './errors.js';
import type { FileInput } from './types.js';
import { DecisionsResource } from './resources/decisions.js';
import { ExtractResource } from './resources/extract.js';
import { GroundingResource } from './resources/grounding.js';
import { BatchResource } from './resources/batch.js';
import { DataResource } from './resources/data.js';
import { ModelsResource } from './resources/models.js';
import { AudioResource } from './resources/audio.js';
import { ServiceResource } from './resources/service.js';
import { VERSION } from './version.js';

/** Options for constructing a Bivia client. */
export interface BiviaOptions {
  /** API key. Defaults to `process.env.A8_API_KEY`. */
  apiKey?: string;
  /** Base URL for the API. Defaults to `https://api.articul8.ai/bivia`. */
  baseURL?: string;
  /** Request timeout in milliseconds. Defaults to 120000 (2 minutes). */
  timeout?: number;
  /**
   * Extra headers sent on every request. For Articul8's own apps (MCP server, CLI, desktop) to
   * identify themselves by overriding `X-A8-Client-App`, which defaults to `bivia-node/<version>`.
   * `Authorization`, `Accept` and `Content-Type` are set by the SDK and cannot be overridden.
   */
  defaultHeaders?: Record<string, string>;
  /**
   * How many times to retry a request that fails with HTTP 429 (rate limit) or HTTP 503 (cold start).
   * Honors the `Retry-After` response header when present; otherwise uses exponential backoff
   * starting at 900 ms. Defaults to 0 (no retry).
   */
  maxRetries?: number;
}

const RETRY_DELAY_MS = 900;
const MAX_RETRY_DELAY_MS = 30_000;
const RESERVED_HEADERS = new Set(['authorization', 'accept', 'content-type']);

/**
 * Client for the Bivia calibrated decision engine.
 *
 * ```ts
 * import Bivia from '@articul8/bivia';
 * const client = new Bivia(); // reads $A8_API_KEY
 * ```
 */
export class Bivia {
  readonly apiKey: string;
  readonly baseURL: string;
  readonly timeout: number;
  readonly defaultHeaders: Readonly<Record<string, string>>;
  readonly maxRetries: number;

  readonly decisions: DecisionsResource;
  readonly extract: ExtractResource;
  readonly grounding: GroundingResource;
  readonly batch: BatchResource;
  readonly data: DataResource;
  readonly models: ModelsResource;
  readonly audio: AudioResource;
  readonly service: ServiceResource;

  constructor(options: BiviaOptions = {}) {
    const apiKey = options.apiKey ?? process.env['A8_API_KEY'];
    if (!apiKey) {
      throw new Error(
        'Missing API key. Pass it as `apiKey` or set the A8_API_KEY environment variable.',
      );
    }
    this.apiKey = apiKey;
    this.baseURL = (options.baseURL ?? 'https://api.articul8.ai/bivia').replace(/\/+$/, '');
    this.timeout = options.timeout ?? 120_000;
    const headers = Object.fromEntries(
      Object.entries(options.defaultHeaders ?? {}).filter(([name]) => !RESERVED_HEADERS.has(name.toLowerCase())),
    );
    // Every request says which app sent it. A caller-set X-A8-Client-App (any letter case) wins.
    if (!Object.keys(headers).some((name) => name.toLowerCase() === 'x-a8-client-app')) {
      headers['X-A8-Client-App'] = `bivia-node/${VERSION}`;
    }
    this.defaultHeaders = headers;
    this.maxRetries = Math.max(0, options.maxRetries ?? 0);

    this.decisions = new DecisionsResource(this);
    this.extract = new ExtractResource(this);
    this.grounding = new GroundingResource(this);
    this.batch = new BatchResource(this);
    this.data = new DataResource(this);
    this.models = new ModelsResource(this);
    this.audio = new AudioResource(this);
    this.service = new ServiceResource(this);
  }

  /** @internal Send a POST request, auto-detecting multipart when files are present. */
  async post<T>(
    path: string,
    body: unknown,
    options?: { allowMultipart?: boolean },
  ): Promise<T> {
    const files = this._extractFiles(body as Record<string, unknown>);
    if (files.length > 0) {
      if (options?.allowMultipart === false || path === '/v1/systemone') {
        throw new TypeError(
          `Multipart file uploads are not supported on ${path}; pass url, b64, or assets instead.`,
        );
      }
      return this._send<T>('POST', path, await this._multipartBody(body as Record<string, unknown>, files));
    }
    return this._request<T>('POST', path, body);
  }

  /** @internal Send a GET request and return the parsed JSON response. */
  async get<T>(path: string): Promise<T> {
    return this._request<T>('GET', path);
  }

  private async _request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return this._send<T>(method, path, body !== undefined ? JSON.stringify(body) : undefined);
  }

  /**
   * Send one request with the client's headers, timeout, and 429/503 retry. A string body is sent as JSON;
   * a FormData body lets fetch set the multipart Content-Type (with its boundary).
   */
  private async _send<T>(method: string, path: string, body?: string | FormData): Promise<T> {
    const url = `${this.baseURL}${path}`;
    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      'Authorization': `Bearer ${this.apiKey}`,
      'Accept': 'application/json',
    };
    if (typeof body === 'string') {
      headers['Content-Type'] = 'application/json';
    }

    let response: Response;
    for (let attempt = 0; ; attempt++) {
      try {
        response = await fetch(url, {
          method,
          headers,
          body,
          signal: AbortSignal.timeout(this.timeout),
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'TimeoutError') {
          throw new APIConnectionError(`Request timed out after ${this.timeout}ms`, err);
        }
        throw new APIConnectionError(
          `Connection error: ${err instanceof Error ? err.message : String(err)}`,
          err instanceof Error ? err : undefined,
        );
      }
      const retryable = response.status === 429 || response.status === 503;
      if (!retryable || attempt >= this.maxRetries) break;
      const retryAfterSec = parseRetryAfter(response.headers.get('retry-after'));
      const maxDelayMs = Math.min(MAX_RETRY_DELAY_MS, this.timeout);
      const delayMs =
        retryAfterSec !== undefined
          ? Math.min(Math.max(0, Math.round(retryAfterSec * 1000)), maxDelayMs)
          : Math.min(RETRY_DELAY_MS * Math.pow(2, attempt), maxDelayMs);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    if (!response.ok) {
      throw await APIError.fromResponse(response);
    }

    return (await response.json()) as T;
  }

  private _extractFiles(body: Record<string, unknown>): MultipartFile[] {
    const files: MultipartFile[] = [];
    if (!body || typeof body !== 'object') return files;
    const mediaFields = [
      ['images', 'image'],
      ['audio', 'audio'],
      ['documents', 'document'],
      ['signals', 'signal'],
    ] as const;
    for (const [field, partName] of mediaFields) {
      const arr = body[field] as Array<Record<string, unknown>> | undefined;
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (item && item.file != null) {
          files.push({
            field: partName,
            value: item.file as FileInput,
            mime: item.mime as string | undefined,
            filename: item.filename as string | undefined,
          });
        }
      }
    }
    const video = body['video'] as Record<string, unknown> | undefined;
    if (video?.file != null) {
      files.push({
        field: 'video',
        value: video.file as FileInput,
        mime: video.mime as string | undefined,
        filename: video.filename as string | undefined,
      });
    }
    return files;
  }

  /**
   * Build the multipart body: the request JSON (without the file refs) in a `json` part, and one part per file.
   * Each file part carries its content type and filename — the API rejects image parts sent as application/octet-stream.
   */
  private async _multipartBody(body: Record<string, unknown>, files: MultipartFile[]): Promise<FormData> {
    // Strip file-backed refs from the JSON payload so no orphan `{ filename }` / `{ mime }`
    // objects remain without `url` or `b64` (which causes HTTP 422).
    const jsonBody = { ...body };
    for (const field of ['images', 'audio', 'documents', 'signals']) {
      const arr = jsonBody[field];
      if (Array.isArray(arr)) {
        const remaining = arr.filter((item: Record<string, unknown>) => item?.file == null);
        if (remaining.length > 0) {
          jsonBody[field] = remaining;
        } else {
          delete jsonBody[field];
        }
      }
    }
    const video = jsonBody['video'];
    if (typeof video === 'object' && video != null && (video as Record<string, unknown>).file != null) {
      const { file: _f, mime: _m, filename: _fn, ...rest } = video as Record<string, unknown>;
      if (Object.keys(rest).length > 0) {
        jsonBody['video'] = rest;
      } else {
        delete jsonBody['video'];
      }
    }

    const form = new FormData();
    form.append('json', JSON.stringify(jsonBody));
    for (const { field, value, mime, filename } of files) {
      let bytes: Buffer;
      let type = mime;
      let name = filename;
      if (Buffer.isBuffer(value)) {
        bytes = value;
      } else if (typeof value === 'string') {
        bytes = await readFile(value);
        type ??= MIME_BY_EXTENSION[extname(value).toLowerCase()];
        name ??= basename(value);
      } else {
        throw new TypeError('`file` must be a Buffer or a file path.');
      }
      const resolvedMime = type ?? sniffMime(bytes);
      const blob = new Blob([bytes as unknown as BlobPart], { type: resolvedMime });
      form.append(field, blob, name ?? `${field}${EXT_BY_MIME[resolvedMime] ?? '.bin'}`);
    }
    return form;
  }
}

interface MultipartFile {
  field: string;
  value: FileInput;
  mime?: string;
  filename?: string;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.json': 'application/json',
  '.csv': 'text/csv',
  '.tsv': 'text/tab-separated-values',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.html': 'text/html',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
};

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/json': '.json',
  'text/csv': '.csv',
  'text/tab-separated-values': '.tsv',
  'text/plain': '.txt',
  'text/markdown': '.md',
  'text/html': '.html',
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'audio/wav': '.wav',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'audio/ogg': '.ogg',
  'audio/flac': '.flac',
};

/** Content type from the file's first bytes, for Buffers and paths with no known extension. */
function sniffMime(bytes: Buffer): string {
  const ascii = (start: number, end: number) => bytes.subarray(start, end).toString('latin1');
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'GIF8') return 'image/gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(0, 4) === 'fLaC') return 'audio/flac';
  if (ascii(0, 4) === '%PDF') return 'application/pdf';
  if (ascii(4, 8) === 'ftyp') return 'video/mp4';
  return 'application/octet-stream';
}
