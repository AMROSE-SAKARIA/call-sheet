const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./logic.js');

test('normalizeTime handles common formats', () => {
  assert.equal(C.normalizeTime('9:30'), '09:30');
  assert.equal(C.normalizeTime('09.30'), '09:30');
  assert.equal(C.normalizeTime('9:30am'), '09:30');
  assert.equal(C.normalizeTime('2pm'), '14:00');
  assert.equal(C.normalizeTime('12am'), '00:00');
  assert.equal(C.normalizeTime('12pm'), '12:00');
  assert.equal(C.normalizeTime('1430'), '14:30');
});

test('normalizeTime rejects bad input', () => {
  assert.equal(C.normalizeTime(''), null);
  assert.equal(C.normalizeTime('25:00'), null);
  assert.equal(C.normalizeTime('10:75'), null);
  assert.equal(C.normalizeTime('13pm'), null);
  assert.equal(C.normalizeTime('lunch'), null);
});

test('formatTime gives 12 hour display', () => {
  assert.equal(C.formatTime('14:30'), '2:30 PM');
  assert.equal(C.formatTime('00:05'), '12:05 AM');
  assert.equal(C.formatTime('nope'), '');
});

test('buildSchedule sorts by time, untimed last, skips empty rows', () => {
  const state = {
    day: { callTime: '06:00', location: 'Studio 4' },
    scenes: [
      { number: '2', desc: 'Late scene', time: '15:00' },
      { number: '1', desc: 'Early scene', time: '07:30' },
      { number: '9', desc: 'No time yet', time: '' },
      { number: '', desc: '', time: '' },
    ],
    cast: [{ name: 'Asha', character: 'Meera', time: '06:30' }],
  };
  const out = C.buildSchedule(state).map((i) => i.title);
  assert.deepEqual(out, ['General call', 'Asha', 'Scene 1', 'Scene 2', 'Scene 9']);
});

test('buildSchedule puts cast before scenes at the same time', () => {
  const out = C.buildSchedule({
    day: {}, scenes: [{ number: '1', desc: 'x', time: '08:00' }],
    cast: [{ name: 'Ravi', character: '', time: '08:00' }],
  }).map((i) => i.kind);
  assert.deepEqual(out, ['cast', 'scene']);
});

test('parseSceneText extracts number, description and time', () => {
  const r = C.parseSceneText('Sc 12 - INT. KITCHEN - Maya argues with dad - 9:30am\n14, Rooftop chase, 14:00\n\nScene 3A: Beach walk at 6pm');
  assert.deepEqual(r[0], { number: '12', desc: 'INT. KITCHEN - Maya argues with dad', time: '09:30' });
  assert.deepEqual(r[1], { number: '14', desc: 'Rooftop chase', time: '14:00' });
  assert.deepEqual(r[2], { number: '3A', desc: 'Beach walk', time: '18:00' });
  assert.equal(r.length, 3);
});

test('parseSceneText copes with lines that have no time or number', () => {
  const r = C.parseSceneText('Car interior dialogue');
  assert.deepEqual(r, [{ number: '', desc: 'Car interior dialogue', time: '' }]);
});

test('share encoding round-trips, including unicode', () => {
  const state = {
    day: { title: 'Café 🎬 രാത്രി', date: '2026-12-18', location: 'Kollam', callTime: '06:00', notes: 'Bring ID' },
    scenes: [{ number: '1', desc: 'Test', time: '07:00' }],
    cast: [],
  };
  assert.deepEqual(C.decodeShare(C.encodeShare(state)), state);
});

test('decodeShare returns null for garbage', () => {
  assert.equal(C.decodeShare('%%%not-valid'), null);
});
