import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, ChevronLeft, ChevronRight, Upload, Search } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface DownloadedImage {
  id: string;
  pixabayId: number;
  url: string;
  tags: string;
  user: string;
  downloadedUrl: string;
  createdAt: string;
}

interface UploadedImage {
  id: string;
  userId: string;
  url: string;
  filename: string;
  uploadSource: string;
  createdAt: string;
}

interface ImageBankSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectImage: (imageUrl: string) => void;
}

const ITEMS_PER_PAGE = 12;

export function ImageBankSelector({ open, onOpenChange, onSelectImage }: ImageBankSelectorProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<"downloaded" | "uploaded">("downloaded");
  const [downloadedPage, setDownloadedPage] = useState(1);
  const [uploadedPage, setUploadedPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: downloadedImages = [], isLoading: isLoadingDownloaded } = useQuery<DownloadedImage[]>({
    queryKey: ['/api/downloaded-images'],
    enabled: open,
  });

  const { data: uploadedImages = [], isLoading: isLoadingUploaded } = useQuery<UploadedImage[]>({
    queryKey: ['/api/uploaded-images'],
    enabled: open,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('uploadSource', 'editor');
      
      const res = await fetch('/api/upload-image', {
        method: 'POST',
        body: formData,
      });
      
      if (!res.ok) throw new Error('Upload failed');
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/uploaded-images'] });
      toast({
        title: "Success",
        description: "Image uploaded successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to upload image",
        variant: "destructive",
      });
    },
  });

  // Filter images based on search query
  const filteredDownloadedImages = downloadedImages.filter(image => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      image.tags.toLowerCase().includes(query) ||
      image.user.toLowerCase().includes(query)
    );
  });

  const filteredUploadedImages = uploadedImages.filter(image => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return image.filename.toLowerCase().includes(query);
  });

  const totalDownloadedPages = Math.ceil(filteredDownloadedImages.length / ITEMS_PER_PAGE);
  const totalUploadedPages = Math.ceil(filteredUploadedImages.length / ITEMS_PER_PAGE);
  
  const paginatedDownloadedImages = filteredDownloadedImages.slice(
    (downloadedPage - 1) * ITEMS_PER_PAGE,
    downloadedPage * ITEMS_PER_PAGE
  );

  const paginatedUploadedImages = filteredUploadedImages.slice(
    (uploadedPage - 1) * ITEMS_PER_PAGE,
    uploadedPage * ITEMS_PER_PAGE
  );

  const handleSelectImage = (imageUrl: string) => {
    onSelectImage(imageUrl);
    onOpenChange(false);
    setDownloadedPage(1);
    setUploadedPage(1);
    setSearchQuery("");
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    // Reset to first page when searching
    setDownloadedPage(1);
    setUploadedPage(1);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadMutation.mutate(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isLoading = activeTab === "downloaded" ? isLoadingDownloaded : isLoadingUploaded;
  const currentPage = activeTab === "downloaded" ? downloadedPage : uploadedPage;
  const totalPages = activeTab === "downloaded" ? totalDownloadedPages : totalUploadedPages;
  const setPage = activeTab === "downloaded" ? setDownloadedPage : setUploadedPage;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Select from My Images</DialogTitle>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "downloaded" | "uploaded")}>
          <TabsList className="grid w-full grid-cols-2" data-testid="tabs-image-selector">
            <TabsTrigger value="downloaded" data-testid="tab-downloaded-images">Downloaded</TabsTrigger>
            <TabsTrigger value="uploaded" data-testid="tab-uploaded-images">Uploaded</TabsTrigger>
          </TabsList>

          <div className="mt-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder={activeTab === "downloaded" ? "Search by tags or user..." : "Search by filename..."}
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-10"
                data-testid="input-search-images"
              />
            </div>
          </div>
          
          <TabsContent value="downloaded" className="space-y-4 mt-4">
            {isLoadingDownloaded ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : paginatedDownloadedImages.length > 0 ? (
              <>
                <div className="grid grid-cols-3 md:grid-cols-4 gap-4 overflow-y-auto max-h-[50vh]">
                  {paginatedDownloadedImages.map((image) => (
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

                {totalDownloadedPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-4 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDownloadedPage(p => Math.max(1, p - 1))}
                      disabled={downloadedPage === 1}
                      data-testid="button-selector-prev-page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {downloadedPage} of {totalDownloadedPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDownloadedPage(p => Math.min(totalDownloadedPages, p + 1))}
                      disabled={downloadedPage === totalDownloadedPages}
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
          </TabsContent>

          <TabsContent value="uploaded" className="space-y-4 mt-4">
            <div className="flex justify-end">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-upload-image-selector"
              />
              <Button
                variant="default"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadMutation.isPending}
                data-testid="button-upload-image-selector"
              >
                <Upload className="w-4 h-4 mr-2" />
                {uploadMutation.isPending ? "Uploading..." : "Upload Image"}
              </Button>
            </div>

            {isLoadingUploaded ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : paginatedUploadedImages.length > 0 ? (
              <>
                <div className="grid grid-cols-3 md:grid-cols-4 gap-4 overflow-y-auto max-h-[50vh]">
                  {paginatedUploadedImages.map((image) => (
                    <Card
                      key={image.id}
                      className="p-2 cursor-pointer hover-elevate active-elevate-2 transition-all"
                      onClick={() => handleSelectImage(image.url)}
                      data-testid={`card-select-uploaded-image-${image.id}`}
                    >
                      <img
                        src={image.url}
                        alt={image.filename}
                        className="w-full h-32 object-cover rounded"
                      />
                      <div className="mt-2 space-y-1">
                        <p className="text-xs text-muted-foreground truncate">
                          {image.filename}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>

                {totalUploadedPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-4 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setUploadedPage(p => Math.max(1, p - 1))}
                      disabled={uploadedPage === 1}
                      data-testid="button-uploaded-prev-page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {uploadedPage} of {totalUploadedPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setUploadedPage(p => Math.min(totalUploadedPages, p + 1))}
                      disabled={uploadedPage === totalUploadedPages}
                      data-testid="button-uploaded-next-page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                No uploaded images yet. Click the Upload button above to add images.
              </p>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
