import assert from 'node:assert/strict';
import test from 'node:test';
import { InvalidTransitionError, transition } from '../campaignAgent/stateMachine';
import { createCampaignAgentStore, memoryStoreIO } from '../campaignAgent/store';
import type { Campaign, CampaignStatus } from '../campaignAgent/types';

const campaign = (status: CampaignStatus = 'SUGGESTED'): Campaign => ({
  id: 'c1',
  name: 'Booking tháng 12',
  period: { start: '2026-12-01', end: '2026-12-31' },
  goal: '25 KOC đăng video balo du lịch',
  targetConfirmed: 25,
  dropRateMin: 0.7,
  dropRateMax: 0.8,
  plannedContactCount: 125,
  status,
  history: [],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z'
});

test('đi hết luồng chính và ghi log từng bước', () => {
  let c = campaign();
  for (const to of ['APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW'] as CampaignStatus[]) c = transition(c, to);
  c = transition(c, 'BOOKING', { approvedCandidates: 3 });
  c = transition(c, 'DONE');
  assert.equal(c.status, 'DONE');
  assert.deepEqual(c.history.map((h) => h.to), ['APPROVED', 'BRIEFING', 'RESEARCHING', 'LIST_REVIEW', 'BOOKING', 'DONE']);
});

test('chưa duyệt đề xuất thì không sang brief/research', () => {
  assert.throws(() => transition(campaign('SUGGESTED'), 'BRIEFING'), InvalidTransitionError);
  assert.throws(() => transition(campaign('SUGGESTED'), 'RESEARCHING'), InvalidTransitionError);
});

test('"chưa đạt" quay lại RESEARCHING, cần lý do và tôn trọng số vòng tối đa', () => {
  const review = campaign('LIST_REVIEW');
  const back = transition(review, 'RESEARCHING', { feedback: 'Cần GMV ≥ 200tr', researchRounds: 1, maxResearchRounds: 3 });
  assert.equal(back.status, 'RESEARCHING');
  assert.equal(back.history.at(-1)?.note, 'Cần GMV ≥ 200tr');
  assert.throws(() => transition(review, 'RESEARCHING', { researchRounds: 1, maxResearchRounds: 3 }), /lý do/);
  assert.throws(
    () => transition(review, 'RESEARCHING', { feedback: 'x', researchRounds: 3, maxResearchRounds: 3 }),
    /tối đa 3 vòng/
  );
});

test('không sang BOOKING khi chưa duyệt người nào trong danh sách', () => {
  assert.throws(() => transition(campaign('LIST_REVIEW'), 'BOOKING'), /chưa duyệt/);
  assert.throws(() => transition(campaign('LIST_REVIEW'), 'BOOKING', { approvedCandidates: 0 }), /chưa duyệt/);
  assert.throws(() => transition(campaign('RESEARCHING'), 'BOOKING', { approvedCandidates: 5 }), InvalidTransitionError);
});

test('transition không sửa object gốc', () => {
  const c = campaign();
  transition(c, 'APPROVED');
  assert.equal(c.status, 'SUGGESTED');
  assert.equal(c.history.length, 0);
});

test('store lưu/đọc lại campaign, round, candidate và từ chối ghi đè file hỏng', () => {
  const io = memoryStoreIO();
  const store = createCampaignAgentStore(io);
  store.saveCampaign(campaign());
  store.saveCampaign({ ...campaign(), status: 'APPROVED' });
  assert.equal(store.listCampaigns().length, 1);
  assert.equal(store.getCampaign('c1')?.status, 'APPROVED');

  store.addRound({ id: 'r2', campaignId: 'c1', roundNo: 2, filters: { category: null, gmvMin: null, gmvWindowDays: null, ageRange: null, limit: 10 }, feedback: 'x', createdAt: '' });
  store.addRound({ id: 'r1', campaignId: 'c1', roundNo: 1, filters: { category: null, gmvMin: null, gmvWindowDays: null, ageRange: null, limit: 10 }, feedback: null, createdAt: '' });
  assert.deepEqual(store.listRounds('c1').map((r) => r.roundNo), [1, 2]);

  const broken = createCampaignAgentStore({ read: () => '{', write: () => assert.fail('không được ghi') });
  assert.throws(() => broken.saveCampaign(campaign()), /bị hỏng/);
});
