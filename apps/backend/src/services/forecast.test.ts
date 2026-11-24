import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeForecast, weatherAdvice } from './forecast';
const fixture={daily:{time:['2026-11-05'],temperature_2m_max:[null],temperature_2m_min:[18],precipitation_probability_max:[null],weather_code:[3]},hourly:{time:['2026-11-05T00:00','2026-11-05T01:00'],cloud_cover:[null,80]}};
test('provider gaps stay null and cloud averages omit missing hours',()=>{
  const [day]=normalizeForecast(fixture);
  assert.equal(day.highC,null);assert.equal(day.rainChance,null);assert.equal(day.cloudCover,80);assert.equal(day.level,'overcast');
});
test('incomplete provider arrays are rejected instead of zero-filled',()=>{
  assert.throws(()=>normalizeForecast({...fixture,daily:{...fixture.daily,weather_code:[]}}));
});
test('cloud alone cannot trigger a rain or storm warning',()=>{
  assert.equal(weatherAdvice(99,0,3).level,'overcast');
  assert.equal(weatherAdvice(85,70,61).level,'caution');
  assert.equal(weatherAdvice(10,0,95).level,'caution');
  assert.equal(weatherAdvice(null,null,null).level,'unknown');
});
