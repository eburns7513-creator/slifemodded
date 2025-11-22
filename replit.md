# Interactive Storybook Application

## Overview
This interactive children's storybook application allows users to create, manage, and read digital storybooks with audio narration and interactive sound elements. It features a child-friendly reading mode and a content management mode for creators. The application aims to provide a platform for storytellers to build engaging digital books with customizable audio and interactive features, organized into "Family Story" and "Family Episode" sections.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React 18 and TypeScript, using Vite for development and bundling. Wouter handles client-side routing, and TanStack Query manages server state and caching. The UI is developed using shadcn/ui (built on Radix UI) and styled with Tailwind CSS, supporting a dual-mode theme. Google Fonts are integrated for typography. Design patterns include a component-based architecture, custom hooks, React Hook Form with Zod for form handling, and optimistic UI updates.

### Backend Architecture
The backend is an Express.js REST API server, also written in TypeScript. It handles file uploads via Multer and serves static assets. The API is RESTful, organized by resource, and includes error handling and request logging middleware. Storage currently uses an in-memory implementation (`MemStorage`) for development but is designed with an `IStorage` interface for future database integration. Uploaded media files are stored on the local file system.

### Data Architecture
The application uses PostgreSQL as its database, with Drizzle ORM for schema definition and interaction. Key tables include `books` (metadata), `characters` (voice profiles), `sound_effects` (reusable sounds), `pages` (content with JSON fields for audio segments and sound buttons), and `reading_progress` (currently localStorage-based). Data models include complex JSON structures for audio segments and interactive elements, validated with Zod schemas. State management uses React Query for server state, local state for UI interactions, and LocalStorage for reading progress.

### UI/UX Decisions
The application employs a custom theme system to differentiate between a child-friendly reading mode and a utilitarian management mode. Google Fonts (Quicksand, Fredoka, Inter) are used to establish distinct typographic hierarchies for these modes. The shadcn/ui component library provides accessible and customizable UI elements.

### Technical Implementations
- **File Uploads**: Handled via Multer middleware, supporting images for covers/pages and audio files for voices/sounds, with a 50MB per upload file size limit.
- **Database Interaction**: Drizzle ORM is used for type-safe interaction with the PostgreSQL database.
- **Form Management**: React Hook Form is integrated with Zod for robust form state management and validation.
- **State Management**: TanStack Query provides efficient server-side state management and caching.

## External Dependencies

### UI Framework & Components
- `@radix-ui/*`: Headless UI primitives.
- `class-variance-authority`: Type-safe variant styling.
- `cmdk`: Command palette.
- `Tailwind CSS`: Utility-first styling.

### Database & ORM
- `@neondatabase/serverless`: PostgreSQL database driver.
- `drizzle-orm`: Type-safe SQL query builder and ORM.
- `drizzle-kit`: Schema migration and introspection tools.
- `drizzle-zod`: Zod schema generation from Drizzle tables.

### Forms & Validation
- `react-hook-form`: Form state management.
- `@hookform/resolvers`: Validation resolver integration.
- `zod`: Schema validation library.

### File Handling
- `multer`: Multipart/form-data file upload middleware.

### Development Tools
- `Vite`: Build tool and development server.
- `tsx`: TypeScript execution.
- `esbuild`: Production build bundling.

### Font Dependencies
- `Google Fonts API`: Quicksand, Fredoka, Inter.