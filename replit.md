# Interactive Storybook Application

## Overview
This interactive children's storybook application allows users to create, manage, and read digital storybooks with audio narration and interactive sound elements. It features a child-friendly reading mode and a content management mode for creators. The application aims to provide a platform for storytellers to build engaging digital books with customizable audio and interactive features, organized into "Family Story" and "Family Episode" sections. Now includes a Family Messenger for direct communication between parents and children.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The frontend is built with React 18 and TypeScript, using Vite for development and bundling. Wouter handles client-side routing, and TanStack Query manages server state and caching. The UI is developed using shadcn/ui (built on Radix UI) and styled with Tailwind CSS, supporting a dual-mode theme. Google Fonts are integrated for typography. Design patterns include a component-based architecture, custom hooks, React Hook Form with Zod for form handling, and optimistic UI updates.

### Backend Architecture
The backend is an Express.js REST API server, also written in TypeScript. It handles file uploads via Multer and serves static assets. The API is RESTful, organized by resource, and includes error handling and request logging middleware. Storage currently uses a PostgreSQL database implementation (`PgStorage`) for data persistence. Uploaded media files are stored on the local file system.

### Data Architecture
The application uses PostgreSQL as its database, with Drizzle ORM for schema definition and interaction. Key tables include `books` (metadata), `characters` (voice profiles), `sound_effects` (reusable sounds), `pages` (content with JSON fields for audio segments and sound buttons), `reading_progress` (currently localStorage-based), and new `message_conversations`, `messages`, and `message_participants` tables for family messaging. Data models include complex JSON structures for audio segments and interactive elements, validated with Zod schemas. State management uses React Query for server state, local state for UI interactions, and LocalStorage for reading progress.

### UI/UX Decisions
The application employs a custom theme system to differentiate between a child-friendly reading mode and a utilitarian management mode. Google Fonts (Quicksand, Fredoka, Inter) are used to establish distinct typographic hierarchies for these modes. The shadcn/ui component library provides accessible and customizable UI elements. Bonus points for reading list completion are clearly displayed with contextual text ("Earn ⭐ 50" vs "⭐ 50 Earned").

### Technical Implementations
- **File Uploads**: Handled via Multer middleware, supporting images for covers/pages and audio files for voices/sounds, with a 50MB per upload file size limit.
- **Database Interaction**: Drizzle ORM is used for type-safe interaction with the PostgreSQL database.
- **Form Management**: React Hook Form is integrated with Zod for robust form state management and validation.
- **State Management**: TanStack Query provides efficient server-side state management and caching.
- **Family Messaging**: New modal-based conversation system allowing parents and children to communicate directly.

## Recent Changes

### Reading Lists Feature
- Separated parent account reading list page into "My Lists" (unassigned) and "Assigned Lists" (lists assigned to children) sections
- Implemented parent ability to view individual child progress by clicking child badges in assigned lists - books completed by selected child display in green
- Added bonus points display in reading list header with conditional "Earn ⭐ 50" (incomplete) and "⭐ 50 Earned" (complete) text for child accounts only
- Created backend endpoints: `/api/reading-lists/all-assignments` for parent assignments and `/api/books/:bookId/quiz-result/:childUserId` for child-specific quiz results
- Fixed child account duplicate list display - assigned lists only appear in "Assigned to Me" section, personal lists in "My Lists"
- Aligned Assign and Delete buttons with Open Book buttons for consistent UI layout
- Updated Open Book buttons to use blue theme matching the Assign button
- Child tags turn green when they complete a reading list

### Family Messenger Feature
- Added messages icon to TopBar available for both parent and child accounts
- Clicking the messages icon opens a modal to create new conversations
- Parent accounts can select which children to include in a conversation
- Child accounts can create conversations with their parent
- Backend API endpoints for messaging:
  - `POST /api/messages/conversations` - Create a new conversation with participants
  - `GET /api/messages/conversations` - Get user's conversations
  - `POST /api/messages/send` - Send a message in a conversation
  - `GET /api/messages/conversations/:id/messages` - Get messages from a conversation
  - `GET /api/family/parent` - Get parent user for child accounts
- FamilyMessenger component implemented at `client/src/components/FamilyMessenger.tsx`
- Database tables added: `message_conversations`, `messages`, `message_participants`

### Reward Redemption Feature (NEW)
- Child users can now redeem purchased rewards through the Rewards Store page
- Rewards are organized into two sections: "Your Rewards - Ready to Redeem" and "Redeemed Items"
- Each unredeemed reward shows a "Redeem Reward" button with a yellow "Ready" badge
- Redeemed rewards display a green checkmark badge and show "Your parent has been notified"
- When a child redeems a reward, a notification is automatically sent to their parent containing:
  - Child's name
  - Reward item name
- Backend API endpoints for redemption:
  - `POST /api/rewards/redeem` - Redeem a purchased reward (creates notification for parent)
  - `GET /api/rewards/redemptions` - Get child's redemption history
- Database table added: `reward_redemptions` (tracks id, childUserId, rewardPurchaseId, itemId, redeemedAt)
- Storage methods:
  - `redeemReward(childUserId, purchaseId)` - Redeem a reward with duplicate prevention
  - `getRedemptionHistory(childUserId)` - Get all redemptions for a child
  - `getChildRedemptions(childUserId)` - Get redemptions with associated item details
- Frontend RewardsStore component updated with redemption dialog and confirmation flow
- Unread badge on notifications icon updates when parent receives child redemption notification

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
