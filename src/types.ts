// ---------------------------------------------------------------------------
// Shared input types
// ---------------------------------------------------------------------------

/**
 * A file input for multipart uploads: a Buffer, or a file path (which the client reads).
 * Set `mime` on the ref to choose the content type; otherwise it comes from the file extension or its first bytes.
 */
export type FileInput = Buffer | string;

/** An image reference: provide `url`, `b64`, or `file` for multipart upload. */
export interface ImageRef {
  /** Public HTTP(S) image URL. */
  url?: string;
  /** Base64-encoded image bytes. */
  b64?: string;
  /** Optional filename hint for multipart uploads. */
  filename?: string;
  /** MIME type for `b64` or `file` content (default: `image/png`). */
  mime?: string;
  /** File to upload via multipart (Buffer or file path). */
  file?: FileInput;
}

/** An audio clip reference: provide `url`, `b64`, or `file` for multipart upload. */
export interface AudioRef {
  /** Public HTTP(S) audio URL. */
  url?: string;
  /** Base64-encoded audio bytes. */
  b64?: string;
  /** Optional filename hint for multipart uploads. */
  filename?: string;
  /** MIME type for `b64` or `file` content (default: `audio/wav`). */
  mime?: string;
  /** File to upload via multipart (Buffer or file path). */
  file?: FileInput;
}

/** A document reference: provide `url`, `b64`, or `file` for multipart upload. */
export interface DocumentRef {
  /** Public HTTP(S) URL to fetch the document from. */
  url?: string;
  /** Base64-encoded file bytes. */
  b64?: string;
  /** Filename hint for format detection (e.g., `memo.txt`). */
  filename?: string;
  /** MIME type of the document. */
  mime?: string;
  /** File to upload via multipart (Buffer or file path). */
  file?: FileInput;
}

/**
 * A raw numeric signal for data-science decisions.
 *
 * Note: When `file` is provided, the signal is uploaded as a multipart `signal` part
 * and inline metadata fields (`name`, `fs`, `channels`, `dtype`) are ignored.
 */
export interface SignalRef {
  /** Human-readable name for the signal. */
  name?: string;
  /**
   * Signal data as a 2-D `[channels][timesteps]` array, a 1-D array of samples,
   * or a base64-encoded raw numeric buffer (pair with `channels` and `dtype`).
   * Optional when uploading a CSV/JSON signal via `file`.
   */
  data?: number[][] | number[] | string | null;
  /** Number of channels (required when `data` is a base64 buffer). */
  channels?: number;
  /** Sample rate in Hz. */
  fs?: number;
  /** Data type when `data` is a base64 buffer (default: `float32`). */
  dtype?: string;
  /** File to upload via multipart (CSV or JSON signal file: Buffer or file path). */
  file?: FileInput;
  /** Optional filename hint for multipart uploads. */
  filename?: string;
  /** Optional MIME type for multipart uploads (e.g., `text/csv`, `application/json`). */
  mime?: string;
}

/** A video clip reference: provide `url`, `b64`, or `file` for multipart upload. */
export interface VideoRef {
  /** Public HTTP(S) video URL. */
  url?: string;
  /** Base64-encoded video bytes. */
  b64?: string;
  /** Optional filename hint for multipart uploads. */
  filename?: string;
  /** MIME type (default: `video/mp4`). */
  mime?: string;
  /** File to upload via multipart (Buffer or file path). */
  file?: FileInput;
  /** Downscale frame long edge to this size before processing (64-1792, default: 896). */
  max_edge?: number;
}

// ---------------------------------------------------------------------------
// Common decision fields
// ---------------------------------------------------------------------------

/** Inference mode. */
export type Mode = 'fast' | 'deep';

