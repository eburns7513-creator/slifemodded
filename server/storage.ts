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
  type UserBookAccess,
  type InsertUserBookAccess,
  type UserDisplayPreferences,
  type InsertUserDisplayPreferences,
  type CartItem,
  type InsertCartItem,
  type Order,
  type InsertOrder,
  type OrderItem,
  type InsertOrderItem,
  type BookReadEvent,
  type InsertBookReadEvent,
  type BookCartEvent,
  type InsertBookCartEvent,
  type Favorite,
  type InsertFavorite,
  type RecentlyViewedBook,
  type InsertRecentlyViewedBook,
  type Notification,
  type InsertNotification,
  type DownloadedImage,
  type InsertDownloadedImage,
  type UploadedImage,
  type InsertUploadedImage,
  type AccountInvitation,
  type InsertAccountInvitation,
  type BookShare,
  type InsertBookShare,
  type PointsRange,
  type InsertPointsRange,
  type ChildPoints,
  type InsertChildPoints,
  type QuizPointsHistory,
  type InsertQuizPointsHistory,
  type ReadingList,
  type InsertReadingList,
  type ReadingListItem,
  type InsertReadingListItem,
  type ReadingListAssignment,
  type InsertReadingListAssignment,
  type Message,
  type InsertMessage,
  type MessageConversation,
  type InsertMessageConversation,
  type MessageParticipant,
  type InsertMessageParticipant,
  type MessageReadStatus,
  type InsertMessageReadStatus,
  type ReadingAnalysisResult,
  type InsertReadingAnalysisResult,
  type ScheduledMeeting,
  type InsertScheduledMeeting,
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
  userBookAccess,
  userDisplayPreferences,
  cartItems,
  orders,
  orderItems,
  bookReadEvents,
  bookCartEvents,
  favorites,
  recentlyViewedBooks,
  notifications,
  downloadedImages,
  uploadedImages,
  accountInvitations,
  bookShares,
  pointsRanges,
  childPoints,
  quizPointsHistory,
  quizResults,
  rewardStoreItems,
  rewardsPurchases,
  rewardRedemptions,
  readingLists,
  readingListItems,
  readingListAssignments,
  listCompletionBonuses,
  messages,
  messageConversations,
  messageParticipants,
  messageReadStatus,
  readingAnalysisResults,
  scheduledMeetings,
  type RewardStoreItem,
  type InsertRewardStoreItem,
  type RewardsPurchase,
  type InsertRewardsPurchase,
  type RewardRedemption,
  type InsertRewardRedemption,
  type ListCompletionBonus,
  type InsertListCompletionBonus,
  type Kudo,
  type InsertKudos,
  kudos,
  type ClassroomSignupCode,
  type InsertClassroomSignupCode,
  classroomSignupCodes,
  type BookTemplate,
  type InsertBookTemplate,
  type TemplateAsset,
  type InsertTemplateAsset,
  bookTemplates,
  templateAssets,
  meetingSyncState,
  type MeetingSyncState,
  type InsertMeetingSyncState,
} from "@shared/schema";
import { getDb } from "../db";
import { eq, and, or, avg, count, desc, asc, inArray, ne, isNull, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  createUserFromGoogle(data: { googleId: string; email: string; firstName: string | null; lastName: string | null; profileImageUrl: string | null; userType: string; preferredLanguage: string }): Promise<User>;
  linkGoogleAccount(userId: string, googleId: string, profileImageUrl?: string | null): Promise<User>;
  updateUserProfile(id: string, data: { firstName?: string; lastName?: string; pseudonym?: string; copyrightInfo?: string; preferredLanguage?: string }): Promise<User | undefined>;
  updateUserMessagingEnabled(id: string, messagingEnabled: boolean): Promise<User>;
  updateUserPurchasesEnabled(id: string, purchasesEnabled: boolean): Promise<User>;
  updateUserActiveParentContext(id: string, activeParentContext: string): Promise<User>;
  updateUserClassroomAccount(id: string, classroomAccountId: string): Promise<User>;
  
  // Books
  getBooks(userId?: string, includePublic?: boolean): Promise<Book[]>;
  getBook(id: string): Promise<Book | undefined>;
  createBook(book: InsertBook): Promise<Book>;
  updateBook(id: string, book: Partial<Book>): Promise<Book>;
  deleteBook(id: string): Promise<void>;
  getPendingApprovalBooks(): Promise<Book[]>;
  approveBook(id: string): Promise<Book>;
  rejectBook(id: string, rejectionReason: string): Promise<Book>;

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

  // User Book Access
  getUserBookAccess(userId: string, bookId: string): Promise<UserBookAccess | undefined>;
  getAllUserBookAccess(userId: string): Promise<UserBookAccess[]>;
  trackBookRead(userId: string, bookId: string): Promise<UserBookAccess>;
  trackPageProgress(userId: string, bookId: string, pageNumber: number): Promise<UserBookAccess>;
  checkBookAccess(userId: string, bookId: string, userType: string, isAdmin: boolean, authorId?: string, requestedPage?: number): Promise<{ hasAccess: boolean; reason?: string }>;

  // User Display Preferences
  getUserDisplayPreferences(userId: string): Promise<UserDisplayPreferences | undefined>;
  upsertUserDisplayPreferences(preferences: InsertUserDisplayPreferences): Promise<UserDisplayPreferences>;
  updateChildDisplayPreferences(parentUserId: string, childUserId: string, visibleCategories: string[]): Promise<UserDisplayPreferences | undefined>;
  
  // Account Invitations (Family/Team Accounts)
  createAccountInvitation(parentUserId: string, email: string, expiresAt: Date, inviterType?: "family" | "classroom"): Promise<AccountInvitation>;
  getAccountInvitation(inviteCode: string): Promise<AccountInvitation | undefined>;
  getInvitationByCode(inviteCode: string): Promise<AccountInvitation | undefined>;
  updateInvitationStatus(invitationId: string, status: string): Promise<AccountInvitation | undefined>;
  getParentInvitations(parentUserId: string): Promise<AccountInvitation[]>;
  acceptAccountInvitation(inviteCode: string, userId: string): Promise<void>;
  getChildAccounts(parentUserId: string): Promise<User[]>;
  getClassroomChildren(classroomAccountId: string): Promise<User[]>;
  linkChildToClassroom(childUserId: string, classroomAccountId: string): Promise<User>;
  linkChildToFamily(childUserId: string, familyAccountId: string): Promise<User>;
  updateChildBookCreatorAccess(parentUserId: string, childUserId: string, enabled: boolean): Promise<User | undefined>;
  
  // Classroom Signup Codes
  getClassroomSignupCode(classroomUserId: string): Promise<ClassroomSignupCode | undefined>;
  getClassroomBySignupCode(signupCode: string): Promise<{ classroom: User; signupCode: ClassroomSignupCode } | undefined>;
  createClassroomSignupCode(classroomUserId: string): Promise<ClassroomSignupCode>;

  // Tags
  getFrequentTags(limit?: number): Promise<{ tag: string; count: number }[]>;

  // Cart
  getCartItems(userId: string): Promise<(CartItem & { book?: Book })[]>;
  addToCart(userId: string, bookId: string, quantity?: number): Promise<CartItem>;
  updateCartItem(id: string, quantity: number): Promise<CartItem>;
  removeFromCart(id: string): Promise<void>;
  clearCart(userId: string): Promise<void>;

  // Orders
  createOrder(userId: string, totalAmount: string, items: { bookId: string; quantity: number; price: string }[]): Promise<Order>;
  getOrders(userId: string): Promise<(Order & { items?: (OrderItem & { book?: Book })[] })[]>;

  // Favorites
  getFavorites(userId: string): Promise<(Favorite & { book?: Book })[]>;
  addToFavorites(userId: string, bookId: string): Promise<Favorite>;
  removeFromFavorites(userId: string, bookId: string): Promise<void>;
  isFavorite(userId: string, bookId: string): Promise<boolean>;

  // Recently Viewed
  getRecentlyViewed(userId: string, limit?: number): Promise<(RecentlyViewedBook & { book?: Book })[]>;
  recordRecentlyViewed(userId: string, bookId: string): Promise<RecentlyViewedBook>;

  // Analytics - Book Read Events
  createBookReadEvent(userId: string, bookId: string): Promise<BookReadEvent>;
  getBookReadEvents(bookId: string): Promise<BookReadEvent[]>;
  getBookReadCount(bookId: string): Promise<number>;

  // Notifications
  getNotifications(userId: string): Promise<any[]>;
  getUnreadNotificationsCount(userId: string): Promise<number>;
  createNotification(userId: string, bookId: string | null, type: string, message: string): Promise<any>;
  markNotificationAsRead(notificationId: string): Promise<void>;
  markAllNotificationsAsRead(userId: string): Promise<void>;

  // Downloaded Images
  getDownloadedImages(): Promise<DownloadedImage[]>;
  addDownloadedImage(image: InsertDownloadedImage): Promise<DownloadedImage>;
  
  getUploadedImages(userId: string): Promise<UploadedImage[]>;
  addUploadedImage(image: InsertUploadedImage): Promise<UploadedImage>;

  // Points Management
  createPointsRange(range: InsertPointsRange): Promise<PointsRange>;
  getPointsRanges(childUserId: string): Promise<PointsRange[]>;
  updatePointsRange(id: string, range: Partial<PointsRange>): Promise<PointsRange>;
  deletePointsRange(id: string): Promise<void>;
  
  getChildPoints(childUserId: string): Promise<ChildPoints | undefined>;
  updateChildPoints(childUserId: string, pointsToAdd: number): Promise<ChildPoints>;
  
  createQuizPointsHistory(history: InsertQuizPointsHistory): Promise<QuizPointsHistory>;
  getQuizPointsHistory(childUserId: string): Promise<QuizPointsHistory[]>;
  getHighestQuizScore(userId: string, bookId: string): Promise<number | null>;

  // Reward Store
  getRewardStoreItems(childUserId: string): Promise<RewardStoreItem[]>;
  getRewardStoreItemById(id: string): Promise<RewardStoreItem | undefined>;
  createRewardStoreItem(item: InsertRewardStoreItem): Promise<RewardStoreItem>;
  updateRewardStoreItem(id: string, item: Partial<InsertRewardStoreItem>): Promise<RewardStoreItem>;
  deleteRewardStoreItem(id: string): Promise<void>;
  purchaseRewardItem(childUserId: string, itemId: string): Promise<RewardsPurchase>;
  getRewardsPurchaseHistory(childUserId: string): Promise<(RewardsPurchase & { item?: RewardStoreItem })[]>;
  getParentRewardItems(parentUserId: string, childUserId: string): Promise<RewardStoreItem[]>;

  // Kudos
  getKudos(childUserId: string): Promise<Kudo[]>;
  getKudoById(id: string): Promise<Kudo | undefined>;
  createKudo(item: InsertKudos): Promise<Kudo>;
  updateKudo(id: string, item: Partial<InsertKudos>): Promise<Kudo>;
  deleteKudo(id: string): Promise<void>;
  getParentKudos(parentUserId: string): Promise<Kudo[]>;

  // Reward Redemptions
  redeemReward(childUserId: string, purchaseId: string): Promise<RewardRedemption>;
  getRedemptionHistory(childUserId: string): Promise<RewardRedemption[]>;
  getChildRedemptions(childUserId: string): Promise<(RewardRedemption & { item?: RewardStoreItem })[]>;

  // Reading Lists
  getReadingLists(userId: string): Promise<ReadingList[]>;
  getReadingList(id: string): Promise<ReadingList | undefined>;
  createReadingList(userId: string, listName: string): Promise<ReadingList>;
  updateReadingList(id: string, data: Partial<ReadingList>): Promise<ReadingList>;
  deleteReadingList(id: string): Promise<void>;
  getReadingListItems(listId: string): Promise<(ReadingListItem & { book?: Book })[]>;
  addBookToReadingList(listId: string, bookId: string): Promise<ReadingListItem>;
  removeBookFromReadingList(listId: string, bookId: string): Promise<void>;
  
  // Reading List Assignments (parent assigns lists to children)
  assignReadingListToChildren(parentUserId: string, readingListId: string, childUserIds: string[]): Promise<ReadingListAssignment[]>;
  unassignReadingListFromChild(readingListId: string, childUserId: string): Promise<void>;
  getChildReadingListAssignments(childUserId: string): Promise<ReadingListAssignment[]>;
  getListAssignmentsForChildren(readingListId: string): Promise<ReadingListAssignment[]>;
  getParentAllAssignments(parentUserId: string): Promise<ReadingListAssignment[]>;
  getReadingListsContainingBook(bookId: string): Promise<ReadingList[]>;
  isReadingListComplete(listId: string, userId: string): Promise<boolean>;
  
  getConversationBetweenUsers(user1Id: string, user2Id: string): Promise<MessageConversation | undefined>;
  createConversation(participantIds: string[]): Promise<MessageConversation>;

  // List completion bonuses
  createListCompletionBonus(bonus: InsertListCompletionBonus): Promise<ListCompletionBonus>;
  getListCompletionBonus(childUserId: string, listId: string): Promise<ListCompletionBonus | undefined>;

  // Messages
  createMessageConversation(conversation: InsertMessageConversation): Promise<MessageConversation>;
  addMessageParticipant(participant: InsertMessageParticipant): Promise<MessageParticipant>;
  sendMessage(message: InsertMessage): Promise<Message>;
  getConversationMessages(conversationId: string): Promise<Message[]>;
  getUserConversations(userId: string): Promise<MessageConversation[]>;
  getUnreadMessageCount(userId: string): Promise<number>;
  markConversationMessagesAsRead(conversationId: string, userId: string): Promise<void>;
  deleteMessageConversation(conversationId: string): Promise<void>;
  clearConversationForUser(conversationId: string, userId: string): Promise<void>;

  // Book Templates
  getBookTemplates(userId?: string): Promise<BookTemplate[]>;
  getBookTemplate(id: string): Promise<BookTemplate | undefined>;
  createBookTemplate(template: InsertBookTemplate): Promise<BookTemplate>;
  updateBookTemplate(id: string, template: Partial<BookTemplate>): Promise<BookTemplate>;
  deleteBookTemplate(id: string): Promise<void>;
  
  // Template Assets
  getTemplateAssets(templateId: string): Promise<TemplateAsset[]>;
  createTemplateAsset(asset: InsertTemplateAsset): Promise<TemplateAsset>;
  deleteTemplateAsset(id: string): Promise<void>;
  deleteAllTemplateAssets(templateId: string): Promise<void>;

  // Meeting Sync State
  getMeetingSyncState(meetingId: string): Promise<MeetingSyncState | undefined>;
  createMeetingSyncState(syncState: InsertMeetingSyncState): Promise<MeetingSyncState>;
  updateMeetingSyncStatePage(meetingId: string, currentPage: number): Promise<MeetingSyncState | undefined>;
  addInviteeToMeeting(meetingId: string, inviteeId: string): Promise<MeetingSyncState | undefined>;
  deleteMeetingSyncState(meetingId: string): Promise<void>;

  // Scheduled Meetings
  getScheduledMeetings(userId: string): Promise<ScheduledMeeting[]>;
  createScheduledMeeting(meeting: InsertScheduledMeeting): Promise<ScheduledMeeting>;
  getAllScheduledMeetings(): Promise<ScheduledMeeting[]>;
  updateScheduledMeetingStatus(id: string, status: string): Promise<ScheduledMeeting>;
}

