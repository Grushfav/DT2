-- Allow travel_buddy on calendar + optional trip link
-- Run in Neon SQL Editor after schema.sql

ALTER TABLE calendar_deals DROP CONSTRAINT IF EXISTS calendar_deals_deal_type_check;
ALTER TABLE calendar_deals
  ADD CONSTRAINT calendar_deals_deal_type_check
  CHECK (deal_type IN ('flight', 'hotel', 'package', 'visa', 'travel_buddy'));

ALTER TABLE trip_participants DROP CONSTRAINT IF EXISTS trip_participants_status_check;
ALTER TABLE trip_participants
  ADD CONSTRAINT trip_participants_status_check
  CHECK (status IN ('pending', 'confirmed', 'cancelled'));
