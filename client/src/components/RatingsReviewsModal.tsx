import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book, BookRating, BookComment } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star, MessageSquare, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

interface RatingsReviewsModalProps {
  book: Book;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RatingsReviewsModal({ book, open, onOpenChange }: RatingsReviewsModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedRating, setSelectedRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [commentText, setCommentText] = useState("");

  const { data: ratingsData } = useQuery({
    queryKey: [`/api/books/${book?.id}/ratings`],
    enabled: open && !!book?.id,
  });

  const { data: myRating } = useQuery({
    queryKey: [`/api/books/${book?.id}/my-rating`],
    enabled: open && !!user && !!book?.id,
  });

  const { data: comments = [] } = useQuery<(BookComment & { username?: string })[]>({
    queryKey: [`/api/books/${book?.id}/comments`],
    enabled: open && !!book?.id,
  });

  const submitRatingMutation = useMutation({
    mutationFn: async (rating: number) => {
      if (!book?.id) throw new Error("Book not found");
      return apiRequest("POST", `/api/books/${book.id}/ratings`, { rating });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/books/${book?.id}/ratings`] });
      queryClient.refetchQueries({ queryKey: [`/api/books/${book?.id}/ratings`], type: "all" });
      queryClient.invalidateQueries({ queryKey: [`/api/books/${book?.id}/my-rating`] });
      queryClient.refetchQueries({ queryKey: [`/api/books/${book?.id}/my-rating`], type: "all" });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Rating submitted successfully!" });
      setSelectedRating(0);
    },
    onError: () => {
      toast({ title: "Failed to submit rating", variant: "destructive" });
    },
  });

  const submitCommentMutation = useMutation({
    mutationFn: async (comment: string) => {
      if (!book?.id) throw new Error("Book not found");
      return apiRequest("POST", `/api/books/${book.id}/comments`, { comment });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/books/${book?.id}/comments`] });
      queryClient.refetchQueries({ queryKey: [`/api/books/${book?.id}/comments`], type: "all" });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Comment posted successfully!" });
      setCommentText("");
    },
    onError: () => {
      toast({ title: "Failed to post comment", variant: "destructive" });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => {
      return apiRequest("DELETE", `/api/comments/${commentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/books/${book?.id}/comments`] });
      queryClient.refetchQueries({ queryKey: [`/api/books/${book?.id}/comments`], type: "all" });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Comment deleted successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to delete comment", variant: "destructive" });
    },
  });

  const handleRatingSubmit = () => {
    if (!user) {
      toast({ title: "Please log in to rate", variant: "destructive" });
      return;
    }
    if (selectedRating > 0) {
      submitRatingMutation.mutate(selectedRating);
    }
  };

  const handleCommentSubmit = () => {
    if (!user) {
      toast({ title: "Please log in to comment", variant: "destructive" });
      return;
    }
    if (commentText.trim()) {
      submitCommentMutation.mutate(commentText);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map(n => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl">Ratings & Reviews</DialogTitle>
          <p className="text-sm text-muted-foreground">{book?.title}</p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Average Rating Display */}
          <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
            <div className="text-center">
              <div className="text-4xl font-bold">{ratingsData?.averageRating?.toFixed(1) || "0.0"}</div>
              <div className="flex items-center gap-1 mt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= Math.round(ratingsData?.averageRating || 0)
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-muted-foreground"
                    }`}
                  />
                ))}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {ratingsData?.count || 0} rating{(ratingsData?.count || 0) !== 1 ? 's' : ''}
              </div>
            </div>
          </div>

          {/* User Rating Section */}
          {user && (
            <div className="space-y-3">
              <h3 className="font-heading text-lg">Your Rating</h3>
              {myRating ? (
                <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                  <span className="text-sm">You rated this book:</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-5 h-5 ${
                          star <= myRating.rating
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-muted-foreground"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-semibold">{myRating.rating}/5</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-8 h-8 cursor-pointer transition-colors ${
                          star <= (hoverRating || selectedRating)
                            ? "fill-yellow-400 text-yellow-400"
                            : "text-muted-foreground hover:text-yellow-400"
                        }`}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setSelectedRating(star)}
                        data-testid={`star-rating-${star}`}
                      />
                    ))}
                    {selectedRating > 0 && (
                      <span className="ml-2 text-sm text-muted-foreground">
                        {selectedRating}/5
                      </span>
                    )}
                  </div>
                  <Button
                    onClick={handleRatingSubmit}
                    disabled={selectedRating === 0 || submitRatingMutation.isPending}
                    data-testid="button-submit-rating"
                  >
                    Submit Rating
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Comments Section */}
          <div className="space-y-3">
            <h3 className="font-heading text-lg flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Comments ({comments.length})
            </h3>

            {/* Add Comment */}
            {user && (
              <div className="space-y-2">
                <Textarea
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write your review..."
                  rows={3}
                  data-testid="textarea-comment"
                />
                <Button
                  onClick={handleCommentSubmit}
                  disabled={!commentText.trim() || submitCommentMutation.isPending}
                  data-testid="button-submit-comment"
                >
                  Post Comment
                </Button>
              </div>
            )}

            {/* Comments List */}
            <div className="space-y-3">
              {comments.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">
                  No comments yet. Be the first to review!
                </p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="p-4 bg-muted rounded-lg space-y-2"
                    data-testid={`comment-${comment.id}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar className="w-8 h-8">
                          <AvatarFallback className="text-xs">
                            {getInitials(comment.username || "User")}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-semibold">{comment.username || "Anonymous"}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(comment.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      {user?.id === comment.userId && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteCommentMutation.mutate(comment.id)}
                          data-testid={`button-delete-comment-${comment.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    <p className="text-sm">{comment.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
