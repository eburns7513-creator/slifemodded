import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import passport from "./passport";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { storage } from "./storage";
import { getDb } from "../db";
import { petAccessories } from "@shared/schema";
import { eq } from "drizzle-orm";

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));
app.use("/uploads", express.static("uploads"));
app.use("/public", express.static("public"));
app.use("/attached_assets", express.static("attached_assets"));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "storylife-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to true only in production deployment
      httpOnly: true,
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
    },
  })
);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Initialize storage with default characters
  await storage.initDefaults();
  
  // Seed default pet accessories
  const flowerShirt = await getDb().select()
    .from(petAccessories)
    .where(eq(petAccessories.name, "Pretty Flower Shirt"))
    .limit(1);
  
  if (flowerShirt.length === 0) {
    await getDb().insert(petAccessories).values({
      name: "Pretty Flower Shirt",
      description: "A colorful flower-patterned shirt for your pet",
      imageUrl: "/monkeyflowshirt.png",
      accessoryType: "style",
      cost: 25,
    });
    log("✓ Seeded Pretty Flower Shirt accessory");
  }

  const sparklyTiara = await getDb().select()
    .from(petAccessories)
    .where(eq(petAccessories.name, "Sparkly Tiara"))
    .limit(1);
  
  if (sparklyTiara.length === 0) {
    await getDb().insert(petAccessories).values({
      name: "Sparkly Tiara",
      description: "A shimmering tiara accessory for your pet",
      imageUrl: "/monkey-tiara.png",
      accessoryType: "style",
      cost: 25,
    });
    log("✓ Seeded Sparkly Tiara accessory");
  }

  const rainbowHat = await getDb().select()
    .from(petAccessories)
    .where(eq(petAccessories.name, "Rainbow Hat"))
    .limit(1);
  
  if (rainbowHat.length === 0) {
    await getDb().insert(petAccessories).values({
      name: "Rainbow Hat",
      description: "A colorful rainbow hat for your pet",
      imageUrl: "/rainbowhat.png",
      accessoryType: "style",
      cost: 25,
    });
    log("✓ Seeded Rainbow Hat accessory");
  }
  
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