/** Fields common to all decision request types. */
export interface DecisionFields {
  /** Text context for the decision. */
  state?: string;
  /** Images to include as context. */
  images?: ImageRef[];
  /** Audio clips to include as context. */
  audio?: AudioRef[];
  /** Documents to include as context. */
  documents?: DocumentRef[];
  /** The question to decide, or a list of questions for question-array batching. */
  question: string | string[];
  /** Optional domain hint (e.g., `finance`). */
  domain?: string;
  /** Inference mode: `fast` (default) or `deep`. */
  mode?: Mode;
  /** Whether to allow a reasoning trace before deciding (default: `true`). */
  think?: boolean;
  /** Whether the model may abstain if it lacks confidence (default: `true`). */
  allow_abstain?: boolean;
}

// ---------------------------------------------------------------------------
// Decision request params
// ---------------------------------------------------------------------------

/** Parameters for `POST /boolean`. */
export interface BooleanParams extends DecisionFields {}

/** Parameters for `POST /choice`. */
export interface ChoiceParams extends DecisionFields {
  /** The options to choose from (2-26 items). */
  choices: (string | number | boolean)[];
}

/** Parameters for `POST /decide`. */
export interface DecideParams extends Omit<DecisionFields, 'question'> {
  /**
   * The question to decide, or a list of questions for question-array batching.
   * Optional when an audio clip carries the spoken command.
   */
  question?: string | string[];
  /** Candidate outcomes (2-26 items). When omitted, the model infers options. */
  outcomes?: (string | number | boolean)[];
}

/** Parameters for `POST /score`. */
export interface ScoreParams extends DecisionFields {
  /** Inclusive `[low, high]` of the numeric scale (default: `[0, 1]`). */
  range?: [number, number];
  /** Number of evenly spaced levels on the scale (default: 11, range: 2-26). */
  buckets?: number;
}

/** Parameters for `POST /set`. */
export interface SetParams extends DecisionFields {
  /** The options to select from (zero or more may be selected). */
  options: (string | number | boolean)[];
}

/** Parameters for `POST /span`. */
export interface SpanParams {
  /** The text to search for spans in. */
  state?: string;
  /** Images (spans are still character ranges into `state`). */
  images?: ImageRef[];
  /** Documents. */
  documents?: DocumentRef[];
  /** Audio clips to decide over. */
  audio?: AudioRef[];
  /** What to locate in the text, or a list of questions for question-array batching. */
  question: string | string[];
  /** Optional domain hint. */
  domain?: string;
  /** `/span` has a single path: only `'fast'` is accepted. */
  mode?: 'fast';
  /** `/span` never thinks: only `false` is accepted. */
  think?: false;
}

/** Parameters for `POST /extract` (single field). */
export interface ExtractParams {
  /** Text context to extract from. */
  state?: string;
  /** Documents to extract from. */
  documents?: DocumentRef[];
  /** The field to extract. */
  question: string;
}

/** Parameters for `POST /extract` (multiple fields). */
export interface ExtractManyParams {
  /** Text context to extract from. */
  state?: string;
  /** Documents to extract from. */
  documents?: DocumentRef[];
  /** Fields to extract. */
  fields: string[];
}

/** Parameters for `POST /ground` (unified image and video grounding). */
export interface GroundParams {
  /** What to find (e.g., "the invoice total"). Empty detects regions broadly. */
  question?: string;
  /** The image(s) to search. */
  images?: ImageRef[];
  /** A video clip to scan instead of images. */
  video?: VideoRef;
  /** Optional domain hint. */
  domain?: string;
  /** Images: `'fast'` returns the single best match, `'deep'` every match. */
  mode?: Mode;
  /** Deep mode only: ignore regions smaller than this many patches (`>= 1`). */
  min_region_patches?: number;
  /** Video only: `'object'` (temporal intervals with boxes) or `'event'` (onset timestamps). */
  kind?: 'object' | 'event';
  /** Video only: seconds between coarse presence probes (default: 5.0). */
  coarse_step?: number;
  /** Video only: seconds precision of the onset search (default: 0.5). */
  fine_resolution?: number;
  /** Video only: whether to return per-frame bounding boxes on hit intervals (default: `true`). */
  boxes_on_hits?: boolean;
  /** Video only: maximum number of frames to probe (default: 200). */
  max_probes?: number;
  /** Allow abstention when no candidate clears the confidence bar (default: `true`). */
  allow_abstain?: boolean;
  /** @deprecated Not part of v1.1.0 `GroundRequest`. */
  documents?: DocumentRef[];
  /** @deprecated Not part of v1.1.0 `GroundRequest`. */
  state?: string;
}

