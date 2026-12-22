import { describe,expect,it } from 'vitest';
import { allowsMetaCustomerMatching,canSendMetaPurchase,isMetaConsentCountry,META_NOTICE_VERSION,META_REGIONAL_NOTICE_VERSION,metaHash,metaPurchaseId } from './meta-conversions';
const now=Date.parse('2026-12-21T12:00:00Z');
const payment={status:'paid',paid_at:'2026-12-21T11:59:00Z',is_test:false,metadata:{test_mode:false}};
const consent={accepted:true,accepted_at:'2026-12-21T11:58:00Z',expires_at:'2026-12-28T11:58:00Z'};
describe('consented verified Meta purchases',()=>{
 it('allows only a confirmed LIVE purchase with explicit earlier consent and product eligibility',()=>{expect(canSendMetaPurchase(payment,consent,true,now)).toBe(true);expect(canSendMetaPurchase(payment,consent,false,now)).toBe(false);});
 it('blocks withdrawn consent even for a paid sale',()=>expect(canSendMetaPurchase(payment,{...consent,accepted:false},true,now)).toBe(false));
 it('does not replay a purchase made before acceptance or renewed acceptance',()=>expect(canSendMetaPurchase(payment,{...consent,accepted_at:'2026-12-21T12:00:00Z'},true,now)).toBe(false));
 it('never sends tests or pending/failing payments',()=>{for(const status of ['pending','failed','test_paid'])expect(canSendMetaPurchase({...payment,status},consent,true,now)).toBe(false);for(const test_mode of [true,'true'])expect(canSendMetaPurchase({...payment,metadata:{test_mode}},consent,true,now)).toBe(false);expect(canSendMetaPurchase({...payment,is_test:true},consent,true,now)).toBe(false);});
 it('blocks historical records without persisted confirmation and events older than seven days',()=>{expect(canSendMetaPurchase({...payment,paid_at:null},consent,true,now)).toBe(false);expect(canSendMetaPurchase(payment,consent,true,now+8*86400000)).toBe(false);});
 it('deduplicates one purchase across browser, webhook and polling while isolating ledgers',()=>{expect(metaPurchaseId('international','p')).toBe('redox:international:p:Purchase');expect(metaPurchaseId('national','p')).not.toBe(metaPurchaseId('international','p'));});
 it('hashes matching email with SHA256 instead of sharing plaintext contact data',async()=>expect(await metaHash('hello')).toBe('2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'));
 it('blocks consent-required and unresolved countries while permitting non-consent regions for ordinary measurement',()=>{
  expect(isMetaConsentCountry('PT')).toBe(true);expect(isMetaConsentCountry('GB')).toBe(true);expect(isMetaConsentCountry('CA')).toBe(true);expect(isMetaConsentCountry('XX')).toBe(true);expect(isMetaConsentCountry('T1')).toBe(true);
  expect(isMetaConsentCountry('ZA')).toBe(false);expect(isMetaConsentCountry('MZ')).toBe(false);
 });
 it('allows customer matching only with explicit acceptance notice, never regional ordinary measurement',()=>{
  expect(allowsMetaCustomerMatching(META_NOTICE_VERSION)).toBe(true);
  expect(allowsMetaCustomerMatching(META_REGIONAL_NOTICE_VERSION)).toBe(false);
  expect(allowsMetaCustomerMatching(null)).toBe(false);
 });
});
