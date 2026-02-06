import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, jsonb, boolean, timestamp, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table for authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password"),
  googleId: text("google_id").unique(),
  profileImageUrl: text("profile_image_url"),
  isAdmin: boolean("is_admin").notNull().default(false),
  userType: text("user_type").notNull().default("Reader"), // "Reader" | "Content Creator" | "Family/Team Account"
  bookCreatorEnabled: boolean("book_creator_enabled").notNull().default(false), // Controls access to book creator features
  messagingEnabled: boolean("messaging_enabled").notNull().default(true), // Global messaging toggle for parents, default enabled
  purchasesEnabled: boolean("purchases_enabled").notNull().default(true), // Global purchases toggle for parents, default enabled
  selectedPetId: text("selected_pet_id"), // ID of the pet the user has adopted
  selectedPetName: text("selected_pet_name"), // Name given to the adopted pet
  parentUserId: varchar("parent_user_id"),
  classroomAccountId: varchar("classroom_account_id"), // Links child to a classroom account (separate from family/team account)
  activeParentContext: text("active_parent_context"), // "family" | "classroom" - which parent context the child is currently using
  firstName: text("first_name"),
  lastName: text("last_name"),
  pseudonym: text("pseudonym"),
  copyrightInfo: text("copyright_info"),
  preferredLanguage: text("preferred_language").default("en"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Characters table for voice assignments
export const characters = pgTable("characters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text("name").notNull(),
  voiceFileUrl: text("voice_file_url"),
});

export const insertCharacterSchema = createInsertSchema(characters).omit({ id: true });
export type InsertCharacter = z.infer<typeof insertCharacterSchema>;
export type Character = typeof characters.$inferSelect;

// Sound effects table
export const soundEffects = pgTable("sound_effects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  fileUrl: text("file_url").notNull(),
});

export const insertSoundEffectSchema = createInsertSchema(soundEffects).omit({ id: true });
export type InsertSoundEffect = z.infer<typeof insertSoundEffectSchema>;
export type SoundEffect = typeof soundEffects.$inferSelect;

// Image schema for multi-image support with positioning, scale, and rotation
// Also supports dialogue boxes stored as images
export const imageSchema = z.object({
  url: z.string(),
  order: z.number(),
  x: z.number().optional(),
  y: z.number().optional(),
  scale: z.number().optional().default(1),
  rotate: z.number().optional().default(0),
  // Dialogue box metadata (when image represents a dialogue box)
  isDialogueBox: z.boolean().optional().default(false),
  dialogueText: z.string().optional(),
  characterId: z.string().nullable().optional(),
  voiceFileUrl: z.string().nullable().optional(),
  useNarration: z.boolean().optional().default(false),
  // Layered dialogue box support (separates box and text rendering)
  dialogueId: z.string().optional(), // Groups box and text layers together
  layerType: z.enum(["box", "text", "legacy"]).optional().default("legacy"), // Identifies layer type
  textPadding: z.number().optional().default(8), // Padding for text layer
  // Text field metadata (when image represents a text field)
  isTextField: z.boolean().optional().default(false),
  textContent: z.string().optional(),
  // Shape metadata (when image represents a shape)
  isShape: z.boolean().optional().default(false),
  shapeType: z.enum(["rectangle", "square", "circle", "oval"]).optional(),
  shapeColor: z.string().optional(),
  shapeBorderColor: z.string().optional(), // Border color for shapes (can be "none")
  // Voice source selection
  voiceSourceType: z.enum(["audio_file", "speechify_voice"]).optional().default("audio_file"),
  speechifyVoiceId: z.string().nullable().optional(),
  borderColor: z.string().optional().default("#000000"), // Can be "none" for no border
  backgroundColor: z.string().optional().default("rgba(255, 255, 255, 0.9)"), // Can be "transparent" for no background
  fontFamily: z.string().optional().default("Arial"),
  fontColor: z.string().optional().default("#000000"),
  fontSize: z.number().optional().default(14),
  hideOrderNumber: z.boolean().optional().default(false),
  dialogueBoxOrderNumber: z.number().optional(), // The actual dialogue box number (0, 1, 2, etc.) - separate from z-index order
  width: z.number().optional(),
  height: z.number().optional(),
  delay: z.number().optional().default(0), // Delay in milliseconds before playing dialogue narration
});

export type Image = z.infer<typeof imageSchema>;

