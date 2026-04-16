import {
  pgTable,
  serial,
  varchar,
  text,
  timestamp,
  integer,
  unique,
  boolean,
  foreignKey,
  index,
  decimal,
  PgColumn,
  PgTableWithColumns,
  jsonb,
  uuid,
  primaryKey,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  whatsappNumber: varchar('whatsapp_number', { length: 20 }),
  otp: varchar('otp', { length: 6 }),
  otpExpiresAt: timestamp('otp_expires_at'),
  role: varchar('role', { length: 20 }).notNull().default('member'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  deletedAt: timestamp('deleted_at'),
  twoFactorSecret: text('two_factor_secret'),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
});

export const plans = pgTable('plans', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),

  stripeProductId: text('stripe_product_id').notNull(),
  stripePriceId: text('stripe_price_id').notNull(),
  razorpayProductId: text('razorpay_product_id'),
  razorpayPriceId: text('razorpay_price_id'),
  amount: integer('amount').notNull().default(0),
  currency: varchar('currency', { length: 3 }).notNull().default('inr'),
  interval: varchar('interval', { length: 20 }).notNull().default('month'),
  trialDays: integer('trial_days').notNull().default(0),

  maxUsers: integer('max_users').notNull().default(1),
  maxContacts: integer('max_contacts').notNull().default(1000),
  maxInstances: integer('max_instances').notNull().default(1),

  isAiEnabled: boolean('is_ai_enabled').notNull().default(false),
  isFlowBuilderEnabled: boolean('is_flow_builder_enabled').notNull().default(false),
  isCampaignsEnabled: boolean('is_campaigns_enabled').notNull().default(false),
  isTemplatesEnabled: boolean('is_templates_enabled').notNull().default(false),
  isWooCommerceEnabled: boolean('is_woocommerce_enabled').notNull().default(false),
  isDripCampaignsEnabled: boolean('is_drip_campaigns_enabled').notNull().default(false),
  isGoogleSheetsEnabled: boolean('is_google_sheets_enabled').notNull().default(false),

  maxStorageMb: integer('max_storage_mb').notNull().default(0),
  maxToken: integer('max_token').notNull().default(0),

  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  planId: integer('plan_id').references(() => plans.id),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  stripeCustomerId: text('stripe_customer_id').unique(),
  stripeSubscriptionId: text('stripe_subscription_id').unique(),
  stripeProductId: text('stripe_product_id'),
  razorpayCustomerId: text('razorpay_customer_id').unique(),
  razorpaySubscriptionId: text('razorpay_subscription_id').unique(),
  razorpayProductId: text('razorpay_product_id'),
  planName: varchar('plan_name', { length: 50 }),
  subscriptionStatus: varchar('subscription_status', { length: 20 }),
  isCanceled: boolean('is_canceled').default(false),
  trialEndsAt: timestamp('trial_ends_at'),
  popupAds: boolean('popup_ads').default(false),
  block: boolean('block').default(false),
  storageLimitMb: integer('storage_limit_mb').notNull().default(0),
  storageUsedMb: decimal('storage_used_mb', { precision: 10, scale: 2 }).notNull().default('0'),
  totalTokens: integer('total_tokens').notNull().default(0),
  tokenUsed: decimal('token_used', { precision: 10, scale: 2 }).notNull().default('0'),
  googleSheets: jsonb('google_sheets').$type<Array<{ id: string; name: string; url: string; }>>().default([]),
});

export const teamMembers = pgTable('team_members', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  role: varchar('role', { length: 50 }).notNull(),
  joinedAt: timestamp('joined_at').notNull().defaultNow(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  action: text('action').notNull(),
  timestamp: timestamp('timestamp').notNull().defaultNow(),
  ipAddress: varchar('ip_address', { length: 45 }),
});

export const invitations = pgTable('invitations', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id),
  email: varchar('email', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).notNull(),
  invitedBy: integer('invited_by')
    .notNull()
    .references(() => users.id),
  invitedAt: timestamp('invited_at').notNull().defaultNow(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
});

export const chats = pgTable(
  'chats',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    instanceId: integer('instance_id')
      .references(() => evolutionInstances.id, { onDelete: 'set null' }),
    remoteJid: text('remote_jid').notNull(),

    name: text('name'),
    pushName: text('push_name'),
    profilePicUrl: text('profile_pic_url'),
    lastMessageText: text('last_message_text'),
    lastMessageTimestamp: timestamp('last_message_timestamp'),
    lastCustomerInteraction: timestamp('last_customer_interaction'),
    unreadCount: integer('unread_count').default(0),
    lastMessageStatus: varchar('last_message_status', { length: 20 }),
    lastMessageFromMe: boolean('last_message_from_me'),
  },
  (self) => ({
    teamChatInstanceUnique: unique('team_chat_instance_idx').on(self.teamId, self.remoteJid, self.instanceId),
  })
);

