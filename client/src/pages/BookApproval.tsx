import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Check, X, BookOpen } from "lucide-react";
import { Link } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

const languageMap: Record<string, { name: string; flag: string }> = {
  en: { name: "English", flag: "🇬🇧" },
  es: { name: "Spanish", flag: "🇪🇸" },
  fr: { name: "French", flag: "🇫🇷" },
  de: { name: "German", flag: "🇩🇪" },
  it: { name: "Italian", flag: "🇮🇹" },
  pt: { name: "Portuguese", flag: "🇵🇹" },
  ru: { name: "Russian", flag: "🇷🇺" },
  ja: { name: "Japanese", flag: "🇯🇵" },
  zh: { name: "Chinese", flag: "🇨🇳" },
  ko: { name: "Korean", flag: "🇰🇷" },
  ar: { name: "Arabic", flag: "🇸🇦" },
  hi: { name: "Hindi", flag: "🇮🇳" },
  nl: { name: "Dutch", flag: "🇳🇱" },
  pl: { name: "Polish", flag: "🇵🇱" },
  tr: { name: "Turkish", flag: "🇹🇷" },
  sv: { name: "Swedish", flag: "🇸🇪" },
  no: { name: "Norwegian", flag: "🇳🇴" },
  da: { name: "Danish", flag: "🇩🇰" },
  fi: { name: "Finnish", flag: "🇫🇮" },
  he: { name: "Hebrew", flag: "🇮🇱" },
  th: { name: "Thai", flag: "🇹🇭" },
  vi: { name: "Vietnamese", flag: "🇻🇳" },
  id: { name: "Indonesian", flag: "🇮🇩" },
  ms: { name: "Malay", flag: "🇲🇾" },
  tl: { name: "Filipino", flag: "🇵🇭" },
  uk: { name: "Ukrainian", flag: "🇺🇦" },
  cs: { name: "Czech", flag: "🇨🇿" },
  hu: { name: "Hungarian", flag: "🇭🇺" },
  ro: { name: "Romanian", flag: "🇷🇴" },
  el: { name: "Greek", flag: "🇬🇷" },
};

const getLanguageDisplay = (languageCode?: string) => {
  if (!languageCode) return { name: "English", flag: "🇬🇧" };
  const lang = languageMap[languageCode.toLowerCase()];
  return lang || { name: languageCode.toUpperCase(), flag: "🌐" };
};

export default function BookApproval() {
  const { toast } = useToast();
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const { data: pendingBooks = [], isLoading } = useQuery<Book[]>({
    queryKey: ["/api/books/pending-approval"],
  });

  const approveMutation = useMutation({
    mutationFn: async (bookId: string) => {
      return apiRequest("POST", `/api/books/${bookId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books/pending-approval"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
      toast({ title: "Book approved successfully" });
    },
    onError: () => {
      toast({ title: "Failed to approve book", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ bookId, rejectionReason }: { bookId: string; rejectionReason: string }) => {
      return apiRequest("POST", `/api/books/${bookId}/reject`, { rejectionReason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books/pending-approval"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications/unread-count"] });
      toast({ title: "Book rejected successfully" });
      setRejectDialogOpen(false);
      setSelectedBookId(null);
      setRejectionReason("");
    },
    onError: () => {
      toast({ title: "Failed to reject book", variant: "destructive" });
    },
  });

  const handleRejectClick = (bookId: string) => {
    setSelectedBookId(bookId);
    setRejectDialogOpen(true);
  };

  const handleRejectConfirm = () => {
    if (!selectedBookId || !rejectionReason.trim()) {
      toast({ title: "Please provide a rejection reason", variant: "destructive" });
      return;
    }
    rejectMutation.mutate({ bookId: selectedBookId, rejectionReason });
  };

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
          <Button variant="outline" data-testid="button-back-home">
            Back to Home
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
                  <div className="flex gap-2">
                    <Link href={`/?bookId=${book.id}`}>
                      <Button
                        className="bg-green-600 hover:bg-green-700 text-white"
                        data-testid={`button-open-book-${book.id}`}
                      >
                        <BookOpen className="w-4 h-4 mr-2" />
                        Open Book
                      </Button>
                    </Link>
                    <Button
                      onClick={() => approveMutation.mutate(book.id)}
                      disabled={approveMutation.isPending || rejectMutation.isPending}
                      data-testid={`button-approve-${book.id}`}
                    >
                      <Check className="w-4 h-4 mr-2" />
                      Approve
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => handleRejectClick(book.id)}
                      disabled={approveMutation.isPending || rejectMutation.isPending}
                      data-testid={`button-reject-${book.id}`}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Reject
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex gap-6">
                    <div>
                      <span className="text-muted-foreground">Language: </span>
                      <span data-testid={`text-book-language-${book.id}`}>
                        {getLanguageDisplay(book.bookLanguage).name}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Access Type: </span>
                      <span data-testid={`text-book-access-type-${book.id}`}>{book.accessType}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {book.category && (
                      <div>
                        <span className="text-muted-foreground">Category: </span>
                        <span data-testid={`text-book-category-${book.id}`}>{book.category}</span>
                      </div>
                    )}
                    {book.maxPages && (
                      <div>
                        <span className="text-muted-foreground">Pages: </span>
                        <span data-testid={`text-book-pages-${book.id}`}>{book.maxPages}</span>
                      </div>
                    )}
                    {book.tags && book.tags.length > 0 && (
                      <div className="col-span-2">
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
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent data-testid="dialog-reject-book">
          <DialogHeader>
            <DialogTitle>Reject Book</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting this book. This will be sent to the author.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="rejection-reason">Rejection Reason</Label>
              <Textarea
                id="rejection-reason"
                placeholder="Enter the reason for rejection..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="mt-2"
                rows={4}
                data-testid="textarea-rejection-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setRejectionReason("");
              }}
              data-testid="button-cancel-reject"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRejectConfirm}
              disabled={rejectMutation.isPending || !rejectionReason.trim()}
              data-testid="button-confirm-reject"
            >
              {rejectMutation.isPending ? "Rejecting..." : "Reject Book"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