/** Parameters for video grounding via `POST /ground`. */
export interface VideoGroundParams {
  /** The video clip to scan. */
  video: VideoRef;
  /** What to find in the video. */
  question?: string;
  /** @deprecated Use `question` instead. Mapped to `question` when sent to `POST /ground`. */
  query?: string;
  /** Optional domain hint. */
  domain?: string;
  /** `'object'` (temporal intervals with boxes) or `'event'` (onset timestamps). */
  kind?: 'object' | 'event';
  /** Seconds between coarse scan samples (default: 5.0). */
  coarse_step?: number;
  /** Seconds between fine scan samples within detected intervals (default: 0.5). */
  fine_resolution?: number;
  /** Whether to return per-frame bounding boxes on hit intervals (default: `true`). */
  boxes_on_hits?: boolean;
  /** Maximum number of frames to probe (default: 200). */
  max_probes?: number;
  /** Whether the model may abstain (default: `true`). */
  allow_abstain?: boolean;
}

/** Audio attribute classification target. */
export type AudioAttributeKind = 'emotion' | 'condition' | 'sound_event';

/** Parameters for `POST /audio/attribute`. */
export interface AudioAttributeParams {
  /** Attribute to classify (`emotion`, `condition`, or `sound_event`). */
  attr: AudioAttributeKind;
  /** Exactly one WAV audio clip to classify. */
  audio: AudioRef[];
}

/** Parameters for `POST /ds`. */
export interface DataDecisionParams {
  /** Raw numeric signals to analyze. */
  signals?: SignalRef[];
  /** Text context. */
  state?: string;
  /** Images. */
  images?: ImageRef[];
  /** Documents. */
  documents?: DocumentRef[];
  /** Audio clips to decide over. */
  audio?: AudioRef[];
  /** The question to decide. */
  question: string;
  /** Candidate answers. Required for `choice` or `set`; omit for `boolean`, `insights`, or `when`. */
  options?: (string | number | boolean)[];
  /**
   * Which decision or analysis mode to run: `set` (default), `choice`, `boolean`,
   * `insights`, or `when`. When `signals` are provided and both `kind` and `options`
   * are omitted, `when` or `insights` is inferred from `question`.
   */
  kind?: 'set' | 'choice' | 'boolean' | 'insights' | 'when';
  /** Optional domain hint. */
  domain?: string;
  /** Inference mode. */
  mode?: Mode;
  /** Whether to allow reasoning (default: `true`). */
  think?: boolean;
  /** Whether the model may abstain (default: `true`). */
  allow_abstain?: boolean;
}

// ---------------------------------------------------------------------------
// Batch request types
// ---------------------------------------------------------------------------

/** A single question in a batch request. */
export interface BatchQuestion {
  /** Question type: `boolean`/`noul`/`bool`, `choice`, `score`, `set`, `box`. */
  type?: string;
  /** The question text. */
  instructions?: string;
  /** Alternative to `instructions`. */
  question?: string;
  /** Choice options as a map (key -> description) or an array of names. */
  criteria?: Record<string, string> | (string | number | boolean)[];
  /** Choice names (used when `criteria` is empty). */
  options?: (string | number | boolean)[];
  /** Score bucket labels (array length sets the bucket count). */
  levels?: string[] | null;
  /** Score bucket count when `levels` is not provided (default: 11, range: 2-26). */
  buckets?: number;
}

