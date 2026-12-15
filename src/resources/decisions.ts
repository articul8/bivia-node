import type { Bivia } from '../client.js';
import type {
  BooleanParams,
  ChoiceParams,
  DecideParams,
  ScoreParams,
  SetParams,
  SpanParams,
  BooleanDecision,
  ChoiceDecision,
  DecideResult,
  ScoreDecision,
  SetDecision,
  SpanDecision,
  QuestionBatchResponse,
} from '../types.js';

/**
 * Decision primitives: boolean, choice, decide, score, set, and span.
 *
 * Each method takes a question (or array of questions for batching) with optional
 * context and returns a typed, calibrated answer.
 */
export class DecisionsResource {
  private client: Bivia;

  constructor(client: Bivia) {
    this.client = client;
  }

  /** Yes/no decision with calibrated probability. */
  async boolean(params: BooleanParams & { question: string }): Promise<BooleanDecision>;
  async boolean(params: BooleanParams & { question: string[] }): Promise<QuestionBatchResponse<BooleanDecision>>;
  async boolean(params: BooleanParams): Promise<BooleanDecision | QuestionBatchResponse<BooleanDecision>>;
  async boolean(params: BooleanParams): Promise<BooleanDecision | QuestionBatchResponse<BooleanDecision>> {
    return this.client.post<BooleanDecision | QuestionBatchResponse<BooleanDecision>>('/boolean', params);
  }

  /** Pick one from a list of choices with probability distribution. */
  async choice(params: ChoiceParams & { question: string }): Promise<ChoiceDecision>;
  async choice(params: ChoiceParams & { question: string[] }): Promise<QuestionBatchResponse<ChoiceDecision>>;
  async choice(params: ChoiceParams): Promise<ChoiceDecision | QuestionBatchResponse<ChoiceDecision>>;
  async choice(params: ChoiceParams): Promise<ChoiceDecision | QuestionBatchResponse<ChoiceDecision>> {
    return this.client.post<ChoiceDecision | QuestionBatchResponse<ChoiceDecision>>('/choice', params);
  }

  /** Auto-detect the best decision type from the question (or spoken audio command). */
  async create(params: DecideParams & { question: string[] }): Promise<QuestionBatchResponse<DecideResult>>;
  async create(params: DecideParams & { question?: string }): Promise<DecideResult>;
  async create(params: DecideParams): Promise<DecideResult | QuestionBatchResponse<DecideResult>>;
  async create(params: DecideParams): Promise<DecideResult | QuestionBatchResponse<DecideResult>> {
    return this.client.post<DecideResult | QuestionBatchResponse<DecideResult>>('/decide', params);
  }

  /** Numeric score on a scale with per-level probability mass. */
  async score(params: ScoreParams & { question: string }): Promise<ScoreDecision>;
  async score(params: ScoreParams & { question: string[] }): Promise<QuestionBatchResponse<ScoreDecision>>;
  async score(params: ScoreParams): Promise<ScoreDecision | QuestionBatchResponse<ScoreDecision>>;
  async score(params: ScoreParams): Promise<ScoreDecision | QuestionBatchResponse<ScoreDecision>> {
    return this.client.post<ScoreDecision | QuestionBatchResponse<ScoreDecision>>('/score', params);
  }

  /** Multi-select: independent yes/no probability per option. */
  async multiSelect(params: SetParams & { question: string }): Promise<SetDecision>;
  async multiSelect(params: SetParams & { question: string[] }): Promise<QuestionBatchResponse<SetDecision>>;
  async multiSelect(params: SetParams): Promise<SetDecision | QuestionBatchResponse<SetDecision>>;
  async multiSelect(params: SetParams): Promise<SetDecision | QuestionBatchResponse<SetDecision>> {
    return this.client.post<SetDecision | QuestionBatchResponse<SetDecision>>('/set', params);
  }

  /** Locate text spans in the input that answer the question. */
  async span(params: SpanParams & { question: string }): Promise<SpanDecision>;
  async span(params: SpanParams & { question: string[] }): Promise<QuestionBatchResponse<SpanDecision>>;
  async span(params: SpanParams): Promise<SpanDecision | QuestionBatchResponse<SpanDecision>>;
  async span(params: SpanParams): Promise<SpanDecision | QuestionBatchResponse<SpanDecision>> {
    return this.client.post<SpanDecision | QuestionBatchResponse<SpanDecision>>('/span', params);
  }
}
