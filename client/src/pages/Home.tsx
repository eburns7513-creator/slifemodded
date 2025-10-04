import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Book, Page, SoundButton } from "@shared/schema";
import { BookCover } from "@/components/BookCover";
import { PageTurner } from "@/components/PageTurner";
import { TableOfContents } from "@/components/TableOfContents";
import { Button } from "@/components/ui/button";
import { Settings } from "lucide-react";
import { useLocation } from "wouter";

export default function Home() {
  const [, setLocation] = useLocation();
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isReading, setIsReading] = useState(false);
  const [showTOC, setShowTOC] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioIndexRef = useRef(0);

  const { data: books = [], isLoading: booksLoading } = useQuery<Book[]>({
    queryKey: ["/api/books"],
  });

  const { data: pages = [], isLoading: pagesLoading } = useQuery<Page[]>({
    queryKey: ["/api/books", selectedBook?.id, "pages"],
    queryFn: async () => {
      if (!selectedBook) return [];
      const res = await fetch(`/api/books/${selectedBook.id}/pages`);
      return res.json();
    },
    enabled: !!selectedBook,
  });

  // Load reading progress from localStorage
  useEffect(() => {
    if (selectedBook) {
      const savedProgress = localStorage.getItem(`book-progress-${selectedBook.id}`);
      if (savedProgress) {
        setCurrentPage(parseInt(savedProgress));
      } else {
        setCurrentPage(1);
      }
    }
  }, [selectedBook]);

  // Save reading progress to localStorage
  useEffect(() => {
    if (selectedBook && currentPage) {
      localStorage.setItem(`book-progress-${selectedBook.id}`, currentPage.toString());
    }
  }, [selectedBook, currentPage]);

  const handleOpenBook = (book: Book) => {
    setSelectedBook(book);
    setIsReading(true);
  };

  const handleSelectFromTOC = (book: Book, startPage: number) => {
    setSelectedBook(book);
    setCurrentPage(startPage);
    setIsReading(true);
  };

  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
    setIsPlayingAudio(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  };

  const playNextAudioSegment = (segments: any[], index: number) => {
    if (index >= segments.length) {
      setIsPlayingAudio(false);
      currentAudioIndexRef.current = 0;
      if (audioRef.current) {
        audioRef.current = null;
      }
      return;
    }

    const segment = segments[index];
    
    // Find the character's voice file URL
    let voiceUrl = segment.voiceFileUrl;
    if (segment.characterId && !voiceUrl) {
      // Get character voice from the segment's character ID
      // This would be populated when creating audio segments with character assignments
      voiceUrl = segment.voiceFileUrl;
    }

    if (voiceUrl) {
      const audio = new Audio(voiceUrl);
      audioRef.current = audio;

      audio.onended = () => {
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(segments, index + 1);
      };

      audio.onerror = (e) => {
        console.error("Audio playback error:", e);
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(segments, index + 1);
      };

      audio.play().catch((err) => {
        console.error("Audio play failed:", err);
        currentAudioIndexRef.current = index + 1;
        playNextAudioSegment(segments, index + 1);
      });
    } else {
      // No audio for this segment, skip to next
      currentAudioIndexRef.current = index + 1;
      playNextAudioSegment(segments, index + 1);
    }
  };

  const handleReadPage = () => {
    const currentPageData = pages.find((p) => p.pageNumber === currentPage);
    if (currentPageData?.audioSegments && currentPageData.audioSegments.length > 0) {
      if (isPlayingAudio) {
        setIsPlayingAudio(false);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current = null;
        }
        currentAudioIndexRef.current = 0;
      } else {
        setIsPlayingAudio(true);
        currentAudioIndexRef.current = 0;
        playNextAudioSegment(currentPageData.audioSegments, 0);
      }
    }
  };

  const { data: soundEffects = [] } = useQuery<any[]>({
    queryKey: ["/api/sound-effects"],
  });

  const handleSoundButtonClick = (soundButton: SoundButton) => {
    // Find the sound effect by ID and play its URL
    const soundEffect = soundEffects.find(se => se.id === soundButton.soundEffectId);
    if (soundEffect?.fileUrl) {
      const audio = new Audio(soundEffect.fileUrl);
      audio.play().catch(console.error);
    }
  };

  // Default to first book if available
  useEffect(() => {
    if (books.length > 0 && !selectedBook) {
      setSelectedBook(books[0]);
    }
  }, [books, selectedBook]);

  if (booksLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-100 to-orange-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
          <p className="font-heading text-lg text-muted-foreground">Loading storybook...</p>
        </div>
      </div>
    );
  }

  if (!selectedBook) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-100 to-orange-50">
        <div className="text-center p-8">
          <h1 className="font-heading text-4xl mb-4">Welcome to Storybook</h1>
          <p className="text-muted-foreground mb-6">No books available yet</p>
          <Button onClick={() => setLocation("/manage")} data-testid="button-go-to-management">
            <Settings className="w-5 h-5 mr-2" />
            Go to Management
          </Button>
        </div>
      </div>
    );
  }

  if (!isReading) {
    return (
      <>
        <BookCover book={selectedBook} onOpen={() => setIsReading(true)} />
        <Button
          size="icon"
          variant="ghost"
          onClick={() => setLocation("/manage")}
          className="fixed top-4 right-4 z-40 rounded-full w-12 h-12"
          data-testid="button-to-management"
        >
          <Settings className="w-5 h-5" />
        </Button>
      </>
    );
  }

  if (pagesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
          <p className="font-heading text-lg text-muted-foreground">Loading pages...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageTurner
        pages={pages}
        currentPage={currentPage}
        onPageChange={handlePageChange}
        onReadPage={handleReadPage}
        isPlayingAudio={isPlayingAudio}
        onOpenTOC={() => setShowTOC(true)}
        onSoundButtonClick={handleSoundButtonClick}
      />

      <TableOfContents
        open={showTOC}
        onClose={() => setShowTOC(false)}
        books={books}
        pages={pages}
        onSelectBook={handleSelectFromTOC}
        currentBookId={selectedBook.id}
      />

      <Button
        size="icon"
        variant="ghost"
        onClick={() => setLocation("/manage")}
        className="fixed top-4 right-4 z-40 rounded-full w-12 h-12"
        data-testid="button-to-management-reading"
      >
        <Settings className="w-5 h-5" />
      </Button>
    </>
  );
}
