/**
 * Drizzle schema — mirrors existing Postgres tables (schema.sql + schema-extras.sql).
 * Migrations remain in SQL scripts until fully moved to drizzle-kit.
 */
const {
  pgTable,
  bigserial,
  bigint,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  date,
} = require('drizzle-orm/pg-core')

const posts = pgTable('posts', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  content: text('content'),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const packages = pgTable('packages', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  nights: integer('nights'),
  price: text('price'),
  img: text('img'),
  images: jsonb('images').default([]),
  trip_details: text('trip_details'),
  inclusions: jsonb('inclusions'),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const users = pgTable('users', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  name: text('name').notNull(),
  first_name: text('first_name'),
  last_name: text('last_name'),
  phone: text('phone'),
  gender: text('gender'),
  age_range: text('age_range'),
  role: text('role').notNull().default('user'),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const crazyDeals = pgTable('crazy_deals', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  discount_percent: integer('discount_percent'),
  end_date: timestamp('end_date', { withTimezone: true, mode: 'string' }).notNull(),
  active: boolean('active').default(true),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const affordableDestinations = pgTable('affordable_destinations', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  country: text('country').notNull(),
  city: text('city').notNull(),
  price: text('price').notNull(),
  display_order: integer('display_order').default(0),
  active: boolean('active').default(true),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const chatMessages = pgTable('chat_messages', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  session_id: text('session_id').notNull(),
  sender_name: text('sender_name'),
  sender_email: text('sender_email'),
  user_id: bigint('user_id', { mode: 'number' }),
  message: text('message').notNull(),
  is_admin: boolean('is_admin').default(false),
  read_at: timestamp('read_at', { withTimezone: true, mode: 'string' }),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const calendarDeals = pgTable('calendar_deals', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  deal_date: date('deal_date', { mode: 'string' }).notNull().unique(),
  deal_end_date: date('deal_end_date', { mode: 'string' }),
  deal_type: text('deal_type').notNull(),
  title: text('title'),
  description: text('description'),
  discount_percent: integer('discount_percent'),
  active: boolean('active').default(true),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const formDrafts = pgTable('form_drafts', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  user_id: bigint('user_id', { mode: 'number' }),
  form_type: text('form_type').notNull(),
  form_data: jsonb('form_data').notNull().default({}),
  progress_percent: integer('progress_percent').default(0),
  status: text('status').default('draft'),
  last_saved_at: timestamp('last_saved_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const requests = pgTable('requests', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  user_id: bigint('user_id', { mode: 'number' }),
  request_type: text('request_type').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  status: text('status').default('pending'),
  request_data: jsonb('request_data').default({}),
  admin_notes: text('admin_notes'),
  payment_status: text('payment_status').default('pending'),
  payment_info: jsonb('payment_info').default({}),
  payment_confirmed_at: timestamp('payment_confirmed_at', { withTimezone: true, mode: 'string' }),
  payment_confirmed_by: bigint('payment_confirmed_by', { mode: 'number' }),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const travelTrips = pgTable('travel_trips', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  destination: text('destination').notNull(),
  country: text('country').notNull(),
  start_date: date('start_date', { mode: 'string' }).notNull(),
  end_date: date('end_date', { mode: 'string' }).notNull(),
  max_participants: integer('max_participants').default(10),
  current_participants: integer('current_participants').default(0),
  price_per_person: text('price_per_person'),
  image_url: text('image_url'),
  images: jsonb('images').default([]),
  itinerary: jsonb('itinerary').default([]),
  included: jsonb('included').default([]),
  requirements: text('requirements'),
  status: text('status').default('open'),
  created_by: bigint('created_by', { mode: 'number' }),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const tripParticipants = pgTable('trip_participants', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  trip_id: bigint('trip_id', { mode: 'number' }).notNull(),
  user_id: bigint('user_id', { mode: 'number' }),
  guest_name: text('guest_name'),
  guest_email: text('guest_email'),
  guest_phone: text('guest_phone'),
  status: text('status').default('pending'),
  joined_at: timestamp('joined_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  notes: text('notes'),
})

const testimonials = pgTable('testimonials', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  user_id: bigint('user_id', { mode: 'number' }),
  name: text('name').notNull(),
  email: text('email'),
  location: text('location'),
  text: text('text').notNull(),
  rating: integer('rating'),
  status: text('status').default('pending'),
  admin_notes: text('admin_notes'),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const bankDetails = pgTable('bank_details', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  bank_name: text('bank_name').notNull(),
  account_name: text('account_name').notNull(),
  account_number: text('account_number').notNull(),
  routing_number: text('routing_number'),
  swift_code: text('swift_code'),
  branch_name: text('branch_name'),
  branch_address: text('branch_address'),
  currency: text('currency').default('USD'),
  instructions: text('instructions'),
  active: boolean('active').default(true),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

const adminActivityLogs = pgTable('admin_activity_logs', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  admin_id: bigint('admin_id', { mode: 'number' }),
  admin_email: text('admin_email'),
  admin_name: text('admin_name'),
  action: text('action').notNull(),
  entity_type: text('entity_type').notNull(),
  entity_id: text('entity_id'),
  summary: text('summary').notNull(),
  details: jsonb('details'),
  created_at: timestamp('created_at', { withTimezone: true, mode: 'string' }).defaultNow(),
})

/** Map legacy table names (snake_case strings) to Drizzle table objects. */
const tableMap = {
  posts,
  packages,
  users,
  crazy_deals: crazyDeals,
  affordable_destinations: affordableDestinations,
  chat_messages: chatMessages,
  calendar_deals: calendarDeals,
  form_drafts: formDrafts,
  requests,
  travel_trips: travelTrips,
  trip_participants: tripParticipants,
  testimonials,
  bank_details: bankDetails,
  admin_activity_logs: adminActivityLogs,
}

module.exports = {
  posts,
  packages,
  users,
  crazyDeals,
  affordableDestinations,
  chatMessages,
  calendarDeals,
  formDrafts,
  requests,
  travelTrips,
  tripParticipants,
  testimonials,
  bankDetails,
  adminActivityLogs,
  tableMap,
}
