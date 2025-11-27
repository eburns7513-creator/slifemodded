import { useState, useRef } from "react";
import { Page, SoundButton, Character, Book, ReaderPage } from "@shared/schema";
import { BookPage } from "./BookPage";
import { Quiz, TranslatedStrings } from "./Quiz";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Pause, Square, ShoppingCart, RotateCcw, FileQuestion, Mic, ChevronDown } from "lucide-react";
import { NarrationMode } from "./BookSidebar";

interface QuizData {
  questions: Array<{
    id: number;
    question: string;
    options: string[];
    correctAnswerIndex: number;
    explanation: string;
  }>;
}

interface QuizResult {
  score: number;
  totalQuestions: number;
  createdAt: Date;
}

interface PageTurnerProps {
  pages: ReaderPage[];
  currentPage: number;
  onPageChange: (pageNumber: number) => void;
  onReadPage: () => void;
  onStopNarration: () => void;
  onRefresh?: () => void;
  isPlayingAudio: boolean;
  currentPlayingIndex: number;
  currentWordIndex?: number;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  characters?: Character[];
  narrationMode: NarrationMode;
  onDialogueBoxClick?: (index: number) => void;
  highlightedDialogueImages?: Map<number, string[]>;
  isPreloadingImages?: boolean;
  isAccessRestricted?: boolean;
  book?: Book;
  onAddToCart?: (book: Book) => void;
  currentReadsCount?: number;
  translateFrom?: string;
  translateTo?: string | null;
  translatedTextMap?: Map<string, string>;
  showQuiz?: boolean;
  quizData?: QuizData | null;
  quizResult?: QuizResult | null;
  canRetakeQuiz?: boolean;
  hoursUntilRetake?: number;
  translatedQuizStrings?: TranslatedStrings;
  onRegenerateQuiz?: () => void;
  onReturnToBeginning?: () => void;
}

