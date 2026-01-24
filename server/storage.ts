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
  type BookTemplate,
  type InsertBookTemplate,
  type TemplateAsset,
  type InsertTemplateAsset,
  type Meeting,
  type InsertMeeting,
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
  bookTemplates,
  templateAssets,
  meetings,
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
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, asc, sql, or, count, inArray } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";
import fs from "fs";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<User>): Promise<User>;
  deleteUser(id: string): Promise<void>;
  
  // Characters
  getCharacters(userId: string): Promise<Character[]>;
  getCharacter(id: string): Promise<Character | undefined>;
  createCharacter(character: InsertCharacter): Promise<Character>;
  updateCharacter(id: string, character: Partial<Character>): Promise<Character>;
  deleteCharacter(id: string): Promise<void>;
  
  // Sound Effects
  getSoundEffects(): Promise<SoundEffect[]>;
  getSoundEffect(id: string): Promise<SoundEffect | undefined>;
  createSoundEffect(soundEffect: InsertSoundEffect): Promise<SoundEffect>;
  deleteSoundEffect(id: string): Promise<void>;
  
  // Books
  getBooks(): Promise<Book[]>;
  getBook(id: string): Promise<Book | undefined>;
  createBook(book: InsertBook): Promise<Book>;
  updateBook(id: string, book: Partial<Book>): Promise<Book>;
  deleteBook(id: string): Promise<void>;
  
  // Sections
  getSections(bookId: string): Promise<Section[]>;
  getSection(id: string): Promise<Section | undefined>;
  createSection(section: InsertSection): Promise<Section>;
  updateSection(id: string, section: Partial<Section>): Promise<Section>;
  deleteSection(id: string): Promise<void>;
  
  // Section Pages
  getSectionPages(sectionId: string): Promise<SectionPage[]>;
  getSectionPage(id: string): Promise<SectionPage | undefined>;
  createSectionPage(page: InsertSectionPage): Promise<SectionPage>;
  updateSectionPage(id: string, page: Partial<SectionPage>): Promise<SectionPage>;
  deleteSectionPage(id: string): Promise<void>;
  
  // Pages
  getPages(bookId: string): Promise<Page[]>;
  getPage(id: string): Promise<Page | undefined>;
  createPage(page: InsertPage): Promise<Page>;
  updatePage(id: string, page: Partial<Page>): Promise<Page>;
  deletePage(id: string): Promise<void>;
  
  // Reading Progress
  getReadingProgress(userId: string, bookId: string): Promise<ReadingProgress | undefined>;
  createReadingProgress(progress: InsertReadingProgress): Promise<ReadingProgress>;
  updateReadingProgress(id: string, progress: Partial<ReadingProgress>): Promise<ReadingProgress>;
  
  // Book Ratings
  getBookRatings(bookId: string): Promise<BookRating[]>;
  getUserBookRating(userId: string, bookId: string): Promise<BookRating | undefined>;
  createBookRating(rating: InsertBookRating): Promise<BookRating>;
  
  // Book Comments
  getBookComments(bookId: string): Promise<BookComment[]>;
  createBookComment(comment: InsertBookComment): Promise<BookComment>;
  
  // User Book Access
  getUserBookAccess(userId: string): Promise<UserBookAccess[]>;
  grantUserBookAccess(access: InsertUserBookAccess): Promise<UserBookAccess>;
  
  // User Display Preferences
  getUserDisplayPreferences(userId: string): Promise<UserDisplayPreferences | undefined>;
  createUserDisplayPreferences(preferences: InsertUserDisplayPreferences): Promise<UserDisplayPreferences>;
  updateUserDisplayPreferences(userId: string, preferences: Partial<UserDisplayPreferences>): Promise<UserDisplayPreferences>;
  
  // Cart Items
  getCartItems(userId: string): Promise<CartItem[]>;
  getCartItem(userId: string, bookId: string): Promise<CartItem | undefined>;
  createCartItem(item: InsertCartItem): Promise<CartItem>;
  updateCartItem(id: string, item: Partial<CartItem>): Promise<CartItem>;
  deleteCartItem(id: string): Promise<void>;
  clearCart(userId: string): Promise<void>;
  
  // Orders
  getOrders(userId: string): Promise<Order[]>;
  getOrder(id: string): Promise<Order | undefined>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, order: Partial<Order>): Promise<Order>;
  
  // Order Items
  getOrderItems(orderId: string): Promise<OrderItem[]>;
  createOrderItem(item: InsertOrderItem): Promise<OrderItem>;
  
  // Book Read Events
  getBookReadEvents(bookId: string): Promise<BookReadEvent[]>;
  createBookReadEvent(event: InsertBookReadEvent): Promise<BookReadEvent>;
  
  // Book Cart Events
  getBookCartEvents(bookId: string): Promise<BookCartEvent[]>;
  createBookCartEvent(event: InsertBookCartEvent): Promise<BookCartEvent>;
  
  // Favorites
  getFavorites(userId: string): Promise<Favorite[]>;
  getFavorite(userId: string, bookId: string): Promise<Favorite | undefined>;
  createFavorite(favorite: InsertFavorite): Promise<Favorite>;
  deleteFavorite(id: string): Promise<void>;
  
  // Recently Viewed Books
  getRecentlyViewedBooks(userId: string): Promise<RecentlyViewedBook[]>;
  createRecentlyViewedBook(viewed: InsertRecentlyViewedBook): Promise<RecentlyViewedBook>;
  
  // Notifications
  getNotifications(userId: string): Promise<Notification[]>;
  getUnreadNotificationCount(userId: string): Promise<number>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: string): Promise<void>;
  markAllNotificationsAsRead(userId: string): Promise<void>;
  
  // Downloaded Images
  getDownloadedImages(userId: string): Promise<DownloadedImage[]>;
  createDownloadedImage(image: InsertDownloadedImage): Promise<DownloadedImage>;
  
  // Uploaded Images
  getUploadedImages(userId: string): Promise<UploadedImage[]>;
  createUploadedImage(image: InsertUploadedImage): Promise<UploadedImage>;
  
  async updateAccountInvitation(id: string, invitation: Partial<AccountInvitation>): Promise<AccountInvitation> {
    const [updated] = await getDb().update(accountInvitations).set(invitation).where(eq(accountInvitations.id, id)).returning();
    return updated;
  }

  async updateUserActiveParentContext(userId: string, parentType: string): Promise<void> {
    await getDb().update(users).set({ activeParentContext: parentType }).where(eq(users.id, userId));
  }

  async updateUserProfile(userId: string, data: any): Promise<User | undefined> {
    const [updated] = await getDb().update(users).set(data).where(eq(users.id, userId)).returning();
    return updated;
  }

  async getChildAccounts(parentUserId: string): Promise<User[]> {
    return getDb().select().from(users).where(eq(users.parentUserId, parentUserId));
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await getDb().insert(messages).values(message).returning();
    return newMessage;
  }

  async getFrequentTags(): Promise<string[]> {
    return [];
  }

  async getFamilyBooksForParent(parentUserId: string): Promise<Book[]> {
    return [];
  }

  async getSharesForUser(userId: string): Promise<any[]> {
    return [];
  }

  async getPendingApprovalBooks(): Promise<Book[]> {
    return [];
  }

  async addUploadedImage(userId: string, image: any): Promise<void> {}

  async getBookShare(parentUserId: string, bookId: string, childUserId: string): Promise<any> {
    return null;
  }

  // Account Invitations
  getAccountInvitationByCode(inviteCode: string): Promise<AccountInvitation | undefined>;
  createAccountInvitation(invitation: InsertAccountInvitation): Promise<AccountInvitation>;
  updateAccountInvitation(id: string, invitation: Partial<AccountInvitation>): Promise<AccountInvitation>;
  
  // Classroom Signup Codes
  getClassroomSignupCode(classroomUserId: string): Promise<ClassroomSignupCode | undefined>;
  getClassroomSignupByCode(signupCode: string): Promise<ClassroomSignupCode | undefined>;
  createClassroomSignupCode(code: InsertClassroomSignupCode): Promise<ClassroomSignupCode>;
  
  // Book Shares
  getBookShares(parentUserId: string): Promise<BookShare[]>;
  getChildBookShares(childUserId: string): Promise<BookShare[]>;
  createBookShare(share: InsertBookShare): Promise<BookShare>;
  deleteBookShare(id: string): Promise<void>;
  
  // Points Ranges
  getPointsRanges(parentUserId: string, childUserId: string): Promise<PointsRange[]>;
  createPointsRange(range: InsertPointsRange): Promise<PointsRange>;
  updatePointsRange(id: string, range: Partial<PointsRange>): Promise<PointsRange>;
  deletePointsRange(id: string): Promise<void>;
  
  // Child Points
  getChildPoints(childUserId: string): Promise<ChildPoints | undefined>;
  createChildPoints(points: InsertChildPoints): Promise<ChildPoints>;
  updateChildPoints(childUserId: string, points: number): Promise<ChildPoints>;
  
  // Quiz Points History
  getQuizPointsHistory(childUserId: string): Promise<QuizPointsHistory[]>;
  createQuizPointsHistory(history: InsertQuizPointsHistory): Promise<QuizPointsHistory>;
  
  // Reading Lists
  getReadingLists(userId: string): Promise<ReadingList[]>;
  getReadingList(id: string): Promise<ReadingList | undefined>;
  createReadingList(list: InsertReadingList): Promise<ReadingList>;
  updateReadingList(id: string, list: Partial<ReadingList>): Promise<ReadingList>;
  deleteReadingList(id: string): Promise<void>;
  
  // Reading List Items
  getReadingListItems(readingListId: string): Promise<ReadingListItem[]>;
  createReadingListItem(item: InsertReadingListItem): Promise<ReadingListItem>;
  deleteReadingListItem(id: string): Promise<void>;
  
  // Reading List Assignments
  getReadingListAssignments(childUserId: string): Promise<ReadingListAssignment[]>;
  createReadingListAssignment(assignment: InsertReadingListAssignment): Promise<ReadingListAssignment>;
  deleteReadingListAssignment(id: string): Promise<void>;
  
  // List Completion Bonuses
  createListCompletionBonus(bonus: InsertListCompletionBonus): Promise<ListCompletionBonus>;
  getListCompletionBonus(childUserId: string, listId: string): Promise<ListCompletionBonus | undefined>;
  
  // Messages
  getConversationBetweenUsers(user1Id: string, user2Id: string): Promise<MessageConversation | undefined>;
  createConversation(participantIds: string[], creatorId: string): Promise<MessageConversation>;
  sendMessage(message: InsertMessage): Promise<Message>;
  getConversationMessages(conversationId: string): Promise<Message[]>;
  getUserConversations(userId: string): Promise<MessageConversation[]>;
  getUnreadMessageCount(userId: string): Promise<number>;
  markConversationMessagesAsRead(conversationId: string, userId: string): Promise<void>;
  deleteMessageConversation(conversationId: string): Promise<void>;
  clearConversationForUser(conversationId: string, userId: string): Promise<void>;
  
  // Reading Analysis
  saveReadingAnalysisResult(result: InsertReadingAnalysisResult): Promise<ReadingAnalysisResult>;
  getReadingAnalysisResults(userId: string, bookId: string): Promise<ReadingAnalysisResult[]>;
  getPageAnalysisResult(userId: string, bookId: string, pageNumber: number): Promise<ReadingAnalysisResult | undefined>;
  
  // Templates
  getBookTemplates(userId?: string): Promise<BookTemplate[]>;
  getBookTemplate(id: string): Promise<BookTemplate | undefined>;
  createBookTemplate(template: InsertBookTemplate): Promise<BookTemplate>;
  updateBookTemplate(id: string, template: Partial<BookTemplate>): Promise<BookTemplate>;
  deleteBookTemplate(id: string): Promise<void>;
  
  // Template Assets
  getTemplateAssets(templateId: string): Promise<TemplateAsset[]>;
  createTemplateAsset(asset: InsertTemplateAsset): Promise<TemplateAsset>;
  deleteTemplateAsset(id: string): Promise<void>;

  // Meetings
  createMeeting(meeting: InsertMeeting): Promise<Meeting>;
  getMeeting(id: string): Promise<Meeting | undefined>;
  updateMeeting(id: string, updates: Partial<Meeting>): Promise<Meeting>;
  deleteMeeting(id: string): Promise<void>;

  initDefaults(): Promise<void>;

  sessionStore: session.Store;
}

