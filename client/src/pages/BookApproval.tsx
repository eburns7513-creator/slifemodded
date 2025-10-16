import { useQuery, useMutation } from "@tanstack/react-query";
import { Book } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Check, BookOpen } from "lucide-react";
import { Link } from "wouter";

export default function BookApproval() {
  const { toast } = useToast();

  const { data: pendingBooks = [], isLoading } = useQuery<Book[]>({
    queryKey: ["/api/books/pending-approval"],
  });

  const approveMutation = useMutation({
    mutationFn: async (bookId: string) => {
      return apiRequest(`/api/books/${bookId}/approve`, {
        method: "POST",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books/pending-approval"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      toast({ title: "Book approved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to approve book", variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <h1 className="font-heading text-3xl mb-6">Book Approval</h1>
        <p className="text-muted-foreground">Loading pending books...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-heading text-3xl" data-testid="heading-book-approval">Book Approval</h1>
        <Link href="/">
          <Button variant="outline" data-testid="button-browse-books">
            <BookOpen className="w-4 h-4 mr-2" />
            Browse Books
          </Button>
        </Link>
      </div>
      
      {pendingBooks.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground" data-testid="text-no-pending-books">
              No books pending approval
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {pendingBooks.map((book) => (
            <Card key={book.id} data-testid={`card-pending-book-${book.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle data-testid={`text-book-title-${book.id}`}>{book.title}</CardTitle>
                    {book.description && (
                      <p className="text-sm text-muted-foreground mt-1" data-testid={`text-book-description-${book.id}`}>
                        {book.description}
                      </p>
                    )}
                  </div>
                  <Button
                    onClick={() => approveMutation.mutate(book.id)}
                    disabled={approveMutation.isPending}
                    data-testid={`button-approve-${book.id}`}
                  >
                    <Check className="w-4 h-4 mr-2" />
                    Approve
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {book.category && (
                    <div>
                      <span className="text-muted-foreground">Category: </span>
                      <span data-testid={`text-book-category-${book.id}`}>{book.category}</span>
                    </div>
                  )}
                  {book.tags && book.tags.length > 0 && (
                    <div>
                      <span className="text-muted-foreground">Tags: </span>
                      <span data-testid={`text-book-tags-${book.id}`}>{book.tags.join(", ")}</span>
                    </div>
                  )}
                  {book.price && (
                    <div>
                      <span className="text-muted-foreground">Price: </span>
                      <span data-testid={`text-book-price-${book.id}`}>${book.price}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-muted-foreground">Access Type: </span>
                    <span data-testid={`text-book-access-type-${book.id}`}>{book.accessType}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
