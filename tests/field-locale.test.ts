import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldText, savedStamp } from '../src/lib/field-language';

test('field language retains a separate device save instant and unchanged route/notes text',()=>{
  const iso='2026-03-29T00:30:00.000Z';
  const instant=new Date(iso);
  assert.equal(savedStamp(iso,'pl'), new Intl.DateTimeFormat('pl-PL',{dateStyle:'medium',timeStyle:'short'}).format(instant));
  assert.equal(+instant, Date.parse(iso));
  assert.equal(savedStamp('bad','pl'),'Nieznana data zapisu');
  assert.equal(fieldText('en','Save on this device'),'Save on this device');
  assert.equal(fieldText('pl','Start rehearsal'),'Rozpocznij próbę');
  assert.equal(fieldText('pl','Personal text: leave this intact.'),'Personal text: leave this intact.');
});
