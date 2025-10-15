import { Book, Page, Section, SectionPage } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { BookOpen, ChevronLeft, ChevronDown, ChevronRight, Download, FileText, BookMarked, Languages, ShoppingCart, Heart, Check } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { languages } from "@/lib/languages";
import { translateText } from "@/lib/translation";

export type NarrationMode = "off" | "full-auto" | "manual-page-turn";

interface BookSidebarProps {
  book: Book;
  pages: Page[];
  currentPage: number;
  onPageSelect: (pageNumber: number) => void;
  onClose: () => void;
  isPurchased?: boolean;
  narrationMode: NarrationMode;
  onNarrationModeChange: (mode: NarrationMode) => void;
  onCollapseChange?: (isCollapsed: boolean) => void;
  translateFrom?: string;
  translateTo?: string;
  onTranslateFromChange?: (lang: string) => void;
  onTranslateToChange?: (lang: string) => void;
  useTranslatedNarration?: boolean;
  onUseTranslatedNarrationChange?: (value: boolean) => void;
  narrationInfo?: {
    type: 'none' | 'speechify' | 'audio_file';
    voiceId: string | null;
    isConsistent: boolean;
  };
  onAddToCart?: (book: Book) => void;
  onToggleFavorite?: (book: Book) => void;
  isFavorited?: boolean;
}

