import {
  type Book,
  type InsertBook,
  type Character,
  type InsertCharacter,
  type SoundEffect,
  type InsertSoundEffect,
  type Page,
  type InsertPage,
  type ReadingProgress,
  type InsertReadingProgress,
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Books
  getBooks(): Promise<Book[]>;
  getBook(id: string): Promise<Book | undefined>;
  createBook(book: InsertBook): Promise<Book>;
  updateBook(id: string, book: Partial<Book>): Promise<Book>;
  deleteBook(id: string): Promise<void>;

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

  // Pages
  getPages(bookId?: string): Promise<Page[]>;
  getPage(id: string): Promise<Page | undefined>;
  createPage(page: InsertPage): Promise<Page>;
  updatePage(id: string, page: Partial<Page>): Promise<Page>;
  deletePage(id: string): Promise<void>;

  // Reading Progress
  getReadingProgress(bookId: string): Promise<ReadingProgress | undefined>;
  upsertReadingProgress(progress: InsertReadingProgress): Promise<ReadingProgress>;
}

export class MemStorage implements IStorage {
  private books: Map<string, Book>;
  private characters: Map<string, Character>;
  private soundEffects: Map<string, SoundEffect>;
  private pages: Map<string, Page>;
  private readingProgress: Map<string, ReadingProgress>;

  constructor() {
    this.books = new Map();
    this.characters = new Map();
    this.soundEffects = new Map();
    this.pages = new Map();
    this.readingProgress = new Map();

    // Initialize default characters
    const defaultCharacters = [
      { name: "Narrator", voiceFileUrl: null },
      { name: "Howl", voiceFileUrl: null },
      { name: "Growl", voiceFileUrl: null },
      { name: "Yowl", voiceFileUrl: null },
      { name: "Momma", voiceFileUrl: null },
      { name: "Pappa", voiceFileUrl: null },
      { name: "Grandma Luna", voiceFileUrl: null },
      { name: "Grandpa Fang", voiceFileUrl: null },
    ];

    defaultCharacters.forEach((char) => {
      const id = randomUUID();
      this.characters.set(id, { id, ...char });
    });
  }

  // Books
  async getBooks(): Promise<Book[]> {
    return Array.from(this.books.values());
  }

  async getBook(id: string): Promise<Book | undefined> {
    return this.books.get(id);
  }

  async createBook(insertBook: InsertBook): Promise<Book> {
    const id = randomUUID();
    const book: Book = { ...insertBook, id };
    this.books.set(id, book);
    return book;
  }

  async updateBook(id: string, updates: Partial<Book>): Promise<Book> {
    const book = this.books.get(id);
    if (!book) throw new Error("Book not found");
    const updated = { ...book, ...updates };
    this.books.set(id, updated);
    return updated;
  }

  async deleteBook(id: string): Promise<void> {
    this.books.delete(id);
  }

  // Characters
  async getCharacters(): Promise<Character[]> {
    return Array.from(this.characters.values());
  }

  async getCharacter(id: string): Promise<Character | undefined> {
    return this.characters.get(id);
  }

  async createCharacter(insertCharacter: InsertCharacter): Promise<Character> {
    const id = randomUUID();
    const character: Character = {
      id,
      name: insertCharacter.name,
      voiceFileUrl: insertCharacter.voiceFileUrl ?? null,
    };
    this.characters.set(id, character);
    return character;
  }

  async updateCharacter(id: string, updates: Partial<Character>): Promise<Character> {
    const character = this.characters.get(id);
    if (!character) throw new Error("Character not found");
    const updated = { ...character, ...updates };
    this.characters.set(id, updated);
    return updated;
  }

  async deleteCharacter(id: string): Promise<void> {
    this.characters.delete(id);
  }

  // Sound Effects
  async getSoundEffects(): Promise<SoundEffect[]> {
    return Array.from(this.soundEffects.values());
  }

  async getSoundEffect(id: string): Promise<SoundEffect | undefined> {
    return this.soundEffects.get(id);
  }

  async createSoundEffect(insertSoundEffect: InsertSoundEffect): Promise<SoundEffect> {
    const id = randomUUID();
    const soundEffect: SoundEffect = { ...insertSoundEffect, id };
    this.soundEffects.set(id, soundEffect);
    return soundEffect;
  }

  async deleteSoundEffect(id: string): Promise<void> {
    this.soundEffects.delete(id);
  }

  // Pages
  async getPages(bookId?: string): Promise<Page[]> {
    const allPages = Array.from(this.pages.values());
    if (bookId) {
      return allPages.filter((p) => p.bookId === bookId);
    }
    return allPages;
  }

  async getPage(id: string): Promise<Page | undefined> {
    return this.pages.get(id);
  }

  async createPage(insertPage: InsertPage): Promise<Page> {
    const id = randomUUID();
    const page: Page = {
      id,
      bookId: insertPage.bookId,
      pageNumber: insertPage.pageNumber,
      content: insertPage.content,
      imageUrl: insertPage.imageUrl ?? null,
      images: (insertPage.images ? [...insertPage.images] : null) as any,
      audioSegments: (insertPage.audioSegments ? [...insertPage.audioSegments] : null) as any,
      soundButtons: (insertPage.soundButtons ? [...insertPage.soundButtons] : null) as any,
    };
    this.pages.set(id, page);
    return page;
  }

  async updatePage(id: string, updates: Partial<Page>): Promise<Page> {
    const page = this.pages.get(id);
    if (!page) throw new Error("Page not found");
    const updated = { ...page, ...updates };
    this.pages.set(id, updated);
    return updated;
  }

  async deletePage(id: string): Promise<void> {
    this.pages.delete(id);
  }

  // Reading Progress
  async getReadingProgress(bookId: string): Promise<ReadingProgress | undefined> {
    return Array.from(this.readingProgress.values()).find((p) => p.bookId === bookId);
  }

  async upsertReadingProgress(
    insertProgress: InsertReadingProgress
  ): Promise<ReadingProgress> {
    const existing = Array.from(this.readingProgress.values()).find(
      (p) => p.bookId === insertProgress.bookId
    );

    if (existing) {
      const updated = { ...existing, ...insertProgress };
      this.readingProgress.set(existing.id, updated);
      return updated;
    } else {
      const id = randomUUID();
      const progress: ReadingProgress = {
        id,
        bookId: insertProgress.bookId,
        currentPage: insertProgress.currentPage ?? 0,
      };
      this.readingProgress.set(id, progress);
      return progress;
    }
  }
}

export const storage = new MemStorage();
