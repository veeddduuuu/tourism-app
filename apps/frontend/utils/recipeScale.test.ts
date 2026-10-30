import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatAmount, parseQuantity, scaleQuantity } from './recipeScale';

test('parses simple, mixed and unicode fractions', () => {
  assert.equal(parseQuantity('1/2 cup')?.min, 0.5);
  assert.equal(parseQuantity('1 1/2 cups')?.min, 1.5);
  assert.equal(parseQuantity('½ tsp')?.min, 0.5);
  assert.equal(parseQuantity('1½ tsp')?.min, 1.5);
  assert.equal(parseQuantity('1 ½ tsp')?.min, 1.5);
  assert.equal(parseQuantity('3/4')?.rest, '');
});

test('parses decimals, integers with units and thousands separators', () => {
  assert.equal(parseQuantity('2.5 kg')?.min, 2.5);
  assert.equal(parseQuantity('.5 l')?.min, 0.5);
  assert.equal(parseQuantity('500g')?.rest, 'g');
  assert.equal(parseQuantity('1,000 ml')?.min, 1000);
});

test('parses ranges with their separator', () => {
  const dash = parseQuantity('2-3 cloves');
  assert.equal(dash?.min, 2);
  assert.equal(dash?.max, 3);
  assert.equal(dash?.rest, ' cloves');
  assert.equal(parseQuantity('2 to 3 cups')?.max, 3);
  assert.equal(parseQuantity('½–1 tsp')?.max, 1);
  // A hyphenated word after the number is not a range.
  assert.equal(parseQuantity('1-inch piece')?.max, null);
});

test('quantities without a leading number are not parseable', () => {
  assert.equal(parseQuantity('to taste'), null);
  assert.equal(parseQuantity('pinch'), null);
  assert.equal(parseQuantity('a pinch'), null);
  assert.equal(parseQuantity(''), null);
  assert.equal(parseQuantity('Juice of 1'), null);
  assert.equal(parseQuantity('1/0 cup'), null);
});

test('scales fractions and formats them back as friendly fractions', () => {
  assert.equal(scaleQuantity('1/2 cup', 2).text, '1 cup');
  assert.equal(scaleQuantity('1/2 cup', 3).text, '1 1/2 cup');
  assert.equal(scaleQuantity('1/2 cup', 0.5).text, '1/4 cup');
  assert.equal(scaleQuantity('1 1/2 cups', 2).text, '3 cups');
  assert.equal(scaleQuantity('½ tsp', 3).text, '1 1/2 tsp');
  assert.equal(scaleQuantity('1 tsp', 0.5).text, '1/2 tsp');
  assert.equal(scaleQuantity('1/3 cup', 0.5).text, '1/6 cup');
  assert.equal(scaleQuantity('2 tbsp', 3).text, '6 tbsp');
});

test('scales both ends of a range', () => {
  assert.equal(scaleQuantity('2-3 cloves', 2).text, '4-6 cloves');
  assert.equal(scaleQuantity('2-3 cloves', 0.5).text, '1-1 1/2 cloves');
  assert.equal(scaleQuantity('2 to 3 cups', 3).text, '6 to 9 cups');
});

test('keeps decimal and metric quantities as decimals', () => {
  assert.equal(scaleQuantity('2.5 kg', 2).text, '5 kg');
  assert.equal(scaleQuantity('1.5 kg', 0.5).text, '0.75 kg');
  assert.equal(scaleQuantity('500 g', 0.5).text, '250 g');
  assert.equal(scaleQuantity('5 g', 0.5).text, '2.5 g');
  assert.equal(scaleQuantity('1,000 ml', 0.5).text, '500 ml');
});

test('only the leading amount is scaled', () => {
  assert.equal(scaleQuantity('2 x 400g tins', 2).text, '4 x 400g tins');
  assert.equal(scaleQuantity('1-inch piece', 3).text, '3-inch piece');
});

test('unparseable quantities stay unchanged and are flagged as unscaled', () => {
  assert.deepEqual(scaleQuantity('to taste', 2), { text: 'to taste', scalable: false });
  assert.deepEqual(scaleQuantity('pinch', 0.5), { text: 'pinch', scalable: false });
  assert.deepEqual(scaleQuantity('', 3), { text: '', scalable: false });
});

test('x1 returns the text exactly as written', () => {
  assert.deepEqual(scaleQuantity('1 ½ cups', 1), { text: '1 ½ cups', scalable: true });
  assert.deepEqual(scaleQuantity('0.50 kg', 1), { text: '0.50 kg', scalable: true });
});

test('scaling is consistent: x2 then x1/2 returns the same amount', () => {
  for (const q of ['1/2 cup', '1 1/2 cups', '3/4 tsp', '2-3 cloves', '250 g', '1.5 kg']) {
    const doubled = scaleQuantity(q, 2).text;
    const back = scaleQuantity(doubled, 0.5).text;
    assert.equal(parseQuantity(back)?.min, parseQuantity(q)?.min, `${q} -> ${doubled} -> ${back}`);
  }
});

test('formatAmount snaps to fractions, keeps large values as decimals', () => {
  assert.equal(formatAmount(2), '2');
  assert.equal(formatAmount(1 / 3), '1/3');
  assert.equal(formatAmount(2.75), '2 3/4');
  assert.equal(formatAmount(12.5), '12.5');
  assert.equal(formatAmount(1 / 16), '0.06');
  assert.equal(formatAmount(0.25, 'decimal'), '0.25');
});
