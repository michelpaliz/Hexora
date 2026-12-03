import {expect, it} from 'vitest';
import {planningKey, planningMessage, emptyPlanningSession} from '../src/features/calendar/planning-contracts';
it('isolates calendar and map conversations by user, business, source and date', () => {
  expect(planningKey('u1:g1', '2026-12-03')).not.toEqual(planningKey('u1:g1', '2026-12-03','map'));
  expect(planningKey('u1:g1', '2026-12-03','map')).not.toEqual(planningKey('u2:g1','2026-12-03','map'));
  expect(planningKey('u1:g1', '2026-12-03','map')).not.toEqual(planningKey('u1:g2','2026-12-03','map'));
  expect(planningKey('u1:g1', '2026-12-03','map')).not.toEqual(planningKey('u1:g1','2026-12-04','map'));
  expect(emptyPlanningSession().uncertain).toBe(false);
});
it('passes visible date and selected location as context without overriding explicit requests', () => {
  const message = planningMessage(' Visit another client tomorrow ', '2026-12-03','map',{id:'c1',name:'Garden',label:'Denia'});
  expect(message).toContain('selected date 2026-12-03');
  expect(message).toContain('Garden (ID: c1), location: Denia');
  expect(message).toContain('use other clients when requested');
  expect(message).toContain('Request: Visit another client tomorrow');
});
