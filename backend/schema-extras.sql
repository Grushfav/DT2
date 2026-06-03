-- BT2 — run AFTER schema.sql on Neon (or any Postgres)
-- Neon Dashboard → SQL Editor → paste and Run

-- Package columns (images, trip details, inclusions)
ALTER TABLE packages
  ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS trip_details TEXT,
  ADD COLUMN IF NOT EXISTS inclusions JSONB DEFAULT '{"flights": true, "hotel": true, "meal": false, "vehicle": false}'::jsonb;

UPDATE packages
SET images = CASE
  WHEN img IS NOT NULL AND img != '' THEN jsonb_build_array(img)
  ELSE '[]'::jsonb
END
WHERE images IS NULL OR images = '[]'::jsonb;

-- Travel trips: multiple images (similar to packages)
ALTER TABLE travel_trips
  ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'::jsonb;

UPDATE travel_trips
SET images = CASE
  WHEN image_url IS NOT NULL AND image_url != '' THEN jsonb_build_array(image_url)
  ELSE '[]'::jsonb
END
WHERE images IS NULL OR images = '[]'::jsonb;

-- User name fields
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT;

-- Requests: passport/visa types + payment fields
ALTER TABLE requests DROP CONSTRAINT IF EXISTS requests_request_type_check;
ALTER TABLE requests
  ADD CONSTRAINT requests_request_type_check
  CHECK (request_type IN ('booking', 'package', 'travel_plan', 'travel_buddy', 'passport', 'visa'));

ALTER TABLE requests
  ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'awaiting_payment', 'payment_received', 'payment_confirmed', 'no_payment_required')),
  ADD COLUMN IF NOT EXISTS payment_info JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_confirmed_by BIGINT REFERENCES users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_requests_payment_status ON requests(payment_status, status);

-- Testimonials
CREATE TABLE IF NOT EXISTS testimonials (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT,
  location TEXT,
  text TEXT NOT NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_testimonials_status ON testimonials(status, created_at);
ALTER TABLE testimonials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public to read approved testimonials" ON testimonials
  FOR SELECT USING (status = 'approved');

CREATE TRIGGER update_testimonials_updated_at
  BEFORE UPDATE ON testimonials
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Bank details
CREATE TABLE IF NOT EXISTS bank_details (
  id BIGSERIAL PRIMARY KEY,
  bank_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  routing_number TEXT,
  swift_code TEXT,
  branch_name TEXT,
  branch_address TEXT,
  currency TEXT DEFAULT 'USD',
  instructions TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_details_active ON bank_details(active);
ALTER TABLE bank_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read access on bank_details" ON bank_details
  FOR SELECT USING (active = true);

-- Admin activity audit log
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id BIGSERIAL PRIMARY KEY,
  admin_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  admin_email TEXT,
  admin_name TEXT,
  action TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete', 'approve', 'reject')),
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created ON admin_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_entity ON admin_activity_logs(entity_type, created_at DESC);

CREATE TRIGGER update_bank_details_updated_at
  BEFORE UPDATE ON bank_details
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
