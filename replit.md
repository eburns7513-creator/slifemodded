# Interactive Storybook Application

## Overview

This is an interactive children's storybook application that allows users to create, manage, and read digital storybooks with audio narration and interactive sound elements. The application features a dual-mode interface: a child-friendly reading mode inspired by apps like Epic! Kids Books and Kindle Kids, and a utilitarian management mode for content creation and editing.

The application enables storytellers to:
- Create multiple books organized into "Family Story" and "Family Episode" sections
- Build pages with images, text content, and interactive elements
- Assign character voices for narration using uploaded audio files
- Add interactive sound effect buttons to pages
- Track reading progress across books

## Setup Instructions

**IMPORTANT: If you've just forked/remixed this app, follow these steps to get it running:**

### 1. Provision a NEW PostgreSQL Database

**⚠️ IMPORTANT: You MUST create a brand new PostgreSQL database for this app.**

The app requires a PostgreSQL database to store books, characters, pages, and other data. If you've forked or remixed this app, the original database is NOT included - you must provision your own.

**Steps to Create a New Database:**
1. Open the **Tools** panel in your Replit workspace
2. Click on **Database** (or use the Database icon in the left sidebar)
3. Click **Create Database** or **Add Database**
4. Select **PostgreSQL** as the database type
5. Confirm the creation - this will provision a brand new, empty PostgreSQL database
6. The database will be provisioned automatically, and the following environment variables will be created:
   - `DATABASE_URL` (main connection string)
   - `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`

**Note:** You cannot use an existing database from the original app - each fork/remix requires its own new database instance.

### 2. Configure Required Secrets

The application requires the following environment variables to be set:

**DATABASE_URL** (Auto-created)
- Automatically created when you provision the PostgreSQL database in Step 1
- This is the main database connection string
- Format: `postgresql://user:password@host:port/database`

**SESSION_SECRET** (Required)
- Used to sign and secure session cookies
- Must be set as a Replit Secret for production security
- To add this secret:
  1. Open the **Tools** panel in your Replit workspace
  2. Click on **Secrets** (lock icon)
  3. Click **New Secret**
  4. Key: `SESSION_SECRET`
  5. Value: Generate a strong random string (at least 32 characters)
  6. Click **Add Secret**

**Generating a Secure SESSION_SECRET:**
You can generate a secure random string using one of these methods:
- In the Shell, run: `openssl rand -base64 32`
- Or use an online generator like: `https://randomkeygen.com/`
- Or create your own long random string with letters, numbers, and symbols

### 3. Push Database Schema

After the database is provisioned, you need to create the database tables:

1. Open the **Shell** in Replit
2. Run the following command:
   ```bash
   npm run db:push
   ```
3. Wait for the message: `[✓] Changes applied`

### 4. Start the Application

The app should now start automatically. If not:

1. Click the **Run** button, or
2. Use the Shell and run: `npm run dev`

The application will be available at the URL shown in your Replit webview (typically on port 5000).

### Troubleshooting

**Error: "DATABASE_URL must be set"**
- Make sure you've completed Step 1 (database provisioning)
- Restart the application after adding the database

**Error: "relation does not exist"**
- Run `npm run db:push` to create the database tables (Step 2)

**Need to reset the database?**
- Run `npm run db:push -- --force` to force-push the schema

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18 with TypeScript for type-safe component development
- Vite as the build tool and development server
- Wouter for lightweight client-side routing
- TanStack Query (React Query) for server state management and caching

**UI Component System**
- shadcn/ui component library built on Radix UI primitives
- Tailwind CSS for styling with custom design tokens
- Custom theme system supporting dual modes (reading vs. management)
- Google Fonts integration (Quicksand for reading, Fredoka for headings, Inter for management UI)

**Design Patterns**
- Component-based architecture with clear separation of presentation and logic
- Custom hooks for shared functionality (mobile detection, toast notifications)
- Form handling with React Hook Form and Zod validation
- Optimistic UI updates with React Query mutations

### Backend Architecture

**Server Framework**
- Express.js REST API server
- TypeScript for type safety across the stack
- File upload handling via Multer middleware
- Static file serving for uploaded assets (images, audio)

**API Design**
- RESTful endpoints organized by resource type (books, characters, sound effects, pages)
- Multipart form-data support for file uploads
- Error handling middleware for consistent error responses
- Request logging middleware for debugging

**Storage Strategy**
- In-memory storage implementation (MemStorage class) for development
- Interface-based storage abstraction (IStorage) allows for easy database integration
- Local file system storage for uploaded media files in `/uploads` directory

### Data Architecture

**Database Schema (PostgreSQL via Drizzle ORM)**
- `books`: Core book metadata (title, cover image, section classification)
- `characters`: Voice profile storage (name, voice file reference)
- `sound_effects`: Reusable sound effects library (name, audio file)
- `pages`: Page content with complex JSON fields for audio segments and sound buttons
- `reading_progress`: Track user progress through books (currently localStorage-based)

**Data Models**
- Audio segments: Array of character-voiced text snippets with voice file URLs
- Sound buttons: Interactive elements with position coordinates and sound effect references
- Zod schemas for runtime validation aligned with Drizzle schema definitions

**State Management**
- Server state cached via React Query with configurable stale times
- Local state for UI interactions (page turning, audio playback)
- LocalStorage for reading progress persistence
- File references stored as relative URLs pointing to upload directory

### External Dependencies

**UI Framework & Components**
- @radix-ui/* packages: Headless UI primitives for accessible components (dialogs, dropdowns, tooltips, etc.)
- class-variance-authority: Type-safe variant styling system
- cmdk: Command palette functionality
- Tailwind CSS: Utility-first styling framework

**Database & ORM**
- @neondatabase/serverless: PostgreSQL database driver for Neon
- drizzle-orm: Type-safe SQL query builder and ORM
- drizzle-kit: Schema migration and introspection tools
- drizzle-zod: Generate Zod schemas from Drizzle tables

**Forms & Validation**
- react-hook-form: Form state management
- @hookform/resolvers: Validation resolver integration
- zod: Schema validation library

**File Handling**
- multer: Multipart/form-data file upload middleware
- File size limits: 50MB per upload
- Supported file types: Images for covers/pages, audio files for voices/sounds

**Development Tools**
- Vite plugins: Runtime error overlay, development banner, source mapping
- tsx: TypeScript execution for development server
- esbuild: Production build bundling

**Font Dependencies**
- Google Fonts API for custom typography (Quicksand, Fredoka, Inter)

**Third-Party Services**
- None currently integrated (future potential: cloud storage, TTS services, analytics)