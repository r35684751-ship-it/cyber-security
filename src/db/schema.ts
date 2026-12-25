import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').default(''),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  awarenessScore: integer('awareness_score').notNull().default(40),
  quizzesCompleted: integer('quizzes_completed').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  reportCode: text('report_code').notNull().unique(),
  userId: integer('user_id').references(() => profiles.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  crimeCategory: text('crime_category').notNull(),
  incidentDescription: text('incident_description').notNull(),
  incidentDate: text('incident_date').notNull(),
  financialLoss: numeric('financial_loss', { precision: 12, scale: 2 }),
  status: text('status').notNull().default('Submitted'), // Submitted | Under Review | Escalated | Resolved
  adminNotes: text('admin_notes').default(''),
  evidenceFilename: text('evidence_filename'),
  evidenceMimeType: text('evidence_mime_type'),
  evidenceSize: integer('evidence_size'),
  evidenceData: text('evidence_data'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const linkChecks = pgTable('link_checks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  url: text('url').notNull(),
  domain: text('domain').notNull(),
  riskLevel: text('risk_level').notNull(), // Low | Medium | High
  riskScore: integer('risk_score').notNull(),
  indicators: jsonb('indicators').$type<string[]>().notNull().default([]),
  explanation: text('explanation').notNull(),
  recommendations: jsonb('recommendations').$type<string[]>().notNull().default([]),
  threatIntelNote: text('threat_intel_note').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const messageChecks = pgTable('message_checks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  channel: text('channel').notNull().default('SMS'), // SMS | WhatsApp | Email | Other
  messagePreview: text('message_preview').notNull(),
  scamType: text('scam_type').notNull(),
  riskLevel: text('risk_level').notNull(), // Low | Medium | High
  riskScore: integer('risk_score').notNull(),
  suspiciousPhrases: jsonb('suspicious_phrases').$type<string[]>().notNull().default([]),
  reasons: jsonb('reasons').$type<string[]>().notNull().default([]),
  recommendations: jsonb('recommendations').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userActivities = pgTable('user_activities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  action: text('action').notNull(),
  category: text('category').notNull(), // link_check | message_check | report | quiz | profile | chat | admin
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const safetyTips = pgTable('safety_tips', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  content: text('content').notNull(),
  checklist: jsonb('checklist').$type<string[]>().notNull().default([]),
  severity: text('severity').notNull().default('Essential'),
  published: boolean('published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // user | assistant
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  reports: many(reports),
  linkChecks: many(linkChecks),
  messageChecks: many(messageChecks),
  activities: many(userActivities),
  chatMessages: many(chatMessages),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  profile: one(profiles, {
    fields: [reports.userId],
    references: [profiles.id],
  }),
}));

export const linkChecksRelations = relations(linkChecks, ({ one }) => ({
  profile: one(profiles, {
    fields: [linkChecks.userId],
    references: [profiles.id],
  }),
}));

export const messageChecksRelations = relations(messageChecks, ({ one }) => ({
  profile: one(profiles, {
    fields: [messageChecks.userId],
    references: [profiles.id],
  }),
}));

export const userActivitiesRelations = relations(userActivities, ({ one }) => ({
  profile: one(profiles, {
    fields: [userActivities.userId],
    references: [profiles.id],
  }),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  profile: one(profiles, {
    fields: [chatMessages.userId],
    references: [profiles.id],
  }),
}));
