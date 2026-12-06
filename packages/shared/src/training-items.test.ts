import { describe, expect, it } from 'vitest';
import { trainingItemTexts } from './training-items';

describe('trainingItemTexts', () => {
  it('zachová poradie a doplní veľkosť lopty', () => {
    expect(trainingItemTexts(['BALL', 'INDOOR_SHOES'], 4)).toEqual(['Halové tenisky', 'Lopta č. 4']);
  });
  it('lopta bez veľkosti, prázdny vstup', () => {
    expect(trainingItemTexts(['BALL'])).toEqual(['Lopta']);
    expect(trainingItemTexts(null)).toEqual([]);
  });
});

describe('obuv', () => {
  it('nové položky', () => {
    expect(trainingItemTexts(['WINTER_RUNNING_SHOES', 'CLEATS', 'TURF_SHOES'])).toEqual(['Turfy', 'Kopačky', 'Zimná obuv na beh']);
  });
});
