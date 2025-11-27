import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, BarChart3, TrendingUp, Volume2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { ReadingAnalysisResult } from "@shared/schema";

interface PageAnalysis extends ReadingAnalysisResult {
  pageNumber: number;
  accuracyPercentage: number;
  correctWords: number;
  incorrectWords: number;
  wpm: number;
  feedback: string;
  mispronouncedWords: string[];
}

export default function ReadingAnalysisResults() {
  const [bookId] = useParams<{ bookId: string }>();
  const [, navigate] = useLocation();
  const [results, setResults] = useState<PageAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPage, setSelectedPage] = useState<PageAnalysis | null>(null);

  useEffect(() => {
    const fetchResults = async () => {
      try {
        const data = await apiRequest("GET", `/api/reading-analysis/results/${bookId}`);
        setResults(data || []);
        if (data && data.length > 0) {
          setSelectedPage(data[0]);
        }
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

  const avgAccuracy = results.length > 0 ? Math.round(results.reduce((sum, r) => sum + r.accuracyPercentage, 0) / results.length) : 0;
  const totalWpm = results.length > 0 ? Math.round(results.reduce((sum, r) => sum + r.wpm, 0) / results.length) : 0;
  const totalMispronounced = new Set(results.flatMap(r => r.mispronouncedWords || [])).size;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => navigate("/reader")}
            data-testid="button-back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-heading font-bold">Reading Analysis Results</h1>
            <p className="text-muted-foreground">Per-page breakdown of your reading performance</p>
          </div>
        </div>

        {/* Overall Stats */}
        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-sm text-muted-foreground">Average Accuracy</div>
              <div className="text-3xl font-bold text-primary">{avgAccuracy}%</div>
              <p className="text-xs text-muted-foreground mt-1">{results.length} pages analyzed</p>
            </Card>
            <Card className="p-4">
              <div className="text-sm text-muted-foreground">Average WPM</div>
              <div className="text-3xl font-bold text-primary">{totalWpm}</div>
              <p className="text-xs text-muted-foreground mt-1">words per minute</p>
            </Card>
            <Card className="p-4">
              <div className="text-sm text-muted-foreground">Words to Practice</div>
              <div className="text-3xl font-bold text-orange-500">{totalMispronounced}</div>
              <p className="text-xs text-muted-foreground mt-1">unique mispronounced words</p>
            </Card>
            <Card className="p-4">
              <div className="text-sm text-muted-foreground">Pages Completed</div>
              <div className="text-3xl font-bold text-green-600">{results.length}</div>
              <p className="text-xs text-muted-foreground mt-1">analysis sessions</p>
            </Card>
          </div>
        )}

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Page List */}
          <div className="space-y-2">
            <h2 className="font-heading font-semibold">Pages</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {results.map((result) => (
                <button
                  key={result.id}
                  onClick={() => setSelectedPage(result)}
                  className={`w-full text-left p-3 rounded-md transition-colors ${
                    selectedPage?.id === result.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/80"
                  }`}
                  data-testid={`button-page-${result.pageNumber}`}
                >
                  <div className="font-semibold">Page {result.pageNumber}</div>
                  <div className="text-sm opacity-75">{result.accuracyPercentage}% accuracy</div>
                </button>
              ))}
            </div>
          </div>

          {/* Detail View */}
          {selectedPage && (
            <div className="lg:col-span-2 space-y-4">
              <Card className="p-6 space-y-6">
                {/* Page Header */}
                <div className="border-b pb-4">
                  <h3 className="text-2xl font-heading font-bold">Page {selectedPage.pageNumber} Details</h3>
                </div>

                {/* Accuracy Meter */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">Reading Accuracy</span>
                    <span className="text-2xl font-bold text-primary">{selectedPage.accuracyPercentage}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-green-500 to-primary h-full transition-all"
                      style={{ width: `${selectedPage.accuracyPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-muted/50 p-4 rounded-md">
                    <div className="text-sm text-muted-foreground">Correct Words</div>
                    <div className="text-2xl font-bold text-green-600">{selectedPage.correctWords}</div>
                  </div>
                  <div className="bg-muted/50 p-4 rounded-md">
                    <div className="text-sm text-muted-foreground">Incorrect Words</div>
                    <div className="text-2xl font-bold text-red-500">{selectedPage.incorrectWords}</div>
                  </div>
                  <div className="bg-muted/50 p-4 rounded-md">
                    <div className="text-sm text-muted-foreground">Reading Speed</div>
                    <div className="text-2xl font-bold text-blue-600">{selectedPage.wpm} WPM</div>
                  </div>
                  <div className="bg-muted/50 p-4 rounded-md">
                    <div className="text-sm text-muted-foreground">Total Words</div>
                    <div className="text-2xl font-bold">
                      {selectedPage.correctWords + selectedPage.incorrectWords}
                    </div>
                  </div>
                </div>

                {/* Feedback */}
                <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-md p-4">
                  <div className="flex gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-blue-900 dark:text-blue-100">Tutor Feedback</div>
                      <p className="text-sm text-blue-800 dark:text-blue-200 mt-1">{selectedPage.feedback}</p>
                    </div>
                  </div>
                </div>

                {/* Words to Practice */}
                {selectedPage.mispronouncedWords && selectedPage.mispronouncedWords.length > 0 && (
                  <div className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-md p-4">
                    <div className="flex gap-2">
                      <Volume2 className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="font-semibold text-orange-900 dark:text-orange-100">Words to Practice</div>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {selectedPage.mispronouncedWords.map((word, idx) => (
                            <span
                              key={idx}
                              className="inline-block bg-orange-100 dark:bg-orange-900 text-orange-900 dark:text-orange-100 px-3 py-1 rounded-full text-sm"
                              data-testid={`badge-word-${idx}`}
                            >
                              {word}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4 border-t">
                  <Button
                    onClick={() => navigate("/reader")}
                    variant="outline"
                    data-testid="button-back-to-book"
                  >
                    Back to Book
                  </Button>
                  <Button
                    onClick={() => window.location.reload()}
                    data-testid="button-new-recording"
                  >
                    Try Another Recording
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
