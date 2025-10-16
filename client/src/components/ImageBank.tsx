import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Download, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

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
  id: number;
  url: string;
  tags: string;
  user: string;
  downloadedUrl: string;
}

export function ImageBank() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [imageType, setImageType] = useState<string>("photo");
  const [activeSearch, setActiveSearch] = useState<{ q: string; type: string } | null>(null);
  const [downloadedImages, setDownloadedImages] = useState<DownloadedImage[]>([]);

  const searchUrl = activeSearch 
    ? `/api/pixabay/search?${new URLSearchParams({ q: activeSearch.q, image_type: activeSearch.type }).toString()}`
    : null;

  const { data: searchResults, isLoading: isSearching } = useQuery<PixabayResponse>({
    queryKey: [searchUrl],
    enabled: !!searchUrl,
  });

  const downloadMutation = useMutation({
    mutationFn: async ({ image }: { image: PixabayImage }) => {
      const fileName = `pixabay-${image.id}.jpg`;
      const res = await apiRequest("POST", "/api/pixabay/download", { 
        imageUrl: image.largeImageURL, 
        fileName 
      });
      return await res.json() as { url: string; filename: string };
    },
    onSuccess: (data, variables) => {
      const { image } = variables;
      setDownloadedImages(prev => [
        ...prev,
        {
          id: image.id,
          url: image.webformatURL,
          tags: image.tags,
          user: image.user,
          downloadedUrl: data.url,
        }
      ]);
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

    setActiveSearch({ q: searchQuery.trim(), type: imageType });
  };

  const handleDownload = (image: PixabayImage) => {
    downloadMutation.mutate({ image });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-xl mb-4">Image Bank</h2>
        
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
          <p className="text-sm text-muted-foreground mb-4">
            Found {searchResults.totalHits} images
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {searchResults.hits.map((image) => (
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
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => handleDownload(image)}
                    disabled={downloadMutation.isPending}
                    data-testid={`button-download-${image.id}`}
                  >
                    <Download className="w-3 h-3 mr-2" />
                    Download
                  </Button>
                </div>
              </Card>
            ))}
          </div>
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

      {!activeSearch && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">
            Search for images using the search bar above
          </p>
        </div>
      )}

      {downloadedImages.length > 0 && (
        <div className="border-t pt-6">
          <h3 className="font-heading text-lg mb-4">Downloaded Images</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {downloadedImages.map((image) => (
              <Card key={image.id} className="p-2 space-y-2">
                <img
                  src={image.downloadedUrl}
                  alt={image.tags}
                  className="w-full h-40 object-cover rounded"
                  data-testid={`img-downloaded-${image.id}`}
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
        </div>
      )}
    </div>
  );
}
