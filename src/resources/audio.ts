import type { Bivia } from '../client.js';
import type { AudioAttributeParams, AudioAttributeDecision } from '../types.js';

/**
 * Audio classification: emotion, recording condition, and sound events.
 */
export class AudioResource {
  private client: Bivia;

  constructor(client: Bivia) {
    this.client = client;
  }

  /** Classify emotion, recording quality, or sound events of a single audio clip. */
  async attribute(params: AudioAttributeParams): Promise<AudioAttributeDecision> {
    return this.client.post<AudioAttributeDecision>('/audio/attribute', params);
  }
}
