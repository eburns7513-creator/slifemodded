import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Download, Loader2, X, ChevronLeft, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface PixabayImage {
  id: number;
  pageURL: string;
  previewURL: string;
  webformatURL: string;
  largeImageURL: string;
  user: string;
  tags: string;
}

interface PixabayResponse {
  total: number;
  totalHits: number;
  hits: PixabayImage[];
}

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

const ITEMS_PER_PAGE = 20;

export function ImageBank() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [imageType, setImageType] = useState<string>("photo");
  const [activeSearch, setActiveSearch] = useState<{ q: string; type: string } | null>(null);
  const [searchPage, setSearchPage] = useState(1);
  const [downloadedPage, setDownloadedPage] = useState(1);
  const [uploadedPage, setUploadedPage] = useState(1);

  const searchUrl = activeSearch 
    ? `/api/pixabay/search?${new URLSearchParams({ 
        q: activeSearch.q, 
        image_type: activeSearch.type,
        page: searchPage.toString(),
        per_page: ITEMS_PER_PAGE.toString()
      }).toString()}`
    : null;

  const { data: searchResults, isLoading: isSearching } = useQuery<PixabayResponse>({
    queryKey: ['/api/pixabay/search', activeSearch?.q, activeSearch?.type, searchPage],
    queryFn: async () => {
      if (!searchUrl) return null;
      const res = await fetch(searchUrl);
      if (!res.ok) throw new Error('Failed to fetch search results');
      return res.json();
    },
    enabled: !!searchUrl,
  });

  const { data: downloadedImages = [], isLoading: isLoadingDownloaded } = useQuery<DownloadedImage[]>({
    queryKey: ['/api/downloaded-images'],
  });

  const { data: uploadedImages = [], isLoading: isLoadingUploaded } = useQuery<UploadedImage[]>({
    queryKey: ['/api/uploaded-images'],
  });

  const downloadMutation = useMutation({
    mutationFn: async ({ image, imageUrl, size }: { image: PixabayImage; imageUrl: string; size: string }) => {
      const fileName = `pixabay-${image.id}-${size}.jpg`;
      const res = await apiRequest("POST", "/api/pixabay/download", { 
        imageUrl, 
        fileName,
        pixabayId: image.id,
        url: imageUrl,
        tags: image.tags,
        user: image.user,
      });
      return await res.json() as { url: string; filename: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/downloaded-images'] });
      toast({
        title: "Success",
        description: "Image downloaded successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to download image",
        variant: "destructive",
      });
    },
  });

  const handleSearch = () => {
    if (!searchQuery.trim()) {
      toast({
        title: "Error",
        description: "Please enter a search term",
        variant: "destructive",
      });
      return;
    }

    setSearchPage(1);
    setActiveSearch({ q: searchQuery.trim(), type: imageType });
  };

  const handleDownload = (image: PixabayImage, size: 'small' | 'large') => {
    const alreadyDownloaded = downloadedImages.some(img => img.pixabayId === image.id);
    if (alreadyDownloaded) {
      toast({
        title: "Already Downloaded",
        description: "This image has already been downloaded",
      });
      return;
    }
    
    let imageUrl: string;
    if (size === 'small') {
      imageUrl = image.webformatURL;
    } else {
      imageUrl = image.largeImageURL;
    }
    
    downloadMutation.mutate({ image, imageUrl, size });
  };

  const handleCloseSearch = () => {
    setActiveSearch(null);
    setSearchPage(1);
    setSearchQuery("");
  };

  const totalSearchPages = searchResults ? Math.ceil(searchResults.totalHits / ITEMS_PER_PAGE) : 0;
  const totalDownloadedPages = Math.ceil(downloadedImages.length / ITEMS_PER_PAGE);
  const totalUploadedPages = Math.ceil(uploadedImages.length / ITEMS_PER_PAGE);
  
  const paginatedDownloadedImages = downloadedImages.slice(
    (downloadedPage - 1) * ITEMS_PER_PAGE,
    downloadedPage * ITEMS_PER_PAGE
  );

  const paginatedUploadedImages = uploadedImages.slice(
    (uploadedPage - 1) * ITEMS_PER_PAGE,
    uploadedPage * ITEMS_PER_PAGE
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl mb-4">My Images</h2>
        
        <div className="flex gap-3 mb-6">
          <Select value={imageType} onValueChange={setImageType}>
            <SelectTrigger className="w-40" data-testid="select-image-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="photo">Photo</SelectItem>
              <SelectItem value="illustration">Illustration</SelectItem>
              <SelectItem value="vector">Vector</SelectItem>
            </SelectContent>
          </Select>

          <Input
            placeholder="Search for images..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="flex-1"
            data-testid="input-search-images"
          />

          <Button 
            onClick={handleSearch} 
            disabled={isSearching}
            data-testid="button-search-images"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Search className="w-4 h-4 mr-2" />
            )}
            Search
          </Button>
        </div>
      </div>

      {isSearching && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {searchResults && searchResults.hits && searchResults.hits.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              Found {searchResults.totalHits} images
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCloseSearch}
              data-testid="button-close-search"
            >
              <X className="w-4 h-4 mr-2" />
              Close Search
            </Button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {searchResults.hits.map((image) => {
              const isDownloaded = downloadedImages.some(img => img.pixabayId === image.id);
              return (
                <Card key={image.id} className="p-2 space-y-2">
                  <img
                    src={image.webformatURL}
                    alt={image.tags}
                    className="w-full h-40 object-cover rounded"
                    data-testid={`img-result-${image.id}`}
                  />
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground truncate">
                      by {image.user}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {image.tags}
                    </p>
                    {isDownloaded ? (
                      <Button
                        size="sm"
                        className="w-full"
                        disabled
                        data-testid={`button-downloaded-${image.id}`}
                      >
                        <Download className="w-3 h-3 mr-2" />
                        Downloaded
                      </Button>
                    ) : (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => handleDownload(image, 'small')}
                          disabled={downloadMutation.isPending}
                          data-testid={`button-download-small-${image.id}`}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          Small
                        </Button>
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => handleDownload(image, 'large')}
                          disabled={downloadMutation.isPending}
                          data-testid={`button-download-large-${image.id}`}
                        >
                          <Download className="w-3 h-3 mr-1" />
                          Large
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {totalSearchPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-6">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearchPage(p => Math.max(1, p - 1))}
                disabled={searchPage === 1 || isSearching}
                data-testid="button-search-prev-page"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {searchPage} of {totalSearchPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearchPage(p => Math.min(totalSearchPages, p + 1))}
                disabled={searchPage === totalSearchPages || isSearching}
                data-testid="button-search-next-page"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {searchResults && searchResults.hits && searchResults.hits.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No images found. Try a different search term.</p>
        </div>
      )}

      {searchResults && !searchResults.hits && (
        <div className="text-center py-12">
          <p className="text-muted-foreground text-destructive">
            Error loading search results. Please try again.
          </p>
        </div>
      )}

      {!activeSearch && !isLoadingDownloaded && !isLoadingUploaded && downloadedImages.length === 0 && uploadedImages.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            Search for images using the search bar above
          </p>
        </div>
      )}

      <div className="border-t pt-6">
        <Tabs defaultValue="uploaded" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2" data-testid="tabs-image-list">
            <TabsTrigger value="uploaded" data-testid="tab-uploaded-images">Uploaded Images</TabsTrigger>
            <TabsTrigger value="downloaded" data-testid="tab-downloaded-images">Downloaded Images</TabsTrigger>
          </TabsList>

          <TabsContent value="uploaded" className="mt-6">
            {isLoadingUploaded ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : paginatedUploadedImages.length > 0 ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {paginatedUploadedImages.map((image) => (
                    <Card key={image.id} className="p-2 space-y-2">
                      <img
                        src={image.url}
                        alt={image.filename}
                        className="w-full h-40 object-cover rounded"
                        data-testid={`img-uploaded-${image.id}`}
                      />
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground truncate capitalize">
                          Source: {image.uploadSource}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground truncate">
                          {image.url}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>

                {totalUploadedPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6">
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
                No uploaded images yet. Upload images in your book covers, sections, or pages to see them here.
              </p>
            )}
          </TabsContent>

          <TabsContent value="downloaded" className="mt-6">
            {isLoadingDownloaded ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : paginatedDownloadedImages.length > 0 ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {paginatedDownloadedImages.map((image) => (
                    <Card key={image.id} className="p-2 space-y-2">
                      <img
                        src={image.downloadedUrl}
                        alt={image.tags}
                        className="w-full h-40 object-cover rounded"
                        data-testid={`img-downloaded-${image.pixabayId}`}
                      />
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground truncate">
                          by {image.user}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {image.tags}
                        </p>
                        <p className="text-xs font-mono text-muted-foreground truncate">
                          {image.downloadedUrl}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>

                {totalDownloadedPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-6">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDownloadedPage(p => Math.max(1, p - 1))}
                      disabled={downloadedPage === 1}
                      data-testid="button-downloaded-prev-page"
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
                      data-testid="button-downloaded-next-page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                No downloaded images yet. Search and download images to see them here.
              </p>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
