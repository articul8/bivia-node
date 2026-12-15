import type { Bivia } from '../client.js';
import type { Health, Readiness } from '../types.js';

/**
 * Service health and readiness checks.
 */
export class ServiceResource {
  private client: Bivia;

  constructor(client: Bivia) {
    this.client = client;
  }

  /** Check service health, readiness, model version, and capabilities. */
  async health(): Promise<Health> {
    return this.client.get<Health>('/health');
  }

  /** Check whether the service is ready to serve decisions. */
  async ready(): Promise<Readiness> {
    return this.client.get<Readiness>('/ready');
  }
}