export class PgStorage implements IStorage {
  async initDefaults() {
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
    const hashedPassword = insertUser.password ? await bcrypt.hash(insertUser.password, 10) : null;
    // Set bookCreatorEnabled to true for Content Creator and Family/Team Account users
    const bookCreatorEnabled = insertUser.userType === "Content Creator" || insertUser.userType === "Family/Team Account";
    const [user] = await getDb().insert(users).values({
      ...insertUser,
      password: hashedPassword,
      bookCreatorEnabled,
    }).returning();
    return user;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await getDb().select().from(users).where(eq(users.googleId, googleId));
    return user;
  }

  async createUserFromGoogle(data: { googleId: string; email: string; firstName: string | null; lastName: string | null; profileImageUrl: string | null; userType: string; preferredLanguage: string }): Promise<User> {
    // Set bookCreatorEnabled to true for Content Creator and Family/Team Account users
    const bookCreatorEnabled = data.userType === "Content Creator" || data.userType === "Family/Team Account";
    const [user] = await getDb().insert(users).values({
      googleId: data.googleId,
      email: data.email,
      firstName: data.firstName,
      lastName: data.lastName,
      profileImageUrl: data.profileImageUrl,
      userType: data.userType,
      preferredLanguage: data.preferredLanguage,
      bookCreatorEnabled,
      password: null,
      isAdmin: false,
    }).returning();
    return user;
  }

