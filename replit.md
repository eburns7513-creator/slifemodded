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

### Reading Analysis Integration (LATEST)
- Added "Reading Analysis" as the 4th narration mode in the book reader (alongside Off, Full Auto, Manual Page Turn)
- Implemented audio recording functionality with microphone access:
  - Record button appears in bottom-right when in Reading Analysis mode (after cover page)
  - Stop button replaces record button while actively recording
  - Animated arrow indicator appears on last page to remind users to stop recording
- Backend endpoint `/api/reading-analysis/analyze` integrates with Google Gemini API:
  - Accepts base64 audio and concatenated story text from all dialogue boxes
  - Uses `@google/genai` package with `gemini-2.5-flash` model
  - Returns structured JSON analysis with accuracy metrics
  - Requires `READING_ANALYSIS_API_KEY` secret
- Analyze button appears next to quiz button on last page when:
  - Narration mode is "reading-analysis"
  - User has recorded audio
  - User is not currently recording
- Reading Analysis Results page displays:
  - Accuracy percentage, correct words, incorrect words, WPM
  - Encouraging feedback text
  - List of mispronounced words to practice
  - "Try Again" and "Back to Book" action buttons
- Audio is stored as BASE64 format in browser memory for API submission
- Recording duration is tracked for accurate WPM calculation

### Reward Items Edit Functionality
- Added ability to edit existing reward items in rewards store management
- Implemented PUT endpoint `/api/rewards/items/:itemId` for updating reward items
- Parents can now edit:
  - Item name
  - Points cost value
  - Item image (optional - keeps existing image if not changed)
- Edit button added next to delete button on each reward item card
- Edit dialog displays current item information with prefilled values
- Backend storage method `updateRewardStoreItem()` added to handle partial updates
- Image update is optional - if no new image is provided, existing image is retained
- Full ownership verification ensures parents can only edit their own reward items

### Shopping Cart Consolidation for Family Accounts
- Fixed duplicate items when multiple children add the same book to cart
- Redesigned cart logic to properly isolate each child's cart while providing consolidated view to parents:
  
**Cart Architecture:**
  - Each child adds items to their OWN cart (not routed to parent's cart)
  - Each child sees only THEIR items when viewing their cart
  - Parent sees ALL items from all children consolidated by bookId with child badges
  
**Modified `addToCart()` method:**
  - Items are added to the requesting user's cart only
  - No routing to parent cart during add operation
  
**Updated `getParentCartItems()` method:**
  - Queries all children's carts and consolidates by bookId
  - Merges quantities when multiple children have the same book
  - Returns child names as badges showing who requested each item
  - Creates virtual IDs for consolidated items: `${parentUserId}-${bookId}`
  
**Smart Deletion Logic:**
  - **Child removes item**: Deletes only from their own cart (won't affect consolidated view if other children have it)
  - **Parent removes consolidated item**: Deletes from ALL children's carts who have that bookId
  - Virtual ID format (73 chars): `${36-char-parentUserId}-${36-char-bookId}`
  
**Cart Display Behavior:**
  - Child 1 adds A, B, C → sees 3 items in their cart
  - Child 2 adds X, Y → sees 2 items in their cart
  - Parent sees 5 consolidated items (or 4 if same book in both carts)
  - If child1 and child2 both have item X:
    - Child 1 removes it → Parent sees it only from child 2
    - Parent removes it → Removed from both children's carts

### Parent-Controlled Purchases Toggle
- Added `purchasesEnabled` field to users table for global parent account control
- Implemented toggle in "Parent Account Settings" section of Family Management page
- Child accounts can still add items to cart when purchases are disabled
- Checkout button is disabled with alert message when parent has disabled purchases
- Backend API endpoints:
  - `GET /api/family/purchases-settings` - Get parent's purchases setting
  - `POST /api/family/purchases-settings` - Update parent's purchases setting
- Frontend checks parent's purchases setting on child cart page
- For child accounts: checks parent's `purchasesEnabled` setting
- For parent accounts: checks their own `purchasesEnabled` setting
- Database column added via SQL: `ALTER TABLE users ADD COLUMN purchases_enabled boolean NOT NULL DEFAULT true`

### Family Messenger Messaging Toggle
- Fixed child accounts not displaying in Family Account Manager by adding missing `messagingEnabled` column to database
- Added `messagingEnabled` field to `userDisplayPreferences` table schema with default value of `true`
- Implemented parent-controlled messaging toggle in child account settings under "Book Creator Access" section
- Messages icon in TopBar now conditionally displays based on `messagingEnabled` preference
- Updated backend `/api/family/children` endpoint to return `bookCreatorEnabled` field
- Updated `/api/family/child-preferences` route to accept and save `messagingEnabled` parameter
- Storage methods updated to handle `messagingEnabled` parameter in both `upsertUserDisplayPreferences` and `updateChildDisplayPreferences`
- Fixed issue where database schema was out of sync with code - manually added column via SQL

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

### Reward Redemption Feature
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
  - `GET /api/rewards/child-redemptions/:childId` - Get a specific child's redemptions (parent only)
- Database table added: `reward_redemptions` (tracks id, childUserId, rewardPurchaseId, itemId, redeemedAt)
- Storage methods:
  - `redeemReward(childUserId, purchaseId)` - Redeem a reward with duplicate prevention
  - `getRedemptionHistory(childUserId)` - Get all redemptions for a child
  - `getChildRedemptions(childUserId)` - Get redemptions with associated item details
- Frontend RewardsStore component updated with redemption dialog and confirmation flow
- Unread badge on notifications icon updates when parent receives child redemption notification

### Parent Redeemed Rewards Review Section
- Added new "Redeemed Rewards" section at the bottom of Family Account Manager page
- Parents can select a child to view all their redeemed rewards with detailed information
- Redemptions are sorted by date (most recent first) and displayed in a scrollable list
- Each redemption card shows:
  - Reward item image thumbnail
  - Item name
  - Redemption date and time (formatted for readability)
  - Points cost for the item
  - Green checkmark icon indicating completion
- Total count of redeemed rewards displayed
- Loading and empty states handled gracefully
- Parent permission verification ensures only legitimate parents can view child redemptions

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
