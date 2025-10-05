import {
  type Book,
  type InsertBook,
  type Character,
  type InsertCharacter,
  type SoundEffect,
  type InsertSoundEffect,
  type Section,
  type InsertSection,
  type SectionPage,
  type InsertSectionPage,
  type Page,
  type InsertPage,
  type ReadingProgress,
  type InsertReadingProgress,
  type User,
  type InsertUser,
  type BookRating,
  type InsertBookRating,
  type BookComment,
  type InsertBookComment,
  books,
  characters,
  soundEffects,
  sections,
  sectionPages,
  pages,
  readingProgress,
  users,
  bookRatings,
  bookComments,
} from "@shared/schema";
import { getDb } from "../db";
import { eq, and, or, avg, count } from "drizzle-orm";
import bcrypt from "bcryptjs";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Books
  getBooks(userId?: string, includePublic?: boolean): Promise<Book[]>;
  getBook(id: string): Promise<Book | undefined>;
  createBook(book: InsertBook): Promise<Book>;
  updateBook(id: string, book: Partial<Book>): Promise<Book>;
  deleteBook(id: string): Promise<void>;

  // Sections
  getSections(bookId?: string): Promise<Section[]>;
  getSection(id: string): Promise<Section | undefined>;
  createSection(section: InsertSection): Promise<Section>;
  updateSection(id: string, section: Partial<Section>): Promise<Section>;
  deleteSection(id: string): Promise<void>;

  // Section Pages
  getSectionPages(sectionId?: string): Promise<SectionPage[]>;
  getSectionPage(id: string): Promise<SectionPage | undefined>;
  createSectionPage(page: InsertSectionPage): Promise<SectionPage>;
  updateSectionPage(id: string, page: Partial<SectionPage>): Promise<SectionPage>;
  deleteSectionPage(id: string): Promise<void>;

  // Characters
  getCharacters(): Promise<Character[]>;
  getCharacter(id: string): Promise<Character | undefined>;
  createCharacter(character: InsertCharacter): Promise<Character>;
  updateCharacter(id: string, character: Partial<Character>): Promise<Character>;
  deleteCharacter(id: string): Promise<void>;

  // Sound Effects
  getSoundEffects(): Promise<SoundEffect[]>;
  getSoundEffect(id: string): Promise<SoundEffect | undefined>;
  createSoundEffect(soundEffect: InsertSoundEffect): Promise<SoundEffect>;
  deleteSoundEffect(id: string): Promise<void>;

  // Reading Progress
  getReadingProgress(bookId: string): Promise<ReadingProgress | undefined>;
  upsertReadingProgress(progress: InsertReadingProgress): Promise<ReadingProgress>;

  // Legacy Pages (for backward compatibility)
  getPages(bookId?: string): Promise<Page[]>;
  getPage(id: string): Promise<Page | undefined>;
  createPage(page: InsertPage): Promise<Page>;
  updatePage(id: string, page: Partial<Page>): Promise<Page>;
  deletePage(id: string): Promise<void>;

  // Book Ratings
  getBookRatings(bookId: string): Promise<BookRating[]>;
  getUserBookRating(bookId: string, userId: string): Promise<BookRating | undefined>;
  upsertBookRating(rating: InsertBookRating): Promise<BookRating>;
  getBookAverageRating(bookId: string): Promise<number>;

  // Book Comments
  getBookComments(bookId: string): Promise<(BookComment & { username?: string })[]>;
  createBookComment(comment: InsertBookComment): Promise<BookComment>;
  deleteBookComment(id: string): Promise<void>;
}

