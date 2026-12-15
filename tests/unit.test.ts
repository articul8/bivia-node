import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import Bivia, {
  PayloadTooLargeError,
  RateLimitError,
  UnprocessableEntityError,
  AuthenticationError,
} from '../src/index.js';
import { VERSION } from '../src/version.js';

interface CapturedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | FormData | undefined;
}

let originalFetch: typeof globalThis.fetch;
let requests: CapturedRequest[] = [];

function mockFetch(
  handler: (req: CapturedRequest, callIndex: number) => Response | Promise<Response>,
) {
  requests = [];
  let idx = 0;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const req: CapturedRequest = {
      url,
      method: init?.method ?? 'GET',
      headers: (init?.headers as Record<string, string>) ?? {},
      body: init?.body as string | FormData | undefined,
    };
    requests.push(req);
    return handler(req, idx++);
  }) as typeof globalThis.fetch;
}

function jsonResponse(data: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

describe('Bivia Node SDK v1.1.0 unit tests', () => {
  beforeEach(() => {
    originalFetch = globalThis.fetch;
    requests = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('sends v1.1.0 X-A8-Client-App header by default', async () => {
    mockFetch(() => jsonResponse({ ready: true }));
    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });
    const res = await client.service.ready();
    assert.equal(res.ready, true);
    assert.equal(VERSION, '1.1.0');
    assert.equal(requests[0].headers['X-A8-Client-App'], 'bivia-node/1.1.0');
    assert.equal(requests[0].headers['Authorization'], 'Bearer test-key');
  });

  it('service.health() and service.ready() hit GET /health and GET /ready', async () => {
    mockFetch((req) => {
      if (req.url.endsWith('/health')) {
        return jsonResponse({
          status: 'ok',
          ready: true,
          model: 'dec-1',
          capabilities: { model: 'dec-1', decision_types: ['boolean'], modalities: {}, evidence: {}, abstention: true },
        });
      }
      return jsonResponse({ ready: true });
    });
    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });
    const health = await client.service.health();
    const ready = await client.service.ready();
    assert.equal(health.status, 'ok');
    assert.equal(health.ready, true);
    assert.equal(ready.ready, true);
    assert.equal(requests[0].method, 'GET');
    assert.equal(requests[0].url, 'https://mock.bivia.test/health');
    assert.equal(requests[1].method, 'GET');
    assert.equal(requests[1].url, 'https://mock.bivia.test/ready');
  });

  it('audio.attribute() posts to /audio/attribute (JSON and multipart)', async () => {
    mockFetch(() =>
      jsonResponse({
        type: 'attribute',
        attribute: 'emotion',
        value: 'frustrated',
        label: 'frustrated',
        scores: { frustrated: 0.88, neutral: 0.12 },
        status: 'answered',
        abstain: false,
        abstain_reason: null,
        input_tokens: 1200,
        billable_tokens: 1200,
      }),
    );
    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });

    const r1 = await client.audio.attribute({
      attr: 'emotion',
      audio: [{ url: 'https://example.com/call.wav' }],
    });
    assert.equal(r1.type, 'attribute');
    assert.equal(r1.value, 'frustrated');
    assert.equal(requests[0].url, 'https://mock.bivia.test/audio/attribute');

    // Multipart with FLAC magic bytes
    const flacBuf = Buffer.from('fLaC00000000', 'latin1');
    const r2 = await client.audio.attribute({
      attr: 'condition',
      audio: [{ file: flacBuf, filename: 'clip.flac' }],
    });
    assert.equal(r2.status, 'answered');
    assert.ok(requests[1].body instanceof FormData);
    const form = requests[1].body as FormData;
    const jsonPart = JSON.parse(String(form.get('json')));
    assert.equal(jsonPart.attr, 'condition');
    assert.equal(jsonPart.audio, undefined);
    const audioPart = form.get('audio') as File;
    assert.equal(audioPart.name, 'clip.flac');
    assert.equal(audioPart.type, 'audio/flac');
  });

  it('grounding.video() posts to unified POST /ground with question (and query fallback)', async () => {
    mockFetch(() =>
      jsonResponse({
        type: 'video_ground',
        kind: 'event',
        duration_s: 30.0,
        scanned: 12,
        truncated: false,
        hits: [{ onset_t: 4.5, confidence: 0.91 }, { onset_t: null, confidence: 0.2 }],
        audio: { transcript: 'alarm triggered' },
      }),
    );
    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });

    const r1 = await client.grounding.video({
      video: { url: 'https://example.com/clip.mp4' },
      question: 'tank alarm turns on',
      kind: 'event',
      coarse_step: 2.0,
    });
    assert.equal(r1.type, 'video_ground');
    assert.equal(requests[0].url, 'https://mock.bivia.test/ground');
    const body1 = JSON.parse(requests[0].body as string);
    assert.equal(body1.question, 'tank alarm turns on');
    assert.equal(body1.query, undefined);

    // Deprecated `query` fallback
    await client.grounding.video({
      video: { url: 'https://example.com/clip.mp4' },
      query: 'red car',
      kind: 'object',
    });
    const body2 = JSON.parse(requests[1].body as string);
    assert.equal(body2.question, 'red car');
    assert.equal(body2.query, undefined);
  });

  it('extract.extract() returns flat ExtractResult while extract.extractMany() returns ExtractFieldsResult', async () => {
    mockFetch((req) => {
      const parsed = JSON.parse(req.body as string);
      if ('question' in parsed) {
        return jsonResponse({
          type: 'extract',
          field: 'notice period',
          value: '60 days',
          start: 42,
          end: 49,
          confidence: 0.97,
          found: true,
          grounded: true,
          anchored: true,
          document: 'contract.pdf',
          input_tokens: 1500,
          billable_tokens: 1500,
        });
      }
      return jsonResponse({
        type: 'extract',
        grounded: true,
        values: {
          'notice period': {
            type: 'extract',
            field: 'notice period',
            value: '60 days',
            found: true,
            grounded: true,
          },
        },
        input_tokens: 1500,
        billable_tokens: 1500,
      });
    });

    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });
    const single = await client.extract.extract({
      question: 'notice period',
      state: 'Terminate with 60 days notice.',
    });
    assert.equal(single.value, '60 days');
    assert.equal(single.field, 'notice period');
    assert.equal(single.anchored, true);
    assert.equal(single.document, 'contract.pdf');

    const many = await client.extract.extractMany({
      fields: ['notice period'],
      state: 'Terminate with 60 days notice.',
    });
    assert.equal(many.values['notice period'].value, '60 days');
  });

  it('data.decide() supports insights, when, 1-D signals, audio, and multipart signal upload', async () => {
    mockFetch((req) => {
      if (req.body instanceof FormData) {
        return jsonResponse({
          type: 'localization',
          value: [
            {
              signal: 'temp',
              kind: 'spike',
              at: { index: 42, seconds: 42.0 },
              detail: 'spike detected',
              confidence: 0.94,
            },
          ],
          summary: 'Spike at 42s',
          status: 'answered',
        });
      }
      const parsed = JSON.parse(req.body as string);
      if (parsed.kind === 'insights') {
        return jsonResponse({
          type: 'insights',
          value: ['Strong upward trend'],
          insights: [
            {
              category: 'trend',
              finding: 'Strong upward trend',
              confidence: 0.99,
              evidence: 'Mann-Kendall tau=+1.00, p=0.000',
              signal: 'temp',
            },
          ],
          summary: 'Upward trend detected.',
          status: 'answered',
        });
      }
      return jsonResponse({
        type: 'set',
        status: 'answered',
        abstain_reason: null,
        mode: 'fast',
        thought: false,
        verification: { performed: false, result: 'not_applicable' },
        evidence: { spans: [] },
        latency_ms: 10,
        model: 'dec-1',
        value: ['drift'],
        probabilities: { drift: 0.85 },
      });
    });

    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });

    const insights = await client.data.decide({
      question: 'What stands out?',
      kind: 'insights',
      signals: [{ name: 'temp', data: [1, 2, 3, 4, 5], fs: 1 }],
      audio: [{ url: 'https://example.com/operator-note.wav' }],
    });
    assert.equal(insights.type, 'insights');
    assert.equal(insights.insights[0].category, 'trend');
    const insightsReqBody = JSON.parse(requests[0].body as string);
    assert.deepEqual(insightsReqBody.audio, [{ url: 'https://example.com/operator-note.wav' }]);

    const loc = await client.data.decide({
      question: 'When did it spike?',
      kind: 'when',
      signals: [{ file: Buffer.from('t,v\n0,1.0\n1,9.9\n'), filename: 'temp.csv', mime: 'text/csv' }],
    });
    assert.equal(loc.type, 'localization');
    assert.equal(loc.value[0].at.index, 42);
    const form = requests[1].body as FormData;
    const sigPart = form.get('signal') as File;
    assert.equal(sigPart.name, 'temp.csv');
    assert.equal(sigPart.type, 'text/csv');
    const jsonPart = JSON.parse(String(form.get('json')));
    assert.equal(jsonPart.signals, undefined);
  });

  it('supports question-array batching and optional DecideParams.question', async () => {
    mockFetch((req) => {
      const parsed = JSON.parse(req.body as string);
      if (Array.isArray(parsed.question)) {
        return jsonResponse({
          model: 'dec-1',
          count: parsed.question.length,
          results: parsed.question.map(() => ({
            type: 'boolean',
            status: 'answered',
            abstain: false,
            abstain_reason: null,
            mode: 'fast',
            thought: false,
            verification: { performed: false, result: 'not_applicable' },
            evidence: { spans: [] },
            latency_ms: 5,
            model: 'dec-1',
            policy: 'fast-1',
            value: 'yes',
            probability: 0.95,
            distribution: { yes: 0.95, no: 0.05 },
          })),
          usage: { questions: parsed.question.length, input_tokens: 500, billable_tokens: 1000 },
        });
      }
      return jsonResponse({
        type: 'boolean',
        status: 'answered',
        abstain: false,
        abstain_reason: null,
        mode: 'audio',
        command: 'Is the alarm active?',
        read_as: { read_as: 'boolean', question: 'Is the alarm active?' },
        thought: false,
        verification: { performed: false, result: 'not_applicable' },
        evidence: { spans: [] },
        latency_ms: 20,
        model: 'dec-1',
        value: 'yes',
        probability: 0.9,
        distribution: { yes: 0.9, no: 0.1 },
      });
    });

    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });
    const batch = await client.decisions.boolean({
      question: ['Is this urgent?', 'Is this a billing issue?'],
      state: 'Double-charged today, canceling now.',
    });
    assert.equal(batch.count, 2);
    assert.equal(batch.results.length, 2);
    assert.equal(batch.results[0].value, 'yes');

    const spoken = await client.decisions.create({
      audio: [{ url: 'https://example.com/cmd.wav' }],
    });
    assert.equal(spoken.type, 'boolean');
    if (spoken.type === 'boolean') {
      assert.equal(spoken.command, 'Is the alarm active?');
    }
  });

  it('batch.create() rejects multipart files and supports assets + nullable BatchSetAnswer.selected', async () => {
    mockFetch(() =>
      jsonResponse({
        model: 'dec-1',
        model_version: '0.2.0',
        answers: {
          tags: {
            type: 'set',
            selected: null,
            abstained: true,
            abstain: true,
            abstain_reason: 'low_confidence',
          },
        },
        usage: { questions: 1, context_tokens: 100, input_tokens: 120, processed_tokens: 120, billable_tokens: 1000 },
      }),
    );

    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });
    await assert.rejects(
      () =>
        client.batch.create({
          images: [{ file: Buffer.from('abc') }],
          questions: { q: { type: 'boolean', instructions: 'Ok?' } },
        }),
      /Multipart file uploads are not supported on \/v1\/systemone/,
    );

    const res = await client.batch.create({
      assets: { img1: { type: 'image', format: 'jpeg', data_base64: 'AAAA' } },
      questions: { tags: { type: 'set', instructions: 'Select tags', options: ['a', 'b'] } },
    });
    assert.equal(res.model_version, '0.2.0');
    assert.equal(res.answers.tags.type, 'set');
    if (res.answers.tags.type === 'set') {
      assert.equal(res.answers.tags.selected, null);
      assert.equal(res.answers.tags.abstain_reason, 'low_confidence');
    }
  });

  it('retries 429 and 503 honoring Retry-After, and exposes retryAfter on RateLimitError', async () => {
    mockFetch((_req, i) => {
      if (i === 0) return jsonResponse({ message: 'rate limited' }, 429, { 'retry-after': '0' });
      if (i === 1) return jsonResponse({ detail: 'cold start' }, 503, { 'retry-after': '0' });
      return jsonResponse({ ready: true });
    });

    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test', maxRetries: 2 });
    const res = await client.service.ready();
    assert.equal(res.ready, true);
    assert.equal(requests.length, 3);

    // Exhaust retries -> RateLimitError with retryAfter and body.message
    mockFetch(() => jsonResponse({ message: 'Too many requests' }, 429, { 'retry-after': '12' }));
    const noRetryClient = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test', maxRetries: 0 });
    await assert.rejects(
      () => noRetryClient.service.ready(),
      (err: unknown) => {
        assert.ok(err instanceof RateLimitError);
        assert.equal(err.status, 429);
        assert.equal(err.retryAfter, 12);
        assert.equal(err.message, '429 Too many requests');
        return true;
      },
    );
  });

  it('formats FastAPI 422 detail arrays, reads body.message, and maps 413 to PayloadTooLargeError', async () => {
    const client = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test' });

    mockFetch(() =>
      jsonResponse(
        {
          detail: [
            { loc: ['body', 'buckets'], msg: 'Input should be less than or equal to 26', type: 'less_than_equal' },
          ],
        },
        422,
      ),
    );
    await assert.rejects(
      () => client.decisions.score({ question: 'Rate?', buckets: 30 }),
      (err: unknown) => {
        assert.ok(err instanceof UnprocessableEntityError);
        assert.ok(!err.message.includes('[object Object]'));
        assert.ok(err.message.includes('body.buckets: Input should be less than or equal to 26'));
        return true;
      },
    );

    mockFetch(() => jsonResponse({ message: 'Invalid API key' }, 401));
    await assert.rejects(
      () => client.models.list(),
      (err: unknown) => {
        assert.ok(err instanceof AuthenticationError);
        assert.equal(err.message, '401 Invalid API key');
        return true;
      },
    );

    mockFetch(() => jsonResponse({ detail: 'Payload exceeds 50 MB limit' }, 413));
    await assert.rejects(
      () => client.models.list(),
      (err: unknown) => {
        assert.ok(err instanceof PayloadTooLargeError);
        assert.equal(err.status, 413);
        assert.equal(err.message, '413 Payload exceeds 50 MB limit');
        return true;
      },
    );

    // 413 with { error, limit_mb }
    mockFetch(() => jsonResponse({ error: 'Payload too large', limit_mb: 10 }, 413));
    await assert.rejects(
      () => client.models.list(),
      (err: unknown) => {
        assert.ok(err instanceof PayloadTooLargeError);
        assert.equal(err.status, 413);
        assert.equal(err.message, '413 Payload too large (limit: 10 MB)');
        return true;
      },
    );

    // Empty detail ("" or []) falls through to message / error
    mockFetch(() => jsonResponse({ detail: '', message: 'Fallback message' }, 400));
    await assert.rejects(
      () => client.models.list(),
      (err: unknown) => {
        assert.equal((err as Error).message, '400 Fallback message');
        return true;
      },
    );

    mockFetch(() => jsonResponse({ detail: [], error: 'Fallback error' }, 400));
    await assert.rejects(
      () => client.models.list(),
      (err: unknown) => {
        assert.equal((err as Error).message, '400 Fallback error');
        return true;
      },
    );
  });

  it('parses HTTP-date Retry-After and caps retry delay by MAX_RETRY_DELAY_MS and timeout', async () => {
    const pastDate = new Date(Date.now() - 5_000).toUTCString();
    const futureDate = new Date(Date.now() + 120_000).toUTCString();

    // HTTP-date Retry-After on RateLimitError
    mockFetch(() => jsonResponse({ message: 'Too many requests' }, 429, { 'retry-after': futureDate }));
    const noRetryClient = new Bivia({ apiKey: 'test-key', baseURL: 'https://mock.bivia.test', maxRetries: 0 });
    await assert.rejects(
      () => noRetryClient.service.ready(),
      (err: unknown) => {
        assert.ok(err instanceof RateLimitError);
        assert.ok(typeof err.retryAfter === 'number' && err.retryAfter > 60);
        return true;
      },
    );

    // Unbounded Retry-After is capped by client timeout during retry sleep
    const origSetTimeout = globalThis.setTimeout;
    const delays: number[] = [];
    globalThis.setTimeout = ((fn: (...args: unknown[]) => void, ms?: number) => {
      delays.push(ms ?? 0);
      fn();
      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as typeof globalThis.setTimeout;
    try {
      mockFetch((_req, i) => {
        if (i === 0) return jsonResponse({ message: 'slow down' }, 429, { 'retry-after': '9999' });
        if (i === 1) return jsonResponse({ message: 'cold start' }, 503, { 'retry-after': pastDate });
        return jsonResponse({ ready: true });
      });
      const cappedClient = new Bivia({
        apiKey: 'test-key',
        baseURL: 'https://mock.bivia.test',
        timeout: 5_000,
        maxRetries: 2,
      });
      const res = await cappedClient.service.ready();
      assert.equal(res.ready, true);
      assert.deepEqual(delays, [5_000, 0]);
    } finally {
      globalThis.setTimeout = origSetTimeout;
    }
  });
});