/** Parameters for `POST /v1/systemone` (JSON only; multipart uploads are not supported). */
export interface BatchParams {
  /** Optional model name or alias from `GET /v1/models` (unknown values return HTTP 422). */
  model?: string;
  /** Shared text context. */
  state?: string;
  /** Shared images (URL or base64). */
  images?: ImageRef[];
  /** Shared audio clips (URL or base64). */
  audio?: AudioRef[];
  /** Shared documents (URL or base64). */
  documents?: DocumentRef[];
  /** Shared raw signals. */
  signals?: SignalRef[];
  /** Optional named assets map: `{ name: { type: 'image' | 'audio', format, data_base64 } }`. */
  assets?: Record<string, unknown> | null;
  /** Map of question name to typed question definition. */
  questions: Record<string, BatchQuestion>;
  /** Inference mode. */
  mode?: Mode;
}

// ---------------------------------------------------------------------------
// Response types - shared
// ---------------------------------------------------------------------------

/** Verification result from deep mode. */
export interface Verification {
  /** Whether the verification step ran. */
  performed: boolean;
  /** Verification outcome. */
  result: 'passed' | 'conflict' | 'insufficient' | 'not_applicable';
}

/** A character-offset span in the input text. */
export interface EvidenceSpan {
  /** Inclusive character offset into the `state` text. */
  start: number;
  /** Exclusive character offset. */
  end: number;
  /** The quoted substring. */
  text: string;
  /** Source document name when the span came from an attached document. */
  document?: string | null;
}

/** Evidence supporting the decision. */
export interface Evidence {
  /** Character ranges in the input text that support the decision. */
  spans: EvidenceSpan[];
}

/** Per-document extraction status. */
export interface DocumentNote {
  /** Filename or URL of the document. */
  document: string;
  /** Extraction status. */
  status: 'included' | 'skipped';
  /** Number of characters extracted. */
  chars?: number;
  /** Number of tokens. */
  tokens?: number;
  /** Whether the document was truncated. */
  truncated?: boolean;
  /** Why the document was truncated or skipped. */
  reason?: string;
}

/** Why the model abstained. */
export type AbstainReason =
  | 'low_confidence'
  | 'readout_disagreement'
  | 'insufficient_evidence'
  | 'unresolved_after_thinking'
  | null;

// ---------------------------------------------------------------------------
// Response types - decision envelopes
// ---------------------------------------------------------------------------

/** Base fields present on every decision response. */
export interface DecisionBase {
  /** The decision type that produced this answer. */
  type: string;
  /** `answered` or `abstained`. */
  status: 'answered' | 'abstained';
  /** Whether the model abstained (`true` when `status` is `abstained`). */
  abstain?: boolean;
  /** Why the model abstained (null when answered). */
  abstain_reason: AbstainReason;
  /** Inference mode used (`audio` when an audio clip was decided directly). */
  mode: 'fast' | 'deep' | 'audio';
  /** Whether thinking was allowed. */
  think_allowed?: boolean;
  /** Whether a reasoning trace was generated. */
  thought: boolean;
  /** Verification result. */
  verification: Verification;
  /** Evidence supporting the decision. */
  evidence: Evidence;
  /** Server-side processing time in milliseconds. */
  latency_ms: number;
  /** The model that produced this decision. */
  model: string;
  /** Decision policy used for this call (e.g., `fast-1`, `deep-2`). */
  policy?: string;
  /** Auto-routing metadata set when `/decide` framed the question. */
  read_as?: Record<string, unknown> | null;
  /** Transcribed spoken command when `/decide` received an audio command. */
  command?: string;
  /** Total tokens processed. */
  input_tokens?: number;
  /** Shared context tokens (optional; gateway or batch item metadata). */
  context_tokens?: number;
  /** Total tokens processed for this item (optional; gateway or batch item metadata). */
  processed_tokens?: number;
  /** Image-specific token count. */
  image_tokens?: number;
  /** Document-specific token count. */
  document_tokens?: number;
  /** Billing token count (`max(1000, input_tokens)`). */
  billable_tokens?: number;
  /** Per-document extraction notes. */
  document_notes?: DocumentNote[];
}