// Books table - now with multiple cover images
export const books = pgTable("books", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"), // Short description of the book
  coverImages: jsonb("cover_images").$type<Image[]>(),
  backgroundColor: text("background_color"),
  authorId: varchar("author_id").references(() => users.id),
  isPublic: boolean("is_public").notNull().default(false),
  approvalStatus: text("approval_status").notNull().default("draft"), // "draft" | "pending_approval" | "approved"
  isDisabled: boolean("is_disabled").notNull().default(false),
  accessType: text("access_type").notNull().default("unlimited"), // "unlimited" | "purchase_only"
  readLimitType: text("read_limit_type"), // "reads" | "pages" | null
  maxReads: integer("max_reads"), // For "reads" type limit
  maxPages: integer("max_pages"), // For "pages" type limit
  enablePdfExport: boolean("enable_pdf_export").notNull().default(false),
  pdfExportRequiresPurchase: boolean("pdf_export_requires_purchase").notNull().default(false),
  enableEbookExport: boolean("enable_ebook_export").notNull().default(false),
  ebookExportRequiresPurchase: boolean("ebook_export_requires_purchase").notNull().default(false),
  enableKindleExport: boolean("enable_kindle_export").notNull().default(false),
  kindleExportRequiresPurchase: boolean("kindle_export_requires_purchase").notNull().default(false),
  category: text("category"), // Book category
  tags: text("tags").array(), // Searchable tags (2-word limit)
  bookLanguage: text("book_language").default("en"),
  price: text("price"), // Book price in dollars
  dialogueDelay: integer("dialogue_delay").default(0), // Global delay in milliseconds between dialogue boxes during narration
  availableToChildren: boolean("available_to_children").notNull().default(false), // Parent can make books available to child accounts
  templateId: varchar("template_id"), // Links to book template if created from template
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBookSchema = createInsertSchema(books).omit({ id: true, createdAt: true });
export type InsertBook = z.infer<typeof insertBookSchema>;
export type Book = typeof books.$inferSelect;

// Sections table
export const sections = pgTable("sections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  title: text("title").notNull(),
  order: integer("order").notNull(),
});

export const insertSectionSchema = createInsertSchema(sections).omit({ id: true });
export type InsertSection = z.infer<typeof insertSectionSchema>;
export type Section = typeof sections.$inferSelect;

// Section Pages table
export const sectionPages = pgTable("section_pages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sectionId: varchar("section_id").notNull().references(() => sections.id, { onDelete: 'cascade' }),
  pageNumber: integer("page_number").notNull(),
  images: jsonb("images").$type<Image[]>(),
  audioSegments: jsonb("audio_segments").$type<AudioSegment[]>(),
  soundButtons: jsonb("sound_buttons").$type<SoundButton[]>(),
  backgroundColor: text("background_color"),
  content: text("content"),
  thumbnailUrl: text("thumbnail_url"),
  order: integer("order").notNull(),
});

export const insertSectionPageSchema = createInsertSchema(sectionPages).omit({ id: true });
export type InsertSectionPage = z.infer<typeof insertSectionPageSchema>;
export type SectionPage = typeof sectionPages.$inferSelect;

// Audio segment schema for pages
export const audioSegmentSchema = z.object({
  id: z.string(),
  characterId: z.string().nullable(),
  voiceFileUrl: z.string().nullable(),
  text: z.string(),
  useNarration: z.boolean().optional().default(false),
  voiceSourceType: z.enum(["audio_file", "speechify_voice"]).optional().default("audio_file"),
  speechifyVoiceId: z.string().nullable().optional(),
});

export type AudioSegment = z.infer<typeof audioSegmentSchema>;

// Sound button schema for pages
export const soundButtonSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  soundFileUrl: z.string(),
  label: z.string().optional(),
});

export type SoundButton = z.infer<typeof soundButtonSchema>;

// Pages table (legacy - for backwards compatibility)
export const pages = pgTable("pages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  pageNumber: integer("page_number").notNull(),
  images: jsonb("images").$type<Image[]>(),
  audioSegments: jsonb("audio_segments").$type<AudioSegment[]>(),
  soundButtons: jsonb("sound_buttons").$type<SoundButton[]>(),
  backgroundColor: text("background_color"),
  content: text("content"),
  thumbnailUrl: text("thumbnail_url"),
});

export const insertPageSchema = createInsertSchema(pages).omit({ id: true });
export type InsertPage = z.infer<typeof insertPageSchema>;
export type Page = typeof pages.$inferSelect;

// Reading progress table
export const readingProgress = pgTable("reading_progress", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  currentPage: integer("current_page").notNull().default(1),
  totalPages: integer("total_pages"),
  lastReadAt: timestamp("last_read_at").notNull().defaultNow(),
});

export const insertReadingProgressSchema = createInsertSchema(readingProgress).omit({ id: true });
export type InsertReadingProgress = z.infer<typeof insertReadingProgressSchema>;
export type ReadingProgress = typeof readingProgress.$inferSelect;