function getDb() {
  return db;
}

export class PgStorage implements IStorage {
  sessionStore: session.Store;

  constructor() {
    this.sessionStore = new PostgresSessionStore({
      pool,
      createTableIfMissing: true,
    });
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

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = await getDb().select().from(users).where(eq(users.googleId, googleId));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await getDb().insert(users).values(user).returning();
    return newUser;
  }

  async updateUser(id: string, user: Partial<User>): Promise<User> {
    const [updatedUser] = await getDb()
      .update(users)
      .set(user)
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }

  async deleteUser(id: string): Promise<void> {
    await getDb().delete(users).where(eq(users.id, id));
  }

  // Characters
  async getCharacters(userId: string): Promise<Character[]> {
    return getDb().select().from(characters).where(eq(characters.userId, userId));
  }

  async getCharacter(id: string): Promise<Character | undefined> {
    const [character] = await getDb().select().from(characters).where(eq(characters.id, id));
    return character;
  }

  async createCharacter(character: InsertCharacter): Promise<Character> {
    const [newCharacter] = await getDb().insert(characters).values(character).returning();
    return newCharacter;
  }

  async updateCharacter(id: string, character: Partial<Character>): Promise<Character> {
    const [updatedCharacter] = await getDb()
      .update(characters)
      .set(character)
      .where(eq(characters.id, id))
      .returning();
    return updatedCharacter;
  }