export function PageTurner({
  pages,
  currentPage,
  onPageChange,
  onReadPage,
  onStopNarration,
  onRefresh,
  isPlayingAudio,
  currentPlayingIndex,
  currentWordIndex = -1,
  onSoundButtonClick,
  characters = [],
  narrationMode,
  onDialogueBoxClick,
  highlightedDialogueImages,
  isPreloadingImages = false,
  isAccessRestricted = false,
  book,
  onAddToCart,
  currentReadsCount = 0,
  translateFrom,
  translateTo,
  translatedTextMap,
  showQuiz = false,
  quizData = null,
  quizResult = null,
  canRetakeQuiz = true,
  hoursUntilRetake = 0,
  translatedQuizStrings,
  onRegenerateQuiz,
  onReturnToBeginning,
}: PageTurnerProps) {
  const [isAnimating, setIsAnimating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordedAudioBase64Ref = useRef<string>("");

  const currentPageData = pages.find((p) => p.pageNumber === currentPage);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Audio = reader.result as string;
          recordedAudioBase64Ref.current = base64Audio.split(",")[1]; // Extract base64 without data URL prefix
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
    } catch (error) {
      console.error("Failed to start recording:", error);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
      setIsRecording(false);
    }
  };

  const handlePageTurn = (direction: "forward" | "back") => {
    if (isAnimating) return;

    setIsAnimating(true);
    const newPage = direction === "forward" ? currentPage + 1 : currentPage - 1;

    setTimeout(() => {
      onPageChange(newPage);
      setIsAnimating(false);
    }, 400);
  };

  const canGoBack = currentPage > 1;
  const canGoForward = currentPage <= pages.length; // Allow going forward from last page to quiz
  const isLastPage = currentPage === pages.length;
  
  if (showQuiz && onRegenerateQuiz && onReturnToBeginning && book) {
    return (
      <Quiz 
        quizData={quizData || null}
        bookId={book.id}
        previousResult={quizResult}
        canRetake={canRetakeQuiz}
        hoursUntilRetake={hoursUntilRetake}
        targetLanguage={translateTo}
        translatedStrings={translatedQuizStrings}
        onRegenerate={onRegenerateQuiz} 
        onGoBack={() => onPageChange(pages.length)}
        onReturnToBeginning={onReturnToBeginning}
      />
    );
  }

  return (
    <div className="relative w-full h-full">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-muted z-50">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${pages.length > 0 ? (currentPage / pages.length) * 100 : 0}%` }}
        />
      </div>

      {/* Page Navigation Buttons - Both on the right side */}
      <div className="fixed top-1/2 -translate-y-1/2 z-40 flex gap-2" style={{ right: '12px' }}>
        {/* Previous Page Button */}
        {canGoBack && (
          <button
            onClick={() => handlePageTurn("back")}
            className="backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            style={{
              width: '41px',
              height: '41px',
              backgroundColor: 'hsl(42 15% 98%)',
              borderColor: 'hsl(42 15% 90%)',
              transform: 'translateX(12px)',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
              padding: '0px'
            }}
            disabled={isAnimating || isPreloadingImages || isAccessRestricted}
            data-testid="button-previous-page"
          >
            <ChevronLeft className="w-6 h-6 mx-auto" />
          </button>
        )}

        {/* Refresh Button - Hidden on last page, will show on quiz instead */}

        {/* Next Page Button */}
        {canGoForward && (
          <button
            onClick={() => handlePageTurn("forward")}
            className="backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            style={{
              width: '41px',
              height: '41px',
              backgroundColor: 'hsl(217 91% 60%)',
              borderColor: 'hsl(217 91% 50%)',
              color: 'white',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxSizing: 'border-box',
              padding: '0px',
              transform: 'translateX(8px)'
            }}
            disabled={isAnimating || isPreloadingImages || isAccessRestricted}
            data-testid="button-next-page"
          >
            {isLastPage ? (
              <FileQuestion className="w-6 h-6 mx-auto" />
            ) : (
              <ChevronRight className="w-6 h-6 mx-auto" />
            )}
          </button>
        )}
      </div>

      {/* Narration Controls */}
      {(narrationMode === "full-auto" || narrationMode === "manual-page-turn") && (
        (currentPageData?.audioSegments && currentPageData.audioSegments.length > 0) || 
        (currentPageData?.images && currentPageData.images.some(img => img.isDialogueBox && img.useNarration))
      ) && (
        <div className="fixed flex gap-2" style={{ right: '8px', bottom: '20px', zIndex: 9999 }}>
          {!isPlayingAudio ? (
            <Button
              size="icon"
              variant="default"
              onClick={onReadPage}
              className="rounded-full shadow-lg"
              style={{ width: '43px', height: '43px' }}
              disabled={isPreloadingImages || isAccessRestricted}
              data-testid="button-play-narration"
            >
              <Play className="w-5 h-5" />
            </Button>
          ) : (
            <Button
              size="icon"
              variant="secondary"
              onClick={onStopNarration}
              className="rounded-full shadow-lg"
              style={{ width: '43px', height: '43px' }}
              disabled={isAccessRestricted}
              data-testid="button-stop-narration"
            >
              <Square className="w-5 h-5" />
            </Button>
          )}
        </div>
      )}

      {/* Reading Analysis Record Button */}
      {narrationMode === "reading-analysis" && currentPage > 1 && (
        <div className="fixed flex gap-2" style={{ right: '8px', bottom: '20px', zIndex: 9999 }}>
          {!isRecording ? (
            <Button
              size="icon"
              variant="default"
              className="rounded-full shadow-lg"
              style={{ width: '43px', height: '43px' }}
              disabled={isPreloadingImages || isAccessRestricted}
              onClick={startRecording}
              data-testid="button-record-reading"
            >
              <Mic className="w-5 h-5" />
            </Button>
          ) : (
            <>
              <Button
                size="icon"
                variant="secondary"
                className="rounded-full shadow-lg"
                style={{ width: '43px', height: '43px' }}
                disabled={isAccessRestricted}
                onClick={stopRecording}
                data-testid="button-stop-recording"
              >
                <Square className="w-5 h-5" />
              </Button>
              {/* Animated arrow on last page */}
              {isLastPage && (
                <div className="absolute" style={{ right: '0px', bottom: '-40px', animation: 'bounce 2s infinite' }}>
                  <ChevronDown className="w-6 h-6 text-primary" style={{ animation: 'bounce 1s infinite' }} />
                </div>
              )}
            </>
          )}
          <style>{`
            @keyframes bounce {
              0%, 100% { transform: translateY(0); }
              50% { transform: translateY(8px); }
            }
          `}</style>
        </div>
      )}

      {/* Page Content */}
      <div className="w-full h-full flex items-center justify-center p-4">
        {currentPageData ? (
          <>
            {/* Read limit message - show on ALL pages when read limit is reached */}
            {isAccessRestricted && book && book.readLimitType === "reads" && book.maxReads ? (
              <div className="absolute inset-0 flex items-center justify-center bg-background/95 backdrop-blur-sm p-8 z-30">
                <div className="max-w-md text-center space-y-4">
                  <h3 className="font-heading text-2xl" data-testid="text-read-limit-title">
                    You have reached your maximum number of free reads for this book
                  </h3>
                  <p className="text-lg font-semibold" data-testid="text-read-count">
                    Reads {currentReadsCount}/{book.maxReads}
                  </p>
                  {book.price && onAddToCart && (
                    <Button
                      onClick={() => onAddToCart(book)}
                      size="lg"
                      data-testid="button-add-to-cart-read-limit"
                    >
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      Add to Cart (${book.price})
                    </Button>
                  )}
                </div>
              </div>
            ) : book && book.readLimitType === "pages" && book.maxPages && currentPage > book.maxPages ? (
              /* Page limit message - show AFTER the last accessible page */
              <div className="absolute inset-0 flex items-center justify-center bg-background/95 backdrop-blur-sm p-8 z-30">
                <div className="max-w-md text-center space-y-4">
                  <h3 className="font-heading text-2xl">Page Limit Reached</h3>
                  <p className="text-muted-foreground">
                    This book is limited to {book.maxPages} pages. To continue reading, please add it to your cart.
                  </p>
                  {book.price && onAddToCart && (
                    <Button
                      onClick={() => onAddToCart(book)}
                      size="lg"
                      data-testid="button-add-to-cart-page-limit"
                    >
                      <ShoppingCart className="w-4 h-4 mr-2" />
                      Add to Cart (${book.price})
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <BookPage
                key={`page-${currentPage}`}
                page={currentPageData}
                onSoundButtonClick={onSoundButtonClick}
                characters={characters}
                currentPlayingIndex={currentPlayingIndex}
                currentWordIndex={currentWordIndex}
                narrationMode={narrationMode}
                onDialogueBoxClick={onDialogueBoxClick}
                highlightedDialogueImages={highlightedDialogueImages}
                translateFrom={translateFrom}
                translateTo={translateTo}
                translatedTextMap={translatedTextMap}
              />
            )}
          </>
        ) : (
          <div className="h-full bg-card/30 rounded-lg flex items-center justify-center">
            <p className="text-muted-foreground">No page found</p>
          </div>
        )}
      </div>
    </div>
  );
}
