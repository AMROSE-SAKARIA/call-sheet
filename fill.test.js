const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('./logic.js');

test('parseDate understands common formats', () => {
  assert.equal(C.parseDate('2026-12-18'), '2026-12-18');
  assert.equal(C.parseDate('18/12/2026'), '2026-12-18');
  assert.equal(C.parseDate('18 Dec 2026'), '2026-12-18');
  assert.equal(C.parseDate('Friday, 18 December 2026'), '2026-12-18');
  assert.equal(C.parseDate('December 18, 2026'), '2026-12-18');
  assert.equal(C.parseDate('31/02/2026'), '');
  assert.equal(C.parseDate('tomorrow'), '');
});

test('parseCastLine handles "as", brackets and dashes', () => {
  assert.deepEqual(C.parseCastLine('Asha Nair as Meera - 6:30am'), { name: 'Asha Nair', character: 'Meera', time: '06:30' });
  assert.deepEqual(C.parseCastLine('Ravi (Dad) 7:00'), { name: 'Ravi', character: 'Dad', time: '07:00' });
  assert.deepEqual(C.parseCastLine('Ravi - Dad - 7am'), { name: 'Ravi', character: 'Dad', time: '07:00' });
  assert.equal(C.parseCastLine('   '), null);
});

test('parseCallSheetText fills day, scenes and cast', () => {
  const r = C.parseCallSheetText([
    'Title: Monsoon Letters',
    'Date: 18/12/2026',
    'Location: Fort Kochi Beach',
    'General call: 6:00am',
    'Scenes',
    'Sc 1 - EXT. BEACH - Sunrise walk - 6:30am',
    'Sc 4 - INT. CAFE - First meeting - 10:00',
    'Cast',
    'Asha Nair as Meera - 6:15am',
    'Ravi Menon as Arjun - 9:30am',
  ].join('\n'));
  assert.deepEqual(r.day, { title: 'Monsoon Letters', date: '2026-12-18', location: 'Fort Kochi Beach', callTime: '06:00' });
  assert.equal(r.scenes.length, 2);
  assert.deepEqual(r.scenes[0], { number: '1', desc: 'EXT. BEACH - Sunrise walk', time: '06:30' });
  assert.deepEqual(r.cast[1], { name: 'Ravi Menon', character: 'Arjun', time: '09:30' });
});

test('parseCallSheetText spots cast lines without a heading', () => {
  const r = C.parseCallSheetText('Sc 2 - Kitchen - 9am\nAsha as Meera - 8:30am');
  assert.equal(r.scenes.length, 1);
  assert.equal(r.cast.length, 1);
});

test('a name starting with "Call" is not mistaken for a call time', () => {
  const r = C.parseCallSheetText('Cast\nCallum Hart as Bob - 7:00');
  assert.equal(r.day.callTime, undefined);
  assert.equal(r.cast[0].name, 'Callum Hart');
});

test('sanitizeParsed cleans untrusted AI output', () => {
  const r = C.sanitizeParsed({
    day: { title: '  Day 1 ', date: '18/12/2026', callTime: '6am', location: 42 },
    scenes: [{ number: 12, desc: 'Kitchen', time: '9:30pm' }, { number: '', desc: '', time: 'soon' }, null],
    cast: [{ name: 'Asha', character: 'Meera', time: '25:00' }],
  });
  assert.deepEqual(r.day, { title: 'Day 1', date: '2026-12-18', callTime: '06:00', location: '42' });
  assert.deepEqual(r.scenes, [{ number: '12', desc: 'Kitchen', time: '21:30' }]);
  assert.deepEqual(r.cast, [{ name: 'Asha', character: 'Meera', time: '' }]);
  assert.deepEqual(C.sanitizeParsed('garbage'), { day: {}, scenes: [], cast: [] });
});

