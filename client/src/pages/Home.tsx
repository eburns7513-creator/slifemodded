import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { flushSync } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book, Page, SectionPage, SoundButton, Character } from "@shared/schema";
import { PageTurner } from "@/components/PageTurner";
import { BookSidebar, NarrationMode, TranslationMode } from "@/components/BookSidebar";
import { Button } from "@/components/ui/button";
import { BookOpen, Star, MessageSquare, ChevronRight, ChevronLeft, ShoppingCart, Heart, Check, List } from "lucide-react";
import { RatingsReviewsModal } from "@/components/RatingsReviewsModal";
import { useAuth } from "@/lib/auth";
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
  const { bookId } = useParams<{ bookId?: string }>();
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

  useEffect(() => {
    if (bookId && books.length > 0) {
      const book = books.find((b) => b.id === bookId);
      if (book) {
        setSelectedBook(book);
        setIsReading(true);
      }
    }
  }, [bookId, books]);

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

  const { data: allPages = [] } = useQuery<Page[]>({
    queryKey: ["/api/books", selectedBook?.id, "pages"],
    enabled: !!selectedBook?.id,
  });

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <TopBar />
      <main className="flex-1 flex overflow-hidden">
        <BookSidebar 
          book={selectedBook!}
          pages={allPages}
          currentPage={currentPage}
          onPageSelect={setCurrentPage}
          onClose={() => setSelectedBook(null)}
          narrationMode={narrationMode} 
          onNarrationModeChange={setNarrationMode}
          translationMode={translationMode}
          onTranslationModeChange={setTranslationMode}
        />
        <div className="flex-1 overflow-auto p-6">
          {selectedBook ? (
            <PageTurner 
              pages={allPages}
              currentPage={currentPage} 
              onPageChange={setCurrentPage}
              narrationMode={narrationMode}
              onReadPage={() => {}} // Placeholder
              onStopNarration={() => {}} // Placeholder
              isPlayingAudio={false} // Placeholder
              currentPlayingIndex={-1} // Placeholder
              onSoundButtonClick={() => {}} // Placeholder
              book={selectedBook}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {books.map(book => (
                <Button 
                  key={book.id} 
                  variant="outline" 
                  className="h-auto p-4 flex flex-col items-start text-left"
                  onClick={() => setSelectedBook(book)}
                >
                  <h3 className="font-bold text-lg mb-2">{book.title}</h3>
                  <p className="text-sm text-muted-foreground">{book.description}</p>
                </Button>
              ))}
            </div>
          )}
        </div>
      </main>
      <RatingsReviewsModal 
        book={ratingsModalBook!} 
        open={!!ratingsModalBook}
        onOpenChange={(open) => !open && setRatingsModalBook(null)} 
      />
      <ReadingListModal 
        bookId={readingListModalBook || ""} 
        onClose={() => setReadingListModalBook(null)} 
      />
      <NarrationDownloadModal 
        open={showNarrationDownloadModal} 
        onOpenChange={setShowNarrationDownloadModal}
        pages={allPages}
        bookId={selectedBook?.id || ""}
        onComplete={() => setShowNarrationDownloadModal(false)}
      />
    </div>
  );
}