export class PgStorage implements IStorage {
  async initDefaults() {
    await getDb().delete(characters).where(eq(characters.name, "Narrator"));
    
    const existingCharacters = await getDb().select().from(characters);
    if (existingCharacters.length === 0) {
      const defaultCharacters = [
        { name: "Howl", voiceFileUrl: null },
        { name: "Growl", voiceFileUrl: null },
        { name: "Yowl", voiceFileUrl: null },
        { name: "Momma", voiceFileUrl: null },
        { name: "Pappa", voiceFileUrl: null },
        { name: "Grandma Luna", voiceFileUrl: null },
        { name: "Grandpa Fang", voiceFileUrl: null },
      ];

      for (const char of defaultCharacters) {
        await getDb().insert(characters).values(char);
      }
    }

    const adminEmail = "jburnsep@gmail.com";
    const existingAdmin = await this.getUserByEmail(adminEmail);
    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash("Selas2019!#", 10);
      await getDb().insert(users).values({
        email: adminEmail,
        password: hashedPassword,
        isAdmin: true,
      });
    }
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await getDb().select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await getDb().select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const hashedPassword = await bcrypt.hash(insertUser.password, 10);
    const [user] = await getDb().insert(users).values({
      ...insertUser,
      password: hashedPassword,
    }).returning();
    return user;
  }

  // Books
  async getBooks(userId?: string, includePublic = false): Promise<Book[]> {
    if (userId && includePublic) {
      return getDb().select().from(books).where(
        and(
          or(
            eq(books.authorId, userId),
            eq(books.isPublic, true)
          ),
          eq(books.isDisabled, false)
        )
      );
    }
    
    if (userId) {
      return getDb().select().from(books).where(
        and(
          eq(books.authorId, userId),
          eq(books.isDisabled, false)
        )
      );
    }
    
    if (includePublic) {
      return getDb().select().from(books).where(
        and(
          eq(books.isPublic, true),
          eq(books.isDisabled, false)
        )
      );
    }
    
    return [];
  }

  async getBook(id: string): Promise<Book | undefined> {
    const [book] = await getDb().select().from(books).where(eq(books.id, id));
    return book;
  }

  async createBook(insertBook: InsertBook): Promise<Book> {
    const [book] = await getDb().insert(books).values({
      ...insertBook,
      coverImages: (insertBook.coverImages || []) as any,
    }).returning();
    return book;
  }

  async updateBook(id: string, updates: Partial<Book>): Promise<Book> {
    const [book] = await getDb()
      .update(books)
      .set(updates)
      .where(eq(books.id, id))
      .returning();
    if (!book) throw new Error("Book not found");
    return book;
  }

  async deleteBook(id: string): Promise<void> {
    await getDb().delete(books).where(eq(books.id, id));
  }

  // Sections
  async getSections(bookId?: string): Promise<Section[]> {
    if (bookId) {
      return getDb().select().from(sections).where(eq(sections.bookId, bookId));
    }
    return getDb().select().from(sections);
  }

  async getSection(id: string): Promise<Section | undefined> {
    const [section] = await getDb().select().from(sections).where(eq(sections.id, id));
    return section;
  }

  async createSection(insertSection: InsertSection): Promise<Section> {
    const [section] = await getDb().insert(sections).values({
      ...insertSection,
      images: (insertSection.images || []) as any,
    }).returning();
    return section;
  }

  async updateSection(id: string, updates: Partial<Section>): Promise<Section> {
    const [section] = await getDb()
      .update(sections)
      .set(updates)
      .where(eq(sections.id, id))
      .returning();
    if (!section) throw new Error("Section not found");
    return section;
  }

  async deleteSection(id: string): Promise<void> {
    await getDb().delete(sections).where(eq(sections.id, id));
  }

  // Section Pages
  async getSectionPages(sectionId?: string): Promise<SectionPage[]> {
    if (sectionId) {
      return getDb().select().from(sectionPages).where(eq(sectionPages.sectionId, sectionId));
    }
    return getDb().select().from(sectionPages);
  }

  async getSectionPage(id: string): Promise<SectionPage | undefined> {
    const [page] = await getDb().select().from(sectionPages).where(eq(sectionPages.id, id));
    return page;
  }

  async createSectionPage(insertPage: InsertSectionPage): Promise<SectionPage> {
    const [page] = await getDb().insert(sectionPages).values({
      ...insertPage,
      images: (insertPage.images || []) as any,
      audioSegments: (insertPage.audioSegments || []) as any,
      soundButtons: (insertPage.soundButtons || []) as any,
    }).returning();
    return page;
  }

  async updateSectionPage(id: string, updates: Partial<SectionPage>): Promise<SectionPage> {
    const [page] = await getDb()
      .update(sectionPages)
      .set(updates)
      .where(eq(sectionPages.id, id))
      .returning();
    if (!page) throw new Error("Section page not found");
    return page;
  }

  async deleteSectionPage(id: string): Promise<void> {
    await getDb().delete(sectionPages).where(eq(sectionPages.id, id));
  }

  // Characters
  async getCharacters(): Promise<Character[]> {
    return getDb().select().from(characters);
  }

  async getCharacter(id: string): Promise<Character | undefined> {
    const [character] = await getDb().select().from(characters).where(eq(characters.id, id));
    return character;
  }

  async createCharacter(insertCharacter: InsertCharacter): Promise<Character> {
    const [character] = await getDb().insert(characters).values(insertCharacter).returning();
    return character;
  }

  async updateCharacter(id: string, updates: Partial<Character>): Promise<Character> {
    const [character] = await getDb()
      .update(characters)
      .set(updates)
      .where(eq(characters.id, id))
      .returning();
    if (!character) throw new Error("Character not found");
    return character;
  }

  async deleteCharacter(id: string): Promise<void> {
    await getDb().delete(characters).where(eq(characters.id, id));
  }

  // Sound Effects
  async getSoundEffects(): Promise<SoundEffect[]> {
    return getDb().select().from(soundEffects);
  }

  async getSoundEffect(id: string): Promise<SoundEffect | undefined> {
    const [effect] = await getDb().select().from(soundEffects).where(eq(soundEffects.id, id));
    return effect;
  }

  async createSoundEffect(insertSoundEffect: InsertSoundEffect): Promise<SoundEffect> {
    const [effect] = await getDb().insert(soundEffects).values(insertSoundEffect).returning();
    return effect;
  }

  async deleteSoundEffect(id: string): Promise<void> {
    await getDb().delete(soundEffects).where(eq(soundEffects.id, id));
  }

  // Reading Progress
  async getReadingProgress(bookId: string): Promise<ReadingProgress | undefined> {
    const [progress] = await getDb()
      .select()
      .from(readingProgress)
      .where(eq(readingProgress.bookId, bookId));
    return progress;
  }

  async upsertReadingProgress(
    insertProgress: InsertReadingProgress
  ): Promise<ReadingProgress> {
    const existing = await this.getReadingProgress(insertProgress.bookId);

    if (existing) {
      const [updated] = await getDb()
        .update(readingProgress)
        .set(insertProgress)
        .where(eq(readingProgress.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await getDb().insert(readingProgress).values(insertProgress).returning();
      return created;
    }
  }

  // Legacy Pages (for backward compatibility)
  async getPages(bookId?: string): Promise<Page[]> {
    if (bookId) {
      return getDb().select().from(pages).where(eq(pages.bookId, bookId));
    }
    return getDb().select().from(pages);
  }

  async getPage(id: string): Promise<Page | undefined> {
    const [page] = await getDb().select().from(pages).where(eq(pages.id, id));
    return page;
  }

  async createPage(insertPage: InsertPage): Promise<Page> {
    const [page] = await getDb().insert(pages).values({
      ...insertPage,
      images: (insertPage.images || []) as any,
      audioSegments: (insertPage.audioSegments || []) as any,
      soundButtons: (insertPage.soundButtons || []) as any,
    }).returning();
    return page;
  }

  async updatePage(id: string, updates: Partial<Page>): Promise<Page> {
    const [page] = await getDb()
      .update(pages)
      .set(updates)
      .where(eq(pages.id, id))
      .returning();
    if (!page) throw new Error("Page not found");
    return page;
  }

  async deletePage(id: string): Promise<void> {
    await getDb().delete(pages).where(eq(pages.id, id));
  }

  // Book Ratings
  async getBookRatings(bookId: string): Promise<BookRating[]> {
    return getDb().select().from(bookRatings).where(eq(bookRatings.bookId, bookId));
  }

  async getUserBookRating(bookId: string, userId: string): Promise<BookRating | undefined> {
    const [rating] = await getDb()
      .select()
      .from(bookRatings)
      .where(and(eq(bookRatings.bookId, bookId), eq(bookRatings.userId, userId)));
    return rating;
  }

  async upsertBookRating(insertRating: InsertBookRating): Promise<BookRating> {
    const existing = await this.getUserBookRating(insertRating.bookId, insertRating.userId);

    if (existing) {
      const [updated] = await getDb()
        .update(bookRatings)
        .set({ rating: insertRating.rating })
        .where(eq(bookRatings.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await getDb().insert(bookRatings).values(insertRating).returning();
      return created;
    }
  }

  async getBookAverageRating(bookId: string): Promise<number> {
    const result = await getDb()
      .select({ average: avg(bookRatings.rating) })
      .from(bookRatings)
      .where(eq(bookRatings.bookId, bookId));
    return result[0]?.average ? Number(result[0].average) : 0;
  }

  // Book Comments
  async getBookComments(bookId: string): Promise<(BookComment & { username?: string })[]> {
    const results = await getDb()
      .select({
        id: bookComments.id,
        bookId: bookComments.bookId,
        userId: bookComments.userId,
        comment: bookComments.comment,
        createdAt: bookComments.createdAt,
        username: users.email,
      })
      .from(bookComments)
      .leftJoin(users, eq(bookComments.userId, users.id))
      .where(eq(bookComments.bookId, bookId))
      .orderBy(bookComments.createdAt);
    
    return results.map(r => ({
      ...r,
      username: r.username || undefined,
    }));
  }

  async createBookComment(insertComment: InsertBookComment): Promise<BookComment> {
    const [comment] = await getDb().insert(bookComments).values(insertComment).returning();
    return comment;
  }

  async deleteBookComment(id: string): Promise<void> {
    await getDb().delete(bookComments).where(eq(bookComments.id, id));
  }
}

export const storage = new PgStorage();
