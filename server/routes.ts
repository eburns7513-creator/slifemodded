import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import passport from "./passport";
import { storage } from "./storage";
import { getDb } from "../db";
import multer from "multer";
import path from "path";
import fs from "fs";
import { z } from "zod";
import bcrypt from "bcryptjs";
import type { AuthRequest } from "./types";
import PDFDocument from "pdfkit";
import Epub from "epub-gen-memory";
import FormData from "form-data";
import { sql, and, eq, gte, lt, inArray } from "drizzle-orm";
import AdmZip from "adm-zip";
import { GoogleGenAI, Type } from "@google/genai";
import {
  users,
  insertBookSchema,
  insertSectionSchema,
  insertSectionPageSchema,
  insertCharacterSchema,
  insertSoundEffectSchema,
  insertPageSchema,
  insertReadingProgressSchema,
  insertUserSchema,
  insertBookRatingSchema,
  insertBookCommentSchema,
  insertFavoriteSchema,
  insertSavedReportSchema,
  insertRewardStoreItemSchema,
  rewardsPurchases,
  bookReadEvents,
  bookCartEvents,
  cartItems,
  orderItems,
  orders,
  messageParticipants,
  messageReadStatus,
  messages,
  insertScheduledMeetingSchema,
  petManagement,
  petItems,
  petSkills,
  petActivities,
  petAccessories,
  petItemAssociation,
  petSkillAssociation,
  petActivityAssociation,
  petAppliedItems,
  petAccessoryAssociation,
  childPoints,
  insertPetAccessorySchema,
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

// Authentication middleware
async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  const user = await storage.getUser(req.session.userId);
  if (!user) {
    return res.status(401).json({ error: "User not found" });
  }
  
  req.user = user;
  next();
}

// Admin middleware
async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}