export const messages = pgTable('messages', {
  id: text('id').notNull(),
  chatId: integer('chat_id')
    .notNull()
    .references(() => chats.id, { onDelete: 'cascade' }),
  fromMe: boolean('from_me').notNull(),
  messageType: text('message_type'),
  text: text('text'),
  mediaUrl: text('media_url'),
  mediaMimetype: text('media_mimetype'),
  mediaCaption: text('media_caption'),
  mediaFileLength: text('media_file_length'),
  mediaSeconds: integer('media_seconds'),
  mediaIsPtt: boolean('media_is_ptt'),
  contactName: text('contact_name'),
  contactVcard: text('contact_vcard'),
  locationLatitude: decimal('location_latitude', { precision: 10, scale: 7 }),
  locationLongitude: decimal('location_longitude', { precision: 10, scale: 7 }),
  locationName: text('location_name'),
  locationAddress: text('location_address'),
  status: varchar('status', { length: 20 }).default('sent'),
  isAi: boolean('is_ai').default(false),
  isAutomation: boolean('is_automation').default(false),
  quotedMessageId: varchar('quoted_message_id', { length: 255 }),
  quotedMessageText: text('quoted_message_text'),
  isInternal: boolean('is_internal').default(false),
  timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
}, (table) => {
  return {
    pk: primaryKey({ columns: [table.id, table.chatId] }),
  };
});

export const evolutionInstances = pgTable('evolution_instances', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  instanceName: text('instance_name').notNull(),
  instanceNumber: text('instance_number'),
  evolutionInstanceId: text('evolution_instance_id').unique(),
  metaToken: text('meta_token'),
  accessToken: text('access_token'),
  integration: varchar('integration', { length: 50 }).default('WHATSAPP-BAILEYS').notNull(),
  metaAppId: text('meta_app_id'),
  metaAppSecret: text('meta_app_secret'),
  metaBusinessId: text('meta_business_id'),
  metaPhoneNumberId: text('meta_phone_number_id'),
  connectionType: varchar('connection_type', { length: 20 }).default('manual').notNull(),
  businessName: text('business_name'),
  coexistenceStatus: varchar('coexistence_status', { length: 20 }),
  accessTokenEncrypted: text('access_token_encrypted'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
},
  (table) => {
    return {
      teamInstanceNameUnique: unique('team_instance_name_idx').on(table.teamId, table.instanceName),
      teamInstanceIdUnique: unique('team_instance_id_idx').on(table.teamId, table.evolutionInstanceId),
      teamIdIndex: index('instance_team_id_idx').on(table.teamId),
    };
  }
);

export const funnelStages = pgTable('funnel_stages', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  emoji: varchar('emoji', { length: 10 }).default('📁'),
  order: integer('order').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const tags = pgTable('tags', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  color: varchar('color', { length: 20 }).default('gray'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  teamNameUnique: unique('team_tag_name_idx').on(table.teamId, table.name),
}));

export const contacts = pgTable('contacts', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  chatId: integer('chat_id')
    .notNull()
    .references(() => chats.id, { onDelete: 'cascade' })
    .unique(),
  name: text('name').notNull(),
  assignedUserId: integer('assigned_user_id')
    .references(() => users.id, { onDelete: 'set null' }),
  funnelStageId: integer('funnel_stage_id')
    .references(() => funnelStages.id, { onDelete: 'set null' }),
  notes: text('notes'),
  showTimeInStage: boolean('show_time_in_stage').default(false),
  isBlocked: boolean('is_blocked').default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  teamIdIndex: index('contact_team_id_idx').on(table.teamId),
  chatIdIndex: index('contact_chat_id_idx').on(table.chatId),
}));

// --- Drip Campaigns ---

