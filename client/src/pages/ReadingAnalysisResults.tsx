import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, TrendingUp, Volume2, RotateCcw, Calendar } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { ReadingAnalysisResult } from "@shared/schema";

export default function ReadingAnalysisResults() {
  const params = useParams<{ bookId: string }>();
  const bookId = params.bookId;
  const [, navigate] = useLocation();
  const [results, setResults] = useState<ReadingAnalysisResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const data = await apiRequest("GET", `/api/reading-analysis/results/${bookId}`);
        setResults(data || []);
      } catch (error) {
        console.error("Error fetching results:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (bookId) {
      fetchResults();
    }
  }, [bookId]);

  const handleBackToBook = () => {
    navigate(`/?book=${bookId}`);
  };

  const handleTryAgain = () => {
    navigate(`/?book=${bookId}`);
  };

  if (isLoading) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-full border-4 border-primary border-t-transparent animate-spin mx-auto" />
          <p className="text-muted-foreground">Loading analysis results...</p>
        </div>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">No analysis results found</p>
          <Button onClick={handleBackToBook}>Back to Book</Button>
        </div>
      </div>
    );
  }

  const avgAccuracy = Math.round(results.reduce((sum, r) => sum + (r.accuracyPercentage || 0), 0) / results.length);
  const avgWpm = Math.round(results.reduce((sum, r) => sum + (r.wpm || 0), 0) / results.length);
  const totalMispronounced = new Set(results.flatMap(r => r.mispronouncedWords || [])).size;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 p-6">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            size="icon"
            variant="ghost"
            onClick={handleBackToBook}
            data-testid="button-back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-heading font-bold">Reading Analysis Results</h1>
            <p className="text-muted-foreground">Here's how you did!</p>
          </div>
        </div>

        {/* Overall Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="p-4 text-center">
            <div className="text-3xl font-bold text-primary">{avgAccuracy}%</div>
            <div className="text-sm text-muted-foreground mt-1">Average Accuracy</div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-3xl font-bold text-green-600">{results.reduce((sum, r) => sum + (r.correctWords || 0), 0)}</div>
            <div className="text-sm text-muted-foreground mt-1">Total Correct Words</div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-3xl font-bold text-orange-500">{totalMispronounced}</div>
            <div className="text-sm text-muted-foreground mt-1">Words to Practice</div>
          </Card>
          <Card className="p-4 text-center">
            <div className="text-3xl font-bold text-blue-600">{avgWpm}</div>
            <div className="text-sm text-muted-foreground mt-1">Avg Words/Min</div>
          </Card>
        </div>

        {/* Per-Page Cards Grid */}
        <div className="space-y-4">
          <h2 className="text-2xl font-heading font-bold">Per-Page Breakdown</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((result) => (
              <Card
                key={result.id}
                className="p-5 space-y-4 hover:shadow-md transition-shadow"
                data-testid={`card-page-${result.pageNumber}`}
              >
                {/* Page Header */}
                <div className="border-b pb-3">
                  <div className="flex justify-between items-start">
                    <h3 className="text-lg font-heading font-semibold">Page {result.pageNumber}</h3>
                    {result.analyzedAt && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        {new Date(result.analyzedAt).toLocaleDateString()} {new Date(result.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/50 p-3 rounded-md">
                    <div className="text-xs text-muted-foreground">Accuracy</div>
                    <div className="text-2xl font-bold text-primary">{result.accuracyPercentage}%</div>
                  </div>
                  <div className="bg-muted/50 p-3 rounded-md">
                    <div className="text-xs text-muted-foreground">Words/Min</div>
                    <div className="text-2xl font-bold text-blue-600">{result.wpm}</div>
                  </div>
                  <div className="bg-muted/50 p-3 rounded-md">
                    <div className="text-xs text-muted-foreground">Correct</div>
                    <div className="text-2xl font-bold text-green-600">{result.correctWords}</div>
                  </div>
                  <div className="bg-muted/50 p-3 rounded-md">
                    <div className="text-xs text-muted-foreground">Need Practice</div>
                    <div className="text-2xl font-bold text-orange-500">{result.incorrectWords}</div>
                  </div>
                  <div className="bg-muted/50 p-3 rounded-md">
                    <div className="text-xs text-muted-foreground">Total Words</div>
                    <div className="text-2xl font-bold text-purple-600">{result.totalWords}</div>
                  </div>
                </div>

                {/* Feedback */}
                {result.feedback && (
                  <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-md p-3">
                    <div className="flex gap-2">
                      <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-semibold text-blue-900 dark:text-blue-100">Feedback</div>
                        <p className="text-xs text-blue-800 dark:text-blue-200 mt-1">{result.feedback}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Words to Practice */}
                {result.mispronouncedWords && result.mispronouncedWords.length > 0 && (
                  <div className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-md p-3">
                    <div className="flex gap-2">
                      <Volume2 className="w-4 h-4 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="text-xs font-semibold text-orange-900 dark:text-orange-100">Words to Practice</div>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {result.mispronouncedWords.map((word, idx) => (
                            <span
                              key={idx}
                              className="inline-block bg-orange-100 dark:bg-orange-900 text-orange-900 dark:text-orange-100 px-2 py-1 rounded text-xs"
                              data-testid={`badge-word-${result.pageNumber}-${idx}`}
                            >
                              {word}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-center pt-4">
          <Button
            onClick={handleBackToBook}
            variant="outline"
            data-testid="button-back-to-book"
          >
            Back to Book
          </Button>
          <Button
            onClick={handleTryAgain}
            data-testid="button-new-recording"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Try Another Recording
          </Button>
        </div>
      </div>
    </div>
  );
}