// API Usage Logging Helper
async function logApiUsage(integration: string, requestSize: number, responseSize: number) {
  try {
    const { apiUsage } = await import("@shared/schema");
    await getDb().insert(apiUsage).values({
      integration,
      callCount: 1,
      requestSize,
      responseSize,
    });
  } catch (error) {
    console.error(`Failed to log API usage for ${integration}:`, error);
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Serve uploaded files
  app.use("/uploads", (req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    next();
  });

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, userType, preferredLanguage } = insertUserSchema.parse(req.body);
      
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }
      
      const user = await storage.createUser({ 
        email, 
        password, 
        isAdmin: false, 
        userType: userType || "Reader",
        preferredLanguage: preferredLanguage || "en"
      });
      req.session.userId = user.id;
      
      res.json({ 
        id: user.id, 
        email: user.email, 
        isAdmin: user.isAdmin,
        userType: user.userType,
        bookCreatorEnabled: user.bookCreatorEnabled,
        parentUserId: user.parentUserId,
        firstName: user.firstName,
        lastName: user.lastName,
        pseudonym: user.pseudonym,
        copyrightInfo: user.copyrightInfo,
        preferredLanguage: user.preferredLanguage
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to register" });
    }
  });

  // Register with invitation code (creates child account)
  app.post("/api/auth/register-with-invite", async (req, res) => {
    try {
      const { inviteCode, password, preferredLanguage } = req.body;
      
      if (!inviteCode || !password) {
        return res.status(400).json({ error: "Invite code and password are required" });
      }

      // Verify invitation exists and is valid
      const invitation = await storage.getInvitationByCode(inviteCode);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      if (invitation.status !== "pending") {
        return res.status(400).json({ error: "Invitation has already been used or revoked" });
      }

      if (new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Check if email is already registered
      const existingUser = await storage.getUserByEmail(invitation.email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      // Create child user account
      const user = await storage.createUser({ 
        email: invitation.email, 
        password, 
        isAdmin: false, 
        userType: "Reader", // Child accounts are always readers
        preferredLanguage: preferredLanguage || "en",
        parentUserId: invitation.parentUserId, // Link to parent account
        bookCreatorEnabled: false, // Parent can enable this later
      });

      // Mark invitation as accepted
      await storage.updateInvitationStatus(invitation.id, "accepted");

      // Don't auto-login - let the frontend handle login
      res.json({ 
        success: true,
        message: "Child account created successfully"
      });
    } catch (error) {
      console.error("Registration with invite failed:", error);
      res.status(500).json({ error: "Failed to register with invitation" });
    }
  });

  // Store for temporary login tokens (for parent selection flow)
  const tempLoginTokens = new Map<string, { userId: string; expires: Date }>();

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      if (!user.password) {
        return res.status(401).json({ error: "Please use Google login for this account" });
      }
      
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      // Check if child has both family and classroom accounts
      if (user.parentUserId && user.classroomAccountId) {
        // Get parent info for display
        const familyParent = await storage.getUser(user.parentUserId);
        const classroomParent = await storage.getUser(user.classroomAccountId);
        
        // Generate temporary token for parent selection
        const tempToken = crypto.randomUUID();
        tempLoginTokens.set(tempToken, { 
          userId: user.id, 
          expires: new Date(Date.now() + 5 * 60 * 1000) // 5 minutes
        });
        
        return res.json({
          requiresParentSelection: true,
          parentOptions: [
            { id: user.parentUserId, type: "family", email: familyParent?.email || "Family Account" },
            { id: user.classroomAccountId, type: "classroom", email: classroomParent?.email || "Classroom Account" }
          ],
          tempToken
        });
      }
      
      req.session.userId = user.id;
      
      res.json({ 
        id: user.id, 
        email: user.email, 
        isAdmin: user.isAdmin,
        userType: user.userType,
        bookCreatorEnabled: user.bookCreatorEnabled,
        purchasesEnabled: user.purchasesEnabled,
        selectedPetId: user.selectedPetId,
        selectedPetName: user.selectedPetName,
        parentUserId: user.parentUserId,
        classroomAccountId: user.classroomAccountId,
        activeParentContext: user.activeParentContext,
        firstName: user.firstName,
        lastName: user.lastName,
        pseudonym: user.pseudonym,
        copyrightInfo: user.copyrightInfo,
        preferredLanguage: user.preferredLanguage
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to login" });
    }
  });

  // Select parent context after login (for children with both family and classroom accounts)
  app.post("/api/auth/select-parent-context", async (req, res) => {
    try {
      const { tempToken, parentType } = req.body;
      
      if (!tempToken || !parentType) {
        return res.status(400).json({ error: "Missing tempToken or parentType" });
      }
      
      const tokenData = tempLoginTokens.get(tempToken);
      if (!tokenData) {
        return res.status(401).json({ error: "Invalid or expired token" });
      }
      
      if (tokenData.expires < new Date()) {
        tempLoginTokens.delete(tempToken);
        return res.status(401).json({ error: "Token expired" });
      }
      
      // Update user's active parent context
      await storage.updateUserActiveParentContext(tokenData.userId, parentType);
      
      // Clean up token
      tempLoginTokens.delete(tempToken);
      
      // Log the user in
      req.session.userId = tokenData.userId;
      
      const user = await storage.getUser(tokenData.userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      res.json({ 
        id: user.id, 
        email: user.email, 
        isAdmin: user.isAdmin,
        userType: user.userType,
        bookCreatorEnabled: user.bookCreatorEnabled,
        purchasesEnabled: user.purchasesEnabled,
        selectedPetId: user.selectedPetId,
        selectedPetName: user.selectedPetName,
        parentUserId: user.parentUserId,
        classroomAccountId: user.classroomAccountId,
        activeParentContext: parentType,
        firstName: user.firstName,
        lastName: user.lastName,
        pseudonym: user.pseudonym,
        copyrightInfo: user.copyrightInfo,
        preferredLanguage: user.preferredLanguage
      });
    } catch (error) {
      console.error("Select parent context error:", error);
      res.status(500).json({ error: "Failed to select parent context" });
    }
  });

  // Switch parent context for logged-in child user
  app.post("/api/auth/switch-parent-context", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const { parentType } = req.body;
      if (!parentType || !["family", "classroom"].includes(parentType)) {
        return res.status(400).json({ error: "Invalid parentType" });
      }
      
      // Verify user has both parent types
      const user = await storage.getUser(req.user.id);
      if (!user || !user.parentUserId || !user.classroomAccountId) {
        return res.status(400).json({ error: "User does not have both parent types" });
      }
      
      // Update active parent context
      await storage.updateUserActiveParentContext(req.user.id, parentType);
      
      res.json({ 
        id: user.id, 
        email: user.email, 
        isAdmin: user.isAdmin,
        userType: user.userType,
        bookCreatorEnabled: user.bookCreatorEnabled,
        purchasesEnabled: user.purchasesEnabled,
        selectedPetId: user.selectedPetId,
        selectedPetName: user.selectedPetName,
        parentUserId: user.parentUserId,
        classroomAccountId: user.classroomAccountId,
        activeParentContext: parentType,
        firstName: user.firstName,
        lastName: user.lastName,
        pseudonym: user.pseudonym,
        copyrightInfo: user.copyrightInfo,
        preferredLanguage: user.preferredLanguage
      });
    } catch (error) {
      console.error("Switch parent context error:", error);
      res.status(500).json({ error: "Failed to switch parent context" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        console.error("Logout error:", err);
      }
      req.session.destroy((err) => {
        if (err) {
          return res.status(500).json({ error: "Failed to logout" });
        }
        res.json({ success: true });
      });
    });
  });

  // Google OAuth routes
  app.get("/api/auth/google", passport.authenticate("google", { scope: ["profile", "email"] }));

  app.get(
    "/api/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/login" }),
    (req, res) => {
      // Set session userId from the authenticated user
      if (req.user) {
        const user = req.user as any;
        req.session.userId = user.id;
        req.session.save((err) => {
          if (err) {
            console.error("Session save error:", err);
          }
          res.redirect("/");
        });
      } else {
        res.redirect("/login");
      }
    }
  );

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }
    
    res.json({ 
      id: user.id, 
      email: user.email, 
      isAdmin: user.isAdmin,
      userType: user.userType,
      bookCreatorEnabled: user.bookCreatorEnabled,
      purchasesEnabled: user.purchasesEnabled,
      selectedPetId: user.selectedPetId,
      selectedPetName: user.selectedPetName,
      parentUserId: user.parentUserId,
      classroomAccountId: user.classroomAccountId,
      activeParentContext: user.activeParentContext,
      firstName: user.firstName,
      lastName: user.lastName,
      pseudonym: user.pseudonym,
      copyrightInfo: user.copyrightInfo,
      preferredLanguage: user.preferredLanguage
    });
  });

  app.post("/api/user/pet", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { petId, petName } = req.body;
      if (!petId) {
        return res.status(400).json({ error: "Pet ID is required" });
      }

      const userId = req.user!.id;
      
      // Map pet IDs to pet types
      const petTypeMap: Record<string, string> = {
        leminha: "porcupine",
        momo: "monkey",
        bunbun: "bunny",
        oliver: "owl"
      };
      const petType = petTypeMap[petId] || petId;

      // Update user's selected pet
      await getDb().update(users)
        .set({ 
          selectedPetId: petId,
          selectedPetName: petName || null
        })
        .where(eq(users.id, userId));

      // Check if pet management entry exists for this child
      const existingPet = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (existingPet.length > 0) {
        // Update existing pet management entry
        await getDb().update(petManagement)
          .set({
            petId,
            petName: petName || null,
            petType,
            updatedAt: new Date()
          })
          .where(eq(petManagement.childUserId, userId));
      } else {
        // Create new pet management entry
        // Hunger and happiness are 0-50 scale (50 = full)
        // Health is the combined score (hunger + happiness = max 100)
        const now = new Date();
        const [newPet] = await getDb().insert(petManagement).values({
          childUserId: userId,
          petId,
          petName: petName || null,
          petType,
          hunger: 50,
          happiness: 50,
          health: 100,
          age: 0,
          lastFedAt: now,
          lastWashedAt: now
        }).returning();

        // Give starter items: 2 Pellet Packs and 2 Pet Shampoo
        await getDb().insert(petItemAssociation).values([
          { petId: newPet.id, itemId: 'pellet-packs', quantity: 2 },
          { petId: newPet.id, itemId: 'pet-shampoo', quantity: 2 }
        ]).onConflictDoNothing();
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Failed to update pet selection:", error);
      res.status(500).json({ error: "Failed to update pet selection" });
    }
  });

  // Get pet data including inventory, skills, activities
  app.get("/api/pet/data", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      
      // Get pet management entry
      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found for this user" });
      }

      let pet = petData[0];

      // Check for stat decay based on 24-hour feeding/washing requirement
      const now = new Date();
      const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
      let needsUpdate = false;
      const updateData: Record<string, any> = {};

      // Calculate hunger decay (not fed in 24 hours = -10 per 24-hour period)
      if (pet.lastFedAt) {
        const hoursSinceLastFed = (now.getTime() - new Date(pet.lastFedAt).getTime()) / TWENTY_FOUR_HOURS;
        const decayPeriods = Math.floor(hoursSinceLastFed);
        if (decayPeriods > 0) {
          const hungerDecay = decayPeriods * 10;
          const newHunger = Math.max(0, pet.hunger - hungerDecay);
          if (newHunger !== pet.hunger) {
            updateData.hunger = newHunger;
            updateData.lastFedAt = new Date(new Date(pet.lastFedAt).getTime() + decayPeriods * TWENTY_FOUR_HOURS);
            needsUpdate = true;
          }
        }
      }

      // Calculate happiness decay (not washed in 24 hours = -10 per 24-hour period)
      if (pet.lastWashedAt) {
        const hoursSinceLastWashed = (now.getTime() - new Date(pet.lastWashedAt).getTime()) / TWENTY_FOUR_HOURS;
        const decayPeriods = Math.floor(hoursSinceLastWashed);
        if (decayPeriods > 0) {
          const happinessDecay = decayPeriods * 10;
          const newHappiness = Math.max(0, pet.happiness - happinessDecay);
          if (newHappiness !== pet.happiness) {
            updateData.happiness = newHappiness;
            updateData.lastWashedAt = new Date(new Date(pet.lastWashedAt).getTime() + decayPeriods * TWENTY_FOUR_HOURS);
            needsUpdate = true;
          }
        }
      }

      // Calculate entertainment decay (not walked in 24 hours = -5 per 24-hour period)
      if (pet.lastWalkedAt) {
        const hoursSinceLastWalked = (now.getTime() - new Date(pet.lastWalkedAt).getTime()) / TWENTY_FOUR_HOURS;
        const decayPeriods = Math.floor(hoursSinceLastWalked);
        if (decayPeriods > 0) {
          const entertainmentDecay = decayPeriods * 5;
          const newEntertainment = Math.max(0, pet.entertainment - entertainmentDecay);
          if (newEntertainment !== pet.entertainment) {
            updateData.entertainment = newEntertainment;
            updateData.lastWalkedAt = new Date(new Date(pet.lastWalkedAt).getTime() + decayPeriods * TWENTY_FOUR_HOURS);
            needsUpdate = true;
          }
        }
      }

      // Apply decay updates if needed
      if (needsUpdate) {
        updateData.updatedAt = now;
        await getDb().update(petManagement)
          .set(updateData)
          .where(eq(petManagement.id, pet.id));
        
        // Refetch updated pet data
        const updatedPetData = await getDb().select()
          .from(petManagement)
          .where(eq(petManagement.id, pet.id))
          .limit(1);
        pet = updatedPetData[0];
      }

      // Get pet's item inventory
      const inventory = await getDb().select({
        id: petItemAssociation.id,
        itemId: petItemAssociation.itemId,
        quantity: petItemAssociation.quantity,
        acquiredAt: petItemAssociation.acquiredAt,
        name: petItems.name,
        description: petItems.description,
        imageUrl: petItems.imageUrl,
        cost: petItems.cost,
        itemType: petItems.itemType,
        effectType: petItems.effectType,
        effectValue: petItems.effectValue,
      })
        .from(petItemAssociation)
        .innerJoin(petItems, eq(petItemAssociation.itemId, petItems.id))
        .where(eq(petItemAssociation.petId, pet.id));

      // Get pet's skills
      const skills = await getDb().select({
        id: petSkillAssociation.id,
        skillId: petSkillAssociation.skillId,
        proficiency: petSkillAssociation.proficiency,
        learnedAt: petSkillAssociation.learnedAt,
        name: petSkills.name,
        description: petSkills.description,
        imageUrl: petSkills.imageUrl,
        petLevelRequired: petSkills.petLevelRequired,
      })
        .from(petSkillAssociation)
        .innerJoin(petSkills, eq(petSkillAssociation.skillId, petSkills.id))
        .where(eq(petSkillAssociation.petId, pet.id));

      // Get pet's activity history
      const activities = await getDb().select({
        id: petActivityAssociation.id,
        activityId: petActivityAssociation.activityId,
        timesCompleted: petActivityAssociation.timesCompleted,
        dateApplied: petActivityAssociation.dateApplied,
        name: petActivities.name,
        description: petActivities.description,
        imageUrl: petActivities.imageUrl,
        activityType: petActivities.activityType,
      })
        .from(petActivityAssociation)
        .innerJoin(petActivities, eq(petActivityAssociation.activityId, petActivities.id))
        .where(eq(petActivityAssociation.petId, pet.id));

      res.json({
        pet,
        inventory,
        skills,
        activities
      });
    } catch (error) {
      console.error("Failed to fetch pet data:", error);
      res.status(500).json({ error: "Failed to fetch pet data" });
    }
  });

  // Get available items for purchase
  app.get("/api/pet/items", async (req, res) => {
    try {
      const items = await getDb().select().from(petItems);
      res.json(items);
    } catch (error) {
      console.error("Failed to fetch pet items:", error);
      res.status(500).json({ error: "Failed to fetch pet items" });
    }
  });

  // Get pet store items (all items + accessories for store display)
  app.get("/api/pet/store", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;

      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        console.log(`No pet found for user ${userId}`);
        return res.status(404).json({ error: "No pet found" });
      }

      const pet = petData[0];

      const items = await getDb().select().from(petItems);
      const accessories = await getDb().select().from(petAccessories);

      const ownedItems = await getDb().select({
        itemId: petItemAssociation.itemId,
        quantity: petItemAssociation.quantity,
      })
        .from(petItemAssociation)
        .where(eq(petItemAssociation.petId, pet.id));

      const ownedAccessories = await getDb().select({
        accessoryId: petAccessoryAssociation.accessoryId,
      })
        .from(petAccessoryAssociation)
        .where(eq(petAccessoryAssociation.petId, pet.id));

      const points = await getDb().select()
        .from(childPoints)
        .where(eq(childPoints.childUserId, userId))
        .limit(1);

      console.log(`Pet store - items: ${items.length}, accessories: ${accessories.length}, owned items: ${ownedItems.length}, points: ${points[0]?.totalPoints || 0}`);

      res.json({
        items,
        accessories,
        ownedItems: ownedItems.map(i => ({ itemId: i.itemId, quantity: i.quantity })),
        ownedAccessories: ownedAccessories.map(a => a.accessoryId),
        points: points[0]?.totalPoints || 0,
      });
    } catch (error) {
      console.error("Failed to fetch pet store:", error);
      res.status(500).json({ error: "Failed to fetch pet store" });
    }
  });

  // Purchase a pet item (Food/Spa - consumable)
  app.post("/api/pet/store/purchase-item", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { itemId } = req.body;

      if (!itemId) {
        return res.status(400).json({ error: "Item ID is required" });
      }

      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found" });
      }

      const pet = petData[0];

      const item = await getDb().select()
        .from(petItems)
        .where(eq(petItems.id, itemId))
        .limit(1);

      if (item.length === 0) {
        return res.status(404).json({ error: "Item not found" });
      }

      const cost = item[0].cost;

      const points = await getDb().select()
        .from(childPoints)
        .where(eq(childPoints.childUserId, userId))
        .limit(1);

      const currentPoints = points[0]?.totalPoints || 0;

      if (currentPoints < cost) {
        return res.status(400).json({ error: "Not enough points" });
      }

      await storage.updateChildPoints(userId, -cost);

      const existing = await getDb().select()
        .from(petItemAssociation)
        .where(and(
          eq(petItemAssociation.petId, pet.id),
          eq(petItemAssociation.itemId, itemId)
        ))
        .limit(1);

      if (existing.length > 0) {
        await getDb().update(petItemAssociation)
          .set({ quantity: existing[0].quantity + 1 })
          .where(eq(petItemAssociation.id, existing[0].id));
      } else {
        await getDb().insert(petItemAssociation).values({
          petId: pet.id,
          itemId: itemId,
          quantity: 1,
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Failed to purchase item:", error);
      res.status(500).json({ error: "Failed to purchase item" });
    }
  });

  // Purchase a pet accessory (Play/Style - one-time purchase)
  app.post("/api/pet/store/purchase-accessory", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { accessoryId } = req.body;

      if (!accessoryId) {
        return res.status(400).json({ error: "Accessory ID is required" });
      }

      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found" });
      }

      const pet = petData[0];

      const accessory = await getDb().select()
        .from(petAccessories)
        .where(eq(petAccessories.id, accessoryId))
        .limit(1);

      if (accessory.length === 0) {
        return res.status(404).json({ error: "Accessory not found" });
      }

      const alreadyOwned = await getDb().select()
        .from(petAccessoryAssociation)
        .where(and(
          eq(petAccessoryAssociation.petId, pet.id),
          eq(petAccessoryAssociation.accessoryId, accessoryId)
        ))
        .limit(1);

      if (alreadyOwned.length > 0) {
        return res.status(400).json({ error: "Already owned" });
      }

      const cost = accessory[0].cost;

      const points = await getDb().select()
        .from(childPoints)
        .where(eq(childPoints.childUserId, userId))
        .limit(1);

      const currentPoints = points[0]?.totalPoints || 0;

      if (currentPoints < cost) {
        return res.status(400).json({ error: "Not enough points" });
      }

      await storage.updateChildPoints(userId, -cost);

      await getDb().insert(petAccessoryAssociation).values({
        petId: pet.id,
        accessoryId: accessoryId,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Failed to purchase accessory:", error);
      res.status(500).json({ error: "Failed to purchase accessory" });
    }
  });

  // Pin item endpoint
  app.post("/api/pet/pin-item", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { id, type, isPinned } = req.body;

      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found" });
      }

      const pet = petData[0];
      let pinnedItems = (pet.pinnedItems as string[]) || [];

      if (isPinned) {
        if (pinnedItems.length >= 5) {
          return res.status(400).json({ error: "You can only pin up to 5 items" });
        }
        if (!pinnedItems.includes(id)) {
          pinnedItems.push(id);
        }
      } else {
        pinnedItems = pinnedItems.filter(item => item !== id);
      }

      await getDb().update(petManagement)
        .set({ 
          pinnedItems,
          updatedAt: new Date() 
        })
        .where(eq(petManagement.id, pet.id));

      res.json({ success: true, pinnedItems });
    } catch (error) {
      console.error("Failed to pin item:", error);
      res.status(500).json({ error: "Failed to pin item" });
    }
  });

  // Test route to adjust pet stats
  app.patch("/api/pet/stats", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { stat, amount } = req.body;

      if (!['hunger', 'happiness', 'entertainment'].includes(stat)) {
        return res.status(400).json({ error: "Invalid stat" });
      }

      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found" });
      }

      const pet = petData[0];
      const currentValue = pet[stat as 'hunger' | 'happiness'];
      const newValue = Math.min(50, Math.max(0, currentValue + amount));

      await getDb().update(petManagement)
        .set({ [stat]: newValue, updatedAt: new Date() })
        .where(eq(petManagement.id, pet.id));

      res.json({ success: true, newValue });
    } catch (error) {
      console.error("Failed to adjust pet stat:", error);
      res.status(500).json({ error: "Failed to adjust pet stat" });
    }
  });

  // Walk pet endpoint
  app.post("/api/pet/walk", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;

      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found" });
      }

      const pet = petData[0];
      const newEntertainment = Math.min(50, pet.entertainment + 5);

      await getDb().update(petManagement)
        .set({ 
          entertainment: newEntertainment, 
          lastWalkedAt: new Date(),
          updatedAt: new Date() 
        })
        .where(eq(petManagement.id, pet.id));

      res.json({ success: true, entertainment: newEntertainment });
    } catch (error) {
      console.error("Failed to walk pet:", error);
      res.status(500).json({ error: "Failed to walk pet" });
    }
  });

  // Get available skills
  app.get("/api/pet/skills", async (req, res) => {
    try {
      const skills = await getDb().select().from(petSkills);
      res.json(skills);
    } catch (error) {
      console.error("Failed to fetch pet skills:", error);
      res.status(500).json({ error: "Failed to fetch pet skills" });
    }
  });

  // Get available activities
  app.get("/api/pet/activities", async (req, res) => {
    try {
      const activities = await getDb().select().from(petActivities);
      res.json(activities);
    } catch (error) {
      console.error("Failed to fetch pet activities:", error);
      res.status(500).json({ error: "Failed to fetch pet activities" });
    }
  });

  // Get available accessories
  app.get("/api/pet/accessories", async (req, res) => {
    try {
      const accessories = await getDb().select().from(petAccessories);
      res.json(accessories);
    } catch (error) {
      console.error("Failed to fetch pet accessories:", error);
      res.status(500).json({ error: "Failed to fetch pet accessories" });
    }
  });

  // Apply an item from inventory (reduces count)
  app.post("/api/pet/apply-item", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { itemId } = req.body;
      if (!itemId) {
        return res.status(400).json({ error: "Item ID is required" });
      }

      const userId = req.user!.id;

      // Get pet management entry
      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found for this user" });
      }

      const pet = petData[0];

      // Check if pet has this item in inventory
      const inventoryItem = await getDb().select()
        .from(petItemAssociation)
        .where(and(
          eq(petItemAssociation.petId, pet.id),
          eq(petItemAssociation.itemId, itemId)
        ))
        .limit(1);

      if (inventoryItem.length === 0 || inventoryItem[0].quantity <= 0) {
        return res.status(400).json({ error: "Item not in inventory or out of stock" });
      }

      // Get item details for effect application
      const item = await getDb().select()
        .from(petItems)
        .where(eq(petItems.id, itemId))
        .limit(1);

      if (item.length === 0) {
        return res.status(404).json({ error: "Item not found" });
      }

      const itemDetails = item[0];

      // Reduce item count in inventory
      const newQuantity = inventoryItem[0].quantity - 1;
      if (newQuantity <= 0) {
        // Remove the association if quantity becomes 0
        await getDb().delete(petItemAssociation)
          .where(eq(petItemAssociation.id, inventoryItem[0].id));
      } else {
        // Update quantity
        await getDb().update(petItemAssociation)
          .set({ quantity: newQuantity })
          .where(eq(petItemAssociation.id, inventoryItem[0].id));
      }

      // Record the item application
      await getDb().insert(petAppliedItems).values({
        petId: pet.id,
        itemId
      });

      // Apply item effect to pet stats (max 50 for hunger/happiness)
      const now = new Date();
      const updateData: Record<string, any> = { updatedAt: now };
      
      if (itemDetails.effectType && itemDetails.effectValue) {
        const maxValue = itemDetails.effectType === 'health' ? 100 : 50;
        const currentValue = pet[itemDetails.effectType as keyof typeof pet] as number || 0;
        const newValue = Math.min(maxValue, currentValue + itemDetails.effectValue);
        updateData[itemDetails.effectType] = newValue;
        
        // Update last fed/washed time based on item type
        if (itemDetails.itemType === 'Food') {
          updateData.lastFedAt = now;
        } else if (itemDetails.itemType === 'Washing') {
          updateData.lastWashedAt = now;
        }
      }

      await getDb().update(petManagement)
        .set(updateData)
        .where(eq(petManagement.id, pet.id));

      res.json({ success: true, remainingQuantity: newQuantity, appliedEffect: itemDetails.effectType });
    } catch (error) {
      console.error("Failed to apply item:", error);
      res.status(500).json({ error: "Failed to apply item" });
    }
  });

  // Perform an activity
  app.post("/api/pet/perform-activity", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { activityId } = req.body;
      if (!activityId) {
        return res.status(400).json({ error: "Activity ID is required" });
      }

      const userId = req.user!.id;

      // Get pet management entry
      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found for this user" });
      }

      const pet = petData[0];

      // Check if activity exists
      const activity = await getDb().select()
        .from(petActivities)
        .where(eq(petActivities.id, activityId))
        .limit(1);

      if (activity.length === 0) {
        return res.status(404).json({ error: "Activity not found" });
      }

      // Check if pet has existing activity association
      const existingAssoc = await getDb().select()
        .from(petActivityAssociation)
        .where(and(
          eq(petActivityAssociation.petId, pet.id),
          eq(petActivityAssociation.activityId, activityId)
        ))
        .limit(1);

      if (existingAssoc.length > 0) {
        // Update times completed
        await getDb().update(petActivityAssociation)
          .set({
            timesCompleted: existingAssoc[0].timesCompleted + 1,
            dateApplied: new Date()
          })
          .where(eq(petActivityAssociation.id, existingAssoc[0].id));
      } else {
        // Create new activity association
        await getDb().insert(petActivityAssociation).values({
          petId: pet.id,
          activityId,
          timesCompleted: 1
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Failed to perform activity:", error);
      res.status(500).json({ error: "Failed to perform activity" });
    }
  });

  // Add item to pet inventory (for purchases/rewards)
  app.post("/api/pet/add-item", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { itemId, quantity = 1 } = req.body;
      if (!itemId) {
        return res.status(400).json({ error: "Item ID is required" });
      }

      const userId = req.user!.id;

      // Get pet management entry
      const petData = await getDb().select()
        .from(petManagement)
        .where(eq(petManagement.childUserId, userId))
        .limit(1);

      if (petData.length === 0) {
        return res.status(404).json({ error: "No pet found for this user" });
      }

      const pet = petData[0];

      // Check if item exists
      const item = await getDb().select()
        .from(petItems)
        .where(eq(petItems.id, itemId))
        .limit(1);

      if (item.length === 0) {
        return res.status(404).json({ error: "Item not found" });
      }

      // Check if pet already has this item
      const existingItem = await getDb().select()
        .from(petItemAssociation)
        .where(and(
          eq(petItemAssociation.petId, pet.id),
          eq(petItemAssociation.itemId, itemId)
        ))
        .limit(1);

      if (existingItem.length > 0) {
        // Update quantity
        await getDb().update(petItemAssociation)
          .set({ quantity: existingItem[0].quantity + quantity })
          .where(eq(petItemAssociation.id, existingItem[0].id));
      } else {
        // Create new item association
        await getDb().insert(petItemAssociation).values({
          petId: pet.id,
          itemId,
          quantity
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Failed to add item:", error);
      res.status(500).json({ error: "Failed to add item" });
    }
  });

  // Admin endpoint to manage pet accessories
  app.post("/api/admin/pet-accessories", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const { name, description, imageUrl, accessoryType, cost } = req.body;

      // Validate input
      if (!name || !accessoryType || typeof cost !== 'number') {
        return res.status(400).json({ error: "Missing required fields: name, accessoryType, cost" });
      }

      // Check if accessory already exists
      const existing = await getDb().select()
        .from(petAccessories)
        .where(eq(petAccessories.name, name))
        .limit(1);

      if (existing.length > 0) {
        // Update existing
        await getDb().update(petAccessories)
          .set({
            description: description || existing[0].description,
            imageUrl: imageUrl || existing[0].imageUrl,
            accessoryType,
            cost,
          })
          .where(eq(petAccessories.id, existing[0].id));
        return res.json({ success: true, id: existing[0].id, message: "Accessory updated" });
      }

      // Insert new accessory
      const result = await getDb().insert(petAccessories).values({
        name,
        description: description || null,
        imageUrl: imageUrl || null,
        accessoryType,
        cost,
      }).returning();

      res.json({ success: true, id: result[0].id, message: "Accessory created" });
    } catch (error) {
      console.error("Failed to manage accessory:", error);
      res.status(500).json({ error: "Failed to manage accessory" });
    }
  });

  app.patch("/api/auth/profile", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    try {
      const { firstName, lastName, pseudonym, copyrightInfo, preferredLanguage } = req.body;
      const updatedUser = await storage.updateUserProfile(req.session.userId, {
        firstName,
        lastName,
        pseudonym,
        copyrightInfo,
        preferredLanguage
      });

      if (!updatedUser) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({
        id: updatedUser.id,
        email: updatedUser.email,
        isAdmin: updatedUser.isAdmin,
        userType: updatedUser.userType,
        bookCreatorEnabled: updatedUser.bookCreatorEnabled,
        parentUserId: updatedUser.parentUserId,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        pseudonym: updatedUser.pseudonym,
        copyrightInfo: updatedUser.copyrightInfo,
        preferredLanguage: updatedUser.preferredLanguage
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Translation proxy to avoid CORS issues
  app.post("/api/translate", async (req, res) => {
    try {
      const { text, sourceLanguage, targetLanguage } = req.body;
      
      if (!text || !sourceLanguage || !targetLanguage) {
        return res.status(400).json({ error: "Missing required parameters" });
      }
      
      const encodedText = encodeURIComponent(text);
      const url = `https://ftapi.pythonanywhere.com/translate?sl=${sourceLanguage}&dl=${targetLanguage}&text=${encodedText}`;
      
      console.log(`[Translation] Requesting: ${url}`);
      
      const requestSize = Buffer.byteLength(text, 'utf8');
      const response = await fetch(url);
      const responseText = await response.text();
      const responseSize = Buffer.byteLength(responseText, 'utf8');
      
      console.log(`[Translation] Response status: ${response.status}`);
      console.log(`[Translation] Response body: ${responseText.substring(0, 200)}...`);
      
      // Log API usage
      await logApiUsage("Translation", requestSize, responseSize);
      
      if (!response.ok) {
        console.error("Translation API error:", responseText);
        return res.status(response.status).json({ error: `Translation API error: ${responseText}` });
      }
      
      try {
        const data = JSON.parse(responseText);
        
        if (data['destination-text']) {
          console.log(`[Translation] Success: "${text}" -> "${data['destination-text']}"`);
          
          // Extract audio URL if available
          const audioUrl = data['pronunciation']?.['destination-text-audio'] || null;
          if (audioUrl) {
            console.log(`[Translation] Audio URL: ${audioUrl}`);
          }
          
          return res.json({ 
            translatedText: data['destination-text'],
            audioUrl: audioUrl
          });
        }
        
        console.error("[Translation] No destination-text in response:", data);
        return res.status(500).json({ error: "No translation result" });
      } catch (parseError) {
        console.error("[Translation] JSON parse error:", parseError);
        console.error("[Translation] Response was:", responseText);
        return res.status(500).json({ error: "Invalid response from translation API" });
      }
    } catch (error) {
      console.error("Translation error:", error);
      res.status(500).json({ error: "Translation failed" });
    }
  });

  // Merriam-Webster Dictionary API Proxy (for usage tracking)
  app.get("/api/dictionary/:word", async (req, res) => {
    try {
      const { word } = req.params;
      const apiKey = process.env.MERRIAM_WEBSTER_API_KEY || '8608f14c-2165-4ef4-8e21-860f32106274';
      const apiUrl = `https://www.dictionaryapi.com/api/v3/references/collegiate/json/${encodeURIComponent(word)}?key=${apiKey}`;
      
      const requestSize = Buffer.byteLength(word, 'utf8');
      const response = await fetch(apiUrl);
      
      if (!response.ok) {
        return res.status(response.status).json({ error: "Dictionary API request failed" });
      }
      
      const data = await response.json();
      const responseSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
      
      // Log API usage
      await logApiUsage("Merriam-Webster", requestSize, responseSize);
      
      res.json(data);
    } catch (error) {
      console.error("Dictionary API error:", error);
      res.status(500).json({ error: "Failed to fetch word definition" });
    }
  });

  // Regenerate font images for a page
  app.post("/api/pages/:pageId/regenerate-font-images", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { pageId } = req.params;
      const { dyslexicFont } = req.body;
      
      // In a real implementation, this would trigger image regeneration with the new font
      // For now, we'll simulate success. This endpoint is called when the user toggles the font.
      console.log(`[Dyslexia] Regenerating images for page ${pageId}, dyslexicFont: ${dyslexicFont}`);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Font image regeneration error:", error);
      res.status(500).json({ error: "Failed to regenerate font images" });
    }
  });

  // Scheduled meetings routes
  app.get("/api/meetings/scheduled", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const meetings = await storage.getScheduledMeetings(req.user!.id);
      res.json(meetings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch scheduled meetings" });
    }
  });

  // Background job for meeting reminders (simplified for this context)
  const processReminders = async () => {
    try {
      const allMeetings = await storage.getAllScheduledMeetings();
      const now = new Date();
      
      for (const meeting of allMeetings) {
        if (meeting.status !== 'scheduled') continue;
        
        const startTime = new Date(meeting.startTime);
        const timeDiffHours = (startTime.getTime() - now.getTime()) / (1000 * 60 * 60);
        
        // Morning of reminder (12 am on meeting day)
        const meetingDay = new Date(startTime);
        meetingDay.setHours(0, 0, 0, 0);
        const isSameDay = now.getFullYear() === meetingDay.getFullYear() && 
                         now.getMonth() === meetingDay.getMonth() && 
                         now.getDate() === meetingDay.getDate();
        
        if (isSameDay && !meeting.morningReminderSent && timeDiffHours > 0) {
          // Send notification
          for (const inviteeId of meeting.inviteeIds) {
            await storage.createNotification(
              inviteeId,
              meeting.bookId,
              "meeting_reminder",
              `Reminder: You have a video reading session for "${meeting.title}" today at ${startTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}`
            );
          }
          await storage.updateScheduledMeetingReminders(meeting.id, { morningReminderSent: true });
        }
        
        // 1 hour before reminder (Message)
        if (timeDiffHours > 0 && timeDiffHours < 1 && !meeting.oneHourReminderSent) {
          for (const inviteeId of meeting.inviteeIds) {
            let conversation = await storage.getConversationBetweenUsers(meeting.creatorId, inviteeId);
            if (!conversation) {
              conversation = await storage.createConversation([meeting.creatorId, inviteeId]);
            }
            
            await storage.sendMessage({
              conversationId: conversation.id,
              senderId: meeting.creatorId,
              content: `Reminder: Our video reading session for "${meeting.title}" starts in about an hour!`,
            });
          }
          await storage.updateScheduledMeetingReminders(meeting.id, { oneHourReminderSent: true });
        }
      }
    } catch (error) {
      console.error("Error processing reminders:", error);
    }
  };

  // Run reminders check every 15 minutes
  setInterval(processReminders, 15 * 60 * 1000);

  app.post("/api/meetings/schedule", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { startTime, ...rest } = req.body;
      
      // Manually convert startTime to Date object before Zod validation
      const meetingData = {
        ...rest,
        startTime: new Date(startTime),
        creatorId: req.user!.id,
      };

      const data = insertScheduledMeetingSchema.parse(meetingData);
      const meeting = await storage.createScheduledMeeting(data);

      // Create notifications for invitees
      if (data.inviteeIds && data.inviteeIds.length > 0) {
        for (const inviteeId of data.inviteeIds) {
          // Invite notification (Immediate)
          await storage.createNotification(
            inviteeId,
            data.bookId,
            "meeting_invite",
            `You've been invited to a video reading session for "${data.title || 'a book'}" on ${new Date(data.startTime).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} at ${new Date(data.startTime).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })}`
          );
        }
      }

      res.json(meeting);
    } catch (error) {
      console.error("Schedule meeting error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to schedule meeting" });
    }
  });

  app.post("/api/meetings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!process.env.WHEREBY_API_KEY) {
        return res.status(500).json({ message: "Whereby API key not configured" });
      }

      const endDate = new Date();
      endDate.setHours(endDate.getHours() + 2);

      const response = await fetch("https://api.whereby.dev/v1/meetings", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.WHEREBY_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          endDate: endDate.toISOString(),
          isLocked: false,
          roomMode: "normal",
          roomNamePrefix: "sl",
          roomNamePattern: "human-short",
          fields: ["hostRoomUrl", "roomUrl", "viewerRoomUrl", "roomName"]
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        console.error("Whereby API error:", errorData);
        throw new Error("Failed to create Whereby meeting");
      }

      const data = await response.json();

      // If roomName was provided in the response, upload the logo to the room theme
      if (data.roomName && fs.existsSync("public/logo.png")) {
        try {
          const roomName = data.roomName;
          const logoPath = "public/logo.png";
          const logoBuffer = fs.readFileSync(logoPath);
          
          const form = new FormData();
          form.append("image", logoBuffer, {
            filename: "logo.png",
            contentType: "image/png",
          });

          const themeResponse = await fetch(`https://api.whereby.dev/v1/rooms/${roomName}/theme/logo`, {
            method: "PUT",
            headers: {
              "Authorization": `Bearer ${process.env.WHEREBY_API_KEY}`,
              ...form.getHeaders(),
            },
            body: form.getBuffer(),
          });

          if (!themeResponse.ok) {
            const themeError = await themeResponse.text();
            console.error("Whereby theme logo upload error:", themeError);
          } else {
            console.log(`Successfully uploaded logo to Whereby room: ${roomName}`);
          }
        } catch (themeError) {
          console.error("Failed to upload logo to Whereby theme:", themeError);
        }
      }

      // Create meeting sync state for synchronized reading
      const { bookId } = req.body;
      if (bookId) {
        await storage.createMeetingSyncState({
          meetingId: data.meetingId,
          bookId,
          creatorId: req.user.id,
          currentPage: 1,
          inviteeIds: [],
          isActive: true,
        });
      }

      res.json({
        meetingId: data.meetingId,
        roomUrl: data.roomUrl,
        hostRoomUrl: data.hostRoomUrl,
        viewerRoomUrl: data.viewerRoomUrl,
        startDate: data.startDate,
        endDate: data.endDate
      });
    } catch (error: any) {
      console.error("Meeting creation error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Meeting sync state endpoints
  app.get("/api/meetings/:meetingId/sync", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { meetingId } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const syncState = await storage.getMeetingSyncState(meetingId);
      if (!syncState) {
        return res.status(404).json({ error: "Meeting sync state not found" });
      }
      
      // Verify user is creator or invitee
      const isParticipant = syncState.creatorId === userId || 
        (syncState.inviteeIds && syncState.inviteeIds.includes(userId));
      if (!isParticipant) {
        return res.status(403).json({ error: "Not a participant of this meeting" });
      }
      
      res.json(syncState);
    } catch (error) {
      console.error("Get meeting sync state error:", error);
      res.status(500).json({ error: "Failed to get meeting sync state" });
    }
  });

  app.patch("/api/meetings/:meetingId/sync/page", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { meetingId } = req.params;
      const { currentPage } = req.body;
      
      const syncState = await storage.getMeetingSyncState(meetingId);
      if (!syncState) {
        return res.status(404).json({ error: "Meeting sync state not found" });
      }
      
      // Only the creator can update the page
      if (syncState.creatorId !== req.user?.id) {
        return res.status(403).json({ error: "Only the meeting creator can change the page" });
      }
      
      const updated = await storage.updateMeetingSyncStatePage(meetingId, currentPage);
      res.json(updated);
    } catch (error) {
      console.error("Update meeting page error:", error);
      res.status(500).json({ error: "Failed to update meeting page" });
    }
  });

  app.post("/api/meetings/:meetingId/sync/join", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { meetingId } = req.params;
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const syncState = await storage.getMeetingSyncState(meetingId);
      if (!syncState) {
        return res.status(404).json({ error: "Meeting sync state not found" });
      }
      
      // Add invitee to the meeting
      const updated = await storage.addInviteeToMeeting(meetingId, userId);
      res.json(updated);
    } catch (error) {
      console.error("Join meeting sync error:", error);
      res.status(500).json({ error: "Failed to join meeting sync" });
    }
  });

  app.get("/api/meetings/potential-invitees", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      // Get children if user is parent
      const children = await storage.getChildAccounts(userId);
      // Get parent if user is child
      const user = await storage.getUser(userId);
      let parent = null;
      if (user?.parentUserId) {
        parent = await storage.getUser(user.parentUserId);
      }
      
      const invitees = [
        ...children.map(c => ({ id: c.id, email: c.email, firstName: c.firstName, lastName: c.lastName, type: 'child' })),
        ...(parent ? [{ id: parent.id, email: parent.email, firstName: parent.firstName, lastName: parent.lastName, type: 'parent' }] : [])
      ];
      
      res.json(invitees);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch potential invitees" });
    }
  });

  app.post("/api/meetings/invite", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { meetingId, roomUrl, inviteeIds, bookId } = req.body;
      const senderId = req.user!.id;
      
      const book = await storage.getBook(bookId);
      const bookTitle = book?.title || "a book";
      
      // Use the roomUrl as provided (invitees should use roomUrl, hosts use hostRoomUrl)
      const invitationLink = `${req.protocol}://${req.get('host')}/book/${bookId}?video=true&roomUrl=${encodeURIComponent(roomUrl)}&meetingId=${meetingId}`;
      const message = `I've started a video reading session for "${bookTitle}"! Join me here: ${invitationLink}`;
      
      if (!roomUrl || !inviteeIds || !Array.isArray(inviteeIds)) {
        return res.status(400).json({ error: "Missing required invitation data" });
      }

      for (const inviteeId of inviteeIds) {
        // Find existing conversation between these two users
        let conversation = await storage.getConversationBetweenUsers(senderId, inviteeId);
        if (!conversation) {
          console.log(`Creating new conversation between ${senderId} and ${inviteeId}`);
          conversation = await storage.createConversation([senderId, inviteeId]);
        }
        
        console.log(`Sending meeting invite message from ${senderId} to ${inviteeId} in conversation ${conversation.id}`);
        // Send the invitation message
        await storage.sendMessage({
          conversationId: conversation.id,
          senderId,
          content: message,
          metadata: { type: 'meeting_invite', meetingId, roomUrl, bookId }
        } as any);
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Invitation error:", error);
      res.status(500).json({ error: "Failed to send invitations" });
    }
  });

  app.delete("/api/meetings/:meetingId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { meetingId } = req.params;
      let { inviteeIds, bookTitle } = req.body;
      const senderId = req.user!.id;

      if (!process.env.WHEREBY_API_KEY) {
        throw new Error("WHEREBY_API_KEY is not configured");
      }

      // Get sync state for invitee info if not provided
      const syncState = await storage.getMeetingSyncState(meetingId);
      if (syncState && !inviteeIds) {
        inviteeIds = syncState.inviteeIds || [];
        if (!bookTitle) {
          const book = await storage.getBook(syncState.bookId);
          bookTitle = book?.title;
        }
      }

      const response = await fetch(`https://api.whereby.dev/v1/meetings/${meetingId}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${process.env.WHEREBY_API_KEY}`,
        },
      });

      if (!response.ok && response.status !== 404) {
        const error = await response.json();
        throw new Error(error.message || "Failed to delete Whereby meeting");
      }

      // Send "Meeting ended" notification to all invitees
      if (inviteeIds && Array.isArray(inviteeIds) && inviteeIds.length > 0) {
        for (const inviteeId of inviteeIds) {
          const conversation = await storage.getConversationBetweenUsers(senderId, inviteeId);
          if (conversation) {
            await storage.sendMessage({
              conversationId: conversation.id,
              senderId,
              content: `The video reading session for "${bookTitle || 'a book'}" has ended.`,
            } as any);
          }
        }
      }

      // Delete meeting sync state
      await storage.deleteMeetingSyncState(meetingId);

      res.json({ message: "Meeting deleted successfully" });
    } catch (error: any) {
      console.error("Whereby Delete Error:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Tags
  app.get("/api/tags/frequent", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const tags = await storage.getFrequentTags(limit);
      res.json(tags);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch frequent tags" });
    }
  });

  // Books
  app.get("/api/books", async (req: AuthRequest, res) => {
    try {
      const userId = req.session.userId;
      const includePublic = req.query.includePublic === "true";
      const searchQuery = req.query.search as string | undefined;
      
      // Disable caching to force fresh data
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      let books: Book[] = [];
      
      // If requesting public books with auth, show owned + public
      if (includePublic && userId) {
        books = await storage.getBooks(userId, true);
      }
      // If not requesting public books AND user is logged in, show only owned + shared + child books (for parent accounts)
      else if (userId && !includePublic) {
        try {
          // Try to get family books for parent accounts
          const childAccounts = await storage.getChildAccounts(userId);
          if (childAccounts.length > 0) {
            // User is a parent, get all family books (own + children's)
            books = await storage.getFamilyBooksForParent(userId);
          } else {
            // User has no children, just get their own books
            books = await storage.getBooks(userId, false);
          }
        } catch (familyError: any) {
          // If family logic fails (e.g., parent_user_id column missing), fall back to own books
          console.warn('Family logic error, falling back to own books:', familyError?.message || familyError);
          books = await storage.getBooks(userId, false);
        }
        
        // Get books shared with the user
        try {
          const sharedBooks = await storage.getSharesForUser(userId);
          const sharedBookIds = new Set(sharedBooks.map(share => share.bookId));
          
          // Fetch all shared books and add them to the list (avoiding duplicates)
          const ownBookIds = new Set(books.map(b => b.id));
          if (sharedBookIds.size > 0) {
            for (const bookId of sharedBookIds) {
              if (!ownBookIds.has(bookId)) {
                const sharedBook = await storage.getBook(bookId);
                if (sharedBook) {
                  books.push(sharedBook);
                }
              }
            }
          }
        } catch (shareError) {
          console.warn('Could not fetch shared books:', shareError);
        }
      } else if (!userId && includePublic) {
        // Not logged in but requesting public books (Home page unauthenticated)
        books = await storage.getBooks(undefined, true);
      } else {
        // Default: no user and not requesting public, return empty
        books = [];
      }
      
      // If search query is provided, filter books
      if (searchQuery && searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        books = books.filter(book => {
          // Search in title
          const titleMatch = book.title?.toLowerCase().includes(query);
          
          // Search in tags
          const tagsMatch = book.tags && Array.isArray(book.tags) && 
            book.tags.some(tag => tag.toLowerCase().includes(query));
          
          return titleMatch || tagsMatch;
        });
      }
      
      res.json(books);
    } catch (error) {
      console.error("Failed to fetch books:", error);
      res.status(500).json({ error: "Failed to fetch books" });
    }
  });

  // Book approval routes - must come before :id route
  app.get("/api/books/pending-approval", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const books = await storage.getPendingApprovalBooks();
      res.json(books);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch pending approval books" });
    }
  });

  app.get("/api/books/:id", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId;
      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this book" });
      }
      
      res.json(book);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch book" });
    }
  });

  app.post("/api/books", requireAuth as any, upload.array("coverImageFiles", 10), async (req: AuthRequest, res) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      
      // Parse the coverImages metadata from the request body
      let coverImagesMetadata = req.body.coverImagesMetadata ? JSON.parse(req.body.coverImagesMetadata) : [];
      
      // Create a map of uploaded files by their original filename
      const fileMap = new Map<string, Express.Multer.File>();
      if (files) {
        files.forEach(file => {
          fileMap.set(file.originalname, file);
        });
      }
      
      // Merge file URLs with metadata
      const coverImages = coverImagesMetadata.map((imgMetadata: any) => {
        // If this image has a fileName and a matching uploaded file, use the new file URL
        if (imgMetadata.fileName && fileMap.has(imgMetadata.fileName)) {
          const uploadedFile = fileMap.get(imgMetadata.fileName)!;
          return {
            ...imgMetadata,
            url: `/uploads/${uploadedFile.filename}`,
          };
        }
        
        // Reject blob URLs - they should have been uploaded
        if (imgMetadata.url && imgMetadata.url.startsWith('blob:')) {
          console.error(`Blob URL detected in new book for image with fileName: ${imgMetadata.fileName}`);
          // Try to find the file by any means
          if (imgMetadata.fileName) {
            const matchingFile = files?.find(f => 
              f.originalname === imgMetadata.fileName || 
              f.originalname.includes(imgMetadata.fileName) ||
              imgMetadata.fileName.includes(f.originalname)
            );
            if (matchingFile) {
              return {
                ...imgMetadata,
                url: `/uploads/${matchingFile.filename}`,
              };
            }
          }
          throw new Error(`Image with blob URL could not be uploaded. Please try again. FileName: ${imgMetadata.fileName}`);
        }
        
        // Otherwise keep the existing metadata (for images that weren't re-uploaded)
        return imgMetadata;
      });

      // Track uploaded images (exclude dialogue boxes by checking original filename)
      if (files) {
        for (const file of files) {
          // Skip dialogue boxes and text fields (identified by original filename prefix)
          if (!file.originalname.startsWith('dialogue-') && 
              !file.originalname.startsWith('text-') &&
              !file.originalname.startsWith('shape-')) {
            await storage.addUploadedImage({
              userId: req.user!.id,
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              uploadSource: 'cover'
            });
          }
        }
      }

      const isPublic = req.body.isPublic === "true";
      const bookData = {
        title: req.body.title,
        description: req.body.description || null,
        coverImages,
        backgroundColor: req.body.backgroundColor || null,
        authorId: req.user!.id,
        isPublic: false,
        approvalStatus: isPublic ? "pending_approval" : "draft",
        isDisabled: false,
        accessType: req.body.accessType || "unlimited",
        readLimitType: req.body.readLimitType || null,
        maxReads: req.body.maxReads ? parseInt(req.body.maxReads) : null,
        maxPages: req.body.maxPages ? parseInt(req.body.maxPages) : null,
        enablePdfExport: req.body.enablePdfExport === "true",
        pdfExportRequiresPurchase: req.body.pdfExportRequiresPurchase === "true",
        enableEbookExport: req.body.enableEbookExport === "true",
        ebookExportRequiresPurchase: req.body.ebookExportRequiresPurchase === "true",
        enableKindleExport: req.body.enableKindleExport === "true",
        kindleExportRequiresPurchase: req.body.kindleExportRequiresPurchase === "true",
        category: req.body.category && req.body.category.trim() !== "" ? req.body.category : null,
        tags: req.body.tags ? JSON.parse(req.body.tags) : [],
        bookLanguage: req.body.bookLanguage || null,
        price: req.body.price || null,
        dialogueDelay: req.body.dialogueDelay ? parseInt(req.body.dialogueDelay) : 0,
        templateId: req.body.templateId || null,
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

  app.patch("/api/books/:id", requireAuth as any, upload.array("coverImageFiles", 10), async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      // Check if user is authorized to edit:
      // 1. User is the author
      // 2. User is an admin
      // 3. User is a parent of the child author
      // 4. Book is shared with the user for editing
      let isAuthorized = book.authorId === req.user!.id || req.user!.isAdmin;
      
      if (!isAuthorized && book.authorId) {
        // Check if book author is a child of current user (parent access)
        const bookAuthor = await storage.getUser(book.authorId);
        if (bookAuthor && bookAuthor.parentUserId === req.user!.id) {
          isAuthorized = true;
        }
      }
      
      if (!isAuthorized) {
        // Check if book is shared with this user for editing
        const share = await storage.getBookShare(book.id, req.user!.id);
        if (share && share.canEdit) {
          isAuthorized = true;
        }
      }
      
      if (!isAuthorized) {
        return res.status(403).json({ error: "Not authorized to edit this book" });
      }
      
      const updates: any = {};
      if (req.body.title) {
        updates.title = req.body.title;
      }
      if (req.body.description !== undefined) {
        updates.description = req.body.description || null;
      }
      let statusChangedToPending = false;
      if (req.body.isPublic !== undefined) {
        // Only parent accounts can mark books as public
        // Child account books can only be made public by their parent
        let canTogglePublic = false;
        
        if (book.authorId) {
          const bookAuthor = await storage.getUser(book.authorId);
          
          // If book author is a child account (has parentUserId)
          if (bookAuthor && bookAuthor.parentUserId) {
            // Only the parent can toggle public status
            canTogglePublic = req.user!.id === bookAuthor.parentUserId || req.user!.isAdmin;
          } else {
            // Book author is a parent account, they can toggle their own books
            canTogglePublic = req.user!.id === book.authorId || req.user!.isAdmin;
          }
        }
        
        if (canTogglePublic) {
          const isPublicRequested = req.body.isPublic === "true";
          if (isPublicRequested && !book.isPublic && book.approvalStatus !== "pending_approval") {
            updates.isPublic = false;
            updates.approvalStatus = "pending_approval";
            statusChangedToPending = true;
          } else if (!isPublicRequested) {
            updates.isPublic = false;
            updates.approvalStatus = "draft";
          }
        }
        // Silently ignore if unauthorized to prevent errors for child accounts
      }
      if (req.body.backgroundColor !== undefined) {
        updates.backgroundColor = req.body.backgroundColor || null;
      }
      if (req.body.readLimitType !== undefined) {
        updates.readLimitType = req.body.readLimitType || null;
      }
      if (req.body.maxReads !== undefined) {
        updates.maxReads = req.body.maxReads ? parseInt(req.body.maxReads) : null;
      }
      if (req.body.maxPages !== undefined) {
        updates.maxPages = req.body.maxPages ? parseInt(req.body.maxPages) : null;
      }
      if (req.body.accessType !== undefined) {
        updates.accessType = req.body.accessType || "unlimited";
      }
      if (req.body.enablePdfExport !== undefined) {
        updates.enablePdfExport = req.body.enablePdfExport === "true";
      }
      if (req.body.pdfExportRequiresPurchase !== undefined) {
        updates.pdfExportRequiresPurchase = req.body.pdfExportRequiresPurchase === "true";
      }
      if (req.body.enableEbookExport !== undefined) {
        updates.enableEbookExport = req.body.enableEbookExport === "true";
      }
      if (req.body.ebookExportRequiresPurchase !== undefined) {
        updates.ebookExportRequiresPurchase = req.body.ebookExportRequiresPurchase === "true";
      }
      if (req.body.enableKindleExport !== undefined) {
        updates.enableKindleExport = req.body.enableKindleExport === "true";
      }
      if (req.body.kindleExportRequiresPurchase !== undefined) {
        updates.kindleExportRequiresPurchase = req.body.kindleExportRequiresPurchase === "true";
      }
      if (req.body.category !== undefined) {
        updates.category = req.body.category && req.body.category.trim() !== "" ? req.body.category : null;
      }
      if (req.body.tags !== undefined) {
        updates.tags = req.body.tags ? JSON.parse(req.body.tags) : [];
      }
      if (req.body.bookLanguage !== undefined) {
        updates.bookLanguage = req.body.bookLanguage || null;
      }
      if (req.body.price !== undefined) {
        updates.price = req.body.price || null;
      }
      if (req.body.dialogueDelay !== undefined) {
        updates.dialogueDelay = req.body.dialogueDelay ? parseInt(req.body.dialogueDelay) : 0;
      }
      if (req.body.availableToChildren !== undefined) {
        // Only book authors who are not child accounts can toggle availableToChildren
        if (book.authorId === req.user!.id && !req.user!.parentUserId) {
          updates.availableToChildren = req.body.availableToChildren === "true";
        }
        // Silently ignore if unauthorized to prevent errors for child accounts
      }
      
      // Handle image updates: merge existing images with new uploads
      const files = req.files as Express.Multer.File[] | undefined;
      const coverImagesMetadata = req.body.coverImagesMetadata ? JSON.parse(req.body.coverImagesMetadata) : [];
      
      // DEBUG: Log what we received
      console.log('=== PATCH /api/books/:id DEBUG ===');
      console.log('Files uploaded:', files?.length || 0);
      if (files) {
        files.forEach((f, idx) => {
          console.log(`  File ${idx}: originalname="${f.originalname}", filename="${f.filename}"`);
        });
      }
      console.log('Metadata count:', coverImagesMetadata.length);
      coverImagesMetadata.forEach((m: any, idx: number) => {
        console.log(`  Metadata ${idx}: fileName="${m.fileName}", url="${m.url?.substring(0, 50)}..."`);
      });
      
      // Create a map of uploaded files by their original filename
      const fileMap = new Map<string, Express.Multer.File>();
      if (files) {
        files.forEach(file => {
          fileMap.set(file.originalname, file);
        });
        
        // Track uploaded images (exclude dialogue boxes, text fields, and shapes by checking original filename)
        for (const file of files) {
          if (!file.originalname.startsWith('dialogue-') && 
              !file.originalname.startsWith('text-') &&
              !file.originalname.startsWith('shape-')) {
            await storage.addUploadedImage({
              userId: req.user!.id,
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              uploadSource: 'cover'
            });
          }
        }
      }
      
      // Merge file URLs with metadata, preserving all properties
      if (coverImagesMetadata.length > 0) {
        updates.coverImages = coverImagesMetadata.map((imgMetadata: any) => {
          // Helper function to normalize filename for comparison (handle encoding issues)
          const normalizeFilename = (name: string) => {
            // Remove special characters and convert to lowercase for comparison
            return name.replace(/[^\w\s.-]/g, '').toLowerCase().trim();
          };
          
          // If this image has a fileName and a matching uploaded file, use the new file URL
          if (imgMetadata.fileName && fileMap.has(imgMetadata.fileName)) {
            const uploadedFile = fileMap.get(imgMetadata.fileName)!;
            console.log(`Exact match found for: ${imgMetadata.fileName}`);
            return {
              ...imgMetadata,
              url: `/uploads/${uploadedFile.filename}`,
            };
          }
          
          // Reject blob URLs - they should have been uploaded
          if (imgMetadata.url && imgMetadata.url.startsWith('blob:')) {
            console.log(`Blob URL detected for image with fileName: ${imgMetadata.fileName}`);
            // Try to find the file by normalizing filenames (handles encoding issues)
            if (imgMetadata.fileName && files) {
              const normalizedMetadataName = normalizeFilename(imgMetadata.fileName);
              console.log(`  Normalized metadata name: "${normalizedMetadataName}"`);
              
              const matchingFile = files.find(f => {
                const normalizedUploadName = normalizeFilename(f.originalname);
                console.log(`  Comparing with uploaded file: "${normalizedUploadName}"`);
                // Check if normalized names match
                return normalizedUploadName === normalizedMetadataName;
              });
              
              if (matchingFile) {
                console.log(`  Match found! Using: /uploads/${matchingFile.filename}`);
                return {
                  ...imgMetadata,
                  url: `/uploads/${matchingFile.filename}`,
                };
              }
            }
            throw new Error(`Image with blob URL could not be uploaded. Please try again. FileName: ${imgMetadata.fileName}`);
          }
          
          // If the URL is already a persisted URL (starts with /uploads/ or http), keep it
          if (imgMetadata.url && (imgMetadata.url.startsWith('/uploads/') || imgMetadata.url.startsWith('http'))) {
            return imgMetadata;
          }
          
          // Otherwise keep the existing metadata (for images that weren't re-uploaded)
          return imgMetadata;
        });
      }

      const updatedBook = await storage.updateBook(req.params.id, updates);
      
      if (statusChangedToPending && book.authorId) {
        await storage.createNotification(
          book.authorId,
          book.id,
          "book_submitted",
          `Your book "${book.title}" has been submitted for approval.`
        );
      }
      
      res.json(updatedBook);
    } catch (error) {
      res.status(500).json({ error: "Failed to update book" });
    }
  });

  app.delete("/api/books/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      // Check if user is authorized to delete:
      // 1. User is the author
      // 2. User is an admin
      // 3. User is a parent of the child author
      let isAuthorized = book.authorId === req.user!.id || req.user!.isAdmin;
      
      if (!isAuthorized && book.authorId) {
        // Check if book author is a child of current user (parent access)
        const bookAuthor = await storage.getUser(book.authorId);
        if (bookAuthor && bookAuthor.parentUserId === req.user!.id) {
          isAuthorized = true;
        }
      }
      
      if (!isAuthorized) {
        return res.status(403).json({ error: "Not authorized to delete this book" });
      }
      
      await storage.deleteBook(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete book" });
    }
  });

  app.patch("/api/books/:id/disable", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const book = await storage.updateBook(req.params.id, { isDisabled: true });
      res.json(book);
    } catch (error) {
      res.status(500).json({ error: "Failed to disable book" });
    }
  });

  app.post("/api/books/:id/approve", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const approvedBook = await storage.approveBook(req.params.id);
      
      if (book.authorId) {
        await storage.createNotification(
          book.authorId,
          book.id,
          "book_approved",
          `Your book "${book.title}" has been approved and is now public.`
        );
      }
      
      res.json(approvedBook);
    } catch (error) {
      res.status(500).json({ error: "Failed to approve book" });
    }
  });

  app.post("/api/books/:id/reject", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const { rejectionReason } = req.body;
      if (!rejectionReason) {
        return res.status(400).json({ error: "Rejection reason is required" });
      }

      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const rejectedBook = await storage.rejectBook(req.params.id, rejectionReason);
      
      if (book.authorId) {
        await storage.createNotification(
          book.authorId,
          book.id,
          "book_rejected",
          `Your book "${book.title}" was rejected. Reason: ${rejectionReason}`
        );
      }
      
      res.json(rejectedBook);
    } catch (error) {
      res.status(500).json({ error: "Failed to reject book" });
    }
  });

  // Family book access routes
  app.get("/api/books/family/accessible", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const user = req.user!;
      let books: Book[] = [];
      
      // If user has a parent (is a child account), get books available to children
      if (user.parentUserId) {
        books = await storage.getBooksAvailableToChild(user.id);
      } else {
        // If user is a parent, get all family books (parent + children's books)
        books = await storage.getFamilyBooksForParent(user.id);
      }
      
      res.json(books);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch family books" });
    }
  });

  // Get sibling accounts (child accounts with same parent)
  app.get("/api/siblings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      
      if (!user?.parentUserId) {
        // User is not a child account, no siblings
        return res.json([]);
      }
      
      // Get all children of this user's parent
      const siblings = await storage.getChildAccounts(user.parentUserId);
      
      // Filter out self
      const otherSiblings = siblings
        .filter(sibling => sibling.id !== userId)
        .map(sibling => ({
          id: sibling.id,
          email: sibling.email,
          firstName: sibling.firstName,
          lastName: sibling.lastName,
        }));
      
      res.json(otherSiblings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch siblings" });
    }
  });

  // Book sharing routes
  app.post("/api/books/:id/share", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { childUserId } = req.body;
      if (!childUserId) {
        return res.status(400).json({ error: "Child user ID is required" });
      }
      
      // Prevent users from sharing with themselves
      if (childUserId === req.user!.id) {
        return res.status(400).json({ error: "Cannot share book with yourself" });
      }
      
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      // Verify user is authorized to share this book:
      // Only the book author, admin, or parent of the book author can share
      if (!book.authorId) {
        return res.status(400).json({ error: "Book has no author" });
      }
      
      let canShare = false;
      
      // Check 1: User is the book author
      if (book.authorId === req.user!.id) {
        canShare = true;
      }
      
      // Check 2: User is an admin
      if (req.user!.isAdmin) {
        canShare = true;
      }
      
      // Check 3: User is the parent of the book author
      if (!canShare) {
        const bookAuthor = await storage.getUser(book.authorId);
        if (bookAuthor && bookAuthor.parentUserId === req.user!.id) {
          canShare = true;
        }
      }
      
      if (!canShare) {
        return res.status(403).json({ error: "Not authorized to share this book" });
      }
      
      // Verify target user exists
      const targetUser = await storage.getUser(childUserId);
      if (!targetUser) {
        return res.status(404).json({ error: "Target user not found" });
      }
      
      // Verify target is either current user's child or sibling (shares same parent)
      const isMyChild = targetUser.parentUserId === req.user!.id;
      const isSibling = req.user!.parentUserId && targetUser.parentUserId === req.user!.parentUserId;
      
      if (!isMyChild && !isSibling) {
        return res.status(403).json({ error: "Can only share with child accounts or siblings" });
      }
      
      // Check if already shared
      const existingShare = await storage.getBookShare(book.id, childUserId);
      if (existingShare) {
        return res.status(400).json({ error: "Book is already shared with this user" });
      }
      
      const share = await storage.createBookShare({
        bookId: book.id,
        childUserId,
        sharedByUserId: req.user!.id,
        canEdit: true,
      });
      
      res.json(share);
    } catch (error) {
      res.status(500).json({ error: "Failed to share book" });
    }
  });

  app.delete("/api/books/:id/share/:childUserId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      // Verify user is authorized to revoke share:
      // 1. User is the one who shared it
      // 2. User is the book author
      // 3. User is an admin
      const share = await storage.getBookShare(req.params.id, req.params.childUserId);
      if (!share) {
        return res.status(404).json({ error: "Share not found" });
      }
      
      const canRevoke = 
        share.sharedByUserId === req.user!.id ||
        book.authorId === req.user!.id ||
        req.user!.isAdmin;
      
      if (!canRevoke) {
        return res.status(403).json({ error: "Not authorized to revoke this share" });
      }
      
      await storage.revokeBookShare(req.params.id, req.params.childUserId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to revoke book share" });
    }
  });

  app.get("/api/books/:id/shares", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.params.id);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      // Only author or admin can view shares
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to view shares" });
      }
      
      const shares = await storage.getBookShares(req.params.id);
      
      // Include user details for each share
      const sharesWithUsers = await Promise.all(
        shares.map(async (share) => {
          const childUser = await storage.getUser(share.childUserId);
          const sharedByUser = await storage.getUser(share.sharedByUserId);
          return {
            ...share,
            childUser: childUser ? {
              id: childUser.id,
              email: childUser.email,
              firstName: childUser.firstName,
              lastName: childUser.lastName,
            } : null,
            sharedByUser: sharedByUser ? {
              id: sharedByUser.id,
              email: sharedByUser.email,
              firstName: sharedByUser.firstName,
              lastName: sharedByUser.lastName,
            } : null,
          };
        })
      );
      
      res.json(sharesWithUsers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch book shares" });
    }
  });

  // Sections
  app.get("/api/books/:bookId/sections", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId;
      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this book's sections" });
      }
      
      const sections = await storage.getSections(req.params.bookId);
      res.json(sections);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sections" });
    }
  });

  app.get("/api/sections/:id", async (req, res) => {
    try {
      const section = await storage.getSection(req.params.id);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId;
      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this section" });
      }
      
      res.json(section);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch section" });
    }
  });

  app.post("/api/sections", requireAuth as any, upload.array("imageFiles", 10), async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.body.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to add sections to this book" });
      }
      
      const files = req.files as Express.Multer.File[] | undefined;
      const imagesMetadata = req.body.imagesMetadata ? JSON.parse(req.body.imagesMetadata) : [];
      
      const fileMap = new Map<string, Express.Multer.File>();
      if (files) {
        files.forEach(file => {
          fileMap.set(file.originalname, file);
        });
      }
      
      const images = imagesMetadata.map((imgMetadata: any) => {
        if (imgMetadata.fileName && fileMap.has(imgMetadata.fileName)) {
          const uploadedFile = fileMap.get(imgMetadata.fileName)!;
          return {
            ...imgMetadata,
            url: `/uploads/${uploadedFile.filename}`,
          };
        }
        
        if (imgMetadata.url && imgMetadata.url.startsWith('blob:')) {
          console.error(`Blob URL detected for section image with fileName: ${imgMetadata.fileName}`);
          if (imgMetadata.fileName) {
            const matchingFile = files?.find(f => 
              f.originalname === imgMetadata.fileName || 
              f.originalname.includes(imgMetadata.fileName) ||
              imgMetadata.fileName.includes(f.originalname)
            );
            if (matchingFile) {
              return {
                ...imgMetadata,
                url: `/uploads/${matchingFile.filename}`,
              };
            }
          }
          throw new Error(`Section image with blob URL could not be uploaded. FileName: ${imgMetadata.fileName}`);
        }
        
        return imgMetadata;
      });

      // Track uploaded images (exclude dialogue boxes by checking original filename)
      if (files) {
        for (const file of files) {
          // Skip dialogue boxes (identified by original filename prefix)
          if (!file.originalname.startsWith('dialogue-')) {
            await storage.addUploadedImage({
              userId: req.user!.id,
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              uploadSource: 'section'
            });
          }
        }
      }

      const sectionData = {
        bookId: req.body.bookId,
        title: req.body.title,
        order: parseInt(req.body.order),
        images,
        displaySectionPage: req.body.displaySectionPage === 'true',
        backgroundColor: req.body.backgroundColor || null,
      };

      const validatedData = insertSectionSchema.parse(sectionData);
      const section = await storage.createSection(validatedData);
      res.json(section);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create section" });
    }
  });

  app.patch("/api/sections/:id", requireAuth as any, upload.array("imageFiles", 10), async (req: AuthRequest, res) => {
    try {
      const section = await storage.getSection(req.params.id);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to edit this section" });
      }
      
      const updates: any = {};
      if (req.body.title) {
        updates.title = req.body.title;
      }
      if (req.body.order) {
        updates.order = parseInt(req.body.order);
      }
      if (req.body.displaySectionPage !== undefined) {
        updates.displaySectionPage = req.body.displaySectionPage === 'true';
      }
      if (req.body.backgroundColor !== undefined) {
        updates.backgroundColor = req.body.backgroundColor || null;
      }

      // Handle image updates: merge existing images with new uploads
      const files = req.files as Express.Multer.File[] | undefined;
      const imagesMetadata = req.body.imagesMetadata ? JSON.parse(req.body.imagesMetadata) : [];
      
      // Separate existing images (real URLs) from placeholders (blob URLs)
      const existingImages = imagesMetadata.filter((img: any) => !img.url?.startsWith('blob:'));
      const blobImages = imagesMetadata.filter((img: any) => img.url?.startsWith('blob:'));
      
      if (files && files.length > 0) {
        // Track uploaded images (exclude dialogue boxes by checking original filename)
        for (const file of files) {
          // Skip dialogue boxes (identified by original filename prefix)
          if (!file.originalname.startsWith('dialogue-') && 
              !file.originalname.startsWith('text-') &&
              !file.originalname.startsWith('shape-')) {
            await storage.addUploadedImage({
              userId: req.user!.id,
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              uploadSource: 'section'
            });
          }
        }
        
        // Map uploaded files to replace blob URLs
        const newImages = files.map((file, index) => {
          const blobImg = blobImages[index] || {};
          return {
            url: `/uploads/${file.filename}`,
            order: blobImg.order || (existingImages.length + index),
            ...blobImg  // Preserve any other metadata
          };
        });
        updates.images = [...existingImages, ...newImages];
      } else if (req.body.imagesMetadata) {
        // Only update ordering/removal of existing images (filter out blob URLs)
        updates.images = existingImages;
      }

      const updatedSection = await storage.updateSection(req.params.id, updates);
      res.json(updatedSection);
    } catch (error) {
      res.status(500).json({ error: "Failed to update section" });
    }
  });

  app.delete("/api/sections/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const section = await storage.getSection(req.params.id);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to delete this section" });
      }
      
      await storage.deleteSection(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete section" });
    }
  });

  // Section Pages
  app.get("/api/sections/:sectionId/pages", async (req, res) => {
    try {
      const section = await storage.getSection(req.params.sectionId);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId;
      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this section's pages" });
      }
      
      const pages = await storage.getSectionPages(req.params.sectionId);
      res.json(pages);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch section pages" });
    }
  });

  app.get("/api/section-pages/:id", async (req, res) => {
    try {
      const page = await storage.getSectionPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Section page not found" });
      }
      
      const section = await storage.getSection(page.sectionId);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId;
      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this page" });
      }
      
      res.json(page);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch section page" });
    }
  });

  app.post("/api/section-pages", requireAuth as any, upload.array("imageFiles", 10), async (req: AuthRequest, res) => {
    try {
      const section = await storage.getSection(req.body.sectionId);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to add pages to this section" });
      }
      
      // Parse images metadata sent from frontend
      const imagesMetadata = req.body.imagesMetadata ? JSON.parse(req.body.imagesMetadata) : [];
      const files = req.files as Express.Multer.File[] | undefined;
      
      // Separate existing images (real URLs) from placeholders (blob URLs)
      const existingImages = imagesMetadata.filter((img: any) => !img.url.startsWith('blob:'));
      const blobImages = imagesMetadata.filter((img: any) => img.url.startsWith('blob:'));
      
      // Create new image objects with uploaded file URLs and ALL metadata from blob images
      const newImages = files ? files.map((file, index) => {
        const blobImg = blobImages[index] || {};
        return {
          url: `/uploads/${file.filename}`,
          order: blobImg.order || (existingImages.length + index),
          x: blobImg.x,
          y: blobImg.y,
          scale: blobImg.scale,
          rotate: blobImg.rotate,
          // Preserve dialogue box metadata
          isDialogueBox: blobImg.isDialogueBox,
          isTextField: blobImg.isTextField,
          isShape: blobImg.isShape,
          textContent: blobImg.textContent,
          dialogueText: blobImg.dialogueText,
          characterId: blobImg.characterId,
          voiceFileUrl: blobImg.voiceFileUrl,
          useNarration: blobImg.useNarration,
          voiceSourceType: blobImg.voiceSourceType,
          speechifyVoiceId: blobImg.speechifyVoiceId,
          borderColor: blobImg.borderColor,
          backgroundColor: blobImg.backgroundColor,
          fontFamily: blobImg.fontFamily,
          fontColor: blobImg.fontColor,
          fontSize: blobImg.fontSize,
          hideOrderNumber: blobImg.hideOrderNumber,
          delay: blobImg.delay,
          dialogueId: blobImg.dialogueId,
          layerType: blobImg.layerType,
          textPadding: blobImg.textPadding,
          dialogueBoxOrderNumber: blobImg.dialogueBoxOrderNumber,
          width: blobImg.width,
          height: blobImg.height,
        };
      }) : [];
      
      // Track uploaded images (exclude dialogue boxes by checking metadata and original filename)
      if (files) {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const blobImg = blobImages[i] || {};
          // Only track if it's NOT a dialogue box (check both metadata and original filename)
          if (!blobImg.isDialogueBox && !file.originalname.startsWith('dialogue-')) {
            await storage.addUploadedImage({
              userId: req.user!.id,
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              uploadSource: 'page'
            });
          }
        }
      }

      // Combine existing and new images
      const allImages = [...existingImages, ...newImages];

      const pageData = {
        sectionId: req.body.sectionId,
        pageNumber: parseInt(req.body.pageNumber),
        content: req.body.content,
        images: allImages,
        audioSegments: req.body.audioSegments
          ? JSON.parse(req.body.audioSegments)
          : [],
        soundButtons: req.body.soundButtons
          ? JSON.parse(req.body.soundButtons)
          : [],
        dialogueDelay: req.body.dialogueDelay
          ? parseInt(req.body.dialogueDelay)
          : 0,
        backgroundColor: req.body.backgroundColor || null,
      };

      const validatedData = insertSectionPageSchema.parse(pageData);
      const page = await storage.createSectionPage(validatedData);
      res.json(page);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create section page" });
    }
  });

  app.patch("/api/section-pages/:id", requireAuth as any, upload.array("imageFiles", 10), async (req: AuthRequest, res) => {
    try {
      const page = await storage.getSectionPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Section page not found" });
      }
      
      const section = await storage.getSection(page.sectionId);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to edit this page" });
      }
      
      const updates: any = {};
      if (req.body.pageNumber) {
        updates.pageNumber = parseInt(req.body.pageNumber);
      }
      if (req.body.content !== undefined) {
        updates.content = req.body.content;
      }
      if (req.body.backgroundColor !== undefined) {
        updates.backgroundColor = req.body.backgroundColor || null;
      }

      // Handle image updates: merge existing images with new uploads, preserving positions
      const imagesMetadata = req.body.imagesMetadata ? JSON.parse(req.body.imagesMetadata) : [];
      const files = req.files as Express.Multer.File[] | undefined;
      
      // Separate existing images (real URLs) from placeholders (blob URLs)
      const existingImages = imagesMetadata.filter((img: any) => !img.url.startsWith('blob:'));
      const blobImages = imagesMetadata.filter((img: any) => img.url.startsWith('blob:'));
      
      if (files && files.length > 0) {
        // Track uploaded images (exclude dialogue boxes by checking metadata and original filename)
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const blobImg = blobImages[i] || {};
          // Only track if it's NOT a dialogue box (check both metadata and original filename)
          if (!blobImg.isDialogueBox && !file.originalname.startsWith('dialogue-')) {
            await storage.addUploadedImage({
              userId: req.user!.id,
              url: `/uploads/${file.filename}`,
              filename: file.filename,
              uploadSource: 'page'
            });
          }
        }
        
        // Create new image objects with uploaded file URLs and ALL metadata from blob images
        const newImages = files.map((file, index) => {
          const blobImg = blobImages[index] || {};
          return {
            url: `/uploads/${file.filename}`,
            order: blobImg.order || (existingImages.length + index),
            x: blobImg.x,
            y: blobImg.y,
            scale: blobImg.scale,
            rotate: blobImg.rotate,
            // Preserve dialogue box metadata
            isDialogueBox: blobImg.isDialogueBox,
            isTextField: blobImg.isTextField,
            isShape: blobImg.isShape,
            textContent: blobImg.textContent,
            dialogueText: blobImg.dialogueText,
            characterId: blobImg.characterId,
            voiceFileUrl: blobImg.voiceFileUrl,
            useNarration: blobImg.useNarration,
            voiceSourceType: blobImg.voiceSourceType,
            speechifyVoiceId: blobImg.speechifyVoiceId,
            borderColor: blobImg.borderColor,
            backgroundColor: blobImg.backgroundColor,
            fontFamily: blobImg.fontFamily,
            fontColor: blobImg.fontColor,
            fontSize: blobImg.fontSize,
            hideOrderNumber: blobImg.hideOrderNumber,
            delay: blobImg.delay,
            dialogueId: blobImg.dialogueId,
            layerType: blobImg.layerType,
            textPadding: blobImg.textPadding,
            dialogueBoxOrderNumber: blobImg.dialogueBoxOrderNumber,
            width: blobImg.width,
            height: blobImg.height,
          };
        });
        updates.images = [...existingImages, ...newImages];
      } else if (req.body.imagesMetadata) {
        // Only update ordering/removal/positions of existing images
        updates.images = existingImages;
      }

      if (req.body.audioSegments) {
        updates.audioSegments = JSON.parse(req.body.audioSegments);
      }

      if (req.body.soundButtons) {
        updates.soundButtons = JSON.parse(req.body.soundButtons);
      }

      if (req.body.dialogueDelay !== undefined) {
        updates.dialogueDelay = parseInt(req.body.dialogueDelay);
      }

      const updatedPage = await storage.updateSectionPage(req.params.id, updates);
      res.json(updatedPage);
    } catch (error) {
      res.status(500).json({ error: "Failed to update section page" });
    }
  });

  app.delete("/api/section-pages/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const page = await storage.getSectionPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Section page not found" });
      }
      
      const section = await storage.getSection(page.sectionId);
      if (!section) {
        return res.status(404).json({ error: "Section not found" });
      }
      
      const book = await storage.getBook(section.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to delete this page" });
      }
      
      await storage.deleteSectionPage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete section page" });
    }
  });

  // Characters
  app.get("/api/characters", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const characters = await storage.getCharacters(req.user.id);
      res.json(characters);
    } catch (error) {
      console.error("Failed to fetch characters:", error);
      res.status(500).json({ error: "Failed to fetch characters" });
    }
  });

  app.get("/api/characters/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const character = await storage.getCharacter(req.params.id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }
      
      if (character.userId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to access this character" });
      }

      res.json(character);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch character" });
    }
  });

  app.post("/api/characters", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const characterData = {
        userId: req.user.id,
        name: req.body.name,
        voiceFileUrl: null,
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

  app.patch("/api/characters/:id", requireAuth as any, upload.single("voice"), async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const character = await storage.getCharacter(req.params.id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }

      if (character.userId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to update this character" });
      }

      const updates: any = { name: req.body.name };
      if (req.file) {
        updates.voiceFileUrl = `/uploads/${req.file.filename}`;
      }

      const updatedCharacter = await storage.updateCharacter(req.params.id, updates);
      res.json(updatedCharacter);
    } catch (error) {
      res.status(500).json({ error: "Failed to update character" });
    }
  });

  app.delete("/api/characters/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const character = await storage.getCharacter(req.params.id);
      if (!character) {
        return res.status(404).json({ error: "Character not found" });
      }

      if (character.userId !== req.user.id) {
        return res.status(403).json({ error: "Not authorized to delete this character" });
      }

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

  // Pixabay Image Search and Download
  app.get("/api/pixabay/search", async (req, res) => {
    try {
      const { q, image_type, page = "1", per_page = "20" } = req.query;
      
      if (!q) {
        return res.status(400).json({ error: "Search query is required" });
      }

      const apiKey = process.env.PIXABAY_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Pixabay API key not configured" });
      }

      const searchParams = new URLSearchParams({
        key: apiKey,
        q: String(q),
        per_page: String(per_page),
        page: String(page),
      });

      if (image_type) {
        searchParams.append("image_type", String(image_type));
      }

      const requestUrl = `https://pixabay.com/api/?${searchParams.toString()}`;
      const requestSize = Buffer.byteLength(requestUrl, 'utf8');
      
      const response = await fetch(requestUrl);
      
      if (!response.ok) {
        return res.status(response.status).json({ error: "Pixabay API request failed" });
      }

      const data = await response.json();
      const responseSize = Buffer.byteLength(JSON.stringify(data), 'utf8');
      
      // Log API usage
      await logApiUsage("Pixabay", requestSize, responseSize);

      // Validate Pixabay response structure
      if (!data.hits || !Array.isArray(data.hits)) {
        return res.status(500).json({ error: "Invalid response from Pixabay API" });
      }

      res.json(data);
    } catch (error) {
      console.error("Pixabay search error:", error);
      res.status(500).json({ error: "Failed to search Pixabay" });
    }
  });

  app.post("/api/pixabay/download", async (req, res) => {
    try {
      const { imageUrl, fileName, pixabayId, tags, user, url } = req.body;

      if (!imageUrl || !fileName) {
        return res.status(400).json({ error: "Image URL and file name are required" });
      }

      // Validate that the URL is from Pixabay to prevent SSRF attacks
      const imageUrlObj = new URL(imageUrl);
      if (!imageUrlObj.hostname.endsWith('pixabay.com')) {
        return res.status(400).json({ error: "Invalid image URL - must be from Pixabay" });
      }

      // Fetch the image from Pixabay
      const requestSize = Buffer.byteLength(imageUrl, 'utf8');
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new Error("Failed to fetch image from Pixabay");
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const responseSize = buffer.length;
      
      // Log API usage for download
      await logApiUsage("Pixabay", requestSize, responseSize);

      // Save to uploads directory with unique filename
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = path.extname(fileName) || ".jpg";
      const filename = `pixabay-${uniqueSuffix}${ext}`;
      const filepath = path.join("uploads", filename);

      await import("fs/promises").then(fs => fs.writeFile(filepath, buffer));

      const downloadedUrl = `/uploads/${filename}`;

      // Save to database if metadata is provided
      if (pixabayId && tags && user && url) {
        await storage.addDownloadedImage({
          pixabayId,
          url,
          tags,
          user,
          downloadedUrl
        });
      }

      res.json({ 
        success: true, 
        url: downloadedUrl,
        filename 
      });
    } catch (error) {
      console.error("Pixabay download error:", error);
      res.status(500).json({ error: "Failed to download image from Pixabay" });
    }
  });

  // Get all downloaded images
  app.get("/api/downloaded-images", async (req, res) => {
    try {
      const images = await storage.getDownloadedImages();
      res.json(images);
    } catch (error) {
      console.error("Error fetching downloaded images:", error);
      res.status(500).json({ error: "Failed to fetch downloaded images" });
    }
  });

  // Get uploaded images for current user
  app.get("/api/uploaded-images", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const images = await storage.getUploadedImages(req.user!.id);
      res.json(images);
    } catch (error) {
      console.error("Error fetching uploaded images:", error);
      res.status(500).json({ error: "Failed to fetch uploaded images" });
    }
  });

  // Clipdrop Remove Background - now accepts both imageUrl and direct file upload
  app.post("/api/remove-background", requireAuth as any, upload.single("imageFile"), async (req: AuthRequest, res) => {
    try {
      const { imageUrl } = req.body;
      const uploadedFile = req.file;

      console.log("[Remove BG] Received request - imageUrl:", imageUrl, "file:", uploadedFile?.filename);

      const apiKey = process.env.CLIPDROP_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Clipdrop API key not configured" });
      }

      // Get image buffer and prepare for Clipdrop
      const FormData = (await import('form-data')).default;
      const formData = new FormData();
      const fsPromises = await import("fs/promises");
      
      let imageBuffer: Buffer;
      let filename: string;
      let contentType: string;
      
      if (uploadedFile) {
        // Direct file upload from FormData - read as buffer
        console.log("[Remove BG] Using uploaded file:", uploadedFile.path);
        imageBuffer = await fsPromises.readFile(uploadedFile.path);
        filename = uploadedFile.originalname || 'image.png';
        contentType = uploadedFile.mimetype || 'image/png';
      } else if (imageUrl) {
        // Fetch from URL
        console.log("[Remove BG] Using imageUrl:", imageUrl);
        
        if (imageUrl.startsWith('/uploads/')) {
          // Local file
          const filepath = path.join(process.cwd(), imageUrl.replace(/^\//, ''));
          imageBuffer = await fsPromises.readFile(filepath);
        } else if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
          // Remote URL
          const response = await fetch(imageUrl);
          if (!response.ok) {
            throw new Error("Failed to fetch image");
          }
          const arrayBuffer = await response.arrayBuffer();
          imageBuffer = Buffer.from(arrayBuffer);
        } else {
          return res.status(400).json({ error: "Invalid image URL" });
        }
        
        filename = 'image.png';
        contentType = 'image/png';
      } else {
        console.log("[Remove BG] Error: No file or URL provided");
        return res.status(400).json({ error: "Image URL or file is required" });
      }
      
      // Append image to form data
      formData.append('image_file', imageBuffer, {
        filename,
        contentType,
      });

      // Call Clipdrop API using node-fetch compatible approach
      const https = await import('https');
      const http = await import('http');
      
      const clipdropResponse = await new Promise<{ok: boolean, status: number, arrayBuffer: () => Promise<ArrayBuffer>, text: () => Promise<string>}>((resolve, reject) => {
        const options = {
          method: 'POST',
          hostname: 'clipdrop-api.co',
          path: '/remove-background/v1',
          headers: {
            'x-api-key': apiKey,
            ...formData.getHeaders(),
          },
        };

        const req = https.request(options, (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => {
            const buffer = Buffer.concat(chunks);
            resolve({
              ok: res.statusCode === 200,
              status: res.statusCode || 500,
              arrayBuffer: async () => buffer,
              text: async () => buffer.toString(),
            });
          });
        });

        req.on('error', reject);
        formData.pipe(req);
      });

      if (!clipdropResponse.ok) {
        const errorText = await clipdropResponse.text();
        console.error("Clipdrop API error:", errorText);
        throw new Error(`Clipdrop API error: ${clipdropResponse.status}`);
      }

      // Get the image buffer from response
      const resultArrayBuffer = await clipdropResponse.arrayBuffer();
      const resultBuffer = Buffer.from(resultArrayBuffer);
      
      // Log API usage
      const requestSizeClip = imageBuffer.length;
      const responseSizeClip = resultBuffer.length;
      await logApiUsage("Clipdrop", requestSizeClip, responseSizeClip);

      // Save to uploads directory with unique filename
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const outputFilename = `nobg-${uniqueSuffix}.png`;
      const filepath = path.join("uploads", outputFilename);

      await fsPromises.writeFile(filepath, resultBuffer);

      const newImageUrl = `/uploads/${outputFilename}`;

      // Track as uploaded image
      await storage.addUploadedImage({
        userId: req.user!.id,
        url: newImageUrl,
        filename: outputFilename,
        uploadSource: 'background_removed'
      });

      res.json({ 
        success: true, 
        url: newImageUrl,
        filename: outputFilename 
      });
    } catch (error) {
      console.error("Remove background error:", error);
      res.status(500).json({ error: "Failed to remove background" });
    }
  });

  // Dialogue Voice Upload
  app.post("/api/dialogue-voice", upload.single("voice"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Voice file is required" });
      }

      const voiceUrl = `/uploads/${req.file.filename}`;
      res.json({ voiceFileUrl: voiceUrl });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload voice file" });
    }
  });

  // Pages
  app.get("/api/books/:bookId/pages", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId || (req as any).user?.id;
      
      // Track read event for URL-based access if we have a user
      if (userId) {
        try {
          const latestEvent = await storage.getLatestReadEvent(userId, req.params.bookId);
          if (!latestEvent) {
            console.log(`[Routes] Creating initial read event from URL for user ${userId}, book ${req.params.bookId}`);
            await storage.createBookReadEvent({
              userId,
              bookId: req.params.bookId,
              currentPage: 1,
              backgroundColor: book.backgroundColor || null
            });
          }
        } catch (e) {
          console.error("Error creating initial read event from URL:", e);
        }
      }

      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this book's pages" });
      }
      
      const sections = await storage.getSections(req.params.bookId);
      const allPages: any[] = [];
      let navPageNumber = 1; // For navigation only
      let contentPageNumber = 1; // For actual content pages display
      
      // Add cover page (navigation number but no content page number)
      if (book.coverImages && book.coverImages.length > 0) {
        allPages.push({
          id: `cover-${book.id}`,
          sectionId: '', // Empty string for cover page
          pageNumber: navPageNumber++, // For navigation
          contentPageNumber: null, // No page number displayed
          images: book.coverImages,
          audioSegments: [],
          soundButtons: [],
          backgroundColor: book.backgroundColor || "#ffffff",
          content: "",
          thumbnailUrl: book.coverImages[0]?.url || null,
          dialogueDelay: 0,
          isCoverPage: true,
        });
      }
      
      // Sort sections by order
      const sortedSections = sections.sort((a, b) => a.order - b.order);
      
      for (const section of sortedSections) {
        // Add section page if displaySectionPage is true (navigation number but no content page number)
        if (section.displaySectionPage && section.images && section.images.length > 0) {
          console.log(`[DEBUG] Section page for "${section.title}": backgroundColor=${section.backgroundColor}`);
          allPages.push({
            id: `section-${section.id}`,
            sectionId: section.id,
            pageNumber: navPageNumber++, // For navigation
            contentPageNumber: null, // No page number displayed
            images: section.images,
            audioSegments: [],
            soundButtons: [],
            backgroundColor: section.backgroundColor || "#ffffff",
            content: section.title || "",
            thumbnailUrl: section.images[0]?.url || null,
            dialogueDelay: 0,
            isSectionPage: true,
          });
        }
        
        // Add section pages with both navigation and content page numbers
        const sectionPages = await storage.getSectionPages(section.id);
        const sortedSectionPages = sectionPages.sort((a, b) => a.order - b.order);
        
        for (const page of sortedSectionPages) {
          allPages.push({
            ...page,
            pageNumber: navPageNumber++, // For navigation
            contentPageNumber: contentPageNumber++, // For display
          });
        }
      }
      
      res.json(allPages);
    } catch (error) {
      console.error("Error fetching pages:", error);
      res.status(500).json({ error: "Failed to fetch pages", details: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/pages/:id", async (req, res) => {
    try {
      const page = await storage.getPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      const book = await storage.getBook(page.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      const userId = req.session.userId;
      const isOwner = userId && book.authorId === userId;
      const isAdmin = userId && (await storage.getUser(userId))?.isAdmin;
      
      if (!book.isPublic && !isOwner && !isAdmin) {
        return res.status(403).json({ error: "Not authorized to view this page" });
      }
      
      res.json(page);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch page" });
    }
  });

  app.post("/api/pages", requireAuth as any, upload.array("images", 10), async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.body.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to add pages to this book" });
      }
      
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

  app.patch("/api/pages/:id", requireAuth as any, upload.array("images", 10), async (req: AuthRequest, res) => {
    try {
      const page = await storage.getPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      const book = await storage.getBook(page.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to edit this page" });
      }
      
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

      const updatedPage = await storage.updatePage(req.params.id, updates);
      res.json(updatedPage);
    } catch (error) {
      res.status(500).json({ error: "Failed to update page" });
    }
  });

  app.delete("/api/pages/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const page = await storage.getPage(req.params.id);
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      const book = await storage.getBook(page.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      if (book.authorId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to delete this page" });
      }
      
      await storage.deletePage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete page" });
    }
  });

  app.get("/api/reading-progress/:bookId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const event = await storage.getLatestReadEvent(req.user.id, req.params.bookId);
      // Ensure we return a structured object even if no event is found
      if (!event) {
        return res.json({ bookId: req.params.bookId, currentPage: 1 });
      }
      res.json(event);
    } catch (error) {
      console.error("Fetch reading progress error:", error);
      res.status(500).json({ error: "Failed to fetch reading progress" });
    }
  });

  app.post("/api/reading-progress", async (req, res) => {
    try {
      const { bookId, currentPage, userId, totalPages, backgroundColor } = req.body;
      const effectiveUserId = (req as any).user?.id || userId || (req.session as any)?.userId;
      
      if (!effectiveUserId || !bookId) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      console.log(`[ReadingProgress] Saving for user ${effectiveUserId}, book ${bookId}, page ${currentPage}`);

      let event = await storage.getLatestReadEvent(effectiveUserId, bookId);
      
      if (!event) {
        console.log("[ReadingProgress] Creating new read event");
        event = await storage.createBookReadEvent({
          userId: effectiveUserId,
          bookId,
          currentPage: currentPage || 1,
          totalPages: totalPages || null,
          backgroundColor: backgroundColor || null,
        });
      } else {
        console.log(`[ReadingProgress] Updating existing event ${event.id}`);
        const completedAt = (totalPages && currentPage >= totalPages) ? new Date() : undefined;
        event = await storage.updateBookReadProgress(event.id, currentPage, totalPages, completedAt);
      }

      res.json(event);
    } catch (error) {
      console.error("Reading progress error:", error);
      res.status(500).json({ error: "Failed to save reading progress" });
    }
  });

  // Book Ratings
  app.get("/api/books/:bookId/ratings", async (req, res) => {
    try {
      const ratings = await storage.getBookRatings(req.params.bookId);
      const averageRating = await storage.getBookAverageRating(req.params.bookId);
      res.json({ ratings, averageRating, count: ratings.length });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch ratings" });
    }
  });

  app.get("/api/books/:bookId/my-rating", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const rating = await storage.getUserBookRating(req.params.bookId, req.user!.id);
      res.json(rating || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user rating" });
    }
  });

  app.post("/api/books/:bookId/ratings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const ratingData = {
        bookId: req.params.bookId,
        userId: req.user!.id,
        rating: req.body.rating,
      };
      const validatedData = insertBookRatingSchema.parse(ratingData);
      const rating = await storage.upsertBookRating(validatedData);
      res.json(rating);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to submit rating" });
    }
  });

  // Book Comments
  app.get("/api/books/:bookId/comments", async (req, res) => {
    try {
      const comments = await storage.getBookComments(req.params.bookId);
      res.json(comments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch comments" });
    }
  });

  app.post("/api/books/:bookId/comments", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const commentData = {
        bookId: req.params.bookId,
        userId: req.user!.id,
        comment: req.body.comment,
      };
      const validatedData = insertBookCommentSchema.parse(commentData);
      const comment = await storage.createBookComment(validatedData);
      res.json(comment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create comment" });
    }
  });

  app.delete("/api/comments/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      await storage.deleteBookComment(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete comment" });
    }
  });

  // Book Access Control
  app.get("/api/books/:bookId/access", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }

      const accessCheck = await storage.checkBookAccess(
        req.user!.id,
        req.params.bookId,
        req.user!.userType,
        req.user!.isAdmin,
        book.authorId || undefined
      );

      const userAccess = await storage.getUserBookAccess(req.user!.id, req.params.bookId);

      res.json({
        ...accessCheck,
        readsCount: userAccess?.readsCount || 0,
        maxPageReached: userAccess?.maxPageReached || 0,
        bookLimits: {
          readLimitType: book.readLimitType,
          maxReads: book.maxReads,
          maxPages: book.maxPages,
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to check book access" });
    }
  });

  app.post("/api/books/:bookId/track-read", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }

      // Track individual read event for analytics
      let eventId = null;
      try {
        // Updated to use the new object-based createBookReadEvent
        const event = await storage.createBookReadEvent({
          userId: req.user.id,
          bookId: req.params.bookId,
          currentPage: 1,
          backgroundColor: book.backgroundColor || null
        });
        eventId = event.id;
      } catch (eventError) {
        console.error("Error creating book read event:", eventError);
      }
      
      // Track the read in userBookAccess
      let access = null;
      try {
        access = await storage.trackBookRead(req.user.id, req.params.bookId);
      } catch (accessError: any) {
        console.error("Error tracking book access:", accessError?.message || accessError);
        return res.json({ success: true, bookId: req.params.bookId, eventId });
      }
      
      res.json({ ...access, eventId });
    } catch (error) {
      if (error instanceof Error && error.message.includes("Access denied")) {
        return res.status(403).json({ error: error.message });
      }
      console.error("Track read error:", error);
      res.status(500).json({ error: "Failed to track book read" });
    }
  });

  app.get("/api/user/book-access", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const userBookAccess = await storage.getAllUserBookAccess(req.user.id);
      res.json(userBookAccess);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch user book access" });
    }
  });

  // Virtual Bookshelf - returns books created by user (public) or purchased
  app.get("/api/user/bookshelf", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get user's book access records (purchased books)
      const userBookAccess = await storage.getAllUserBookAccess(req.user.id);
      const accessedBookIds = userBookAccess.map(a => a.bookId);
      
      // Fetch the actual book data for each accessed book
      const bookshelfBooks: any[] = [];
      
      for (const bookId of accessedBookIds) {
        const book = await storage.getBook(bookId);
        if (book) {
          bookshelfBooks.push(book);
        }
      }
      
      // Also add books created by this user that are public
      const userCreatedBooks = await storage.getBooks(req.user.id, true);
      const ownPublicBooks = userCreatedBooks.filter(
        book => book.authorId === req.user!.id && book.isPublic && !accessedBookIds.includes(book.id)
      );
      
      bookshelfBooks.push(...ownPublicBooks);

      res.json(bookshelfBooks);
    } catch (error) {
      console.error("Bookshelf error:", error);
      res.status(500).json({ error: "Failed to fetch bookshelf" });
    }
  });

  app.post("/api/books/:bookId/track-page", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const pageNumber = parseInt(req.body.pageNumber);
      if (isNaN(pageNumber)) {
        return res.status(400).json({ error: "Invalid page number" });
      }

      const access = await storage.trackPageProgress(req.user.id, req.params.bookId, pageNumber);
      res.json(access);
    } catch (error) {
      if (error instanceof Error && error.message.includes("Access denied")) {
        return res.status(403).json({ error: error.message });
      }
      if (error instanceof Error && error.message.includes("not found")) {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: "Failed to track page progress" });
    }
  });

  // User display preferences routes
  app.get("/api/user/display-preferences", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const preferences = await storage.getUserDisplayPreferences(req.user.id);
      res.json(preferences || { userId: req.user.id, visibleCategories: null });
    } catch (error) {
      res.status(500).json({ error: "Failed to get display preferences" });
    }
  });

  app.post("/api/user/display-preferences", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Check if user's preferences are locked by parent account
      const existingPreferences = await storage.getUserDisplayPreferences(req.user.id);
      if (existingPreferences?.lockedByParent) {
        return res.status(403).json({ error: "Display preferences are controlled by your parent account" });
      }

      const visibleCategories = req.body.visibleCategories;
      const preferredLanguageOnly = req.body.preferredLanguageOnly;
      
      // Validate that visibleCategories is a non-empty array
      if (!Array.isArray(visibleCategories)) {
        return res.status(400).json({ error: "visibleCategories must be an array" });
      }
      
      if (visibleCategories.length === 0) {
        return res.status(400).json({ error: "At least one category must be selected" });
      }

      const preferences = await storage.upsertUserDisplayPreferences({
        userId: req.user.id,
        visibleCategories: visibleCategories,
        preferredLanguageOnly: preferredLanguageOnly !== undefined ? preferredLanguageOnly : false,
        lockedByParent: false,
      });
      res.json(preferences);
    } catch (error) {
      res.status(500).json({ error: "Failed to save display preferences" });
    }
  });

  // Classroom signup code endpoints
  app.get("/api/classroom/signup-code", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Classroom accounts can get signup codes" });
      }

      // Get or create classroom signup code
      let signupCode = await storage.getClassroomSignupCode(req.user.id);
      if (!signupCode) {
        signupCode = await storage.createClassroomSignupCode(req.user.id);
      }

      const baseUrl = `${req.protocol}://${req.get("host")}`;
      const signupUrl = `${baseUrl}/classroom-signup?code=${signupCode.signupCode}`;

      res.json({
        code: signupCode.signupCode,
        url: signupUrl,
      });
    } catch (error) {
      console.error("Get classroom signup code error:", error);
      res.status(500).json({ error: "Failed to get signup code" });
    }
  });

  // Verify classroom signup code (public endpoint)
  app.get("/api/classroom/verify-code/:code", async (req, res) => {
    try {
      const { code } = req.params;
      
      if (!code) {
        return res.status(400).json({ error: "Signup code is required" });
      }

      const result = await storage.getClassroomBySignupCode(code);
      
      if (!result) {
        return res.status(404).json({ error: "Invalid classroom code" });
      }

      res.json({
        classroomName: result.classroom.username || result.classroom.email,
        classroomId: result.classroom.id,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to verify classroom code" });
    }
  });

  // Signup precheck endpoint - checks if email exists and what actions are allowed
  app.post("/api/auth/signup-precheck", async (req, res) => {
    try {
      const { email, mode, inviteCode, classroomCode } = req.body;
      
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "Email is required" });
      }

      if (!mode || (mode !== "family" && mode !== "classroom")) {
        return res.status(400).json({ error: "Mode must be 'family' or 'classroom'" });
      }

      const existingUser = await storage.getUserByEmail(email);
      
      if (!existingUser) {
        return res.json({
          accountExists: false,
          action: "create_new",
          message: null,
        });
      }

      // Check the type of existing account
      const isChild = !!existingUser.parentUserId || !!existingUser.classroomAccountId;
      const hasFamily = !!existingUser.parentUserId;
      const hasClassroom = !!existingUser.classroomAccountId;

      // Reader/Content Creator/Parent accounts cannot be linked
      if (!isChild) {
        return res.json({
          accountExists: true,
          action: "reject",
          message: "This email is already registered. Please use a different email address.",
          accountType: existingUser.userType,
        });
      }

      // Child trying to register via classroom signup
      if (mode === "classroom") {
        if (hasClassroom) {
          return res.json({
            accountExists: true,
            action: "reject",
            message: "This email is already linked to a classroom account.",
          });
        }
        if (hasFamily) {
          // Can link to classroom
          return res.json({
            accountExists: true,
            action: "require_login_then_link",
            message: "This email is already linked to a family account. Would you like to also link it to this classroom?",
            linkType: "classroom",
          });
        }
      }

      // Child trying to register via family signup
      if (mode === "family") {
        if (hasFamily) {
          return res.json({
            accountExists: true,
            action: "reject",
            message: "This email is already linked to a family account.",
          });
        }
        if (hasClassroom) {
          // Can link to family
          return res.json({
            accountExists: true,
            action: "require_login_then_link",
            message: "This email is already linked to a classroom account. Would you like to also link it to this family?",
            linkType: "family",
          });
        }
      }

      return res.json({
        accountExists: true,
        action: "reject",
        message: "This email is already registered.",
      });
    } catch (error) {
      console.error("Signup precheck error:", error);
      res.status(500).json({ error: "Failed to check account status" });
    }
  });

  // Link existing child account to classroom (requires authentication)
  app.post("/api/auth/link-to-classroom", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { classroomCode } = req.body;
      if (!classroomCode) {
        return res.status(400).json({ error: "Classroom code is required" });
      }

      // Verify the user is a child account with a family parent
      if (!req.user.parentUserId) {
        return res.status(400).json({ error: "Only child accounts can link to classrooms" });
      }

      // Check if already linked to a classroom
      if (req.user.classroomAccountId) {
        return res.status(400).json({ error: "Already linked to a classroom" });
      }

      // Verify the classroom code
      const classroomResult = await storage.getClassroomBySignupCode(classroomCode);
      if (!classroomResult) {
        return res.status(404).json({ error: "Invalid classroom code" });
      }

      // Link the child to the classroom
      const updatedUser = await storage.linkChildToClassroom(req.user.id, classroomResult.classroom.id);

      res.json({
        success: true,
        message: "Successfully linked to classroom",
        classroomName: classroomResult.classroom.username || classroomResult.classroom.email,
      });
    } catch (error) {
      console.error("Link to classroom error:", error);
      res.status(500).json({ error: "Failed to link to classroom" });
    }
  });

  // Link existing child account to family (requires authentication)
  app.post("/api/auth/link-to-family", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { inviteCode } = req.body;
      if (!inviteCode) {
        return res.status(400).json({ error: "Invite code is required" });
      }

      // Verify the user is a child account with a classroom parent
      if (!req.user.classroomAccountId) {
        return res.status(400).json({ error: "Only classroom-linked accounts can link to families" });
      }

      // Check if already linked to a family
      if (req.user.parentUserId) {
        return res.status(400).json({ error: "Already linked to a family" });
      }

      // Verify the invitation
      const invitation = await storage.getInvitationByCode(inviteCode);
      if (!invitation) {
        return res.status(404).json({ error: "Invalid invitation code" });
      }

      if (invitation.status !== "pending") {
        return res.status(400).json({ error: "Invitation has already been used or revoked" });
      }

      if (new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Verify email matches
      if (invitation.email !== req.user.email) {
        return res.status(400).json({ error: "This invitation is for a different email address" });
      }

      // Link the child to the family
      const updatedUser = await storage.linkChildToFamily(req.user.id, invitation.parentUserId);
      
      // Mark invitation as accepted
      await storage.updateInvitationStatus(invitation.id, "accepted");

      res.json({
        success: true,
        message: "Successfully linked to family",
      });
    } catch (error) {
      console.error("Link to family error:", error);
      res.status(500).json({ error: "Failed to link to family" });
    }
  });

  // Classroom signup - register new account linked to classroom
  app.post("/api/auth/register-with-classroom-code", async (req, res) => {
    try {
      const { classroomCode, email, password, preferredLanguage } = req.body;
      
      if (!classroomCode || !email || !password) {
        return res.status(400).json({ error: "Classroom code, email, and password are required" });
      }

      // Verify the classroom code
      const classroomResult = await storage.getClassroomBySignupCode(classroomCode);
      if (!classroomResult) {
        return res.status(404).json({ error: "Invalid classroom code" });
      }

      // Check if email already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        // Check if they can be linked
        if (existingUser.parentUserId && !existingUser.classroomAccountId) {
          return res.status(400).json({ 
            error: "This email is already linked to a family account. Please log in to link to this classroom.",
            requiresLogin: true,
          });
        }
        return res.status(400).json({ error: "This email is already registered" });
      }

      // Create child user account linked to classroom
      const user = await storage.createUser({ 
        email, 
        password, 
        isAdmin: false, 
        userType: "Reader",
        preferredLanguage: preferredLanguage || "en",
        classroomAccountId: classroomResult.classroom.id,
        activeParentContext: "classroom",
        bookCreatorEnabled: false,
      });

      res.json({ 
        success: true,
        message: "Account created successfully"
      });
    } catch (error) {
      console.error("Classroom registration failed:", error);
      res.status(500).json({ error: "Failed to register with classroom code" });
    }
  });

  // Family/Team Account routes
  app.post("/api/family/send-invite", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can send invitations" });
      }

      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "Email is required" });
      }

      // Check if email already exists as a user
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "This email is already registered as a user" });
      }

      // Disable any existing pending invitations for this email
      await storage.disablePendingInvitationsByEmail(req.user.id, email);

      // Set expiration to 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      // Determine inviter type based on user type
      const inviterType = req.user.userType === "Classroom Account" ? "classroom" : "family";
      const invitation = await storage.createAccountInvitation(req.user.id, email, expiresAt, inviterType);
      
      // Send the invitation email
      let emailSent = false;
      let emailError: any = null;
      try {
        const { sendChildAccountInvitation } = await import("./email.js");
        await sendChildAccountInvitation(
          email,
          invitation.inviteCode,
          req.user.username || req.user.email
        );
        emailSent = true;
      } catch (error) {
        console.error("Failed to send invitation email:", error);
        emailError = error;
        // Don't fail the entire request if email fails - the invitation is still created
        // User can manually share the invite code
      }
      
      res.json({
        ...invitation,
        emailSent,
        emailError: emailError ? {
          message: emailError.message || "Failed to send email",
          statusCode: emailError.statusCode
        } : null
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to send invitation" });
    }
  });

  // Verify invitation (public endpoint - no auth required)
  app.get("/api/family/verify-invite/:code", async (req, res) => {
    try {
      const { code } = req.params;
      
      if (!code) {
        return res.status(400).json({ error: "Invitation code is required" });
      }

      const invitation = await storage.getInvitationByCode(code);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      if (invitation.status !== "pending") {
        return res.status(400).json({ error: "Invitation has already been used or revoked" });
      }

      if (new Date(invitation.expiresAt) < new Date()) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Get parent user info
      const parent = await storage.getUser(invitation.parentUserId);
      
      res.json({
        email: invitation.email,
        parentName: parent?.username || parent?.email || "a family account",
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to verify invitation" });
    }
  });

  app.get("/api/family/invitations", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can view invitations" });
      }

      const invitations = await storage.getParentInvitations(req.user.id);
      res.json(invitations);
    } catch (error) {
      res.status(500).json({ error: "Failed to get invitations" });
    }
  });

  app.delete("/api/family/invitations/:invitationId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can disable invitations" });
      }

      const { invitationId } = req.params;
      await storage.disableInvitationById(req.user.id, invitationId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disable invitation" });
    }
  });

  // Endpoint for classroom accounts to link to existing children by email
  app.post("/api/classroom/link-child", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Classroom accounts can link children" });
      }

      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ error: "Email is required" });
      }

      // Find the child account by email
      const child = await storage.getUserByEmail(email);
      if (!child) {
        return res.status(404).json({ error: "No user found with this email" });
      }

      // Verify they are a child account (have a parentUserId)
      if (!child.parentUserId) {
        return res.status(400).json({ error: "This user is not a child account" });
      }

      // Check if child is already linked to this classroom
      if (child.classroomAccountId === req.user.id) {
        return res.status(400).json({ error: "This child is already linked to your classroom" });
      }

      // Check if child is already linked to another classroom
      if (child.classroomAccountId) {
        return res.status(400).json({ error: "This child is already linked to another classroom" });
      }

      // Link the child to this classroom account
      const updated = await storage.linkChildToClassroom(child.id, req.user.id);
      
      res.json({
        id: updated.id,
        email: updated.email,
        firstName: updated.firstName,
        lastName: updated.lastName,
      });
    } catch (error) {
      console.error("Link child to classroom error:", error);
      res.status(500).json({ error: "Failed to link child to classroom" });
    }
  });

  // Get classroom's linked children
  app.get("/api/classroom/children", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Classroom accounts can view linked children" });
      }

      const children = await storage.getClassroomChildren(req.user.id);
      
      // Fetch display preferences for each child and sanitize response
      const childrenWithPreferences = await Promise.all(
        children.map(async (child) => {
          const prefs = await storage.getUserDisplayPreferences(child.id);
          return {
            id: child.id,
            email: child.email,
            firstName: child.firstName,
            lastName: child.lastName,
            bookCreatorEnabled: child.bookCreatorEnabled,
            preferredLanguage: child.preferredLanguage,
            displayPreferences: prefs,
          };
        })
      );
      
      res.json(childrenWithPreferences);
    } catch (error) {
      res.status(500).json({ error: "Failed to get classroom children" });
    }
  });

  app.get("/api/family/children", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can view child accounts" });
      }

      // For Classroom accounts, use the classroom-specific method
      const children = req.user.userType === "Classroom Account" 
        ? await storage.getClassroomChildren(req.user.id)
        : await storage.getChildAccounts(req.user.id);
      
      // Fetch display preferences for each child and sanitize response
      const childrenWithPreferences = await Promise.all(
        children.map(async (child) => {
          const prefs = await storage.getUserDisplayPreferences(child.id);
          // Only return safe fields, excluding sensitive data like password, googleId
          return {
            id: child.id,
            email: child.email,
            firstName: child.firstName,
            lastName: child.lastName,
            bookCreatorEnabled: child.bookCreatorEnabled,
            preferredLanguage: child.preferredLanguage,
            displayPreferences: prefs,
          };
        })
      );
      
      res.json(childrenWithPreferences);
    } catch (error) {
      res.status(500).json({ error: "Failed to get child accounts" });
    }
  });

  app.post("/api/family/child-preferences", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can manage child preferences" });
      }

      const { childUserId, visibleCategories } = req.body;
      
      if (!childUserId || !Array.isArray(visibleCategories)) {
        return res.status(400).json({ error: "childUserId and visibleCategories array are required" });
      }

      if (visibleCategories.length === 0) {
        return res.status(400).json({ error: "At least one category must be selected" });
      }

      // This method verifies the child belongs to the authenticated parent (req.user.id)
      // and will throw an error if the relationship doesn't exist
      const preferences = await storage.updateChildDisplayPreferences(
        req.user.id,
        childUserId,
        visibleCategories
      );
      res.json(preferences);
    } catch (error) {
      if (error instanceof Error && (error.message.includes("not found") || error.message.includes("not associated"))) {
        return res.status(403).json({ error: "Unauthorized: This child account is not associated with your parent account" });
      }
      res.status(500).json({ error: "Failed to update child preferences" });
    }
  });

  app.post("/api/family/child-book-access", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can manage child book creator access" });
      }

      const { childUserId, enabled } = req.body;
      
      if (!childUserId || typeof enabled !== "boolean") {
        return res.status(400).json({ error: "childUserId and enabled (boolean) are required" });
      }

      // This method verifies the child belongs to the authenticated parent (req.user.id)
      // and will throw an error if the relationship doesn't exist
      const updatedUser = await storage.updateChildBookCreatorAccess(
        req.user.id,
        childUserId,
        enabled
      );
      res.json(updatedUser);
    } catch (error) {
      if (error instanceof Error && (error.message.includes("not found") || error.message.includes("not associated"))) {
        return res.status(403).json({ error: "Unauthorized: This child account is not associated with your parent account" });
      }
      res.status(500).json({ error: "Failed to update child book creator access" });
    }
  });

  app.post("/api/family/accept-invite", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { inviteCode } = req.body;
      if (!inviteCode) {
        return res.status(400).json({ error: "Invite code is required" });
      }

      await storage.acceptAccountInvitation(inviteCode, req.user.id);
      
      // Refresh user data to include parent relationship
      const updatedUser = await storage.getUser(req.user.id);
      res.json({ success: true, user: updatedUser });
    } catch (error) {
      if (error instanceof Error) {
        return res.status(400).json({ error: error.message });
      }
      res.status(500).json({ error: "Failed to accept invitation" });
    }
  });

  // Points Management routes
  app.post("/api/family/points-ranges", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can create points ranges" });
      }

      const { childUserId, fromPercentage, toPercentage, pointsValue } = req.body;
      
      if (!childUserId || typeof fromPercentage !== "number" || typeof toPercentage !== "number" || typeof pointsValue !== "number") {
        return res.status(400).json({ error: "childUserId, fromPercentage, toPercentage, and pointsValue are required" });
      }

      if (fromPercentage < 0 || fromPercentage > 100 || toPercentage < 0 || toPercentage > 100) {
        return res.status(400).json({ error: "Percentages must be between 0 and 100" });
      }

      if (fromPercentage >= toPercentage) {
        return res.status(400).json({ error: "From percentage must be less than to percentage" });
      }

      const range = await storage.createPointsRange({
        parentUserId: req.user.id,
        childUserId,
        fromPercentage,
        toPercentage,
        pointsValue,
      });
      
      res.json(range);
    } catch (error) {
      console.error("Error creating points range:", error);
      res.status(500).json({ error: "Failed to create points range" });
    }
  });

  app.get("/api/family/points-ranges/:childUserId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can view points ranges" });
      }

      const { childUserId } = req.params;
      const ranges = await storage.getPointsRanges(childUserId);
      res.json(ranges);
    } catch (error) {
      console.error("Error fetching points ranges:", error);
      res.status(500).json({ error: "Failed to fetch points ranges" });
    }
  });

  app.delete("/api/family/points-ranges/:rangeId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can delete points ranges" });
      }

      const { rangeId } = req.params;
      await storage.deletePointsRange(rangeId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting points range:", error);
      res.status(500).json({ error: "Failed to delete points range" });
    }
  });

  // Parent messaging settings
  app.get("/api/family/messaging-settings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can access messaging settings" });
      }

      res.json({ messagingEnabled: req.user.messagingEnabled });
    } catch (error) {
      console.error("Error fetching messaging settings:", error);
      res.status(500).json({ error: "Failed to fetch messaging settings" });
    }
  });

  app.post("/api/family/messaging-settings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can update messaging settings" });
      }

      const { messagingEnabled } = req.body;
      
      if (typeof messagingEnabled !== "boolean") {
        return res.status(400).json({ error: "messagingEnabled must be a boolean" });
      }

      const updatedUser = await storage.updateUserMessagingEnabled(req.user.id, messagingEnabled);
      res.json({ messagingEnabled: updatedUser.messagingEnabled });
    } catch (error) {
      console.error("Error updating messaging settings:", error);
      res.status(500).json({ error: "Failed to update messaging settings" });
    }
  });

  // Parent purchases settings
  app.get("/api/family/purchases-settings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can access purchases settings" });
      }

      res.json({ purchasesEnabled: req.user.purchasesEnabled });
    } catch (error) {
      console.error("Error fetching purchases settings:", error);
      res.status(500).json({ error: "Failed to fetch purchases settings" });
    }
  });

  app.post("/api/family/purchases-settings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can update purchases settings" });
      }

      const { purchasesEnabled } = req.body;
      
      if (typeof purchasesEnabled !== "boolean") {
        return res.status(400).json({ error: "purchasesEnabled must be a boolean" });
      }

      const updatedUser = await storage.updateUserPurchasesEnabled(req.user.id, purchasesEnabled);
      res.json({ purchasesEnabled: updatedUser.purchasesEnabled });
    } catch (error) {
      console.error("Error updating purchases settings:", error);
      res.status(500).json({ error: "Failed to update purchases settings" });
    }
  });

  // Get parent's purchases settings (for child accounts)
  app.get("/api/family/parent-purchases-settings", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!req.user.parentUserId) {
        return res.status(403).json({ error: "Only child accounts can access parent purchases settings" });
      }

      const parent = await storage.getUser(req.user.parentUserId);
      if (!parent) {
        return res.status(404).json({ error: "Parent not found" });
      }

      res.json({ purchasesEnabled: parent.purchasesEnabled });
    } catch (error) {
      console.error("Error fetching parent purchases settings:", error);
      res.status(500).json({ error: "Failed to fetch parent purchases settings" });
    }
  });

  app.get("/api/user/points", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Only child accounts (with parentUserId) have points
      if (!req.user.parentUserId) {
        return res.json({ totalPoints: 0 });
      }

      const points = await storage.getChildPoints(req.user.id);
      res.json({ totalPoints: points?.totalPoints || 0 });
    } catch (error) {
      console.error("Error fetching user points:", error);
      res.status(500).json({ error: "Failed to fetch user points" });
    }
  });

  // Reward Store routes
  app.get("/api/rewards/items", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const items = await storage.getRewardStoreItems(req.user.id);
      res.json(items);
    } catch (error) {
      console.error("Error fetching reward items:", error);
      res.status(500).json({ error: "Failed to fetch reward items" });
    }
  });

  app.post("/api/rewards/items", requireAuth as any, upload.single("image"), async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can create reward items" });
      }

      const { childUserId, itemName, pointsCost, rewardType, screenTimeMinutes } = req.body;

      if (!childUserId || !itemName || !pointsCost) {
        return res.status(400).json({ error: "childUserId, itemName, and pointsCost are required" });
      }

      // For screen_time rewards, image is optional and we use a default
      // For custom rewards, image is required
      let imageUrl: string;
      if (req.file) {
        imageUrl = `/uploads/${req.file.filename}`;
      } else if (rewardType === "screen_time") {
        // Use a placeholder URL that the frontend can recognize as the default screen time icon
        imageUrl = "screen_time_default";
      } else {
        return res.status(400).json({ error: "Image is required for custom rewards" });
      }

      const item = await storage.createRewardStoreItem({
        parentUserId: req.user.id,
        childUserId,
        itemName,
        imageUrl,
        pointsCost: parseInt(pointsCost, 10),
        rewardType: rewardType || "custom",
        screenTimeMinutes: screenTimeMinutes ? parseInt(screenTimeMinutes, 10) : null,
      });

      res.json(item);
    } catch (error) {
      console.error("Error creating reward item:", error);
      res.status(500).json({ error: "Failed to create reward item" });
    }
  });

  app.put("/api/rewards/items/:itemId", requireAuth as any, upload.single("image"), async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can edit reward items" });
      }

      const { itemId } = req.params;
      
      // Verify ownership before updating
      const item = await storage.getRewardStoreItemById(itemId);
      
      if (!item) {
        return res.status(404).json({ error: "Reward item not found" });
      }
      
      if (item.parentUserId !== req.user.id) {
        return res.status(403).json({ error: "You can only edit your own reward items" });
      }

      const { itemName, pointsCost } = req.body;
      
      const updateData: any = {};
      if (itemName) updateData.itemName = itemName;
      if (pointsCost) updateData.pointsCost = parseInt(pointsCost, 10);
      if (req.file) updateData.imageUrl = `/uploads/${req.file.filename}`;

      const updatedItem = await storage.updateRewardStoreItem(itemId, updateData);
      res.json(updatedItem);
    } catch (error) {
      console.error("Error updating reward item:", error);
      res.status(500).json({ error: "Failed to update reward item" });
    }
  });

  app.delete("/api/rewards/items/:itemId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can delete reward items" });
      }

      const { itemId } = req.params;
      
      // Verify ownership before deleting
      const item = await storage.getRewardStoreItemById(itemId);
      
      if (!item) {
        return res.status(404).json({ error: "Reward item not found" });
      }
      
      if (item.parentUserId !== req.user.id) {
        return res.status(403).json({ error: "You can only delete your own reward items" });
      }

      await storage.deleteRewardStoreItem(itemId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting reward item:", error);
      res.status(500).json({ error: "Failed to delete reward item" });
    }
  });

  app.post("/api/rewards/purchase", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { itemId } = req.body;

      if (!itemId) {
        return res.status(400).json({ error: "itemId is required" });
      }

      const purchase = await storage.purchaseRewardItem(req.user.id, itemId);
      res.json(purchase);
    } catch (error) {
      if (error instanceof Error) {
        return res.status(400).json({ error: error.message });
      }
      console.error("Error purchasing reward:", error);
      res.status(500).json({ error: "Failed to purchase reward" });
    }
  });

  app.get("/api/rewards/history", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const history = await storage.getRewardsPurchaseHistory(req.user.id);
      res.json(history);
    } catch (error) {
      console.error("Error fetching purchase history:", error);
      res.status(500).json({ error: "Failed to fetch purchase history" });
    }
  });

  app.get("/api/rewards/parent/:childId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can view child reward items" });
      }

      const { childId } = req.params;
      const items = await storage.getParentRewardItems(req.user.id, childId);
      res.json(items);
    } catch (error) {
      console.error("Error fetching parent reward items:", error);
      res.status(500).json({ error: "Failed to fetch parent reward items" });
    }
  });

  app.post("/api/rewards/redeem", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const { purchaseId } = req.body;

      if (!purchaseId) {
        return res.status(400).json({ error: "purchaseId is required" });
      }

      const redemption = await storage.redeemReward(req.user.id, purchaseId);
      
      // Get the purchase details to find the parent
      const purchase = await getDb()
        .select()
        .from(rewardsPurchases)
        .where(eq(rewardsPurchases.id, purchaseId))
        .limit(1);
      
      if (purchase.length > 0) {
        // Get the child user to find their parent
        const child = await storage.getUser(req.user.id);
        if (child && child.parentUserId) {
          // Get the item details
          const item = await storage.getRewardStoreItemById(purchase[0].itemId);
          
          // Create notification for parent
          const fullName = [child.firstName, child.lastName].filter(Boolean).join(" ");
          const childName = fullName || child.email.split("@")[0] || "Your child";
          await storage.createNotification(
            child.parentUserId,
            null,
            "reward_redeemed",
            `${childName} redeemed "${item?.itemName || "a reward"}"`
          );
        }
      }

      res.json(redemption);
    } catch (error) {
      if (error instanceof Error) {
        return res.status(400).json({ error: error.message });
      }
      console.error("Error redeeming reward:", error);
      res.status(500).json({ error: "Failed to redeem reward" });
    }
  });

  app.get("/api/rewards/redemptions", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const redemptions = await storage.getChildRedemptions(req.user.id);
      res.json(redemptions);
    } catch (error) {
      console.error("Error fetching redemptions:", error);
      res.status(500).json({ error: "Failed to fetch redemptions" });
    }
  });

  app.get("/api/rewards/child-redemptions/:childId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can view child redemptions" });
      }

      const { childId } = req.params;

      // Verify this is the parent of this child
      const child = await storage.getUser(childId);
      if (!child || child.parentUserId !== req.user.id) {
        return res.status(403).json({ error: "You don't have permission to view this child's redemptions" });
      }

      const redemptions = await storage.getChildRedemptions(childId);
      res.json(redemptions);
    } catch (error) {
      console.error("Error fetching child redemptions:", error);
      res.status(500).json({ error: "Failed to fetch child redemptions" });
    }
  });

  // Kudos routes
  app.get("/api/kudos", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const kudosList = await storage.getKudos(req.user.id);
      res.json(kudosList);
    } catch (error) {
      console.error("Error fetching kudos:", error);
      res.status(500).json({ error: "Failed to fetch kudos" });
    }
  });

  app.post("/api/kudos", requireAuth as any, upload.single("image"), async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can create kudos" });
      }

      if (!req.file) {
        return res.status(400).json({ error: "Image is required" });
      }

      const { itemName, points } = req.body;

      if (!itemName) {
        return res.status(400).json({ error: "itemName is required" });
      }

      const imageUrl = `/uploads/${req.file.filename}`;
      const pointsValue = points ? parseInt(points, 10) : 0;

      const kudo = await storage.createKudo({
        parentUserId: req.user.id,
        childUserId: null,
        itemName,
        imageUrl,
        points: pointsValue,
      });

      res.json(kudo);
    } catch (error) {
      console.error("Error creating kudo:", error);
      res.status(500).json({ error: "Failed to create kudo" });
    }
  });

  app.put("/api/kudos/:kudoId", requireAuth as any, upload.single("image"), async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can edit kudos" });
      }

      const { kudoId } = req.params;
      
      // Verify ownership before updating
      const kudo = await storage.getKudoById(kudoId);
      
      if (!kudo) {
        return res.status(404).json({ error: "Kudo not found" });
      }
      
      if (kudo.parentUserId !== req.user.id) {
        return res.status(403).json({ error: "You can only edit your own kudos" });
      }

      const { itemName, points } = req.body;
      
      const updateData: any = {};
      if (itemName) updateData.itemName = itemName;
      if (points !== undefined) updateData.points = parseInt(points, 10);
      if (req.file) updateData.imageUrl = `/uploads/${req.file.filename}`;

      const updatedKudo = await storage.updateKudo(kudoId, updateData);
      res.json(updatedKudo);
    } catch (error) {
      console.error("Error updating kudo:", error);
      res.status(500).json({ error: "Failed to update kudo" });
    }
  });

  app.delete("/api/kudos/:kudoId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can delete kudos" });
      }

      const { kudoId } = req.params;
      
      // Verify ownership before deleting
      const kudo = await storage.getKudoById(kudoId);
      
      if (!kudo) {
        return res.status(404).json({ error: "Kudo not found" });
      }
      
      if (kudo.parentUserId !== req.user.id) {
        return res.status(403).json({ error: "You can only delete your own kudos" });
      }

      await storage.deleteKudo(kudoId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting kudo:", error);
      res.status(500).json({ error: "Failed to delete kudo" });
    }
  });

  app.get("/api/kudos/parent", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can view parent kudos" });
      }

      const kudosList = await storage.getParentKudos(req.user.id);
      res.json(kudosList);
    } catch (error) {
      console.error("Error fetching parent kudos:", error);
      res.status(500).json({ error: "Failed to fetch parent kudos" });
    }
  });

  app.get("/api/kudos/received", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Only child accounts can view their received kudos
      if (!req.user.parentUserId) {
        return res.status(403).json({ error: "Only child accounts can view received kudos" });
      }

      // Prevent HTTP-level caching to ensure fresh data
      res.set("Cache-Control", "no-cache, no-store, must-revalidate");
      res.set("Pragma", "no-cache");
      res.set("Expires", "0");

      const receivedKudos = await storage.getChildReceivedKudos(req.user.id);
      res.json(receivedKudos);
    } catch (error) {
      console.error("Error fetching received kudos:", error);
      res.status(500).json({ error: "Failed to fetch received kudos" });
    }
  });

  app.get("/api/kudos/unread-count", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Only child accounts have unread kudos
      if (!req.user.parentUserId) {
        return res.json({ count: 0 });
      }

      const count = await storage.getUnreadKudosCount(req.user.id);
      res.json({ count });
    } catch (error) {
      console.error("Error fetching unread kudos count:", error);
      res.status(500).json({ error: "Failed to fetch unread kudos count" });
    }
  });

  app.post("/api/kudos/mark-viewed", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Only child accounts can mark kudos as viewed
      if (!req.user.parentUserId) {
        return res.status(403).json({ error: "Only child accounts can mark kudos as viewed" });
      }

      await storage.markKudosAsViewed(req.user.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking kudos as viewed:", error);
      res.status(500).json({ error: "Failed to mark kudos as viewed" });
    }
  });

  app.post("/api/kudos/give", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (req.user.userType !== "Family/Team Account" && req.user.userType !== "Classroom Account") {
        return res.status(403).json({ error: "Only Family/Team accounts can give kudos" });
      }

      const { childUserId, kudoId } = req.body;

      if (!childUserId || !kudoId) {
        return res.status(400).json({ error: "childUserId and kudoId are required" });
      }

      // Verify the kudo belongs to this parent
      const kudo = await storage.getKudoById(kudoId);
      if (!kudo) {
        return res.status(404).json({ error: "Kudo not found" });
      }

      if (kudo.parentUserId !== req.user.id) {
        return res.status(403).json({ error: "You can only give your own kudos" });
      }

      // Create a notification for the child
      const childUser = await storage.getUser(childUserId);
      if (!childUser) {
        return res.status(404).json({ error: "Child user not found" });
      }

      // Get parent name
      const parentName = req.user.firstName && req.user.lastName
        ? `${req.user.firstName} ${req.user.lastName}`
        : req.user.email;

      // Create an actual kudo instance in the database
      await storage.createKudo({
        parentUserId: req.user.id,
        childUserId: childUserId,
        itemName: kudo.itemName,
        imageUrl: kudo.imageUrl,
        points: kudo.points,
      });

      // Award points to the child if points value is set
      if (kudo.points > 0) {
        await storage.updateChildPoints(childUserId, kudo.points);
      }

      await storage.createNotification(
        childUserId,
        null,
        "kudo",
        `${parentName} gave you a kudo: ${kudo.itemName}${kudo.points > 0 ? ` (+${kudo.points} points)` : ''}`
      );

      res.json({ success: true, message: "Kudo given successfully!" });
    } catch (error) {
      console.error("Error giving kudo:", error);
      res.status(500).json({ error: "Failed to give kudo" });
    }
  });

  // Notification routes
  app.get("/api/notifications", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const notifications = await storage.getNotifications(req.user.id);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ error: "Failed to get notifications" });
    }
  });

  app.get("/api/notifications/unread-count", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const count = await storage.getUnreadNotificationsCount(req.user.id);
      res.json({ count });
    } catch (error) {
      res.status(500).json({ error: "Failed to get unread count" });
    }
  });

  app.post("/api/notifications/:id/mark-read", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await storage.markNotificationAsRead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  app.post("/api/notifications/mark-all-read", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await storage.markAllNotificationsAsRead(req.user.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  app.post("/api/notifications/clear-all", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await storage.clearAllNotifications(req.user.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to clear notifications" });
    }
  });

  // Helper function to fetch image as buffer
  async function fetchImageAsBuffer(imageUrl: string): Promise<Buffer | null> {
    try {
      // Handle data URLs
      if (imageUrl.startsWith('data:')) {
        const base64Data = imageUrl.split(',')[1];
        return Buffer.from(base64Data, 'base64');
      }
      
      // Handle relative URLs (server-side files)
      if (imageUrl.startsWith('/')) {
        const fs = await import('fs/promises');
        const filePath = path.join(process.cwd(), 'uploads', path.basename(imageUrl));
        return await fs.readFile(filePath);
      }
      
      // Handle absolute URLs
      const response = await fetch(imageUrl);
      if (!response.ok) return null;
      const arrayBuffer = await response.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (error) {
      console.error('Failed to fetch image:', imageUrl, error);
      return null;
    }
  }

  // Helper function to convert image to base64
  async function imageToBase64(imageUrl: string): Promise<string | null> {
    try {
      // Handle data URLs
      if (imageUrl.startsWith('data:')) {
        return imageUrl;
      }
      
      const buffer = await fetchImageAsBuffer(imageUrl);
      if (!buffer) return null;
      
      // Detect image type from URL or default to PNG
      let mimeType = 'image/png';
      if (imageUrl.includes('.jpg') || imageUrl.includes('.jpeg')) {
        mimeType = 'image/jpeg';
      } else if (imageUrl.includes('.gif')) {
        mimeType = 'image/gif';
      } else if (imageUrl.includes('.webp')) {
        mimeType = 'image/webp';
      }
      
      return `data:${mimeType};base64,${buffer.toString('base64')}`;
    } catch (error) {
      console.error('Failed to convert image to base64:', imageUrl, error);
      return null;
    }
  }

  // Export routes
  app.get("/api/books/:bookId/export/pdf", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }

      // Check if book is public or user has access
      if (!book.isPublic && req.session.userId !== book.authorId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const doc = new PDFDocument({ size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(chunks);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${book.title}.pdf"`);
        res.send(pdfBuffer);
      });

      // Add cover page with cover images
      doc.fontSize(24).text(book.title, { align: 'center' });
      doc.moveDown(1);
      
      if (book.coverImages && book.coverImages.length > 0) {
        for (const image of book.coverImages) {
          if (image.url) {
            const imageBuffer = await fetchImageAsBuffer(image.url);
            if (imageBuffer) {
              try {
                doc.image(imageBuffer, {
                  fit: [500, 500],
                  align: 'center',
                  valign: 'center'
                });
                doc.moveDown(1);
              } catch (err) {
                console.error('Failed to add cover image to PDF:', err);
              }
            }
          }
        }
      }

      // Get sections
      const sections = await storage.getSections(req.params.bookId);
      const sortedSections = sections.sort((a, b) => a.order - b.order);
      
      for (const section of sortedSections) {
        // Add section page if enabled
        if (section.displaySectionPage) {
          doc.addPage();
          doc.fontSize(20).text(section.title, { align: 'center' });
          doc.moveDown(1);
          
          if (section.images && section.images.length > 0) {
            for (const image of section.images) {
              if (image.url) {
                const imageBuffer = await fetchImageAsBuffer(image.url);
                if (imageBuffer) {
                  try {
                    doc.image(imageBuffer, {
                      fit: [500, 500],
                      align: 'center',
                      valign: 'center'
                    });
                    doc.moveDown(1);
                  } catch (err) {
                    console.error('Failed to add section image to PDF:', err);
                  }
                }
              }
            }
          }
        }
        
        // Add section pages
        const pages = await storage.getSectionPages(section.id);
        const sortedPages = pages.sort((a, b) => a.pageNumber - b.pageNumber);
        
        for (const page of sortedPages) {
          doc.addPage();
          
          // Add page images
          if (page.images && page.images.length > 0) {
            for (const image of page.images) {
              if (image.url) {
                const imageBuffer = await fetchImageAsBuffer(image.url);
                if (imageBuffer) {
                  try {
                    doc.image(imageBuffer, {
                      fit: [500, 500],
                      align: 'center',
                      valign: 'center'
                    });
                    doc.moveDown(0.5);
                  } catch (err) {
                    console.error('Failed to add page image to PDF:', err);
                  }
                }
              }
            }
          }
          
          // Add text content if any
          if (page.content) {
            doc.fontSize(10).text(page.content);
            doc.moveDown(0.5);
          }
          
          // Add audio segments text
          if (page.audioSegments && page.audioSegments.length > 0) {
            for (const segment of page.audioSegments) {
              if (segment.text) {
                doc.fontSize(10).text(segment.text);
                doc.moveDown(0.3);
              }
            }
          }
        }
      }

      doc.end();
    } catch (error) {
      console.error('PDF export error:', error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  app.get("/api/books/:bookId/export/epub", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }

      // Check if book is public or user has access
      if (!book.isPublic && req.session.userId !== book.authorId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const content: any[] = [];
      
      // Add cover page
      let coverHtml = `<h1 style="text-align: center;">${book.title}</h1>`;
      if (book.coverImages && book.coverImages.length > 0) {
        for (const image of book.coverImages) {
          if (image.url) {
            const base64Image = await imageToBase64(image.url);
            if (base64Image) {
              coverHtml += `<div style="text-align: center;"><img src="${base64Image}" alt="Cover" style="max-width: 100%; height: auto;" /></div>`;
            }
          }
        }
      }
      content.push({ title: 'Cover', data: coverHtml });

      // Get sections
      const sections = await storage.getSections(req.params.bookId);
      const sortedSections = sections.sort((a, b) => a.order - b.order);
      
      for (const section of sortedSections) {
        // Add section page if enabled
        if (section.displaySectionPage) {
          let sectionHtml = `<h2 style="text-align: center;">${section.title}</h2>`;
          
          if (section.images && section.images.length > 0) {
            for (const image of section.images) {
              if (image.url) {
                const base64Image = await imageToBase64(image.url);
                if (base64Image) {
                  sectionHtml += `<div style="text-align: center;"><img src="${base64Image}" alt="Section" style="max-width: 100%; height: auto;" /></div>`;
                }
              }
            }
          }
          
          content.push({ title: section.title, data: sectionHtml });
        }
        
        // Add section pages
        const pages = await storage.getSectionPages(section.id);
        const sortedPages = pages.sort((a, b) => a.pageNumber - b.pageNumber);
        
        for (const page of sortedPages) {
          let pageHtml = '';
          
          // Add page images
          if (page.images && page.images.length > 0) {
            for (const image of page.images) {
              if (image.url) {
                const base64Image = await imageToBase64(image.url);
                if (base64Image) {
                  pageHtml += `<div style="text-align: center;"><img src="${base64Image}" alt="Page content" style="max-width: 100%; height: auto;" /></div>`;
                }
              }
            }
          }
          
          // Add text content
          if (page.content) {
            pageHtml += `<p>${page.content}</p>`;
          }
          
          // Add audio segments text
          if (page.audioSegments && page.audioSegments.length > 0) {
            for (const segment of page.audioSegments) {
              if (segment.text) {
                pageHtml += `<p>${segment.text}</p>`;
              }
            }
          }
          
          content.push({ 
            title: `${section.title} - Page ${page.pageNumber}`, 
            data: pageHtml 
          });
        }
      }

      const epub = new Epub({
        title: book.title,
        author: 'StoryLife',
        content: content
      });

      const epubBuffer = await epub.genEpub();
      res.setHeader('Content-Type', 'application/epub+zip');
      res.setHeader('Content-Disposition', `attachment; filename="${book.title}.epub"`);
      res.send(epubBuffer);
    } catch (error) {
      console.error('EPUB export error:', error);
      res.status(500).json({ error: "Failed to generate EPUB" });
    }
  });

  app.get("/api/books/:bookId/export/kindle", async (req, res) => {
    try {
      const book = await storage.getBook(req.params.bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }

      // Check if book is public or user has access
      if (!book.isPublic && req.session.userId !== book.authorId) {
        return res.status(403).json({ error: "Access denied" });
      }

      const content: any[] = [];
      
      // Add cover page
      let coverHtml = `<h1 style="text-align: center;">${book.title}</h1>`;
      if (book.coverImages && book.coverImages.length > 0) {
        for (const image of book.coverImages) {
          if (image.url) {
            const base64Image = await imageToBase64(image.url);
            if (base64Image) {
              coverHtml += `<div style="text-align: center;"><img src="${base64Image}" alt="Cover" style="max-width: 100%; height: auto;" /></div>`;
            }
          }
        }
      }
      content.push({ title: 'Cover', data: coverHtml });

      // Get sections
      const sections = await storage.getSections(req.params.bookId);
      const sortedSections = sections.sort((a, b) => a.order - b.order);
      
      for (const section of sortedSections) {
        // Add section page if enabled
        if (section.displaySectionPage) {
          let sectionHtml = `<h2 style="text-align: center;">${section.title}</h2>`;
          
          if (section.images && section.images.length > 0) {
            for (const image of section.images) {
              if (image.url) {
                const base64Image = await imageToBase64(image.url);
                if (base64Image) {
                  sectionHtml += `<div style="text-align: center;"><img src="${base64Image}" alt="Section" style="max-width: 100%; height: auto;" /></div>`;
                }
              }
            }
          }
          
          content.push({ title: section.title, data: sectionHtml });
        }
        
        // Add section pages
        const pages = await storage.getSectionPages(section.id);
        const sortedPages = pages.sort((a, b) => a.pageNumber - b.pageNumber);
        
        for (const page of sortedPages) {
          let pageHtml = '';
          
          // Add page images
          if (page.images && page.images.length > 0) {
            for (const image of page.images) {
              if (image.url) {
                const base64Image = await imageToBase64(image.url);
                if (base64Image) {
                  pageHtml += `<div style="text-align: center;"><img src="${base64Image}" alt="Page content" style="max-width: 100%; height: auto;" /></div>`;
                }
              }
            }
          }
          
          // Add text content
          if (page.content) {
            pageHtml += `<p>${page.content}</p>`;
          }
          
          // Add audio segments text
          if (page.audioSegments && page.audioSegments.length > 0) {
            for (const segment of page.audioSegments) {
              if (segment.text) {
                pageHtml += `<p>${segment.text}</p>`;
              }
            }
          }
          
          content.push({ 
            title: `${section.title} - Page ${page.pageNumber}`, 
            data: pageHtml 
          });
        }
      }

      const epub = new Epub({
        title: book.title,
        author: 'StoryLife',
        content: content
      });

      const epubBuffer = await epub.genEpub();
      res.setHeader('Content-Type', 'application/epub+zip');
      res.setHeader('Content-Disposition', `attachment; filename="${book.title}_kindle.epub"`);
      res.send(epubBuffer);
    } catch (error) {
      console.error('Kindle export error:', error);
      res.status(500).json({ error: "Failed to generate Kindle format" });
    }
  });

  // Speechify Voice API endpoints
  app.get("/api/speechify/voices", async (req, res) => {
    try {
      const apiKey = process.env.SPEECHIFY_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Speechify API key not configured" });
      }

      const requestSize = Buffer.byteLength("https://api.sws.speechify.com/v1/voices", 'utf8');
      const response = await fetch("https://api.sws.speechify.com/v1/voices", {
        headers: {
          "Authorization": `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Speechify API error: ${response.status}`);
      }

      const rawVoices = await response.json();
      const responseSize = Buffer.byteLength(JSON.stringify(rawVoices), 'utf8');
      
      // Log API usage
      await logApiUsage("Speechify", requestSize, responseSize);
      
      // Transform the API response to match our frontend interface
      const transformedVoices = rawVoices.map((voice: any) => ({
        id: voice.id,
        name: voice.display_name || voice.id,
        language: voice.models?.[0]?.languages?.[0]?.locale || undefined,
        previewUrl: voice.models?.[0]?.languages?.[0]?.preview_audio || undefined,
      }));
      
      res.json(transformedVoices);
    } catch (error) {
      console.error("Failed to fetch Speechify voices:", error);
      res.status(500).json({ error: "Failed to fetch voices" });
    }
  });

  app.get("/api/speechify/voices/:id/sample", async (req, res) => {
    try {
      const apiKey = process.env.SPEECHIFY_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Speechify API key not configured" });
      }

      const voiceId = req.params.id;
      
      // First, get the voice data to find the preview URL
      const voicesResponse = await fetch("https://api.sws.speechify.com/v1/voices", {
        headers: {
          "Authorization": `Bearer ${apiKey}`,
        },
      });

      if (!voicesResponse.ok) {
        throw new Error(`Speechify API error: ${voicesResponse.status}`);
      }

      const voices = await voicesResponse.json();
      const voice = voices.find((v: any) => v.id === voiceId);
      
      if (!voice) {
        return res.status(404).json({ error: "Voice not found" });
      }

      // Get the preview audio URL from the voice data
      const previewUrl = voice.models?.[0]?.languages?.[0]?.preview_audio;
      
      if (!previewUrl) {
        return res.status(404).json({ error: "Preview audio not available" });
      }

      // Fetch and proxy the audio file
      const requestSizeSample = Buffer.byteLength(previewUrl, 'utf8');
      const audioResponse = await fetch(previewUrl);
      
      if (!audioResponse.ok) {
        throw new Error(`Failed to fetch audio: ${audioResponse.status}`);
      }

      const audioBuffer = await audioResponse.arrayBuffer();
      const responseSizeSample = audioBuffer.byteLength;
      
      // Log API usage
      await logApiUsage("Speechify", requestSizeSample, responseSizeSample);
      
      const contentType = audioResponse.headers.get("content-type") || "audio/mpeg";
      
      res.setHeader("Content-Type", contentType);
      res.send(Buffer.from(audioBuffer));
    } catch (error) {
      console.error("Failed to fetch voice sample:", error);
      res.status(500).json({ error: "Failed to fetch voice sample" });
    }
  });

  // Speechify streaming endpoint for narration
  app.post("/api/speechify/stream", async (req, res) => {
    try {
      const apiKey = process.env.SPEECHIFY_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Speechify API key not configured" });
      }

      const { input, voice_id } = req.body;
      
      if (!input || !voice_id) {
        return res.status(400).json({ error: "Missing input or voice_id" });
      }

      const requestBody = JSON.stringify({ input, voice_id });
      const requestSizeStream = Buffer.byteLength(requestBody, 'utf8');
      
      const response = await fetch("https://api.sws.speechify.com/v1/audio/stream", {
        method: "POST",
        headers: {
          "Accept": "audio/mpeg",
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: requestBody,
      });

      if (!response.ok) {
        throw new Error(`Speechify API error: ${response.status}`);
      }

      // Stream the audio response to the client
      const audioBuffer = await response.arrayBuffer();
      const responseSizeStream = audioBuffer.byteLength;
      
      // Log API usage
      await logApiUsage("Speechify", requestSizeStream, responseSizeStream);
      
      res.setHeader("Content-Type", "audio/mpeg");
      res.send(Buffer.from(audioBuffer));
    } catch (error) {
      console.error("Failed to stream Speechify audio:", error);
      res.status(500).json({ error: "Failed to stream audio" });
    }
  });

  // Translation audio proxy endpoint to bypass CORS
  // SECURITY: Only allows Google Translate TTS URLs to prevent SSRF attacks
  app.get("/api/translate/audio-proxy", async (req, res) => {
    try {
      const { url } = req.query;
      
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ error: "Missing or invalid URL parameter" });
      }

      // SECURITY: Validate URL is from Google Translate TTS only
      const parsedUrl = new URL(url);
      const allowedHost = 'translate.google.com';
      const allowedPath = '/translate_tts';
      
      if (parsedUrl.protocol !== 'https:' || 
          parsedUrl.hostname !== allowedHost || 
          !parsedUrl.pathname.startsWith(allowedPath)) {
        console.warn(`Rejected unauthorized proxy request to: ${url}`);
        return res.status(403).json({ 
          error: "Only HTTPS Google Translate TTS URLs are allowed" 
        });
      }

      console.log(`Proxying audio request to: ${url}`);

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });

      if (!response.ok) {
        throw new Error(`Audio fetch error: ${response.status}`);
      }

      const audioBuffer = await response.arrayBuffer();
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.send(Buffer.from(audioBuffer));
    } catch (error) {
      console.error("Failed to proxy audio:", error);
      res.status(500).json({ error: "Failed to fetch audio" });
    }
  });

  // Cart routes
  app.get("/api/cart", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      let items;
      // If parent account, get unified cart from all children
      if (req.user!.userType === "Family/Team Account") {
        items = await storage.getParentCartItems(req.user!.id);
      } else {
        items = await storage.getCartItems(req.user!.id);
      }
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch cart items" });
    }
  });

  app.post("/api/cart", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { bookId, quantity = 1 } = req.body;
      
      const item = await storage.addToCart(req.user!.id, bookId, quantity);
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to add to cart" });
    }
  });

  app.patch("/api/cart/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { quantity } = req.body;
      const itemId = req.params.id;
      
      // Handle virtual IDs (format: parentUserId-bookId)
      if (itemId.includes("-") && !itemId.includes("a-") && req.user!.userType === "Family/Team Account") {
        // This might be a virtual ID - try to extract bookId
        const parts = itemId.split("-");
        if (parts.length === 5 && parts[0].length === 8) {
          // Likely a UUID-based virtual ID, just use the real database update
          const item = await storage.updateCartItem(itemId, quantity);
          return res.json(item);
        }
      }
      
      const item = await storage.updateCartItem(itemId, quantity);
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to update cart item" });
    }
  });

  app.delete("/api/cart/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const itemId = req.params.id;
      const userId = req.user!.id;
      const isParent = req.user!.userType === "Family/Team Account";
      
      // If parent with a virtual ID (format: ${parentUserId}-${bookId})
      // Virtual IDs are 73 chars: 36 (uuid) + 1 (hyphen) + 36 (uuid)
      if (isParent && itemId.length === 73 && itemId.charAt(36) === "-") {
        // Extract bookId from virtual ID
        const bookId = itemId.substring(37); // Everything after the separator hyphen
        
        // Delete this bookId from ALL children's carts
        const items = await getDb()
          .select()
          .from(cartItems)
          .where(eq(cartItems.bookId, bookId));
        
        for (const item of items) {
          await getDb().delete(cartItems).where(eq(cartItems.id, item.id));
        }
        
        return res.json({ success: true });
      }
      
      // If child removing an item (not a virtual ID), only delete from their own cart
      if (!isParent) {
        // Verify the item belongs to this child before deleting
        const item = await getDb()
          .select()
          .from(cartItems)
          .where(eq(cartItems.id, itemId));
        
        if (item.length > 0 && item[0].userId === userId) {
          await getDb().delete(cartItems).where(eq(cartItems.id, itemId));
          return res.json({ success: true });
        }
        
        return res.status(403).json({ error: "Not authorized to remove this item" });
      }
      
      // Otherwise, try normal delete by ID (parent deleting from their own cart)
      await storage.removeFromCart(itemId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to remove from cart" });
    }
  });

  app.delete("/api/cart", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      await storage.clearCart(req.user!.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to clear cart" });
    }
  });

  // Order routes
  app.post("/api/orders/checkout", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      // Get cart items
      const cartItems = await storage.getCartItems(req.user!.id);
      
      if (cartItems.length === 0) {
        return res.status(400).json({ error: "Cart is empty" });
      }

      // Calculate total and prepare order items
      const orderItems = cartItems.map(item => ({
        bookId: item.bookId,
        quantity: item.quantity,
        price: item.book?.price || "0.00"
      }));

      const totalAmount = cartItems.reduce((sum, item) => {
        const price = parseFloat(item.book?.price || "0");
        return sum + (price * item.quantity);
      }, 0).toFixed(2);

      // Create order
      const order = await storage.createOrder(req.user!.id, totalAmount, orderItems);
      
      // Clear cart
      await storage.clearCart(req.user!.id);

      res.json({ orderId: order.id, totalAmount: order.totalPrice });
    } catch (error) {
      console.error("Checkout error:", error);
      res.status(500).json({ error: "Failed to complete checkout" });
    }
  });

  app.post("/api/orders", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { totalAmount, items } = req.body;
      const order = await storage.createOrder(req.user!.id, totalAmount, items);
      await storage.clearCart(req.user!.id);
      res.json(order);
    } catch (error) {
      res.status(500).json({ error: "Failed to create order" });
    }
  });

  app.get("/api/orders/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const orders = await storage.getOrders(req.user!.id);
      const order = orders.find(o => o.id === req.params.id);
      
      if (!order) {
        return res.status(404).json({ error: "Order not found" });
      }
      
      res.json(order);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch order" });
    }
  });

  app.get("/api/orders", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const orders = await storage.getOrders(req.user!.id);
      res.json(orders);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });

  // Favorites routes
  app.get("/api/favorites", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const favorites = await storage.getFavorites(req.user!.id);
      res.json(favorites);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch favorites" });
    }
  });

  app.post("/api/favorites", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { bookId } = insertFavoriteSchema.parse({ ...req.body, userId: req.user!.id });
      
      // Check if already favorited (for UX)
      const alreadyFavorited = await storage.isFavorite(req.user!.id, bookId);
      if (alreadyFavorited) {
        return res.json({ success: true, message: "Already in favorites" });
      }
      
      const favorite = await storage.addToFavorites(req.user!.id, bookId);
      res.json(favorite);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      // Handle unique constraint violation (code 23505)
      if ((error as any).code === '23505') {
        return res.json({ success: true, message: "Already in favorites" });
      }
      res.status(500).json({ error: "Failed to add to favorites" });
    }
  });

  app.delete("/api/favorites/:bookId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      await storage.removeFromFavorites(req.user!.id, req.params.bookId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to remove from favorites" });
    }
  });

  app.get("/api/favorites/check/:bookId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const isFavorite = await storage.isFavorite(req.user!.id, req.params.bookId);
      res.json({ isFavorite });
    } catch (error) {
      res.status(500).json({ error: "Failed to check favorite status" });
    }
  });

  // Recently Viewed routes
  app.get("/api/recently-viewed", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      // Validate and clamp limit parameter (1-50)
      let limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      if (isNaN(limit) || limit < 1) limit = 1;
      if (limit > 50) limit = 50;
      
      const recentlyViewed = await storage.getRecentlyViewed(req.user!.id, limit);
      res.json(recentlyViewed);
    } catch (error) {
      console.error("Error fetching recently viewed:", error);
      res.status(500).json({ error: "Failed to fetch recently viewed books" });
    }
  });

  app.post("/api/recently-viewed/:bookId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const bookId = req.params.bookId;
      const userId = req.user!.id;
      
      // Validate that book exists
      const book = await storage.getBook(bookId);
      if (!book) {
        return res.status(404).json({ error: "Book not found" });
      }
      
      // Check if user is authorized to view this book
      const isOwner = book.authorId === userId;
      const isPublic = book.accessType === "unlimited" || book.accessType === "limited";
      
      // Check if user has purchased the book (if not owner and not public)
      let isPurchased = false;
      if (!isOwner && !isPublic) {
        const orders = await storage.getUserOrders(userId);
        isPurchased = orders.some(order => 
          order.items?.some(item => item.bookId === bookId)
        );
      }
      
      // User must either own the book, have it be public, or have purchased it
      if (!isOwner && !isPublic && !isPurchased) {
        return res.status(403).json({ error: "Not authorized to view this book" });
      }
      
      // Record the view
      const record = await storage.recordRecentlyViewed(userId, bookId);
      if (!record) {
        return res.status(500).json({ error: "Failed to save view record" });
      }
      
      res.json(record);
    } catch (error) {
      console.error("Error recording view:", error);
      res.status(500).json({ error: "Failed to record view" });
    }
  });

  // Analytics routes
  app.get("/api/analytics/books", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const userId = req.session.userId;
      
      // Get user to check if admin
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(403).json({ error: "User not found" });
      }
      
      // Only allow admin and content creators (not Readers)
      if (!user.isAdmin && user.userType === "Reader") {
        return res.status(403).json({ error: "Not authorized" });
      }

      const startMonth = req.query.startMonth as string || "2025-10";
      const endMonth = req.query.endMonth as string || new Date().toISOString().slice(0, 7);
      
      // Convert month strings to date ranges
      const startDate = new Date(startMonth + "-01");
      const endDate = new Date(endMonth + "-01");
      endDate.setMonth(endDate.getMonth() + 1); // End of the month

      // Get books: admin sees all public books, non-admin sees their own + shared books
      let booksToAnalyze: Book[];
      if (user.isAdmin) {
        const allBooks = await storage.getBooks(undefined, true);
        booksToAnalyze = allBooks.filter(book => book.isPublic);
      } else {
        // Non-admin authors see their own books
        const userBooks = await storage.getBooks(userId, false);
        const publicUserBooks = userBooks.filter(book => book.isPublic);
        
        // Also get books shared with them
        const sharedBooks = await storage.getSharesForUser(userId);
        const sharedBookIds = new Set(sharedBooks.map(share => share.bookId));
        
        booksToAnalyze = [...publicUserBooks];
        
        // Add shared books (avoiding duplicates)
        const userBookIds = new Set(publicUserBooks.map(b => b.id));
        if (sharedBookIds.size > 0) {
          for (const bookId of sharedBookIds) {
            if (!userBookIds.has(bookId)) {
              const sharedBook = await storage.getBook(bookId);
              if (sharedBook && sharedBook.isPublic) {
                booksToAnalyze.push(sharedBook);
              }
            }
          }
        }
      }

      const analytics = await Promise.all(booksToAnalyze.map(async (book) => {
        // Count reads
        const readEvents = await getDb()
          .select({ count: sql<number>`count(*)` })
          .from(bookReadEvents)
          .where(and(
            eq(bookReadEvents.bookId, book.id),
            gte(bookReadEvents.openedAt, startDate),
            lt(bookReadEvents.openedAt, endDate)
          ));
        const reads = Number(readEvents[0]?.count || 0);

        // Count cart additions from cart events
        const cartAdditions = await getDb()
          .select({ count: sql<number>`count(*)` })
          .from(bookCartEvents)
          .where(and(
            eq(bookCartEvents.bookId, book.id),
            gte(bookCartEvents.addedAt, startDate),
            lt(bookCartEvents.addedAt, endDate)
          ));
        const cartAdds = Number(cartAdditions[0]?.count || 0);

        // Count purchases and calculate revenue
        const purchases = await getDb()
          .select({ 
            count: sql<number>`count(*)`,
            revenue: sql<number>`sum(cast(${orderItems.price} as decimal))`
          })
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(and(
            eq(orderItems.bookId, book.id),
            gte(orders.createdAt, startDate),
            lt(orders.createdAt, endDate)
          ));
        
        const purchaseCount = Number(purchases[0]?.count || 0);
        const revenue = Number(purchases[0]?.revenue || 0);

        return {
          bookId: book.id,
          bookTitle: book.title,
          reads,
          cartAdditions: cartAdds,
          purchases: purchaseCount,
          revenue
        };
      }));

      res.json(analytics);
    } catch (error) {
      console.error("Analytics error:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Admin Analytics Routes - Revenue Report (by Category)
  app.get("/api/admin/analytics/revenue", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const startMonth = req.query.startMonth as string || "2025-10";
      const endMonth = req.query.endMonth as string || new Date().toISOString().slice(0, 7);
      
      // Convert month strings to date ranges
      const startDate = new Date(startMonth + "-01");
      const endDate = new Date(endMonth + "-01");
      endDate.setMonth(endDate.getMonth() + 1);

      // Get all public books
      const allBooks = await storage.getBooks(undefined, true);
      const publicBooks = allBooks.filter(book => book.isPublic);

      // Group books by category
      const booksByCategory: Record<string, typeof publicBooks> = {};
      publicBooks.forEach(book => {
        const category = book.category || "Uncategorized";
        if (!booksByCategory[category]) {
          booksByCategory[category] = [];
        }
        booksByCategory[category].push(book);
      });

      // Calculate analytics for each category
      const categoryAnalytics = await Promise.all(
        Object.entries(booksByCategory).map(async ([category, booksInCategory]) => {
          const bookAnalytics = await Promise.all(booksInCategory.map(async (book) => {
            // Count reads
            const readEvents = await getDb()
              .select({ count: sql<number>`count(*)` })
              .from(bookReadEvents)
              .where(and(
                eq(bookReadEvents.bookId, book.id),
                gte(bookReadEvents.openedAt, startDate),
                lt(bookReadEvents.openedAt, endDate)
              ));
            const reads = Number(readEvents[0]?.count || 0);

            // Count cart additions
            const cartAdditions = await getDb()
              .select({ count: sql<number>`count(*)` })
              .from(bookCartEvents)
              .where(and(
                eq(bookCartEvents.bookId, book.id),
                gte(bookCartEvents.addedAt, startDate),
                lt(bookCartEvents.addedAt, endDate)
              ));
            const cartAdds = Number(cartAdditions[0]?.count || 0);

            // Count purchases and revenue
            const purchases = await getDb()
              .select({ 
                count: sql<number>`count(*)`,
                revenue: sql<number>`sum(cast(${orderItems.price} as decimal))`
              })
              .from(orderItems)
              .innerJoin(orders, eq(orderItems.orderId, orders.id))
              .where(and(
                eq(orderItems.bookId, book.id),
                gte(orders.createdAt, startDate),
                lt(orders.createdAt, endDate)
              ));
            
            const purchaseCount = Number(purchases[0]?.count || 0);
            const revenue = Number(purchases[0]?.revenue || 0);

            return {
              bookId: book.id,
              bookTitle: book.title,
              reads,
              cartAdditions: cartAdds,
              purchases: purchaseCount,
              revenue
            };
          }));

          // Calculate category totals
          const categoryTotals = bookAnalytics.reduce((acc, book) => ({
            reads: acc.reads + book.reads,
            cartAdditions: acc.cartAdditions + book.cartAdditions,
            purchases: acc.purchases + book.purchases,
            revenue: acc.revenue + book.revenue,
          }), { reads: 0, cartAdditions: 0, purchases: 0, revenue: 0 });

          return {
            category,
            ...categoryTotals,
            books: bookAnalytics
          };
        })
      );

      res.json(categoryAnalytics);
    } catch (error) {
      console.error("Admin revenue analytics error:", error);
      res.status(500).json({ error: "Failed to fetch revenue analytics" });
    }
  });

  // Admin Analytics Routes - Usage Report (API Usage)
  app.get("/api/admin/analytics/usage", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const startMonth = req.query.startMonth as string || "2025-10";
      const endMonth = req.query.endMonth as string || new Date().toISOString().slice(0, 7);
      
      // Convert month strings to date ranges
      const startDate = new Date(startMonth + "-01");
      const endDate = new Date(endMonth + "-01");
      endDate.setMonth(endDate.getMonth() + 1);

      // Get usage data from database
      const { apiUsage } = await import("@shared/schema");
      const usageData = await getDb()
        .select({
          integration: apiUsage.integration,
          totalCalls: sql<number>`sum(${apiUsage.callCount})`,
          totalRequestSize: sql<number>`sum(${apiUsage.requestSize})`,
          totalResponseSize: sql<number>`sum(${apiUsage.responseSize})`
        })
        .from(apiUsage)
        .where(and(
          gte(apiUsage.createdAt, startDate),
          lt(apiUsage.createdAt, endDate)
        ))
        .groupBy(apiUsage.integration);

      // Format the data
      const formattedUsage = usageData.map(item => ({
        integration: item.integration,
        apiCalls: Number(item.totalCalls || 0),
        requestSize: Number(item.totalRequestSize || 0),
        responseSize: Number(item.totalResponseSize || 0),
        totalSize: Number(item.totalRequestSize || 0) + Number(item.totalResponseSize || 0)
      }));

      res.json(formattedUsage);
    } catch (error) {
      console.error("Admin usage analytics error:", error);
      res.status(500).json({ error: "Failed to fetch usage analytics" });
    }
  });

  // Admin Analytics Routes - Book Report (by Category)
  app.get("/api/admin/analytics/books", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      // Get all books (not filtered by date since we want current status)
      const allBooks = await storage.getBooks(undefined, true);

      // Group books by category
      const booksByCategory: Record<string, typeof allBooks> = {};
      allBooks.forEach(book => {
        const category = book.category || "Uncategorized";
        if (!booksByCategory[category]) {
          booksByCategory[category] = [];
        }
        booksByCategory[category].push(book);
      });

      // Calculate statistics for each category
      const categoryStats = Object.entries(booksByCategory).map(([category, booksInCategory]) => {
        const totalBooks = booksInCategory.length;
        const publicBooksInCategory = booksInCategory.filter(b => b.isPublic);
        const publicBooks = publicBooksInCategory.length;
        const pendingApproval = booksInCategory.filter(b => b.approvalStatus === "pending_approval").length;
        const rejected = booksInCategory.filter(b => b.approvalStatus === "rejected").length;
        const nonPublicBooks = booksInCategory.filter(b => 
          !b.isPublic && 
          b.approvalStatus !== "pending_approval" && 
          b.approvalStatus !== "rejected"
        ).length;
        
        // Calculate free and priced public books
        const freePublicBooks = publicBooksInCategory.filter(b => {
          const price = b.price;
          return !price || price === "0" || price === "0.00" || parseFloat(price) === 0;
        }).length;
        const pricedPublicBooks = publicBooksInCategory.filter(b => {
          const price = b.price;
          return price && parseFloat(price) > 0;
        }).length;

        return {
          category,
          totalBooks,
          publicBooks,
          nonPublicBooks,
          pendingApproval,
          rejected,
          freePublicBooks,
          pricedPublicBooks
        };
      });

      // Sort by category name
      categoryStats.sort((a, b) => a.category.localeCompare(b.category));

      // Calculate overall totals (each book belongs to exactly one category)
      const totalBooks = allBooks.length;
      const publicBooksAll = allBooks.filter(b => b.isPublic);
      const publicBooks = publicBooksAll.length;
      const pendingApproval = allBooks.filter(b => b.approvalStatus === "pending_approval").length;
      const rejected = allBooks.filter(b => b.approvalStatus === "rejected").length;
      const nonPublicBooks = allBooks.filter(b => 
        !b.isPublic && 
        b.approvalStatus !== "pending_approval" && 
        b.approvalStatus !== "rejected"
      ).length;
      
      const freePublicBooks = publicBooksAll.filter(b => {
        const price = b.price;
        return !price || price === "0" || price === "0.00" || parseFloat(price) === 0;
      }).length;
      const pricedPublicBooks = publicBooksAll.filter(b => {
        const price = b.price;
        return price && parseFloat(price) > 0;
      }).length;

      res.json({
        totals: {
          totalBooks,
          publicBooks,
          nonPublicBooks,
          pendingApproval,
          rejected,
          freePublicBooks,
          pricedPublicBooks
        },
        byCategory: categoryStats
      });
    } catch (error) {
      console.error("Admin book analytics error:", error);
      res.status(500).json({ error: "Failed to fetch book analytics" });
    }
  });

  // Store narration audio for dialogue boxes
  app.post("/api/narration-audio", requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { bookId, pageId, dialogueId, audioUrl, text } = req.body;
      console.log("[Narration Audio] Received:", { bookId, pageId, dialogueId, audioUrl: audioUrl?.substring(0, 50) });

      if (bookId == null || !pageId || !dialogueId || !audioUrl) {
        console.log("[Narration Audio] Validation failed:", { 
          bookIdNull: bookId == null, 
          pageIdMissing: !pageId, 
          dialogueIdMissing: !dialogueId, 
          audioUrlMissing: !audioUrl 
        });
        return res.status(400).json({ error: "Missing required fields" });
      }

      const db = getDb();
      const { sectionPages, books } = await import("@shared/schema");

      let images: any[] = [];
      let isCoverPage = false;
      let targetId = pageId;

      // Check if this is a cover page (pageId starts with "cover-")
      if (pageId.startsWith('cover-')) {
        isCoverPage = true;
        // Get images from the book's coverImages
        const booksList = await db.select().from(books).where(eq(books.id, bookId));
        if (booksList.length === 0) {
          return res.status(404).json({ error: "Book not found" });
        }
        images = booksList[0].coverImages || [];
      } else {
        // Regular page - get from sectionPages
        const pages = await db.select().from(sectionPages).where(eq(sectionPages.id, pageId));
        if (pages.length === 0) {
          return res.status(404).json({ error: "Page not found" });
        }
        images = pages[0].images || [];
        targetId = pages[0].id;
      }
      
      // Find all images in this dialogue group by dialogueId
      let dialogueGroupImages = images.filter((img: any) => 
        img.isDialogueBox && img.dialogueId === dialogueId
      );

      // If no images found with this dialogueId, it might be a generated ID
      // Try to find dialogue boxes by matching text (text layer only)
      let matchedOrder: number | null = null;
      if (dialogueGroupImages.length === 0 && text) {
        const textLayer = images.find((img: any) => 
          img.isDialogueBox && img.layerType === 'text' && img.dialogueText === text && !img.dialogueId
        );
        
        if (!textLayer) {
          return res.status(404).json({ error: "Dialogue box not found" });
        }
        
        // Found the text layer - now find ALL layers with the same order (box + text)
        matchedOrder = textLayer.order;
        dialogueGroupImages = images.filter((img: any) => 
          img.isDialogueBox && img.order === matchedOrder
        );
      }

      // Update all images in this dialogue group with the dialogueId and narration audio
      const updatedImages = images.map((img: any) => {
        const isTargetDialogue = img.isDialogueBox && (
          img.dialogueId === dialogueId || 
          (matchedOrder !== null && img.order === matchedOrder) ||
          (dialogueGroupImages.some((dImg: any) => dImg === img))
        );
        
        if (isTargetDialogue) {
          return {
            ...img,
            dialogueId: dialogueId, // Persist the dialogueId to group box + text
            voiceFileUrl: audioUrl,
            voiceSourceType: 'audio_file' as const
          };
        }
        return img;
      });

      // Save the updated images array back to the correct location
      if (isCoverPage) {
        // Save to book's coverImages
        await db.update(books)
          .set({ coverImages: updatedImages })
          .where(eq(books.id, bookId));
      } else {
        // Save to section page's images
        await db.update(sectionPages)
          .set({ images: updatedImages })
          .where(eq(sectionPages.id, targetId));
      }

      res.json({ success: true, message: "Narration audio stored successfully" });
    } catch (error) {
      console.error("Error storing narration audio:", error);
      res.status(500).json({ error: "Failed to store narration audio" });
    }
  });

  // Report Builder API Endpoints (Admin Only)
  
  // Get available tables and their metadata
  app.get("/api/reports/tables", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const tables = [
        { name: "users", label: "Users", description: "User accounts and profiles" },
        { name: "books", label: "Books", description: "Published books and stories" },
        { name: "sections", label: "Sections", description: "Book sections" },
        { name: "section_pages", label: "Section Pages", description: "Pages within sections" },
        { name: "characters", label: "Characters", description: "Character voice assignments" },
        { name: "sound_effects", label: "Sound Effects", description: "Sound effect library" },
        { name: "reading_progress", label: "Reading Progress", description: "User reading progress" },
        { name: "book_ratings", label: "Book Ratings", description: "User book ratings" },
        { name: "book_comments", label: "Book Comments", description: "User book comments" },
        { name: "favorites", label: "Favorites", description: "User favorite books" },
        { name: "cart_items", label: "Cart Items", description: "Shopping cart items" },
        { name: "orders", label: "Orders", description: "User orders" },
        { name: "order_items", label: "Order Items", description: "Items in orders" },
        { name: "book_read_events", label: "Book Read Events", description: "Book reading events" },
        { name: "book_cart_events", label: "Book Cart Events", description: "Book cart addition events" },
        { name: "api_usage", label: "API Usage", description: "External API usage tracking" },
        { name: "notifications", label: "Notifications", description: "User notifications" },
        { name: "user_book_access", label: "User Book Access", description: "User book access permissions" },
      ];
      
      res.json(tables);
    } catch (error) {
      console.error("Error fetching tables:", error);
      res.status(500).json({ error: "Failed to fetch tables" });
    }
  });

  // Get fields for a specific table
  app.get("/api/reports/tables/:tableName/fields", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const { tableName } = req.params;
      
      // Query the information schema to get column information
      const db = getDb();
      const fields = await db.execute(sql`
        SELECT column_name, data_type, is_nullable
        FROM information_schema.columns
        WHERE table_name = ${tableName}
        ORDER BY ordinal_position
      `);
      
      const formattedFields = (Array.isArray(fields) ? fields : []).map((row: any) => ({
        name: row.column_name,
        type: row.data_type,
        nullable: row.is_nullable === 'YES',
        label: row.column_name.split('_').map((word: string) => 
          word.charAt(0).toUpperCase() + word.slice(1)
        ).join(' ')
      }));
      
      res.json(formattedFields);
    } catch (error) {
      console.error("Error fetching fields:", error);
      res.status(500).json({ error: "Failed to fetch fields" });
    }
  });

  // Get possible joins for a table
  app.get("/api/reports/tables/:tableName/joins", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const { tableName } = req.params;
      
      // Define common table relationships
      const relationships: Record<string, Array<{toTable: string, fromField: string, toField: string, label: string}>> = {
        books: [
          { toTable: "users", fromField: "author_id", toField: "id", label: "Author (User)" },
          { toTable: "sections", fromField: "id", toField: "book_id", label: "Sections" },
          { toTable: "book_ratings", fromField: "id", toField: "book_id", label: "Ratings" },
          { toTable: "book_comments", fromField: "id", toField: "book_id", label: "Comments" },
          { toTable: "favorites", fromField: "id", toField: "book_id", label: "Favorites" },
          { toTable: "order_items", fromField: "id", toField: "book_id", label: "Order Items" },
          { toTable: "book_read_events", fromField: "id", toField: "book_id", label: "Read Events" },
          { toTable: "book_cart_events", fromField: "id", toField: "book_id", label: "Cart Events" },
        ],
        sections: [
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
          { toTable: "section_pages", fromField: "id", toField: "section_id", label: "Pages" },
        ],
        section_pages: [
          { toTable: "sections", fromField: "section_id", toField: "id", label: "Section" },
        ],
        users: [
          { toTable: "books", fromField: "id", toField: "author_id", label: "Authored Books" },
          { toTable: "orders", fromField: "id", toField: "user_id", label: "Orders" },
          { toTable: "favorites", fromField: "id", toField: "user_id", label: "Favorites" },
          { toTable: "book_ratings", fromField: "id", toField: "user_id", label: "Ratings" },
          { toTable: "book_comments", fromField: "id", toField: "user_id", label: "Comments" },
        ],
        orders: [
          { toTable: "users", fromField: "user_id", toField: "id", label: "User" },
          { toTable: "order_items", fromField: "id", toField: "order_id", label: "Order Items" },
        ],
        order_items: [
          { toTable: "orders", fromField: "order_id", toField: "id", label: "Order" },
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
        ],
        favorites: [
          { toTable: "users", fromField: "user_id", toField: "id", label: "User" },
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
        ],
        book_ratings: [
          { toTable: "users", fromField: "user_id", toField: "id", label: "User" },
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
        ],
        book_comments: [
          { toTable: "users", fromField: "user_id", toField: "id", label: "User" },
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
        ],
        book_read_events: [
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
        ],
        book_cart_events: [
          { toTable: "books", fromField: "book_id", toField: "id", label: "Book" },
        ],
      };
      
      const joins = relationships[tableName] || [];
      res.json(joins);
    } catch (error) {
      console.error("Error fetching joins:", error);
      res.status(500).json({ error: "Failed to fetch joins" });
    }
  });

  // Execute a custom report query
  app.post("/api/reports/execute", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const { primaryTable, joins = [], fields, groupByFields = [], orderByField, orderByDirection = "asc" } = req.body;
      
      if (!primaryTable || !fields || fields.length === 0) {
        return res.status(400).json({ error: "Primary table and fields are required" });
      }
      
      const db = getDb();
      
      // Build the SELECT clause
      const selectParts = fields.map((field: any) => {
        const fullFieldName = `${field.table}.${field.field}`;
        if (field.summaryFunction && field.summaryFunction !== "none") {
          const func = field.summaryFunction.toUpperCase();
          const alias = field.alias || `${func}_${field.field}`;
          return `${func}(${fullFieldName}) as "${alias}"`;
        } else {
          const alias = field.alias || field.field;
          return `${fullFieldName} as "${alias}"`;
        }
      });
      
      // Start building the query as a string
      let queryString = `SELECT ${selectParts.join(', ')} FROM ${primaryTable}`;
      
      // Add JOINs
      for (const join of joins) {
        const joinType = join.joinType.toUpperCase();
        queryString += ` ${joinType} JOIN ${join.table} ON ${join.leftTable}.${join.leftField} = ${join.table}.${join.rightField}`;
      }
      
      // Add GROUP BY if there are summary functions
      const hasSummaryFunctions = fields.some((f: any) => f.summaryFunction && f.summaryFunction !== "none");
      if (hasSummaryFunctions && groupByFields.length > 0) {
        const groupByClause = groupByFields.join(', ');
        queryString += ` GROUP BY ${groupByClause}`;
      }
      
      // Add ORDER BY
      if (orderByField) {
        queryString += ` ORDER BY ${orderByField} ${orderByDirection}`;
      }
      
      // Log the query for debugging
      console.log("Executing SQL query:", queryString);
      
      // Execute the query
      const result = await db.execute(sql.raw(queryString));
      
      // With postgres library, result is an array directly
      // However, db.execute might return the raw result object
      const rows = Array.isArray(result) ? result : (result as any).rows || [];
      
      console.log("Query result:", { rowCount: rows.length, rows });
      
      res.json({
        data: rows,
        rowCount: rows.length
      });
    } catch (error) {
      console.error("Error executing report:", error);
      res.status(500).json({ error: "Failed to execute report" });
    }
  });

  // Save a report configuration
  app.post("/api/reports/save", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const reportData = insertSavedReportSchema.parse({
        ...req.body,
        createdBy: req.user.id
      });
      
      const db = getDb();
      const { savedReports } = await import("@shared/schema");
      
      const result = await db.insert(savedReports).values(reportData).returning();
      
      res.json(result[0]);
    } catch (error) {
      console.error("Error saving report:", error);
      res.status(500).json({ error: "Failed to save report" });
    }
  });

  // Get all saved reports
  app.get("/api/reports/saved", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const { savedReports } = await import("@shared/schema");
      
      const reports = await db.select().from(savedReports).orderBy(savedReports.createdAt);
      
      res.json(reports);
    } catch (error) {
      console.error("Error fetching saved reports:", error);
      res.status(500).json({ error: "Failed to fetch saved reports" });
    }
  });

  // Get a specific saved report
  app.get("/api/reports/saved/:id", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const { savedReports } = await import("@shared/schema");
      
      const report = await db.select().from(savedReports).where(eq(savedReports.id, req.params.id));
      
      if (report.length === 0) {
        return res.status(404).json({ error: "Report not found" });
      }
      
      res.json(report[0]);
    } catch (error) {
      console.error("Error fetching report:", error);
      res.status(500).json({ error: "Failed to fetch report" });
    }
  });

  // Delete a saved report
  app.delete("/api/reports/saved/:id", requireAuth as any, requireAdmin as any, async (req: AuthRequest, res) => {
    try {
      const db = getDb();
      const { savedReports } = await import("@shared/schema");
      
      await db.delete(savedReports).where(eq(savedReports.id, req.params.id));
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting report:", error);
      res.status(500).json({ error: "Failed to delete report" });
    }
  });

  // Get quiz result for a user and book
  app.get("/api/books/:bookId/quiz-result", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { bookId } = req.params;
      const db = getDb();
      const { quizResults, books } = await import("@shared/schema");
      
      // Support both authenticated and unauthenticated users
      const userId = req.user?.id || null;
      
      if (!userId) {
        return res.json({ result: null });
      }
      
      const results = await db
        .select()
        .from(quizResults)
        .where(and(
          eq(quizResults.bookId, bookId),
          eq(quizResults.userId, userId)
        ))
        .limit(1);
      
      if (results.length === 0) {
        return res.json({ result: null });
      }
      
      const result = results[0];
      
      res.json({ 
        result,
        canRetake: true,
        hoursUntilRetake: 0
      });
    } catch (error) {
      console.error("Error fetching quiz result:", error);
      res.status(500).json({ error: "Failed to fetch quiz result" });
    }
  });

  // Get quiz result for a specific child user and book (for parents viewing child progress)
  app.get("/api/books/:bookId/quiz-result/:childUserId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { bookId, childUserId } = req.params;
      const db = getDb();
      const { quizResults } = await import("@shared/schema");
      
      // Verify that the requesting user is the parent of the child
      const child = await storage.getUser(childUserId);
      if (!child || child.parentUserId !== req.user?.id) {
        return res.status(403).json({ error: "Not authorized to view this child's progress" });
      }
      
      const results = await db
        .select()
        .from(quizResults)
        .where(and(
          eq(quizResults.bookId, bookId),
          eq(quizResults.userId, childUserId)
        ))
        .limit(1);
      
      if (results.length === 0) {
        return res.json({ result: null });
      }
      
      const result = results[0];
      
      res.json({ 
        result,
        canRetake: true,
        hoursUntilRetake: 0
      });
    } catch (error) {
      console.error("Error fetching child quiz result:", error);
      res.status(500).json({ error: "Failed to fetch child quiz result" });
    }
  });

  // Save quiz result
  app.post("/api/books/:bookId/quiz-result", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { bookId } = req.params;
      const { score, totalQuestions } = req.body;
      const db = getDb();
      const { quizResults } = await import("@shared/schema");
      
      // Support both authenticated and unauthenticated users
      const userId = req.user?.id || null;
      
      if (typeof score !== 'number' || typeof totalQuestions !== 'number') {
        return res.status(400).json({ error: "Score and totalQuestions are required" });
      }
      
      // Calculate percentage
      const percentage = Math.round((score / totalQuestions) * 100);
      
      // Check if user already has a result for this book
      const existingResults = userId ? await db
        .select()
        .from(quizResults)
        .where(and(
          eq(quizResults.bookId, bookId),
          eq(quizResults.userId, userId)
        ))
        .limit(1) : [];
      
      let quizResultId: string;
      let isNewHighScore = false;
      let pointsEarned = 0;
      
      if (existingResults.length > 0) {
        // Update only if new score is higher
        const existingResult = existingResults[0];
        const existingPercentage = Math.round((existingResult.score / existingResult.totalQuestions) * 100);
        
        if (score > existingResult.score) {
          await db
            .update(quizResults)
            .set({ 
              score, 
              totalQuestions,
              createdAt: new Date() // Update timestamp
            })
            .where(eq(quizResults.id, existingResult.id));
          
          quizResultId = existingResult.id;
          isNewHighScore = true;
          
          // Award points for new high score if user is a child account
          if (userId && req.user?.parentUserId) {
            const ranges = await storage.getPointsRanges(userId);
            const matchingRange = ranges.find(r => percentage >= r.fromPercentage && percentage <= r.toPercentage);
            
            if (matchingRange) {
              pointsEarned = matchingRange.pointsValue;
              await storage.updateChildPoints(userId, pointsEarned);
              await storage.createQuizPointsHistory({
                childUserId: userId,
                bookId,
                quizResultId: existingResult.id,
                pointsEarned,
                score,
                percentage,
              });
            }
          }
          
          return res.json({ 
            result: { ...existingResult, score, totalQuestions, createdAt: new Date() },
            isNewHighScore: true,
            pointsEarned
          });
        } else {
          return res.json({ 
            result: existingResult,
            isNewHighScore: false,
            pointsEarned: 0
          });
        }
      }
      
      // Insert new result
      const newResults = await db
        .insert(quizResults)
        .values({ userId, bookId, score, totalQuestions })
        .returning();
      
      quizResultId = newResults[0].id;
      isNewHighScore = true;
      
      // Award points for first time taking quiz if user is a child account
      if (userId && req.user?.parentUserId) {
        const ranges = await storage.getPointsRanges(userId);
        const matchingRange = ranges.find(r => percentage >= r.fromPercentage && percentage <= r.toPercentage);
        
        if (matchingRange) {
          pointsEarned = matchingRange.pointsValue;
          await storage.updateChildPoints(userId, pointsEarned);
          await storage.createQuizPointsHistory({
            childUserId: userId,
            bookId,
            quizResultId,
            pointsEarned,
            score,
            percentage,
          });
        }
      }
      
      // Check if completing this quiz completes any assigned reading lists
      if (userId && req.user?.parentUserId) {
        try {
          const listsContainingBook = await storage.getReadingListsContainingBook(bookId);
          
          for (const list of listsContainingBook) {
            // Check if this reading list is assigned to the user
            const assignment = await db
              .select()
              .from(readingListAssignments)
              .where(
                and(
                  eq(readingListAssignments.readingListId, list.id),
                  eq(readingListAssignments.childUserId, userId)
                )
              )
              .limit(1);
            
            if (assignment.length === 0) continue;
            
            // Check if list is now complete
            const isComplete = await storage.isReadingListComplete(list.id, userId);
            
            if (isComplete && list.pointBonus && list.pointBonus > 0) {
              // Check if bonus has already been awarded for this list
              const existingBonus = await storage.getListCompletionBonus(userId, list.id);
              
              if (!existingBonus) {
                // Award bonus points for completing the list (only once per list per child)
                await storage.updateChildPoints(userId, list.pointBonus);
                await storage.createListCompletionBonus({
                  childUserId: userId,
                  readingListId: list.id,
                  bonusPoints: list.pointBonus,
                });
              }
            }
          }
        } catch (error) {
          console.error("Error checking for list completion bonus:", error);
          // Don't fail the request if list bonus calculation fails
        }
      }
      
      res.json({ 
        result: newResults[0],
        isNewHighScore: true,
        pointsEarned
      });
    } catch (error) {
      console.error("Error saving quiz result:", error);
      res.status(500).json({ error: "Failed to save quiz result" });
    }
  });

  // Generate reading comprehension quiz using Gemini API
  app.post("/api/books/:bookId/generate-quiz", async (req: AuthRequest, res) => {
    try {
      const { bookId } = req.params;
      const { storyContent, forceRegenerate, targetLanguage } = req.body;

      if (!storyContent || typeof storyContent !== 'string') {
        return res.status(400).json({ error: "Story content is required" });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Gemini API key not configured" });
      }
      
      // Check if user has already taken the quiz
      const db = getDb();
      const { quizResults, books } = await import("@shared/schema");
      const userId = req.user?.id || null;
      
      if (userId && !forceRegenerate) {
        const existingResults = await db
          .select()
          .from(quizResults)
          .where(and(
            eq(quizResults.bookId, bookId),
            eq(quizResults.userId, userId)
          ))
          .limit(1);
        
        if (existingResults.length > 0) {
          // Allow retaking quiz without time limit
        }
      }

      // Build prompt with language instruction if targetLanguage is provided
      let prompt = `Generate a reading comprehension quiz based on the following story.`;
      if (targetLanguage && targetLanguage !== 'en') {
        prompt += `\n\nIMPORTANT: Generate ALL questions, answer options, and explanations in the language with code "${targetLanguage}". Do NOT use English.`;
      }
      prompt += `\n\nStory:\n${storyContent}`;

      const requestBody = {
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          response_mime_type: "application/json",
          response_schema: {
            type: "OBJECT",
            properties: {
              questions: {
                type: "ARRAY",
                items: {
                  type: "OBJECT",
                  properties: {
                    id: { type: "INTEGER", description: "Unique identifier for the question" },
                    question: { type: "STRING", description: "The question text based on the story" },
                    options: { 
                      type: "ARRAY", 
                      items: { type: "STRING" },
                      description: "An array of 4 possible answers. Just the text, no labels like A) or B)."
                    },
                    correctAnswerIndex: { 
                      type: "INTEGER", 
                      description: "The zero-based index of the correct answer in the options array"
                    },
                    explanation: { 
                      type: "STRING", 
                      description: "A brief explanation of why this is the correct answer, with a quote from the story if possible"
                    }
                  },
                  required: ["id", "question", "options", "correctAnswerIndex", "explanation"]
                }
              }
            },
            required: ["questions"]
          }
        }
      };

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody)
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini API error:', errorText);
        
        // Handle quota exhaustion specifically
        if (response.status === 429) {
          return res.status(429).json({ 
            error: "Quiz generation is currently unavailable due to high demand. Please try again in a few minutes.",
            retryAfter: 30
          });
        }
        
        return res.status(response.status).json({ error: "Failed to generate quiz from Gemini API" });
      }

      const data = await response.json();
      
      // Extract the quiz from the response
      const quizText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!quizText) {
        return res.status(500).json({ error: "No quiz generated" });
      }

      const quiz = JSON.parse(quizText);
      
      // Log API usage
      const requestSize = JSON.stringify(requestBody).length;
      const responseSize = JSON.stringify(data).length;
      await logApiUsage('gemini-quiz', requestSize, responseSize);

      res.json(quiz);
    } catch (error) {
      console.error("Error generating quiz:", error);
      res.status(500).json({ error: "Failed to generate quiz" });
    }
  });

  // Reading Lists routes
  app.get("/api/reading-lists", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      // For child accounts, return only lists they created (exclude assigned lists)
      const lists = await storage.getReadingLists(req.user!.id);
      
      // If this is a child account (has a parentUserId), only return lists they own
      // Assigned lists are fetched separately via /api/reading-lists/assigned-to-me
      if (req.user?.parentUserId) {
        // Child accounts should only see lists they created
        // Typically this will be empty, but we still return it for consistency
        res.json(lists);
      } else {
        // Parent accounts see all their created lists
        res.json(lists);
      }
    } catch (error) {
      console.error("Error fetching reading lists:", error);
      res.status(500).json({ error: "Failed to fetch reading lists" });
    }
  });

  // Get reading lists assigned to the current user (child account)
  app.get("/api/reading-lists/assigned-to-me", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const assignments = await storage.getChildReadingListAssignments(req.user!.id);
      
      // Enrich with list details and parent info
      const enrichedAssignments = await Promise.all(
        assignments.map(async (assignment: any) => {
          const list = await storage.getReadingList(assignment.readingListId);
          const parent = await storage.getUser(assignment.parentUserId);
          return {
            ...assignment,
            list,
            parentName: parent?.firstName || parent?.email || "Unknown",
          };
        })
      );
      
      res.json(enrichedAssignments);
    } catch (error) {
      console.error("Error fetching assigned reading lists:", error);
      res.status(500).json({ error: "Failed to fetch assigned reading lists" });
    }
  });

  // Get all assignments for parent user (to identify which lists have been assigned)
  app.get("/api/reading-lists/all-assignments", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (req.user?.userType !== "Family/Team Account") {
        return res.status(403).json({ error: "Only parent accounts can view all assignments" });
      }
      
      const assignments = await storage.getParentAllAssignments(req.user!.id);
      res.json(assignments);
    } catch (error) {
      console.error("Error fetching all assignments:", error);
      res.status(500).json({ error: "Failed to fetch all assignments" });
    }
  });

  app.post("/api/reading-lists", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { listName } = req.body;
      if (!listName || typeof listName !== "string") {
        return res.status(400).json({ error: "List name is required" });
      }
      const list = await storage.createReadingList(req.user!.id, listName);
      res.json(list);
    } catch (error) {
      console.error("Error creating reading list:", error);
      res.status(500).json({ error: "Failed to create reading list" });
    }
  });

  app.patch("/api/reading-lists/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to edit this list" });
      }
      const updatedList = await storage.updateReadingList(req.params.id, req.body);
      res.json(updatedList);
    } catch (error) {
      console.error("Error updating reading list:", error);
      res.status(500).json({ error: "Failed to update reading list" });
    }
  });

  app.get("/api/reading-lists/:id/books", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      
      // Check if user is the owner or has been assigned this list
      const isOwner = list.userId === req.user!.id;
      let isAssigned = false;
      if (!isOwner) {
        const assignments = await storage.getChildReadingListAssignments(req.user!.id);
        isAssigned = assignments.some(a => a.readingListId === req.params.id);
      }
      
      if (!isOwner && !isAssigned) {
        return res.status(403).json({ error: "Not authorized to view this list" });
      }
      
      const items = await storage.getReadingListItems(req.params.id);
      console.log("Reading list items result:", items);
      res.json(items);
    } catch (error) {
      console.error("Error fetching reading list items:", error);
      res.status(500).json({ error: "Failed to fetch reading list items" });
    }
  });

  app.post("/api/reading-lists/:id/books", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { bookId } = req.body;
      if (!bookId) {
        return res.status(400).json({ error: "Book ID is required" });
      }
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to edit this list" });
      }
      
      // Check if this list has been assigned to any children
      const assignments = await storage.getListAssignmentsForChildren(req.params.id);
      if (assignments.length > 0) {
        return res.status(403).json({ error: "Cannot add books to a list that has been assigned to children" });
      }
      
      const item = await storage.addBookToReadingList(req.params.id, bookId);
      res.json(item);
    } catch (error) {
      console.error("Error adding book to reading list:", error);
      res.status(500).json({ error: "Failed to add book to reading list" });
    }
  });

  app.delete("/api/reading-lists/:id/books/:bookId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to edit this list" });
      }
      await storage.removeBookFromReadingList(req.params.id, req.params.bookId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to remove book from reading list" });
    }
  });

  app.delete("/api/reading-lists/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to delete this list" });
      }
      await storage.deleteReadingList(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete reading list" });
    }
  });

  // Assign reading list to children
  app.post("/api/reading-lists/:id/assign-children", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { childUserIds } = req.body;
      if (!childUserIds || !Array.isArray(childUserIds)) {
        return res.status(400).json({ error: "Invalid child user IDs" });
      }

      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to assign this list" });
      }

      // Verify all child IDs belong to this parent
      const children = await storage.getChildAccounts(req.user!.id);
      const childIds = new Set(children.map(c => c.id));
      for (const childId of childUserIds) {
        if (!childIds.has(childId)) {
          return res.status(403).json({ error: "Not authorized to assign to this child" });
        }
      }

      const assignments = await storage.assignReadingListToChildren(req.user!.id, req.params.id, childUserIds);
      res.json(assignments);
    } catch (error) {
      console.error("Error assigning reading list to children:", error);
      res.status(500).json({ error: "Failed to assign reading list to children" });
    }
  });

  // Get reading list assignments for a child
  app.get("/api/reading-lists/:id/child-assignments", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to view assignments" });
      }

      const assignments = await storage.getListAssignmentsForChildren(req.params.id);
      res.json(assignments);
    } catch (error) {
      res.status(500).json({ error: "Failed to get reading list assignments" });
    }
  });

  // Unassign reading list from a child
  app.delete("/api/reading-lists/:id/assign-children/:childId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const list = await storage.getReadingList(req.params.id);
      if (!list) {
        return res.status(404).json({ error: "Reading list not found" });
      }
      if (list.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to unassign this list" });
      }

      await storage.unassignReadingListFromChild(req.params.id, req.params.childId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to unassign reading list from child" });
    }
  });

  // Get parent user for child account
  app.get("/api/family/parent", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      if (!req.user!.parentUserId) {
        return res.status(404).json({ error: "Parent user not found" });
      }

      const parent = await storage.getUser(req.user!.parentUserId);
      if (!parent) {
        return res.status(404).json({ error: "Parent user not found" });
      }

      res.json(parent);
    } catch (error) {
      res.status(500).json({ error: "Failed to get parent user" });
    }
  });

  // Create message conversation
  app.post("/api/messages/conversations", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { participantIds, title } = req.body;
      
      if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
        return res.status(400).json({ error: "Invalid participants" });
      }

      // Create conversation
      const conversation = await storage.createMessageConversation({
        creatorId: req.user!.id,
        title: title || "Conversation",
      });

      // Add creator as participant
      await storage.addMessageParticipant({
        conversationId: conversation.id,
        userId: req.user!.id,
      });

      // Add selected participants
      for (const userId of participantIds) {
        await storage.addMessageParticipant({
          conversationId: conversation.id,
          userId,
        });
      }

      res.json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  // Get user's conversations
  app.get("/api/messages/conversations", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const conversations = await storage.getUserConversations(req.user!.id);
      
      // Add unread message status and participants to each conversation
      const conversationsWithDetails = await Promise.all(
        conversations.map(async (conv) => {
          const conversationMessages = await storage.getConversationMessages(conv.id);
          
          // Check if there are any unread messages for this user in this conversation
          const unreadCount = await getDb()
            .select({ count: sql`count(*)` })
            .from(messageReadStatus)
            .where(
              and(
                inArray(messageReadStatus.messageId, conversationMessages.map(m => m.id)),
                eq(messageReadStatus.userId, req.user!.id),
                eq(messageReadStatus.isRead, false)
              )
            );
          
          const hasUnreadMessages = (unreadCount[0]?.count as number) > 0;
          
          // Get participants for this conversation
          const participantRecords = await getDb()
            .select({ userId: messageParticipants.userId })
            .from(messageParticipants)
            .where(eq(messageParticipants.conversationId, conv.id));
          
          // Fetch participant user details
          const participantUsers = await Promise.all(
            participantRecords.map(async (p) => {
              const user = await storage.getUser(p.userId);
              return user ? {
                id: user.id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
              } : null;
            })
          );
          
          return {
            ...conv,
            hasUnreadMessages,
            participants: participantUsers.filter(Boolean),
          };
        })
      );
      
      res.json(conversationsWithDetails);
    } catch (error) {
      res.status(500).json({ error: "Failed to get conversations" });
    }
  });

  // Send message
  app.post("/api/messages/send", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { conversationId, content } = req.body;

      if (!conversationId || !content) {
        return res.status(400).json({ error: "Missing conversationId or content" });
      }

      const message = await storage.sendMessage({
        conversationId,
        senderId: req.user!.id,
        content,
      });

      res.json(message);
    } catch (error) {
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  // Get conversation messages
  app.get("/api/messages/conversations/:id/messages", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const messages = await storage.getConversationMessages(req.params.id);
      
      // Add sender details to each message
      const messagesWithSender = await Promise.all(
        messages.map(async (msg) => {
          const senderUser = await storage.getUser(msg.senderId);
          return {
            ...msg,
            sender: senderUser ? {
              id: senderUser.id,
              firstName: senderUser.firstName,
              lastName: senderUser.lastName,
              email: senderUser.email,
            } : undefined,
          };
        })
      );
      
      res.json(messagesWithSender);
    } catch (error) {
      res.status(500).json({ error: "Failed to get conversation messages" });
    }
  });

  // Get unread message count
  app.get("/api/messages/unread-count", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const count = await storage.getUnreadMessageCount(req.user!.id);
      res.json({ count });
    } catch (error) {
      res.status(500).json({ error: "Failed to get unread message count" });
    }
  });

  // Mark conversation messages as read
  app.post("/api/messages/conversations/:id/mark-read", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      await storage.markConversationMessagesAsRead(req.params.id, req.user!.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to mark messages as read" });
    }
  });

  // Delete conversation (creator only)
  app.delete("/api/messages/conversations/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const conversation = await getDb()
        .select()
        .from(messageConversations)
        .where(eq(messageConversations.id, req.params.id));
      
      if (conversation.length === 0) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      
      if (conversation[0].creatorId !== req.user!.id) {
        return res.status(403).json({ error: "Only the creator can delete this conversation" });
      }
      
      await storage.deleteMessageConversation(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  // Clear conversation for user (hide from their list)
  app.post("/api/messages/conversations/:id/clear", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      // Verify user is a participant
      const isParticipant = await getDb()
        .select()
        .from(messageParticipants)
        .where(
          and(
            eq(messageParticipants.conversationId, req.params.id),
            eq(messageParticipants.userId, req.user!.id)
          )
        );
      
      if (isParticipant.length === 0) {
        return res.status(403).json({ error: "User is not a participant in this conversation" });
      }
      
      await storage.clearConversationForUser(req.params.id, req.user!.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error clearing conversation:", error);
      res.status(500).json({ error: "Failed to clear conversation" });
    }
  });

  // Reading Analysis - Per-page analysis with database storage
  app.post("/api/reading-analysis/analyze-page", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { audioBase64, pageText, pageNumber, bookId, durationSeconds, mimeType = 'audio/webm', totalWords } = req.body;

      if (!audioBase64 || !pageText || pageNumber === undefined || !bookId) {
        return res.status(400).json({ error: "Audio, page text, page number, and book ID are required" });
      }

      const apiKey = process.env.READING_ANALYSIS_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Reading analysis API key not configured" });
      }

      // Ensure clean base64 and mimeType
      const cleanedBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const cleanMimeType = mimeType.split(';')[0];

      const ai = new GoogleGenAI({ apiKey });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMimeType,
                data: cleanedBase64
              }
            },
            {
              text: `
You are an expert reading tutor for children. 
Analyze this audio recording of a child reading the page text below.

Page Text: "${pageText}"
Audio Duration: ${durationSeconds || 0} seconds.

Compare the audio strictly to the text.
Calculate:
1. Accuracy Percentage
2. Correct Words
3. Incorrect Words
4. WPM (Words Per Minute)
5. Feedback
6. Mispronounced Words

Return a valid JSON object.
`
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              accuracyPercentage: { type: Type.NUMBER },
              correctWords: { type: Type.NUMBER },
              incorrectWords: { type: Type.NUMBER },
              wpm: { type: Type.NUMBER },
              feedback: { type: Type.STRING },
              mispronouncedWords: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
              }
            }
          }
        }
      });

      const resultText = response.text;
      const result = JSON.parse(resultText || "{}");

      // Store result in database
      await storage.saveReadingAnalysisResult({
        userId: req.user!.id,
        bookId,
        pageNumber,
        accuracyPercentage: Math.round(result.accuracyPercentage || 0),
        correctWords: result.correctWords || 0,
        incorrectWords: result.incorrectWords || 0,
        wpm: Math.round(result.wpm || 0),
        feedback: result.feedback || "",
        mispronouncedWords: result.mispronouncedWords || [],
        totalWords: totalWords || 0
      });

      res.json(result);
    } catch (error) {
      console.error("Error analyzing page:", error);
      res.status(500).json({ error: "Failed to analyze page" });
    }
  });

  // Get all reading analysis results for a book
  app.get("/api/reading-analysis/results/:bookId", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const results = await storage.getReadingAnalysisResults(req.user!.id, req.params.bookId);
      res.json(results);
    } catch (error) {
      console.error("Error fetching analysis results:", error);
      res.status(500).json({ error: "Failed to fetch results" });
    }
  });

  // Reading Analysis - Analyze recorded audio against story text (legacy full-book)
  app.post("/api/reading-analysis/analyze", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { audioBase64, storyText, durationSeconds, mimeType = 'audio/webm' } = req.body;

      if (!audioBase64 || !storyText) {
        return res.status(400).json({ error: "Audio and story text are required" });
      }

      const apiKey = process.env.READING_ANALYSIS_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Reading analysis API key not configured" });
      }

      // Ensure clean base64 and mimeType (remove data URL headers and codecs)
      const cleanedBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const cleanMimeType = mimeType.split(';')[0];

      const ai = new GoogleGenAI({ apiKey });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMimeType,
                data: cleanedBase64
              }
            },
            {
              text: `
    You are an expert reading tutor for children. 
    Analyze the provided audio recording of a child reading the Reference Text below.
    
    Reference Text: "${storyText.substring(0, 50)}..." 
    Audio Duration: ${durationSeconds || 0} seconds.
    
    Compare the audio strictly to the text.
    Calculate:
    1. Accuracy Percentage
    2. Correct Words
    3. Incorrect Words
    4. WPM (Words Per Minute)
    5. Feedback
    6. Mispronounced Words
    
    Return the result as a valid JSON object.
    `
            }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              accuracyPercentage: { type: Type.NUMBER },
              correctWords: { type: Type.NUMBER },
              incorrectWords: { type: Type.NUMBER },
              wpm: { type: Type.NUMBER },
              feedback: { type: Type.STRING },
              mispronouncedWords: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
              }
            }
          }
        }
      });

      const resultText = response.text;
      const result = JSON.parse(resultText || "{}");

      res.json(result);
    } catch (error) {
      console.error("Error analyzing reading:", error);
      res.status(500).json({ error: "Failed to analyze reading" });
    }
  });

  // ==================== Mobile App Endpoints ====================
  
  // POST login endpoint for mobile app authentication
  app.post("/api/mobile/login", async (req, res) => {
    try {
      const apiKey = req.headers["x-api-key"];
      
      if (!apiKey || apiKey !== process.env.MOBILE_APP_API_KEY) {
        return res.status(401).json({ error: "Invalid API key" });
      }
      
      const { email, password } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      
      const user = await storage.getUserByEmail(email);
      
      if (!user || !user.password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      // Determine account type
      let accountType: "parent" | "child";
      if (user.parentUserId) {
        accountType = "child";
      } else if (user.userType === "Family/Team Account" || user.userType === "Classroom Account") {
        accountType = "parent";
      } else {
        return res.status(403).json({ error: "This account type is not supported for mobile login" });
      }
      
      res.json({
        success: true,
        userId: user.id,
        email: user.email,
        accountType,
        firstName: user.firstName || null,
        lastName: user.lastName || null,
        parentUserId: user.parentUserId || null,
      });
    } catch (error) {
      console.error("Error during mobile login:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });
  
  // GET endpoint for mobile app to retrieve unredeemed screen time rewards for a child
  app.get("/api/mobile/screen-time-rewards/:childUserId", async (req, res) => {
    try {
      const { childUserId } = req.params;
      const apiKey = req.headers["x-api-key"];
      
      // Basic API key validation for mobile app
      if (!apiKey || apiKey !== process.env.MOBILE_APP_API_KEY) {
        return res.status(401).json({ error: "Invalid API key" });
      }
      
      if (!childUserId) {
        return res.status(400).json({ error: "childUserId is required" });
      }
      
      // Get all purchases for this child
      const purchases = await storage.getRewardsPurchaseHistory(childUserId);
      
      // Get all redemptions for this child
      const redemptions = await storage.getChildRedemptions(childUserId);
      const redeemedPurchaseIds = new Set(redemptions.map(r => r.rewardPurchaseId));
      
      // Filter to only unredeemed screen time rewards
      const unredeemedScreenTimeRewards = purchases
        .filter(purchase => {
          // Must not be redeemed
          if (redeemedPurchaseIds.has(purchase.id)) return false;
          // Must be a screen time reward
          if (!purchase.item) return false;
          return purchase.item.rewardType === "screen_time";
        })
        .map(purchase => ({
          purchaseId: purchase.id,
          itemId: purchase.item!.id,
          itemName: purchase.item!.itemName,
          screenTimeMinutes: purchase.item!.screenTimeMinutes,
          icon: purchase.item!.imageUrl === "screen_time_default" ? "timer" : purchase.item!.imageUrl,
          purchasedAt: purchase.purchasedAt,
        }));
      
      res.json({
        childUserId,
        unredeemedCount: unredeemedScreenTimeRewards.length,
        rewards: unredeemedScreenTimeRewards,
      });
    } catch (error) {
      console.error("Error fetching screen time rewards for mobile:", error);
      res.status(500).json({ error: "Failed to fetch screen time rewards" });
    }
  });
  
  // POST webhook for mobile app to redeem a screen time reward
  app.post("/api/mobile/redeem-screen-time", async (req, res) => {
    try {
      const apiKey = req.headers["x-api-key"];
      
      // Basic API key validation for mobile app
      if (!apiKey || apiKey !== process.env.MOBILE_APP_API_KEY) {
        return res.status(401).json({ error: "Invalid API key" });
      }
      
      const { purchaseId, childUserId } = req.body;
      
      if (!purchaseId || !childUserId) {
        return res.status(400).json({ error: "purchaseId and childUserId are required" });
      }
      
      // Verify the purchase belongs to this child and is a screen time reward
      const purchases = await storage.getRewardsPurchaseHistory(childUserId);
      const purchase = purchases.find(p => p.id === purchaseId);
      
      if (!purchase) {
        return res.status(404).json({ error: "Purchase not found for this child" });
      }
      
      if (!purchase.item || purchase.item.rewardType !== "screen_time") {
        return res.status(400).json({ error: "This purchase is not a screen time reward" });
      }
      
      // Check if already redeemed
      const redemptions = await storage.getChildRedemptions(childUserId);
      const alreadyRedeemed = redemptions.some(r => r.rewardPurchaseId === purchaseId);
      
      if (alreadyRedeemed) {
        return res.status(400).json({ error: "This reward has already been redeemed" });
      }
      
      // Redeem the reward
      const redemption = await storage.redeemReward(childUserId, purchaseId);
      
      // Notify parent
      const child = await storage.getUser(childUserId);
      if (child && child.parentUserId) {
        const fullName = [child.firstName, child.lastName].filter(Boolean).join(" ");
        const childName = fullName || child.email.split("@")[0] || "Your child";
        await storage.createNotification(
          child.parentUserId,
          null,
          "reward_redeemed",
          `${childName} used ${purchase.item.itemName} from the mobile app`
        );
      }
      
      res.json({
        success: true,
        redemptionId: redemption.id,
        redeemedAt: redemption.redeemedAt,
        itemName: purchase.item.itemName,
        screenTimeMinutes: purchase.item.screenTimeMinutes,
      });
    } catch (error) {
      console.error("Error redeeming screen time reward via mobile:", error);
      res.status(500).json({ error: "Failed to redeem screen time reward" });
    }
  });

  // ============================================
  // BOOK TEMPLATES API
  // ============================================

  // Get all templates (public + user's own)
  app.get("/api/templates", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const templates = await storage.getBookTemplates(req.user!.id);
      // Include asset counts for each template
      const templatesWithCounts = await Promise.all(
        templates.map(async (template) => {
          const assets = await storage.getTemplateAssets(template.id);
          const assetCounts = {
            borders: assets.filter((a) => a.category === "border").length,
            backgrounds: assets.filter((a) => a.category === "background").length,
            characters: assets.filter((a) => a.category === "character").length,
            additionalImages: assets.filter((a) => a.category === "additional_image").length,
          };
          return { ...template, assetCounts };
        })
      );
      res.json(templatesWithCounts);
    } catch (error) {
      console.error("Error fetching templates:", error);
      res.status(500).json({ error: "Failed to fetch templates" });
    }
  });

  // Get single template with all assets
  app.get("/api/templates/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const template = await storage.getBookTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      const assets = await storage.getTemplateAssets(template.id);
      const groupedAssets = {
        borders: assets.filter((a) => a.category === "border"),
        backgrounds: assets.filter((a) => a.category === "background"),
        characters: assets.filter((a) => a.category === "character"),
        additionalImages: assets.filter((a) => a.category === "additional_image"),
      };
      res.json({ ...template, assets: groupedAssets });
    } catch (error) {
      console.error("Error fetching template:", error);
      res.status(500).json({ error: "Failed to fetch template" });
    }
  });

  // Create new template (metadata only)
  app.post("/api/templates", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const { name, description, isPublic } = req.body;
      if (!name) {
        return res.status(400).json({ error: "Template name is required" });
      }
      const template = await storage.createBookTemplate({
        name,
        description: description || null,
        ownerId: req.user!.id,
        isPublic: isPublic || false,
        thumbnailUrl: null,
      });
      res.status(201).json(template);
    } catch (error) {
      console.error("Error creating template:", error);
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  // Upload zip file to create/update template with assets
  app.post("/api/templates/upload", requireAuth as any, upload.single("file"), async (req: AuthRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No zip file uploaded" });
      }

      const zipPath = req.file.path;
      const zip = new AdmZip(zipPath);
      const zipEntries = zip.getEntries();

      // Extract template name from zip file name (without extension)
      const templateName = req.body.name || path.basename(req.file.originalname, ".zip");

      // Create the template first
      const template = await storage.createBookTemplate({
        name: templateName,
        description: req.body.description || null,
        ownerId: req.user!.id,
        isPublic: req.body.isPublic === "true",
        thumbnailUrl: null,
      });

      // Folder name to category mapping
      const folderCategoryMap: Record<string, string> = {
        borders: "border",
        backgrounds: "background",
        characters: "character",
        "additional images": "additional_image",
        "additional_images": "additional_image",
        additionalimages: "additional_image",
      };

      // Extract and save assets
      const assets: { category: string; label: string; fileUrl: string }[] = [];
      const allowedExtensions = [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"];

      for (const entry of zipEntries) {
        if (entry.isDirectory) continue;

        const entryPath = entry.entryName;
        const pathParts = entryPath.split("/").filter(Boolean);

        // We expect: FolderName/FileName or just FileName at root level
        if (pathParts.length < 1) continue;

        // Get the folder name (first level)
        const folderName = pathParts.length > 1 ? pathParts[0].toLowerCase() : null;
        const fileName = pathParts[pathParts.length - 1];
        const ext = path.extname(fileName).toLowerCase();

        if (!allowedExtensions.includes(ext)) continue;

        // Determine category from folder
        let category = "additional_image"; // default
        if (folderName && folderCategoryMap[folderName]) {
          category = folderCategoryMap[folderName];
        }

        // Extract file and save to uploads
        const uniqueFilename = `template-${template.id}-${Date.now()}-${Math.random().toString(36).substring(7)}${ext}`;
        const outputPath = path.join("uploads", uniqueFilename);
        
        fs.writeFileSync(outputPath, entry.getData());

        const fileUrl = `/uploads/${uniqueFilename}`;
        const label = path.basename(fileName, ext);

        assets.push({ category, label, fileUrl });

        await storage.createTemplateAsset({
          templateId: template.id,
          category,
          label,
          fileUrl,
          metadata: null,
        });
      }

      // Clean up uploaded zip file
      fs.unlinkSync(zipPath);

      // Set thumbnail from first background or any first image
      const firstBackground = assets.find((a) => a.category === "background");
      const thumbnailUrl = firstBackground?.fileUrl || assets[0]?.fileUrl || null;
      if (thumbnailUrl) {
        await storage.updateBookTemplate(template.id, { thumbnailUrl });
      }

      res.status(201).json({
        ...template,
        thumbnailUrl,
        assetCount: assets.length,
        assetCounts: {
          borders: assets.filter((a) => a.category === "border").length,
          backgrounds: assets.filter((a) => a.category === "background").length,
          characters: assets.filter((a) => a.category === "character").length,
          additionalImages: assets.filter((a) => a.category === "additional_image").length,
        },
      });
    } catch (error) {
      console.error("Error uploading template:", error);
      // Clean up zip file if it exists
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ error: "Failed to upload template" });
    }
  });

  // Update template
  app.patch("/api/templates/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const template = await storage.getBookTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      if (template.ownerId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to update this template" });
      }
      const { name, description, isPublic } = req.body;
      const updated = await storage.updateBookTemplate(req.params.id, {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(isPublic !== undefined && { isPublic }),
      });
      res.json(updated);
    } catch (error) {
      console.error("Error updating template:", error);
      res.status(500).json({ error: "Failed to update template" });
    }
  });

  // Delete template
  app.delete("/api/templates/:id", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const template = await storage.getBookTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      if (template.ownerId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to delete this template" });
      }
      
      // Delete asset files from disk
      const assets = await storage.getTemplateAssets(req.params.id);
      for (const asset of assets) {
        const filePath = path.join(".", asset.fileUrl);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
      
      await storage.deleteBookTemplate(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting template:", error);
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  // Get template assets by template ID
  app.get("/api/templates/:id/assets", requireAuth as any, async (req: AuthRequest, res) => {
    try {
      const template = await storage.getBookTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      // Check if user has access (owner, public template, or admin)
      if (!template.isPublic && template.ownerId !== req.user!.id && !req.user!.isAdmin) {
        return res.status(403).json({ error: "Not authorized to access this template" });
      }
      const assets = await storage.getTemplateAssets(req.params.id);
      res.json(assets);
    } catch (error) {
      console.error("Error fetching template assets:", error);
      res.status(500).json({ error: "Failed to fetch template assets" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