// Book ratings table
export const bookRatings = pgTable("book_ratings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  rating: integer("rating").notNull(), // 1-5
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBookRatingSchema = createInsertSchema(bookRatings).omit({ id: true, createdAt: true });
export type InsertBookRating = z.infer<typeof insertBookRatingSchema>;
export type BookRating = typeof bookRatings.$inferSelect;

// Book comments table
export const bookComments = pgTable("book_comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  comment: text("comment").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBookCommentSchema = createInsertSchema(bookComments).omit({ id: true, createdAt: true });
export type InsertBookComment = z.infer<typeof insertBookCommentSchema>;
export type BookComment = typeof bookComments.$inferSelect;

// User book access table (for tracking which books a user owns/has access to)
export const userBookAccess = pgTable("user_book_access", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  accessType: text("access_type").notNull().default("purchased"), // "purchased" | "gifted" | "family_shared" | "free"
  readsCount: integer("reads_count").notNull().default(0),
  maxPageReached: integer("max_page_reached").notNull().default(0),
  lastAccessedAt: timestamp("last_accessed_at").notNull().defaultNow(),
  grantedAt: timestamp("granted_at").notNull().defaultNow(),
  parentUserId: varchar("parent_user_id"),
}, (table) => ({
  userBookUnique: unique().on(table.userId, table.bookId),
}));

export const insertUserBookAccessSchema = createInsertSchema(userBookAccess).omit({ id: true, grantedAt: true, lastAccessedAt: true });
export type InsertUserBookAccess = z.infer<typeof insertUserBookAccessSchema>;
export type UserBookAccess = typeof userBookAccess.$inferSelect;

// User display preferences table
export const userDisplayPreferences = pgTable("user_display_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  visibleCategories: text("visible_categories").array().notNull(),
  preferredLanguageOnly: boolean("preferred_language_only").notNull().default(false),
  lockedByParent: boolean("locked_by_parent").notNull().default(false),
});

export const insertUserDisplayPreferencesSchema = createInsertSchema(userDisplayPreferences).omit({ id: true });
export type InsertUserDisplayPreferences = z.infer<typeof insertUserDisplayPreferencesSchema>;
export type UserDisplayPreferences = typeof userDisplayPreferences.$inferSelect;

// Cart items table
export const cartItems = pgTable("cart_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  quantity: integer("quantity").notNull().default(1),
  requestedBy: text("requested_by").array().default(sql`ARRAY[]::text[]`), // Track which child users requested this item
  addedAt: timestamp("added_at").notNull().defaultNow(),
});

export const insertCartItemSchema = createInsertSchema(cartItems).omit({ id: true, addedAt: true, requestedBy: true });
export type InsertCartItem = z.infer<typeof insertCartItemSchema>;
export type CartItem = typeof cartItems.$inferSelect;

// Orders table
export const orders = pgTable("orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: text("status").notNull().default("pending"), // pending | completed | cancelled
  totalPrice: text("total_price").notNull(),
  stripeSessionId: text("stripe_session_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertOrderSchema = createInsertSchema(orders).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;

// Order items table
export const orderItems = pgTable("order_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderId: varchar("order_id").notNull().references(() => orders.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull(),
  quantity: integer("quantity").notNull(),
  price: text("price").notNull(),
});

export const insertOrderItemSchema = createInsertSchema(orderItems).omit({ id: true });
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
export type OrderItem = typeof orderItems.$inferSelect;

// Book read events table - for analytics and reading progress
export const bookReadEvents = pgTable("book_read_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  currentPage: integer("current_page").notNull().default(1),
  totalPages: integer("total_pages"),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
  lastReadAt: timestamp("last_read_at").notNull().defaultNow(),
  backgroundColor: text("background_color"),
});

export const insertBookReadEventSchema = createInsertSchema(bookReadEvents).omit({ id: true, openedAt: true, lastReadAt: true });
export type InsertBookReadEvent = z.infer<typeof insertBookReadEventSchema>;
export type BookReadEvent = typeof bookReadEvents.$inferSelect;

// Book cart events table - for analytics
export const bookCartEvents = pgTable("book_cart_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").notNull().defaultNow(),
});

export const insertBookCartEventSchema = createInsertSchema(bookCartEvents).omit({ id: true, addedAt: true });
export type InsertBookCartEvent = z.infer<typeof insertBookCartEventSchema>;
export type BookCartEvent = typeof bookCartEvents.$inferSelect;

// Favorites table
export const favorites = pgTable("favorites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").notNull().defaultNow(),
}, (table) => ({
  userBookUnique: unique().on(table.userId, table.bookId),
}));

export const insertFavoriteSchema = createInsertSchema(favorites).omit({ id: true, addedAt: true });
export type InsertFavorite = z.infer<typeof insertFavoriteSchema>;
export type Favorite = typeof favorites.$inferSelect;

// Recently viewed books table
export const recentlyViewedBooks = pgTable("recently_viewed_books", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  viewedAt: timestamp("viewed_at").notNull().defaultNow(),
});

export const insertRecentlyViewedBookSchema = createInsertSchema(recentlyViewedBooks).omit({ id: true, viewedAt: true });
export type InsertRecentlyViewedBook = z.infer<typeof insertRecentlyViewedBookSchema>;
export type RecentlyViewedBook = typeof recentlyViewedBooks.$inferSelect;

// Notifications table
export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").references(() => books.id, { onDelete: 'cascade' }),
  type: text("type").notNull(), // "book_approved" | "book_rejected" | "book_submitted" | etc
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({ id: true, createdAt: true });
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// Downloaded images table - user's downloaded images to device
export const downloadedImages = pgTable("downloaded_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  url: text("url").notNull(),
  filename: text("filename").notNull(),
  downloadedAt: timestamp("downloaded_at").notNull().defaultNow(),
});