export const dripCampaigns = pgTable('drip_campaigns', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  instanceId: integer('instance_id').notNull().references(() => evolutionInstances.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  status: varchar('status', { length: 50 }).default('draft').notNull(), // 'draft','active','paused','completed'
  type: varchar('type', { length: 50 }).default('event').notNull(), // 'schedule' | 'event'
  triggerConfig: jsonb('trigger_config'), // { type, tagId, razorpayEvent, webhookToken }
  audienceConfig: jsonb('audience_config'), // { tagIds, contactIds, all }
  goalConfig: jsonb('goal_config'), // { type, tagId, razorpayEvent, action: 'stop'|'jump', jumpNodeId }
  flowData: jsonb('flow_data'), // Full React Flow JSON { nodes, edges }
  timezone: varchar('timezone', { length: 100 }).default('UTC').notNull(),
  rateLimitPerMin: integer('rate_limit_per_min').default(20).notNull(),
  timeWindowStart: varchar('time_window_start', { length: 5 }), // '09:00'
  timeWindowEnd: varchar('time_window_end', { length: 5 }),   // '21:00'
  reEntryDays: integer('re_entry_days').default(0).notNull(), // 0 = no re-entry
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const dripCampaignSubscribers = pgTable('drip_campaign_subscribers', {
  id: serial('id').primaryKey(),
  dripCampaignId: integer('drip_campaign_id').notNull().references(() => dripCampaigns.id, { onDelete: 'cascade' }),
  contactId: integer('contact_id').notNull().references(() => contacts.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 50 }).default('running').notNull(), // 'running','completed','stopped','goal_achieved','failed'
  currentNodeId: varchar('current_node_id', { length: 100 }),
  nextExecuteAt: timestamp('next_execute_at'), // When cron should wake this subscriber
  lastSentAt: timestamp('last_sent_at'),
  goalAchievedAt: timestamp('goal_achieved_at'),
  conversionSource: varchar('conversion_source', { length: 100 }), // 'razorpay'|'tag'|'manual'
  reEntryCount: integer('re_entry_count').default(0).notNull(),
  state: jsonb('state'), // Local variables/context
  startedAt: timestamp('started_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const dripExecutionQueue = pgTable('drip_execution_queue', {
  id: serial('id').primaryKey(),
  subscriberId: integer('subscriber_id').notNull().references(() => dripCampaignSubscribers.id, { onDelete: 'cascade' }),
  nodeId: varchar('node_id', { length: 100 }).notNull(),
  scheduledAt: timestamp('scheduled_at').notNull(),
  status: varchar('status', { length: 50 }).default('pending').notNull(), // 'pending','processed','failed'
  error: text('error'),
});

export const dripMessageLogs = pgTable('drip_message_logs', {
  id: serial('id').primaryKey(),
  subscriberId: integer('subscriber_id').notNull().references(() => dripCampaignSubscribers.id, { onDelete: 'cascade' }),
  nodeId: varchar('node_id', { length: 100 }).notNull(),
  idempotencyKey: varchar('idempotency_key', { length: 200 }).notNull().unique(),
  status: varchar('status', { length: 50 }).default('sent').notNull(), // 'sent'|'failed'|'skipped'
  messageId: varchar('message_id', { length: 200 }), // Meta Graph API message ID
  failedReason: text('failed_reason'),
  sentAt: timestamp('sent_at').notNull().defaultNow(),
});

export const dripWebhookEndpoints = pgTable('drip_webhook_endpoints', {
  id: serial('id').primaryKey(),
  campaignId: integer('campaign_id').notNull().references(() => dripCampaigns.id, { onDelete: 'cascade' }),
  token: varchar('token', { length: 100 }).notNull().unique(),
  secret: varchar('secret', { length: 200 }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const contactTags = pgTable('contact_tags', {
  id: serial('id').primaryKey(),
  contactId: integer('contact_id')
    .notNull()
    .references(() => contacts.id, { onDelete: 'cascade' }),
  tagId: integer('tag_id')
    .notNull()
    .references(() => tags.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  contactTagUnique: unique('contact_tag_idx').on(table.contactId, table.tagId),
}));


export const quickReplies = pgTable('quick_replies', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  shortcut: varchar('shortcut', { length: 50 }).notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  teamShortcutUnique: unique('team_shortcut_idx').on(table.teamId, table.shortcut),
}));

export const wabaTemplates = pgTable('waba_templates', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  instanceId: integer('instance_id')
    .notNull()
    .references(() => evolutionInstances.id, { onDelete: 'cascade' }),

  metaId: text('meta_id'), // Removed .unique() to allow same template across instances

  name: varchar('name', { length: 255 }).notNull(),
  language: varchar('language', { length: 10 }).notNull(),
  category: varchar('category', { length: 50 }).notNull(),

  status: varchar('status', { length: 50 }).notNull().default('PENDING'),
  components: jsonb('components').notNull(),

  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  uniqueNameLang: unique('waba_template_name_lang_idx').on(table.instanceId, table.name, table.language),
  uniqueInstanceMetaId: unique('waba_template_instance_meta_id_idx').on(table.instanceId, table.metaId), // Scoped unique constraint
}));


export const campaigns = pgTable('campaigns', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  instanceId: integer('instance_id').notNull().references(() => evolutionInstances.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  status: varchar('status', { length: 50 }).default('DRAFT').notNull(),
  scheduledAt: timestamp('scheduled_at'),
  templateId: integer('template_id').references(() => wabaTemplates.id),
  totalLeads: integer('total_leads').default(0),
  sentCount: integer('sent_count').default(0),
  failedCount: integer('failed_count').default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const campaignLeads = pgTable('campaign_leads', {
  id: serial('id').primaryKey(),
  campaignId: integer('campaign_id').notNull().references(() => campaigns.id, { onDelete: 'cascade' }),
  phone: varchar('phone', { length: 50 }).notNull(),
  variables: jsonb('variables'),
  status: varchar('status', { length: 20 }).default('PENDING'),
  error: text('error'),
});

export const automations = pgTable('automations', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 255 }).notNull(),
  instanceId: integer('instance_id')
    .references(() => evolutionInstances.id, { onDelete: 'set null' }),
  triggerKeyword: varchar('trigger_keyword', { length: 100 }),
  nodes: jsonb('nodes').notNull().default([]),
  edges: jsonb('edges').notNull().default([]),

  isActive: boolean('is_active').default(false).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const automationSessions = pgTable('automation_sessions', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),

  automationId: integer('automation_id')
    .notNull()
    .references(() => automations.id, { onDelete: 'cascade' }),
  chatId: integer('chat_id')
    .notNull()
    .references(() => chats.id, { onDelete: 'cascade' }),
  contactId: integer('contact_id')
    .references(() => contacts.id, { onDelete: 'set null' }),
  currentNodeId: text('current_node_id'),
  variables: jsonb('variables').default({}),
  status: varchar('status', { length: 20 }).default('active').notNull(),

  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const aiConfigs = pgTable('ai_configs', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  isActive: boolean('is_active').default(false).notNull(),
  provider: varchar('provider', { length: 50 }).notNull(),
  model: varchar('model', { length: 100 }).notNull(),
  apiKey: text('api_key').notNull(),
  systemPrompt: text('system_prompt'),
  temperature: decimal('temperature', { precision: 2, scale: 1 }).default('0.7'),
  maxOutputTokens: integer('max_output_tokens').default(1000),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (t) => ({
  uniqueTeamConfig: unique('team_ai_config_idx').on(t.teamId)
}));

export const aiSessions = pgTable('ai_sessions', {
  id: serial('id').primaryKey(),
  chatId: integer('chat_id').notNull().references(() => chats.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 20 }).default('active'),
  history: jsonb('history').default([]),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const aiTools = pgTable('ai_tools', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 50 }).notNull(),
  description: text('description').notNull(),
  mediaUrl: text('media_url').notNull(),
  mediaType: varchar('media_type', { length: 20 }).notNull(),
  caption: text('caption'),
  confirmationMessage: text('confirmation_message'),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (t) => ({
  uniqueToolName: unique('team_tool_name_idx').on(t.teamId, t.name)
}));

export const apiKeys = pgTable('api_keys', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  key: varchar('key', { length: 255 }).notNull().unique(),
  lastUsedAt: timestamp('last_used_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
}, (table) => ({
  teamIdIndex: index('api_key_team_id_idx').on(table.teamId),
  keyIndex: index('api_key_value_idx').on(table.key),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  team: one(teams, {
    fields: [apiKeys.teamId],
    references: [teams.id],
  }),
}));

export const plansRelations = relations(plans, ({ many }) => ({
  teams: many(teams),
}));

export const aiToolsRelations = relations(aiTools, ({ one }) => ({
  team: one(teams, {
    fields: [aiTools.teamId],
    references: [teams.id],
  }),
}));

export const automationsRelations = relations(automations, ({ one, many }) => ({
  team: one(teams, {
    fields: [automations.teamId],
    references: [teams.id],
  }),
  instance: one(evolutionInstances, {
    fields: [automations.instanceId],
    references: [evolutionInstances.id],
  }),
  sessions: many(automationSessions),
}));

export const automationSessionsRelations = relations(automationSessions, ({ one }) => ({
  automation: one(automations, {
    fields: [automationSessions.automationId],
    references: [automations.id],
  }),
  chat: one(chats, {
    fields: [automationSessions.chatId],
    references: [chats.id],
  }),
  contact: one(contacts, {
    fields: [automationSessions.contactId],
    references: [contacts.id],
  }),
}));


export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  team: one(teams, { fields: [campaigns.teamId], references: [teams.id] }),
  instance: one(evolutionInstances, { fields: [campaigns.instanceId], references: [evolutionInstances.id] }),
  template: one(wabaTemplates, { fields: [campaigns.templateId], references: [wabaTemplates.id] }),
  leads: many(campaignLeads),
}));

