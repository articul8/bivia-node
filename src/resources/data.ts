import type { Bivia } from '../client.js';
import type {
  DataDecisionParams,
  DataDecision,
  SetDecision,
  ChoiceDecision,
  BooleanDecision,
  InsightsDecision,
  LocalizationDecision,
} from '../types.js';

/**
 * Data science decisions and deterministic signal analysis from raw numeric signals.
 */
export class DataResource {
  private client: Bivia;

  constructor(client: Bivia) {
    this.client = client;
  }

  /**
   * Make a decision or run deterministic analysis (`insights`, `when`) over raw numeric signals.
   */
  async decide(params: DataDecisionParams & { kind: 'insights' }): Promise<InsightsDecision>;
  async decide(params: DataDecisionParams & { kind: 'when' }): Promise<LocalizationDecision>;
  async decide(params: DataDecisionParams & { kind: 'set' }): Promise<SetDecision>;
  async decide(params: DataDecisionParams & { kind: 'choice' }): Promise<ChoiceDecision>;
  async decide(params: DataDecisionParams & { kind: 'boolean' }): Promise<BooleanDecision>;
  async decide(params: DataDecisionParams): Promise<DataDecision>;
  async decide(params: DataDecisionParams): Promise<DataDecision> {
    return this.client.post<DataDecision>('/ds', params);
  }
}
