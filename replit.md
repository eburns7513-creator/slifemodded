# Interactive Storybook Application

## Overview
This interactive children's storybook application enables users to create, manage, and read digital storybooks with integrated audio narration and interactive sound elements. It offers distinct child-friendly reading and content management modes, aiming to provide a platform for creating engaging digital books with customizable audio and interactive features. The application organizes content into "Family Story" and "Family Episode" sections and includes a Family Messenger for communication.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React 18, TypeScript, and Vite. It uses Wouter for routing, TanStack Query for server state management, and shadcn/ui (Radix UI) for UI components. Styling is handled by Tailwind CSS, supporting a dual-mode theme. Google Fonts are integrated for typography. The architecture emphasizes a component-based design, custom hooks, React Hook Form with Zod for validation, and optimistic UI updates.

### Backend Architecture
The backend is an Express.js REST API server, implemented in TypeScript. It manages file uploads via Multer, serves static assets, and adheres to RESTful principles with resource-based organization. It includes middleware for error handling and request logging. Data persistence is managed using a PostgreSQL database with Drizzle ORM, and media files are stored on the local file system.

### Data Architecture
PostgreSQL is the primary database, utilizing Drizzle ORM for schema definition and interaction. Key entities include `books`, `characters`, `sound_effects`, `pages` (with JSON fields for audio segments and interactive elements), `reading_progress` (LocalStorage-based), `message_conversations`, `messages`, and `message_participants`. Data models use Zod for validation of complex JSON structures. State management employs React Query for server state, local state for UI, and LocalStorage for reading progress.

### UI/UX Decisions
The application features a custom theme system differentiating between a child-friendly reading mode and a functional management mode. Google Fonts (Quicksand, Fredoka, Inter) define typographic hierarchies. shadcn/ui provides accessible and customizable UI components. Reading list completion includes clear contextual text for bonus points.

### Technical Implementations
- **File Uploads**: Handled by Multer, supporting images and audio with a 50MB per upload limit.
- **Database Interaction**: Drizzle ORM ensures type-safe PostgreSQL interactions.
- **Form Management**: React Hook Form with Zod handles form state and validation.
- **State Management**: TanStack Query manages and caches server-side state.
- **Family Messaging**: Implemented as a modal-based conversation system.
- **Reward Redemption**: Allows children to redeem purchased rewards, sending notifications to parents.
- **Reading Analysis**: Per-page reading analysis with Gemini API integration stores results (accuracy, WPM, mispronounced words) in the database.
- **Synchronized Video Reading**: Real-time collaborative reading sessions via Whereby integration. Features include synchronized page turning controlled by the meeting creator, narration locking for all participants, and automatic invitation messaging.
- **Parental Controls**: Toggles for purchases and messaging are available in parent settings.
- **Shopping Cart**: Consolidated view for parents while maintaining individual child carts, with smart deletion logic.
- **Virtual Pet System**: Complete pet caretaking system for child accounts with adoption, naming, and management features. Database structure includes:
  - `pet_management`: Parent table storing pet instance data (child_user_id, pet_id, pet_name, pet_type, hunger, happiness, health, age)
  - `pet_items`: General inventory of available items (food, toys, medicine)
  - `pet_skills`: General skills that pets can learn
  - `pet_activities`: General activities pets can perform
  - `pet_accessories`: Accessories/cosmetics for pets
  - `pet_item_association`: Links pets to their owned items
  - `pet_skill_association`: Links pets to their learned skills
  - `pet_activity_association`: Links pets to their available activities
  - `pet_applied_items`: Tracks currently equipped accessories on pets
  - `pet_accessory_association`: Links pets to their owned accessories (for Pet Store purchases)
- **Pet Store System**: Point-based purchasing system integrated with existing reward points. Store has tabs for Food, Spa, Play, and Style categories. Food/Spa items are consumable (pet_items table), Play/Style items are one-time purchases (pet_accessories table). Includes "My Items" toggle to filter owned items.

## External Dependencies

### UI Framework & Components
- `@radix-ui/*`
- `class-variance-authority`
- `cmdk`
- `Tailwind CSS`

### Database & ORM
- `@neondatabase/serverless`
- `drizzle-orm`
- `drizzle-kit`
- `drizzle-zod`

### Forms & Validation
- `react-hook-form`
- `@hookform/resolvers`
- `zod`

### File Handling
- `multer`

### Development Tools
- `Vite`
- `tsx`
- `esbuild`

### Font Dependencies
- `Google Fonts API` (Quicksand, Fredoka, Inter)