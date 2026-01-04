import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { Page, SoundButton, Character, Book } from "@shared/schema";
import { BookPage } from "./BookPage";
import { Quiz, TranslatedStrings } from "./Quiz";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Play, Pause, Square, ShoppingCart, RotateCcw, FileQuestion, Mic, ChevronDown, BarChart3, ArrowLeft, Loader2, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { NarrationMode } from "./BookSidebar";
import { apiRequest } from "@/lib/queryClient";

interface ReadingAnalysisResult {
  accuracyPercentage: number;
  correctWords: number;
  incorrectWords: number;
  wpm: number;
  feedback: string;
  mispronouncedWords: string[];
}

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
  pages: Page[];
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
  const [, navigate] = useLocation();
  const [isAnimating, setIsAnimating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecordedAudio, setHasRecordedAudio] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<ReadingAnalysisResult | null>(null);
  const [showAnalysisResults, setShowAnalysisResults] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [allPageResults, setAllPageResults] = useState<ReadingAnalysisResult[]>([]);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordedAudioBase64Ref = useRef<string>("");
  const recordingStartTimeRef = useRef<number>(0);
  const recordingDurationRef = useRef<number>(0);
  const analyzingPageRef = useRef<number>(0);
  const audioReadyResolveRef = useRef<(() => void) | null>(null);
  const audioProcessingPromiseRef = useRef<Promise<void> | null>(null);

  const currentPageData = pages.find((p) => p.pageNumber === currentPage);
  const isLastPage = currentPage === pages.length;

  // Auto-start recording for pages 3+ in reading analysis mode (page 2 is manual start)
  useEffect(() => {
    if (narrationMode === "reading-analysis" && currentPage > 2 && !isRecording && !isAnalyzing) {
      setTimeout(() => startRecording(), 300);
    }
  }, [currentPage, narrationMode]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordingStartTimeRef.current = Date.now();

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        recordingDurationRef.current = Math.round((Date.now() - recordingStartTimeRef.current) / 1000);
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        
        // Compress audio if needed - limit to ~5MB base64 (rough ~3.75MB binary)
        let finalBlob = audioBlob;
        const maxBlobSize = 3.75 * 1024 * 1024; // 3.75MB
        
        if (audioBlob.size > maxBlobSize) {
          // Slice the blob to max duration (keep first part of recording)
          const ratio = maxBlobSize / audioBlob.size;
          const newDuration = recordingDurationRef.current * ratio;
          recordingDurationRef.current = Math.round(newDuration);
          finalBlob = audioBlob.slice(0, maxBlobSize);
        }
        
        // Create a promise for audio processing that can be awaited later
        audioProcessingPromiseRef.current = new Promise<void>((resolveProcessing) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64Audio = reader.result as string;
            recordedAudioBase64Ref.current = base64Audio.split(",")[1]; // Extract base64 without data URL prefix
            setHasRecordedAudio(true);
            // Resolve the audio ready promise if waiting
            if (audioReadyResolveRef.current) {
              audioReadyResolveRef.current();
              audioReadyResolveRef.current = null;
            }
            resolveProcessing();
          };
          reader.readAsDataURL(finalBlob);
        });
        
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      setHasRecordedAudio(false);
      setAnalysisResult(null);
      setAnalysisError(null);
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

  // Returns a Promise that resolves when audio is ready
  const waitForAudioReady = async (): Promise<boolean> => {
    // If recording is still active, stop it first
    if (mediaRecorderRef.current) {
      return new Promise((resolve) => {
        // Set up the resolve function to be called when audio is ready
        audioReadyResolveRef.current = () => resolve(true);
        
        // Set a timeout in case something goes wrong
        const timeout = setTimeout(() => {
          audioReadyResolveRef.current = null;
          resolve(!!recordedAudioBase64Ref.current);
        }, 10000); // 10 second max wait
        
        // Store original resolve to clear timeout when resolved
        const originalResolve = audioReadyResolveRef.current;
        audioReadyResolveRef.current = () => {
          clearTimeout(timeout);
          originalResolve();
        };
        
        // Stop the recording - this will trigger onstop callback
        mediaRecorderRef.current!.stop();
        mediaRecorderRef.current = null;
        setIsRecording(false);
      });
    }
    
    // Recording already stopped - wait for any ongoing audio processing
    if (audioProcessingPromiseRef.current) {
      await audioProcessingPromiseRef.current;
    }
    
    return !!recordedAudioBase64Ref.current;
  };

  // Get dialogue text for current page only
  const getPageText = (pageNum: number) => {
    const pageData = pages.find(p => p.pageNumber === pageNum);
    if (!pageData?.images) return "";
    const dialogueTexts: string[] = [];
    pageData.images.forEach((img: { isDialogueBox?: boolean; dialogueText?: string }) => {
      if (img.isDialogueBox && img.dialogueText) {
        dialogueTexts.push(img.dialogueText);
      }
    });
    return dialogueTexts.join(" ");
  };

  const analyzeCurrentPage = async (): Promise<boolean> => {
    if (!recordedAudioBase64Ref.current) {
      throw new Error("No audio recording available");
    }
    if (currentPage === 0) {
      throw new Error("Cannot analyze cover page");
    }

    const pageText = getPageText(currentPage);
    if (!pageText) {
      throw new Error("No text found on this page");
    }

    const totalWords = pageText.trim().split(/\s+/).length;

    await apiRequest("POST", "/api/reading-analysis/analyze-page", {
      audioBase64: recordedAudioBase64Ref.current,
      pageText,
      pageNumber: currentPage,
      bookId: book?.id,
      durationSeconds: recordingDurationRef.current,
      mimeType: 'audio/webm',
      totalWords
    });

    // Only reset after successful analysis
    recordedAudioBase64Ref.current = "";
    audioChunksRef.current = [];
    recordingDurationRef.current = 0;
    audioProcessingPromiseRef.current = null;
    setHasRecordedAudio(false);
    
    return true;
  };

  const handlePageTurn = async (direction: "forward" | "back") => {
    if (isAnimating || isAnalyzing) return;

    const newPage = direction === "forward" ? currentPage + 1 : currentPage - 1;

    // Analyze current page before turning if in reading analysis mode and going forward
    if (direction === "forward" && narrationMode === "reading-analysis" && currentPage > 1) {
      // Step 1: Show modal FIRST to indicate we're processing
      analyzingPageRef.current = currentPage;
      setIsAnalyzing(true);
      setAnalysisError(null); // Clear any previous error
      
      // Step 2: Wait for audio to be fully processed (stops recording if needed)
      console.log("[PageTurner] Waiting for audio to be ready...");
      const hasAudio = await waitForAudioReady();
      
      // Step 3: Check if we have audio to analyze
      if (!hasAudio || !recordedAudioBase64Ref.current) {
        console.log("[PageTurner] No audio recorded for page", currentPage);
        setIsAnalyzing(false);
        setAnalysisError("Please record your reading before continuing to the next page.");
        return; // Block navigation - stay on current page
      }
      
      // Step 4: Make API call and wait for response
      let analysisSucceeded = false;
      try {
        console.log("[PageTurner] Analyzing page", currentPage);
        analysisSucceeded = await analyzeCurrentPage();
        console.log("[PageTurner] Analysis complete for page", currentPage, "success:", analysisSucceeded);
        
        // Step 5: Keep modal visible briefly so user sees completion
        await new Promise(resolve => setTimeout(resolve, 800));
      } catch (error) {
        console.error("[PageTurner] Analysis failed:", error);
        setIsAnalyzing(false);
        setAnalysisError(error instanceof Error ? error.message : "Analysis failed. Please try again.");
        return; // Block navigation on error - stay on current page
      }
      
      // Step 6: Verify analysis succeeded before proceeding
      if (!analysisSucceeded) {
        setIsAnalyzing(false);
        setAnalysisError("Analysis did not complete successfully. Please try again.");
        return; // Block navigation
      }
      
      // Step 7: Hide modal
      setIsAnalyzing(false);
    }

    // Step 8: Complete page turn (only reached if analysis succeeded or not in reading-analysis mode)
    setIsAnimating(true);
    setTimeout(() => {
      onPageChange(newPage);
      setIsAnimating(false);
    }, 400);
  };

  const handleAnalyzeLastPage = async () => {
    if (isAnalyzing) return;
    
    // Show modal first
    analyzingPageRef.current = currentPage;
    setIsAnalyzing(true);
    setAnalysisError(null); // Clear any previous error
    
    // Wait for audio to be ready (stops recording if still running)
    console.log("[PageTurner] Waiting for audio to be ready...");
    await waitForAudioReady();
    
    if (!recordedAudioBase64Ref.current) {
      setIsAnalyzing(false);
      setAnalysisError("No audio recorded for this page. Please record your reading first.");
      return; // Stay on page - don't navigate
    }

    // Attempt analysis
    let analysisSucceeded = false;
    try {
      console.log("[PageTurner] Starting last page analysis");
      analysisSucceeded = await analyzeCurrentPage();
      console.log("[PageTurner] Last page analysis complete, success:", analysisSucceeded);
      
      // Keep modal visible briefly
      await new Promise(resolve => setTimeout(resolve, 800));
    } catch (error) {
      console.error("[PageTurner] Last page analysis failed:", error);
      setIsAnalyzing(false);
      setAnalysisError(error instanceof Error ? error.message : "Analysis failed. Please try again.");
      return; // Stay on page - don't navigate
    }
    
    setIsAnalyzing(false);
    
    // Only navigate if analysis succeeded
    if (analysisSucceeded && book?.id) {
      console.log("[PageTurner] Navigating to results page for book", book.id);
      navigate(`/analysis-results/${book.id}`);
    } else if (!analysisSucceeded) {
      setAnalysisError("Analysis did not complete successfully. Please try again.");
    }
  };

  const canGoBack = currentPage > 1;
  const canGoForward = currentPage <= pages.length; // Allow going forward from last page to quiz

  // For per-page analysis, don't show results here - navigate to results page
  if (showAnalysisResults && analysisResult && narrationMode !== "reading-analysis") {
    return (
      <div className="relative w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-b from-background to-muted/30">
        <div className="max-w-2xl w-full space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-heading font-bold" data-testid="text-analysis-title">Reading Analysis Results</h2>
            <p className="text-muted-foreground">Here's how you did!</p>
          </div>

          {/* Main Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-card rounded-lg p-4 text-center shadow-sm border">
              <div className="text-4xl font-bold text-primary" data-testid="text-accuracy">
                {Math.round(analysisResult.accuracyPercentage)}%
              </div>
              <div className="text-sm text-muted-foreground">Accuracy</div>
            </div>
            <div className="bg-card rounded-lg p-4 text-center shadow-sm border">
              <div className="text-4xl font-bold text-green-600" data-testid="text-correct-words">
                {analysisResult.correctWords}
              </div>
              <div className="text-sm text-muted-foreground">Correct Words</div>
            </div>
            <div className="bg-card rounded-lg p-4 text-center shadow-sm border">
              <div className="text-4xl font-bold text-orange-500" data-testid="text-incorrect-words">
                {analysisResult.incorrectWords}
              </div>
              <div className="text-sm text-muted-foreground">Need Practice</div>
            </div>
            <div className="bg-card rounded-lg p-4 text-center shadow-sm border">
              <div className="text-4xl font-bold text-blue-600" data-testid="text-wpm">
                {Math.round(analysisResult.wpm)}
              </div>
              <div className="text-sm text-muted-foreground">Words/Min</div>
            </div>
          </div>

          {/* Feedback */}
          <div className="bg-card rounded-lg p-5 shadow-sm border">
            <h3 className="font-semibold mb-2 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              Feedback
            </h3>
            <p className="text-muted-foreground" data-testid="text-feedback">{analysisResult.feedback}</p>
          </div>

          {/* Mispronounced Words */}
          {analysisResult.mispronouncedWords && analysisResult.mispronouncedWords.length > 0 && (
            <div className="bg-card rounded-lg p-5 shadow-sm border">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                Words to Practice
              </h3>
              <div className="flex flex-wrap gap-2" data-testid="list-mispronounced-words">
                {analysisResult.mispronouncedWords.map((word, index) => (
                  <span 
                    key={index} 
                    className="px-3 py-1 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 rounded-full text-sm font-medium"
                    data-testid={`text-mispronounced-word-${index}`}
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setShowAnalysisResults(false);
                setAnalysisResult(null);
                setHasRecordedAudio(false);
                recordedAudioBase64Ref.current = "";
              }}
              data-testid="button-try-again"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
            <Button
              onClick={() => {
                setShowAnalysisResults(false);
                onPageChange(pages.length);
              }}
              data-testid="button-back-to-book"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Book
            </Button>
          </div>
        </div>
      </div>
    );
  }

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


        {/* Next Page Button - Hide on last page when in reading-analysis mode */}
        {canGoForward && !(isLastPage && narrationMode === "reading-analysis") && (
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
        (currentPageData?.images && currentPageData.images.some((img: any) => img.isDialogueBox && img.useNarration))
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

      {/* Reading Analysis Modal - Always on top when analyzing */}
      {isAnalyzing && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-[9999]">
          <div className="text-center space-y-4">
            <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
            <h3 className="text-xl font-heading font-semibold text-white">Analyzing Page {analyzingPageRef.current}</h3>
            <p className="text-muted-foreground">Processing your reading...</p>
          </div>
        </div>
      )}

      {/* Reading Analysis Controls - Only show on page 2+ */}
      {narrationMode === "reading-analysis" && currentPage > 1 && (
        <>
          <div className="fixed flex gap-2" style={{ right: '8px', bottom: '20px', zIndex: 9999 }}>
            {/* Last page controls */}
            {isLastPage ? (
              <>
                {isRecording ? (
                  <>
                    {/* While recording: show stop button */}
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
                  </>
                ) : hasRecordedAudio ? (
                  <>
                    {/* After recording stopped with audio: show re-record and analyze buttons */}
                    <Button
                      size="icon"
                      variant="outline"
                      className="rounded-full shadow-lg"
                      style={{ width: '43px', height: '43px' }}
                      disabled={isPreloadingImages || isAccessRestricted}
                      onClick={startRecording}
                      data-testid="button-rerecord"
                    >
                      <Mic className="w-5 h-5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="default"
                      className="rounded-full shadow-lg bg-green-600 hover:bg-green-700"
                      style={{ width: '43px', height: '43px' }}
                      disabled={isAccessRestricted}
                      onClick={handleAnalyzeLastPage}
                      data-testid="button-analyze-last-page"
                    >
                      <BarChart3 className="w-5 h-5" />
                    </Button>
                    <div className="absolute" style={{ right: '0px', bottom: '-40px', animation: 'bounce 2s infinite' }}>
                      <ChevronDown className="w-6 h-6 text-green-600" style={{ animation: 'bounce 1s infinite' }} />
                    </div>
                  </>
                ) : (
                  <>
                    {/* No recording yet: show start recording button */}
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
                  </>
                )}
              </>
            ) : (
              /* Standard page controls */
              <>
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
        </>
      )}

      {/* Page Content */}
      <div className="relative w-full h-full flex items-center justify-center p-4">
        {/* Analysis Modal Overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm pointer-events-none rounded-lg">
            <div className="flex flex-col items-center gap-4 text-center p-6 bg-card border rounded-xl shadow-2xl pointer-events-auto">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <div className="space-y-1">
                <h3 className="text-xl font-heading font-bold" data-testid="text-analyzing-page">
                  Analyzing Page {analyzingPageRef.current}
                </h3>
                <p className="text-muted-foreground">Processing your reading...</p>
              </div>
            </div>
          </div>
        )}

        {/* Analysis Error Overlay */}
        {analysisError && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-sm rounded-lg">
            <div className="max-w-md text-center space-y-4 p-6 bg-card border rounded-xl shadow-2xl">
              <XCircle className="w-12 h-12 text-red-500 mx-auto" />
              <h3 className="text-xl font-heading font-semibold">Analysis Error</h3>
              <p className="text-muted-foreground">{analysisError}</p>
              <Button
                onClick={() => {
                  setAnalysisError(null);
                  setShowAnalysisResults(false);
                }}
                data-testid="button-close-error"
              >
                Try Again
              </Button>
            </div>
          </div>
        )}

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
