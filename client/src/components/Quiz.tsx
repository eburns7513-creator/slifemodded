import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle, XCircle, ChevronRight, ChevronLeft, RotateCcw, Trophy } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

interface QuizData {
  questions: QuizQuestion[];
}

interface QuizResult {
  score: number;
  totalQuestions: number;
  createdAt: Date;
  pointsEarned?: number;
}

export interface TranslatedStrings {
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
}

interface QuizProps {
  quizData: QuizData | null;
  bookId: string;
  previousResult?: QuizResult | null;
  canRetake?: boolean;
  hoursUntilRetake?: number;
  targetLanguage?: string | null;
  translatedStrings?: TranslatedStrings;
  pointsEarned?: number;
  onRegenerate: () => void;
  onGoBack: () => void;
  onReturnToBeginning: () => void;
}

export function Quiz({ quizData, bookId, previousResult, canRetake = true, hoursUntilRetake = 0, targetLanguage = null, translatedStrings, pointsEarned = 0, onRegenerate, onGoBack, onReturnToBeginning }: QuizProps) {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Map<number, number>>(new Map());
  const [showExplanation, setShowExplanation] = useState(false);
  const [savedScore, setSavedScore] = useState<{score: number; isNewHighScore: boolean} | null>(null);
  const { toast } = useToast();
  
  // Use provided translatedStrings or defaults
  const strings = translatedStrings || {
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
  };
  
  // If no quiz data and there's a previous result, show the previous result screen
  if (!quizData && previousResult) {
    const percentage = Math.round((previousResult.score / previousResult.totalQuestions) * 100);
    
    return (
      <div className="relative flex items-center justify-center min-h-screen p-4">
        {/* Navigation Buttons */}
        <div className="fixed top-1/2 -translate-y-1/2 z-40 flex gap-2" style={{ right: '12px' }}>
          <button
            onClick={onGoBack}
            className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
            style={{
              width: '41px',
              height: '41px',
              backgroundColor: 'hsl(42 15% 98%)',
              borderColor: 'hsl(42 15% 90%)'
            }}
            data-testid="button-previous-page"
          >
            <ChevronLeft className="w-6 h-6 mx-auto" />
          </button>

          <button
            onClick={onReturnToBeginning}
            className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
            style={{
              width: '41px',
              height: '41px',
              backgroundColor: 'hsl(42 15% 98%)',
              borderColor: 'hsl(42 15% 90%)'
            }}
            data-testid="button-restart"
          >
            <RotateCcw className="w-6 h-6 mx-auto" />
          </button>
        </div>

        <Card className="w-full max-w-2xl p-8 text-center">
          <Trophy className="w-16 h-16 mx-auto mb-4 text-yellow-500" />
          <h2 className="text-3xl font-bold mb-4">{strings.quizAlreadyTaken}</h2>
          <p className="text-lg mb-6">
            {strings.completedWithScore}{" "}
            <span className="font-bold text-primary">
              {previousResult.score}/{previousResult.totalQuestions}
            </span>{" "}
            ({percentage}%)
          </p>

          {canRetake ? (
            <Button
              onClick={onRegenerate}
              size="lg"
              className="mt-4"
              data-testid="button-regenerate-quiz"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              {strings.tryAgainBeatScore}
            </Button>
          ) : (
            <div className="mt-4">
              <p className="text-muted-foreground mb-4">
                {strings.retakeIn} <span className="font-bold">{hoursUntilRetake} {hoursUntilRetake !== 1 ? strings.hours : strings.hour}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {strings.retakeLimited}
              </p>
            </div>
          )}
        </Card>
      </div>
    );
  }
  
  if (!quizData) {
    return null;
  }

  const currentQuestion = quizData.questions[currentQuestionIndex];
  const selectedAnswer = selectedAnswers.get(currentQuestionIndex);
  const isAnswered = selectedAnswer !== undefined;
  const isLastQuestion = currentQuestionIndex === quizData.questions.length - 1;
  const isQuizComplete = selectedAnswers.size === quizData.questions.length;

  const handleAnswerSelect = (optionIndex: number) => {
    if (isAnswered) return;
    
    const newAnswers = new Map(selectedAnswers);
    newAnswers.set(currentQuestionIndex, optionIndex);
    setSelectedAnswers(newAnswers);
    setShowExplanation(true);
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < quizData.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setShowExplanation(selectedAnswers.has(currentQuestionIndex + 1));
    }
  };

  const calculateScore = () => {
    let correct = 0;
    quizData.questions.forEach((question, index) => {
      const answer = selectedAnswers.get(index);
      if (answer === question.correctAnswerIndex) {
        correct++;
      }
    });
    return correct;
  };

  const getAnswerLabel = (index: number) => {
    return String.fromCharCode(65 + index);
  };

  const getOptionClassName = (optionIndex: number) => {
    if (!isAnswered) {
      return "hover:border-primary/50 hover:bg-primary/5";
    }
    
    const isCorrect = optionIndex === currentQuestion.correctAnswerIndex;
    const isSelected = optionIndex === selectedAnswer;
    
    if (isSelected && isCorrect) {
      return "bg-green-500/20 border-green-500 text-green-900 dark:text-green-100";
    } else if (isSelected && !isCorrect) {
      return "bg-red-500/20 border-red-500 text-red-900 dark:text-red-100";
    } else if (isCorrect) {
      return "bg-green-500/20 border-green-500 text-green-900 dark:text-green-100";
    }
    
    return "opacity-50";
  };

  // Save quiz result when quiz is completed
  useEffect(() => {
    if (isQuizComplete && !savedScore) {
      const score = calculateScore();
      const totalQuestions = quizData.questions.length;
      
      fetch(`/api/books/${bookId}/quiz-result`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ score, totalQuestions }),
        credentials: 'include'
      })
        .then(res => res.json())
        .then((data: {result: QuizResult; isNewHighScore: boolean; pointsEarned: number}) => {
          setSavedScore({ score, isNewHighScore: data.isNewHighScore });
          if (data.isNewHighScore) {
            toast({
              title: strings.newHighScore,
              description: `${strings.youScored} ${score}/${totalQuestions}!`,
            });
          }
        })
        .catch((error) => {
          console.error('Failed to save quiz result:', error);
        });
    }
  }, [isQuizComplete, savedScore, quizData.questions.length, bookId, toast]);

  if (isQuizComplete && currentQuestionIndex === quizData.questions.length - 1 && isAnswered) {
    const score = calculateScore();
    const percentage = Math.round((score / quizData.questions.length) * 100);
    
    return (
      <div className="relative flex items-center justify-center min-h-screen p-4">
        {/* Navigation Buttons */}
        <div className="fixed top-1/2 -translate-y-1/2 z-40 flex gap-2" style={{ right: '12px' }}>
          {/* Previous Page Button */}
          <button
            onClick={onGoBack}
            className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
            style={{
              width: '41px',
              height: '41px',
              backgroundColor: 'hsl(42 15% 98%)',
              borderColor: 'hsl(42 15% 90%)'
            }}
            data-testid="button-previous-page"
          >
            <ChevronLeft className="w-6 h-6 mx-auto" />
          </button>

          {/* Restart Button */}
          <button
            onClick={onReturnToBeginning}
            className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
            style={{
              width: '41px',
              height: '41px',
              backgroundColor: 'hsl(217 91% 60%)',
              borderColor: 'hsl(217 91% 50%)',
              color: 'white'
            }}
            data-testid="button-restart-book"
          >
            <RotateCcw className="w-6 h-6 mx-auto" />
          </button>
        </div>

        <Card className="max-w-2xl w-full p-8 space-y-6">
          <div className="text-center space-y-4">
            <h2 className="text-3xl font-heading font-bold" data-testid="text-quiz-complete">
              {strings.quizComplete}
            </h2>
            
            <div className="space-y-2">
              <div className="text-5xl font-bold text-primary" data-testid="text-quiz-score">
                {score}/{quizData.questions.length}
              </div>
              <p className="text-xl text-muted-foreground">
                {percentage}% {strings.correct}
              </p>
              {pointsEarned > 0 && (
                <p className="text-lg font-semibold text-yellow-600 dark:text-yellow-400" data-testid="text-points-earned">
                  +{pointsEarned} points earned!
                </p>
              )}
            </div>

            <div className="pt-4">
              {percentage >= 80 ? (
                <div className="space-y-2">
                  <CheckCircle className="w-16 h-16 mx-auto text-green-500" />
                  <p className="text-lg font-semibold text-green-700 dark:text-green-400">
                    {strings.excellentWork}
                  </p>
                </div>
              ) : percentage >= 60 ? (
                <div className="space-y-2">
                  <p className="text-lg font-semibold text-blue-700 dark:text-blue-400">
                    {strings.goodJob}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-lg font-semibold text-orange-700 dark:text-orange-400">
                    {strings.keepPracticing}
                  </p>
                </div>
              )}
            </div>

            <Button
              onClick={onRegenerate}
              size="lg"
              className="mt-6"
              data-testid="button-regenerate-quiz"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              {strings.tryAgain}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center min-h-screen p-4">
      {/* Navigation Buttons */}
      <div className="fixed right-4 top-1/2 -translate-y-1/2 z-40 flex gap-2">
        {/* Previous Page Button */}
        <button
          onClick={onGoBack}
          className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
          style={{
            width: '48px',
            height: '48px',
            backgroundColor: 'hsl(42 15% 98%)',
            borderColor: 'hsl(42 15% 90%)'
          }}
          data-testid="button-previous-page"
        >
          <ChevronLeft className="w-6 h-6 mx-auto" />
        </button>

        {/* Restart Button */}
        <button
          onClick={onReturnToBeginning}
          className="rounded-lg backdrop-blur-sm border-2 shadow-lg transition-transform hover:scale-110 active:scale-95"
          style={{
            width: '48px',
            height: '48px',
            backgroundColor: 'hsl(217 91% 60%)',
            borderColor: 'hsl(217 91% 50%)',
            color: 'white'
          }}
          data-testid="button-restart-book"
        >
          <RotateCcw className="w-6 h-6 mx-auto" />
        </button>
      </div>

      <Card className="max-w-2xl w-full p-8 space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground" data-testid="text-question-number">
              {strings.question} {currentQuestionIndex + 1} {strings.of} {quizData.questions.length}
            </span>
            <span className="text-sm font-semibold" data-testid="text-current-score">
              {strings.score}: {calculateScore()}/{selectedAnswers.size}
            </span>
          </div>

          <div className="quiz-question">
            <h3 className="text-2xl font-heading font-semibold line-clamp-2" data-testid="text-question">
              {currentQuestion.question}
            </h3>
          </div>
        </div>

        <div className="space-y-3">
          {currentQuestion.options.map((option, index) => (
            <div
              key={index}
              className={`quiz-option rounded-lg cursor-pointer border-2 bg-card overflow-hidden ${getOptionClassName(index)}`}
              onClick={() => handleAnswerSelect(index)}
              data-testid={`option-${getAnswerLabel(index).toLowerCase()}`}
            >
              <div className="flex-shrink-0 w-10 h-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-sm">
                {getAnswerLabel(index)}
              </div>
              <div className="flex-1 flex items-center justify-between gap-2 overflow-hidden min-w-0">
                <p className="text-sm line-clamp-2 flex-1 overflow-hidden">{option}</p>
                <div className="flex-shrink-0 w-5">
                  {isAnswered && index === currentQuestion.correctAnswerIndex && (
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  )}
                  {isAnswered && index === selectedAnswer && index !== currentQuestion.correctAnswerIndex && (
                    <XCircle className="w-5 h-5 text-red-600" />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {showExplanation && isAnswered && (
          <Card className="p-4 bg-muted/50 border-primary/20">
            <p className="text-sm font-semibold mb-2">{strings.explanation}</p>
            <p className="text-sm text-muted-foreground" data-testid="text-explanation">
              {currentQuestion.explanation}
            </p>
          </Card>
        )}

        {isAnswered && !isLastQuestion && (
          <Button
            onClick={handleNextQuestion}
            size="lg"
            className="w-full"
            data-testid="button-next-question"
          >
            {strings.nextQuestion}
            <ChevronRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </Card>
    </div>
  );
}