/** Response from `/boolean`. */
export interface BooleanDecision extends DecisionBase {
  type: 'boolean';
  /** `"yes"`, `"no"`, or `null` when abstained. */
  value: 'yes' | 'no' | null;
  /** P(value). Omitted when the model abstains. */
  probability?: number;
  /** Probability of `yes` and `no`, summing to 1. */
  distribution: { yes: number; no: number };
}

/** Response from `/choice`. */
export interface ChoiceDecision extends DecisionBase {
  type: 'choice';
  /** The chosen option, or `null` when abstained. */
  value: string | null;
  /** P(value). Omitted when the model abstains. */
  probability?: number;
  /** Probability of each option, summing to 1. */
  distribution: Record<string, number>;
}

/** Response from `/decide` when returning a generic decide envelope. */
export interface DecideDecision extends DecisionBase {
  type: 'decide';
  /** The chosen value, or `null` when abstained. */
  value: string | null;
  /** P(value). Omitted when the model abstains. */
  probability?: number;
  /** Probability of each option, summing to 1. */
  distribution: Record<string, number>;
}

/** Union of boolean, choice, and decide responses. */
export type CategoricalDecision = BooleanDecision | ChoiceDecision | DecideDecision;

/** Response from `/score`. */
export interface ScoreDecision extends DecisionBase {
  type: 'score';
  /** Expected value on the requested range, or `null` when abstained. */
  value: number | null;
  /** Per-level probability mass. */
  levels: Record<string, number>;
}

/** Response from `/set`. */
export interface SetDecision extends DecisionBase {
  type: 'set';
  /** Options with probability >= 0.5, in request order. */
  value: (string | number | boolean)[];
  /** Independent P(option applies) for each option. */
  probabilities: Record<string, number>;
}

/** Response from `/span`. */
export interface SpanDecision extends DecisionBase {
  type: 'span';
  /** Text spans found in the input. */
  value: EvidenceSpan[];
}

/** A detected region in an image. */
export interface GroundRegion {
  /** Label of the detected object. */
  label: string;
  /** `[x1, y1, x2, y2]` coordinates normalized to `[0, 1000]`. */
  box: [number, number, number, number];
  /** Detection confidence. */
  score?: number;
}

/** Response from `/ground` for images. Does not include the full decision envelope. */
export interface GroundDecision {
  type: 'ground';
  /** Detected regions. Empty array when nothing found. */
  value: GroundRegion[];
  /** Number of regions found. */
  count: number;
  /** Whether any regions were detected. */
  found: boolean;
  /** Always `true` for grounding responses. */
  grounded: boolean;
  /** Present when `/decide` auto-framed the question as grounding. */
  read_as?: Record<string, unknown> | null;
  /** Total tokens processed. */
  input_tokens?: number;
  /** Shared context tokens (optional). */
  context_tokens?: number;
  /** Total tokens processed for this item (optional). */
  processed_tokens?: number;
  /** Image-specific token count. */
  image_tokens?: number;
  /** Billing token count. */
  billable_tokens?: number;
}

/** Any single-question decision returned by `POST /decide`. */
export type DecideResult =
  | DecideDecision
  | BooleanDecision
  | ChoiceDecision
  | ScoreDecision
  | SetDecision
  | SpanDecision
  | GroundDecision;

/**
 * Response when `question` is passed as an array of strings to `/decide`,
 * `/boolean`, `/choice`, `/score`, `/set`, or `/span`.
 */
export interface QuestionBatchResponse<T = DecideResult> {
  /** Model identifier that produced the results. */
  model: string;
  /** Number of questions answered. */
  count: number;
  /** Individual decision envelopes in request order. */
  results: T[];
  /** Token usage for the question batch. */
  usage: BatchUsage;
}

