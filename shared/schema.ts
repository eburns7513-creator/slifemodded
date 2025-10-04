import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Characters table for voice assignments
export const characters = pgTable("characters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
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

// Books table
export const books = pgTable("books", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  coverImageUrl: text("cover_image_url").notNull(),
  section: text("section").notNull(), // "Family Story" or "Family Episode"
});

export const insertBookSchema = createInsertSchema(books).omit({ id: true });
export type InsertBook = z.infer<typeof insertBookSchema>;
export type Book = typeof books.$inferSelect;

// Audio segment for page narration
export const audioSegmentSchema = z.object({
  characterId: z.string().nullable(),
  text: z.string(),
  voiceFileUrl: z.string().nullable(),
});

export type AudioSegment = z.infer<typeof audioSegmentSchema>;

// Sound button for interactive page elements
export const soundButtonSchema = z.object({
  soundEffectId: z.string(),
  x: z.number(),
  y: z.number(),
  label: z.string(),
});

export type SoundButton = z.infer<typeof soundButtonSchema>;

// Page image for multi-image support
export const pageImageSchema = z.object({
  url: z.string(),
  order: z.number(),
});

export type PageImage = z.infer<typeof pageImageSchema>;

// Pages table
export const pages = pgTable("pages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  bookId: varchar("book_id").notNull().references(() => books.id),
  pageNumber: integer("page_number").notNull(),
  content: text("content").notNull(),
  imageUrl: text("image_url"),
  images: jsonb("images").$type<PageImage[]>().default([]),
  audioSegments: jsonb("audio_segments").$type<AudioSegment[]>().default([]),
  soundButtons: jsonb("sound_buttons").$type<SoundButton[]>().default([]),
});

export const insertPageSchema = createInsertSchema(pages).omit({ id: true });
export type InsertPage = z.infer<typeof insertPageSchema>;
export type Page = typeof pages.$inferSelect;

// Reading progress table
export const readingProgress = pgTable("reading_progress", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  bookId: varchar("book_id").notNull().references(() => books.id),
  currentPage: integer("current_page").notNull().default(0),
});

export const insertReadingProgressSchema = createInsertSchema(readingProgress).omit({ id: true });
export type InsertReadingProgress = z.infer<typeof insertReadingProgressSchema>;
export type ReadingProgress = typeof readingProgress.$inferSelect;