  async linkGoogleAccount(userId: string, googleId: string, profileImageUrl?: string | null): Promise<User> {
    const [user] = await getDb()
      .update(users)
      .set({ 
        googleId,
        ...(profileImageUrl ? { profileImageUrl } : {})
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async updateUserMessagingEnabled(id: string, messagingEnabled: boolean): Promise<User> {
    const [updated] = await getDb()
      .update(users)
      .set({ messagingEnabled })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async updateUserPurchasesEnabled(id: string, purchasesEnabled: boolean): Promise<User> {
    const [updated] = await getDb()
      .update(users)
      .set({ purchasesEnabled })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async updateUserActiveParentContext(id: string, activeParentContext: string): Promise<User> {
    const [updated] = await getDb()
      .update(users)
      .set({ activeParentContext })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async updateUserClassroomAccount(id: string, classroomAccountId: string): Promise<User> {
    const [updated] = await getDb()
      .update(users)
      .set({ classroomAccountId })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async updateUserProfile(id: string, data: { firstName?: string; lastName?: string; pseudonym?: string; copyrightInfo?: string; preferredLanguage?: string }): Promise<User | undefined> {
    const [updatedUser] = await getDb()
      .update(users)
      .set(data)
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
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

  async getPendingApprovalBooks(): Promise<Book[]> {
    return getDb().select().from(books).where(
      and(
        eq(books.approvalStatus, "pending_approval"),
        eq(books.isDisabled, false)
      )
    );
  }

  async approveBook(id: string): Promise<Book> {
    const [book] = await getDb()
      .update(books)
      .set({ 
        approvalStatus: "approved",
        isPublic: true 
      })
      .where(eq(books.id, id))
      .returning();
    if (!book) throw new Error("Book not found");
    return book;
  }

  async rejectBook(id: string, rejectionReason: string): Promise<Book> {
    const [book] = await getDb()
      .update(books)
      .set({ 
        approvalStatus: "rejected",
        isPublic: false 
      })
      .where(eq(books.id, id))
      .returning();
    if (!book) throw new Error("Book not found");
    return book;
  }

  // Family Books - Books accessible to parent/child accounts
  async getFamilyBooksForParent(parentUserId: string): Promise<Book[]> {
    // Get all child user IDs for this parent using the error-safe getChildAccounts
    const children = await this.getChildAccounts(parentUserId);
    
    const childIds = children.map(child => child.id);
    
    if (childIds.length === 0) {
      // No children, return only parent's books
      return this.getBooks(parentUserId);
    }
    
    // Get books authored by parent OR any child
    return getDb()
      .select()
      .from(books)
      .where(
        and(
          or(
            eq(books.authorId, parentUserId),
            ...childIds.map(childId => eq(books.authorId, childId))
          ),
          eq(books.isDisabled, false)
        )
      );
  }

  async getBooksAvailableToChild(childUserId: string): Promise<Book[]> {
    // Get the child's parent
    const child = await this.getUser(childUserId);
    if (!child || !child.parentUserId) {
      // No parent, return only child's books
      return this.getBooks(childUserId);
    }
    
    // Get books that are:
    // 1. Authored by the child
    // 2. Authored by parent and marked as availableToChildren
    // 3. Shared with this child
    const sharedBookIds = await getDb()
      .select({ bookId: bookShares.bookId })
      .from(bookShares)
      .where(eq(bookShares.childUserId, childUserId));
    
    const shareConditions = sharedBookIds.length > 0 
      ? sharedBookIds.map(share => eq(books.id, share.bookId))
      : [];
    
    return getDb()
      .select()
      .from(books)
      .where(
        and(
          or(
            eq(books.authorId, childUserId),
            and(
              eq(books.authorId, child.parentUserId),
              eq(books.availableToChildren, true)
            ),
            ...(shareConditions.length > 0 ? shareConditions : [])
          ),
          eq(books.isDisabled, false)
        )
      );
  }

  // Book Shares - For sharing books for editing with child accounts
  async createBookShare(share: InsertBookShare): Promise<BookShare> {
    const [bookShare] = await getDb()
      .insert(bookShares)
      .values(share)
      .returning();
    return bookShare;
  }

  async getBookShare(bookId: string, childUserId: string): Promise<BookShare | undefined> {
    const [share] = await getDb()
      .select()
      .from(bookShares)
      .where(
        and(
          eq(bookShares.bookId, bookId),
          eq(bookShares.childUserId, childUserId)
        )
      );
    return share;
  }

  async getBookShares(bookId: string): Promise<BookShare[]> {
    return getDb()
      .select()
      .from(bookShares)
      .where(eq(bookShares.bookId, bookId));
  }

  async getSharesForUser(userId: string): Promise<BookShare[]> {
    return getDb()
      .select()
      .from(bookShares)
      .where(eq(bookShares.childUserId, userId));
  }

  async revokeBookShare(bookId: string, childUserId: string): Promise<void> {
    await getDb()
      .delete(bookShares)
      .where(
        and(
          eq(bookShares.bookId, bookId),
          eq(bookShares.childUserId, childUserId)
        )
      );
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
  async getCharacters(userId: string): Promise<Character[]> {
    return getDb().select().from(characters).where(eq(characters.userId, userId));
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

  async getUserBookAccess(userId: string, bookId: string): Promise<UserBookAccess | undefined> {
    const result = await getDb()
      .select()
      .from(userBookAccess)
      .where(and(eq(userBookAccess.userId, userId), eq(userBookAccess.bookId, bookId)))
      .limit(1);
    return result[0];
  }

  async getAllUserBookAccess(userId: string): Promise<UserBookAccess[]> {
    const results = await getDb()
      .select()
      .from(userBookAccess)
      .where(eq(userBookAccess.userId, userId));
    return results;
  }

  async trackBookRead(userId: string, bookId: string): Promise<UserBookAccess> {
    const book = await this.getBook(bookId);
    if (!book) throw new Error("Book not found");
    const user = await this.getUser(userId);
    if (!user) throw new Error("User not found");

    const accessCheck = await this.checkBookAccess(
      userId,
      bookId,
      user.userType,
      user.isAdmin,
      book.authorId || undefined
    );
    if (!accessCheck.hasAccess) throw new Error(accessCheck.reason || "Access denied");

    const existing = await this.getUserBookAccess(userId, bookId);
    if (existing) {
      const updated = await getDb()
        .update(userBookAccess)
        .set({
          readsCount: (existing.readsCount || 0) + 1,
          lastAccessedAt: new Date(),
        })
        .where(eq(userBookAccess.id, existing.id))
        .returning();
      return updated[0];
    } else {
      const created = await getDb()
        .insert(userBookAccess)
        .values({
          userId,
          bookId,
          accessType: "purchased",
          readsCount: 1,
          maxPageReached: 0,
          grantedAt: new Date(),
          lastAccessedAt: new Date(),
        })
        .returning();
      return created[0];
    }
  }

  async createBookReadEvent(event: InsertBookReadEvent): Promise<BookReadEvent> {
    const [created] = await getDb()
      .insert(bookReadEvents)
      .values({
        userId: event.userId,
        bookId: event.bookId,
        currentPage: event.currentPage || 1,
        totalPages: event.totalPages || null,
        backgroundColor: event.backgroundColor || null,
        openedAt: new Date(),
        lastReadAt: new Date(),
      })
      .returning();
    return created;
  }

  async updateBookReadProgress(id: string, currentPage: number, totalPages?: number | null, completedAt?: Date): Promise<BookReadEvent> {
    const updateData: any = {
      currentPage,
      lastReadAt: new Date(),
    };
    if (totalPages !== undefined) updateData.totalPages = totalPages;
    if (completedAt !== undefined) updateData.completedAt = completedAt;

    const [updated] = await getDb()
      .update(bookReadEvents)
      .set(updateData)
      .where(eq(bookReadEvents.id, id))
      .returning();
    if (!updated) throw new Error("Read event not found");
    return updated;
  }

  async getLatestReadEvent(userId: string, bookId: string): Promise<BookReadEvent | undefined> {
    const [event] = await getDb()
      .select()
      .from(bookReadEvents)
      .where(
        and(
          eq(bookReadEvents.userId, userId),
          eq(bookReadEvents.bookId, bookId)
        )
      )
      .orderBy(desc(bookReadEvents.lastReadAt))
      .limit(1);
    return event;
  }

  async trackPageProgress(userId: string, bookId: string, pageNumber: number): Promise<UserBookAccess> {
    // Get book and user info to check access
    const book = await this.getBook(bookId);
    if (!book) {
      throw new Error("Book not found");
    }

    const user = await this.getUser(userId);
    if (!user) {
      throw new Error("User not found");
    }

    // Check access before tracking progress - pass the requested page number
    const accessCheck = await this.checkBookAccess(
      userId,
      bookId,
      user.userType,
      user.isAdmin,
      book.authorId || undefined,
      pageNumber
    );

    if (!accessCheck.hasAccess) {
      throw new Error(accessCheck.reason || "Access denied");
    }

    const existing = await this.getUserBookAccess(userId, bookId);
    
    if (existing) {
      const newMaxPage = Math.max(existing.maxPageReached, pageNumber);
      const updated = await getDb()
        .update(userBookAccess)
        .set({
          maxPageReached: newMaxPage,
          lastAccessedAt: new Date(),
        })
        .where(eq(userBookAccess.id, existing.id))
        .returning();
      return updated[0];
    } else {
      const created = await getDb()
        .insert(userBookAccess)
        .values({
          userId,
          bookId,
          readsCount: 0,
          maxPageReached: pageNumber,
        })
        .returning();
      return created[0];
    }
  }

  async getActualContentPageCount(bookId: string, upToPageNumber: number): Promise<number> {
    // Calculate the number of actual content pages (excluding cover and section pages)
    const book = await this.getBook(bookId);
    if (!book) return 0;
    
    const sections = await this.getSections(bookId);
    const sortedSections = sections.sort((a, b) => a.order - b.order);
    
    let pageCount = 0;
    let currentPageNumber = 1;
    
    // Cover page doesn't count (page 1 if exists)
    const hasCover = book.coverImages && book.coverImages.length > 0;
    if (hasCover) {
      currentPageNumber++;
    }
    
    // Process each section
    for (const section of sortedSections) {
      // Section page doesn't count if displaySectionPage is true
      if (section.displaySectionPage && section.images && section.images.length > 0) {
        currentPageNumber++;
      }
      
      // Count actual section pages
      const sectionPages = await this.getSectionPages(section.id);
      for (const page of sectionPages.sort((a, b) => a.pageNumber - b.pageNumber)) {
        if (currentPageNumber > upToPageNumber) {
          break;
        }
        pageCount++;
        currentPageNumber++;
      }
      
      if (currentPageNumber > upToPageNumber) {
        break;
      }
    }
    
    return pageCount;
  }

  async checkBookAccess(
    userId: string, 
    bookId: string, 
    userType: string, 
    isAdmin: boolean, 
    authorId?: string,
    requestedPage?: number
  ): Promise<{ hasAccess: boolean; reason?: string }> {
    // Admins have unlimited access
    if (isAdmin) {
      return { hasAccess: true };
    }

    // Authors have unlimited access to their own books
    if (authorId && authorId === userId) {
      return { hasAccess: true };
    }

    // Get book settings
    const book = await this.getBook(bookId);
    if (!book) {
      return { hasAccess: false, reason: "Book not found" };
    }

    // If no limit is set, allow access
    if (!book.readLimitType) {
      return { hasAccess: true };
    }

    // Get user's access record
    const access = await this.getUserBookAccess(userId, bookId);

    // Check based on limit type
    if (book.readLimitType === "reads" && book.maxReads !== null) {
      const readsCount = access?.readsCount || 0;
      if (readsCount >= book.maxReads) {
        return { hasAccess: false, reason: `Read limit reached (${book.maxReads} reads)` };
      }
    }

    if (book.readLimitType === "pages" && book.maxPages !== null) {
      // Calculate actual content page count (excluding cover and section pages)
      const pageToCheck = requestedPage !== undefined ? requestedPage : (access?.maxPageReached || 0);
      const actualContentPages = await this.getActualContentPageCount(bookId, pageToCheck);
      
      if (actualContentPages > book.maxPages) {
        return { hasAccess: false, reason: `Page limit reached (${book.maxPages} pages)` };
      }
    }

    return { hasAccess: true };
  }

  // User Display Preferences
  async getUserDisplayPreferences(userId: string): Promise<UserDisplayPreferences | undefined> {
    const [prefs] = await getDb()
      .select()
      .from(userDisplayPreferences)
      .where(eq(userDisplayPreferences.userId, userId));
    return prefs;
  }

  async upsertUserDisplayPreferences(preferences: InsertUserDisplayPreferences): Promise<UserDisplayPreferences> {
    const existing = await this.getUserDisplayPreferences(preferences.userId);
    
    if (existing) {
      const [updated] = await getDb()
        .update(userDisplayPreferences)
        .set({
          visibleCategories: preferences.visibleCategories,
          preferredLanguageOnly: preferences.preferredLanguageOnly,
          updatedAt: new Date(),
        })
        .where(eq(userDisplayPreferences.userId, preferences.userId))
        .returning();
      return updated;
    } else {
      const [created] = await getDb()
        .insert(userDisplayPreferences)
        .values(preferences)
        .returning();
      return created;
    }
  }

  async updateChildDisplayPreferences(parentUserId: string, childUserId: string, visibleCategories: string[]): Promise<UserDisplayPreferences | undefined> {
    const child = await this.getUser(childUserId);
    if (!child || child.parentUserId !== parentUserId) {
      throw new Error("Child account not found or not associated with this parent");
    }

    const existing = await this.getUserDisplayPreferences(childUserId);
    
    if (existing) {
      const [updated] = await getDb()
        .update(userDisplayPreferences)
        .set({
          visibleCategories,
          lockedByParent: true,
          updatedAt: new Date(),
        })
        .where(eq(userDisplayPreferences.userId, childUserId))
        .returning();
      return updated;
    } else {
      const [created] = await getDb()
        .insert(userDisplayPreferences)
        .values({
          userId: childUserId,
          visibleCategories,
          preferredLanguageOnly: false,
          lockedByParent: true,
        })
        .returning();
      return created;
    }
  }

  // Account Invitations
  async createAccountInvitation(parentUserId: string, email: string, expiresAt: Date, inviterType: "family" | "classroom" = "family"): Promise<AccountInvitation> {
    const inviteCode = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const [invitation] = await getDb()
      .insert(accountInvitations)
      .values({
        parentUserId,
        email,
        inviteCode,
        inviterType,
        expiresAt,
        status: "pending",
      })
      .returning();
    return invitation;
  }

  async getAccountInvitation(inviteCode: string): Promise<AccountInvitation | undefined> {
    const [invitation] = await getDb()
      .select()
      .from(accountInvitations)
      .where(eq(accountInvitations.inviteCode, inviteCode));
    return invitation;
  }

  async getInvitationByCode(inviteCode: string): Promise<AccountInvitation | undefined> {
    return this.getAccountInvitation(inviteCode);
  }

  async updateInvitationStatus(invitationId: string, status: string): Promise<AccountInvitation | undefined> {
    const [updatedInvitation] = await getDb()
      .update(accountInvitations)
      .set({ status })
      .where(eq(accountInvitations.id, invitationId))
      .returning();
    return updatedInvitation;
  }

  async getParentInvitations(parentUserId: string): Promise<AccountInvitation[]> {
    const invitations = await getDb()
      .select()
      .from(accountInvitations)
      .where(eq(accountInvitations.parentUserId, parentUserId))
      .orderBy(desc(accountInvitations.createdAt));
    return invitations;
  }

  async disablePendingInvitationsByEmail(parentUserId: string, email: string): Promise<void> {
    await getDb()
      .update(accountInvitations)
      .set({ status: "disabled" })
      .where(
        and(
          eq(accountInvitations.parentUserId, parentUserId),
          eq(accountInvitations.email, email),
          eq(accountInvitations.status, "pending")
        )
      );
  }

  async disableInvitationById(parentUserId: string, invitationId: string): Promise<void> {
    const invitation = await getDb()
      .select()
      .from(accountInvitations)
      .where(eq(accountInvitations.id, invitationId));
    
    if (!invitation.length || invitation[0].parentUserId !== parentUserId) {
      throw new Error("Invitation not found or not authorized");
    }

    await getDb()
      .update(accountInvitations)
      .set({ status: "disabled" })
      .where(eq(accountInvitations.id, invitationId));
  }

  async acceptAccountInvitation(inviteCode: string, userId: string): Promise<void> {
    const invitation = await this.getAccountInvitation(inviteCode);
    if (!invitation) {
      throw new Error("Invitation not found");
    }

    if (invitation.status !== "pending") {
      throw new Error("Invitation already used or expired");
    }

    if (new Date() > new Date(invitation.expiresAt)) {
      await getDb()
        .update(accountInvitations)
        .set({ status: "expired" })
        .where(eq(accountInvitations.inviteCode, inviteCode));
      throw new Error("Invitation expired");
    }

    await getDb()
      .update(users)
      .set({ parentUserId: invitation.parentUserId })
      .where(eq(users.id, userId));

    await getDb()
      .update(accountInvitations)
      .set({ status: "accepted" })
      .where(eq(accountInvitations.inviteCode, inviteCode));
  }

  async getChildAccounts(parentUserId: string): Promise<User[]> {
    try {
      const children = await getDb()
        .select()
        .from(users)
        .where(eq(users.parentUserId, parentUserId));
      return children;
    } catch (error: any) {
      // Handle case where parent_user_id column doesn't exist in some database replicas
      if (error?.code === '42703' || error?.message?.includes('parent_user_id')) {
        console.warn('getChildAccounts: parent_user_id column not available, returning empty array');
        return [];
      }
      throw error;
    }
  }

  async getClassroomChildren(classroomAccountId: string): Promise<User[]> {
    const children = await getDb()
      .select()
      .from(users)
      .where(eq(users.classroomAccountId, classroomAccountId));
    return children;
  }

  async linkChildToClassroom(childUserId: string, classroomAccountId: string): Promise<User> {
    const [updated] = await getDb()
      .update(users)
      .set({ classroomAccountId })
      .where(eq(users.id, childUserId))
      .returning();
    return updated;
  }

  async linkChildToFamily(childUserId: string, familyAccountId: string): Promise<User> {
    const [updated] = await getDb()
      .update(users)
      .set({ parentUserId: familyAccountId })
      .where(eq(users.id, childUserId))
      .returning();
    return updated;
  }

  async getClassroomSignupCode(classroomUserId: string): Promise<ClassroomSignupCode | undefined> {
    const [code] = await getDb()
      .select()
      .from(classroomSignupCodes)
      .where(eq(classroomSignupCodes.classroomUserId, classroomUserId));
    return code;
  }

  async getClassroomBySignupCode(signupCode: string): Promise<{ classroom: User; signupCode: ClassroomSignupCode } | undefined> {
    const [result] = await getDb()
      .select()
      .from(classroomSignupCodes)
      .where(eq(classroomSignupCodes.signupCode, signupCode));
    
    if (!result) return undefined;
    
    const classroom = await this.getUser(result.classroomUserId);
    if (!classroom) return undefined;
    
    return { classroom, signupCode: result };
  }

  async createClassroomSignupCode(classroomUserId: string): Promise<ClassroomSignupCode> {
    // Generate a unique 8-character alphanumeric code
    const signupCode = Math.random().toString(36).substring(2, 10).toUpperCase();
    const [code] = await getDb()
      .insert(classroomSignupCodes)
      .values({
        classroomUserId,
        signupCode,
      })
      .returning();
    return code;
  }

  async updateChildBookCreatorAccess(parentUserId: string, childUserId: string, enabled: boolean): Promise<User | undefined> {
    // Verify the child belongs to this parent
    const child = await this.getUser(childUserId);
    if (!child || child.parentUserId !== parentUserId) {
      throw new Error("Child account not found or not associated with this parent account");
    }

    const [updatedUser] = await getDb()
      .update(users)
      .set({ bookCreatorEnabled: enabled })
      .where(eq(users.id, childUserId))
      .returning();
    
    return updatedUser;
  }

  // Tags
  async getFrequentTags(limit = 20): Promise<{ tag: string; count: number }[]> {
    const allBooks = await getDb().select().from(books);
    const tagCounts = new Map<string, number>();

    for (const book of allBooks) {
      if (book.tags) {
        for (const tag of book.tags) {
          tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        }
      }
    }

    return Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  // Cart
  async getCartItems(userId: string): Promise<(CartItem & { book?: Book })[]> {
    const items = await getDb()
      .select()
      .from(cartItems)
      .where(eq(cartItems.userId, userId));
    
    // Fetch book details for each cart item
    const itemsWithBooks = await Promise.all(
      items.map(async (item) => {
        const book = await this.getBook(item.bookId);
        return { ...item, book };
      })
    );
    
    return itemsWithBooks;
  }

  async addToCart(userId: string, bookId: string, quantity = 1): Promise<CartItem> {
    // Track cart addition event
    await getDb()
      .insert(bookCartEvents)
      .values({ userId, bookId });
    
    // Add to user's own cart (each child has their own cart)
    const [existing] = await getDb()
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.bookId, bookId)));
    
    if (existing) {
      // Item already in cart - increase quantity
      const [updated] = await getDb()
        .update(cartItems)
        .set({ quantity: existing.quantity + quantity })
        .where(eq(cartItems.id, existing.id))
        .returning();
      return updated;
    } else {
      // Add new item to user's cart
      const [newItem] = await getDb()
        .insert(cartItems)
        .values({ 
          userId, 
          bookId, 
          quantity
        })
        .returning();
      return newItem;
    }
  }

  async updateCartItem(id: string, quantity: number): Promise<CartItem> {
    const [updated] = await getDb()
      .update(cartItems)
      .set({ quantity })
      .where(eq(cartItems.id, id))
      .returning();
    return updated;
  }

  async removeFromCart(id: string): Promise<void> {
    await getDb().delete(cartItems).where(eq(cartItems.id, id));
  }

  async clearCart(userId: string): Promise<void> {
    await getDb().delete(cartItems).where(eq(cartItems.userId, userId));
  }

  async getParentCartItems(parentUserId: string): Promise<(CartItem & { book?: Book; users?: User[] })[]> {
    // Get all children of this parent
    const children = await getDb()
      .select()
      .from(users)
      .where(eq(users.parentUserId, parentUserId));
    
    const childIds = children.map(c => c.id);
    
    // Get cart items from all children
    let allChildItems: CartItem[] = [];
    if (childIds.length > 0) {
      allChildItems = await getDb()
        .select()
        .from(cartItems)
        .where(inArray(cartItems.userId, childIds));
    }
    
    // Also get parent's own cart items
    const parentCartItems = await getDb()
      .select()
      .from(cartItems)
      .where(eq(cartItems.userId, parentUserId));
    
    // Consolidate items by bookId
    const consolidatedMap = new Map<string, { bookId: string; quantity: number; requesterIds: string[] }>();
    
    // Add parent's items
    for (const item of parentCartItems) {
      consolidatedMap.set(item.bookId, {
        bookId: item.bookId,
        quantity: item.quantity,
        requesterIds: [parentUserId]
      });
    }
    
    // Add children's items
    for (const item of allChildItems) {
      const existing = consolidatedMap.get(item.bookId);
      if (existing) {
        // Consolidate: add quantity and add child to requesters if not already there
        existing.quantity += item.quantity;
        if (!existing.requesterIds.includes(item.userId)) {
          existing.requesterIds.push(item.userId);
        }
      } else {
        consolidatedMap.set(item.bookId, {
          bookId: item.bookId,
          quantity: item.quantity,
          requesterIds: [item.userId]
        });
      }
    }
    
    // Convert to CartItem format with book and user details
    const consolidatedItems = await Promise.all(
      Array.from(consolidatedMap.values()).map(async (item) => {
        const book = await this.getBook(item.bookId);
        const users = await Promise.all(
          item.requesterIds.map(id => this.getUser(id))
        );
        return {
          id: `${parentUserId}-${item.bookId}`, // Virtual ID for consolidated items
          userId: parentUserId,
          bookId: item.bookId,
          quantity: item.quantity,
          requestedBy: item.requesterIds,
          book,
          users: users.filter(u => u !== undefined) as User[]
        };
      })
    );

    return consolidatedItems;
  }

  // Orders
  async createOrder(userId: string, totalAmount: string, items: { bookId: string; quantity: number; price: string }[]): Promise<Order> {
    const [order] = await getDb()
      .insert(orders)
      .values({
        userId,
        totalPrice: totalAmount,
        status: "completed",
      })
      .returning();
    
    // Create order items
    for (const item of items) {
      await getDb()
        .insert(orderItems)
        .values({
          orderId: order.id,
          bookId: item.bookId,
          quantity: item.quantity,
          price: item.price,
        });
    }
    
    // Grant book access to all family members (buyer and their family)
    const buyer = await this.getUser(userId);
    if (buyer) {
      // Determine family members based on buyer's role
      let familyUserIds: string[] = [userId]; // Always include the buyer
      
      if (buyer.userType === "Family/Team Account") {
        // Buyer is a parent - grant access to all their children
        const children = await this.getChildAccounts(userId);
        familyUserIds = [userId, ...children.map(c => c.id)];
      } else if (buyer.parentUserId) {
        // Buyer is a child - grant access to parent and all siblings
        const parent = await this.getUser(buyer.parentUserId);
        const siblings = await this.getChildAccounts(buyer.parentUserId);
        familyUserIds = [buyer.parentUserId, ...siblings.map(s => s.id)];
      }
      
      // Grant access to all books in the order for all family members
      for (const familyUserId of familyUserIds) {
        for (const item of items) {
          // Check if access already exists
          const existing = await getDb()
            .select()
            .from(userBookAccess)
            .where(and(eq(userBookAccess.userId, familyUserId), eq(userBookAccess.bookId, item.bookId)));
          
          if (!existing.length) {
            // Grant new access
            await getDb()
              .insert(userBookAccess)
              .values({
                userId: familyUserId,
                bookId: item.bookId,
                accessType: "family_shared",
              });
          }
        }
      }
    }
    
    return order;
  }

  async getOrders(userId: string): Promise<(Order & { items?: (OrderItem & { book?: Book })[] })[]> {
    const userOrders = await getDb()
      .select()
      .from(orders)
      .where(eq(orders.userId, userId));
    
    // Fetch order items with books for each order
    const ordersWithItems = await Promise.all(
      userOrders.map(async (order) => {
        const items = await getDb()
          .select({
            id: orderItems.id,
            orderId: orderItems.orderId,
            bookId: orderItems.bookId,
            quantity: orderItems.quantity,
            price: orderItems.price,
            book: books,
          })
          .from(orderItems)
          .leftJoin(books, eq(orderItems.bookId, books.id))
          .where(eq(orderItems.orderId, order.id));
        
        return {
          ...order,
          items: items as (OrderItem & { book?: Book })[],
        };
      })
    );
    
    return ordersWithItems;
  }

  // Favorites
  async getFavorites(userId: string): Promise<(Favorite & { book?: Book })[]> {
    const result = await getDb()
      .select({
        id: favorites.id,
        userId: favorites.userId,
        bookId: favorites.bookId,
        createdAt: favorites.createdAt,
        book: books,
      })
      .from(favorites)
      .leftJoin(books, eq(favorites.bookId, books.id))
      .where(eq(favorites.userId, userId));
    
    return result as (Favorite & { book?: Book })[];
  }

  async addToFavorites(userId: string, bookId: string): Promise<Favorite> {
    const [favorite] = await getDb()
      .insert(favorites)
      .values({ userId, bookId })
      .returning();
    return favorite;
  }

  async removeFromFavorites(userId: string, bookId: string): Promise<void> {
    await getDb()
      .delete(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.bookId, bookId)));
  }

  async isFavorite(userId: string, bookId: string): Promise<boolean> {
    const result = await getDb()
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.bookId, bookId)));
    return result.length > 0;
  }

  // Recently Viewed
  async getRecentlyViewed(userId: string, limit: number = 10): Promise<(RecentlyViewedBook & { book?: Book })[]> {
    const result = await getDb()
      .select({
        id: recentlyViewedBooks.id,
        userId: recentlyViewedBooks.userId,
        bookId: recentlyViewedBooks.bookId,
        viewedAt: recentlyViewedBooks.viewedAt,
        book: books,
      })
      .from(recentlyViewedBooks)
      .leftJoin(books, eq(recentlyViewedBooks.bookId, books.id))
      .where(eq(recentlyViewedBooks.userId, userId))
      .orderBy(desc(recentlyViewedBooks.viewedAt))
      .limit(limit);
    
    return result as (RecentlyViewedBook & { book?: Book })[];
  }

  async recordRecentlyViewed(userId: string, bookId: string): Promise<RecentlyViewedBook> {
    // Check if this user-book combination already exists
    const existing = await getDb()
      .select()
      .from(recentlyViewedBooks)
      .where(and(eq(recentlyViewedBooks.userId, userId), eq(recentlyViewedBooks.bookId, bookId)));
    
    if (existing.length > 0) {
      // Update the viewedAt timestamp
      const [updated] = await getDb()
        .update(recentlyViewedBooks)
        .set({ viewedAt: new Date() })
        .where(and(eq(recentlyViewedBooks.userId, userId), eq(recentlyViewedBooks.bookId, bookId)))
        .returning();
      return updated;
    } else {
      // Insert new record
      const [record] = await getDb()
        .insert(recentlyViewedBooks)
        .values({ userId, bookId })
        .returning();
      return record;
    }
  }

  async createBookReadEvent(userId: string, bookId: string): Promise<BookReadEvent> {
    const pages = await this.getPages(bookId);
    const totalPages = pages.length > 0 ? pages.length : 0;
    
    const [event] = await getDb().insert(bookReadEvents).values({
      userId,
      bookId,
      currentPage: 1,
      totalPages: totalPages || null,
    }).returning();
    return event;
  }

  async updateBookReadProgress(eventId: string, currentPage: number): Promise<BookReadEvent> {
    const [event] = await getDb().select().from(bookReadEvents).where(eq(bookReadEvents.id, eventId));
    if (!event) throw new Error("Read event not found");

    const isCompleted = event.totalPages && currentPage >= event.totalPages;
    
    const [updated] = await getDb()
      .update(bookReadEvents)
      .set({
        currentPage,
        lastReadAt: new Date(),
        completedAt: isCompleted ? new Date() : event.completedAt,
      })
      .where(eq(bookReadEvents.id, eventId))
      .returning();
    return updated;
  }

  async getLatestReadEvent(userId: string, bookId: string): Promise<BookReadEvent | undefined> {
    const results = await getDb()
      .select()
      .from(bookReadEvents)
      .where(and(eq(bookReadEvents.userId, userId), eq(bookReadEvents.bookId, bookId)))
      .orderBy(desc(bookReadEvents.openedAt))
      .limit(1);
    return results[0];
  }

  async getBookReadEvents(bookId: string): Promise<BookReadEvent[]> {
    const events = await getDb()
      .select()
      .from(bookReadEvents)
      .where(eq(bookReadEvents.bookId, bookId));
    return events;
  }

  async getBookReadCount(bookId: string): Promise<number> {
    const result = await getDb()
      .select({ count: sql<number>`sum(${userBookAccess.readsCount})` })
      .from(userBookAccess)
      .where(eq(userBookAccess.bookId, bookId));
    return Number(result[0]?.count || 0);
  }

  async getBookAnalyticsEvents(bookId: string): Promise<any[]> {
    const results = await getDb()
      .select({
        id: userBookAccess.id,
        userId: userBookAccess.userId,
        bookId: userBookAccess.bookId,
        openedAt: userBookAccess.lastAccessedAt,
      })
      .from(userBookAccess)
      .where(and(eq(userBookAccess.bookId, bookId), gt(userBookAccess.readsCount, 0)));
    return results;
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    const result = await getDb()
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
    return result;
  }

  async getUnreadNotificationsCount(userId: string): Promise<number> {
    const result = await getDb()
      .select({ count: count() })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          eq(notifications.isRead, false)
        )
      );
    return result[0]?.count || 0;
  }

  async createNotification(userId: string, bookId: string | null, type: string, message: string): Promise<Notification> {
    const [notification] = await getDb()
      .insert(notifications)
      .values({
        userId,
        bookId,
        type,
        message,
        isRead: false,
      })
      .returning();
    return notification;
  }

  async markNotificationAsRead(notificationId: string): Promise<void> {
    await getDb()
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, notificationId));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await getDb()
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  }

  async clearAllNotifications(userId: string): Promise<void> {
    await getDb()
      .delete(notifications)
      .where(eq(notifications.userId, userId));
  }

  async getDownloadedImages(): Promise<DownloadedImage[]> {
    return await getDb().select().from(downloadedImages).orderBy(desc(downloadedImages.createdAt));
  }

  async addDownloadedImage(image: InsertDownloadedImage): Promise<DownloadedImage> {
    const [newImage] = await getDb()
      .insert(downloadedImages)
      .values(image)
      .returning();
    return newImage;
  }

  async getUploadedImages(userId: string): Promise<UploadedImage[]> {
    return await getDb()
      .select()
      .from(uploadedImages)
      .where(eq(uploadedImages.userId, userId))
      .orderBy(desc(uploadedImages.createdAt));
  }

  async addUploadedImage(image: InsertUploadedImage): Promise<UploadedImage> {
    const [newImage] = await getDb()
      .insert(uploadedImages)
      .values(image)
      .returning();
    return newImage;
  }

  // Points Management
  async createPointsRange(range: InsertPointsRange): Promise<PointsRange> {
    const [newRange] = await getDb()
      .insert(pointsRanges)
      .values(range)
      .returning();
    return newRange;
  }

  async getPointsRanges(childUserId: string): Promise<PointsRange[]> {
    return await getDb()
      .select()
      .from(pointsRanges)
      .where(eq(pointsRanges.childUserId, childUserId))
      .orderBy(pointsRanges.fromPercentage);
  }

  async updatePointsRange(id: string, range: Partial<PointsRange>): Promise<PointsRange> {
    const [updatedRange] = await getDb()
      .update(pointsRanges)
      .set(range)
      .where(eq(pointsRanges.id, id))
      .returning();
    return updatedRange;
  }

  async deletePointsRange(id: string): Promise<void> {
    await getDb()
      .delete(pointsRanges)
      .where(eq(pointsRanges.id, id));
  }

  async getChildPoints(childUserId: string): Promise<ChildPoints | undefined> {
    const [points] = await getDb()
      .select()
      .from(childPoints)
      .where(eq(childPoints.childUserId, childUserId));
    return points;
  }

  async updateChildPoints(childUserId: string, pointsToAdd: number): Promise<ChildPoints> {
    const existing = await this.getChildPoints(childUserId);
    
    if (existing) {
      const [updated] = await getDb()
        .update(childPoints)
        .set({ 
          totalPoints: existing.totalPoints + pointsToAdd,
          updatedAt: new Date()
        })
        .where(eq(childPoints.childUserId, childUserId))
        .returning();
      return updated;
    } else {
      const [created] = await getDb()
        .insert(childPoints)
        .values({
          childUserId,
          totalPoints: pointsToAdd,
        })
        .returning();
      return created;
    }
  }

  async createQuizPointsHistory(history: InsertQuizPointsHistory): Promise<QuizPointsHistory> {
    const [newHistory] = await getDb()
      .insert(quizPointsHistory)
      .values(history)
      .returning();
    return newHistory;
  }

  async getQuizPointsHistory(childUserId: string): Promise<QuizPointsHistory[]> {
    return await getDb()
      .select()
      .from(quizPointsHistory)
      .where(eq(quizPointsHistory.childUserId, childUserId))
      .orderBy(desc(quizPointsHistory.createdAt));
  }

  async getHighestQuizScore(userId: string, bookId: string): Promise<number | null> {
    const results = await getDb()
      .select()
      .from(quizResults)
      .where(
        and(
          eq(quizResults.userId, userId),
          eq(quizResults.bookId, bookId)
        )
      );
    
    if (results.length === 0) {
      return null;
    }
    
    const percentages = results.map(r => (r.score / r.totalQuestions) * 100);
    return Math.max(...percentages);
  }

  // Reward Store Methods
  async getRewardStoreItems(childUserId: string): Promise<RewardStoreItem[]> {
    return await getDb()
      .select()
      .from(rewardStoreItems)
      .where(eq(rewardStoreItems.childUserId, childUserId))
      .orderBy(desc(rewardStoreItems.createdAt));
  }

  async getRewardStoreItemById(id: string): Promise<RewardStoreItem | undefined> {
    const [item] = await getDb()
      .select()
      .from(rewardStoreItems)
      .where(eq(rewardStoreItems.id, id));
    return item;
  }

  async createRewardStoreItem(item: InsertRewardStoreItem): Promise<RewardStoreItem> {
    const [newItem] = await getDb()
      .insert(rewardStoreItems)
      .values(item)
      .returning();
    return newItem;
  }

  async updateRewardStoreItem(id: string, item: Partial<InsertRewardStoreItem>): Promise<RewardStoreItem> {
    const [updatedItem] = await getDb()
      .update(rewardStoreItems)
      .set(item)
      .where(eq(rewardStoreItems.id, id))
      .returning();
    return updatedItem;
  }

  async deleteRewardStoreItem(id: string): Promise<void> {
    await getDb()
      .delete(rewardStoreItems)
      .where(eq(rewardStoreItems.id, id));
  }

  // Kudos Methods
  async getKudos(childUserId: string): Promise<Kudo[]> {
    return await getDb()
      .select()
      .from(kudos)
      .where(eq(kudos.childUserId, childUserId))
      .orderBy(desc(kudos.createdAt));
  }

  async getKudoById(id: string): Promise<Kudo | undefined> {
    const [kudo] = await getDb()
      .select()
      .from(kudos)
      .where(eq(kudos.id, id));
    return kudo;
  }

  async createKudo(item: InsertKudos): Promise<Kudo> {
    const [newKudo] = await getDb()
      .insert(kudos)
      .values(item)
      .returning();
    return newKudo;
  }

  async updateKudo(id: string, item: Partial<InsertKudos>): Promise<Kudo> {
    const [updatedKudo] = await getDb()
      .update(kudos)
      .set(item)
      .where(eq(kudos.id, id))
      .returning();
    return updatedKudo;
  }

  async deleteKudo(id: string): Promise<void> {
    await getDb()
      .delete(kudos)
      .where(eq(kudos.id, id));
  }

  async getParentKudos(parentUserId: string): Promise<Kudo[]> {
    return await getDb()
      .select()
      .from(kudos)
      .where(and(eq(kudos.parentUserId, parentUserId), isNull(kudos.childUserId)))
      .orderBy(desc(kudos.createdAt));
  }

  async getChildReceivedKudos(childUserId: string): Promise<Kudo[]> {
    return await getDb()
      .select()
      .from(kudos)
      .where(eq(kudos.childUserId, childUserId))
      .orderBy(desc(kudos.createdAt));
  }

  async getUnreadKudosCount(childUserId: string): Promise<number> {
    const result = await getDb()
      .select({ count: sql`COUNT(*)` })
      .from(kudos)
      .where(and(eq(kudos.childUserId, childUserId), eq(kudos.viewed, false)));
    return Number(result[0]?.count || 0);
  }

  async markKudosAsViewed(childUserId: string): Promise<void> {
    await getDb()
      .update(kudos)
      .set({ viewed: true })
      .where(and(eq(kudos.childUserId, childUserId), eq(kudos.viewed, false)));
  }

  async purchaseRewardItem(childUserId: string, itemId: string): Promise<RewardsPurchase> {
    const db = getDb();
    
    // Get the item to check points cost and ownership
    const [item] = await db
      .select()
      .from(rewardStoreItems)
      .where(eq(rewardStoreItems.id, itemId));
    
    if (!item) {
      throw new Error("Reward item not found");
    }
    
    // Verify the reward belongs to this child
    if (item.childUserId !== childUserId) {
      throw new Error("You can only purchase rewards created for your account");
    }
    
    // Get child's current points
    const [childPointsRecord] = await db
      .select()
      .from(childPoints)
      .where(eq(childPoints.childUserId, childUserId));
    
    if (!childPointsRecord || childPointsRecord.totalPoints < item.pointsCost) {
      throw new Error("Insufficient points");
    }
    
    // Deduct points
    await db
      .update(childPoints)
      .set({ 
        totalPoints: childPointsRecord.totalPoints - item.pointsCost,
        updatedAt: new Date()
      })
      .where(eq(childPoints.childUserId, childUserId));
    
    // Create purchase record
    const [purchase] = await db
      .insert(rewardsPurchases)
      .values({
        childUserId,
        itemId,
      })
      .returning();
    
    return purchase;
  }

  async getRewardsPurchaseHistory(childUserId: string): Promise<(RewardsPurchase & { item?: RewardStoreItem })[]> {
    const purchases = await getDb()
      .select()
      .from(rewardsPurchases)
      .where(eq(rewardsPurchases.childUserId, childUserId))
      .orderBy(desc(rewardsPurchases.purchasedAt));
    
    // Fetch associated items
    const purchasesWithItems = await Promise.all(
      purchases.map(async (purchase) => {
        const [item] = await getDb()
          .select()
          .from(rewardStoreItems)
          .where(eq(rewardStoreItems.id, purchase.itemId));
        
        return { ...purchase, item };
      })
    );
    
    return purchasesWithItems;
  }

  async getParentRewardItems(parentUserId: string, childUserId: string): Promise<RewardStoreItem[]> {
    return await getDb()
      .select()
      .from(rewardStoreItems)
      .where(
        and(
          eq(rewardStoreItems.parentUserId, parentUserId),
          eq(rewardStoreItems.childUserId, childUserId)
        )
      )
      .orderBy(desc(rewardStoreItems.createdAt));
  }

  // Reward Redemptions
  async redeemReward(childUserId: string, purchaseId: string): Promise<RewardRedemption> {
    const db = getDb();
    
    // Verify the purchase belongs to this child
    const [purchase] = await db
      .select()
      .from(rewardsPurchases)
      .where(
        and(
          eq(rewardsPurchases.id, purchaseId),
          eq(rewardsPurchases.childUserId, childUserId)
        )
      );
    
    if (!purchase) {
      throw new Error("Purchase not found");
    }
    
    // Check if already redeemed
    const [existing] = await db
      .select()
      .from(rewardRedemptions)
      .where(eq(rewardRedemptions.rewardPurchaseId, purchaseId));
    
    if (existing) {
      throw new Error("This reward has already been redeemed");
    }
    
    // Create redemption record
    const [redemption] = await db
      .insert(rewardRedemptions)
      .values({
        childUserId,
        rewardPurchaseId: purchaseId,
        itemId: purchase.itemId,
      })
      .returning();
    
    return redemption;
  }

  async getRedemptionHistory(childUserId: string): Promise<RewardRedemption[]> {
    return await getDb()
      .select()
      .from(rewardRedemptions)
      .where(eq(rewardRedemptions.childUserId, childUserId))
      .orderBy(desc(rewardRedemptions.redeemedAt));
  }

  async getChildRedemptions(childUserId: string): Promise<(RewardRedemption & { item?: RewardStoreItem })[]> {
    const redemptions = await getDb()
      .select()
      .from(rewardRedemptions)
      .where(eq(rewardRedemptions.childUserId, childUserId))
      .orderBy(desc(rewardRedemptions.redeemedAt));
    
    // Fetch associated items
    const redemptionsWithItems = await Promise.all(
      redemptions.map(async (redemption) => {
        const [item] = await getDb()
          .select()
          .from(rewardStoreItems)
          .where(eq(rewardStoreItems.id, redemption.itemId));
        
        return { ...redemption, item };
      })
    );
    
    return redemptionsWithItems;
  }

  // Reading Lists
  async getReadingLists(userId: string): Promise<ReadingList[]> {
    return await getDb()
      .select()
      .from(readingLists)
      .where(eq(readingLists.userId, userId))
      .orderBy(desc(readingLists.createdAt));
  }

  async getReadingList(id: string): Promise<ReadingList | undefined> {
    const [list] = await getDb()
      .select()
      .from(readingLists)
      .where(eq(readingLists.id, id));
    return list;
  }

  async createReadingList(userId: string, listName: string): Promise<ReadingList> {
    const [list] = await getDb()
      .insert(readingLists)
      .values({ userId, listName })
      .returning();
    return list;
  }

  async updateReadingList(id: string, data: Partial<ReadingList>): Promise<ReadingList> {
    const [list] = await getDb()
      .update(readingLists)
      .set(data)
      .where(eq(readingLists.id, id))
      .returning();
    return list;
  }

  async deleteReadingList(id: string): Promise<void> {
    await getDb().delete(readingLists).where(eq(readingLists.id, id));
  }

  async getReadingListItems(listId: string): Promise<any[]> {
    // First get all items for this list
    const items = await getDb()
      .select({
        id: readingListItems.id,
        readingListId: readingListItems.readingListId,
        bookId: readingListItems.bookId,
        addedAt: readingListItems.addedAt,
      })
      .from(readingListItems)
      .where(eq(readingListItems.readingListId, listId))
      .orderBy(desc(readingListItems.addedAt));

    // For each item, get the book details
    const result = await Promise.all(
      items.map(async (item) => {
        const bookResults = await getDb()
          .select({
            id: books.id,
            title: books.title,
            coverImages: books.coverImages,
            category: books.category,
          })
          .from(books)
          .where(eq(books.id, item.bookId));

        const book = bookResults[0];

        return {
          id: item.id,
          readingListId: item.readingListId,
          bookId: item.bookId,
          addedAt: item.addedAt,
          book: book ? {
            id: book.id,
            title: book.title,
            category: book.category,
            coverImageUrl: book.coverImages?.[0]?.url,
          } : undefined,
        };
      })
    );

    return result;
  }

  async addBookToReadingList(listId: string, bookId: string): Promise<ReadingListItem> {
    // Check if the book already exists in the list
    const existing = await getDb()
      .select()
      .from(readingListItems)
      .where(and(eq(readingListItems.readingListId, listId), eq(readingListItems.bookId, bookId)))
      .limit(1);
    
    if (existing.length > 0) {
      return existing[0];
    }

    const [item] = await getDb()
      .insert(readingListItems)
      .values({ readingListId: listId, bookId })
      .returning();
    return item;
  }

  async removeBookFromReadingList(listId: string, bookId: string): Promise<void> {
    await getDb()
      .delete(readingListItems)
      .where(and(eq(readingListItems.readingListId, listId), eq(readingListItems.bookId, bookId)));
  }

  // Reading List Assignments
  async assignReadingListToChildren(parentUserId: string, readingListId: string, childUserIds: string[]): Promise<ReadingListAssignment[]> {
    const assignments = await Promise.all(
      childUserIds.map(async (childUserId) => {
        const existing = await getDb()
          .select()
          .from(readingListAssignments)
          .where(
            and(
              eq(readingListAssignments.readingListId, readingListId),
              eq(readingListAssignments.childUserId, childUserId)
            )
          )
          .limit(1);
        
        if (existing.length > 0) {
          return existing[0];
        }

        const [assignment] = await getDb()
          .insert(readingListAssignments)
          .values({
            readingListId,
            parentUserId,
            childUserId,
          })
          .returning();
        return assignment;
      })
    );
    return assignments;
  }

  async unassignReadingListFromChild(readingListId: string, childUserId: string): Promise<void> {
    await getDb()
      .delete(readingListAssignments)
      .where(
        and(
          eq(readingListAssignments.readingListId, readingListId),
          eq(readingListAssignments.childUserId, childUserId)
        )
      );
  }

  async getChildReadingListAssignments(childUserId: string): Promise<ReadingListAssignment[]> {
    return await getDb()
      .select()
      .from(readingListAssignments)
      .where(eq(readingListAssignments.childUserId, childUserId))
      .orderBy(desc(readingListAssignments.assignedAt));
  }

  async getListAssignmentsForChildren(readingListId: string): Promise<ReadingListAssignment[]> {
    return await getDb()
      .select()
      .from(readingListAssignments)
      .where(eq(readingListAssignments.readingListId, readingListId))
      .orderBy(desc(readingListAssignments.assignedAt));
  }

  async getParentAllAssignments(parentUserId: string): Promise<ReadingListAssignment[]> {
    // Get all reading lists created by this parent
    const parentLists = await getDb()
      .select({ id: readingLists.id })
      .from(readingLists)
      .where(eq(readingLists.userId, parentUserId));

    if (parentLists.length === 0) {
      return [];
    }

    const listIds = parentLists.map(l => l.id);

    // Get all assignments for these lists
    return await getDb()
      .select()
      .from(readingListAssignments)
      .where(inArray(readingListAssignments.readingListId, listIds))
      .orderBy(desc(readingListAssignments.assignedAt));
  }

  async getReadingListsContainingBook(bookId: string): Promise<ReadingList[]> {
    const listItems = await getDb()
      .select({ readingListId: readingListItems.readingListId })
      .from(readingListItems)
      .where(eq(readingListItems.bookId, bookId));
    
    if (listItems.length === 0) return [];
    
    const lists = await getDb()
      .select()
      .from(readingLists)
      .where(
        inArray(
          readingLists.id,
          listItems.map(item => item.readingListId)
        )
      );
    
    return lists;
  }

  async isReadingListComplete(listId: string, userId: string): Promise<boolean> {
    const items = await getDb()
      .select({ bookId: readingListItems.bookId })
      .from(readingListItems)
      .where(eq(readingListItems.readingListId, listId));
    
    if (items.length === 0) return false;
    
    // Check if user has quiz results for all books
    const db = getDb();
    for (const item of items) {
      const result = await db
        .select()
        .from(quizResults)
        .where(
          and(
            eq(quizResults.bookId, item.bookId),
            eq(quizResults.userId, userId)
          )
        )
        .limit(1);
      
      if (result.length === 0) return false;
    }
    
    return true;
  }

  async createListCompletionBonus(bonus: InsertListCompletionBonus): Promise<ListCompletionBonus> {
    const [result] = await getDb()
      .insert(listCompletionBonuses)
      .values(bonus)
      .returning();
    return result;
  }

  async getListCompletionBonus(childUserId: string, listId: string): Promise<ListCompletionBonus | undefined> {
    const [result] = await getDb()
      .select()
      .from(listCompletionBonuses)
      .where(
        and(
          eq(listCompletionBonuses.childUserId, childUserId),
          eq(listCompletionBonuses.readingListId, listId)
        )
      )
      .limit(1);
    return result;
  }

  // Messages
  async getConversationBetweenUsers(user1Id: string, user2Id: string): Promise<MessageConversation | undefined> {
    const user1Participations = await getDb()
      .select({ conversationId: messageParticipants.conversationId })
      .from(messageParticipants)
      .where(eq(messageParticipants.userId, user1Id));

    const user2Participations = await getDb()
      .select({ conversationId: messageParticipants.conversationId })
      .from(messageParticipants)
      .where(eq(messageParticipants.userId, user2Id));

    const user1ConvIds = user1Participations.map(p => p.conversationId);
    const commonConvId = user2Participations.find(p => user1ConvIds.includes(p.conversationId))?.conversationId;

    if (!commonConvId) return undefined;

    const [conversation] = await getDb()
      .select()
      .from(messageConversations)
      .where(eq(messageConversations.id, commonConvId));
    
    return conversation;
  }

  async createConversation(participantIds: string[]): Promise<MessageConversation> {
    const [conversation] = await getDb()
      .insert(messageConversations)
      .values({
        creatorId: participantIds[0] || "", // Use first participant as creator if not specified
      })
      .returning();

    for (const userId of participantIds) {
      await getDb()
        .insert(messageParticipants)
        .values({
          conversationId: conversation.id,
          userId,
        });
    }

    return conversation;
  }

  async createMessageConversation(conversation: InsertMessageConversation): Promise<MessageConversation> {
    const [result] = await getDb()
      .insert(messageConversations)
      .values(conversation)
      .returning();
    return result;
  }

  async addMessageParticipant(participant: InsertMessageParticipant): Promise<MessageParticipant> {
    const [result] = await getDb()
      .insert(messageParticipants)
      .values(participant)
      .returning();
    return result;
  }

  async sendMessage(message: InsertMessage): Promise<Message> {
    const [result] = await getDb()
      .insert(messages)
      .values(message)
      .returning();
    
    // Create read status entries for all conversation participants except the sender
    const participants = await getDb()
      .select({ userId: messageParticipants.userId })
      .from(messageParticipants)
      .where(eq(messageParticipants.conversationId, message.conversationId));
    
    for (const participant of participants) {
      const isRead = participant.userId === message.senderId; // Mark as read for sender
      await getDb()
        .insert(messageReadStatus)
        .values({
          messageId: result.id,
          userId: participant.userId,
          isRead,
        })
        .onConflictDoNothing();
    }
    
    return result;
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return getDb()
      .select()
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));
  }

  async getUserConversations(userId: string): Promise<MessageConversation[]> {
    const participations = await getDb()
      .select({ conversationId: messageParticipants.conversationId })
      .from(messageParticipants)
      .where(eq(messageParticipants.userId, userId));

    if (participations.length === 0) return [];

    const convs = await getDb()
      .select()
      .from(messageConversations)
      .where(
        inArray(
          messageConversations.id,
          participations.map(p => p.conversationId)
        )
      );

    return convs;
  }

  async getUnreadMessageCount(userId: string): Promise<number> {
    // Count messages where the user's read status is false
    const result = await getDb()
      .select({ count: count() })
      .from(messageReadStatus)
      .where(
        and(
          eq(messageReadStatus.userId, userId),
          eq(messageReadStatus.isRead, false)
        )
      );

    return result[0]?.count || 0;
  }

  async markConversationMessagesAsRead(conversationId: string, userId: string): Promise<void> {
    // Get all messages in this conversation
    const conversationMessages = await getDb()
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId));
    
    if (conversationMessages.length === 0) return;
    
    // Mark all those messages as read for this user
    await getDb()
      .update(messageReadStatus)
      .set({ isRead: true })
      .where(
        and(
          inArray(messageReadStatus.messageId, conversationMessages.map(m => m.id)),
          eq(messageReadStatus.userId, userId)
        )
      );
  }

  async deleteMessageConversation(conversationId: string): Promise<void> {
    // Delete all read status entries for messages in this conversation
    const conversationMessages = await getDb()
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId));
    
    if (conversationMessages.length > 0) {
      await getDb()
        .delete(messageReadStatus)
        .where(inArray(messageReadStatus.messageId, conversationMessages.map(m => m.id)));
    }
    
    // Delete all messages in this conversation
    await getDb()
      .delete(messages)
      .where(eq(messages.conversationId, conversationId));
    
    // Delete all participants
    await getDb()
      .delete(messageParticipants)
      .where(eq(messageParticipants.conversationId, conversationId));
    
    // Delete the conversation
    await getDb()
      .delete(messageConversations)
      .where(eq(messageConversations.id, conversationId));
  }

  async clearConversationForUser(conversationId: string, userId: string): Promise<void> {
    // Remove user from conversation participants
    await getDb()
      .delete(messageParticipants)
      .where(
        and(
          eq(messageParticipants.conversationId, conversationId),
          eq(messageParticipants.userId, userId)
        )
      );
  }

  async saveReadingAnalysisResult(result: InsertReadingAnalysisResult): Promise<ReadingAnalysisResult> {
    const inserted = await getDb()
      .insert(readingAnalysisResults)
      .values(result)
      .returning();
    return inserted[0];
  }

  async getReadingAnalysisResults(userId: string, bookId: string): Promise<ReadingAnalysisResult[]> {
    return getDb()
      .select()
      .from(readingAnalysisResults)
      .where(
        and(
          eq(readingAnalysisResults.userId, userId),
          eq(readingAnalysisResults.bookId, bookId)
        )
      )
      .orderBy(asc(readingAnalysisResults.pageNumber));
  }

  async getPageAnalysisResult(userId: string, bookId: string, pageNumber: number): Promise<ReadingAnalysisResult | undefined> {
    const result = await getDb()
      .select()
      .from(readingAnalysisResults)
      .where(
        and(
          eq(readingAnalysisResults.userId, userId),
          eq(readingAnalysisResults.bookId, bookId),
          eq(readingAnalysisResults.pageNumber, pageNumber)
        )
      );
    return result[0];
  }

  // Book Templates
  async getBookTemplates(userId?: string): Promise<BookTemplate[]> {
    if (userId) {
      return getDb()
        .select()
        .from(bookTemplates)
        .where(
          or(
            eq(bookTemplates.ownerId, userId),
            eq(bookTemplates.isPublic, true)
          )
        )
        .orderBy(desc(bookTemplates.createdAt));
    }
    return getDb()
      .select()
      .from(bookTemplates)
      .where(eq(bookTemplates.isPublic, true))
      .orderBy(desc(bookTemplates.createdAt));
  }

  async getBookTemplate(id: string): Promise<BookTemplate | undefined> {
    const [template] = await getDb()
      .select()
      .from(bookTemplates)
      .where(eq(bookTemplates.id, id));
    return template;
  }

  async createBookTemplate(template: InsertBookTemplate): Promise<BookTemplate> {
    const [created] = await getDb()
      .insert(bookTemplates)
      .values(template)
      .returning();
    return created;
  }

  async updateBookTemplate(id: string, template: Partial<BookTemplate>): Promise<BookTemplate> {
    const [updated] = await getDb()
      .update(bookTemplates)
      .set(template)
      .where(eq(bookTemplates.id, id))
      .returning();
    return updated;
  }

  async deleteBookTemplate(id: string): Promise<void> {
    await getDb()
      .delete(bookTemplates)
      .where(eq(bookTemplates.id, id));
  }

  // Template Assets
  async getTemplateAssets(templateId: string): Promise<TemplateAsset[]> {
    return getDb()
      .select()
      .from(templateAssets)
      .where(eq(templateAssets.templateId, templateId));
  }

  async createTemplateAsset(asset: InsertTemplateAsset): Promise<TemplateAsset> {
    const [created] = await getDb()
      .insert(templateAssets)
      .values(asset)
      .returning();
    return created;
  }

  async deleteTemplateAsset(id: string): Promise<void> {
    await getDb()
      .delete(templateAssets)
      .where(eq(templateAssets.id, id));
  }

  async deleteAllTemplateAssets(templateId: string): Promise<void> {
    await getDb()
      .delete(templateAssets)
      .where(eq(templateAssets.templateId, templateId));
  }

  // Meeting Sync State
  async getMeetingSyncState(meetingId: string): Promise<MeetingSyncState | undefined> {
    const [state] = await getDb()
      .select()
      .from(meetingSyncState)
      .where(eq(meetingSyncState.meetingId, meetingId));
    return state;
  }

  async createMeetingSyncState(syncState: InsertMeetingSyncState): Promise<MeetingSyncState> {
    const [created] = await getDb()
      .insert(meetingSyncState)
      .values(syncState)
      .returning();
    return created;
  }

  async updateMeetingSyncStatePage(meetingId: string, currentPage: number): Promise<MeetingSyncState | undefined> {
    const [updated] = await getDb()
      .update(meetingSyncState)
      .set({ currentPage, updatedAt: new Date() })
      .where(eq(meetingSyncState.meetingId, meetingId))
      .returning();
    return updated;
  }

  async addInviteeToMeeting(meetingId: string, inviteeId: string): Promise<MeetingSyncState | undefined> {
    const state = await this.getMeetingSyncState(meetingId);
    if (!state) return undefined;
    
    const currentInvitees = state.inviteeIds || [];
    if (!currentInvitees.includes(inviteeId)) {
      const [updated] = await getDb()
        .update(meetingSyncState)
        .set({ 
          inviteeIds: [...currentInvitees, inviteeId],
          updatedAt: new Date() 
        })
        .where(eq(meetingSyncState.meetingId, meetingId))
        .returning();
      return updated;
    }
    return state;
  }

  async deleteMeetingSyncState(meetingId: string): Promise<void> {
    await getDb()
      .delete(meetingSyncState)
      .where(eq(meetingSyncState.meetingId, meetingId));
  }

  // Scheduled Meetings
  async getScheduledMeetings(userId: string): Promise<ScheduledMeeting[]> {
    return getDb()
      .select()
      .from(scheduledMeetings)
      .where(
        or(
          eq(scheduledMeetings.creatorId, userId),
          sql`${userId} = ANY(${scheduledMeetings.inviteeIds})`
        )
      )
      .orderBy(asc(scheduledMeetings.startTime));
  }

  async createScheduledMeeting(insertMeeting: InsertScheduledMeeting): Promise<ScheduledMeeting> {
    const [meeting] = await getDb().insert(scheduledMeetings).values(insertMeeting).returning();
    return meeting;
  }

  async getAllScheduledMeetings(): Promise<ScheduledMeeting[]> {
    return getDb().select().from(scheduledMeetings);
  }

  async updateScheduledMeetingStatus(id: string, status: string): Promise<ScheduledMeeting> {
    const [meeting] = await getDb()
      .update(scheduledMeetings)
      .set({ status })
      .where(eq(scheduledMeetings.id, id))
      .returning();
    if (!meeting) throw new Error("Meeting not found");
    return meeting;
  }

  async updateScheduledMeetingReminders(id: string, reminders: { morningReminderSent?: boolean, oneHourReminderSent?: boolean }): Promise<ScheduledMeeting> {
    const [meeting] = await getDb()
      .update(scheduledMeetings)
      .set({ ...reminders })
      .where(eq(scheduledMeetings.id, id))
      .returning();
    if (!meeting) throw new Error("Meeting not found");
    return meeting;
  }
}

export const storage = new PgStorage();