/** A single extracted field value. */
export interface ExtractValue {
  /** The result type. */
  type: 'extract';
  /** The field that was asked for. */
  field: string;
  /** The extracted value, copied from the source. Null when not found. */
  value: string | null;
  /** Inclusive character offset into the source text. */
  start?: number;
  /** Exclusive character offset. */
  end?: number;
  /** Extraction confidence. */
  confidence?: number;
  /** Whether the field was found in the source. */
  found: boolean;
  /** Always `true` — values are copied from the source, not generated. */
  grounded: boolean;
  /** Whether the input text was truncated before extraction. */
  truncated?: boolean;
  /** Whether the extracted span was anchored in the source. */
  anchored?: boolean;
  /** Source document name when extracted from an attached document. */
  document?: string;
}

/** Response from `POST /extract` for a single field (`question`). */
export interface ExtractResult extends ExtractValue {
  /** Tokens processed for this request. */
  input_tokens?: number;
  /** Image-tile part of `input_tokens`. */
  image_tokens?: number;
  /** Document part of `input_tokens`; present when documents were sent. */
  document_tokens?: number | null;
  /** Per-document status; present when documents were sent. */
  document_notes?: DocumentNote[] | null;
  /** Tokens billed for this request (`max(1000, input_tokens)`). */
  billable_tokens?: number;
}

/** Response from `POST /extract` for multiple fields (`fields`). */
export interface ExtractFieldsResult {
  type: 'extract';
  /** Extracted field values keyed by field name. */
  values: Record<string, ExtractValue>;
  /** Always `true` — extractions are grounded in the source. */
  grounded: boolean;
  /** Tokens processed for this request. */
  input_tokens?: number;
  /** Image-tile part of `input_tokens`. */
  image_tokens?: number;
  /** Document part of `input_tokens`; present when documents were sent. */
  document_tokens?: number | null;
  /** Per-document status; present when documents were sent. */
  document_notes?: DocumentNote[] | null;
  /** Tokens billed for this request (`max(1000, input_tokens)`). */
  billable_tokens?: number;
}

/** Union alias for single-field (`ExtractResult`) and multi-field (`ExtractFieldsResult`) extraction responses. */
export type ExtractDecision = ExtractResult | ExtractFieldsResult;

/** A temporal hit in a video scan. */
export interface VideoHit {
  /** Start time in seconds (object kind). */
  start?: number;
  /** End time in seconds (object kind). */
  end?: number;
  /** Peak confidence time (object kind). */
  peak_t?: number;
  /** Onset time in seconds (event kind). */
  onset_t?: number | null;
  /** Detection confidence. */
  confidence: number;
  /** Per-frame bounding boxes (object kind, when `boxes_on_hits` is true). */
  boxes?: GroundRegion[];
}

/** Response from `POST /ground` when a `video` is provided. */
export interface VideoGroundDecision {
  type: 'video_ground';
  /** `object` or `event`. */
  kind: 'object' | 'event';
  /** Total clip duration in seconds. */
  duration_s: number;
  /** Number of frames probed. */
  scanned?: number;
  /** Whether scanning was truncated by `max_probes`. */
  truncated?: boolean;
  /** Detected intervals or events. */
  hits: VideoHit[];
  /** Optional speech-track metadata when the video contains audio. */
  audio?: Record<string, unknown> | null;
  /** Total tokens processed. */
  input_tokens?: number;
  /** Image-specific token count. */
  image_tokens?: number;
  /** Billing token count. */
  billable_tokens?: number;
}

/** Response from `POST /audio/attribute`. */
export interface AudioAttributeDecision {
  type: 'attribute';
  /** Classified attribute kind. */
  attribute: AudioAttributeKind;
  /** Top predicted class label, or `null` when abstained. */
  value: string | null;
  /** Same as `value`. */
  label: string | null;
  /** Probability distribution across all classes for the requested attribute. */
  scores: Record<string, number>;
  /** `answered` or `abstained`. */
  status: 'answered' | 'abstained';
  /** Whether the model abstained. */
  abstain?: boolean;
  /** Why the model abstained (null when answered). */
  abstain_reason?: AbstainReason | string | null;
  /** Total tokens processed. */
  input_tokens?: number;
  /** Image-specific token count. */
  image_tokens?: number;
  /** Billing token count. */
  billable_tokens?: number;
}