export const campaignLeadsRelations = relations(campaignLeads, ({ one }) => ({
  campaign: one(campaigns, { fields: [campaignLeads.campaignId], references: [campaigns.id] }),
}));

export const wabaTemplatesRelations = relations(wabaTemplates, ({ one }) => ({
  team: one(teams, {
    fields: [wabaTemplates.teamId],
    references: [teams.id],
  }),
  instance: one(evolutionInstances, {
    fields: [wabaTemplates.instanceId],
    references: [evolutionInstances.id],
  }),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  plan: one(plans, {
    fields: [teams.planId],
    references: [plans.id],
  }),
  teamMembers: many(teamMembers),
  activityLogs: many(activityLogs),
  invitations: many(invitations),
  chats: many(chats),
  evolutionInstances: many(evolutionInstances),
  contacts: many(contacts),
  tags: many(tags),
  funnelStages: many(funnelStages),
  quickReplies: many(quickReplies),
  wabaTemplates: many(wabaTemplates),
  automations: many(automations),
  apiKeys: many(apiKeys),
  files: many(files),
  storageRequests: many(storageRequests),
}));

export const usersRelations = relations(users, ({ many }) => ({
  teamMembers: many(teamMembers),
  invitationsSent: many(invitations),
  contactsAssigned: many(contacts),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  team: one(teams, {
    fields: [invitations.teamId],
    references: [teams.id],
  }),
  invitedBy: one(users, {
    fields: [invitations.invitedBy],
    references: [users.id],
  }),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  user: one(users, {
    fields: [teamMembers.userId],
    references: [users.id],
  }),
  team: one(teams, {
    fields: [teamMembers.teamId],
    references: [teams.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  team: one(teams, {
    fields: [activityLogs.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [activityLogs.userId],
    references: [users.id],
  }),
}));


export const chatsRelations = relations(chats, ({ one, many }) => ({
  team: one(teams, {
    fields: [chats.teamId],
    references: [teams.id],
  }),
  messages: many(messages),
  contact: one(contacts, {
    fields: [chats.id],
    references: [contacts.chatId],
  }),
  instance: one(evolutionInstances, {
    fields: [chats.instanceId],
    references: [evolutionInstances.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  chat: one(chats, {
    fields: [messages.chatId],
    references: [chats.id],
  }),
}));

export const evolutionInstancesRelations = relations(evolutionInstances, ({ one, many }) => ({
  team: one(teams, {
    fields: [evolutionInstances.teamId],
    references: [teams.id],
  }),
  chats: many(chats),
  wabaTemplates: many(wabaTemplates),
}));


export const funnelStagesRelations = relations(funnelStages, ({ one, many }) => ({
  team: one(teams, {
    fields: [funnelStages.teamId],
    references: [teams.id],
  }),
  contacts: many(contacts),
}));

export const tagsRelations = relations(tags, ({ one, many }) => ({
  team: one(teams, {
    fields: [tags.teamId],
    references: [teams.id],
  }),
  contactTags: many(contactTags),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  team: one(teams, {
    fields: [contacts.teamId],
    references: [teams.id],
  }),
  chat: one(chats, {
    fields: [contacts.chatId],
    references: [chats.id],
  }),
  assignedUser: one(users, {
    fields: [contacts.assignedUserId],
    references: [users.id],
  }),
  funnelStage: one(funnelStages, {
    fields: [contacts.funnelStageId],
    references: [funnelStages.id],
  }),
  contactTags: many(contactTags),
}));

export const contactTagsRelations = relations(contactTags, ({ one }) => ({
  contact: one(contacts, {
    fields: [contactTags.contactId],
    references: [contacts.id],
  }),
  tag: one(tags, {
    fields: [contactTags.tagId],
    references: [tags.id],
  }),
}));

export const quickRepliesRelations = relations(quickReplies, ({ one }) => ({
  team: one(teams, {
    fields: [quickReplies.teamId],
    references: [teams.id],
  }),
}));

export const branding = pgTable('branding', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().default('WhatsSaaS'),
  logoUrl: text('logo_url'),
  faviconUrl: text('favicon_url'),
  loginLogoUrl: text('login_logo_url'),
  primaryColor: varchar('primary_color', { length: 20 }).default('#6366f1'),
  secondaryColor: varchar('secondary_color', { length: 20 }).default('#EC4899'),
  email: varchar('email', { length: 255 }),
  phone: varchar('phone', { length: 50 }),
  address: text('address'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const offlinePayments = pgTable('offline_payments', {
  id: text('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  phoneNumber: varchar('phone_number', { length: 50 }).notNull(),
  planName: text('plan_name').notNull(),
  status: varchar('status', { length: 20 }).default('pending').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const files = pgTable('files', {
  id: uuid('id').defaultRandom().primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  fileName: text('file_name').notNull(),
  gcsPath: text('gcs_path').notNull(),
  sizeMb: decimal('size_mb', { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const storageRequests = pgTable('storage_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  requestedStorageMb: integer('requested_storage_mb').notNull(),
  reason: text('reason'),
  status: varchar('status', { length: 20 }).notNull().default('pending'), // pending | approved | rejected
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const filesRelations = relations(files, ({ one }) => ({
  team: one(teams, { fields: [files.teamId], references: [teams.id] }),
  user: one(users, { fields: [files.userId], references: [users.id] }),
}));

export const storageRequestsRelations = relations(storageRequests, ({ one }) => ({
  team: one(teams, { fields: [storageRequests.teamId], references: [teams.id] }),
}));

/**
 * System-wide settings stored in the database.
 * Allows Super Admin to configure external integrations (META, GCS, Razorpay, Email)
 * without touching environment variables or redeploying.
 */
export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 100 }).notNull().unique(),
  value: text('value'),
  isEncrypted: boolean('is_encrypted').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Plan = typeof plans.$inferSelect;
export type NewPlan = typeof plans.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type NewTeam = typeof teams.$inferInsert;
export type TeamMember = typeof teamMembers.$inferSelect;
export type NewTeamMember = typeof teamMembers.$inferInsert;
export type ActivityLog = typeof activityLogs.$inferSelect;
export type NewActivityLog = typeof activityLogs.$inferInsert;
export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;
export type TeamDataWithMembers = Team & {
  teamMembers: (TeamMember & {
    user: Pick<User, 'id' | 'name' | 'email'>;
  })[];
  plan?: Plan | null;
};

export type Chat = typeof chats.$inferSelect;
export type NewChat = typeof chats.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type EvolutionInstance = typeof evolutionInstances.$inferSelect;
export type NewEvolutionInstance = typeof evolutionInstances.$inferInsert;


export type Contact = typeof contacts.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
export type FunnelStage = typeof funnelStages.$inferSelect;
export type NewFunnelStage = typeof funnelStages.$inferInsert;

export type QuickReply = typeof quickReplies.$inferSelect;
export type NewQuickReply = typeof quickReplies.$inferInsert;

export type WabaTemplate = typeof wabaTemplates.$inferSelect;
export type NewWabaTemplate = typeof wabaTemplates.$inferInsert;

export type Automation = typeof automations.$inferSelect;
export type NewAutomation = typeof automations.$inferInsert;
export type AutomationSession = typeof automationSessions.$inferSelect;

export type AiTool = typeof aiTools.$inferSelect;
export type NewAiTool = typeof aiTools.$inferInsert;
export type Branding = typeof branding.$inferSelect;
export type NewBranding = typeof branding.$inferInsert;

export type ApiKey = typeof apiKeys.$inferSelect;
export type NewApiKey = typeof apiKeys.$inferInsert;

export type OfflinePayment = typeof offlinePayments.$inferSelect;
export type NewOfflinePayment = typeof offlinePayments.$inferInsert;

export type SystemSetting = typeof systemSettings.$inferSelect;
export type NewSystemSetting = typeof systemSettings.$inferInsert;

export enum ActivityType {
  SIGN_UP = 'SIGN_UP',
  SIGN_IN = 'SIGN_IN',
  SIGN_OUT = 'SIGN_OUT',
  UPDATE_PASSWORD = 'UPDATE_PASSWORD',
  DELETE_ACCOUNT = 'DELETE_ACCOUNT',
  UPDATE_ACCOUNT = 'UPDATE_ACCOUNT',
  CREATE_TEAM = 'CREATE_TEAM',
  REMOVE_TEAM_MEMBER = 'REMOVE_TEAM_MEMBER',
  INVITE_TEAM_MEMBER = 'INVITE_TEAM_MEMBER',
  ACCEPT_INVITATION = 'ACCEPT_INVITATION',
  CREATE_INSTANCE = 'CREATE_INSTANCE',
  DELETE_INSTANCE = 'DELETE_INSTANCE',
  LOGOUT_INSTANCE = 'LOGOUT_INSTANCE',
  CREATE_CONTACT = 'CREATE_CONTACT',
  ASSIGN_AGENT = 'ASSIGN_AGENT',
  CHANGE_FUNNEL_STAGE = 'CHANGE_FUNNEL_STAGE',
  ADD_TAG = 'ADD_TAG',
  REMOVE_TAG = 'REMOVE_TAG'
}

// ─────────────────────────────────────────────────────────────────────────────
// WhatsApp Embedded Signup (Meta Cloud API) — NEW TABLES
// These are separate from evolutionInstances and do NOT modify any existing data
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Stores WhatsApp Business instances created via Meta Embedded Signup.
 * Completely separate from evolutionInstances (Baileys / manual WABA).
 */
export const whatsappEmbeddedInstances = pgTable('whatsapp_embedded_instances', {
  id: uuid('id').defaultRandom().primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),

  // Meta / WABA identifiers
  businessManagerId: text('business_manager_id'),
  wabaId: text('waba_id'),
  phoneNumberId: text('phone_number_id').notNull(),
  phoneNumber: text('phone_number'),
  displayPhoneNumber: text('display_phone_number'),

  // AES-256 encrypted access token
  accessTokenEncrypted: text('access_token_encrypted').notNull(),

  connectionType: varchar('connection_type', { length: 20 }).notNull().default('embedded'),
  coexistenceStatus: varchar('coexistence_status', { length: 20 }).default('unknown'),
  instanceStatus: varchar('instance_status', { length: 20 }).notNull().default('active'),

  // Unique verify token for webhook verification
  webhookVerifyToken: text('webhook_verify_token').notNull(),

  // Business / display info
  businessName: text('business_name'),

  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});


/**
 * Per-message token deduction log.
 */
export const whatsappTokenLogs = pgTable('whatsapp_token_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  instanceId: integer('instance_id').references(() => evolutionInstances.id, { onDelete: 'set null' }),
  toNumber: text('to_number'),
  messageType: varchar('message_type', { length: 50 }).default('text'),
  tokensUsed: integer('tokens_used').notNull().default(1),
  adminNote: text('admin_note'),   // used when admin manually adds/removes tokens
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Relations
export const whatsappEmbeddedInstancesRelations = relations(whatsappEmbeddedInstances, ({ one }) => ({
  team: one(teams, { fields: [whatsappEmbeddedInstances.teamId], references: [teams.id] }),
  user: one(users, { fields: [whatsappEmbeddedInstances.userId], references: [users.id] }),
}));


export const whatsappTokenLogsRelations = relations(whatsappTokenLogs, ({ one }) => ({
  team: one(teams, { fields: [whatsappTokenLogs.teamId], references: [teams.id] }),
  instance: one(evolutionInstances, { fields: [whatsappTokenLogs.instanceId], references: [evolutionInstances.id] }),
}));

export type WhatsappEmbeddedInstance = typeof whatsappEmbeddedInstances.$inferSelect;
export type NewWhatsappEmbeddedInstance = typeof whatsappEmbeddedInstances.$inferInsert;
export type WhatsappTokenLog = typeof whatsappTokenLogs.$inferSelect;

// ─── Token & Plan Add-on Management ───────────────────────────────────────

export const tokenRequests = pgTable('token_requests', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  requestedTokens: integer('requested_tokens').notNull(),
  reason: text('reason'),
  contactNumber: varchar('contact_number', { length: 50 }),
  status: varchar('status', { length: 20 }).notNull().default('pending'), // pending | approved | rejected
  adminNote: text('admin_note'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const storagePlans = pgTable('storage_plans', {
  id: serial('id').primaryKey(),
  planName: varchar('plan_name', { length: 100 }).notNull(),
  storageMb: integer('storage_mb').notNull(),
  price: integer('price').notNull(), // in paise (smallest INR unit; 1 INR = 100 paise)
  currency: varchar('currency', { length: 3 }).notNull().default('INR'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const tokenPlans = pgTable('token_plans', {
  id: serial('id').primaryKey(),
  planName: varchar('plan_name', { length: 100 }).notNull(),
  tokens: integer('tokens').notNull(),
  price: integer('price').notNull(), // in paise
  currency: varchar('currency', { length: 3 }).notNull().default('INR'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const addonPurchases = pgTable('addon_purchases', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  planId: integer('plan_id').notNull(),
  planType: varchar('plan_type', { length: 10 }).notNull(), // 'storage' | 'token'
  amount: integer('amount').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('INR'),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  status: varchar('status', { length: 20 }).notNull().default('pending'), // pending | paid | failed
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

/**
 * AI token usage log — one row per usage event (e.g. AI chat reply).
 * Used to show "token usage by user" on the tokens settings page.
 */
export const aiTokenUsageLogs = pgTable('ai_token_usage_logs', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  chatId: integer('chat_id').references(() => chats.id, { onDelete: 'set null' }),
  tokensUsed: integer('tokens_used').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const aiTokenUsageLogsRelations = relations(aiTokenUsageLogs, ({ one }) => ({
  team: one(teams, { fields: [aiTokenUsageLogs.teamId], references: [teams.id] }),
  user: one(users, { fields: [aiTokenUsageLogs.userId], references: [users.id] }),
  chat: one(chats, { fields: [aiTokenUsageLogs.chatId], references: [chats.id] }),
}));

// ─── Type exports ─────────────────────────────────────────────────────────────
export type StorageRequest = typeof storageRequests.$inferSelect;
export type TokenRequest = typeof tokenRequests.$inferSelect;
export type StoragePlan = typeof storagePlans.$inferSelect;
export type TokenPlan = typeof tokenPlans.$inferSelect;
export type AddonPurchase = typeof addonPurchases.$inferSelect;
export type AiTokenUsageLog = typeof aiTokenUsageLogs.$inferSelect;

// ─── WooCommerce Integration ───────────────────────────────────────────────

export const woocommerceSettings = pgTable('woocommerce_settings', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }).unique(),
  instanceId: integer('instance_id').references(() => evolutionInstances.id, { onDelete: 'set null' }),
  storeUrl: varchar('store_url', { length: 255 }).notNull(),
  consumerKey: varchar('consumer_key', { length: 255 }).notNull(),
  consumerSecret: varchar('consumer_secret', { length: 255 }).notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const woocommerceAutomations = pgTable('woocommerce_automations', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  eventType: varchar('event_type', { length: 50 }).notNull(), // e.g. 'order.created'
  templateId: integer('template_id').notNull().references(() => wabaTemplates.id, { onDelete: 'cascade' }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (t) => ({
  uniqueEventType: unique('team_event_type_idx').on(t.teamId, t.eventType)
}));

export const woocommerceLogs = pgTable('woocommerce_logs', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id').notNull().references(() => teams.id, { onDelete: 'cascade' }),
  eventType: varchar('event_type', { length: 50 }).notNull(),
  orderId: varchar('order_id', { length: 100 }),
  customerPhone: varchar('customer_phone', { length: 50 }),
  templateId: integer('template_id').references(() => wabaTemplates.id, { onDelete: 'set null' }),
  status: varchar('status', { length: 20 }).notNull().default('success'),
  error: text('error'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const woocommerceSettingsRelations = relations(woocommerceSettings, ({ one }) => ({
  team: one(teams, { fields: [woocommerceSettings.teamId], references: [teams.id] }),
  instance: one(evolutionInstances, { fields: [woocommerceSettings.instanceId], references: [evolutionInstances.id] }),
}));

export const woocommerceAutomationsRelations = relations(woocommerceAutomations, ({ one }) => ({
  team: one(teams, { fields: [woocommerceAutomations.teamId], references: [teams.id] }),
  template: one(wabaTemplates, { fields: [woocommerceAutomations.templateId], references: [wabaTemplates.id] }),
}));

export const woocommerceLogsRelations = relations(woocommerceLogs, ({ one }) => ({
  team: one(teams, { fields: [woocommerceLogs.teamId], references: [teams.id] }),
  template: one(wabaTemplates, { fields: [woocommerceLogs.templateId], references: [wabaTemplates.id] }),
}));

export type WoocommerceSetting = typeof woocommerceSettings.$inferSelect;
export type NewWoocommerceSetting = typeof woocommerceSettings.$inferInsert;
export type WoocommerceAutomation = typeof woocommerceAutomations.$inferSelect;
export type NewWoocommerceAutomation = typeof woocommerceAutomations.$inferInsert;
export type WoocommerceLog = typeof woocommerceLogs.$inferSelect;
export type NewWoocommerceLog = typeof woocommerceLogs.$inferInsert;

// --- Drip Campaigns Relations ---
export const dripCampaignsRelations = relations(dripCampaigns, ({ one, many }) => ({
  instance: one(evolutionInstances, {
    fields: [dripCampaigns.instanceId],
    references: [evolutionInstances.id],
  }),
  team: one(teams, {
    fields: [dripCampaigns.teamId],
    references: [teams.id],
  }),
  subscribers: many(dripCampaignSubscribers),
  webhookEndpoints: many(dripWebhookEndpoints),
}));

export const dripCampaignSubscribersRelations = relations(dripCampaignSubscribers, ({ one, many }) => ({
  dripCampaign: one(dripCampaigns, {
    fields: [dripCampaignSubscribers.dripCampaignId],
    references: [dripCampaigns.id],
  }),
  contact: one(contacts, {
    fields: [dripCampaignSubscribers.contactId],
    references: [contacts.id],
  }),
  executionQueue: many(dripExecutionQueue),
  messageLogs: many(dripMessageLogs),
}));

export const dripExecutionQueueRelations = relations(dripExecutionQueue, ({ one }) => ({
  subscriber: one(dripCampaignSubscribers, {
    fields: [dripExecutionQueue.subscriberId],
    references: [dripCampaignSubscribers.id],
  }),
}));

export const dripMessageLogsRelations = relations(dripMessageLogs, ({ one }) => ({
  subscriber: one(dripCampaignSubscribers, {
    fields: [dripMessageLogs.subscriberId],
    references: [dripCampaignSubscribers.id],
  }),
}));

export const dripWebhookEndpointsRelations = relations(dripWebhookEndpoints, ({ one }) => ({
  campaign: one(dripCampaigns, {
    fields: [dripWebhookEndpoints.campaignId],
    references: [dripCampaigns.id],
  }),
}));

export const platformInfrastructureBilling = pgTable('platform_infrastructure_billing', {
  id: serial('id').primaryKey(),
  serviceName: varchar('service_name', { length: 50 }).notNull(), // neon, gcs, gcp
  billingMonth: varchar('billing_month', { length: 20 }).notNull(), // e.g. "2026-04"
  cost: decimal('cost', { precision: 10, scale: 2 }).notNull().default('0'),
  isPaid: boolean('is_paid').notNull().default(false),
  metadata: jsonb('metadata').default('{}'), // stores service specific stats like CPU, GBs, etc.
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});