  async deleteCharacter(id: string): Promise<void> {
    await getDb().delete(characters).where(eq(characters.id, id));
  }

  // Sound Effects
  async getSoundEffects(): Promise<SoundEffect[]> {
    return getDb().select().from(soundEffects);
  }

  async getSoundEffect(id: string): Promise<SoundEffect | undefined> {
    const [soundEffect] = await getDb().select().from(soundEffects).where(eq(soundEffects.id, id));
    return soundEffect;
  }

  async createSoundEffect(soundEffect: InsertSoundEffect): Promise<SoundEffect> {
    const [newSoundEffect] = await getDb().insert(soundEffects).values(soundEffect).returning();
    return newSoundEffect;
  }

  async deleteSoundEffect(id: string): Promise<void> {
    await getDb().delete(soundEffects).where(eq(soundEffects.id, id));
  }

  // Books
  async getBooks(): Promise<Book[]> {
    return getDb().select().from(books);
  }

  async getBook(id: string): Promise<Book | undefined> {
    const [book] = await getDb().select().from(books).where(eq(books.id, id));
    return book;
  }

  async createBook(book: InsertBook): Promise<Book> {
    const [newBook] = await getDb().insert(books).values(book).returning();
    return newBook;
  }

  async updateBook(id: string, book: Partial<Book>): Promise<Book> {
    const [updatedBook] = await getDb()
      .update(books)
      .set(book)
      .where(eq(books.id, id))
      .returning();
    return updatedBook;
  }