export function BookSidebar({
  book,
  pages,
  currentPage,
  onPageSelect,
  onClose,
  isPurchased = false,
  narrationMode,
  onNarrationModeChange,
  onCollapseChange,
  translateFrom = "",
  translateTo = "",
  onTranslateFromChange,
  onTranslateToChange,
  useTranslatedNarration = false,
  onUseTranslatedNarrationChange,
  narrationInfo,
  onAddToCart,
  onToggleFavorite,
  isFavorited = false,
}: BookSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleCollapseToggle = (collapsed: boolean) => {
    setIsCollapsed(collapsed);
    onCollapseChange?.(collapsed);
  };
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const [translatedNarrationMessages, setTranslatedNarrationMessages] = useState<{
    speechifyMessage: string;
    audioFileMessage: string;
  } | null>(null);
  const [translatedCheckboxLabel, setTranslatedCheckboxLabel] = useState<string>("");

  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["/api/books", book.id, "sections"],
    enabled: !!book.id,
  });

  const { data: allSectionPages = [] } = useQuery<SectionPage[]>({
    queryKey: ["/api/books", book.id, "all-section-pages"],
    queryFn: async () => {
      const allPages: SectionPage[] = [];
      for (const section of sections) {
        const res = await fetch(`/api/sections/${section.id}/pages`);
        const sectionPages = await res.json();
        allPages.push(...sectionPages);
      }
      return allPages.sort((a, b) => a.pageNumber - b.pageNumber);
    },
    enabled: sections.length > 0,
  });

  // Auto-expand section containing current page
  useEffect(() => {
    if (allSectionPages.length > 0 && sections.length > 0) {
      const currentPageData = allSectionPages.find(p => p.pageNumber === currentPage);
      if (currentPageData) {
        setExpandedSections(new Set([currentPageData.sectionId]));
      }
    }
  }, [currentPage, allSectionPages, sections]);

  // Translate narration messages and checkbox label when languages are selected
  useEffect(() => {
    const translateMessages = async () => {
      if (translateFrom && translateTo && narrationInfo?.isConsistent && narrationInfo.type !== 'none') {
        try {
          const speechifyMessageEnglish = `This book offers narration and is read in the following voice: ${narrationInfo.voiceId || ''}`;
          const audioFileMessageEnglish = "This book offers narration and is read in the author's chosen language";
          const checkboxLabelEnglish = "Translate Narration to My Language";
          
          const [translatedSpeechify, translatedAudioFile, translatedCheckbox] = await Promise.all([
            narrationInfo.type === 'speechify' && narrationInfo.voiceId 
              ? translateText(speechifyMessageEnglish, translateFrom, translateTo)
              : Promise.resolve(''),
            narrationInfo.type === 'audio_file'
              ? translateText(audioFileMessageEnglish, translateFrom, translateTo)
              : Promise.resolve(''),
            translateText(checkboxLabelEnglish, translateFrom, translateTo)
          ]);
          
          setTranslatedNarrationMessages({
            speechifyMessage: translatedSpeechify,
            audioFileMessage: translatedAudioFile,
          });
          setTranslatedCheckboxLabel(translatedCheckbox);
        } catch (error) {
          console.error("Error translating narration messages:", error);
          setTranslatedNarrationMessages(null);
          setTranslatedCheckboxLabel("");
        }
      } else {
        setTranslatedNarrationMessages(null);
        setTranslatedCheckboxLabel("");
      }
    };
    
    translateMessages();
  }, [translateFrom, translateTo, narrationInfo]);

  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const handleExportPdf = async () => {
    try {
      toast({ title: "Generating PDF...", description: "Your download will start shortly" });
      const response = await fetch(`/api/books/${book.id}/export/pdf`);
      if (!response.ok) throw new Error("Export failed");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${book.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: "PDF downloaded successfully!" });
    } catch (error) {
      toast({ title: "Export failed", description: "Could not generate PDF", variant: "destructive" });
    }
  };

  const handleExportEbook = async () => {
    try {
      toast({ title: "Generating ebook...", description: "Your download will start shortly" });
      const response = await fetch(`/api/books/${book.id}/export/epub`);
      if (!response.ok) throw new Error("Export failed");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${book.title}.epub`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: "Ebook downloaded successfully!" });
    } catch (error) {
      toast({ title: "Export failed", description: "Could not generate ebook", variant: "destructive" });
    }
  };

  const handleExportKindle = async () => {
    try {
      toast({ title: "Generating Kindle format...", description: "Your download will start shortly" });
      const response = await fetch(`/api/books/${book.id}/export/kindle`);
      if (!response.ok) throw new Error("Export failed");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${book.title}_kindle.epub`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: "Kindle format downloaded successfully!" });
    } catch (error) {
      toast({ title: "Export failed", description: "Could not generate Kindle format", variant: "destructive" });
    }
  };

  if (isCollapsed) {
    return (
      <div className="w-12 bg-card border-r flex flex-col items-center py-4">
        <Button
          size="icon"
          variant="ghost"
          onClick={() => handleCollapseToggle(false)}
          data-testid="button-expand-sidebar"
        >
          <BookOpen className="w-5 h-5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-card border-r flex flex-col">
      <div className="p-4 border-b">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex-1 min-w-0">
            <h2 className="font-heading text-lg truncate" data-testid="text-sidebar-book-title">
              {book.title}
            </h2>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => handleCollapseToggle(true)}
            data-testid="button-collapse-sidebar"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
        </div>
        {book.category && (
          <p className="text-xs text-muted-foreground mb-1" data-testid="text-sidebar-category">
            {book.category}
          </p>
        )}
        {book.tags && book.tags.length > 0 && (
          <div className="flex flex-wrap gap-1" data-testid="div-sidebar-tags">
            {book.tags.map((tag, idx) => (
              <span 
                key={idx} 
                className="text-xs bg-muted px-2 py-0.5 rounded-md"
                data-testid={`tag-sidebar-${idx}`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-2 mt-3">
          {onToggleFavorite && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleFavorite(book)}
              data-testid="button-sidebar-favorite"
            >
              <Heart className={`w-4 h-4 ${isFavorited ? 'fill-red-500 text-red-500' : ''}`} />
            </Button>
          )}
          {(() => {
            const numericPrice = typeof book.price === 'string' 
              ? parseFloat(book.price.replace(/[^0-9.]/g, '')) 
              : typeof book.price === 'number' 
              ? book.price 
              : 0;
            return numericPrice > 0 && onAddToCart && !isPurchased;
          })() && (
            <Button
              variant="default"
              size="sm"
              className="flex-1"
              onClick={() => onAddToCart?.(book)}
              data-testid="button-sidebar-add-to-cart"
            >
              <ShoppingCart className="w-4 h-4 mr-2" />
              Add to Cart (${book.price})
            </Button>
          )}
          {isPurchased && (
            <Button
              variant="default"
              size="sm"
              className="flex-1 bg-green-600 hover:bg-green-700 border-green-600"
              disabled
              data-testid="button-sidebar-purchased"
            >
              <Check className="w-4 h-4 mr-2" />
              Purchased
            </Button>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-2">
          {/* Narration warnings */}
          {narrationInfo?.type === 'none' && (
            <div className="p-3 mb-2 bg-yellow-500/10 border border-yellow-500/30 rounded-md">
              <p className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">
                This book does not have narration enabled on any pages
              </p>
            </div>
          )}
          {narrationInfo?.type !== 'none' && !narrationInfo?.isConsistent && (
            <div className="p-3 mb-2 bg-yellow-500/10 border border-yellow-500/30 rounded-md">
              <p className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">
                Narration options are limited because narration is not consistent across all pages
              </p>
            </div>
          )}
          
          {/* Book Cover entry */}
          {pages.some((p: any) => p.isCoverPage) && (
            <button
              onClick={() => {
                const coverPage = pages.find((p: any) => p.isCoverPage);
                if (coverPage) onPageSelect(coverPage.pageNumber);
              }}
              className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-sm font-semibold ${
                pages.find((p: any) => p.isCoverPage)?.pageNumber === currentPage
                  ? "bg-green-500 text-white"
                  : "hover-elevate active-elevate-2 text-foreground"
              }`}
              data-testid="button-book-cover"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left">Book Cover</span>
            </button>
          )}
          
          {sections
            .sort((a, b) => a.order - b.order)
            .map((section) => {
              const isExpanded = expandedSections.has(section.id);
              const sectionPages = allSectionPages.filter(p => p.sectionId === section.id);
              
              // Check if current page is a cover page
              const isOnCoverPage = pages.some((p: any) => p.isCoverPage && p.pageNumber === currentPage);
              
              // Only highlight section/pages if we're NOT on the cover page
              const isSectionPageCurrent = !isOnCoverPage && section.displaySectionPage && sectionPages[0] && sectionPages[0].pageNumber === currentPage;
              const isCurrentSection = !isOnCoverPage && (sectionPages.some(p => p.pageNumber === currentPage) || isSectionPageCurrent);
              
              return (
                <div key={section.id} className="space-y-1">
                  <button
                    onClick={() => toggleSection(section.id)}
                    className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-sm font-semibold ${
                      isCurrentSection
                        ? "bg-green-500 text-white"
                        : "hover-elevate active-elevate-2 text-foreground"
                    }`}
                    data-testid={`button-section-${section.id}`}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    )}
                    <span className="flex-1 text-left">
                      {section.title}
                    </span>
                  </button>
                  
                  {isExpanded && (
                    <div className="ml-4 space-y-1">
                      {section.displaySectionPage && sectionPages[0] && (
                        <button
                          onClick={() => onPageSelect(sectionPages[0].pageNumber)}
                          className={`w-full text-left px-3 py-2 rounded-md transition-colors ${
                            !isOnCoverPage && currentPage === sectionPages[0].pageNumber
                              ? "bg-green-500 text-white"
                              : "hover-elevate active-elevate-2"
                          }`}
                          data-testid={`button-section-page-${section.id}`}
                        >
                          <p className="text-sm">Page {sectionPages[0].pageNumber}</p>
                        </button>
                      )}
                      {sectionPages.map((page, index) => {
                        if (section.displaySectionPage && index === 0) return null;
                        return (
                          <button
                            key={page.id}
                            onClick={() => onPageSelect(page.pageNumber)}
                            className={`w-full text-left px-3 py-2 rounded-md transition-colors ${
                              !isOnCoverPage && currentPage === page.pageNumber
                                ? "bg-green-500 text-white"
                                : "hover-elevate active-elevate-2"
                            }`}
                            data-testid={`button-page-${page.pageNumber}`}
                          >
                            <p className="text-sm">Page {page.pageNumber}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </ScrollArea>

      <div className="p-4 border-t space-y-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Languages className="w-4 h-4" />
            <span>Translation</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">From</label>
              <Select
                value={translateFrom}
                onValueChange={(value) => onTranslateFromChange?.(value)}
              >
                <SelectTrigger data-testid="select-translate-from" className="h-9">
                  {translateFrom ? (
                    <span className="flex items-center gap-2">
                      <span title={languages.find(l => l.code === translateFrom)?.name}>
                        {languages.find(l => l.code === translateFrom)?.flag}
                      </span>
                      <span>{languages.find(l => l.code === translateFrom)?.name}</span>
                    </span>
                  ) : (
                    <SelectValue placeholder="Select language" />
                  )}
                </SelectTrigger>
                <SelectContent>
                  {languages.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code}>
                      <span className="flex items-center gap-2">
                        <span title={lang.name}>{lang.flag}</span>
                        <span>{lang.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">To</label>
              <Select
                value={translateTo}
                onValueChange={(value) => onTranslateToChange?.(value)}
              >
                <SelectTrigger data-testid="select-translate-to" className="h-9">
                  {translateTo ? (
                    <span className="flex items-center gap-2">
                      <span title={languages.find(l => l.code === translateTo)?.name}>
                        {languages.find(l => l.code === translateTo)?.flag}
                      </span>
                      <span>{languages.find(l => l.code === translateTo)?.name}</span>
                    </span>
                  ) : (
                    <SelectValue placeholder="Select language" />
                  )}
                </SelectTrigger>
                <SelectContent>
                  {languages.map((lang) => (
                    <SelectItem key={lang.code} value={lang.code}>
                      <span className="flex items-center gap-2">
                        <span title={lang.name}>{lang.flag}</span>
                        <span>{lang.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          {/* Narration Info Message */}
          {translateFrom && translateTo && narrationInfo?.isConsistent && narrationInfo.type !== 'none' && (
            <div className="mt-2 space-y-2">
              <div className="p-2 bg-muted/50 rounded-md">
                <p className="text-xs text-muted-foreground">
                  {narrationInfo.type === 'speechify' && narrationInfo.voiceId && (
                    <>{translatedNarrationMessages?.speechifyMessage || `This book offers narration and is read in the following voice: ${narrationInfo.voiceId}`}</>
                  )}
                  {narrationInfo.type === 'audio_file' && (
                    <>{translatedNarrationMessages?.audioFileMessage || "This book offers narration and is read in the author's chosen language"}</>
                  )}
                </p>
              </div>
              
              {/* Translate Narration Checkbox */}
              <div className="flex items-center space-x-2 mt-[10px]">
                <Checkbox
                  id="translate-narration"
                  checked={useTranslatedNarration}
                  onCheckedChange={(checked) => onUseTranslatedNarrationChange?.(checked as boolean)}
                  data-testid="checkbox-translate-narration"
                />
                <label
                  htmlFor="translate-narration"
                  className="text-xs text-foreground cursor-pointer select-none"
                >
                  {translatedCheckboxLabel || "Translate Narration to My Language"}
                </label>
              </div>
            </div>
          )}
        </div>

        {(book.enablePdfExport || book.enableEbookExport || book.enableKindleExport) && (
          <div className="space-y-2">
            <div className="text-sm font-semibold text-foreground">Export Options</div>
            <div className="grid grid-cols-2 gap-2">
              {book.enablePdfExport && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportPdf}
                  className="w-full"
                  data-testid="button-export-pdf"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  PDF
                </Button>
              )}
              {book.enableEbookExport && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportEbook}
                  className="w-full"
                  data-testid="button-export-ebook"
                >
                  <BookMarked className="w-4 h-4 mr-2" />
                  EPUB
                </Button>
              )}
              {book.enableKindleExport && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportKindle}
                  className="w-full"
                  data-testid="button-export-kindle"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Kindle
                </Button>
              )}
            </div>
          </div>
        )}
        
        <div className="space-y-2">
          <div className="text-sm font-semibold text-foreground">Narration Mode</div>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => onNarrationModeChange("off")}
              className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                narrationMode === "off"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "hover-elevate active-elevate-2 border-border"
              }`}
              data-testid="button-narration-mode-off"
            >
              Narration Off
            </button>
            <button
              onClick={() => narrationInfo?.type !== 'none' && narrationInfo?.isConsistent && onNarrationModeChange("full-auto")}
              disabled={narrationInfo?.type === 'none' || !narrationInfo?.isConsistent}
              className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                narrationMode === "full-auto"
                  ? "bg-primary text-primary-foreground border-primary"
                  : narrationInfo?.type !== 'none' && narrationInfo?.isConsistent
                  ? "hover-elevate active-elevate-2 border-border"
                  : "opacity-50 cursor-not-allowed border-border"
              }`}
              data-testid="button-narration-mode-full-auto"
            >
              Full Auto Play
            </button>
            <button
              onClick={() => narrationInfo?.type !== 'none' && narrationInfo?.isConsistent && onNarrationModeChange("manual-page-turn")}
              disabled={narrationInfo?.type === 'none' || !narrationInfo?.isConsistent}
              className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                narrationMode === "manual-page-turn"
                  ? "bg-primary text-primary-foreground border-primary"
                  : narrationInfo?.type !== 'none' && narrationInfo?.isConsistent
                  ? "hover-elevate active-elevate-2 border-border"
                  : "opacity-50 cursor-not-allowed border-border"
              }`}
              data-testid="button-narration-mode-manual-page-turn"
            >
              Manual Page Turn
            </button>
          </div>
        </div>
        <Button
          variant="outline"
          className="w-full"
          onClick={onClose}
          data-testid="button-close-book"
        >
          Close Book
        </Button>
      </div>
    </div>
  );
}
