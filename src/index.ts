import { Bivia } from './client.js';
export { Bivia } from './client.js';
export type { BiviaOptions } from './client.js';
export default Bivia;

// Resource classes
export {
  DecisionsResource,
  ExtractResource,
  GroundingResource,
  BatchResource,
  DataResource,
  ModelsResource,
  AudioResource,
  ServiceResource,
} from './resources/index.js';

// Error classes
export {
  APIError,
  BadRequestError,
  AuthenticationError,
  PermissionDeniedError,
  NotFoundError,
  PayloadTooLargeError,
  UnprocessableEntityError,
  RateLimitError,
  InternalServerError,
  APIConnectionError,
} from './errors.js';

// All types
export type {
  // Input types
  FileInput,
  ImageRef,
  AudioRef,
  DocumentRef,
  SignalRef,
  VideoRef,
  Mode,
  DecisionFields,
  AudioAttributeKind,

  // Request params
  BooleanParams,
  ChoiceParams,
  DecideParams,
  ScoreParams,
  SetParams,
  SpanParams,
  ExtractParams,
  ExtractManyParams,
  GroundParams,
  VideoGroundParams,
  AudioAttributeParams,
  DataDecisionParams,
  BatchQuestion,
  BatchParams,

  // Response types - shared
  Verification,
  EvidenceSpan,
  Evidence,
  DocumentNote,
  AbstainReason,

  // Response types - decision envelopes
  DecisionBase,
  BooleanDecision,
  ChoiceDecision,
  DecideDecision,
  DecideResult,
  CategoricalDecision,
  ScoreDecision,
  SetDecision,
  SpanDecision,
  QuestionBatchResponse,
  ExtractValue,
  ExtractResult,
  ExtractFieldsResult,
  ExtractDecision,
  GroundRegion,
  GroundDecision,
  VideoHit,
  VideoGroundDecision,
  AudioAttributeDecision,
  InsightItem,
  InsightsDecision,
  LocalizationPoint,
  LocalizationEvent,
  LocalizationDecision,
  DataDecision,

  // Batch response types
  BatchBooleanAnswer,
  BatchChoiceAnswer,
  BatchScoreAnswer,
  BatchSetAnswer,
  BatchBoxAnswer,
  BatchAnswer,
  BatchUsage,
  BatchResponse,

  // Model & service types
  Model,
  ModelList,
  ModalityCapability,
  Capabilities,
  Health,
  Readiness,
} from './types.js';
