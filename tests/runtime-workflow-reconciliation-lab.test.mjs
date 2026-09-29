import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const module = await loadTypeScript('src/services/workflow-reconciliation-service.ts', { root });
const { reconcileWorkflow, assertCanDisburse } = module;
const date = new Date('2026-01-01T00:00:00Z');
const passed = [
  { type: 'CREDIT_PULL', status: 'PASSED' },
  { type: 'DOCUMENT_CHECK', status: 'PASSED' },
  { type: 'EMPLOYMENT_CHECK', status: 'PASSED' },
];
const base = {
  currentStage: 'VERIFICATION', decisionOutcome: 'APPROVED', intakeCompletedAt: date,
  approvedAt: date, deniedAt: null, disbursedAt: null, servicingHandedOffAt: null,
  verifications: passed, conditions: [],
};
const snap = extra => ({ ...base, ...extra });

test('denial remains terminal even if stale funded timestamps exist', () => {
  const result = reconcileWorkflow(snap({ decisionOutcome: 'DECLINED', deniedAt: date, disbursedAt: date }));
  assert.equal(result.nextStage, 'DENIED');
  assert.match(result.reason, /declined/i);
});

test('servicing handoff outranks a disbursed stage', () => {
  const result = reconcileWorkflow(snap({ disbursedAt: date, servicingHandedOffAt: date }));
  assert.equal(result.nextStage, 'SERVICING_HANDOFF');
  assertCanDisburse({ nextStage: 'APPROVED', reason: 'fixture' });
});

test('missing required verification stays in verification', () => {
  const result = reconcileWorkflow(snap({ verifications: passed.slice(0, 2), decisionOutcome: 'PENDING' }));
  assert.equal(result.nextStage, 'VERIFICATION');
  assert.match(result.reason, /outstanding/i);
});

test('failed condition rolls approved work back into conditions', () => {
  const result = reconcileWorkflow(snap({ conditions: [{ title: 'Income proof', status: 'FAILED' }] }));
  assert.equal(result.nextStage, 'CONDITIONS');
  assert.match(result.reason, /Income proof/);
});

test('open condition blocks disbursement and its guard rejects', () => {
  const result = reconcileWorkflow(snap({ conditions: [{ title: 'Lien release', status: 'OPEN' }] }));
  assert.equal(result.nextStage, 'CONDITIONS');
  assert.throws(() => assertCanDisburse(result), /must be in APPROVED/);
});

test('complete approval reaches APPROVED while pending decisions select CREDIT_DECISIONING', () => {
  assert.equal(reconcileWorkflow(snap({ decisionOutcome: 'APPROVED' })).nextStage, 'APPROVED');
  const unchanged = reconcileWorkflow(snap({ decisionOutcome: 'PENDING', currentStage: 'VERIFICATION' }));
  assert.equal(unchanged.nextStage, 'CREDIT_DECISIONING');
});

test('funded-only and incomplete-intake snapshots select their earlier precedence branches',()=>{
 assert.equal(reconcileWorkflow(snap({disbursedAt:date})).nextStage,'DISBURSEMENT');
 const incomplete=reconcileWorkflow(snap({intakeCompletedAt:null}));assert.equal(incomplete.nextStage,'INTAKE');assert.match(incomplete.reason,/intake/i);
});
test('failed verification names the failure and referred decisions select decisioning',()=>{
 const failed=reconcileWorkflow(snap({verifications:passed.map(x=>x.type==='CREDIT_PULL'?{...x,status:'FAILED'}:x)}));
 assert.equal(failed.nextStage,'VERIFICATION');assert.match(failed.reason,/CREDIT_PULL/);
 const referred=reconcileWorkflow(snap({decisionOutcome:'REFER'}));assert.equal(referred.nextStage,'CREDIT_DECISIONING');assert.match(referred.reason,/referred/i);
});
