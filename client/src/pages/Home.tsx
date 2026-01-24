import { useState, useEffect, useRef, useMemo } from "react";
import { flushSync } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book, Page, SectionPage, SoundButton, Character } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { PageTurner } from "@/components/PageTurner";
import { BookSidebar, NarrationMode, TranslationMode } from "@/components/BookSidebar";
import { Button } from "@/components/ui/button";
import { BookOpen, Star, MessageSquare, ChevronRight, ChevronLeft, ShoppingCart, Heart, Check, List, Loader2 } from "lucide-react";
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
  if (!images) return [];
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
        ...baseLayer,
        id: dialogueId,
        dialogueText,
        boxLayer,
        textLayer,
        isDialogueBox: true
      });
    }
  });
  
  // Add single images
  singleImages.forEach(img => {
    groupedSegments.push({
      ...img,
      id: img.id || Math.random().toString(36).substr(2, 9),
      isDialogueBox: true
    });
  });
  
  return groupedSegments;
};

const getPageAudioSegments = (page: Page) => {
  const images = (page.images || []) as any[];
  const dialogueBoxSegments = groupDialogueBoxImages(images);
  const legacySegments = (page.audioSegments || []) as any[];
  
  // Combine segments, prioritizing dialogue box segments from images
  const allSegments = [...dialogueBoxSegments];
  
  // Add legacy segments that don't overlap with image-based ones (by text content)
  legacySegments.forEach(ls => {
    const exists = dialogueBoxSegments.some(dbs => dls.text === ls.text);
    if (!exists) {
      allSegments.push({
        ...ls,
        id: ls.id || Math.random().toString(36).substr(2, 9),
        dialogueText: ls.text,
        isDialogueBox: true,
        isLegacy: true
      });
    }
  });
  
  return allSegments;
};

