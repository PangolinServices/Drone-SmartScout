import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coastExample, example, infer, needsFixtureReview } from '../src/lib/brief';
import { briefDate, briefLanguage, briefLink, polishCoastExample, polishExample } from '../src/lib/brief-language';
import { localInstant } from '../src/lib/local-time';

test('curated locale is explicit and independent from the outing window',()=>{
  assert.equal(briefLanguage('PL'),'en');
  assert.equal(briefLanguage('pl'),'pl');
  assert.equal(briefLink('/','pl','mapped'),'/?demo=mapped&lang=pl');
  assert.equal(briefLink('/world','pl'),'/world?lang=pl');
  assert.match(briefDate('2026-12-19','pl'),/19.*gru.*2026/);
  assert.match(briefDate('2026-12-19','en'),/19.*Dec.*2026/);
  assert.equal(briefDate('2026-02-31','pl'),'Wybierz datę');
  assert.equal(localInstant('2026-03-29','02:30'),undefined);
  assert.equal(localInstant('2026-10-25','02:30'),undefined);
  assert.equal(new Date(localInstant('2026-10-25','03:30')!).toISOString(),'2026-10-25T02:30:00.000Z');
});

test('three exact built-in Polish prompts add no new inferred meanings',()=>{
  assert.equal(needsFixtureReview(polishExample),false);
  assert.equal(needsFixtureReview(polishCoastExample),false);
  assert.deepEqual(infer(polishExample),infer(example));
  assert.deepEqual(infer(polishCoastExample),infer(coastExample));
  assert.equal(needsFixtureReview(polishExample+' oraz sesja w Paryżu'),true);
  assert.equal(needsFixtureReview('Zrób zdjęcia w Tokio i wróć za godzinę'),true);
});