export const insertDownloadedImageSchema = createInsertSchema(downloadedImages).omit({ id: true, downloadedAt: true });
export type InsertDownloadedImage = z.infer<typeof insertDownloadedImageSchema>;
export type DownloadedImage = typeof downloadedImages.$inferSelect;

// Uploaded images table - user's uploaded images
export const uploadedImages = pgTable("uploaded_images", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  url: text("url").notNull(),
  filename: text("filename").notNull(),
  uploadSource: text("upload_source").notNull().default("unknown"), // "cover" | "section_page" | etc
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
});

export const insertUploadedImageSchema = createInsertSchema(uploadedImages).omit({ id: true, uploadedAt: true });
export type InsertUploadedImage = z.infer<typeof insertUploadedImageSchema>;
export type UploadedImage = typeof uploadedImages.$inferSelect;

// Account invitations table
export const accountInvitations = pgTable("account_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  parentUserId: varchar("parent_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  email: text("email").notNull(),
  inviteCode: text("invite_code").notNull().unique(),
  inviterType: text("inviter_type").notNull().default("family"), // "family" | "classroom"
  status: text("status").notNull().default("pending"), // pending | accepted | disabled | expired
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAccountInvitationSchema = createInsertSchema(accountInvitations).omit({ id: true, createdAt: true });
export type InsertAccountInvitation = z.infer<typeof insertAccountInvitationSchema>;
export type AccountInvitation = typeof accountInvitations.$inferSelect;

// Classroom signup codes table - for classroom accounts to share signup codes
export const classroomSignupCodes = pgTable("classroom_signup_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  classroomUserId: varchar("classroom_user_id").notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  signupCode: text("signup_code").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertClassroomSignupCodeSchema = createInsertSchema(classroomSignupCodes).omit({ id: true, createdAt: true });
export type InsertClassroomSignupCode = z.infer<typeof insertClassroomSignupCodeSchema>;
export type ClassroomSignupCode = typeof classroomSignupCodes.$inferSelect;

// Book shares table - for family book sharing
export const bookShares = pgTable("book_shares", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  parentUserId: varchar("parent_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  sharedAt: timestamp("shared_at").notNull().defaultNow(),
}, (table) => ({
  shareUnique: unique().on(table.childUserId, table.bookId),
}));

export const insertBookShareSchema = createInsertSchema(bookShares).omit({ id: true, sharedAt: true });
export type InsertBookShare = z.infer<typeof insertBookShareSchema>;
export type BookShare = typeof bookShares.$inferSelect;

// Points ranges table - defines point ranges for different age groups/reading levels
export const pointsRanges = pgTable("points_ranges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  parentUserId: varchar("parent_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  fromPercentage: integer("from_percentage").notNull(),
  toPercentage: integer("to_percentage").notNull(),
  pointsValue: integer("points_value").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPointsRangeSchema = createInsertSchema(pointsRanges).omit({ id: true, createdAt: true, parentUserId: true });
export type InsertPointsRange = z.infer<typeof insertPointsRangeSchema>;
export type PointsRange = typeof pointsRanges.$inferSelect;

// Child points table - tracks total points per child
export const childPoints = pgTable("child_points", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  childUserId: varchar("child_user_id").notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  totalPoints: integer("total_points").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertChildPointsSchema = createInsertSchema(childPoints).omit({ id: true, updatedAt: true });
export type InsertChildPoints = z.infer<typeof insertChildPointsSchema>;
export type ChildPoints = typeof childPoints.$inferSelect;

// Quiz points history table - tracks points awarded from quizzes
export const quizPointsHistory = pgTable("quiz_points_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  pointsAwarded: integer("points_awarded").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertQuizPointsHistorySchema = createInsertSchema(quizPointsHistory).omit({ id: true, createdAt: true });
export type InsertQuizPointsHistory = z.infer<typeof insertQuizPointsHistorySchema>;
export type QuizPointsHistory = typeof quizPointsHistory.$inferSelect;

// Reward store items table
export const rewardStoreItems = pgTable("reward_store_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  parentUserId: varchar("parent_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  itemName: varchar("item_name").notNull(),
  imageUrl: varchar("image_url").notNull(),
  pointsCost: integer("points_cost").notNull(),
  rewardType: text("reward_type").notNull().default("custom"), // "screen_time" | "custom"
  screenTimeMinutes: integer("screen_time_minutes"), // Only used when rewardType is "screen_time"
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRewardStoreItemSchema = createInsertSchema(rewardStoreItems).omit({ id: true, createdAt: true });
export type InsertRewardStoreItem = z.infer<typeof insertRewardStoreItemSchema>;
export type RewardStoreItem = typeof rewardStoreItems.$inferSelect;

// Kudos table - parent-given kudos for children (free, no points)
export const kudos = pgTable("kudos", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  parentUserId: varchar("parent_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  childUserId: varchar("child_user_id").references(() => users.id, { onDelete: 'cascade' }),
  itemName: varchar("item_name").notNull(),
  imageUrl: varchar("image_url").notNull(),
  points: integer("points").notNull().default(0),
  viewed: boolean("viewed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertKudosSchema = createInsertSchema(kudos).omit({ id: true, createdAt: true });
export type InsertKudos = z.infer<typeof insertKudosSchema>;
export type Kudo = typeof kudos.$inferSelect;

// Rewards purchases table
export const rewardsPurchases = pgTable("rewards_purchases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  itemId: varchar("item_id").notNull().references(() => rewardStoreItems.id, { onDelete: 'cascade' }),
  purchasedAt: timestamp("purchased_at").notNull().defaultNow(),
});

export const insertRewardsPurchaseSchema = createInsertSchema(rewardsPurchases).omit({ id: true, purchasedAt: true });
export type InsertRewardsPurchase = z.infer<typeof insertRewardsPurchaseSchema>;
export type RewardsPurchase = typeof rewardsPurchases.$inferSelect;

// Reading lists table
export const readingLists = pgTable("reading_lists", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  listName: text("list_name").notNull(),
  pointBonus: integer("point_bonus"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertReadingListSchema = createInsertSchema(readingLists).omit({ id: true, createdAt: true });
export type InsertReadingList = z.infer<typeof insertReadingListSchema>;
export type ReadingList = typeof readingLists.$inferSelect;

// Reading list items table - books in reading lists
export const readingListItems = pgTable("reading_list_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  readingListId: varchar("reading_list_id").notNull().references(() => readingLists.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").notNull().defaultNow(),
}, (table) => ({
  listBookUnique: unique().on(table.readingListId, table.bookId),
}));

export const insertReadingListItemSchema = createInsertSchema(readingListItems).omit({ id: true, addedAt: true });
export type InsertReadingListItem = z.infer<typeof insertReadingListItemSchema>;
export type ReadingListItem = typeof readingListItems.$inferSelect;

// Reading list assignments table - parent assigns reading lists to child accounts
export const readingListAssignments = pgTable("reading_list_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  readingListId: varchar("reading_list_id").notNull().references(() => readingLists.id, { onDelete: 'cascade' }),
  parentUserId: varchar("parent_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  assignedAt: timestamp("assigned_at").notNull().defaultNow(),
}, (table) => ({
  parentChildListUnique: unique().on(table.readingListId, table.childUserId),
}));

export const insertReadingListAssignmentSchema = createInsertSchema(readingListAssignments).omit({ id: true, assignedAt: true });
export type InsertReadingListAssignment = z.infer<typeof insertReadingListAssignmentSchema>;
export type ReadingListAssignment = typeof readingListAssignments.$inferSelect;

// Quiz results table - tracks quiz scores for each user per book
export const quizResults = pgTable("quiz_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  score: integer("score").notNull(), // Number of correct answers
  totalQuestions: integer("total_questions").notNull(), // Total number of questions in the quiz
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertQuizResultSchema = createInsertSchema(quizResults).omit({ id: true, createdAt: true });
export type InsertQuizResult = z.infer<typeof insertQuizResultSchema>;
export type QuizResult = typeof quizResults.$inferSelect;

// List completion bonuses table - tracks when children have earned reading list bonuses
export const listCompletionBonuses = pgTable("list_completion_bonuses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  readingListId: varchar("reading_list_id").notNull().references(() => readingLists.id, { onDelete: 'cascade' }),
  bonusPoints: integer("bonus_points").notNull(),
  earnedAt: timestamp("earned_at").notNull().defaultNow(),
}, (table) => ({
  childListUnique: unique().on(table.childUserId, table.readingListId),
}));

export const insertListCompletionBonusSchema = createInsertSchema(listCompletionBonuses).omit({ id: true, earnedAt: true });
export type InsertListCompletionBonus = z.infer<typeof insertListCompletionBonusSchema>;
export type ListCompletionBonus = typeof listCompletionBonuses.$inferSelect;

// Messages table - family messenger
export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => messageConversations.id, { onDelete: 'cascade' }),
  senderId: varchar("sender_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  content: text("content").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// Message participants table - tracks who is in each conversation
export const messageParticipants = pgTable("message_participants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: varchar("conversation_id").notNull().references(() => messageConversations.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  addedAt: timestamp("added_at").notNull().defaultNow(),
}, (table) => ({
  conversationUserUnique: unique().on(table.conversationId, table.userId),
}));

export const insertMessageParticipantSchema = createInsertSchema(messageParticipants).omit({ id: true, addedAt: true });
export type InsertMessageParticipant = z.infer<typeof insertMessageParticipantSchema>;
export type MessageParticipant = typeof messageParticipants.$inferSelect;

// Message conversations table
export const messageConversations = pgTable("message_conversations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  creatorId: varchar("creator_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: text("title"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMessageConversationSchema = createInsertSchema(messageConversations).omit({ id: true, createdAt: true });
export type InsertMessageConversation = z.infer<typeof insertMessageConversationSchema>;
export type MessageConversation = typeof messageConversations.$inferSelect;

// Message read status table - tracks per-recipient read status for each message
export const messageReadStatus = pgTable("message_read_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  messageId: varchar("message_id").notNull().references(() => messages.id, { onDelete: 'cascade' }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  isRead: boolean("is_read").notNull().default(false),
}, (table) => ({
  messageUserUnique: unique().on(table.messageId, table.userId),
}));

export const insertMessageReadStatusSchema = createInsertSchema(messageReadStatus).omit({ id: true });
export type InsertMessageReadStatus = z.infer<typeof insertMessageReadStatusSchema>;
export type MessageReadStatus = typeof messageReadStatus.$inferSelect;

// Saved reports table - stores custom report configurations for admin users
export const reportFieldSchema = z.object({
  name: z.string(),
  type: z.enum(["text", "number", "date", "boolean", "array"]),
  aggregation: z.enum(["count", "sum", "avg", "min", "max", "none"]).optional(),
});

export type ReportField = z.infer<typeof reportFieldSchema>;

export const reportJoinSchema = z.object({
  leftTable: z.string(),
  rightTable: z.string(),
  leftField: z.string(),
  rightField: z.string(),
  joinType: z.enum(["inner", "left", "right", "full"]),
});

export type ReportJoin = z.infer<typeof reportJoinSchema>;

// Reward redemptions table - tracks when rewards are redeemed
export const rewardRedemptions = pgTable("reward_redemptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  childUserId: varchar("child_user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  rewardPurchaseId: varchar("reward_purchase_id").notNull().references(() => rewardsPurchases.id, { onDelete: 'cascade' }),
  itemId: varchar("item_id").notNull().references(() => rewardStoreItems.id, { onDelete: 'cascade' }),
  redeemedAt: timestamp("redeemed_at").notNull().defaultNow(),
});

export const insertRewardRedemptionSchema = createInsertSchema(rewardRedemptions).omit({ id: true, redeemedAt: true });
export type InsertRewardRedemption = z.infer<typeof insertRewardRedemptionSchema>;
export type RewardRedemption = typeof rewardRedemptions.$inferSelect;

// Saved reports table - stores custom report configurations for admin users
export const savedReports = pgTable("saved_reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  primaryTable: text("primary_table").notNull(),
  joins: jsonb("joins").$type<ReportJoin[]>(),
  fields: jsonb("fields").$type<ReportField[]>().notNull(),
  groupByFields: text("group_by_fields").array(), // Field names to group by when using summary functions
  orderByField: text("order_by_field"),
  orderByDirection: text("order_by_direction").default("asc"),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSavedReportSchema = createInsertSchema(savedReports).omit({ id: true, createdAt: true });
export type InsertSavedReport = z.infer<typeof insertSavedReportSchema>;
export type SavedReport = typeof savedReports.$inferSelect;

// Reading analysis results table - stores per-page analysis results
export const readingAnalysisResults = pgTable("reading_analysis_results", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  pageNumber: integer("page_number").notNull(),
  accuracyPercentage: integer("accuracy_percentage").notNull(),
  correctWords: integer("correct_words").notNull(),
  incorrectWords: integer("incorrect_words").notNull(),
  wpm: integer("wpm").notNull(),
  feedback: text("feedback").notNull(),
  mispronouncedWords: text("mispronounced_words").array().default(sql`ARRAY[]::text[]`),
  totalWords: integer("total_words").notNull().default(0),
  analyzedAt: timestamp("analyzed_at").notNull().defaultNow(),
});

export const insertReadingAnalysisResultSchema = createInsertSchema(readingAnalysisResults).omit({ id: true, analyzedAt: true });
export type InsertReadingAnalysisResult = z.infer<typeof insertReadingAnalysisResultSchema>;
export type ReadingAnalysisResult = typeof readingAnalysisResults.$inferSelect;

// Template asset category type
export const templateAssetCategories = ["border", "background", "character", "additional_image"] as const;
export type TemplateAssetCategory = typeof templateAssetCategories[number];

// Book templates table - stores template metadata
export const bookTemplates = pgTable("book_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  ownerId: varchar("owner_id").references(() => users.id, { onDelete: 'cascade' }),
  isPublic: boolean("is_public").notNull().default(false),
  thumbnailUrl: text("thumbnail_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertBookTemplateSchema = createInsertSchema(bookTemplates).omit({ id: true, createdAt: true });
export type InsertBookTemplate = z.infer<typeof insertBookTemplateSchema>;
export type BookTemplate = typeof bookTemplates.$inferSelect;

// Template assets table - stores individual assets within a template
export const templateAssets = pgTable("template_assets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  templateId: varchar("template_id").notNull().references(() => bookTemplates.id, { onDelete: 'cascade' }),
  category: text("category").notNull(), // "border" | "background" | "character" | "additional_image"
  label: text("label").notNull(),
  fileUrl: text("file_url").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
});

export const insertTemplateAssetSchema = createInsertSchema(templateAssets).omit({ id: true });
export type InsertTemplateAsset = z.infer<typeof insertTemplateAssetSchema>;
export type TemplateAsset = typeof templateAssets.$inferSelect;

// Scheduled meetings table
export const scheduledMeetings = pgTable("scheduled_meetings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  creatorId: varchar("creator_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  startTime: timestamp("start_time").notNull(),
  title: text("title"),
  inviteeIds: text("invitee_ids").array().notNull().default(sql`ARRAY[]::text[]`),
  status: text("status").notNull().default("scheduled"), // scheduled | cancelled | completed
  morningReminderSent: boolean("morning_reminder_sent").notNull().default(false),
  oneHourReminderSent: boolean("one_hour_reminder_sent").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertScheduledMeetingSchema = createInsertSchema(scheduledMeetings).omit({ id: true, createdAt: true });
export type InsertScheduledMeeting = z.infer<typeof insertScheduledMeetingSchema>;
export type ScheduledMeeting = typeof scheduledMeetings.$inferSelect;

// Meeting sync state table - tracks synchronized reading state for video meetings
export const meetingSyncState = pgTable("meeting_sync_state", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  meetingId: text("meeting_id").notNull().unique(),
  bookId: varchar("book_id").notNull().references(() => books.id, { onDelete: 'cascade' }),
  creatorId: varchar("creator_id").notNull().references(() => users.id, { onDelete: 'cascade' }),
  currentPage: integer("current_page").notNull().default(1),
  inviteeIds: text("invitee_ids").array().default(sql`ARRAY[]::text[]`),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMeetingSyncStateSchema = createInsertSchema(meetingSyncState).omit({ id: true, updatedAt: true, createdAt: true });
export type InsertMeetingSyncState = z.infer<typeof insertMeetingSyncStateSchema>;
export type MeetingSyncState = typeof meetingSyncState.$inferSelect;

// API Usage tracking table
export const apiUsage = pgTable("api_usage", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  integration: text("integration").notNull(),
  callCount: integer("call_count").notNull().default(1),
  requestSize: integer("request_size").notNull().default(0),
  responseSize: integer("response_size").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertApiUsageSchema = createInsertSchema(apiUsage).omit({ id: true, createdAt: true });
export type InsertApiUsage = z.infer<typeof insertApiUsageSchema>;
export type ApiUsage = typeof apiUsage.$inferSelect;

// ============================================
// PET CARETAKING SYSTEM TABLES
// ============================================

// Pet type enum for validation
export const petTypes = ["owl", "porcupine", "monkey", "bunny"] as const;
export type PetType = typeof petTypes[number];

// Pet Management table - parent table created when child adopts a pet
export const petManagement = pgTable("pet_management", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  childUserId: varchar("child_user_id").notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  petId: varchar("pet_id").notNull(), // ID of the pet type (leminha, momo, bunbun, oliver)
  petName: text("pet_name"),
  petType: text("pet_type").notNull(), // owl | porcupine | monkey | bunny
  hunger: integer("hunger").notNull().default(50), // 0-50 scale (50 = fully fed)
  happiness: integer("happiness").notNull().default(50), // 0-50 scale (50 = fully happy)
  entertainment: integer("entertainment").notNull().default(50), // 0-50 scale (50 = fully entertained)
  health: integer("health").notNull().default(100), // 0-100 scale (combined hunger + happiness)
  age: integer("age").notNull().default(0), // Age in days
  pinnedItems: jsonb("pinned_items").$type<string[]>().default(sql`'[]'::jsonb`), lastFedAt: timestamp("last_fed_at"), // Last time pet was fed
  lastWashedAt: timestamp("last_washed_at"), // Last time pet was washed
  lastWalkedAt: timestamp("last_walked_at"), // Last time pet was walked
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPetManagementSchema = createInsertSchema(petManagement).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPetManagement = z.infer<typeof insertPetManagementSchema>;
export type PetManagement = typeof petManagement.$inferSelect;

// Pet Items table - general inventory of available items
export const petItems = pgTable("pet_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  cost: integer("cost").notNull().default(0), // Cost in points/coins
  itemType: text("item_type").notNull(), // Food | Washing
  effectType: text("effect_type"), // hunger | happiness | health
  effectValue: integer("effect_value"), // How much it affects the stat
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPetItemSchema = createInsertSchema(petItems).omit({ id: true, createdAt: true });
export type InsertPetItem = z.infer<typeof insertPetItemSchema>;
export type PetItem = typeof petItems.$inferSelect;

// Pet Skills table - general skills that can be associated to pets
export const petSkills = pgTable("pet_skills", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  petLevelRequired: integer("pet_level_required").notNull().default(1), // Pet level required to learn
  skillCategory: text("skill_category"), // trick | ability | etc
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPetSkillSchema = createInsertSchema(petSkills).omit({ id: true, createdAt: true });
export type InsertPetSkill = z.infer<typeof insertPetSkillSchema>;
export type PetSkill = typeof petSkills.$inferSelect;

// Pet Activities table - general activities that can be associated to pets
export const petActivities = pgTable("pet_activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  activityType: text("activity_type").notNull(), // General | Play | Walk
  duration: integer("duration"), // Duration in minutes
  entertainmentPoints: integer("entertainment_points").default(0), // Points awarded for entertainment
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPetActivitySchema = createInsertSchema(petActivities).omit({ id: true, createdAt: true });
export type InsertPetActivity = z.infer<typeof insertPetActivitySchema>;
export type PetActivity = typeof petActivities.$inferSelect;

// Pet Accessories table - general accessories for pets
export const petAccessories = pgTable("pet_accessories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  accessoryType: text("accessory_type"), // hat | collar | outfit | toy | etc
  cost: integer("cost").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPetAccessorySchema = createInsertSchema(petAccessories).omit({ id: true, createdAt: true });
export type InsertPetAccessory = z.infer<typeof insertPetAccessorySchema>;
export type PetAccessory = typeof petAccessories.$inferSelect;

// Pet Item Association table - links pets to their inventory of items
export const petItemAssociation = pgTable("pet_item_association", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  petId: varchar("pet_id").notNull().references(() => petManagement.id, { onDelete: 'cascade' }),
  itemId: varchar("item_id").notNull().references(() => petItems.id, { onDelete: 'cascade' }),
  quantity: integer("quantity").notNull().default(1),
  acquiredAt: timestamp("acquired_at").notNull().defaultNow(),
}, (table) => ({
  petItemUnique: unique().on(table.petId, table.itemId),
}));

export const insertPetItemAssociationSchema = createInsertSchema(petItemAssociation).omit({ id: true, acquiredAt: true });
export type InsertPetItemAssociation = z.infer<typeof insertPetItemAssociationSchema>;
export type PetItemAssociation = typeof petItemAssociation.$inferSelect;

// Pet Skill Association table - links pets to their learned skills
export const petSkillAssociation = pgTable("pet_skill_association", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  petId: varchar("pet_id").notNull().references(() => petManagement.id, { onDelete: 'cascade' }),
  skillId: varchar("skill_id").notNull().references(() => petSkills.id, { onDelete: 'cascade' }),
  proficiency: integer("proficiency").notNull().default(0), // 0-100 skill level
  learnedAt: timestamp("learned_at").notNull().defaultNow(),
}, (table) => ({
  petSkillUnique: unique().on(table.petId, table.skillId),
}));

export const insertPetSkillAssociationSchema = createInsertSchema(petSkillAssociation).omit({ id: true, learnedAt: true });
export type InsertPetSkillAssociation = z.infer<typeof insertPetSkillAssociationSchema>;
export type PetSkillAssociation = typeof petSkillAssociation.$inferSelect;

// Pet Activity Association table - tracks how many times a pet has performed activities
export const petActivityAssociation = pgTable("pet_activity_association", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  petId: varchar("pet_id").notNull().references(() => petManagement.id, { onDelete: 'cascade' }),
  activityId: varchar("activity_id").notNull().references(() => petActivities.id, { onDelete: 'cascade' }),
  timesCompleted: integer("times_completed").notNull().default(0),
  dateApplied: timestamp("date_applied").notNull().defaultNow(),
}, (table) => ({
  petActivityUnique: unique().on(table.petId, table.activityId),
}));

export const insertPetActivityAssociationSchema = createInsertSchema(petActivityAssociation).omit({ id: true, dateApplied: true });
export type InsertPetActivityAssociation = z.infer<typeof insertPetActivityAssociationSchema>;
export type PetActivityAssociation = typeof petActivityAssociation.$inferSelect;

// Pet Applied Items table - tracks when items from inventory are used/applied
export const petAppliedItems = pgTable("pet_applied_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  petId: varchar("pet_id").notNull().references(() => petManagement.id, { onDelete: 'cascade' }),
  itemId: varchar("item_id").notNull().references(() => petItems.id, { onDelete: 'cascade' }),
  dateApplied: timestamp("date_applied").notNull().defaultNow(),
});

export const insertPetAppliedItemSchema = createInsertSchema(petAppliedItems).omit({ id: true, dateApplied: true });
export type InsertPetAppliedItem = z.infer<typeof insertPetAppliedItemSchema>;
export type PetAppliedItem = typeof petAppliedItems.$inferSelect;

// Pet Accessory Association table - links pets to their owned accessories
export const petAccessoryAssociation = pgTable("pet_accessory_association", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  petId: varchar("pet_id").notNull().references(() => petManagement.id, { onDelete: 'cascade' }),
  accessoryId: varchar("accessory_id").notNull().references(() => petAccessories.id, { onDelete: 'cascade' }),
  acquiredAt: timestamp("acquired_at").notNull().defaultNow(),
}, (table) => ({
  petAccessoryUnique: unique().on(table.petId, table.accessoryId),
}));

export const insertPetAccessoryAssociationSchema = createInsertSchema(petAccessoryAssociation).omit({ id: true, acquiredAt: true });
export type InsertPetAccessoryAssociation = z.infer<typeof insertPetAccessoryAssociationSchema>;
export type PetAccessoryAssociation = typeof petAccessoryAssociation.$inferSelect;
