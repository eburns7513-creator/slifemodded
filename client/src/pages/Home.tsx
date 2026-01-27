import { useState, useEffect, useRef, useMemo } from "react";
import { flushSync } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book, Page, SectionPage, SoundButton, Character } from "@shared/schema";
import { PageTurner } from "@/components/PageTurner";
import { BookSidebar, NarrationMode, TranslationMode, MeetingState } from "@/components/BookSidebar";
import { Button } from "@/components/ui/button";
import { BookOpen, Star, MessageSquare, ChevronRight, ChevronLeft, ShoppingCart, Heart, Check, List } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { RatingsReviewsModal } from "@/components/RatingsReviewsModal";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { TopBar } from "@/components/TopBar";
import { ReadingListModal } from "@/components/ReadingListModal";
import { generateHighlightedDialogueBoxes, generateHighlightedTextLayers, renderDialogueBoxAsImage, calculateDialogueBoxHeight } from "@/lib/dialogueBoxRenderer";
import { translateText, translateTextWithAudio } from "@/lib/translation";
import { NarrationDownloadModal } from "@/components/NarrationDownloadModal";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const stripHTML = (html: string): string => {
  const tmp = document.createElement("DIV");
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || "";
};

/**
 * Group dialogue box images by dialogueId to properly handle layered dialogue boxes
 * Returns array of dialogue segments where each layered dialogue box is a single entry
 */
const groupDialogueBoxImages = (images: any[]) => {
  const dialogueBoxImages = images.filter((img: any) => img.isDialogueBox);
  
  // Group images by dialogueId
  const dialogueGroups = new Map<string, typeof dialogueBoxImages>();
  const singleImages: typeof dialogueBoxImages = [];
  
  dialogueBoxImages.forEach((img: any) => {
    if (img.dialogueId && (img.layerType === "box" || img.layerType === "text")) {
      // Layered dialogue box - group by dialogueId
      if (!dialogueGroups.has(img.dialogueId)) {
        dialogueGroups.set(img.dialogueId, []);
      }
      dialogueGroups.get(img.dialogueId)!.push(img);
    } else {
      // Legacy single-image dialogue box (no dialogueId, or has dialogueId with layerType="legacy")
      singleImages.push(img);
    }
  });
  
  // Convert grouped dialogue boxes into single entries
  const groupedSegments: any[] = [];
  
  dialogueGroups.forEach((layers, dialogueId) => {
    const boxLayer = layers.find((l: any) => l.layerType === "box");
    const textLayer = layers.find((l: any) => l.layerType === "text");
    
    if (boxLayer || textLayer) {
      // Use the first layer's properties as the base, but prefer text layer for text content
      const baseLayer = boxLayer || textLayer;
      // Try to get text from both layers - prefer textLayer if it has text, otherwise use boxLayer
      const dialogueText = textLayer?.dialogueText || boxLayer?.dialogueText || baseLayer.dialogueText;
      
      groupedSegments.push({
        order: baseLayer.order,
        voiceFileUrl: baseLayer.voiceFileUrl,
        dialogueText: dialogueText,
        characterId: baseLayer.characterId,
        useNarration: baseLayer.useNarration,
        voiceSourceType: baseLayer.voiceSourceType,
        speechifyVoiceId: baseLayer.speechifyVoiceId,
        x: baseLayer.x,
        y: baseLayer.y,
        dialogueId,
        layerType: "box", // Mark as layered
        dialogueBoxOrderNumber: baseLayer.dialogueBoxOrderNumber,
        // Include styling properties for proper rendering (especially for translations)
        fontFamily: textLayer?.fontFamily || boxLayer?.fontFamily || baseLayer.fontFamily,
        fontSize: textLayer?.fontSize || boxLayer?.fontSize || baseLayer.fontSize,
        fontColor: textLayer?.fontColor || boxLayer?.fontColor || baseLayer.fontColor,
        width: textLayer?.width || boxLayer?.width || baseLayer.width,
        height: textLayer?.height || boxLayer?.height || baseLayer.height,
        borderColor: boxLayer?.borderColor || baseLayer.borderColor,
        backgroundColor: boxLayer?.backgroundColor || baseLayer.backgroundColor,
        hideOrderNumber: baseLayer.hideOrderNumber,
        // Include layer URLs for rendering
        boxUrl: boxLayer?.url,
        textUrl: textLayer?.url,
      });
    }
  });
  
  // Process single images - deduplicate layered dialogue boxes without dialogueId
  // by detecting box + text layer pairs at the same position
  const processedIndices = new Set<number>();
  
  singleImages.forEach((img: any, index: number) => {
    if (processedIndices.has(index)) return;
    
    // Check if this is a box or text layer without dialogueId
    if (img.layerType === "box" || img.layerType === "text") {
      // Look for a matching pair (box + text) at the same position with same order
      const matchIndex = singleImages.findIndex((other: any, otherIndex: number) => {
        if (otherIndex === index || processedIndices.has(otherIndex)) return false;
        
        // Check if it's the opposite layer type at the same position
        const isOppositeLayer = (img.layerType === "box" && other.layerType === "text") ||
                                (img.layerType === "text" && other.layerType === "box");
        
        return isOppositeLayer &&
               Math.abs((other.x || 0) - (img.x || 0)) < 0.1 &&
               Math.abs((other.y || 0) - (img.y || 0)) < 0.1 &&
               other.order === img.order;
      });
      
      if (matchIndex !== -1) {
        // Found a matching pair - only add one playback entry
        processedIndices.add(index);
        processedIndices.add(matchIndex);
        
        const boxLayer = img.layerType === "box" ? img : singleImages[matchIndex];
        const textLayer = img.layerType === "text" ? img : singleImages[matchIndex];
        const dialogueText = textLayer?.dialogueText || boxLayer?.dialogueText || img.dialogueText;
        
        groupedSegments.push({
          order: img.order,
          voiceFileUrl: img.voiceFileUrl || singleImages[matchIndex].voiceFileUrl,
          dialogueText: dialogueText,
          characterId: img.characterId || singleImages[matchIndex].characterId,
          useNarration: img.useNarration || singleImages[matchIndex].useNarration,
          voiceSourceType: img.voiceSourceType || singleImages[matchIndex].voiceSourceType,
          speechifyVoiceId: img.speechifyVoiceId || singleImages[matchIndex].speechifyVoiceId,
          x: img.x,
          y: img.y,
          layerType: "box", // Mark as layered
          dialogueBoxOrderNumber: img.dialogueBoxOrderNumber || singleImages[matchIndex].dialogueBoxOrderNumber,
          // Include styling properties for proper rendering (especially for translations)
          fontFamily: textLayer?.fontFamily || boxLayer?.fontFamily || img.fontFamily || singleImages[matchIndex].fontFamily,
          fontSize: textLayer?.fontSize || boxLayer?.fontSize || img.fontSize || singleImages[matchIndex].fontSize,
          fontColor: textLayer?.fontColor || boxLayer?.fontColor || img.fontColor || singleImages[matchIndex].fontColor,
          width: textLayer?.width || boxLayer?.width || img.width || singleImages[matchIndex].width,
          height: textLayer?.height || boxLayer?.height || img.height || singleImages[matchIndex].height,
          borderColor: boxLayer?.borderColor || img.borderColor || singleImages[matchIndex].borderColor,
          backgroundColor: boxLayer?.backgroundColor || img.backgroundColor || singleImages[matchIndex].backgroundColor,
          hideOrderNumber: img.hideOrderNumber || singleImages[matchIndex].hideOrderNumber,
          // Include layer URLs for rendering
          boxUrl: boxLayer?.url,
          textUrl: textLayer?.url,
        });
        return;
      }
    }
    
    // No matching pair found or not a layered type - add as single image
    processedIndices.add(index);
    groupedSegments.push({
      order: img.order,
      voiceFileUrl: img.voiceFileUrl,
      dialogueText: img.dialogueText,
      characterId: img.characterId,
      useNarration: img.useNarration,
      voiceSourceType: img.voiceSourceType,
      speechifyVoiceId: img.speechifyVoiceId,
      x: img.x,
      y: img.y,
      layerType: img.layerType || "legacy",
      dialogueBoxOrderNumber: img.dialogueBoxOrderNumber,
    });
  });
  
  return groupedSegments;
};

/**
 * Schedule word-by-word highlighting based on actual audio playback position
 * @param audioEl Audio element being played
 * @param words Array of words to highlight
 * @param onWordChange Callback when word index changes
 * @returns Cleanup function to stop highlighting
 */
const scheduleWordHighlights = (
  audioEl: HTMLAudioElement,
  words: string[],
  onWordChange: (index: number) => void
): (() => void) => {
  let timeUpdateListener: (() => void) | null = null;
  let currentWordIdx = -1;
  
  const startHighlighting = () => {
    const duration = audioEl.duration;
    if (!duration || !isFinite(duration) || words.length === 0) return;
    
    const timePerWord = duration / words.length;
    
    // Use timeupdate event for more accurate synchronization with actual playback
    timeUpdateListener = () => {
      const currentTime = audioEl.currentTime;
      // Calculate which word should be highlighted based on current playback position
      const newWordIdx = Math.min(
        Math.floor(currentTime / timePerWord),
        words.length - 1
      );
      
      // Only update if word index changed
      if (newWordIdx !== currentWordIdx) {
        currentWordIdx = newWordIdx;
        onWordChange(currentWordIdx);
      }
    };
    
    audioEl.addEventListener('timeupdate', timeUpdateListener);
    // Start with first word
    onWordChange(0);
    currentWordIdx = 0;
  };
  
  // Wait for audio metadata to be loaded
  if (audioEl.duration && isFinite(audioEl.duration)) {
    startHighlighting();
  } else {
    audioEl.addEventListener('loadedmetadata', startHighlighting, { once: true });
  }
  
  // Cleanup function
  return () => {
    if (timeUpdateListener) {
      audioEl.removeEventListener('timeupdate', timeUpdateListener);
      timeUpdateListener = null;
    }
    onWordChange(-1); // Reset highlighting
  };
};

const BOOK_CATEGORIES = [
  "Children's Books (Non-Readers Ages 1-5)",
  "Children's Books (Kindergarten)",
  "Children's Books (1st Grade)",
  "Children's Books (2nd Grade)",
  "Children's Books (3rd-5th Grades)",
  "Children's Books (Middle School)",
  "Faith Based Books",
];

const BOOKS_PER_PAGE = 5;
const MAX_BOOKS = 25;

// Helper function to get paginated books
const getPaginatedBooks = (books: Book[], page: number) => {
  const start = page * BOOKS_PER_PAGE;
  const end = start + BOOKS_PER_PAGE;
  return books.slice(start, Math.min(end, MAX_BOOKS));
};

// Helper function to get total pages
const getTotalPages = (totalBooks: number) => {
  const maxDisplayed = Math.min(totalBooks, MAX_BOOKS);
  return Math.ceil(maxDisplayed / BOOKS_PER_PAGE);
};