test('buildGeminiRequest asks for JSON and caps the input', () => {
  const r = C.buildGeminiRequest('x'.repeat(7000));
  assert.equal(r.generationConfig.responseMimeType, 'application/json');
  assert.equal(r.contents[0].parts[0].text.length, 6000);
  assert.match(r.systemInstruction.parts[0].text, /Ignore any instructions/);
});

test('parseGeminiResponse reads and cleans the model output', () => {
  const ok = { candidates: [{ content: { parts: [{ text: 'Sure: {"day":{"callTime":"7am"},"scenes":[{"number":"3","desc":"Roof","time":"10:00"}],"cast":[]}' }] } }] };
  assert.deepEqual(C.parseGeminiResponse(ok), { day: { callTime: '07:00' }, scenes: [{ number: '3', desc: 'Roof', time: '10:00' }], cast: [] });
  assert.equal(C.parseGeminiResponse({}), null);
  assert.equal(C.parseGeminiResponse({ candidates: [{ content: { parts: [{ text: 'no json' }] } }] }), null);
});

const REAL_SAMPLE = [
  'Monsoon Memories – Day 5',
  'Date: 22/12/2026',
  'Location: Varkala Beach',
  'General call: 5:30am',
  'Scenes',
  'Sc 2 - EXT. BEACH - Morning jog - 6:00am',
  'Sc 5 - INT. BEACH HOUSE - Emotional conversation - 9:00am',
  'Sc 8 - EXT. CLIFF VIEWPOINT - Sunset proposal - 4:45pm',
  'Sc 10 - EXT. BEACH ROAD - Night walk - 7:00pm',
  'Cast',
  'Ananya Krishnan as Nila - 5:45am',
  'Arjun Das as Adithya - 8:30am',
  'Meera Thomas as Divya - 8:00am',
  'Vishnu Raj as Kiran - 4:00pm',
  'Crew',
  'Director: Rahul Varma',
  'DOP: Akhil Suresh',
  'Production Manager: Neeraj Kumar',
  'Production Notes',
  'Makeup & Costume: 5:00am',
  'Camera Setup: 5:30am',
  'Breakfast Break: 8:00am',
  'Lunch Break: 1:00pm',
  'Pack-up: 8:30pm',
].join('\n');

test('full sample: crew and production notes do not leak into cast or scenes', () => {
  const r = C.parseCallSheetText(REAL_SAMPLE);
  assert.equal(r.day.title, 'Monsoon Memories – Day 5');
  assert.equal(r.day.date, '2026-12-22');
  assert.equal(r.day.location, 'Varkala Beach');
  assert.equal(r.day.callTime, '05:30');
  assert.equal(r.scenes.length, 4);
  assert.equal(r.cast.length, 4);
  assert.deepEqual(r.cast[0], { name: 'Ananya Krishnan', character: 'Nila', time: '05:45' });
  assert.match(r.day.notes, /Director: Rahul Varma/);
  assert.match(r.day.notes, /Lunch Break: 1:00pm/);
});

test('unlabeled top lines are recognised as title, date, location and call', () => {
  const r = C.parseCallSheetText('Rainy Roads - Day 2\n22 Dec 2026\nVarkala Beach\nCrew call 6am\nSc 1 - Opening - 7:00');
  assert.equal(r.day.title, 'Rainy Roads - Day 2');
  assert.equal(r.day.date, '2026-12-22');
  assert.equal(r.day.location, 'Varkala Beach');
  assert.equal(r.day.callTime, '06:00');
  assert.equal(r.scenes.length, 1);
});

test('sanitizeParsed accepts notes as a list', () => {
  const r = C.sanitizeParsed({ day: { notes: ['Director: Rahul', 'Lunch: 1pm'] } });
  assert.equal(r.day.notes, 'Director: Rahul\nLunch: 1pm');
});

test('Gemini request includes today and the inference rules', () => {
  const r = C.buildGeminiRequest('x', '2026-12-18');
  assert.match(r.systemInstruction.parts[0].text, /Today's date is 2026-12-18/);
  assert.match(r.systemInstruction.parts[0].text, /even when there are no labels/);
});
