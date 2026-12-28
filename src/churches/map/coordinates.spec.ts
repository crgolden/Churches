import { newLatitude, newLongitude } from '@crgolden/modules/testing';
import { isGeocoded, UNGEOCODED_COORDINATE } from './coordinates';

describe('isGeocoded', () => {
  it('treats the (0,0) sentinel as not geocoded', () => {
    expect(isGeocoded(UNGEOCODED_COORDINATE, UNGEOCODED_COORDINATE)).toBe(false);
  });

  it('keeps a point on the equator', () => {
    const longitude = newLongitude();

    expect(isGeocoded(UNGEOCODED_COORDINATE, longitude)).toBe(true);
  });

  it('keeps a point on the prime meridian', () => {
    const latitude = newLatitude();

    expect(isGeocoded(latitude, UNGEOCODED_COORDINATE)).toBe(true);
  });
});
