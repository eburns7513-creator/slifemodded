import { Book } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { BookOpen } from "lucide-react";

interface BookCoverProps {
  book: Book;
  onOpen: () => void;
}

export function BookCover({ book, onOpen }: BookCoverProps) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-amber-100 to-orange-50 p-4">
      <div className="relative max-w-xl w-full">
        {/* Book Cover Container */}
        <div className="relative group">
          {/* Hard Cover with Texture */}
          <div className="relative aspect-[23/24] bg-gradient-to-br from-amber-800 to-amber-900 rounded-lg shadow-2xl overflow-hidden border-4 border-amber-950/20">
            {/* Cover Image */}
            {book.coverImageUrl ? (
              <img
                src={book.coverImageUrl}
                alt={book.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-12">
                <h1 className="font-heading text-4xl md:text-5xl text-amber-50 text-center drop-shadow-lg">
                  {book.title}
                </h1>
              </div>
            )}

            {/* Embossed Title Overlay (if image exists) */}
            {book.coverImageUrl && (
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-8">
                <h1 className="font-heading text-3xl md:text-4xl text-white drop-shadow-2xl">
                  {book.title}
                </h1>
              </div>
            )}

            {/* Metallic Corner Guards */}
            <div className="absolute top-2 left-2 w-8 h-8 border-l-4 border-t-4 border-amber-300/30 rounded-tl" />
            <div className="absolute top-2 right-2 w-8 h-8 border-r-4 border-t-4 border-amber-300/30 rounded-tr" />
            <div className="absolute bottom-2 left-2 w-8 h-8 border-l-4 border-b-4 border-amber-300/30 rounded-bl" />
            <div className="absolute bottom-2 right-2 w-8 h-8 border-r-4 border-b-4 border-amber-300/30 rounded-br" />
          </div>

          {/* Spine Shadow */}
          <div className="absolute left-0 top-0 bottom-0 w-2 bg-gradient-to-r from-black/40 to-transparent" />

          {/* Open Book Button */}
          <div className="flex justify-center mt-12">
            <Button
              size="lg"
              onClick={onOpen}
              data-testid="button-open-book"
              className="rounded-full h-16 px-12 text-lg font-heading bg-gradient-to-r from-primary to-blue-500 hover:from-blue-500 hover:to-primary transition-all duration-300 animate-pulse-soft shadow-lg hover:shadow-xl"
            >
              <BookOpen className="w-6 h-6 mr-3" />
              Open Book
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