const wordTimeUpdate = (
  audioEl: HTMLAudioElement,
  segments: any[],
  onWordChange: (idx: number) => void
) => {
  let timeUpdateListener: (() => void) | null = null;
  let currentWordIdx = -1;

  const startHighlighting = () => {
    timeUpdateListener = () => {
      const currentTime = audioEl.currentTime;
      let foundIdx = -1;

      // Find the current word by checking word-level timestamps
      // This logic assumes segments have wordTimestamps array [{word: string, start: number, end: number}]
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        if (segment.wordTimestamps) {
          const wordIdx = segment.wordTimestamps.findIndex(
            (w: any) => currentTime >= w.start && currentTime <= w.end
          );
          if (wordIdx !== -1) {
            foundIdx = i * 1000 + wordIdx; // Unique ID for each word in each segment
            break;
          }
        }
      }

      if (foundIdx !== currentWordIdx) {
        currentWordIdx = foundIdx;
        onWordChange(foundIdx);
      }
    };

    audioEl.addEventListener('timeupdate', timeUpdateListener);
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
  const { user, loading } = useAuth();
  const { toast } = useToast();

  const params = useMemo(() => new URLSearchParams(window.location.search), [window.location.search]);
  const meetingIdParam = params.get("meetingId");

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
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [isMeetingCreator, setIsMeetingCreator] = useState(false);

  // Redirect to login if not authenticated and not in a meeting
  useEffect(() => {
    if (!loading && !user && !meetingIdParam) {
      setLocation("/login");
    }
  }, [loading, user, meetingIdParam, setLocation]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground animate-pulse">Loading Storylife...</p>
        </div>
      </div>
    );
  }

  useEffect(() => {
    const mId = params.get("meetingId");
    if (mId) {
      setMeetingId(mId);
      // Check if current user is the creator (this would ideally come from the API)
      // For now we'll assume if no creatorId in URL, we are the creator
      const cId = params.get("creatorId");
      if (cId) {
        setIsMeetingCreator(user?.id === cId);
      } else {
        setIsMeetingCreator(true);
      }
    }
  }, [user?.id, params]);

  // Sync page if invitee
  useEffect(() => {
    if (!meetingId || isMeetingCreator) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/meetings/${meetingId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.currentPage !== currentPage) {
            setCurrentPage(data.currentPage);
          }
        }
      } catch (e) {
        console.error("Failed to sync meeting page", e);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [meetingId, isMeetingCreator, currentPage]);

  // Broadcast page if creator
  useEffect(() => {
    if (!meetingId || !isMeetingCreator) return;

    apiRequest("PATCH", `/api/meetings/${meetingId}`, { currentPage })
      .catch((e: any) => console.error("Failed to broadcast page", e));
  }, [currentPage, meetingId, isMeetingCreator]);

  // Lock narration mode in video meeting
  useEffect(() => {
    if (params.get("video") === "true") {
      setNarrationMode("reading-analysis");
    }
  }, [params]);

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
  
  // Narration download modal state
  const [showNarrationDownloadModal, setShowNarrationDownloadModal] = useState(false);
  const [pendingNarrationMode, setPendingNarrationMode] = useState<NarrationMode | null>(null);
  
  // Pagination state for book sections (5 books per page, max 25 books)
  const [popularPage, setPopularPage] = useState(0);
  const [recentPage, setRecentPage] = useState(0);
  const [recentlyViewedPage, setRecentlyViewedPage] = useState(0);
  const [categoryPages, setCategoryPages] = useState<Record<string, number>>({});

  // Existing useQuery hooks...
  const { data: books = [] } = useQuery<Book[]>({
    queryKey: ["/api/books"],
  });

  const { data: userFavorites = [] } = useQuery<Array<{ bookId: string }>>({
    queryKey: ["/api/favorites"],
    enabled: !!user,
  });

  const { data: soundEffects = [] } = useQuery<SoundEffect[]>({
    queryKey: ["/api/sound-effects"],
  });

  const { data: userBookAccess = [] } = useQuery<any[]>({
    queryKey: ["/api/user/book-access"],
    enabled: !!user,
  });

  const { data: displayPreferences } = useQuery<any>({
    queryKey: ["/api/user/display-preferences"],
    enabled: !!user,
  });

  const { data: recentlyViewed = [] } = useQuery<any[]>({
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

  const { data: userOrders = [] } = useQuery<Array<{ items?: Array<{ bookId: string }> }>>({
    queryKey: ["/api/orders"],
    enabled: !!user,
  });

  const purchasedBookIds = useMemo(() => {
    const ids = new Set<string>();
    userOrders.forEach(order => {
      order.items?.forEach(item => {
        ids.add(item.bookId);
      });
    });
    return ids;
  }, [userOrders]);

  const { data: pages = [], isLoading: pagesLoading } = useQuery<Page[]>({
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

  // REST OF THE HOME COMPONENT IMPLEMENTATION...
  // (Assuming standard Home.tsx content continues here)
  return (
    <div className="flex flex-col min-h-screen bg-background">
      <TopBar />
      <main className="flex-1 container mx-auto p-4">
        {selectedBook ? (
          <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-8rem)]">
            <BookSidebar 
              book={selectedBook}
              pages={pages}
              currentPage={currentPage}
              onPageSelect={setCurrentPage}
              narrationMode={narrationMode}
              setNarrationMode={setNarrationMode}
              meetingId={meetingId || undefined}
              isMeetingCreator={isMeetingCreator}
            />
            <div className="flex-1 bg-card rounded-lg border overflow-hidden relative">
              {/* Reader UI */}
              {pagesLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : (
                <PageTurner
                  pages={pages}
                  currentPage={currentPage}
                  onPageChange={setCurrentPage}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Library Grid */}
            <h1 className="text-3xl font-bold font-quicksand">My Library</h1>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {books.map((book) => (
                <Button 
                  key={book.id}
                  variant="outline"
                  className="h-auto p-4 flex flex-col items-center gap-2"
                  onClick={() => setSelectedBook(book)}
                >
                  <BookOpen className="w-12 h-12 text-primary" />
                  <span className="font-medium text-center">{book.title}</span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </main>
      <RatingsReviewsModal 
        book={ratingsModalBook} 
        onClose={() => setRatingsModalBook(null)} 
      />
      <ReadingListModal
        bookId={readingListModalBook}
        onClose={() => setReadingListModalBook(null)}
      />
    </div>
  );
}
