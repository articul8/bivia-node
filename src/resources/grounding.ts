import type { Bivia } from '../client.js';
import type {
  GroundParams,
  VideoGroundParams,
  GroundDecision,
  VideoGroundDecision,
  VideoRef,
} from '../types.js';

/**
 * Visual grounding: locate objects in images and video via unified `POST /ground`.
 */
export class GroundingResource {
  private client: Bivia;

  constructor(client: Bivia) {
    this.client = client;
  }

  /** Find objects in images (or a video clip) matching the question. */
  async image(params: GroundParams & { video: VideoRef }): Promise<VideoGroundDecision>;
  async image(params: GroundParams & { video?: undefined }): Promise<GroundDecision>;
  async image(params: GroundParams): Promise<GroundDecision | VideoGroundDecision>;
  async image(params: GroundParams): Promise<GroundDecision | VideoGroundDecision> {
    return this.client.post<GroundDecision | VideoGroundDecision>('/ground', params);
  }

  /**
   * Find objects or events in a video clip via unified `POST /ground`.
   * Returns temporal intervals and/or bounding boxes.
   */
  async video(params: VideoGroundParams): Promise<VideoGroundDecision> {
    const { query, question, ...rest } = params;
    const body = {
      ...rest,
      question: question ?? query ?? '',
    };
    return this.client.post<VideoGroundDecision>('/ground', body);
  }
}
