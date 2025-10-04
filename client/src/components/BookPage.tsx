import { Page, SoundButton } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Volume2 } from "lucide-react";

interface BookPageProps {
  page: Page;
  onSoundButtonClick: (soundButton: SoundButton) => void;
  className?: string;
}

export function BookPage({ page, onSoundButtonClick, className = "" }: BookPageProps) {
  return (
    <div className={`relative h-full bg-card rounded-lg shadow-inner overflow-hidden ${className}`}>
      {/* Subtle Paper Texture Overlay */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZmlsdGVyIGlkPSJub2lzZSI+PGZlVHVyYnVsZW5jZSB0eXBlPSJmcmFjdGFsTm9pc2UiIGJhc2VGcmVxdWVuY3k9IjAuOSIgbnVtT2N0YXZlcz0iNCIgLz48L2ZpbHRlcj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWx0ZXI9InVybCgjbm9pc2UpIiBvcGFjaXR5PSIwLjA1IiAvPjwvc3ZnPg==')] opacity-50" />
      
      {/* Page Content */}
      <div className="relative z-10 h-full p-8 md:p-12 flex flex-col" data-testid={`page-${page.pageNumber}`}>
        {/* Page Image */}
        {page.imageUrl && (
          <div className="flex-shrink-0 mb-6">
            <img
              src={page.imageUrl}
              alt={`Page ${page.pageNumber}`}
              className="max-w-full h-auto max-h-64 mx-auto rounded-lg shadow-md"
              data-testid={`img-page-${page.pageNumber}`}
            />
          </div>
        )}

        {/* Page Text */}
        <div className="flex-1 overflow-auto">
          <p className="font-reading text-lg md:text-xl leading-relaxed text-foreground whitespace-pre-wrap" data-testid={`text-page-content-${page.pageNumber}`}>
            {page.content}
          </p>
        </div>

        {/* Sound Buttons */}
        {page.soundButtons && page.soundButtons.length > 0 && page.soundButtons.map((soundButton, idx) => (
          <Button
            key={idx}
            size="icon"
            variant="secondary"
            onClick={() => onSoundButtonClick(soundButton)}
            className="absolute rounded-full w-12 h-12 shadow-lg"
            style={{
              left: `${soundButton.x}%`,
              top: `${soundButton.y}%`,
            }}
            data-testid={`button-sound-${page.pageNumber}-${idx}`}
          >
            <Volume2 className="w-5 h-5" />
          </Button>
        ))}

        {/* Page Number */}
        <div className="absolute bottom-4 right-4 text-sm text-muted-foreground font-reading" data-testid={`text-page-number-${page.pageNumber}`}>
          {page.pageNumber}
        </div>
      </div>
    </div>
  );
}