export default function Home() {
  const [location, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isReading, setIsReading] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [currentPlayingIndex, setCurrentPlayingIndex] = useState(-1);
  const [currentWordIndex, setCurrentWordIndex] = useState(-1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioIndexRef = useRef(0);
  const sortedSegmentsRef = useRef<any[]>([]);
  const wordHighlightCleanupRef = useRef<(() => void) | null>(null);
  const [narrationMode, setNarrationMode] = useState<NarrationMode>("off");
  const pageChangeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const autoPageTurnTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const autoStartNarrationTimeoutRef = useRef<NodeJS.Timeout | null>(null); // Timer for auto-starting narration after page turn
  const lastAutoStartPageRef = useRef<number | null>(null);
  const hasManuallyStartedRef = useRef(false); // Track if user has manually initiated playback
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [highlightedDialogueImages, setHighlightedDialogueImages] = useState<Map<number, string[]>>(new Map());
  const lastGeneratedPageRef = useRef<string | null>(null); // Track which page we've generated images for
  
  // Image preloading state
  const [isPreloadingImages, setIsPreloadingImages] = useState(false);
  const [preloadProgress, setPreloadProgress] = useState({ loaded: 0, total: 0 });
  const [preloadError, setPreloadError] = useState<string | null>(null);
  const allHighlightedImagesRef = useRef<Map<string, string[]>>(new Map()); // Store all highlighted images for all pages
  
  // Translation state
  const [translateFrom, setTranslateFrom] = useState("");
  const [translateTo, setTranslateTo] = useState<string | null>(null);
  const [dyslexicFont, setDyslexicFont] = useState<boolean>(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationProgress, setTranslationProgress] = useState({ current: 0, total: 0 });
  const translatedImagesRef = useRef<Map<string, string[]>>(new Map()); // Store translated dialogue box images
  const translatedTextRef = useRef<Map<string, string>>(new Map()); // Store translated text strings by key (pageNumber-index)
  const translationKeyRef = useRef<string>(""); // Track current translation key to prevent duplicate calls
  const [translationMode, setTranslationMode] = useState<TranslationMode>("both");
  const [isTranslationComplete, setIsTranslationComplete] = useState(false);
  const translatedAudioRef = useRef<Map<string, string>>(new Map()); // Store translated audio URLs by key (pageNumber-index)
  const [translatedModalText, setTranslatedModalText] = useState<{
    title: string;
    progressText: string;
    subtitleText: string;
  } | null>(null);
  
  const [bookRatings, setBookRatings] = useState<Record<string, { averageRating: number; count: number }>>({});
  const [bookCommentCounts, setBookCommentCounts] = useState<Record<string, number>>({});
  const [ratingsModalBook, setRatingsModalBook] = useState<Book | null>(null);
  const [readingListModalBook, setReadingListModalBook] = useState<string | null>(null);
  
  const [selectedCategories, setSelectedCategories] = useState<string[]>(BOOK_CATEGORIES);
  
  // Access control state - true if navigation/play should be disabled
  const [isAccessRestricted, setIsAccessRestricted] = useState(false);
  
  // Meeting sync state
  const [meetingState, setMeetingState] = useState<MeetingState>({
    meetingId: null,
    isCreator: false,
    isInMeeting: false,
  });
  const meetingSyncIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  // Narration download modal state
  const [showNarrationDownloadModal, setShowNarrationDownloadModal] = useState(false);
  const [pendingNarrationMode, setPendingNarrationMode] = useState<NarrationMode | null>(null);
  
  // Pagination state for book sections (5 books per page, max 25 books)
  const [popularPage, setPopularPage] = useState(0);
  const [recentPage, setRecentPage] = useState(0);
  const [recentlyViewedPage, setRecentlyViewedPage] = useState(0);
  const [categoryPages, setCategoryPages] = useState<Record<string, number>>({});
  
  // Quiz state
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizData, setQuizData] = useState<any>(null);
  const [quizResult, setQuizResult] = useState<any>(null);
  const [canRetakeQuiz, setCanRetakeQuiz] = useState(true);
  const [hoursUntilRetake, setHoursUntilRetake] = useState(0);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [translatedQuizModalText, setTranslatedQuizModalText] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const [translatedQuizStrings, setTranslatedQuizStrings] = useState<{
    question: string;
    of: string;
    score: string;
    explanation: string;
    nextQuestion: string;
    quizComplete: string;
    correct: string;
    excellentWork: string;
    goodJob: string;
    keepPracticing: string;
    tryAgain: string;
    quizAlreadyTaken: string;
    completedWithScore: string;
    tryAgainBeatScore: string;
    retakeIn: string;
    hour: string;
    hours: string;
    retakeLimited: string;
    newHighScore: string;
    youScored: string;
  }>({
    question: "Question",
    of: "of",
    score: "Score",
    explanation: "Explanation:",
    nextQuestion: "Next Question",
    quizComplete: "Quiz Complete!",
    correct: "correct",
    excellentWork: "Excellent work! You have a great understanding of the story.",
    goodJob: "Good job! You understood most of the story.",
    keepPracticing: "Keep practicing! Consider reading the story again.",
    tryAgain: "Try Again",
    quizAlreadyTaken: "Quiz Already Taken!",
    completedWithScore: "You've already completed this quiz with a score of",
    tryAgainBeatScore: "Try Again to Beat Your Score",
    retakeIn: "You can retake this quiz in",
    hour: "hour",
    hours: "hours",
    retakeLimited: "Quiz retakes are limited to once every 24 hours",
    newHighScore: "New High Score!",
    youScored: "You scored"
  });

  const { data: books = [], isLoading: booksLoading } = useQuery<Book[]>({
    queryKey: ["/api/books"],
    queryFn: async () => {
      const res = await fetch("/api/books?includePublic=true");
      return res.json();
    },
  });

  // Fetch characters and sound effects (needed for pre-generating highlighted images)
  const { data: characters = [] } = useQuery<Character[]>({
    queryKey: ["/api/characters"],
  });

  const { data: soundEffects = [] } = useQuery<any[]>({
    queryKey: ["/api/sound-effects"],
  });

  // Fetch user book access (read counts)
  const { data: userBookAccess = [] } = useQuery<Array<{ bookId: string; readsCount: number }>>({
    queryKey: ["/api/user/book-access"],
    enabled: !!user,
  });

  // Fetch user display preferences
  const { data: displayPreferences } = useQuery<{ visibleCategories: string[] | null; preferredLanguageOnly: boolean | null; lockedByParent: boolean }>({
    queryKey: ["/api/user/display-preferences"],
    enabled: !!user,
  });

  // Update selected categories from user display preferences
  useEffect(() => {
    if (displayPreferences?.visibleCategories) {
      setSelectedCategories(displayPreferences.visibleCategories);
    }
  }, [displayPreferences]);

  // Add to cart mutation
  const addToCartMutation = useMutation({
    mutationFn: async (bookId: string) => {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId, quantity: 1 }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to add to cart");
      }
      return res.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/cart"] });
      queryClient.refetchQueries({ queryKey: ["/api/cart"] });
      toast({
        title: "Added to cart",
        description: "Book has been added to your cart",
      });
    },
    onError: (error: any) => {
      const errorMessage = error?.message || "Failed to add book to cart";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bookIdFromUrl = params.get("bookId") || window.location.pathname.split("/book/")[1]?.split("?")[0];
    const shouldStartVideo = params.get("video") === "true";

    if (bookIdFromUrl && books.length > 0) {
      const book = books.find((b) => b.id === bookIdFromUrl);
      if (book) {
        setSelectedBook(book);
        setIsReading(true);
        
        // Track book read for analytics when opening via URL
        if (user) {
          fetch(`/api/books/${book.id}/track-read`, {
            method: "POST",
            credentials: "include",
          }).catch(err => console.error("Failed to track book read:", err));
        }
        // If it's a video meeting link, automatically open the video tab
        if (shouldStartVideo) {
          const roomUrl = params.get("roomUrl");
          const meetingId = params.get("meetingId");
          if (roomUrl && meetingId) {
            // These will be passed to BookSidebar via state or context if needed
            // But for now we ensure they are available in the URL for BookSidebar to pick up
          }
        }
        
        // Handle auto-opening schedule modal when coming from calendar
        if (localStorage.getItem("pending_schedule_session") === "true") {
          // We can't easily pass state to BookSidebar from here without a ref or state that BookSidebar consumes
          // Let's use a custom event or a dedicated prop if possible. 
          // BookSidebar already has initialTab, we can use that to open the video tab.
        }
      }
    }
  }, [books, window.location.pathname, window.location.search]);

  const handleAddToCart = (book: Book) => {
    if (!user) {
      setLocation("/login");
      return;
    }
    addToCartMutation.mutate(book.id);
  };

  // Fetch user favorites
  const { data: userFavorites = [] } = useQuery<Array<{ bookId: string }>>({
    queryKey: ["/api/favorites"],
    enabled: !!user,
  });

  // Fetch recently viewed books
  const { data: recentlyViewed = [] } = useQuery<Array<{ book?: Book }>>({
    queryKey: ["/api/recently-viewed"],
    queryFn: async () => {
      const res = await fetch("/api/recently-viewed");
      if (!res.ok) throw new Error("Failed to fetch recently viewed");
      return res.json();
    },
    enabled: !!user,
  });

  const recentlyViewedBooks = useMemo(() => {
    return recentlyViewed.map(rv => rv.book).filter((book): book is Book => book !== undefined);
  }, [recentlyViewed]);

  // Fetch user orders to determine purchased books
  const { data: userOrders = [] } = useQuery<Array<{ items?: Array<{ bookId: string }> }>>({
    queryKey: ["/api/orders"],
    enabled: !!user,
  });

  // Create a Set of purchased book IDs for quick lookup
  const purchasedBookIds = useMemo(() => {
    const ids = new Set<string>();
    userOrders.forEach(order => {
      order.items?.forEach(item => {
        ids.add(item.bookId);
      });
    });
    return ids;
  }, [userOrders]);

  // Add to favorites mutation
  const addToFavoritesMutation = useMutation({
    mutationFn: async (bookId: string) => {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookId }),
      });
      if (!res.ok) throw new Error("Failed to add to favorites");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
      toast({
        title: "Added to favorites",
        description: "Book has been added to your favorites",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add book to favorites",
        variant: "destructive",
      });
    },
  });

  // Remove from favorites mutation
  const removeFromFavoritesMutation = useMutation({
    mutationFn: async (bookId: string) => {
      const res = await fetch(`/api/favorites/${bookId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove from favorites");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
      toast({
        title: "Removed from favorites",
        description: "Book has been removed from your favorites",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove book from favorites",
        variant: "destructive",
      });
    },
  });

  const handleToggleFavorite = (book: Book) => {
    if (!user) {
      setLocation("/login");
      return;
    }
    const isFavorited = userFavorites.some(fav => fav.bookId === book.id);
    if (isFavorited) {
      removeFromFavoritesMutation.mutate(book.id);
    } else {
      addToFavoritesMutation.mutate(book.id);
    }
  };

  // Update selected categories when preferences are loaded
  useEffect(() => {
    if (displayPreferences?.visibleCategories) {
      setSelectedCategories(displayPreferences.visibleCategories);
    }
  }, [displayPreferences]);

  // Centralized filtered books - filter by preferred language if setting is enabled
  const filteredBooks = useMemo(() => {
    if (!Array.isArray(books)) return [];
    if (displayPreferences?.preferredLanguageOnly && user?.preferredLanguage) {
      return books.filter(book => book.bookLanguage === user.preferredLanguage);
    }
    return books;
  }, [books, displayPreferences, user]);

  // Organize books by category
  const booksByCategory = useMemo(() => {
    const organized: Record<string, Book[]> = {};
    
    // Initialize all categories
    BOOK_CATEGORIES.forEach(category => {
      organized[category] = [];
    });
    
    // Organize books by category
    filteredBooks.forEach(book => {
      if (book.category && organized[book.category]) {
        organized[book.category].push(book);
      }
    });
    
    // Sort books within each category: first by date (newest first), then by rating (popularity) as tiebreaker
    Object.keys(organized).forEach(category => {
      organized[category].sort((a, b) => {
        const dateA = new Date(a.createdAt || 0).getTime();
        const dateB = new Date(b.createdAt || 0).getTime();
        
        // If dates are equal, sort by rating (highest first)
        if (dateB === dateA) {
          const ratingA = bookRatings[a.id]?.averageRating || 0;
          const ratingB = bookRatings[b.id]?.averageRating || 0;
          return ratingB - ratingA;
        }
        
        // Otherwise sort by creation date (newest first)
        return dateB - dateA;
      });
    });
    
    return organized;
  }, [filteredBooks, bookRatings]);

  // Get popular books (sorted by rating)
  const popularBooks = useMemo(() => {
    return [...filteredBooks]
      .sort((a, b) => {
        const ratingA = bookRatings[a.id]?.averageRating || 0;
        const ratingB = bookRatings[b.id]?.averageRating || 0;
        return ratingB - ratingA;
      });
  }, [filteredBooks, bookRatings]);

  // Get recently read books (would need reading progress API)
  const recentBooks = useMemo(() => {
    return [...filteredBooks]
      .sort((a, b) => {
        const dateA = new Date(a.createdAt || 0).getTime();
        const dateB = new Date(b.createdAt || 0).getTime();
        return dateB - dateA;
      });
  }, [filteredBooks]);

  const { data: pages = [], isLoading: pagesLoading } = useQuery<ReaderPage[]>({
    queryKey: ["/api/books", selectedBook?.id, "pages"],
    queryFn: async () => {
      if (!selectedBook) return [];
      const res = await fetch(`/api/books/${selectedBook.id}/pages`);
      if (!res.ok) {
        console.error("Failed to fetch pages:", res.status);
        return [];
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!selectedBook,
  });

  const { data: readingProgress } = useQuery({
    queryKey: ["/api/reading-progress", selectedBook?.id],
    queryFn: async () => {
      if (!selectedBook) return null;
      const res = await fetch(`/api/reading-progress/${selectedBook.id}`);
      return res.json();
    },
    enabled: !!selectedBook,
  });

  // Analyze narration across all pages (excluding cover and section pages)
  const narrationInfo = useMemo(() => {
    if (!Array.isArray(pages) || pages.length === 0) return { type: 'none' as const, voiceId: null, isConsistent: true };
    
    // Filter to only section pages (exclude cover page and section title pages)
    const sectionPages = pages.filter(page => !page.isCoverPage && !page.isSectionPage);
    
    if (sectionPages.length === 0) return { type: 'none' as const, voiceId: null, isConsistent: true };
    
    let hasSpeechify = false;
    let hasAudioFile = false;
    let speechifyVoiceId: string | null = null;
    let totalDialogueBoxes = 0;
    let dialogueBoxesWithNarration = 0;
    let dialogueBoxesEnabledNarration = 0; // Track boxes with useNarration=true (even if missing assets)
    
    for (const page of sectionPages) {
      // Check both legacy audioSegments and new dialogue box images
      const legacySegments = page.audioSegments || [];
      const dialogueImages = (page.images || []).filter(img => img.isDialogueBox);
      
      // Process legacy audio segments
      for (const segment of legacySegments) {
        totalDialogueBoxes++;
        
        if (segment.useNarration) {
          dialogueBoxesEnabledNarration++;
          
          if (segment.voiceFileUrl) {
            hasAudioFile = true;
            dialogueBoxesWithNarration++;
          }
        }
      }
      
      // Process new dialogue box images
      for (const img of dialogueImages) {
        // Only count dialogue boxes with text (consistent with download modal logic)
        if (!img.dialogueText || !img.dialogueText.trim()) {
          continue;
        }
        
        totalDialogueBoxes++;
        
        if (img.useNarration) {
          dialogueBoxesEnabledNarration++;
          
          if (img.voiceSourceType === 'speechify_voice' && img.speechifyVoiceId) {
            hasSpeechify = true;
            dialogueBoxesWithNarration++;
            if (!speechifyVoiceId) speechifyVoiceId = img.speechifyVoiceId;
          } else if (img.voiceSourceType === 'audio_file' && img.voiceFileUrl) {
            hasAudioFile = true;
            dialogueBoxesWithNarration++;
          }
          // If useNarration is true but no assets, don't increment dialogueBoxesWithNarration
        }
      }
    }
    
    // If no dialogue boxes exist, treat as consistent with type 'none'
    if (totalDialogueBoxes === 0) {
      return { type: 'none' as const, voiceId: null, isConsistent: true };
    }
    
    // If no dialogue boxes have narration enabled (all useNarration=false), treat as consistent
    if (dialogueBoxesEnabledNarration === 0) {
      return { type: 'none' as const, voiceId: null, isConsistent: true };
    }
    
    // Check for consistency: all boxes with narration must have assets, no mixing types,
    // and either all boxes have narration or none do
    const allEnabledHaveAssets = dialogueBoxesWithNarration === dialogueBoxesEnabledNarration;
    const allBoxesHaveNarration = dialogueBoxesEnabledNarration === totalDialogueBoxes;
    const noMixedTypes = !(hasSpeechify && hasAudioFile);
    const isConsistent = allEnabledHaveAssets && allBoxesHaveNarration && noMixedTypes;
    
    if (isConsistent && hasSpeechify) {
      return { type: 'speechify' as const, voiceId: speechifyVoiceId, isConsistent: true };
    } else if (isConsistent && hasAudioFile) {
      return { type: 'audio_file' as const, voiceId: null, isConsistent: true };
    } else {
      return { type: 'none' as const, voiceId: null, isConsistent: false };
    }
  }, [pages]);

  // Reading progress restoration disabled - always start at cover page (page 1)
  // useEffect(() => {
  //   if (readingProgress?.currentPage) {
  //     setCurrentPage(readingProgress.currentPage);
  //   }
  // }, [readingProgress]);

  useEffect(() => {
    if (selectedBook && currentPage && readingProgress?.currentPage !== currentPage) {
      fetch("/api/reading-progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookId: selectedBook.id,
          currentPage: currentPage,
        }),
      })
        .then(res => {
          if (!res.ok) {
            throw new Error("Failed to save reading progress");
          }
          return res.json();
        })
        .catch(err => {
          console.error("Error saving reading progress:", err);
        });
    }
  }, [selectedBook, currentPage, readingProgress]);

  // Preload all images for the entire book
  const preloadAllBookImages = async (book: Book) => {
    try {
      setIsPreloadingImages(true);
      setPreloadProgress({ loaded: 0, total: 0 });
      setPreloadError(null);
      
      // Get all pages for this book
      const pagesResponse = await fetch(`/api/books/${book.id}/pages`);
      if (!pagesResponse.ok) throw new Error("Failed to fetch pages");
      const bookPages: SectionPage[] = await pagesResponse.json();
      
      // Collect all image URLs to preload
      const imagesToPreload: string[] = [];
      const highlightedImagesMap = new Map<string, string[]>();
      
      // For each page, collect regular images and generate dialogue box images
      for (const page of bookPages) {
        // Add regular images
        const regularImages = (page.images || []).filter(img => !img.isDialogueBox);
        regularImages.forEach(img => {
          if (img.url) imagesToPreload.push(img.url);
        });
        
        // Process dialogue boxes (grouped by dialogueId for layered dialogue boxes)
        const dialogueSegments = page.audioSegments || [];
        const imageSegments = groupDialogueBoxImages(page.images || []);
        
        if (dialogueSegments.length > 0 || imageSegments.length > 0) {
          // Combine legacy and new dialogue boxes
          const legacySegments = dialogueSegments;
          
          const allSegments = [...legacySegments, ...imageSegments].sort((a, b) => (a.order || 0) - (b.order || 0));
          
          // Generate highlighted dialogue images for each segment in parallel
          const generationPromises = allSegments.map(async (segment, index) => {
            if ('voiceSourceType' in segment && segment.voiceSourceType === "speechify_voice" && 
                'speechifyVoiceId' in segment && segment.speechifyVoiceId && 
                'dialogueText' in segment && segment.dialogueText) {
              
              const characterName = segment.characterId === "narrator" 
                ? "Narrator" 
                : characters.find(c => c.id === segment.characterId)?.name || "";
              
              // Check if this is a layered dialogue box (has boxUrl and textUrl)
              const isLayered = 'boxUrl' in segment && 'textUrl' in segment;
              
              let highlightedUrls: string[];
              
              if (isLayered) {
                // For layered dialogue boxes, generate text layer images only
                highlightedUrls = await generateHighlightedTextLayers({
                  text: segment.dialogueText || '',
                  characterName: characterName,
                  useNarration: segment.useNarration || false,
                  fontFamily: segment.fontFamily || "Arial",
                  fontColor: segment.fontColor || "#000000",
                  fontSize: segment.fontSize || 16,
                  width: segment.width || 300,
                  height: segment.height || 100,
                  padding: 8,
                });
              } else {
                // For legacy dialogue boxes, generate complete highlighted images
                highlightedUrls = await generateHighlightedDialogueBoxes({
                  text: segment.dialogueText || '',
                  characterId: segment.characterId || null,
                  characterName: characterName,
                  useNarration: segment.useNarration || false,
                  borderColor: segment.borderColor || "#000000",
                  backgroundColor: segment.backgroundColor || "rgba(255, 255, 255, 0.9)",
                  fontFamily: segment.fontFamily || "Arial",
                  fontColor: segment.fontColor || "#000000",
                  fontSize: segment.fontSize || 16,
                  width: segment.width || 300,
                  height: segment.height || 100,
                  orderNumber: segment.order,
                  hideOrderNumber: segment.hideOrderNumber || false,
                });
              }
              
              return { pageNumber: page.pageNumber, index, highlightedUrls };
            }
            return null;
          });
          
          const results = await Promise.all(generationPromises);
          
          // Store results and add to preload list
          results.forEach(result => {
            if (result) {
              const key = `${result.pageNumber}-${result.index}`;
              highlightedImagesMap.set(key, result.highlightedUrls);
              imagesToPreload.push(...result.highlightedUrls);
            }
          });
        }
      }
      
      // Store all highlighted images for later use
      allHighlightedImagesRef.current = highlightedImagesMap;
      
      // Preload all images
      const totalImages = imagesToPreload.length;
      setPreloadProgress({ loaded: 0, total: totalImages });
      
      let loadedCount = 0;
      const preloadPromises = imagesToPreload.map((url) => {
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            loadedCount++;
            setPreloadProgress({ loaded: loadedCount, total: totalImages });
            resolve();
          };
          img.onerror = () => {
            loadedCount++;
            setPreloadProgress({ loaded: loadedCount, total: totalImages });
            resolve(); // Resolve even on error to not block
          };
          img.src = url;
        });
      });
      
      await Promise.all(preloadPromises);
      setIsPreloadingImages(false);
      
    } catch (error) {
      console.error("Error preloading images:", error);
      setPreloadError(error instanceof Error ? error.message : "Failed to preload images");
      setIsPreloadingImages(false);
      // Still allow reading but with potential missing images
      setTimeout(() => setPreloadError(null), 5000);
    }
  };

  const handleOpenBook = async (book: Book) => {
    if (localStorage.getItem("pending_schedule_session") === "true") {
      toast({
        title: "Book Selected",
        description: "Opening video reading tab to schedule your session.",
        className: "bg-yellow-400 text-black border-yellow-500",
      });
    }
    if (!user) {
      setLocation("/login");
      return;
    }
    
    // Check if access is restricted (purchase-only not purchased, or read limit reached)
    const isPurchased = purchasedBookIds.has(book.id);
    const bookAccess = userBookAccess.find(access => access.bookId === book.id);
    const readsCount = bookAccess?.readsCount || 0;
    
    let accessRestricted = false;
    
    // Admin users bypass all read limitations
    if (!user?.isAdmin) {
      // Check if book is purchase-only and not purchased
      if (book.accessType === "purchase_only" && !isPurchased) {
        accessRestricted = true;
      }
      
      // Check if read limit is reached
      if (book.readLimitType === "reads" && book.maxReads && readsCount >= book.maxReads) {
        accessRestricted = true;
      }
    }
    
    setIsAccessRestricted(accessRestricted);
    
    // Preload images BEFORE setting selectedBook to prevent reader from mounting prematurely
    await preloadAllBookImages(book);
    
    // Track book read for analytics
    try {
      await fetch(`/api/books/${book.id}/track-read`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Failed to track book read:", error);
      // Don't block reading if tracking fails
    }
    
    // Record recently viewed
    try {
      await fetch(`/api/recently-viewed/${book.id}`, {
        method: "POST",
        credentials: "include",
      });
      // Invalidate cache to update recently viewed section
      queryClient.invalidateQueries({ queryKey: ["/api/recently-viewed"] });
    } catch (error) {
      console.error("Failed to record recently viewed:", error);
      // Don't block reading if tracking fails
    }
    
    setSelectedBook(book);
    setIsReading(true);
    setCurrentPage(1); // Always start at page 1 (cover page)
    // Default translate from to book language, leave translate to null
    if (book.bookLanguage) {
      setTranslateFrom(book.bookLanguage);
    }
    setTranslateTo(null);
  };

  // Handle book selection from URL query parameter
  useEffect(() => {
    // Only run when books are loaded
    if (books.length === 0 || !user) return;
    
    const params = new URLSearchParams(window.location.search);
    const bookId = params.get('book');
    
    if (bookId) {
      const book = books.find(b => b.id === bookId);
      if (book && !isReading && !selectedBook) {
        // Use async IIFE to properly await handleOpenBook
        (async () => {
          await handleOpenBook(book);
          // Clear the query parameter after preloading completes
          setLocation('/');
        })();
      }
    }
  }, [books, user, isReading, selectedBook, setLocation]);

  useEffect(() => {
    if (books.length > 0) {
      books.forEach(async (book) => {
        try {
          const ratingsRes = await fetch(`/api/books/${book.id}/ratings`);
          if (ratingsRes.ok) {
            const ratingsData = await ratingsRes.json();
            setBookRatings(prev => ({
              ...prev,
              [book.id]: { averageRating: ratingsData.averageRating, count: ratingsData.count }
            }));
          }

          const commentsRes = await fetch(`/api/books/${book.id}/comments`);
          if (commentsRes.ok) {
            const commentsData = await commentsRes.json();
            setBookCommentCounts(prev => ({ ...prev, [book.id]: commentsData.length }));
          }
        } catch (error) {
          console.error("Error fetching book stats:", error);
        }
      });
    }
  }, [books]);

  const translateDialogueBoxes = async () => {
    if (!selectedBook || !translateFrom || !translateTo) return;
    
    setIsTranslating(true);
    setTranslationProgress({ current: 0, total: 0 });
    
    try {
      const translatedImages = new Map<string, string[]>();
      const allDialogueBoxes: any[] = [];
      
      // Collect all dialogue boxes from all pages with correct index in combined array
      for (const page of pages) {
        // Create combined array to determine correct indices
        const legacySegments = page.audioSegments || [];
        const imageSegments = groupDialogueBoxImages(page.images || []);
        
        console.log(`Page ${page.pageNumber}: ${legacySegments.length} legacy segments, ${imageSegments.length} image segments`);
        
        // Combine and sort by dialogueBoxOrderNumber for correct dialogue sequence
        const allSegments = [...legacySegments, ...imageSegments]
          .sort((a, b) => {
            const orderA = a.dialogueBoxOrderNumber !== undefined ? a.dialogueBoxOrderNumber : a.order || 0;
            const orderB = b.dialogueBoxOrderNumber !== undefined ? b.dialogueBoxOrderNumber : b.order || 0;
            return orderA - orderB;
          });
        
        console.log(`Page ${page.pageNumber} all segments:`);
        allSegments.forEach((s, i) => {
          console.log(`  [${i}] order=${s.order}, dialogueBoxOrderNumber=${s.dialogueBoxOrderNumber}, text="${s.dialogueText || s.text}", char=${s.characterId}`);
        });
        
        // Collect ALL dialogue boxes - both modern (dialogueText) and legacy (text)
        allSegments.forEach((seg, sortedIndex) => {
          // Check if this has dialogue text (either dialogueText for new format or text for legacy)
          const hasDialogueText = 'dialogueText' in seg || 'text' in seg;
          
          if (hasDialogueText) {
            // Normalize the segment to always use dialogueText field
            const normalizedSeg = {
              ...seg,
              dialogueText: seg.dialogueText || seg.text,
            };
            
            console.log(`Collecting dialogue box at page ${page.pageNumber}, sortedIndex ${sortedIndex}, text: "${normalizedSeg.dialogueText}"`);
            
            allDialogueBoxes.push({
              pageKey: `${page.pageNumber}-${sortedIndex}`,
              pageNumber: page.pageNumber,
              image: normalizedSeg,
              sortedIndex,
            });
          }
        });
      }
      
      setTranslationProgress({ current: 0, total: allDialogueBoxes.length });
      
      // Translate and regenerate each dialogue box
      const translatedAudioMap = new Map<string, string>();
      
      // Step 1: Parallelize all translation API calls
      console.log(`Starting parallel translation of ${allDialogueBoxes.length} dialogue boxes...`);
      const translationPromises = allDialogueBoxes.map(async ({ pageKey, image }, i) => {
        if (!image.dialogueText || image.dialogueText.trim().length === 0) {
          console.log(`Skipping dialogue box ${i + 1} - no dialogueText or empty text`);
          return null;
        }
        
        try {
          console.log(`Translating dialogue box ${i + 1}/${allDialogueBoxes.length}: "${image.dialogueText}"`);
          
          // Translate the text and get audio URL
          const translationResult = await translateTextWithAudio(
            image.dialogueText,
            translateFrom,
            translateTo
          );
          
          console.log(`Translation ${i + 1} result: "${translationResult.translatedText}"`);
          
          // Translate character name if needed (in parallel with main translation)
          let characterName = undefined;
          if (image.characterId) {
            if (image.characterId === "narrator") {
              try {
                characterName = await translateText("Narrator", translateFrom, translateTo);
                console.log(`Translated narrator: "Narrator" -> "${characterName}"`);
              } catch (narratorError) {
                console.error(`Failed to translate "Narrator":`, narratorError);
                characterName = "Narrator";
              }
            } else {
              const character = characters.find(c => c.id === image.characterId);
              if (character?.name) {
                try {
                  characterName = await translateText(character.name, translateFrom, translateTo);
                  console.log(`Translated character name: "${character.name}" -> "${characterName}"`);
                } catch (charError) {
                  console.error(`Failed to translate character name "${character.name}":`, charError);
                  characterName = character.name;
                }
              }
            }
          }
          
          return {
            pageKey,
            image,
            translatedText: translationResult.translatedText,
            audioUrl: translationResult.audioUrl,
            characterName,
            index: i
          };
        } catch (error) {
          console.error(`Translation error for dialogue box "${image.dialogueText}":`, error);
          return null;
        }
      });
      
      // Wait for all translations to complete
      const translationResults = await Promise.all(translationPromises);
      console.log(`Completed ${translationResults.filter(r => r !== null).length} translations`);
      
      // Step 2: Process results - download audio and generate images
      const translatedTextMap = new Map<string, string>();
      
      for (let i = 0; i < translationResults.length; i++) {
        const result = translationResults[i];
        if (!result) {
          setTranslationProgress({ current: i + 1, total: allDialogueBoxes.length });
          continue;
        }
        
        const { pageKey, image, translatedText, audioUrl, characterName } = result;
        
        // Store the translated text
        translatedTextMap.set(pageKey, translatedText);
        
        try {
          // Download and store audio as blob URL if available
          if (audioUrl) {
            try {
              console.log(`Downloading audio from: ${audioUrl}`);
              const proxyUrl = `/api/translate/audio-proxy?url=${encodeURIComponent(audioUrl)}`;
              const audioResponse = await fetch(proxyUrl);
              if (!audioResponse.ok) {
                throw new Error(`Failed to download audio: ${audioResponse.status}`);
              }
              const audioBlob = await audioResponse.blob();
              const blobUrl = URL.createObjectURL(audioBlob);
              translatedAudioMap.set(pageKey, blobUrl);
              console.log(`Successfully downloaded and stored audio for ${pageKey} as blob URL`);
            } catch (audioError) {
              console.error(`Failed to download audio for ${pageKey}:`, audioError);
            }
          }
          
          // Check if this is a layered dialogue box (has boxUrl and textUrl)
          const isLayered = 'boxUrl' in image && 'textUrl' in image;
          
          let highlightedImages: string[];
          
          if (isLayered) {
            // For layered dialogue boxes, generate text layer images only
            highlightedImages = await generateHighlightedTextLayers({
              text: translatedText,
              characterName,
              useNarration: image.useNarration || false,
              fontFamily: image.fontFamily || "Arial",
              fontColor: image.fontColor || "#000000",
              fontSize: image.fontSize || 16,
              width: image.width || 300,
              height: image.height || 100,
              padding: 8,
            });
          } else {
            // For legacy dialogue boxes, generate complete highlighted images
            const height = calculateDialogueBoxHeight({
              text: translatedText,
              characterId: image.characterId || null,
              width: image.width || 300,
              height: image.height || 100,
              fontSize: image.fontSize || 14,
              fontFamily: image.fontFamily || 'Arial',
              borderColor: image.borderColor || '#000000',
              backgroundColor: image.backgroundColor || 'rgba(255, 255, 255, 0.9)',
              fontColor: image.fontColor || '#000000',
              orderNumber: image.order,
              hideOrderNumber: image.hideOrderNumber || false,
              useNarration: image.useNarration || false,
              characterName,
            });
            
            highlightedImages = await generateHighlightedDialogueBoxes({
              text: translatedText,
              characterId: image.characterId || null,
              width: image.width || 300,
              height,
              fontSize: image.fontSize || 14,
              fontFamily: image.fontFamily || 'Arial',
              borderColor: image.borderColor || '#000000',
              backgroundColor: image.backgroundColor || 'rgba(255, 255, 255, 0.9)',
              fontColor: image.fontColor || '#000000',
              orderNumber: image.order,
              hideOrderNumber: image.hideOrderNumber || false,
              useNarration: image.useNarration || false,
              characterName,
            });
          }
          
          // Store translated images
          translatedImages.set(pageKey, highlightedImages);
          console.log(`Successfully generated ${highlightedImages.length} highlighted images for dialogue box at key: ${pageKey}`);
        } catch (error) {
          console.error(`Image generation error for dialogue box "${translatedText}":`, error);
        }
        
        setTranslationProgress({ current: i + 1, total: allDialogueBoxes.length });
      }
      
      translatedImagesRef.current = translatedImages;
      translatedTextRef.current = translatedTextMap;
      translatedAudioRef.current = translatedAudioMap;
      console.log(`Translation complete. Stored ${translatedImages.size} translated dialogue boxes, ${translatedTextMap.size} translated text strings, and ${translatedAudioMap.size} audio files.`);
      setIsTranslationComplete(true);
      
    } catch (error) {
      console.error("Translation process error:", error);
      setIsTranslationComplete(false);
    } finally {
      setIsTranslating(false);
    }
  };
  
  // Translate modal text when destination language changes
  useEffect(() => {
    const translateModalText = async () => {
      if (translateTo) {
        try {
          const [title, progressText, subtitleText] = await Promise.all([
            translateText("Translating Dialogue Boxes...", "en", translateTo),
            translateText("dialogue boxes translated", "en", translateTo),
            translateText("Generating translated images with word highlighting...", "en", translateTo)
          ]);
          setTranslatedModalText({ title, progressText, subtitleText });
        } catch (error) {
          console.error("Error translating modal text:", error);
          setTranslatedModalText(null);
        }
      } else {
        setTranslatedModalText(null);
      }
    };
    
    translateModalText();
  }, [translateTo]);

  // Translate quiz modal text when destination language changes
  useEffect(() => {
    const translateQuizModalText = async () => {
      if (translateTo) {
        try {
          const [title, subtitle] = await Promise.all([
            translateText("Generating Quiz...", "en", translateTo),
            translateText("Creating comprehension questions based on the story", "en", translateTo)
          ]);
          setTranslatedQuizModalText({ title, subtitle });
        } catch (error) {
          console.error("Error translating quiz modal text:", error);
          setTranslatedQuizModalText(null);
        }
      } else {
        setTranslatedQuizModalText(null);
      }
    };
    
    translateQuizModalText();
  }, [translateTo]);

  // Translate quiz UI strings when destination language changes
  useEffect(() => {
    const translateQuizUIStrings = async () => {
      if (translateTo && translateTo !== 'en') {
        try {
          const [
            question, of, score, explanation, nextQuestion, quizComplete, correct,
            excellentWork, goodJob, keepPracticing, tryAgain, quizAlreadyTaken,
            completedWithScore, tryAgainBeatScore, retakeIn, hour, hours,
            retakeLimited, newHighScore, youScored
          ] = await Promise.all([
            translateText("Question", "en", translateTo),
            translateText("of", "en", translateTo),
            translateText("Score", "en", translateTo),
            translateText("Explanation:", "en", translateTo),
            translateText("Next Question", "en", translateTo),
            translateText("Quiz Complete!", "en", translateTo),
            translateText("correct", "en", translateTo),
            translateText("Excellent work! You have a great understanding of the story.", "en", translateTo),
            translateText("Good job! You understood most of the story.", "en", translateTo),
            translateText("Keep practicing! Consider reading the story again.", "en", translateTo),
            translateText("Try Again", "en", translateTo),
            translateText("Quiz Already Taken!", "en", translateTo),
            translateText("You've already completed this quiz with a score of", "en", translateTo),
            translateText("Try Again to Beat Your Score", "en", translateTo),
            translateText("You can retake this quiz in", "en", translateTo),
            translateText("hour", "en", translateTo),
            translateText("hours", "en", translateTo),
            translateText("Quiz retakes are limited to once every 24 hours", "en", translateTo),
            translateText("New High Score!", "en", translateTo),
            translateText("You scored", "en", translateTo)
          ]);

          setTranslatedQuizStrings({
            question, of, score, explanation, nextQuestion, quizComplete, correct,
            excellentWork, goodJob, keepPracticing, tryAgain, quizAlreadyTaken,
            completedWithScore, tryAgainBeatScore, retakeIn, hour, hours,
            retakeLimited, newHighScore, youScored
          });
        } catch (error) {
          console.error("Error translating quiz UI strings:", error);
        }
      } else {
        setTranslatedQuizStrings({
          question: "Question",
          of: "of",
          score: "Score",
          explanation: "Explanation:",
          nextQuestion: "Next Question",
          quizComplete: "Quiz Complete!",
          correct: "correct",
          excellentWork: "Excellent work! You have a great understanding of the story.",
          goodJob: "Good job! You understood most of the story.",
          keepPracticing: "Keep practicing! Consider reading the story again.",
          tryAgain: "Try Again",
          quizAlreadyTaken: "Quiz Already Taken!",
          completedWithScore: "You've already completed this quiz with a score of",
          tryAgainBeatScore: "Try Again to Beat Your Score",
          retakeIn: "You can retake this quiz in",
          hour: "hour",
          hours: "hours",
          retakeLimited: "Quiz retakes are limited to once every 24 hours",
          newHighScore: "New High Score!",
          youScored: "You scored"
        });
      }
    };
    
    translateQuizUIStrings();
  }, [translateTo]);

  // Trigger translation when both languages are selected
  useEffect(() => {
    if (translateFrom && translateTo && selectedBook && pages.length > 0) {
      // Clean up old blob URLs before re-translating
      translatedAudioRef.current.forEach((blobUrl) => {
        if (blobUrl.startsWith('blob:')) {
          URL.revokeObjectURL(blobUrl);
        }
      });
      setIsTranslationComplete(false);
      translateDialogueBoxes();
    } else if (!translateFrom || !translateTo) {
      // Clean up blob URLs before clearing
      translatedAudioRef.current.forEach((blobUrl) => {
        if (blobUrl.startsWith('blob:')) {
          URL.revokeObjectURL(blobUrl);
        }
      });
      // Clear translated images and audio if languages are cleared
      translatedImagesRef.current.clear();
      translatedTextRef.current.clear();
      translatedAudioRef.current.clear();
      translationKeyRef.current = "";
      setTranslationMode("both");
      setIsTranslationComplete(false);
    }
  }, [translateFrom, translateTo, selectedBook?.id, pages]);

  const handleCloseBook = () => {
    // Clean up all word highlighting images from memory
    allHighlightedImagesRef.current.clear();
    setHighlightedDialogueImages(new Map());
    setIsPreloadingImages(false);
    setPreloadProgress({ loaded: 0, total: 0 });
    setPreloadError(null);
    setIsReading(false);
    setSelectedBook(null);
    hasManuallyStartedRef.current = false; // Reset manual start flag when closing book
    
    // Clean up translated audio blob URLs to prevent memory leaks
    translatedAudioRef.current.forEach((blobUrl) => {
      if (blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(blobUrl);
      }
    });
    
    // Clean up translated images and audio
    translatedImagesRef.current.clear();
    translatedAudioRef.current.clear();
    setTranslateFrom("");
    setTranslateTo("");
    setIsTranslating(false);
    setTranslationProgress({ current: 0, total: 0 });
    setTranslationMode("both");
    setIsTranslationComplete(false);
    
    // Clean up quiz state
    setShowQuiz(false);
    setQuizData(null);
    setIsGeneratingQuiz(false);
  };

  const extractStoryContent = (): string => {
    const storyParagraphs: string[] = [];
    
    pages.forEach((page) => {
      if (page.isCoverPage) return;
      
      const pageImages = page.images || [];
      const dialogueBoxImages = pageImages.filter((img: any) => img.isDialogueBox);
      
      const groupedDialogues = groupDialogueBoxImages(pageImages);
      
      groupedDialogues.forEach((dialogue: any) => {
        if (dialogue.dialogueText && dialogue.dialogueText.trim()) {
          const cleanText = stripHTML(dialogue.dialogueText);
          if (cleanText.trim()) {
            storyParagraphs.push(cleanText);
          }
        }
      });
    });
    
    return storyParagraphs.join('\n\n');
  };

  const handleGenerateQuiz = async (forceRegenerate = false) => {
    if (!selectedBook) return;
    
    setIsGeneratingQuiz(true);
    
    try {
      // First, check if quiz result already exists (only if not forcing regeneration)
      if (!forceRegenerate) {
        const resultResponse = await fetch(`/api/books/${selectedBook.id}/quiz-result`, {
          credentials: 'include'
        });
        if (resultResponse.ok) {
          const resultData = await resultResponse.json();
          if (resultData.result) {
            setQuizResult(resultData.result);
            setCanRetakeQuiz(resultData.canRetake);
            setHoursUntilRetake(resultData.hoursUntilRetake);
            setQuizData(null); // No quiz data, show previous result
            setShowQuiz(true);
            setIsGeneratingQuiz(false);
            return;
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch quiz result:', error);
    }
    
    const storyContent = extractStoryContent();
    
    if (!storyContent.trim()) {
      toast({
        title: "Cannot generate quiz",
        description: "No story content found in this book",
        variant: "destructive",
      });
      setIsGeneratingQuiz(false);
      return;
    }
    
    try {
      const response = await fetch(`/api/books/${selectedBook.id}/generate-quiz`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          storyContent, 
          forceRegenerate,
          targetLanguage: translateTo 
        }),
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        if (response.status === 429 && errorData.existingResult) {
          // 24-hour cooldown in effect
          setQuizResult(errorData.existingResult);
          setCanRetakeQuiz(false);
          setHoursUntilRetake(errorData.hoursUntilRetake);
          setQuizData(null); // No quiz data, show previous result
          setShowQuiz(true);
          toast({
            title: "Quiz Cooldown",
            description: `You can retake this quiz in ${errorData.hoursUntilRetake} hours.`,
            variant: "destructive",
          });
          setIsGeneratingQuiz(false);
          return;
        }
        throw new Error('Failed to generate quiz');
      }
      
      const quiz = await response.json();
      setQuizData(quiz);
      setQuizResult(null); // Clear previous result when generating new quiz
      setShowQuiz(true);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate quiz. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleRegenerateQuiz = () => {
    setShowQuiz(false);
    setQuizData(null);
    setQuizResult(null);
    handleGenerateQuiz(true); // Force regeneration
  };

  const handleReturnToBeginning = () => {
    setShowQuiz(false);
    setQuizData(null);
    setIsPlayingAudio(false);
    // Reset auto-play flags so narration won't start until user hits play
    hasManuallyStartedRef.current = false;
    lastAutoStartPageRef.current = null;
    handlePageChange(1);
  };

  const handlePageChange = (pageNumber: number) => {
    if (pageChangeTimeoutRef.current) {
      clearTimeout(pageChangeTimeoutRef.current);
      pageChangeTimeoutRef.current = null;
    }
    
    if (autoPageTurnTimeoutRef.current) {
      clearTimeout(autoPageTurnTimeoutRef.current);
      autoPageTurnTimeoutRef.current = null;
    }
    
    if (autoStartNarrationTimeoutRef.current) {
      clearTimeout(autoStartNarrationTimeoutRef.current);
      autoStartNarrationTimeoutRef.current = null;
    }
    
    // Clean up word highlighting
    if (wordHighlightCleanupRef.current) {
      wordHighlightCleanupRef.current();
      wordHighlightCleanupRef.current = null;
    }
    
    if (pageNumber > pages.length && !showQuiz) {
      handleGenerateQuiz();
      return;
    }
    
    if (showQuiz && pageNumber <= pages.length) {
      setShowQuiz(false);
      setQuizData(null);
    }
    
    // Clear ref data first so no highlighting data is available
    sortedSegmentsRef.current = [];
    currentAudioIndexRef.current = 0;
    
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    
    // Force immediate clearing of visual highlighting BEFORE page change to prevent artifacts during transition
    // Use flushSync to ensure this renders before the page change
    flushSync(() => {
      setCurrentPlayingIndex(-1);
      setCurrentWordIndex(-1);
      setHighlightedDialogueImages(new Map());
    });
    
    // Now change the page (after highlighting is already cleared and rendered)
    setCurrentPage(pageNumber);
    
    // Only reset audio state if NOT in full-auto mode
    // In full-auto, we keep the playing state and set up new segments on the new page
    if (narrationMode !== "full-auto") {
      setIsPlayingAudio(false);
    }
    
    // Auto-start narration after 5 seconds on manual page turn (if in manual-page-turn mode)
    if (narrationMode === "manual-page-turn") {
      autoStartNarrationTimeoutRef.current = setTimeout(() => {
        const currentPageData = pages.find((p) => p.pageNumber === pageNumber);
        if (!currentPageData) return;
        
        const dialogueSegments = currentPageData?.audioSegments || [];
        const imageSegments = groupDialogueBoxImages(currentPageData?.images || []);
        
        if (dialogueSegments.length > 0 || imageSegments.length > 0) {
          // Auto-start narration
          hasManuallyStartedRef.current = true;
          setIsPlayingAudio(true);
          currentAudioIndexRef.current = 0;
          
          const legacySegments = dialogueSegments;
          sortedSegmentsRef.current = [...legacySegments, ...imageSegments].sort((a, b) => {
            const orderA = a.dialogueBoxOrderNumber !== undefined ? a.dialogueBoxOrderNumber : a.order || 0;
            const orderB = b.dialogueBoxOrderNumber !== undefined ? b.dialogueBoxOrderNumber : b.order || 0;
            return orderA - orderB;
          });
          playNextAudioSegment(0);
        }
      }, 5000); // 5 seconds delay
    }
    
    // Sync page to server if creator in a meeting
    if (meetingState.isInMeeting && meetingState.isCreator && meetingState.meetingId) {
      fetch(`/api/meetings/${meetingState.meetingId}/sync/page`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPage: pageNumber }),
      }).catch(console.error);
    }
  };

  // Meeting sync: lock narration to "off" when in meeting
  useEffect(() => {
    if (meetingState.isInMeeting) {
      setNarrationMode("off");
    }
  }, [meetingState.isInMeeting]);

  // Meeting sync: poll for page changes when invitee
  // Use ref to track current page to avoid re-creating interval on every page change
  const currentPageRef = useRef(currentPage);
  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    if (meetingState.isInMeeting && !meetingState.isCreator && meetingState.meetingId) {
      const meetingId = meetingState.meetingId;
      
      const pollMeetingSync = async () => {
        try {
          const res = await fetch(`/api/meetings/${meetingId}/sync`);
          if (res.ok) {
            const syncState = await res.json();
            // Only call handlePageChange if page actually changed to run proper cleanup
            if (syncState.currentPage !== currentPageRef.current) {
              handlePageChange(syncState.currentPage);
            }
          } else if (res.status === 404) {
            // Meeting ended, clear sync interval and reset meeting state
            if (meetingSyncIntervalRef.current) {
              clearInterval(meetingSyncIntervalRef.current);
              meetingSyncIntervalRef.current = null;
            }
            setMeetingState({ meetingId: null, isCreator: false, isInMeeting: false });
          }
        } catch (error) {
          console.error("Meeting sync poll error:", error);
        }
      };

      // Poll every 500ms for responsive sync
      meetingSyncIntervalRef.current = setInterval(pollMeetingSync, 500);
      pollMeetingSync(); // Initial fetch

      return () => {
        if (meetingSyncIntervalRef.current) {
          clearInterval(meetingSyncIntervalRef.current);
          meetingSyncIntervalRef.current = null;
        }
      };
    }
  }, [meetingState.isInMeeting, meetingState.isCreator, meetingState.meetingId]);

  // Preload next page images in the background and wait for them to load
  useEffect(() => {
    if (!selectedBook || currentPage > pages.length) return;
    
    const nextPageNumber = currentPage + 1;
    if (nextPageNumber > pages.length) return;
    
    const nextPageData = pages.find((p) => p.pageNumber === nextPageNumber);
    if (!nextPageData) return;
    
    // Preload next page images in background
    const preloadImages = async () => {
      const dialogueSegments = nextPageData?.audioSegments || [];
      const imageSegments = groupDialogueBoxImages(nextPageData?.images || []);
      
      const legacySegments = dialogueSegments;
      const allSegments = [...legacySegments, ...imageSegments].sort((a, b) => {
        const orderA = a.dialogueBoxOrderNumber !== undefined ? a.dialogueBoxOrderNumber : a.order || 0;
        const orderB = b.dialogueBoxOrderNumber !== undefined ? b.dialogueBoxOrderNumber : b.order || 0;
        return orderA - orderB;
      });
      
      // Collect all image URLs to preload
      const imageLoadPromises: Promise<void>[] = [];
      
      for (let index = 0; index < allSegments.length; index++) {
        const key = `${nextPageNumber}-${index}`;
        
        // Check if images exist
        const highlightedUrls = allHighlightedImagesRef.current.get(key);
        const translatedImages = translatedImagesRef.current.get(key);
        
        if (highlightedUrls) {
          // Queue original images for loading
          highlightedUrls.forEach((url) => {
            imageLoadPromises.push(
              new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => resolve();
                img.onerror = () => resolve(); // Resolve on error too, don't block
                img.src = url;
              })
            );
          });
        }
        
        if (translatedImages && translatedImages.length > 0) {
          // Queue translated images for loading
          translatedImages.forEach((url) => {
            imageLoadPromises.push(
              new Promise<void>((resolve) => {
                const img = new Image();
                img.onload = () => resolve();
                img.onerror = () => resolve(); // Resolve on error too, don't block
                img.src = url;
              })
            );
          });
        }
      }
      
      // Wait for all images to load (with a timeout to not block forever)
      if (imageLoadPromises.length > 0) {
        try {
          await Promise.race([
            Promise.all(imageLoadPromises),
            new Promise<void>((resolve) => setTimeout(resolve, 3000)) // 3 second timeout
          ]);
        } catch (e) {
          // Silently ignore preload errors
        }
      }
    };
    
    preloadImages();
  }, [currentPage, selectedBook, pages]);

  // Load pre-generated highlighted dialogue images for current page
  useEffect(() => {
    if (!selectedBook) return;
    
    const currentPageData = pages.find((p) => p.pageNumber === currentPage);
    if (!currentPageData) return;
    
    // Support both legacy audioSegments and new dialogue box images
    const dialogueSegments = currentPageData?.audioSegments || [];
    const imageSegments = groupDialogueBoxImages(currentPageData?.images || []);
    
    if (dialogueSegments.length === 0 && imageSegments.length === 0) {
      setHighlightedDialogueImages(new Map());
      return;
    }
    
    // Load pre-generated highlighted images (translated or original)
    const newHighlightedImages = new Map<number, string[]>();
    
    const legacySegments = dialogueSegments;
    
    const allSegments = [...legacySegments, ...imageSegments].sort((a, b) => {
      const orderA = a.dialogueBoxOrderNumber !== undefined ? a.dialogueBoxOrderNumber : a.order || 0;
      const orderB = b.dialogueBoxOrderNumber !== undefined ? b.dialogueBoxOrderNumber : b.order || 0;
      return orderA - orderB;
    });
    
    console.log(`[Display Loading] Page ${currentPage} sorted segments:`);
    allSegments.forEach((s, i) => {
      console.log(`  [${i}] order=${s.order}, dialogueBoxOrderNumber=${s.dialogueBoxOrderNumber}`);
    });
    
    // Map preloaded images to current dialogue boxes
    // Use translated images if available and translation mode allows, otherwise use original images
    const shouldUseTranslatedText = translationMode === "both" || translationMode === "text-only";
    
    for (let index = 0; index < allSegments.length; index++) {
      const key = `${currentPage}-${index}`;
      
      // Check if translated images exist for this specific dialogue box
      const translatedImages = translatedImagesRef.current.get(key);
      
      if (shouldUseTranslatedText && translatedImages && translatedImages.length > 0) {
        // Use translated images (when mode is "both" or "text-only")
        console.log(`Using translated images for dialogue box ${index} (key: ${key})`);
        newHighlightedImages.set(index, translatedImages);
      } else {
        // Use original pre-generated images (when mode is "audio-only" or no translation)
        const highlightedUrls = allHighlightedImagesRef.current.get(key);
        if (highlightedUrls) {
          console.log(`Using original highlighted images for dialogue box ${index} (key: ${key})`);
          newHighlightedImages.set(index, highlightedUrls);
        } else {
          console.log(`No images found for dialogue box ${index} (key: ${key})`);
        }
      }
    }
    
    console.log(`Loaded ${newHighlightedImages.size} dialogue boxes for page ${currentPage}`);
    setHighlightedDialogueImages(newHighlightedImages);
  }, [currentPage, selectedBook, pages, isTranslating, translationMode, isTranslationComplete]);

  // Auto-start playback in full-auto mode when user has manually started and page changes
  useEffect(() => {
    if (narrationMode === "full-auto" && hasManuallyStartedRef.current) {
      // Only auto-start if we're on a new page
      if (lastAutoStartPageRef.current !== currentPage) {
        lastAutoStartPageRef.current = currentPage;
        
        const currentPageData = pages.find((p) => p.pageNumber === currentPage);
        if (!currentPageData) return;
        
        // Support both legacy audioSegments and new dialogue box images (grouped by dialogueId)
        const dialogueSegments = currentPageData?.audioSegments || [];
        const imageSegments = groupDialogueBoxImages(currentPageData?.images || []);
        
        if (dialogueSegments.length > 0 || imageSegments.length > 0) {
          // Combine legacy and new dialogue boxes
          const legacySegments = dialogueSegments;
          
          // Sort segments by dialogueBoxOrderNumber to match translation indexing
          sortedSegmentsRef.current = [...legacySegments, ...imageSegments].sort((a, b) => {
            const orderA = a.dialogueBoxOrderNumber !== undefined ? a.dialogueBoxOrderNumber : a.order || 0;
            const orderB = b.dialogueBoxOrderNumber !== undefined ? b.dialogueBoxOrderNumber : b.order || 0;
            return orderA - orderB;
          });
          
          // Delay playback start by 600ms to allow page transition animation to complete before showing badges/highlighting
          autoPageTurnTimeoutRef.current = setTimeout(() => {
            playNextAudioSegment(0);
          }, 600);
        } else if (currentPageData.isCoverPage || currentPageData.isSectionPage) {
          // Cover or section page without narration - display for 7 seconds then turn page
          autoPageTurnTimeoutRef.current = setTimeout(() => {
            if (narrationMode === "full-auto") {
              if (currentPage <= pages.length) {
                // Progress forward (including to quiz if on last page)
                setCurrentPage(currentPage + 1);
              } else {
                // End of quiz - return to page 1 and stop narration
                setCurrentPage(1);
                hasManuallyStartedRef.current = false;
                lastAutoStartPageRef.current = null;
              }
            }
          }, 7000); // 7 seconds display time for cover/section pages without narration
        }
      }
    }
  }, [currentPage, narrationMode, pages]);

  const playNextAudioSegment = async (index: number) => {
    const segments = sortedSegmentsRef.current;
    if (index >= segments.length || segments.length === 0) {
      setCurrentPlayingIndex(-1);
      setCurrentWordIndex(-1);
      currentAudioIndexRef.current = 0;
      if (audioRef.current) {
        audioRef.current = null;
      }
      
      // Handle page turn or end of book in full-auto mode
      if (narrationMode === "full-auto") {
        if (currentPage < pages.length) {
          // More pages to read - turn to next page after 3 seconds
          // Keep isPlayingAudio true so UI buttons persist
          autoPageTurnTimeoutRef.current = setTimeout(() => {
            if (narrationMode === "full-auto") {
              handlePageChange(currentPage + 1);
            }
          }, 3000);
        } else if (currentPage === pages.length) {
          // Last page finished - generate quiz after 3 seconds
          // Keep isPlayingAudio true so UI buttons persist
          autoPageTurnTimeoutRef.current = setTimeout(() => {
            if (narrationMode === "full-auto") {
              handlePageChange(currentPage + 1);
            }
          }, 3000);
        } else {
          // End of quiz - stop narration
          setIsPlayingAudio(false);
          autoPageTurnTimeoutRef.current = setTimeout(() => {
            handlePageChange(1);
            hasManuallyStartedRef.current = false;
            lastAutoStartPageRef.current = null;
          }, 3000);
        }
      } else {
        // Not in full-auto mode, stop playing
        setIsPlayingAudio(false);
      }
      return;
    }

    const segment = segments[index];
    setCurrentPlayingIndex(index);
    
    // Clean up previous word highlighting
    if (wordHighlightCleanupRef.current) {
      wordHighlightCleanupRef.current();
      wordHighlightCleanupRef.current = null;
    }
    
    // Check if we should use translated audio
    // Use translated audio if mode is "both" or "audio-only"
    const audioKey = `${currentPage}-${index}`;
    const shouldUseTranslatedAudio = translationMode === "both" || translationMode === "audio-only";
    const translatedAudioUrl = shouldUseTranslatedAudio ? translatedAudioRef.current.get(audioKey) : null;
    
    if (translatedAudioUrl) {
      console.log(`Using translated audio for ${audioKey}: ${translatedAudioUrl}`);
      const audio = new Audio(translatedAudioUrl);
      audioRef.current = audio;
      
      // Set up word highlighting for translated audio
      const plainText = stripHTML(segment.dialogueText || "");
      const words = plainText.trim().split(/\s+/).filter(w => w.length > 0);
      
      if (words.length > 0) {
        wordHighlightCleanupRef.current = scheduleWordHighlights(
          audio,
          words,
          (wordIdx) => setCurrentWordIndex(wordIdx)
        );
      }

      audio.onended = () => {
        if (wordHighlightCleanupRef.current) {
          wordHighlightCleanupRef.current();
          wordHighlightCleanupRef.current = null;
        }
        currentAudioIndexRef.current = index + 1;
        
        // Apply global book delay between dialogue boxes
        const delay = selectedBook?.dialogueDelay || 0;
        
        setTimeout(() => {
          playNextAudioSegment(index + 1);
        }, delay);
      };

      audio.onerror = (e) => {
        console.error("Translated audio playback error:", e);
        if (wordHighlightCleanupRef.current) {
          wordHighlightCleanupRef.current();
          wordHighlightCleanupRef.current = null;
        }
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(index + 1);
      };

      audio.play().catch((err) => {
        console.error("Translated audio play failed:", err);
        if (wordHighlightCleanupRef.current) {
          wordHighlightCleanupRef.current();
          wordHighlightCleanupRef.current = null;
        }
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(index + 1);
      });
      return;
    }
    
    // Check if we should use Speechify streaming
    if (segment.voiceSourceType === "speechify_voice" && segment.speechifyVoiceId && segment.dialogueText) {
      try {
        const plainText = stripHTML(segment.dialogueText);
        const words = plainText.trim().split(/\s+/).filter(w => w.length > 0);
        
        // Note: Highlighted dialogue box images are now pre-generated when page loads
        // to prevent timing sync issues with Speechify narration
        
        const response = await fetch("/api/speechify/stream", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            input: plainText,
            voice_id: segment.speechifyVoiceId,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to fetch Speechify audio");
        }

        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        
        // Start word highlighting if this is a dialogue box segment with words
        if (words.length > 0) {
          wordHighlightCleanupRef.current = scheduleWordHighlights(
            audio,
            words,
            (wordIdx) => setCurrentWordIndex(wordIdx)
          );
        }

        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          if (wordHighlightCleanupRef.current) {
            wordHighlightCleanupRef.current();
            wordHighlightCleanupRef.current = null;
          }
          currentAudioIndexRef.current = index + 1;
          
          // Move to next segment immediately
          playNextAudioSegment(index + 1);
        };

        audio.onerror = (e) => {
          console.error("Audio playback error:", e);
          URL.revokeObjectURL(audioUrl);
          if (wordHighlightCleanupRef.current) {
            wordHighlightCleanupRef.current();
            wordHighlightCleanupRef.current = null;
          }
          currentAudioIndexRef.current = index + 1;
          playNextAudioSegment(index + 1);
        };

        await audio.play().catch((err) => {
          console.error("Audio play failed:", err);
          URL.revokeObjectURL(audioUrl);
          if (wordHighlightCleanupRef.current) {
            wordHighlightCleanupRef.current();
            wordHighlightCleanupRef.current = null;
          }
          currentAudioIndexRef.current = index + 1;
          playNextAudioSegment(index + 1);
        });
      } catch (error) {
        console.error("Failed to stream Speechify audio:", error);
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(index + 1);
      }
      return;
    }
    
    // Otherwise use uploaded audio file
    let voiceUrl = segment.voiceFileUrl;
    if (segment.characterId && !voiceUrl) {
      // Get character voice from the segment's character ID
      // This would be populated when creating audio segments with character assignments
      voiceUrl = segment.voiceFileUrl;
    }

    if (voiceUrl) {
      // If this is a Google Translate TTS URL, use the proxy to avoid CORS issues
      let audioUrl = voiceUrl;
      if (voiceUrl.includes('translate.google.com/translate_tts')) {
        audioUrl = `/api/translate/audio-proxy?url=${encodeURIComponent(voiceUrl)}`;
      }
      
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        currentAudioIndexRef.current = index + 1;
        
        // Apply global book delay between dialogue boxes
        const delay = selectedBook?.dialogueDelay || 0;
        
        setTimeout(() => {
          playNextAudioSegment(index + 1);
        }, delay);
      };

      audio.onerror = (e) => {
        console.error("Audio playback error:", e);
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(index + 1);
      };

      audio.play().catch((err) => {
        console.error("Audio play failed:", err);
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(index + 1);
      });
    } else {
      // No audio for this segment, skip to next
      currentAudioIndexRef.current = index + 1;
      playNextAudioSegment(index + 1);
    }
  };

  const handleReadPage = () => {
    if (pageChangeTimeoutRef.current) {
      clearTimeout(pageChangeTimeoutRef.current);
      pageChangeTimeoutRef.current = null;
    }
    
    // Clear auto-start timer to prevent audio from playing twice
    if (autoStartNarrationTimeoutRef.current) {
      clearTimeout(autoStartNarrationTimeoutRef.current);
      autoStartNarrationTimeoutRef.current = null;
    }
    
    const currentPageData = pages.find((p) => p.pageNumber === currentPage);
    
    // Support both legacy audioSegments and new dialogue box images (grouped by dialogueId)
    const dialogueSegments = currentPageData?.audioSegments || [];
    const imageSegments = groupDialogueBoxImages(currentPageData?.images || []);
    
    if (dialogueSegments.length > 0 || imageSegments.length > 0) {
      if (isPlayingAudio) {
        // Pause narration
        setIsPlayingAudio(false);
        setCurrentPlayingIndex(-1);
        setCurrentWordIndex(-1);
        
        // Clean up word highlighting
        if (wordHighlightCleanupRef.current) {
          wordHighlightCleanupRef.current();
          wordHighlightCleanupRef.current = null;
        }
        
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
        currentAudioIndexRef.current = 0;
        
        // Don't clear highlighted dialogue images - they're pre-generated for the page
      } else {
        hasManuallyStartedRef.current = true; // Mark that user has manually initiated playback
        setIsPlayingAudio(true);
        currentAudioIndexRef.current = 0;
        
        // Combine legacy and new dialogue boxes
        const legacySegments = dialogueSegments;
        
        // Sort segments by order to match BookPage rendering and store in ref
        sortedSegmentsRef.current = [...legacySegments, ...imageSegments].sort((a, b) => (a.order || 0) - (b.order || 0));
        playNextAudioSegment(0);
      }
    }
  };

  const handleStopNarration = () => {
    if (pageChangeTimeoutRef.current) {
      clearTimeout(pageChangeTimeoutRef.current);
      pageChangeTimeoutRef.current = null;
    }
    
    if (autoPageTurnTimeoutRef.current) {
      clearTimeout(autoPageTurnTimeoutRef.current);
      autoPageTurnTimeoutRef.current = null;
    }
    
    // Clean up word highlighting
    if (wordHighlightCleanupRef.current) {
      wordHighlightCleanupRef.current();
      wordHighlightCleanupRef.current = null;
    }
    
    lastAutoStartPageRef.current = null;
    hasManuallyStartedRef.current = false; // Reset manual start flag when user stops narration
    
    setIsPlayingAudio(false);
    setCurrentPlayingIndex(-1);
    setCurrentWordIndex(-1);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    currentAudioIndexRef.current = 0;
    sortedSegmentsRef.current = [];
    
    // Clear highlighted dialogue images
    setHighlightedDialogueImages(new Map());
  };

  const handleRefresh = () => {
    // Clear all timeouts
    if (pageChangeTimeoutRef.current) {
      clearTimeout(pageChangeTimeoutRef.current);
      pageChangeTimeoutRef.current = null;
    }
    
    if (autoPageTurnTimeoutRef.current) {
      clearTimeout(autoPageTurnTimeoutRef.current);
      autoPageTurnTimeoutRef.current = null;
    }
    
    if (autoStartNarrationTimeoutRef.current) {
      clearTimeout(autoStartNarrationTimeoutRef.current);
      autoStartNarrationTimeoutRef.current = null;
    }
    
    // Clean up word highlighting
    if (wordHighlightCleanupRef.current) {
      wordHighlightCleanupRef.current();
      wordHighlightCleanupRef.current = null;
    }
    
    // Stop narration
    lastAutoStartPageRef.current = null;
    hasManuallyStartedRef.current = false;
    
    setIsPlayingAudio(false);
    setCurrentPlayingIndex(-1);
    setCurrentWordIndex(-1);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    currentAudioIndexRef.current = 0;
    sortedSegmentsRef.current = [];
    
    // Reset to page 1
    setCurrentPage(1);
    setHighlightedDialogueImages(new Map());
  };

  useEffect(() => {
    lastAutoStartPageRef.current = null;
    
    if (autoPageTurnTimeoutRef.current && narrationMode !== "full-auto") {
      clearTimeout(autoPageTurnTimeoutRef.current);
      autoPageTurnTimeoutRef.current = null;
    }
    
    if (narrationMode === "off" || narrationMode === "reading-analysis") {
      if (pageChangeTimeoutRef.current) {
        clearTimeout(pageChangeTimeoutRef.current);
        pageChangeTimeoutRef.current = null;
      }
      
      setIsPlayingAudio(false);
      setCurrentPlayingIndex(-1);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      currentAudioIndexRef.current = 0;
      sortedSegmentsRef.current = [];
    }
  }, [narrationMode]);

  const handleNarrationModeChange = (mode: NarrationMode) => {
    // Check if mode requires narration (full-auto or manual-page-turn)
    const requiresNarration = mode === "full-auto" || mode === "manual-page-turn";
    
    if (requiresNarration && narrationInfo.type === 'none') {
      // Narration is required but not available - show modal to download
      setPendingNarrationMode(mode);
      setShowNarrationDownloadModal(true);
    } else {
      // Narration is available or not required - change mode directly
      setNarrationMode(mode);
    }
  };

  const handleNarrationDownloadComplete = () => {
    // Close the modal
    setShowNarrationDownloadModal(false);
    
    // Refresh the page data to get updated narration info
    queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook?.id, "pages"] });
    
    // If there was a pending mode change, apply it now
    if (pendingNarrationMode) {
      setNarrationMode(pendingNarrationMode);
      setPendingNarrationMode(null);
    }
    
    toast({
      title: "Narration Ready",
      description: "Audio narration has been generated successfully!",
    });
  };

  const handleSoundButtonClick = (soundButton: SoundButton) => {
    // Find the sound effect by ID and play its URL
    const soundEffect = soundEffects.find(se => se.id === soundButton.soundEffectId);
    if (soundEffect?.fileUrl) {
      const audio = new Audio(soundEffect.fileUrl);
      audio.play().catch(console.error);
    }
  };

  const handleDialogueBoxClick = async (index: number) => {
    // Click-to-play disabled - narration off mode should not allow clicking dialogue boxes
    return;
    
    if (audioRef.current !== null) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    
    const currentPageData = pages.find((p) => p.pageNumber === currentPage);
    
    // Support both legacy audioSegments and new dialogue box images (grouped by dialogueId)
    const dialogueSegments = currentPageData?.audioSegments || [];
    const imageSegments = groupDialogueBoxImages(currentPageData?.images || []);
    
    if (dialogueSegments.length > 0 || imageSegments.length > 0) {
      // Combine legacy and new dialogue boxes
      const legacySegments = dialogueSegments;
      
      sortedSegmentsRef.current = [...legacySegments, ...imageSegments].sort((a, b) => (a.order || 0) - (b.order || 0));
      setCurrentPlayingIndex(index);
      setIsPlayingAudio(true);
      
      const segment = sortedSegmentsRef.current[index];
      
      // Check if we should use Speechify streaming
      if (segment.voiceSourceType === "speechify_voice" && segment.speechifyVoiceId && segment.dialogueText) {
        try {
          const response = await fetch("/api/speechify/stream", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              input: stripHTML(segment.dialogueText),
              voice_id: segment.speechifyVoiceId,
            }),
          });

          if (!response.ok) {
            throw new Error("Failed to fetch Speechify audio");
          }

          const audioBlob = await response.blob();
          const audioUrl = URL.createObjectURL(audioBlob);
          const audio = new Audio(audioUrl);
          audioRef.current = audio;

          audio.onended = () => {
            URL.revokeObjectURL(audioUrl);
            setIsPlayingAudio(false);
            setCurrentPlayingIndex(-1);
            if (audioRef.current) {
              audioRef.current = null;
            }
          };

          audio.onerror = () => {
            URL.revokeObjectURL(audioUrl);
            setIsPlayingAudio(false);
            setCurrentPlayingIndex(-1);
            if (audioRef.current) {
              audioRef.current = null;
            }
          };

          await audio.play().catch(() => {
            URL.revokeObjectURL(audioUrl);
            setIsPlayingAudio(false);
            setCurrentPlayingIndex(-1);
            if (audioRef.current) {
              audioRef.current = null;
            }
          });
        } catch (error) {
          console.error("Failed to stream Speechify audio:", error);
          setIsPlayingAudio(false);
          setCurrentPlayingIndex(-1);
        }
        return;
      }
      
      // Otherwise use uploaded audio file
      const voiceUrl = segment?.voiceFileUrl;
      
      if (voiceUrl) {
        // If this is a Google Translate TTS URL, use the proxy to avoid CORS issues
        let audioUrl = voiceUrl;
        if (voiceUrl.includes('translate.google.com/translate_tts')) {
          audioUrl = `/api/translate/audio-proxy?url=${encodeURIComponent(voiceUrl)}`;
        }
        
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        
        audio.onended = () => {
          setIsPlayingAudio(false);
          setCurrentPlayingIndex(-1);
          if (audioRef.current) {
            audioRef.current = null;
          }
        };
        
        audio.onerror = () => {
          setIsPlayingAudio(false);
          setCurrentPlayingIndex(-1);
          if (audioRef.current) {
            audioRef.current = null;
          }
        };
        
        audio.play().catch(() => {
          setIsPlayingAudio(false);
          setCurrentPlayingIndex(-1);
          if (audioRef.current) {
            audioRef.current = null;
          }
        });
      }
    }
  };


  if (booksLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-100 to-orange-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
          <p className="font-heading text-lg text-muted-foreground">Loading Storylife...</p>
        </div>
      </div>
    );
  }

  if (!selectedBook || !isReading) {
    if (books.length === 0) {
      return (
        <>
          <TopBar />
          <div className="min-h-screen flex items-center justify-center bg-white">
            <div className="text-center p-8">
              <p className="text-muted-foreground mb-6 font-bold">No books available yet</p>
            </div>
          </div>
        </>
      );
    }
    // Helper component for book cards
    const BookCard = ({ book }: { book: Book }) => {
      const isFavorited = userFavorites.some(fav => fav.bookId === book.id);
      
      return (
        <div
          onClick={() => handleOpenBook(book)}
          className="group cursor-pointer hover-elevate active-elevate-2 rounded-2xl overflow-hidden shadow-lg transition-all duration-300"
          data-testid={`card-book-select-${book.id}`}
        >
          <div className="relative aspect-[3/4] bg-card">
            {book.coverImages && book.coverImages.length > 0 ? (
              <img
                src={book.coverImages[0].url}
                alt={book.title}
                className="w-full h-full object-cover"
                data-testid={`img-book-cover-${book.id}`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 bg-muted">
                <BookOpen className="w-16 h-16 text-muted-foreground" />
              </div>
            )}

            <div className="absolute bottom-0 left-0 right-0 px-[0.405rem] py-3 bg-background/90 backdrop-blur-sm">
              <div className="w-full">
                <h3 className="font-heading text-base mb-1 line-clamp-2" data-testid={`text-book-title-${book.id}`}>
                  {book.title}
                </h3>
                <div className="flex w-full items-center gap-2 pr-2">
                  <div 
                    className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRatingsModalBook(book);
                    }}
                    data-testid={`ratings-trigger-${book.id}`}
                  >
                    <div className="flex items-center gap-1" data-testid={`rating-${book.id}`}>
                      <Star className="w-3 h-3 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                      <span>{bookRatings[book.id]?.averageRating?.toFixed(1) || "0.0"}</span>
                      <span className="opacity-70">({bookRatings[book.id]?.count || 0})</span>
                    </div>
                    <div className="flex items-center gap-1" data-testid={`comments-${book.id}`}>
                      <MessageSquare className="w-3 h-3 flex-shrink-0" />
                      <span>{bookCommentCounts[book.id] || 0}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-auto">
                    {user && (
                      <div className="flex items-center gap-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 min-h-7 shrink-0 px-1.5 -ml-[3px]"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(book);
                          }}
                          data-testid={`button-favorite-${book.id}`}
                        >
                          <Heart className={`w-3 h-3 ${isFavorited ? 'fill-red-500 text-red-500' : ''}`} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 min-h-7 shrink-0 px-1 -ml-1.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReadingListModalBook(book.id);
                          }}
                          data-testid={`button-list-${book.id}`}
                        >
                          <List className="w-3 h-3" />
                        </Button>
                      </div>
                    )}
                    {(() => {
                      const numericPrice = typeof book.price === 'string' 
                        ? parseFloat(book.price.replace(/[^0-9.]/g, '')) 
                        : typeof book.price === 'number' 
                        ? book.price 
                        : 0;
                      return numericPrice > 0 && !purchasedBookIds.has(book.id);
                    })() && (
                      <Button
                        size="sm"
                        variant="default"
                        className="h-7 min-h-7 px-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(book);
                        }}
                        data-testid={`button-add-to-cart-${book.id}`}
                      >
                        ${book.price}
                      </Button>
                    )}
                    {purchasedBookIds.has(book.id) && (
                      <Button
                        size="sm"
                        variant="default"
                        className="h-7 min-h-7 bg-green-600 hover:bg-green-700 border-green-600"
                        disabled
                        data-testid={`button-purchased-${book.id}`}
                      >
                        <Check className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    };

    // Helper to get full language name from ISO code
    const getLanguageName = (code: string | null | undefined): string => {
      if (!code) return 'English';
      const languages: { [key: string]: string } = {
        'en': 'English',
        'es': 'Spanish',
        'fr': 'French',
        'de': 'German',
        'it': 'Italian',
        'pt': 'Portuguese',
        'ru': 'Russian',
        'ja': 'Japanese',
        'ko': 'Korean',
        'zh': 'Chinese',
        'ar': 'Arabic',
        'hi': 'Hindi'
      };
      return languages[code] || code;
    };

    // Helper to wrap book card with tooltip
    const BookCardWithTooltip = ({ book }: { book: Book }) => {
      // Get read count for this book
      const bookAccess = userBookAccess.find(access => access.bookId === book.id);
      const readsCount = bookAccess?.readsCount || 0;
      
      // Determine access level text
      const getAccessLevel = () => {
        if (!book.readLimitType || book.readLimitType === 'none') {
          return 'Unlimited Access';
        }
        if (book.readLimitType === 'reads' && book.maxReads) {
          return `Limited to ${book.maxReads} reads`;
        }
        if (book.readLimitType === 'pages' && book.maxPages) {
          return `Limited to ${book.maxPages} pages`;
        }
        return 'Unlimited Access';
      };
      
      const hasTooltipContent = book.description || book.category || (book.tags && book.tags.length > 0);
      
      return (
        <div className="group relative">
          <BookCard book={book} />
          {/* Tooltip overlay - shows on hover, only covers the image area */}
          {hasTooltipContent && (
            <div className="absolute top-0 left-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none rounded-t-2xl overflow-hidden z-10" style={{ bottom: '95px' }}>
              <div className="absolute inset-0 bg-popover/95 backdrop-blur-sm p-4 overflow-y-auto">
                <div className="space-y-2 text-left w-full text-popover-foreground">
                  {/* Book Language */}
                  {book.bookLanguage && (
                    <p className="text-xs opacity-70" data-testid={`tooltip-language-${book.id}`}>
                      Language: {getLanguageName(book.bookLanguage)}
                    </p>
                  )}
                  
                  {/* Display Tags */}
                  {book.tags && book.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1" data-testid={`tooltip-tags-${book.id}`}>
                      {book.tags.map((tag, idx) => (
                        <span 
                          key={idx} 
                          className="text-xs bg-muted px-2 py-0.5 rounded-md"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  
                  {/* Description */}
                  {book.description && (
                    <p className="text-xs" data-testid={`description-${book.id}`}>{book.description}</p>
                  )}
                  
                  {/* Access Level and Current Reads */}
                  <p className="text-xs opacity-70" data-testid={`tooltip-access-${book.id}`}>
                    Access Level: {getAccessLevel()} {user && `• Current Reads: ${readsCount}`}
                  </p>
                  
                  {/* Book Export */}
                  <p className="text-xs opacity-70" data-testid={`tooltip-export-${book.id}`}>
                    Book Export: {
                      (() => {
                        const anyExportEnabled = book.enablePdfExport || book.enableEbookExport || book.enableKindleExport;
                        
                        if (!anyExportEnabled) {
                          return 'Export Disabled';
                        }
                        
                        const hasAllowedExport = 
                          (book.enablePdfExport && !book.pdfExportRequiresPurchase) ||
                          (book.enableEbookExport && !book.ebookExportRequiresPurchase) ||
                          (book.enableKindleExport && !book.kindleExportRequiresPurchase);
                        
                        return hasAllowedExport ? 'Allowed' : 'Purchase Required';
                      })()
                    }
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="min-h-screen w-full bg-white">
        <TopBar />
        <div className="max-w-7xl mx-auto px-6 py-8">

          {/* Popular Books Section */}
          {popularBooks.length > 0 && (
            <div className="mb-12">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading text-2xl">Popular Books</h2>
              </div>
              <div className="relative flex items-center gap-4">
                {/* Left Arrow */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPopularPage(popularPage - 1)}
                  className="absolute left-0 -translate-x-12 z-10"
                  disabled={popularPage === 0}
                  style={{ visibility: popularPage === 0 ? 'hidden' : 'visible' }}
                  data-testid="button-popular-prev"
                >
                  <ChevronLeft className="w-6 h-6" />
                </Button>
                
                {/* Books Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                  {getPaginatedBooks(popularBooks, popularPage).map((book) => (
                    <BookCardWithTooltip key={book.id} book={book} />
                  ))}
                </div>
                
                {/* Right Arrow */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPopularPage(popularPage + 1)}
                  className="absolute right-0 translate-x-12 z-10"
                  disabled={popularPage >= getTotalPages(popularBooks.length) - 1}
                  style={{ visibility: popularPage >= getTotalPages(popularBooks.length) - 1 ? 'hidden' : 'visible' }}
                  data-testid="button-popular-next"
                >
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </div>
            </div>
          )}

          {/* Recent Books Section */}
          {recentBooks.length > 0 && (
            <div className="mb-12">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading text-2xl">Recently Added</h2>
              </div>
              <div className="relative flex items-center gap-4">
                {/* Left Arrow */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRecentPage(recentPage - 1)}
                  className="absolute left-0 -translate-x-12 z-10"
                  disabled={recentPage === 0}
                  style={{ visibility: recentPage === 0 ? 'hidden' : 'visible' }}
                  data-testid="button-recent-prev"
                >
                  <ChevronLeft className="w-6 h-6" />
                </Button>
                
                {/* Books Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                  {getPaginatedBooks(recentBooks, recentPage).map((book) => (
                    <BookCardWithTooltip key={book.id} book={book} />
                  ))}
                </div>
                
                {/* Right Arrow */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRecentPage(recentPage + 1)}
                  className="absolute right-0 translate-x-12 z-10"
                  disabled={recentPage >= getTotalPages(recentBooks.length) - 1}
                  style={{ visibility: recentPage >= getTotalPages(recentBooks.length) - 1 ? 'hidden' : 'visible' }}
                  data-testid="button-recent-next"
                >
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </div>
            </div>
          )}

          {/* Recently Viewed Section */}
          {user && recentlyViewedBooks.length > 0 && (
            <div className="mb-12">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading text-2xl">Recently Viewed</h2>
              </div>
              <div className="relative flex items-center gap-4">
                {/* Left Arrow */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRecentlyViewedPage(recentlyViewedPage - 1)}
                  className="absolute left-0 -translate-x-12 z-10"
                  disabled={recentlyViewedPage === 0}
                  style={{ visibility: recentlyViewedPage === 0 ? 'hidden' : 'visible' }}
                  data-testid="button-recently-viewed-prev"
                >
                  <ChevronLeft className="w-6 h-6" />
                </Button>
                
                {/* Books Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                  {getPaginatedBooks(recentlyViewedBooks, recentlyViewedPage).map((book) => (
                    <BookCardWithTooltip key={book.id} book={book} />
                  ))}
                </div>
                
                {/* Right Arrow */}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setRecentlyViewedPage(recentlyViewedPage + 1)}
                  className="absolute right-0 translate-x-12 z-10"
                  disabled={recentlyViewedPage >= getTotalPages(recentlyViewedBooks.length) - 1}
                  style={{ visibility: recentlyViewedPage >= getTotalPages(recentlyViewedBooks.length) - 1 ? 'hidden' : 'visible' }}
                  data-testid="button-recently-viewed-next"
                >
                  <ChevronRight className="w-6 h-6" />
                </Button>
              </div>
            </div>
          )}

          {/* Category Sections */}
          {BOOK_CATEGORIES.filter(cat => selectedCategories.includes(cat)).map((category) => {
            const categoryBooks = booksByCategory[category] || [];
            if (categoryBooks.length === 0) return null;
            
            const currentPage = categoryPages[category] || 0;

            return (
              <div key={category} className="mb-12">
                <div className="flex items-center mb-4">
                  <h2 className="font-heading text-2xl">{category}</h2>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="gap-1 ml-[4px] mt-[4px] text-base"
                    onClick={() => setLocation(`/category/${encodeURIComponent(category)}`)}
                    data-testid={`button-see-all-${category}`}
                  >
                    See All
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
                <div className="relative flex items-center gap-4">
                  {/* Left Arrow */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setCategoryPages({ ...categoryPages, [category]: currentPage - 1 })}
                    className="absolute left-0 -translate-x-12 z-10"
                    disabled={currentPage === 0}
                    style={{ visibility: currentPage === 0 ? 'hidden' : 'visible' }}
                    data-testid={`button-category-prev-${category}`}
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </Button>
                  
                  {/* Books Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
                    {getPaginatedBooks(categoryBooks, currentPage).map((book) => (
                      <BookCardWithTooltip key={book.id} book={book} />
                    ))}
                  </div>
                  
                  {/* Right Arrow */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setCategoryPages({ ...categoryPages, [category]: currentPage + 1 })}
                    className="absolute right-0 translate-x-12 z-10"
                    disabled={currentPage >= getTotalPages(categoryBooks.length) - 1}
                    style={{ visibility: currentPage >= getTotalPages(categoryBooks.length) - 1 ? 'hidden' : 'visible' }}
                    data-testid={`button-category-next-${category}`}
                  >
                    <ChevronRight className="w-6 h-6" />
                  </Button>
                </div>
              </div>
            );
          })}

        </div>

        {/* Ratings & Reviews Modal */}
        {ratingsModalBook && (
          <RatingsReviewsModal
            book={ratingsModalBook}
            open={!!ratingsModalBook}
            onOpenChange={(open) => !open && setRatingsModalBook(null)}
          />
        )}
        {/* Reading List Modal */}
        {readingListModalBook && (
          <ReadingListModal
            open={!!readingListModalBook}
            onOpenChange={(open) => !open && setReadingListModalBook(null)}
            bookId={readingListModalBook}
          />
        )}
      </div>
    );
  }

  if (pagesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
          <p className="font-heading text-lg text-muted-foreground">Loading pages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden relative">
      <div className={isSidebarCollapsed ? "w-auto" : "w-full lg:w-2/5"}>
        <BookSidebar
          book={selectedBook}
          pages={pages}
          currentPage={currentPage}
          onPageSelect={handlePageChange}
          onClose={handleCloseBook}
          isPurchased={purchasedBookIds.has(selectedBook.id)}
          narrationMode={narrationMode}
          onNarrationModeChange={handleNarrationModeChange}
          onCollapseChange={setIsSidebarCollapsed}
          translateFrom={translateFrom}
          translateTo={translateTo || ""}
          onTranslateFromChange={setTranslateFrom}
          onTranslateToChange={setTranslateTo}
          translationMode={translationMode}
          onTranslationModeChange={setTranslationMode}
          isTranslationComplete={isTranslationComplete}
          narrationInfo={narrationInfo}
          onAddToCart={handleAddToCart}
          onToggleFavorite={handleToggleFavorite}
          isFavorited={userFavorites.some(fav => fav.bookId === selectedBook.id)}
          currentReadsCount={userBookAccess.find(access => access.bookId === selectedBook.id)?.readsCount || 0}
          initialTab={new URLSearchParams(window.location.search).get("video") === "true" ? "video" : "book"}
          onMeetingStateChange={setMeetingState}
          dyslexicFont={dyslexicFont}
          onDyslexicFontChange={setDyslexicFont}
        />
      </div>

      <div className="flex-1 flex items-center justify-center">
        <PageTurner
          pages={pages}
          currentPage={currentPage}
          onPageChange={handlePageChange}
          onReadPage={handleReadPage}
          onStopNarration={handleStopNarration}
          onRefresh={handleRefresh}
          isPlayingAudio={isPlayingAudio}
          currentPlayingIndex={currentPlayingIndex}
          currentWordIndex={currentWordIndex}
          onSoundButtonClick={handleSoundButtonClick}
          characters={characters}
          isAccessRestricted={isAccessRestricted || (meetingState.isInMeeting && !meetingState.isCreator)}
          narrationMode={narrationMode}
          onDialogueBoxClick={handleDialogueBoxClick}
          highlightedDialogueImages={highlightedDialogueImages}
          isPreloadingImages={isPreloadingImages}
          book={selectedBook}
          onAddToCart={handleAddToCart}
          currentReadsCount={userBookAccess.find(access => access.bookId === selectedBook.id)?.readsCount || 0}
          translateFrom={translateFrom}
          translateTo={translateTo}
          translatedTextMap={translatedTextRef.current}
          showQuiz={showQuiz}
          quizData={quizData}
          quizResult={quizResult}
          canRetakeQuiz={canRetakeQuiz}
          hoursUntilRetake={hoursUntilRetake}
          translatedQuizStrings={translatedQuizStrings}
          onRegenerateQuiz={handleRegenerateQuiz}
          onReturnToBeginning={handleReturnToBeginning}
          dyslexicFont={dyslexicFont}
        />
      </div>
      
      {/* Image Preloading Overlay */}
      {(isPreloadingImages || preloadError) && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
            {preloadError ? (
              <>
                <h3 className="font-heading text-xl mb-4 text-center text-destructive">Loading Error</h3>
                <p className="text-sm text-muted-foreground text-center mb-4">{preloadError}</p>
                <p className="text-xs text-muted-foreground text-center">
                  The book may display with missing images. Close and reopen to retry.
                </p>
              </>
            ) : (
              <>
                <h3 className="font-heading text-xl mb-4 text-center">Loading Book Content...</h3>
                <div className="space-y-3">
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                    <div 
                      className="bg-primary h-full transition-all duration-300 ease-out"
                      style={{ 
                        width: `${preloadProgress.total > 0 ? (preloadProgress.loaded / preloadProgress.total) * 100 : 0}%` 
                      }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground text-center">
                    {preloadProgress.loaded} / {preloadProgress.total} images loaded
                  </p>
                  <p className="text-xs text-muted-foreground text-center">
                    Pre-loading all book pages and dialogue boxes...
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      
      {/* Translation Loading Overlay */}
      {isTranslating && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-[200]">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
            <h3 className="font-heading text-xl mb-4 text-center">
              {translatedModalText?.title || "Translating Dialogue Boxes..."}
            </h3>
            <div className="space-y-3">
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                <div 
                  className="bg-primary h-full transition-all duration-300 ease-out"
                  style={{ 
                    width: `${translationProgress.total > 0 ? (translationProgress.current / translationProgress.total) * 100 : 0}%` 
                  }}
                />
              </div>
              <p className="text-sm text-muted-foreground text-center">
                {translationProgress.current} / {translationProgress.total} {translatedModalText?.progressText || "dialogue boxes translated"}
              </p>
              <p className="text-xs text-muted-foreground text-center">
                {translatedModalText?.subtitleText || "Generating translated images with word highlighting..."}
              </p>
            </div>
          </div>
        </div>
      )}
      
      {/* Quiz Generation Loading Overlay */}
      {isGeneratingQuiz && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-[200]">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-8 max-w-md w-full mx-4">
            <h3 className="font-heading text-xl mb-4 text-center">
              {translatedQuizModalText?.title || "Generating Quiz..."}
            </h3>
            <div className="space-y-3">
              <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto" />
              <p className="text-sm text-muted-foreground text-center">
                {translatedQuizModalText?.subtitle || "Creating comprehension questions based on the story"}
              </p>
            </div>
          </div>
        </div>
      )}
      
      {/* Narration Download Modal */}
      {selectedBook && (
        <NarrationDownloadModal
          open={showNarrationDownloadModal}
          onOpenChange={setShowNarrationDownloadModal}
          pages={pages}
          bookId={selectedBook.id}
          onComplete={handleNarrationDownloadComplete}
          sourceLanguage={translateFrom || "en-US"}
        />
      )}
    </div>
  );
}
