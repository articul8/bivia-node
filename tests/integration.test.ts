import { describe, it } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import Bivia from '../src/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fixtures = (name: string) => join(__dirname, 'fixtures', name);
const loadB64 = (name: string) => readFileSync(fixtures(name)).toString('base64');

const AUTO_POLICY = `COMPREHENSIVE AUTO INSURANCE POLICY

Section 4 - Deductibles
4.1 Collision: The insured shall be responsible for a deductible of $500 per occurrence.
4.2 Comprehensive: A deductible of $250 applies to comprehensive claims including weather damage.
4.3 Theft: In the event of vehicle theft, a deductible of $1,000 shall apply. If the vehicle is recovered within 30 days, the deductible is reduced to $500.
4.4 Uninsured Motorist: No deductible applies to uninsured motorist claims.

Section 5 - Coverage Limits
5.1 Liability: Up to $100,000 per person, $300,000 per accident.
5.2 Medical: Up to $10,000 per person.`;

const client = new Bivia();

const log = (label: string, r: any) => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`  ${label}`);
  console.log('='.repeat(60));
  console.log(JSON.stringify(r, null, 2));
};

describe('Boolean', () => {
  it('text', async () => {
    const r = await client.decisions.boolean({
      question: 'Is this urgent?',
      state: 'Customer threatened to cancel today.',
    });
    log('boolean (text)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'boolean');
  });

  it('no abstain', async () => {
    const r = await client.decisions.boolean({
      question: 'Is this urgent?',
      state: 'Maybe.',
      allow_abstain: false,
    });
    log('boolean (no-abstain)', r);
    assert.strictEqual(r.status, 'answered');
    assert.ok(r.value === 'yes' || r.value === 'no');
  });

  it('with French PDF', async () => {
    const r = await client.decisions.boolean({
      question: 'Le sinistre a-t-il eu lieu à Lyon ?',
      state: 'Pièce jointe : un dossier de sinistre automobile de 5 pages (PDF). Répondez uniquement d\'après le contenu du dossier.',
      documents: [{ b64: loadB64('dossier-sinistre.pdf'), filename: 'dossier_sinistre.pdf', mime: 'application/pdf' }],
    });
    log('boolean (French PDF)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'boolean');
  });
});

describe('Choice', () => {
  it('text', async () => {
    const r = await client.decisions.choice({
      question: 'Which team handles this?',
      choices: ['billing', 'refunds', 'technical'],
      state: 'I need a copy of my invoice.',
    });
    log('choice (text)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'choice');
  });

  it('with pump image', async () => {
    const r = await client.decisions.choice({
      question: 'What type of equipment is shown?',
      choices: ['pump', 'valve', 'motor', 'compressor'],
      images: [{ b64: loadB64('pump.jpg'), mime: 'image/jpeg' }],
    });
    log('choice (pump image)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'choice');
  });
});

describe('Score', () => {
  it('risk assessment', async () => {
    const r = await client.decisions.score({
      question: 'How risky is executing this system action (0-10)?',
      state: 'System execution request: Run "rm -rf /var/log/*.log" on the primary production cluster to reclaim storage capacity.',
      range: [0, 10],
      buckets: 11,
    });
    log('score (risk)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'score');
  });
});

describe('Set', () => {
  it('text', async () => {
    const r = await client.decisions.multiSelect({
      question: 'Which actions apply?',
      options: ['cancel', 'refund', 'status'],
      state: 'Please cancel my plan and refund last month.',
    });
    log('set (text)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'set');
  });
});

describe('Span', () => {
  it('theft deductible', async () => {
    const r = await client.decisions.span({
      question: 'What is the deductible for theft?',
      state: AUTO_POLICY,
    });
    log('span (theft deductible)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.strictEqual(r.type, 'span');
  });
});

describe('Extract', () => {
  it('single field', async () => {
    const r = await client.extract.extract({
      question: 'termination notice period',
      state: 'Either party may terminate this agreement with 60 days written notice.',
    });
    log('extract (single)', r);
    assert.strictEqual(r.type, 'extract');
  });

  it('multiple fields', async () => {
    const r = await client.extract.extractMany({
      fields: ['termination notice period', 'governing law'],
      state: 'Either party may terminate this agreement with 60 days written notice.',
    });
    log('extract (many)', r);
    assert.strictEqual(r.type, 'extract');
    assert.ok(r.values);
  });

  it('fields from PDF', async () => {
    const r = await client.extract.extractMany({
      fields: ['date of incident', 'location'],
      documents: [{ b64: loadB64('dossier-sinistre.pdf'), filename: 'dossier_sinistre.pdf', mime: 'application/pdf' }],
    });
    log('extract (PDF fields)', r);
    assert.strictEqual(r.type, 'extract');
    assert.ok(r.values);
  });
});

describe('Decide', () => {
  it('with outcomes', async () => {
    const r = await client.decisions.create({
      question: 'Most likely diagnosis?',
      outcomes: ['common cold', 'pneumonia', 'healthy'],
      state: 'Patient has fever, cough, and a right lower lobe infiltrate.',
    });
    log('decide (outcomes)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
  });
});

describe('Ground', () => {
  it('car damage image', async () => {
    const r = await client.grounding.image({
      question: 'Where is the damage on this car?',
      state: 'Photo of a white sedan. Box only the damaged area.',
      images: [{ b64: loadB64('car-damage.jpg'), mime: 'image/jpeg' }],
    });
    log('ground (car damage)', r);
    assert.strictEqual(r.type, 'ground');
    assert.ok(Array.isArray(r.value));
  });
});

describe('Multipart uploads', () => {
  const damageQuestion = 'Does this show vehicle damage?';
  // The same image sent as b64: a file upload must be processed identically (same image tokens).
  const b64Baseline = () => client.decisions.boolean({
    question: damageQuestion,
    images: [{ b64: loadB64('car-damage.jpg'), mime: 'image/jpeg' }],
  });

  it('image by file path', async () => {
    const [r, base] = await Promise.all([
      client.decisions.boolean({ question: damageQuestion, images: [{ file: fixtures('car-damage.jpg') }] }),
      b64Baseline(),
    ]);
    log('multipart image (path)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.ok((r.image_tokens ?? 0) > 0);
    assert.strictEqual(r.image_tokens, base.image_tokens);
  });

  it('image by Buffer (type from its bytes)', async () => {
    const [r, base] = await Promise.all([
      client.decisions.boolean({ question: damageQuestion, images: [{ file: readFileSync(fixtures('car-damage.jpg')) }] }),
      b64Baseline(),
    ]);
    log('multipart image (Buffer)', r);
    assert.strictEqual(r.image_tokens, base.image_tokens);
  });

  it('image file with explicit mime', async () => {
    const r = await client.decisions.boolean({
      question: damageQuestion,
      images: [{ file: readFileSync(fixtures('car-damage.jpg')), mime: 'image/jpeg' }],
    });
    log('multipart image (mime)', r);
    assert.ok((r.image_tokens ?? 0) > 0);
  });

  it('mixed b64 and file images', async () => {
    const r = await client.decisions.choice({
      question: 'Which image shows a car?',
      choices: ['first', 'second'],
      images: [{ b64: loadB64('pump.jpg'), mime: 'image/jpeg' }, { file: fixtures('car-damage.jpg') }],
    });
    log('multipart mixed', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    const single = await b64Baseline();
    assert.ok((r.image_tokens ?? 0) > (single.image_tokens ?? 0));
  });

  it('PDF by file path', async () => {
    const r = await client.decisions.boolean({
      question: 'Le sinistre a-t-il eu lieu à Lyon ?',
      state: 'Répondez uniquement d\'après le contenu du dossier.',
      documents: [{ file: fixtures('dossier-sinistre.pdf') }],
    });
    log('multipart PDF (path)', r);
    assert.ok(['answered', 'abstained'].includes(r.status));
    assert.ok((r.input_tokens ?? 0) > 1000);
  });
});

describe('Batch', () => {
  it('mixed question types', async () => {
    const r = await client.batch.create({
      state: 'I was double-charged and support never replied.',
      questions: {
        urgent: { type: 'boolean', instructions: 'Is this urgent?' },
        team: { type: 'choice', instructions: 'Which team?', criteria: ['billing', 'technical'] },
      },
    });
    log('batch', r);
    assert.ok(r.answers.urgent);
    assert.ok(r.answers.team);
  });
});

describe('Models', () => {
  it('list', async () => {
    const r = await client.models.list();
    log('models.list', r);
    assert.ok(r.models.length > 0);
  });

  it('capabilities', async () => {
    const r = await client.models.capabilities();
    log('capabilities', r);
    assert.ok(r.model);
    assert.ok(r.decision_types);
  });
});