/** A single ranked statistical finding in an `InsightsDecision`. */
export interface InsightItem {
  /** Finding category (e.g., `trend`, `outliers`, `change_point`, `seasonality`). */
  category: string;
  /** Plain-language finding description. */
  finding: string;
  /** Confidence score. */
  confidence: number;
  /** Statistical test evidence (e.g., `Mann-Kendall tau=+1.00, p=0.000`). */
  evidence: string;
  /** Signal name (present when multiple signals were provided). */
  signal?: string;
}

/** Response from `POST /ds` with `kind: 'insights'`. */
export interface InsightsDecision {
  type: 'insights';
  /** Plain-language finding strings ranked by effect size. */
  value: string[];
  /** Structured statistical findings. */
  insights: InsightItem[];
  /** Templated plain-language summary of the findings. */
  summary: string;
  /** `answered` or `abstained`. */
  status: 'answered' | 'abstained';
  /** Whether the model abstained. */
  abstain?: boolean;
  /** Why the model abstained (null when answered). */
  abstain_reason?: AbstainReason | string | null;
  /** Total tokens processed. */
  input_tokens?: number;
  /** Image-specific token count. */
  image_tokens?: number;
  /** Billing token count. */
  billable_tokens?: number;
}

/** A sample index and optional timestamp in a signal localization event. */
export interface LocalizationPoint {
  /** Zero-based sample index. */
  index: number;
  /** Timestamp in seconds (present when `fs` is provided on the signal). */
  seconds?: number | null;
}

/** A localized temporal event in a signal. */
export interface LocalizationEvent {
  /** Name of the signal where the event occurred. */
  signal: string;
  /** Event kind (e.g., `spike`, `level_shift`, `shift`). */
  kind: string;
  /** Point where the event occurred. */
  at: LocalizationPoint;
  /** Optional start/end span for interval events. */
  span?: {
    start?: LocalizationPoint;
    end?: LocalizationPoint;
  };
  /** Human-readable detail string. */
  detail: string;
  /** Detection confidence. */
  confidence: number;
}

/** Response from `POST /ds` with `kind: 'when'`. */
export interface LocalizationDecision {
  type: 'localization';
  /** Detected temporal events. */
  value: LocalizationEvent[];
  /** Plain-language summary. */
  summary: string;
  /** `answered` or `abstained`. */
  status: 'answered' | 'abstained';
  /** Whether the model abstained. */
  abstain?: boolean;
  /** Why the model abstained (null when answered). */
  abstain_reason?: AbstainReason | string | null;
  /** Total tokens processed. */
  input_tokens?: number;
  /** Image-specific token count. */
  image_tokens?: number;
  /** Billing token count. */
  billable_tokens?: number;
}

/** Any response returned by `POST /ds`. */
export type DataDecision =
  | SetDecision
  | CategoricalDecision
  | InsightsDecision
  | LocalizationDecision;

// ---------------------------------------------------------------------------
// Batch response types
// ---------------------------------------------------------------------------

/** Batch boolean answer. */
export interface BatchBooleanAnswer {
  type: 'noul';
  /** P(yes) in [0, 1]. */
  noul?: number;
  /** Same as `noul`. */
  probability?: number;
  confidence: number | null;
  abstained: boolean;
  abstain?: boolean;
  abstain_reason?: AbstainReason | string | null;
}

/** Batch choice answer. */
export interface BatchChoiceAnswer {
  type: 'choice';
  /** The selected choice. */
  choice: string | number | boolean | null;
  /** P(choice). Null when abstained. */
  confidence: number | null;
  /** Per-option probabilities. */
  probabilities?: Record<string, number>;
  abstained: boolean;
  abstain?: boolean;
  abstain_reason?: AbstainReason | string | null;
}

