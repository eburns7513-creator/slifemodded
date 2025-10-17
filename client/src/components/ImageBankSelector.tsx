import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";

interface DownloadedImage {
  id: string;
  pixabayId: number;
  url: string;
  tags: string;
  user: string;
  downloadedUrl: string;
  createdAt: string;
}

interface ImageBankSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectImage: (imageUrl: string) => void;
}

const ITEMS_PER_PAGE = 12;

export function ImageBankSelector({ open, onOpenChange, onSelectImage }: ImageBankSelectorProps) {
  const [page, setPage] = useState(1);

  const { data: downloadedImages = [], isLoading } = useQuery<DownloadedImage[]>({
    queryKey: ['/api/downloaded-images'],
    enabled: open,
  });

  const totalPages = Math.ceil(downloadedImages.length / ITEMS_PER_PAGE);
  
  const paginatedImages = downloadedImages.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  const handleSelectImage = (imageUrl: string) => {
    onSelectImage(imageUrl);
    onOpenChange(false);
    setPage(1);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Select from My Images</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : paginatedImages.length > 0 ? (
            <>
              <div className="grid grid-cols-3 md:grid-cols-4 gap-4 overflow-y-auto max-h-[50vh]">
                {paginatedImages.map((image) => (
                  <Card
                    key={image.id}
                    className="p-2 cursor-pointer hover-elevate active-elevate-2 transition-all"
                    onClick={() => handleSelectImage(image.downloadedUrl)}
                    data-testid={`card-select-image-${image.pixabayId}`}
                  >
                    <img
                      src={image.downloadedUrl}
                      alt={image.tags}
                      className="w-full h-32 object-cover rounded"
                    />
                    <div className="mt-2 space-y-1">
                      <p className="text-xs text-muted-foreground truncate">
                        by {image.user}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {image.tags}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-4 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    data-testid="button-selector-prev-page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    data-testid="button-selector-next-page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              No downloaded images yet. Go to the Image Bank tab to download images.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
