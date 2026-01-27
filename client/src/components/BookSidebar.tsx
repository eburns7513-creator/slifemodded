import { cn } from "@/lib/utils";
import { Book, Page, Section, SectionPage, ScheduledMeeting } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BookOpen, ChevronLeft, ChevronDown, ChevronRight, Download, FileText, BookMarked, Languages, ShoppingCart, Heart, Check, X, Video, Loader2, CalendarDays } from "lucide-react";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { languages } from "@/lib/languages";
import { translateText } from "@/lib/translation";
import { FlagIcon } from "@/components/FlagIcon";
import { apiRequest, queryClient } from "@/lib/queryClient";
import "@whereby.com/browser-sdk/embed";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      'whereby-embed': any;
    }
  }
}

export type NarrationMode = "off" | "full-auto" | "manual-page-turn" | "reading-analysis";
export type TranslationMode = "both" | "text-only" | "audio-only";

export interface MeetingState {
  meetingId: string | null;
  isCreator: boolean;
  isInMeeting: boolean;
}

interface BookSidebarProps {
  book: Book;
  pages: any[];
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
  translationMode?: TranslationMode;
  onTranslationModeChange?: (mode: TranslationMode) => void;
  isTranslationComplete?: boolean;
  narrationInfo?: {
    type: 'none' | 'speechify' | 'audio_file';
    voiceId: string | null;
    isConsistent: boolean;
  };
  onAddToCart?: (book: Book) => void;
  onToggleFavorite?: (book: Book) => void;
  isFavorited?: boolean;
  currentReadsCount?: number;
  initialTab?: "book" | "video";
  onMeetingStateChange?: (state: MeetingState) => void;
  dyslexicFont?: boolean;
  onDyslexicFontChange?: (value: boolean) => void;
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
  translationMode = "both",
  onTranslationModeChange,
  isTranslationComplete = false,
  narrationInfo,
  onAddToCart,
  onToggleFavorite,
  isFavorited = false,
  currentReadsCount = 0,
  initialTab = "book",
  onMeetingStateChange,
  dyslexicFont = false,
  onDyslexicFontChange,
}: BookSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<"book" | "video">(initialTab);
  const [isTranslationExpanded, setIsTranslationExpanded] = useState(true);
  const [isDyslexiaExpanded, setIsDyslexiaExpanded] = useState(false);
  const [isNarrationExpanded, setIsNarrationExpanded] = useState(true);
  const [selectedInvitees, setSelectedInvitees] = useState<string[]>([]);
  const [roomUrl, setRoomUrl] = useState<string | null>(null);
  const [viewerRoomUrl, setViewerRoomUrl] = useState<string | null>(null);
  const [meetingId, setMeetingId] = useState<string | null>(null);
  const [isCreator, setIsCreator] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState<Date | undefined>(new Date());
  const [scheduleTime, setScheduleTime] = useState("10:00");
  const [scheduleInvitees, setScheduleInvitees] = useState<string[]>([]);

  const scheduleMeetingMutation = useMutation({
    mutationFn: async () => {
      if (!scheduleDate || !scheduleTime) throw new Error("Please select date and time");
      const [hours, minutes] = scheduleTime.split(":").map(Number);
      const startTime = new Date(scheduleDate);
      startTime.setHours(hours, minutes, 0, 0);

      if (startTime.getTime() <= Date.now()) {
        throw new Error("Scheduled time must be in the future");
      }

      const res = await apiRequest("POST", "/api/meetings/schedule", {
        bookId: book.id,
        startTime: startTime.toISOString(),
        inviteeIds: scheduleInvitees,
        title: `Video Reading: ${book.title}`
      });
      return res;
    },
    onSuccess: () => {
      toast({ title: "Meeting scheduled!", description: "Invitation will be sent to participants." });
      setIsScheduleModalOpen(false);
      setScheduleInvitees([]);
      queryClient.invalidateQueries({ queryKey: ["/api/meetings/scheduled"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to schedule", description: error.message, variant: "destructive" });
    }
  });

  const { data: scheduledMeetings = [] } = useQuery<ScheduledMeeting[]>({
    queryKey: ["/api/meetings/scheduled"],
    select: (meetings) => meetings.filter(m => m.bookId === book.id)
  });

  const startScheduledMeetingMutation = useMutation({
    mutationFn: async (meeting: ScheduledMeeting) => {
      return createMeetingMutation.mutateAsync();
    },
  });

  // Notify parent of meeting state changes
  useEffect(() => {
    onMeetingStateChange?.({
      meetingId,
      isCreator,
      isInMeeting: !!roomUrl && !!meetingId,
    });
  }, [meetingId, isCreator, roomUrl, onMeetingStateChange]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoomUrl = params.get("roomUrl");
    const urlMeetingId = params.get("meetingId");
    
    if (urlRoomUrl && urlMeetingId && !roomUrl) {
      setRoomUrl(urlRoomUrl);
      setMeetingId(urlMeetingId);
      setActiveTab("video");
      setIsCreator(false);
      
      // Join meeting sync as invitee
      fetch(`/api/meetings/${urlMeetingId}/sync/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(console.error);
    }

    if (localStorage.getItem("pending_schedule_session") === "true") {
      setActiveTab("video");
      setIsScheduleModalOpen(true);
      localStorage.removeItem("pending_schedule_session");
    }
  }, []);

  const { data: potentialInvitees = [] } = useQuery<any[]>({
    queryKey: ["/api/meetings/potential-invitees"],
    enabled: activeTab === "video",
  });

  const inviteMutation = useMutation({
    mutationFn: async () => {
      if (!viewerRoomUrl || !meetingId || selectedInvitees.length === 0) {
        throw new Error("Missing meeting info or selected invitees");
      }
      const res = await fetch("/api/meetings/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meetingId,
          roomUrl: roomUrl, // Use roomUrl instead of viewerRoomUrl
          inviteeIds: selectedInvitees,
          bookId: book?.id,
        }),
      });
      if (!res.ok) throw new Error("Failed to send invitations");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Invitations sent!", description: "Messages have been sent to selected users." });
      setSelectedInvitees([]);
    },
  });

  const toggleInvitee = (id: string) => {
    setSelectedInvitees(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const createMeetingMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/meetings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          bookId: book.id
        }),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create meeting");
      }
      return res.json();
    },
    onSuccess: (data) => {
      setRoomUrl(data.hostRoomUrl);
      setViewerRoomUrl(data.viewerRoomUrl);
      setMeetingId(data.meetingId);
      setIsCreator(true);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create meeting",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMeetingMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/meetings/${id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          inviteeIds: selectedInvitees.length > 0 ? selectedInvitees : undefined,
          bookTitle: book.title,
        }),
      });
      if (!res.ok) {
        throw new Error("Failed to delete meeting");
      }
      return res.json();
    },
    onSuccess: () => {
      setRoomUrl(null);
      setViewerRoomUrl(null);
      setMeetingId(null);
      setIsCreator(false);
      toast({
        title: "Meeting ended",
        description: "The video call has been closed.",
      });
    },
  });

  const resetMeetingState = () => {
    setRoomUrl(null);
    setMeetingId(null);
    setViewerRoomUrl(null);
    setIsCreator(false);
    // Clear URL parameters
    const url = new URL(window.location.href);
    url.searchParams.delete("roomUrl");
    url.searchParams.delete("meetingId");
    url.searchParams.delete("video");
    window.history.replaceState({}, "", url.toString());
  };

  useEffect(() => {
    if (!roomUrl || !meetingId) return;

    const handleMeetingEnd = () => {
      if (meetingId && isCreator) {
        deleteMeetingMutation.mutate(meetingId);
      } else {
        // For invitees, just reset state when meeting ends
        resetMeetingState();
      }
    };

    const handleLeave = () => {
      // When user leaves (or is kicked), reset to create meeting screen
      if (!isCreator) {
        resetMeetingState();
      }
    };

    const handleReady = () => {
      console.log("Whereby meeting ready");
    };

    const elm = document.querySelector("whereby-embed");
    if (elm) {
      elm.addEventListener("ready", handleReady);
      elm.addEventListener("meeting_end", handleMeetingEnd);
      elm.addEventListener("leave", handleLeave);
    }

    // For invitees, poll to check if meeting still exists
    let pollInterval: NodeJS.Timeout | null = null;
    if (!isCreator) {
      pollInterval = setInterval(async () => {
        try {
          const res = await fetch(`/api/meetings/${meetingId}/sync`);
          if (res.status === 404 || res.status === 403) {
            // Meeting no longer exists or access denied - reset to create screen
            resetMeetingState();
            if (pollInterval) clearInterval(pollInterval);
          }
        } catch (error) {
          console.error("Meeting check error:", error);
        }
      }, 3000); // Check every 3 seconds
    }

    return () => {
      if (elm) {
        elm.removeEventListener("ready", handleReady);
        elm.removeEventListener("meeting_end", handleMeetingEnd);
        elm.removeEventListener("leave", handleLeave);
      }
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [roomUrl, meetingId, isCreator]);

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
  const [infoMessagesDismissed, setInfoMessagesDismissed] = useState(false);

  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["/api/books", book?.id, "sections"],
    enabled: !!book?.id,
  });

  const allSectionPages = pages.filter((p: any) => !p.isCoverPage && p.sectionId);

  useEffect(() => {
    if (allSectionPages.length > 0 && sections.length > 0) {
      const currentPageData = allSectionPages.find(p => p.pageNumber === currentPage);
      if (currentPageData && currentPageData.sectionId) {
        setExpandedSections(new Set([currentPageData.sectionId]));
      }
    }
  }, [currentPage, allSectionPages, sections, pages]);

  useEffect(() => {
    const translateMessages = async () => {
      if (translateFrom && translateTo && narrationInfo?.isConsistent && narrationInfo.type !== 'none') {
        try {
          const speechifyMessageEnglish = `This book offers narration and is read in the following voice: ${narrationInfo.voiceId || ''}`;
          const audioFileMessageEnglish = "This book offers narration and is read in the author's chosen language";
          
          const [translatedSpeechify, translatedAudioFile] = await Promise.all([
            narrationInfo.type === 'speechify' && narrationInfo.voiceId 
              ? translateText(speechifyMessageEnglish, translateFrom, translateTo)
              : Promise.resolve(''),
            narrationInfo.type === 'audio_file'
              ? translateText(audioFileMessageEnglish, translateFrom, translateTo)
              : Promise.resolve('')
          ]);
          
          setTranslatedNarrationMessages({
            speechifyMessage: translatedSpeechify,
            audioFileMessage: translatedAudioFile,
          });
        } catch (error) {
          console.error("Error translating narration messages:", error);
          setTranslatedNarrationMessages(null);
        }
      } else {
        setTranslatedNarrationMessages(null);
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
    if (!book?.id) return;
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
    if (!book?.id) return;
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
    if (!book?.id) return;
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
      <div className="flex border-b h-14 shrink-0">
        {!isCollapsed && (
          <>
            <button
              onClick={() => setActiveTab("book")}
              className={`flex-1 py-3 text-sm font-heading transition-colors ${
                activeTab === "book"
                  ? "bg-green-600 text-white"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              data-testid="button-tab-book"
            >
              Book Panel
            </button>
            <button
              onClick={() => setActiveTab("video")}
              className={`flex-1 py-3 text-sm font-heading transition-colors ${
                activeTab === "video"
                  ? "bg-green-600 text-white"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              data-testid="button-tab-video"
            >
              Video Reading
            </button>
          </>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleCollapseToggle(!isCollapsed)}
          className={cn("h-full px-3 shrink-0 rounded-none border-l", isCollapsed && "w-full border-l-0")}
          data-testid="button-sidebar-collapse"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </Button>
      </div>

      {activeTab === "book" ? (
        <>
          <div className="p-4 border-b">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-lg truncate" data-testid="text-sidebar-book-title">
                    {book?.title}
                  </h2>
                  {onToggleFavorite && book && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onToggleFavorite(book)}
                      data-testid="button-sidebar-favorite"
                      className="shrink-0"
                    >
                      <Heart className={`w-4 h-4 ${isFavorited ? 'fill-red-500 text-red-500' : ''}`} />
                    </Button>
                  )}
                </div>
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
            {book?.category && (
              <p className="text-xs text-muted-foreground mb-1" data-testid="text-sidebar-category">
                {book.category}
              </p>
            )}
            {book?.tags && book.tags.length > 0 && (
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
              {(() => {
                const numericPrice = typeof book?.price === 'string' 
                  ? parseFloat(book.price.replace(/[^0-9.]/g, '')) 
                  : typeof book?.price === 'number' 
                  ? book.price 
                  : 0;
                return book && numericPrice > 0 && onAddToCart && !isPurchased;
              })() && (
                <Button
                  variant="default"
                  size="sm"
                  className="flex-1 min-w-0"
                  onClick={() => onAddToCart?.(book!)}
                  data-testid="button-sidebar-add-to-cart"
                >
                  <ShoppingCart className="w-4 h-4 mr-2 shrink-0" />
                  <span className="truncate">Add to Cart (${book?.price})</span>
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
              {!infoMessagesDismissed && (() => {
                const hasNarrationMessage = !narrationInfo?.type || (narrationInfo?.type && !narrationInfo?.isConsistent);
                const hasReadLimitMessage = !isPurchased && book?.accessType !== 'unlimited' && (
                  book?.accessType === 'purchase_only' || 
                  (book?.readLimitType === 'reads' && book?.maxReads) || 
                  (book?.readLimitType === 'pages' && book?.maxPages)
                );
                const hasPublicationMessage = book && !book.isPublic;
                const hasMessages = hasNarrationMessage || hasReadLimitMessage || hasPublicationMessage;
                
                return hasMessages && (
                  <div className="p-3 mb-2 bg-yellow-500/10 border border-yellow-500/30 rounded-md relative">
                    <button
                      onClick={() => setInfoMessagesDismissed(true)}
                      className="absolute top-2 right-2 text-yellow-600 dark:text-yellow-400 hover:bg-yellow-500/20 rounded p-1"
                      data-testid="button-dismiss-info"
                    >
                      <X className="w-3 h-3" />
                    </button>
                    <div className="space-y-2 text-xs text-yellow-600 dark:text-yellow-400 font-medium pr-6">
                      {!narrationInfo?.type && (
                        <p>The author has not provided narration, default narration is provided by Storylife.</p>
                      )}
                      {narrationInfo?.type && !narrationInfo?.isConsistent && (
                        <p>Narration options are limited because narration is not consistent across all pages.</p>
                      )}
                      
                      {!isPurchased && book?.accessType === 'purchase_only' && (
                        <p>
                          The author has required purchase to read this book.
                        </p>
                      )}
                      {!isPurchased && book?.accessType !== 'unlimited' && book?.accessType !== 'purchase_only' && book?.readLimitType === 'reads' && book?.maxReads && (
                        <p>
                          The author has limited this book to {book.maxReads} {book.maxReads === 1 ? 'reading' : 'readings'} without purchase. 
                          You have {Math.max(0, book.maxReads - currentReadsCount)} {Math.max(0, book.maxReads - currentReadsCount) === 1 ? 'reading' : 'readings'} remaining.
                        </p>
                      )}
                      {!isPurchased && book?.accessType !== 'unlimited' && book?.accessType !== 'purchase_only' && book?.readLimitType === 'pages' && book?.maxPages && (
                        <p>
                          The author has limited readings of this book to {book.maxPages} {book.maxPages === 1 ? 'page' : 'pages'} without purchase.
                        </p>
                      )}
                      
                      {book && !book.isPublic && book.approvalStatus !== 'pending_approval' && (
                        <p>You have not yet made this book public.</p>
                      )}
                      {book && !book.isPublic && book.approvalStatus === 'pending_approval' && (
                        <p>This book is pending public approval by Storylife.</p>
                      )}
                    </div>
                  </div>
                );
              })()}
              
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
                  const isOnCoverPage = pages.some((p: any) => p.isCoverPage && p.pageNumber === currentPage);
                  const isSectionPageCurrent = !isOnCoverPage && (section as any).displaySectionPage && sectionPages[0] && sectionPages[0].pageNumber === currentPage;
                  const isCurrentSection = !isOnCoverPage && (sectionPages.some(p => p.pageNumber === currentPage) || isSectionPageCurrent);
                  
                  return (
                    <div key={section.id} className="space-y-1">
                      <div className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-sm font-semibold ${
                          isCurrentSection
                            ? "bg-green-500 text-white"
                            : "hover-elevate active-elevate-2 text-foreground"
                        }`}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSection(section.id);
                          }}
                          className="shrink-0"
                          data-testid={`button-toggle-section-${section.id}`}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          onClick={() => {
                            if ((section as any).displaySectionPage && sectionPages[0]) {
                              onPageSelect(sectionPages[0].pageNumber);
                            }
                            toggleSection(section.id);
                          }}
                          className="flex-1 text-left"
                          data-testid={`button-section-${section.id}`}
                        >
                          <span>{section.title}</span>
                        </button>
                      </div>
                      
                      {isExpanded && (
                        <div className="ml-4 space-y-1">
                          {sectionPages.map((page, index) => {
                            if ((section as any).displaySectionPage && index === 0) return null;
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
                                <p className="text-sm">Page {(page as any).contentPageNumber || page.pageNumber}</p>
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
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Languages className="w-4 h-4" />
                  <span>Translation</span>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setIsTranslationExpanded(!isTranslationExpanded)}
                  data-testid="button-toggle-translation"
                  className="h-6 w-6"
                >
                  {isTranslationExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </Button>
              </div>
              {isTranslationExpanded && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">From</label>
                    <Select
                      value={translateFrom}
                      onValueChange={(value) => onTranslateFromChange?.(value)}
                    >
                      <SelectTrigger data-testid="select-translate-from" className="h-9">
                        {translateFrom ? (
                          <span className="flex items-center">
                            {(() => {
                              const lang = languages.find(l => l.code === translateFrom);
                              return lang ? <FlagIcon countryCode={lang.countryCode} className="w-4 h-3 mr-2" /> : null;
                            })()}
                            <span>{languages.find(l => l.code === translateFrom)?.name}</span>
                          </span>
                        ) : (
                          <SelectValue placeholder="Select language" />
                        )}
                      </SelectTrigger>
                      <SelectContent>
                        {languages.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            <span className="flex items-center">
                              <FlagIcon countryCode={lang.countryCode} className="w-4 h-3 mr-2" />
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
                          <span className="flex items-center">
                            {(() => {
                              const lang = languages.find(l => l.code === translateTo);
                              return lang ? <FlagIcon countryCode={lang.countryCode} className="w-4 h-3 mr-2" /> : null;
                            })()}
                            <span>{languages.find(l => l.code === translateTo)?.name}</span>
                          </span>
                        ) : (
                          <SelectValue placeholder="Select language" />
                        )}
                      </SelectTrigger>
                      <SelectContent>
                        {languages.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            <span className="flex items-center">
                              <FlagIcon countryCode={lang.countryCode} className="w-4 h-3 mr-2" />
                              <span>{lang.name}</span>
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Languages className="w-4 h-4" />
                  <span>Dyslexia Font</span>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setIsDyslexiaExpanded(!isDyslexiaExpanded)}
                  data-testid="button-toggle-dyslexia"
                  className="h-6 w-6"
                >
                  {isDyslexiaExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </Button>
              </div>
              {isDyslexiaExpanded && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-2 py-1">
                    <span className="text-xs text-muted-foreground">Dyslexia-friendly font</span>
                    <button
                      onClick={() => onDyslexicFontChange?.(!dyslexicFont)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 ${
                        dyslexicFont ? "bg-primary" : "bg-input"
                      }`}
                      data-testid="toggle-dyslexic-font"
                    >
                      <span
                        className={`pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform ${
                          dyslexicFont ? "translate-x-4" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-foreground">Narration Mode</div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setIsNarrationExpanded(!isNarrationExpanded)}
                  data-testid="button-toggle-narration"
                  className="h-6 w-6"
                >
                  {isNarrationExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </Button>
              </div>
              {isNarrationExpanded && (
                <div className="grid grid-cols-2 gap-2">
                  {roomUrl && meetingId && (
                    <p className="col-span-2 text-xs text-muted-foreground text-center">
                      Narration is locked to "Off" during video reading sessions
                    </p>
                  )}
                  <button
                    onClick={() => onNarrationModeChange("off")}
                    disabled={!!(roomUrl && meetingId)}
                    className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                      narrationMode === "off" || (roomUrl && meetingId)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "hover-elevate active-elevate-2 border-border"
                    }`}
                  >
                    Narration Off
                  </button>
                  <button
                    onClick={() => onNarrationModeChange("full-auto")}
                    disabled={!!(roomUrl && meetingId)}
                    className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                      narrationMode === "full-auto" && !(roomUrl && meetingId)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "hover-elevate active-elevate-2 border-border"
                    } ${roomUrl && meetingId ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    Full Auto
                  </button>
                  <button
                    onClick={() => onNarrationModeChange("manual-page-turn")}
                    disabled={!!(roomUrl && meetingId)}
                    className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                      narrationMode === "manual-page-turn" && !(roomUrl && meetingId)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "hover-elevate active-elevate-2 border-border"
                    } ${roomUrl && meetingId ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    Manual Turn
                  </button>
                  <button
                    onClick={() => onNarrationModeChange("reading-analysis")}
                    disabled={!!(roomUrl && meetingId)}
                    className={`px-2 py-2 text-xs rounded-md border transition-colors ${
                      narrationMode === "reading-analysis" && !(roomUrl && meetingId)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "hover-elevate active-elevate-2 border-border"
                    } ${roomUrl && meetingId ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    Reading Analysis
                  </button>
                </div>
              )}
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
        </>
      ) : (
        <div className="flex-1 flex flex-col p-4 space-y-4">
          {!roomUrl && !createMeetingMutation.isPending && (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Video className="w-8 h-8 text-primary" />
              </div>
              <div className="space-y-2">
                <h3 className="font-heading text-xl text-foreground">Video Reading</h3>
                <p className="text-sm text-muted-foreground">
                  Start a video call to read this book together with a friend or family member.
                </p>
              </div>
              <Button
                onClick={() => createMeetingMutation.mutate()}
                className="w-full py-6 text-lg font-heading hover-elevate active-elevate-2"
                data-testid="button-start-meeting"
              >
                Start Meeting
              </Button>

              <Dialog open={isScheduleModalOpen} onOpenChange={setIsScheduleModalOpen}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full py-6 text-lg font-heading rounded-xl border-2 hover:bg-muted transition-all"
                    data-testid="button-schedule-meeting"
                  >
                    <CalendarDays className="w-5 h-5 mr-2" />
                    Schedule Meeting
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="font-heading text-xl text-foreground">Schedule Video Reading</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-6 py-4">
                    <div className="space-y-2">
                      <Label className="text-foreground">Select Date</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant={"outline"}
                            className={cn(
                              "w-full justify-start text-left font-normal",
                              !scheduleDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarDays className="mr-2 h-4 w-4" />
                            {scheduleDate ? format(scheduleDate, "PPP") : <span>Pick a date</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <CalendarComponent
                            mode="single"
                            selected={scheduleDate}
                            onSelect={setScheduleDate}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-foreground">Select Time</Label>
                      <Input 
                        type="time" 
                        value={scheduleTime}
                        className="text-foreground bg-background"
                        onChange={(e) => setScheduleTime(e.target.value)}
                      />
                    </div>

                    <div className="space-y-3">
                      <Label className="text-foreground">Invite Participants</Label>
                      <ScrollArea className="h-[150px] border rounded-md p-2 bg-background">
                        <div className="space-y-2">
                          {potentialInvitees.length > 0 ? (
                            potentialInvitees.map((invitee) => (
                              <div key={invitee.id} className="flex items-center space-x-2 p-1 hover:bg-muted rounded-md transition-colors">
                                <Checkbox 
                                  id={`schedule-${invitee.id}`}
                                  checked={scheduleInvitees.includes(invitee.id)}
                                  onCheckedChange={(checked) => {
                                    setScheduleInvitees(prev => 
                                      checked 
                                        ? [...prev, invitee.id]
                                        : prev.filter(id => id !== invitee.id)
                                    );
                                  }}
                                />
                                <label 
                                  htmlFor={`schedule-${invitee.id}`}
                                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex-1 text-foreground"
                                >
                                  {invitee.firstName} {invitee.lastName} ({invitee.email})
                                </label>
                              </div>
                            ))
                          ) : (
                            <p className="text-sm text-muted-foreground text-center py-4">No potential invitees found</p>
                          )}
                        </div>
                      </ScrollArea>
                    </div>
                  </div>
                  <DialogFooter className="gap-2">
                    <Button 
                      variant="ghost" 
                      onClick={() => setIsScheduleModalOpen(false)}
                      className="text-foreground"
                    >
                      Cancel
                    </Button>
                    <Button 
                      className="bg-[#00A3FF] hover:bg-[#0082CC] text-white"
                      onClick={() => scheduleMeetingMutation.mutate()}
                      disabled={scheduleMeetingMutation.isPending}
                    >
                      {scheduleMeetingMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      ) : null}
                      Confirm Schedule
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {scheduledMeetings && scheduledMeetings.length > 0 && (
                <div className="space-y-3 pt-4 border-t w-full">
                  <h4 className="font-heading text-sm text-muted-foreground px-1">Upcoming Sessions</h4>
                  <div className="space-y-2">
                    {scheduledMeetings.filter(m => m.status === 'scheduled').map((meeting) => (
                      <div key={meeting.id} className="p-3 border rounded-xl bg-muted/20 space-y-2">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-sm text-foreground">{format(new Date(meeting.startTime), "PPP")}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(meeting.startTime), "p")}</p>
                          </div>
                          <Video className="w-4 h-4 text-primary" />
                        </div>
                        <Button 
                          variant="secondary" 
                          size="sm" 
                          className="w-full h-8 text-xs text-foreground"
                          onClick={() => {
                            if (isCreator) {
                              startScheduledMeetingMutation.mutate(meeting);
                            } else {
                              createMeetingMutation.mutate();
                            }
                          }}
                          disabled={createMeetingMutation.isPending || startScheduledMeetingMutation.isPending}
                        >
                          {createMeetingMutation.isPending || startScheduledMeetingMutation.isPending ? (
                            <Loader2 className="w-3 h-3 animate-spin mr-2" />
                          ) : null}
                          Join Session
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {createMeetingMutation.isPending && (
            <div className="flex-1 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="font-heading text-lg">Creating room...</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
