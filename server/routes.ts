import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import multer from "multer";
import path from "path";
import { z } from "zod";
import {
  insertBookSchema,
  insertCharacterSchema,
  insertSoundEffectSchema,
  insertPageSchema,
  insertReadingProgressSchema,
} from "@shared/schema";

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, "uploads/");
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, uniqueSuffix + path.extname(file.originalname));
    },
  }),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Serve uploaded files
  app.use("/uploads", (req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    next();
  });

  // Books
  app.get("/api/books", async (req, res) => {
    try {
      const books = await storage.getBooks();
      res.json(books);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch books" });
    }
  });

  app.get("/api/books/:id", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      res.json(book);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch book" });
    }
  });

  app.post("/api/books", upload.single("cover"), async (req, res) => {
    try {
      const bookData = {
        title: req.body.title,
        section: req.body.section,
        coverImageUrl: req.file ? `/uploads/${req.file.filename}` : "",
      };

      const validatedData = insertBookSchema.parse(bookData);
      const book = await storage.createBook(validatedData);
      res.json(book);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create book" });
    }
  });

  app.patch("/api/books/:id", upload.single("cover"), async (req, res) => {
    try {
      const updates: any = {};
      if (req.body.title) {
        updates.title = req.body.title;
      }
      if (req.body.section) {
        updates.section = req.body.section;
      }
      if (req.file) {
        updates.coverImageUrl = `/uploads/${req.file.filename}`;
      }

      const book = await storage.updateBook(req.params.id, updates);
      res.json(book);
    } catch (error) {
      res.status(500).json({ error: "Failed to update book" });
    }
  });

  app.delete("/api/books/:id", async (req, res) => {
    try {
      await storage.deleteBook(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete book" });
    }
  });

  // Characters
  app.get("/api/characters", async (req, res) => {
    try {
      const characters = await storage.getCharacters();
      res.json(characters);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch characters" });
    }
  });

  app.get("/api/characters/:id", async (req, res) => {
    try {
      const character = await storage.getCharacter(req.params.id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }
      res.json(character);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch character" });
    }
  });

  app.post("/api/characters", upload.single("voice"), async (req, res) => {
    try {
      const characterData = {
        name: req.body.name,
        voiceFileUrl: req.file ? `/uploads/${req.file.filename}` : null,
      };

      const validatedData = insertCharacterSchema.parse(characterData);
      const character = await storage.createCharacter(validatedData);
      res.json(character);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create character" });
    }
  });

  app.patch("/api/characters/:id", upload.single("voice"), async (req, res) => {
    try {
      const updates: any = { name: req.body.name };
      if (req.file) {
        updates.voiceFileUrl = `/uploads/${req.file.filename}`;
      }

      const character = await storage.updateCharacter(req.params.id, updates);
      res.json(character);
    } catch (error) {
      res.status(500).json({ error: "Failed to update character" });
    }
  });

  app.delete("/api/characters/:id", async (req, res) => {
    try {
      await storage.deleteCharacter(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete character" });
    }
  });

  // Sound Effects
  app.get("/api/sound-effects", async (req, res) => {
    try {
      const soundEffects = await storage.getSoundEffects();
      res.json(soundEffects);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sound effects" });
    }
  });

  app.post("/api/sound-effects", upload.single("sound"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Sound file is required" });
      }

      const soundData = {
        name: req.body.name,
        fileUrl: `/uploads/${req.file.filename}`,
      };

      const validatedData = insertSoundEffectSchema.parse(soundData);
      const soundEffect = await storage.createSoundEffect(validatedData);
      res.json(soundEffect);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create sound effect" });
    }
  });

  app.delete("/api/sound-effects/:id", async (req, res) => {
    try {
      await storage.deleteSoundEffect(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete sound effect" });
    }
  });

  // Pages
  app.get("/api/books/:bookId/pages", async (req, res) => {
    try {
      const pages = await storage.getPages(req.params.bookId);
      res.json(pages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch pages" });
    }
  });

  app.get("/api/pages/:id", async (req, res) => {
    try {
      const page = await storage.getPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      res.json(page);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch page" });
    }
  });

  app.post("/api/pages", upload.array("images", 10), async (req, res) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      const images = files ? files.map((file, index) => ({
        url: `/uploads/${file.filename}`,
        order: index
      })) : [];

      const pageData = {
        bookId: req.body.bookId,
        pageNumber: parseInt(req.body.pageNumber),
        content: req.body.content,
        imageUrl: images.length > 0 ? images[0].url : null,
        images,
        audioSegments: req.body.audioSegments
          ? JSON.parse(req.body.audioSegments)
          : [],
        soundButtons: req.body.soundButtons ? JSON.parse(req.body.soundButtons) : [],
      };

      const validatedData = insertPageSchema.parse(pageData);
      const page = await storage.createPage(validatedData);
      res.json(page);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create page" });
    }
  });

  app.patch("/api/pages/:id", upload.array("images", 10), async (req, res) => {
    try {
      const updates: any = {
        pageNumber: req.body.pageNumber
          ? parseInt(req.body.pageNumber)
          : undefined,
        content: req.body.content,
      };

      const files = req.files as Express.Multer.File[] | undefined;
      if (files && files.length > 0) {
        const images = files.map((file, index) => ({
          url: `/uploads/${file.filename}`,
          order: index
        }));
        updates.images = images;
        updates.imageUrl = images[0].url;
      } else if (req.body.images) {
        updates.images = JSON.parse(req.body.images);
      }

      if (req.body.audioSegments) {
        updates.audioSegments = JSON.parse(req.body.audioSegments);
      }

      if (req.body.soundButtons) {
        updates.soundButtons = JSON.parse(req.body.soundButtons);
      }

      const page = await storage.updatePage(req.params.id, updates);
      res.json(page);
    } catch (error) {
      res.status(500).json({ error: "Failed to update page" });
    }
  });

  app.delete("/api/pages/:id", async (req, res) => {
    try {
      await storage.deletePage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete page" });
    }
  });

  // Reading Progress
  app.get("/api/reading-progress/:bookId", async (req, res) => {
    try {
      const progress = await storage.getReadingProgress(req.params.bookId);
      res.json(progress || { bookId: req.params.bookId, currentPage: 1 });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch reading progress" });
    }
  });

  app.post("/api/reading-progress", async (req, res) => {
    try {
      const validatedData = insertReadingProgressSchema.parse(req.body);
      const progress = await storage.upsertReadingProgress(validatedData);
      res.json(progress);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to save reading progress" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