/** Batch score answer. */
export interface BatchScoreAnswer {
  type: 'score';
  /** Expected value on `0..N-1` (default scale). Null when abstained. */
  score: number | null;
  confidence: number | null;
  /** Index to label mapping. */
  legend?: Record<string, string>;
  /** Per-bucket probabilities. */
  probabilities?: Record<string, number>;
  /** Per-level distribution. */
  distribution?: Record<string, number>;
  abstained: boolean;
  abstain?: boolean;
  abstain_reason?: AbstainReason | string | null;
}

/** Batch set answer. */
export interface BatchSetAnswer {
  type: 'set';
  /** Options selected (probability >= 0.5). Null when abstained in deep mode. */
  selected: (string | number | boolean)[] | null;
  /** Per-option probabilities. */
  probabilities?: Record<string, number>;
  abstained: boolean;
  abstain?: boolean;
  abstain_reason?: AbstainReason | string | null;
}

/** Batch box answer (visual grounding). */
export interface BatchBoxAnswer {
  type: 'box';
  /** Normalized [0, 1] bounding box. Null when abstained. */
  box: { left: number; top: number; right: number; bottom: number } | null;
  /** Label. */
  label?: string;
  confidence: number | null;
  abstained: boolean;
  abstain?: boolean;
  abstain_reason?: AbstainReason | string | null;
}

/** Any batch answer type. */
export type BatchAnswer =
  | BatchBooleanAnswer
  | BatchChoiceAnswer
  | BatchScoreAnswer
  | BatchSetAnswer
  | BatchBoxAnswer;

/** Batch / question-batch usage statistics. */
export interface BatchUsage {
  /** Number of questions in the batch. */
  questions: number;
  /** Tokens in the shared context (optional; billed once). */
  context_tokens?: number;
  /** Shared context tokens plus marginal question tokens. */
  input_tokens: number;
  /** Total tokens processed across all questions (optional). */
  processed_tokens?: number;
  /** Typically 0 for decision readouts. */
  output_tokens?: number;
  /** Billable token count (`max(1000, input_tokens)`). */
  billable_tokens: number;
}

/** Response from `POST /v1/systemone`. */
export interface BatchResponse {
  model: string;
  /** Concrete model version (optional; e.g., `0.2.0`). */
  model_version?: string;
  /** Answers keyed by the question names from the request. */
  answers: Record<string, BatchAnswer>;
  usage: BatchUsage;
}

// ---------------------------------------------------------------------------
// Models & service response types
// ---------------------------------------------------------------------------

/** A model entry. */
export interface Model {
  name: string;
  /** Concrete model version (optional). */
  version?: string;
  /** Accepted model aliases (optional). */
  aliases?: string[];
  description?: string;
  release_date?: string;
}

/** Response from `GET /v1/models`. */
export interface ModelList {
  models: Model[];
}

/** Modality capability flags. */
export interface ModalityCapability {
  available: boolean;
  grounding_available?: boolean;
  endpoint?: string;
  [key: string]: unknown;
}

/** Response from `GET /capabilities`. */
export interface Capabilities {
  model: string;
  /** Supported decision types. */
  decision_types: string[];
  /** Available input modalities. */
  modalities: Record<string, ModalityCapability>;
  /** Supported evidence types (booleans or descriptive strings). */
  evidence: Record<string, unknown>;
  /** Whether abstention is enabled. */
  abstention: boolean;
  /** Grounded field extraction capability metadata (`/extract`). */
  extraction?: Record<string, unknown>;
  /** Path to the OpenAPI JSON specification. */
  openapi?: string;
}

/** Response from `GET /health`. */
export interface Health {
  status: string;
  /** Whether the service can serve decisions. */
  ready: boolean;
  /** Model version. */
  model: string;
  /** Same content as `GET /capabilities`. */
  capabilities: Capabilities | Record<string, unknown>;
  [key: string]: unknown;
}

/** Response from `GET /ready`. */
export interface Readiness {
  ready: boolean;
  [key: string]: unknown;
}
