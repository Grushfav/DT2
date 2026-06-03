-- Update Bank Details for BT2
-- Run in Neon SQL Editor (or psql) to replace active bank accounts.

UPDATE bank_details SET active = false WHERE active = true;

INSERT INTO bank_details (
  bank_name, account_name, account_number, branch_name, routing_number, currency, instructions, active
) VALUES
  (
    'JMMB Bank',
    'Bookings Transport & Travel',
    '000300246492',
    'Knutsford Blvd',
    NULL,
    'JMD',
    'Type: Checking. Please include your Request ID in the payment reference when making transfers.',
    true
  ),
  (
    'JMMB Bank',
    'Bookings Transport & Travel',
    '000300246493',
    'Knutsford Blvd',
    NULL,
    'USD',
    'Type: Checking. Please include your Request ID in the payment reference when making transfers.',
    true
  ),
  (
    'National Commercial Bank (NCB)',
    'Bookings Transport & Travel',
    '354881616',
    'New Kingston',
    NULL,
    'JMD',
    'Type: Savings. Please include your Request ID in the payment reference when making transfers.',
    true
  ),
  (
    'National Commercial Bank (NCB)',
    'Bookings Transport & Travel',
    '354881624',
    'New Kingston',
    NULL,
    'USD',
    'Type: Savings. Please include your Request ID in the payment reference when making transfers.',
    true
  ),
  (
    'Scotiabank Jamaica',
    'Adrian Wellington',
    '000809411',
    NULL,
    '50575',
    'JMD',
    'Type: Savings. Branch/Transit Number: 50575. Please include your Request ID in the payment reference when making transfers.',
    true
  ),
  (
    'Scotiabank Jamaica',
    'Adrian Wellington',
    '000989379',
    NULL,
    '50575',
    'USD',
    'Type: Savings. Branch/Transit Number: 50575. Please include your Request ID in the payment reference when making transfers.',
    true
  );