  async deleteBook(id: string): Promise<void> {
    await getDb().delete(books).where(eq(books.id, id));
  }

  // Sections
  async getSections(bookId: string): Promise<Section[]> {
    return getDb().select().from(sections).where(eq(sections.bookId, bookId));
  }

  async getSection(id: string): Promise<Section | undefined> {
    const [section] = await getDb().select().from(sections).where(eq(sections.id, id));
    return section;
  }

  async createSection(section: InsertSection): Promise<Section> {
    const [newSection] = await getDb().insert(sections).values(section).returning();
    return newSection;
  }

  async updateSection(id: string, section: Partial<Section>): Promise<Section> {
    const [updatedSection] = await getDb()
      .update(sections)
      .set(section)
      .where(eq(sections.id, id))
      .returning();
    return updatedSection;
  }

  async deleteSection(id: string): Promise<void> {
    await getDb().delete(sections).where(eq(sections.id, id));
  }

  // Section Pages
  async getSectionPages(sectionId: string): Promise<SectionPage[]> {
    return getDb().select().from(sectionPages).where(eq(sectionPages.sectionId, sectionId));
  }

  async getSectionPage(id: string): Promise<SectionPage | undefined> {
    const [page] = await getDb().select().from(sectionPages).where(eq(sectionPages.id, id));
    return page;
  }

  async createSectionPage(page: InsertSectionPage): Promise<SectionPage> {
    const [newPage] = await getDb().insert(sectionPages).values(page).returning();
    return newPage;
  }

  async updateSectionPage(id: string, page: Partial<SectionPage>): Promise<SectionPage> {
    const [updatedPage] = await getDb()
      .update(sectionPages)
      .set(page)
      .where(eq(sectionPages.id, id))
      .returning();
    return updatedPage;
  }

  async deleteSectionPage(id: string): Promise<void> {
    await getDb().delete(sectionPages).where(eq(sectionPages.id, id));
  }

  // Pages
  async getPages(bookId: string): Promise<Page[]> {
    return getDb().select().from(pages).where(eq(pages.bookId, bookId));
  }

  async getPage(id: string): Promise<Page | undefined> {
    const [page] = await getDb().select().from(pages).where(eq(pages.id, id));
    return page;
  }

  async createPage(page: InsertPage): Promise<Page> {
    const [newPage] = await getDb().insert(pages).values(page).returning();
    return newPage;
  }

  async updatePage(id: string, page: Partial<Page>): Promise<Page> {
    const [updatedPage] = await getDb()
      .update(pages)
      .set(page)
      .where(eq(pages.id, id))
      .returning();
    return updatedPage;
  }

  async deletePage(id: string): Promise<void> {
    await getDb().delete(pages).where(eq(pages.id, id));
  }

  // Reading Progress
  async getReadingProgress(userId: string, bookId: string): Promise<ReadingProgress | undefined> {
    const [progress] = await getDb()
      .select()
      .from(readingProgress)
      .where(and(eq(readingProgress.userId, userId), eq(readingProgress.bookId, bookId)));
    return progress;
  }

  async createReadingProgress(progress: InsertReadingProgress): Promise<ReadingProgress> {
    const [newProgress] = await getDb().insert(readingProgress).values(progress).returning();
    return newProgress;
  }

  async updateReadingProgress(id: string, progress: Partial<ReadingProgress>): Promise<ReadingProgress> {
    const [updatedProgress] = await getDb()
      .update(readingProgress)
      .set(progress)
      .where(eq(readingProgress.id, id))
      .returning();
    return updatedProgress;
  }

  // Book Ratings
  async getBookRatings(bookId: string): Promise<BookRating[]> {
    return getDb().select().from(bookRatings).where(eq(bookRatings.bookId, bookId));
  }

  async getUserBookRating(userId: string, bookId: string): Promise<BookRating | undefined> {
    const [rating] = await getDb()
      .select()
      .from(bookRatings)
      .where(and(eq(bookRatings.userId, userId), eq(bookRatings.bookId, bookId)));
    return rating;
  }

  async createBookRating(rating: InsertBookRating): Promise<BookRating> {
    const [newRating] = await getDb().insert(bookRatings).values(rating).returning();
    return newRating;
  }

  // Book Comments
  async getBookComments(bookId: string): Promise<BookComment[]> {
    return getDb().select().from(bookComments).where(eq(bookComments.bookId, bookId));
  }

  async createBookComment(comment: InsertBookComment): Promise<BookComment> {
    const [newComment] = await getDb().insert(bookComments).values(comment).returning();
    return newComment;
  }

  // User Book Access
  async getUserBookAccess(userId: string): Promise<UserBookAccess[]> {
    return getDb().select().from(userBookAccess).where(eq(userBookAccess.userId, userId));
  }

