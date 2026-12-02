import { describe, expect, it } from 'vitest';
import { checkTrackingNumber, trackingHint } from '../tracking-number';

describe('checkTrackingNumber', () => {
  it('refuses something too short to be any tracking number', () => {
    expect(checkTrackingNumber('ABC', 'USPS').ok).toBe(false);
    expect(checkTrackingNumber('ABC', 'Other').ok).toBe(false);
  });

  it('refuses characters no carrier uses', () => {
    expect(checkTrackingNumber('9400 1000 !!!! 0000', 'USPS').ok).toBe(false);
  });

  it('accepts real-looking numbers for each carrier, ignoring spaces and dashes', () => {
    expect(checkTrackingNumber('9400 1118 9922 3397 4512 34', 'USPS').ok).toBe(true);
    expect(checkTrackingNumber('EC123456789US', 'USPS').ok).toBe(true);
    expect(checkTrackingNumber('1Z999AA10123456784', 'UPS').ok).toBe(true);
    expect(checkTrackingNumber('7712-3456-7890', 'FedEx').ok).toBe(true);
    expect(checkTrackingNumber('1234567890', 'DHL').ok).toBe(true);
  });

  it('is loose: a long alphanumeric number passes for any carrier', () => {
    expect(checkTrackingNumber('ABCD12345678', 'FedEx').ok).toBe(true);
    expect(checkTrackingNumber('LOCALCOURIER1', 'Other').ok).toBe(true);
  });

  it('refuses letters where the carrier only uses digits, with a reason', () => {
    const result = checkTrackingNumber('ABCDEFGHIJKL', 'FedEx');
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/FedEx/);
  });

  it('gives a format hint per carrier', () => {
    expect(trackingHint('UPS')).toMatch(/1Z/);
    expect(trackingHint('USPS')).toMatch(/digits/);
    expect(trackingHint('')).toBeNull();
  });
});
