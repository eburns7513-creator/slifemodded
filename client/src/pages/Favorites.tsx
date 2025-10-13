import { useQuery, useMutation } from "@tanstack/react-query";
import { TopBar } from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { Heart, BookOpen, Star, MessageSquare, X } from "lucide-react";
import type { Book, Favorite } from "@/../../shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";

export default function Favorites() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [bookRatings, setBookRatings] = useState<Record<string, { averageRating: number; count: number }>>({});
  const [bookCommentCounts, setBookCommentCounts] = useState<Record<string, number>>({});

  const { data: favorites, isLoading } = useQuery<(Favorite & { book?: Book })[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user,
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (bookId: string) => {
      await apiRequest("DELETE", `/api/favorites/${bookId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
      toast({
        title: "Removed from favorites",
        description: "Book removed from your favorites",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove from favorites",
        variant: "destructive",
      });
    },
  });

  // Fetch ratings and comments for books
  useEffect(() => {
    if (favorites && favorites.length > 0) {
      favorites.forEach(async (favorite) => {
        if (!favorite.book) return;
        try {
          const ratingsRes = await fetch(`/api/books/${favorite.book.id}/ratings`);
          if (ratingsRes.ok) {
            const ratingsData = await ratingsRes.json();
            setBookRatings(prev => ({
              ...prev,
              [favorite.book!.id]: { averageRating: ratingsData.averageRating, count: ratingsData.count }
            }));
          }

          const commentsRes = await fetch(`/api/books/${favorite.book.id}/comments`);
          if (commentsRes.ok) {
            const commentsData = await commentsRes.json();
            setBookCommentCounts(prev => ({ ...prev, [favorite.book!.id]: commentsData.length }));
          }
        } catch (error) {
          console.error("Error fetching book stats:", error);
        }
      });
    }
  }, [favorites]);

  const handleOpenBook = (book: Book) => {
    setLocation(`/?book=${book.id}`);
  };

  const handleRemoveFavorite = (e: React.MouseEvent, bookId: string) => {
    e.stopPropagation();
    removeFavoriteMutation.mutate(bookId);
  };

  if (!user) {
    setLocation("/login");
    return null;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">Loading your favorites...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopBar />
      
      <div className="flex-1 p-6 max-w-7xl mx-auto w-full">
        <div className="flex justify-between items-center mb-6">
          <h1 className="font-heading text-3xl font-bold" data-testid="text-favorites-title">
            My Favorites
          </h1>
          <Button 
            variant="outline" 
            onClick={() => setLocation("/")}
            data-testid="button-back-home"
          >
            Back to Home
          </Button>
        </div>

        {!favorites || favorites.length === 0 ? (
          <Card className="p-8 text-center">
            <Heart className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h2 className="font-heading text-xl font-semibold mb-2" data-testid="text-no-favorites">
              No favorites yet
            </h2>
            <p className="text-muted-foreground mb-6">
              Start adding books to your favorites collection!
            </p>
            <Button onClick={() => setLocation("/")} data-testid="button-browse">
              Browse Books
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {favorites.map((favorite) => {
              if (!favorite.book) return null;
              const book = favorite.book;
              
              return (
                <div
                  key={favorite.id}
                  onClick={() => handleOpenBook(book)}
                  className="group cursor-pointer hover-elevate active-elevate-2 rounded-2xl overflow-hidden shadow-lg transition-all duration-300 relative"
                  data-testid={`card-favorite-${book.id}`}
                >
                  <Button
                    size="icon"
                    variant="ghost"
                    className="absolute top-2 right-2 z-10 bg-background/80 backdrop-blur-sm"
                    onClick={(e) => handleRemoveFavorite(e, book.id)}
                    data-testid={`button-remove-favorite-${book.id}`}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                  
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

                    <div className="absolute bottom-0 left-0 right-0 p-3 bg-background/90 backdrop-blur-sm">
                      <div className="w-full">
                        <h3 className="font-heading text-sm mb-1 line-clamp-2" data-testid={`text-book-title-${book.id}`}>
                          {book.title}
                        </h3>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1" data-testid={`rating-${book.id}`}>
                            <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                            <span>{bookRatings[book.id]?.averageRating?.toFixed(1) || "0.0"}</span>
                          </div>
                          <div className="flex items-center gap-1" data-testid={`comments-${book.id}`}>
                            <MessageSquare className="w-3 h-3" />
                            <span>{bookCommentCounts[book.id] || 0}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