  async grantUserBookAccess(access: InsertUserBookAccess): Promise<UserBookAccess> {
    const [newAccess] = await getDb()
      .insert(userBookAccess)
      .values(access)
      .onConflictDoNothing()
      .returning();
    return newAccess;
  }

  // User Display Preferences
  async getUserDisplayPreferences(userId: string): Promise<UserDisplayPreferences | undefined> {
    const [preferences] = await getDb()
      .select()
      .from(userDisplayPreferences)
      .where(eq(userDisplayPreferences.userId, userId));
    return preferences;
  }

  async createUserDisplayPreferences(preferences: InsertUserDisplayPreferences): Promise<UserDisplayPreferences> {
    const [newPreferences] = await getDb().insert(userDisplayPreferences).values(preferences).returning();
    return newPreferences;
  }

  async updateUserDisplayPreferences(userId: string, preferences: Partial<UserDisplayPreferences>): Promise<UserDisplayPreferences> {
    const [updatedPreferences] = await getDb()
      .update(userDisplayPreferences)
      .set(preferences)
      .where(eq(userDisplayPreferences.userId, userId))
      .returning();
    return updatedPreferences;
  }

  // Cart Items
  async getCartItems(userId: string): Promise<CartItem[]> {
    return getDb().select().from(cartItems).where(eq(cartItems.userId, userId));
  }

