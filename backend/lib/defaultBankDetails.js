/** BT2 company bank accounts (public payment info). */
const DEFAULT_BANK_DETAILS = [
  {
    bank_name: 'JMMB Bank',
    account_name: 'Bookings Transport & Travel',
    account_number: '000300246492',
    branch_name: 'Knutsford Blvd',
    currency: 'JMD',
    instructions:
      'Type: Checking. Please include your Request ID in the payment reference when making transfers.',
  },
  {
    bank_name: 'JMMB Bank',
    account_name: 'Bookings Transport & Travel',
    account_number: '000300246493',
    branch_name: 'Knutsford Blvd',
    currency: 'USD',
    instructions:
      'Type: Checking. Please include your Request ID in the payment reference when making transfers.',
  },
  {
    bank_name: 'National Commercial Bank (NCB)',
    account_name: 'Bookings Transport & Travel',
    account_number: '354881616',
    branch_name: 'New Kingston',
    currency: 'JMD',
    instructions:
      'Type: Savings. Please include your Request ID in the payment reference when making transfers.',
  },
  {
    bank_name: 'National Commercial Bank (NCB)',
    account_name: 'Bookings Transport & Travel',
    account_number: '354881624',
    branch_name: 'New Kingston',
    currency: 'USD',
    instructions:
      'Type: Savings. Please include your Request ID in the payment reference when making transfers.',
  },
  {
    bank_name: 'Scotiabank Jamaica',
    account_name: 'Adrian Wellington',
    account_number: '000809411',
    routing_number: '50575',
    currency: 'JMD',
    instructions:
      'Type: Savings. Branch/Transit Number: 50575. Please include your Request ID in the payment reference when making transfers.',
  },
  {
    bank_name: 'Scotiabank Jamaica',
    account_name: 'Adrian Wellington',
    account_number: '000989379',
    routing_number: '50575',
    currency: 'USD',
    instructions:
      'Type: Savings. Branch/Transit Number: 50575. Please include your Request ID in the payment reference when making transfers.',
  },
]

module.exports = { DEFAULT_BANK_DETAILS }