  async getCartItem(userId: string, bookId: string): Promise<CartItem | undefined> {
    const [item] = await getDb()
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.userId, userId), eq(cartItems.bookId, bookId)));
    return item;
  }

  async createCartItem(item: InsertCartItem): Promise<CartItem> {
    const [newItem] = await getDb().insert(cartItems).values(item).returning();
    return newItem;
  }

  async updateCartItem(id: string, item: Partial<CartItem>): Promise<CartItem> {
    const [updatedItem] = await getDb()
      .update(cartItems)
      .set(item)
      .where(eq(cartItems.id, id))
      .returning();
    return updatedItem;
  }

  async deleteCartItem(id: string): Promise<void> {
    await getDb().delete(cartItems).where(eq(cartItems.id, id));
  }

  async clearCart(userId: string): Promise<void> {
    await getDb().delete(cartItems).where(eq(cartItems.userId, userId));
  }

  // Orders
  async getOrders(userId: string): Promise<Order[]> {
    return getDb().select().from(orders).where(eq(orders.userId, userId));
  }

  async getOrder(id: string): Promise<Order | undefined> {
    const [order] = await getDb().select().from(orders).where(eq(orders.id, id));
    return order;
  }

  async createOrder(order: InsertOrder): Promise<Order> {
    const [newOrder] = await getDb().insert(orders).values(order).returning();
    return newOrder;
  }

  async updateOrder(id: string, order: Partial<Order>): Promise<Order> {
    const [updatedOrder] = await getDb()
      .update(orders)
      .set(order)
      .where(eq(orders.id, id))
      .returning();
    return updatedOrder;
  }

  // Order Items
  async getOrderItems(orderId: string): Promise<OrderItem[]> {
    return getDb().select().from(orderItems).where(eq(orderItems.orderId, orderId));
  }

  async createOrderItem(item: InsertOrderItem): Promise<OrderItem> {
    const [newItem] = await getDb().insert(orderItems).values(item).returning();
    return newItem;
  }

  // Book Read Events
  async getBookReadEvents(bookId: string): Promise<BookReadEvent[]> {
    return getDb().select().from(bookReadEvents).where(eq(bookReadEvents.bookId, bookId));
  }

  async createBookReadEvent(event: InsertBookReadEvent): Promise<BookReadEvent> {
    const [newEvent] = await getDb().insert(bookReadEvents).values(event).returning();
    return newEvent;
  }

  // Book Cart Events
  async getBookCartEvents(bookId: string): Promise<BookCartEvent[]> {
    return getDb().select().from(bookCartEvents).where(eq(bookCartEvents.bookId, bookId));
  }

  async createBookCartEvent(event: InsertBookCartEvent): Promise<BookCartEvent> {
    const [newEvent] = await getDb().insert(bookCartEvents).values(event).returning();
    return newEvent;
  }

  // Favorites
  async getFavorites(userId: string): Promise<Favorite[]> {
    return getDb().select().from(favorites).where(eq(favorites.userId, userId));
  }

  async getFavorite(userId: string, bookId: string): Promise<Favorite | undefined> {
    const [favorite] = await getDb()
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.bookId, bookId)));
    return favorite;
  }

  async createFavorite(favorite: InsertFavorite): Promise<Favorite> {
    const [newFavorite] = await getDb().insert(favorites).values(favorite).returning();
    return newFavorite;
  }

  async deleteFavorite(id: string): Promise<void> {
    await getDb().delete(favorites).where(eq(favorites.id, id));
  }

  // Recently Viewed Books
  async getRecentlyViewedBooks(userId: string): Promise<RecentlyViewedBook[]> {
    return getDb()
      .select()
      .from(recentlyViewedBooks)
      .where(eq(recentlyViewedBooks.userId, userId))
      .orderBy(desc(recentlyViewedBooks.viewedAt))
      .limit(10);
  }

  async createRecentlyViewedBook(viewed: InsertRecentlyViewedBook): Promise<RecentlyViewedBook> {
    const [newViewed] = await getDb().insert(recentlyViewedBooks).values(viewed).returning();
    return newViewed;
  }

  // Notifications
  async getNotifications(userId: string): Promise<Notification[]> {
    return getDb()
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const result = await getDb()
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return result[0].count;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await getDb().insert(notifications).values(notification).returning();
    return newNotification;
  }

  async markNotificationAsRead(id: string): Promise<void> {
    await getDb()
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id));
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await getDb()
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId));
  }

  // Downloaded Images
  async getDownloadedImages(userId: string): Promise<DownloadedImage[]> {
    return getDb().select().from(downloadedImages).where(eq(downloadedImages.userId, userId));
  }

  async createDownloadedImage(image: InsertDownloadedImage): Promise<DownloadedImage> {
    const [newImage] = await getDb().insert(downloadedImages).values(image).returning();
    return newImage;
  }

  // Uploaded Images
  async getUploadedImages(userId: string): Promise<UploadedImage[]> {
    return getDb().select().from(uploadedImages).where(eq(uploadedImages.userId, userId));
  }

  async createUploadedImage(image: InsertUploadedImage): Promise<UploadedImage> {
    const [newImage] = await getDb().insert(uploadedImages).values(image).returning();
    return newImage;
  }

  async getAccountInvitationByCode(inviteCode: string): Promise<AccountInvitation | undefined> {
    const [invitation] = await getDb().select().from(accountInvitations).where(eq(accountInvitations.inviteCode, inviteCode));
    return invitation;
  }

  async createAccountInvitation(invitation: InsertAccountInvitation): Promise<AccountInvitation> {
    const [newInvitation] = await getDb().insert(accountInvitations).values(invitation).returning();
    return newInvitation;
  }
    const [newInvitation] = await getDb().insert(accountInvitations).values(invitation).returning();
    return newInvitation;
  }

  async updateAccountInvitation(id: string, invitation: Partial<AccountInvitation>): Promise<AccountInvitation> {
    const [updatedInvitation] = await getDb()
      .update(accountInvitations)
      .set(invitation)
      .where(eq(accountInvitations.id, id))
      .returning();
    return updatedInvitation;
  }

  // Classroom Signup Codes
  async getClassroomSignupCode(classroomUserId: string): Promise<ClassroomSignupCode | undefined> {
    const [code] = await getDb()
      .select()
      .from(classroomSignupCodes)
      .where(eq(classroomSignupCodes.classroomUserId, classroomUserId));
    return code;
  }

  async getClassroomSignupByCode(signupCode: string): Promise<ClassroomSignupCode | undefined> {
    const [code] = await getDb()
      .select()
      .from(classroomSignupCodes)
      .where(eq(classroomSignupCodes.signupCode, signupCode));
    return code;
  }

  async createClassroomSignupCode(code: InsertClassroomSignupCode): Promise<ClassroomSignupCode> {
    const [newCode] = await getDb().insert(classroomSignupCodes).values(code).returning();
    return newCode;
  }

  // Book Shares
  async getBookShares(parentUserId: string): Promise<BookShare[]> {
    return getDb().select().from(bookShares).where(eq(bookShares.parentUserId, parentUserId));
  }

  async getChildBookShares(childUserId: string): Promise<BookShare[]> {
    return getDb().select().from(bookShares).where(eq(bookShares.childUserId, childUserId));
  }

  async createBookShare(share: InsertBookShare): Promise<BookShare> {
    const [newShare] = await getDb().insert(bookShares).values(share).returning();
    return newShare;
  }

  async deleteBookShare(id: string): Promise<void> {
    await getDb().delete(bookShares).where(eq(bookShares.id, id));
  }

  // Points Ranges
  async getPointsRanges(parentUserId: string, childUserId: string): Promise<PointsRange[]> {
    return getDb()
      .select()
      .from(pointsRanges)
      .where(and(eq(pointsRanges.parentUserId, parentUserId), eq(pointsRanges.childUserId, childUserId)));
  }

  async createPointsRange(range: InsertPointsRange): Promise<PointsRange> {
    const [newRange] = await getDb().insert(pointsRanges).values(range).returning();
    return newRange;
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
    await getDb().delete(pointsRanges).where(eq(pointsRanges.id, id));
  }

  // Child Points
  async getChildPoints(childUserId: string): Promise<ChildPoints | undefined> {
    const [points] = await getDb()
      .select()
      .from(childPoints)
      .where(eq(childPoints.childUserId, childUserId));
    return points;
  }

  async createChildPoints(points: InsertChildPoints): Promise<ChildPoints> {
    const [newPoints] = await getDb().insert(childPoints).values(points).returning();
    return newPoints;
  }

  async updateChildPoints(childUserId: string, points: number): Promise<ChildPoints> {
    const [updatedPoints] = await getDb()
      .insert(childPoints)
      .values({ childUserId, totalPoints: points })
      .onConflictDoUpdate({
        target: childPoints.childUserId,
        set: { 
          totalPoints: sql`${childPoints.totalPoints} + ${points}`,
          lastUpdatedAt: new Date()
        }
      })
      .returning();
    return updatedPoints;
  }

  // Quiz Points History
  async getQuizPointsHistory(childUserId: string): Promise<QuizPointsHistory[]> {
    return getDb()
      .select()
      .from(quizPointsHistory)
      .where(eq(quizPointsHistory.childUserId, childUserId))
      .orderBy(desc(quizPointsHistory.createdAt));
  }

  async createQuizPointsHistory(history: InsertQuizPointsHistory): Promise<QuizPointsHistory> {
    const [newHistory] = await getDb().insert(quizPointsHistory).values(history).returning();
    return newHistory;
  }

  // Reading Lists
  async getReadingLists(userId: string): Promise<ReadingList[]> {
    return getDb().select().from(readingLists).where(eq(readingLists.userId, userId));
  }

  async getReadingList(id: string): Promise<ReadingList | undefined> {
    const [list] = await getDb().select().from(readingLists).where(eq(readingLists.id, id));
    return list;
  }

  async createReadingList(list: InsertReadingList): Promise<ReadingList> {
    const [newList] = await getDb().insert(readingLists).values(list).returning();
    return newList;
  }

  async updateReadingList(id: string, list: Partial<ReadingList>): Promise<ReadingList> {
    const [updatedList] = await getDb()
      .update(readingLists)
      .set(list)
      .where(eq(readingLists.id, id))
      .returning();
    return updatedList;
  }

  async deleteReadingList(id: string): Promise<void> {
    await getDb().delete(readingLists).where(eq(readingLists.id, id));
  }

  // Reading List Items
  async getReadingListItems(readingListId: string): Promise<ReadingListItem[]> {
    return getDb()
      .select()
      .from(readingListItems)
      .where(eq(readingListItems.readingListId, readingListId))
      .orderBy(asc(readingListItems.order));
  }

  async createReadingListItem(item: InsertReadingListItem): Promise<ReadingListItem> {
    const [newItem] = await getDb().insert(readingListItems).values(item).returning();
    return newItem;
  }

  async deleteReadingListItem(id: string): Promise<void> {
    await getDb().delete(readingListItems).where(eq(readingListItems.id, id));
  }

  // Reading List Assignments
  async getReadingListAssignments(childUserId: string): Promise<ReadingListAssignment[]> {
    return getDb()
      .select()
      .from(readingListAssignments)
      .where(eq(readingListAssignments.childUserId, childUserId));
  }

  async createReadingListAssignment(assignment: InsertReadingListAssignment): Promise<ReadingListAssignment> {
    const [newAssignment] = await getDb().insert(readingListAssignments).values(assignment).returning();
    return newAssignment;
  }

  async deleteReadingListAssignment(id: string): Promise<void> {
    await getDb().delete(readingListAssignments).where(eq(readingListAssignments.id, id));
  }

  // List Completion Bonuses
  async createListCompletionBonus(bonus: InsertListCompletionBonus): Promise<ListCompletionBonus> {
    const [newBonus] = await getDb().insert(listCompletionBonuses).values(bonus).returning();
    return newBonus;
  }

  async getListCompletionBonus(childUserId: string, listId: string): Promise<ListCompletionBonus | undefined> {
    const [bonus] = await getDb()
      .select()
      .from(listCompletionBonuses)
      .where(and(eq(listCompletionBonuses.childUserId, childUserId), eq(listCompletionBonuses.readingListId, listId)));
    return bonus;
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

    const [conversation] = await getDb().select().from(messageConversations).where(eq(messageConversations.id, commonConvId));
    return conversation;
  }

  async createConversation(participantIds: string[], creatorId: string): Promise<MessageConversation> {
    const [conversation] = await getDb()
      .insert(messageConversations)
      .values({ creatorId })
      .returning();

    for (const userId of participantIds) {
      await getDb().insert(messageParticipants).values({
        conversationId: conversation.id,
        userId
      });
    }

    return conversation;
  }

  async sendMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await getDb().insert(messages).values(message).returning();
    
    const participants = await getDb()
      .select({ userId: messageParticipants.userId })
      .from(messageParticipants)
      .where(eq(messageParticipants.conversationId, message.conversationId));
    
    for (const participant of participants) {
      const isRead = participant.userId === message.senderId;
      await getDb().insert(messageReadStatus).values({
        messageId: newMessage.id,
        userId: participant.userId,
        isRead
      }).onConflictDoNothing();
    }
    
    return newMessage;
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

    return getDb()
      .select()
      .from(messageConversations)
      .where(inArray(messageConversations.id, participations.map(p => p.conversationId)));
  }

  async getUnreadMessageCount(userId: string): Promise<number> {
    const result = await getDb()
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(messageReadStatus)
      .where(and(eq(messageReadStatus.userId, userId), eq(messageReadStatus.isRead, false)));
    return result[0].count || 0;
  }

  async markConversationMessagesAsRead(conversationId: string, userId: string): Promise<void> {
    const conversationMessages = await getDb()
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId));
    
    if (conversationMessages.length === 0) return;
    
    await getDb()
      .update(messageReadStatus)
      .set({ isRead: true, readAt: new Date() })
      .where(and(
        inArray(messageReadStatus.messageId, conversationMessages.map(m => m.id)),
        eq(messageReadStatus.userId, userId)
      ));
  }

  async deleteMessageConversation(conversationId: string): Promise<void> {
    const conversationMessages = await getDb()
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId));
    
    if (conversationMessages.length > 0) {
      await getDb().delete(messageReadStatus).where(inArray(messageReadStatus.messageId, conversationMessages.map(m => m.id)));
    }
    
    await getDb().delete(messages).where(eq(messages.conversationId, conversationId));
    await getDb().delete(messageParticipants).where(eq(messageParticipants.conversationId, conversationId));
    await getDb().delete(messageConversations).where(eq(messageConversations.id, conversationId));
  }

  async clearConversationForUser(conversationId: string, userId: string): Promise<void> {
    await getDb()
      .delete(messageParticipants)
      .where(and(eq(messageParticipants.conversationId, conversationId), eq(messageParticipants.userId, userId)));
  }

  // Reading Analysis
  async saveReadingAnalysisResult(result: InsertReadingAnalysisResult): Promise<ReadingAnalysisResult> {
    const [newResult] = await getDb().insert(readingAnalysisResults).values(result).returning();
    return newResult;
  }

  async getReadingAnalysisResults(userId: string, bookId: string): Promise<ReadingAnalysisResult[]> {
    return getDb()
      .select()
      .from(readingAnalysisResults)
      .where(and(eq(readingAnalysisResults.userId, userId), eq(readingAnalysisResults.bookId, bookId)))
      .orderBy(asc(readingAnalysisResults.pageNumber));
  }

  async getPageAnalysisResult(userId: string, bookId: string, pageNumber: number): Promise<ReadingAnalysisResult | undefined> {
    const [result] = await getDb()
      .select()
      .from(readingAnalysisResults)
      .where(and(
        eq(readingAnalysisResults.userId, userId),
        eq(readingAnalysisResults.bookId, bookId),
        eq(readingAnalysisResults.pageNumber, pageNumber)
      ));
    return result;
  }

  // Templates
  async getBookTemplates(userId?: string): Promise<BookTemplate[]> {
    if (userId) {
      return getDb()
        .select()
        .from(bookTemplates)
        .where(or(eq(bookTemplates.ownerId, userId), eq(bookTemplates.isPublic, true)))
        .orderBy(desc(bookTemplates.createdAt));
    }
    return getDb().select().from(bookTemplates).where(eq(bookTemplates.isPublic, true)).orderBy(desc(bookTemplates.createdAt));
  }

  async getBookTemplate(id: string): Promise<BookTemplate | undefined> {
    const [template] = await getDb().select().from(bookTemplates).where(eq(bookTemplates.id, id));
    return template;
  }

  async createBookTemplate(template: InsertBookTemplate): Promise<BookTemplate> {
    const [newTemplate] = await getDb().insert(bookTemplates).values(template).returning();
    return newTemplate;
  }

  async updateBookTemplate(id: string, template: Partial<BookTemplate>): Promise<BookTemplate> {
    const [updatedTemplate] = await getDb()
      .update(bookTemplates)
      .set(template)
      .where(eq(bookTemplates.id, id))
      .returning();
    return updatedTemplate;
  }

  async deleteBookTemplate(id: string): Promise<void> {
    await getDb().delete(bookTemplates).where(eq(bookTemplates.id, id));
  }

  // Template Assets
  async getTemplateAssets(templateId: string): Promise<TemplateAsset[]> {
    return getDb().select().from(templateAssets).where(eq(templateAssets.templateId, templateId));
  }

  async createTemplateAsset(asset: InsertTemplateAsset): Promise<TemplateAsset> {
    const [newAsset] = await getDb().insert(templateAssets).values(asset).returning();
    return newAsset;
  }

  async deleteTemplateAsset(id: string): Promise<void> {
    await getDb().delete(templateAssets).where(eq(templateAssets.id, id));
  }

  // Meetings
  async createMeeting(meeting: InsertMeeting): Promise<Meeting> {
    const [newMeeting] = await getDb().insert(meetings).values(meeting).returning();
    return newMeeting;
  }

  async getMeeting(id: string): Promise<Meeting | undefined> {
    const [meeting] = await getDb().select().from(meetings).where(eq(meetings.id, id));
    return meeting;
  }

  async updateMeeting(id: string, updates: Partial<Meeting>): Promise<Meeting> {
    const [updatedMeeting] = await getDb()
      .update(meetings)
      .set(updates)
      .where(eq(meetings.id, id))
      .returning();
    if (!updatedMeeting) throw new Error("Meeting not found");
    return updatedMeeting;
  }

  async deleteMeeting(id: string): Promise<void> {
    await getDb().delete(meetings).where(eq(meetings.id, id));
  }

  async initDefaults(): Promise<void> {
    // Basic implementation to satisfy the interface
    // You can add logic to seed initial data here if needed
  }
}

export const storage = new PgStorage();
