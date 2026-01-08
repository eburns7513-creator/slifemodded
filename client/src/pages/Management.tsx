import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book, Character, SoundEffect, Section, SectionPage, ReaderPage, Image, Page, SoundButton, BookTemplate } from "@shared/schema";
import { CoverEditor } from "@/components/CoverEditor";
import { SectionEditor } from "@/components/SectionEditor";
import { SectionPageEditor } from "@/components/SectionPageEditor";
import { VoiceLibrary } from "@/components/VoiceLibrary";
import { SoundEffectsLibrary } from "@/components/SoundEffectsLibrary";
import { ImageBank } from "@/components/ImageBank";
import { PageTurner } from "@/components/PageTurner";
import { BookSidebar, NarrationMode } from "@/components/BookSidebar";
import { ReportBuilder } from "@/components/ReportBuilder";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ArrowLeft, Plus, BookOpen, FileText, Edit, Trash2, LogOut, Eye, EyeOff, Unlock, ChevronDown, BarChart3, User, Layout, FileArchive, Layers, Image as ImageIcon } from "lucide-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { generateHighlightedDialogueBoxes } from "@/lib/dialogueBoxRenderer";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface TemplateWithCounts extends BookTemplate {
  assetCounts?: {
    borders: number;
    backgrounds: number;
    characters: number;
    additionalImages: number;
  };
}

/**
 * Schedule word-by-word highlighting based on audio duration
 * @param audioEl Audio element being played
 * @param words Array of words to highlight
 * @param onWordChange Callback when word index changes
 * @returns Cleanup function to stop highlighting
 */
const scheduleWordHighlights = (
  audioEl: HTMLAudioElement,
  words: string[],
  onWordChange: (index: number) => void
): (() => void) => {
  let intervalId: NodeJS.Timeout | null = null;
  
  const startHighlighting = () => {
    const duration = audioEl.duration;
    if (!duration || !isFinite(duration) || words.length === 0) return;
    
    const timePerWord = duration / words.length;
    let currentWordIdx = 0;
    
    // Set initial word
    onWordChange(0);
    
    // Update word index at estimated intervals
    intervalId = setInterval(() => {
      currentWordIdx++;
      if (currentWordIdx < words.length) {
        onWordChange(currentWordIdx);
      } else {
        // Reached end of words
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
      }
    }, timePerWord * 1000);
  };
  
  // Wait for audio metadata to be loaded
  if (audioEl.duration && isFinite(audioEl.duration)) {
    startHighlighting();
  } else {
    audioEl.addEventListener('loadedmetadata', startHighlighting, { once: true });
  }
  
  // Cleanup function
  return () => {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    onWordChange(-1); // Reset highlighting
  };
};

export default function Management() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, loading: authLoading, logout } = useAuth();
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [selectedSection, setSelectedSection] = useState<Section | null>(null);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [isCreatingBook, setIsCreatingBook] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [isCreatingSection, setIsCreatingSection] = useState(false);
  const [editingPage, setEditingPage] = useState<SectionPage | null>(null);
  const [isCreatingPage, setIsCreatingPage] = useState(false);
  
  // Template selection state
  const [showTemplateChoice, setShowTemplateChoice] = useState(false);
  const [selectedTemplateForBook, setSelectedTemplateForBook] = useState<string | null>(null);
  const [showUploadTemplate, setShowUploadTemplate] = useState(false);
  const [templateZipFile, setTemplateZipFile] = useState<File | null>(null);
  
  // Check URL for view parameter to auto-open report builder
  const urlParams = new URLSearchParams(window.location.search);
  const initialView = urlParams.get('view');
  const [showReportBuilder, setShowReportBuilder] = useState(initialView === 'reports');
  
  // Preview mode state
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewCurrentPage, setPreviewCurrentPage] = useState(1);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [currentPlayingIndex, setCurrentPlayingIndex] = useState(-1);
  const [currentWordIndex, setCurrentWordIndex] = useState(-1);
  const [narrationMode, setNarrationMode] = useState<NarrationMode>("manual-page-turn");
  const [isPreviewSidebarCollapsed, setIsPreviewSidebarCollapsed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentAudioIndexRef = useRef(0);
  const sortedSegmentsRef = useRef<any[]>([]);
  const wordHighlightCleanupRef = useRef<(() => void) | null>(null);
  const [highlightedDialogueImages, setHighlightedDialogueImages] = useState<Map<number, string[]>>(new Map());

  // Check if user is admin
  const isAdmin = user?.email === "jburnsep@gmail.com";

  useEffect(() => {
    if (!authLoading && !user) {
      setLocation("/login");
    }
  }, [user, authLoading, setLocation]);

  async function handleLogout() {
    await logout();
    setLocation("/");
  }

  const { data: books = [] } = useQuery<Book[]>({
    queryKey: ["/api/books", "management"],
    queryFn: async () => {
      const res = await fetch("/api/books");
      if (!res.ok) throw new Error("Failed to fetch books");
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
  });

  const { data: characters = [] } = useQuery<Character[]>({
    queryKey: ["/api/characters"],
  });

  const { data: soundEffects = [] } = useQuery<SoundEffect[]>({
    queryKey: ["/api/sound-effects"],
  });

  const { data: templates = [] } = useQuery<TemplateWithCounts[]>({
    queryKey: ["/api/templates"],
  });

  const { data: sections = [] } = useQuery<Section[]>({
    queryKey: ["/api/books", selectedBook?.id, "sections"],
    queryFn: async () => {
      if (!selectedBook) return [];
      const res = await fetch(`/api/books/${selectedBook.id}/sections`);
      return res.json();
    },
    enabled: !!selectedBook,
  });

  const { data: sectionPages = [] } = useQuery<SectionPage[]>({
    queryKey: ["/api/sections", selectedSection?.id, "pages"],
    queryFn: async () => {
      if (!selectedSection) return [];
      const res = await fetch(`/api/sections/${selectedSection.id}/pages`);
      return res.json();
    },
    enabled: !!selectedSection,
  });

  // Fetch all pages from all sections to calculate proper page numbering
  const { data: allBookPages = [] } = useQuery<SectionPage[]>({
    queryKey: ["/api/books", selectedBook?.id, "all-pages"],
    queryFn: async () => {
      if (!selectedBook) return [];
      const allSections = await fetch(`/api/books/${selectedBook.id}/sections`).then(r => r.json());
      const pagesPromises = allSections.map((section: Section) => 
        fetch(`/api/sections/${section.id}/pages`).then(r => r.json())
      );
      const pagesArrays = await Promise.all(pagesPromises);
      return pagesArrays.flat();
    },
    enabled: !!selectedBook,
  });

  // Template upload mutation
  const uploadTemplateMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/templates/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to upload template");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/templates"] });
      setShowUploadTemplate(false);
      setTemplateZipFile(null);
      toast({
        title: "Template uploaded",
        description: "Your template has been uploaded successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Book mutations
  const createBookMutation = useMutation({
    mutationFn: async (data: { 
      title: string;
      description?: string | null;
      coverImages: Image[]; 
      coverFiles: File[]; 
      isPublic: boolean;
      backgroundColor?: string;
      accessType?: string;
      readLimitType?: string | null;
      maxReads?: number | null;
      maxPages?: number | null;
      enablePdfExport?: boolean;
      pdfExportRequiresPurchase?: boolean;
      enableEbookExport?: boolean;
      ebookExportRequiresPurchase?: boolean;
      enableKindleExport?: boolean;
      templateId?: string | null;
      kindleExportRequiresPurchase?: boolean;
      category?: string | null;
      tags?: string[];
      bookLanguage?: string | null;
      price?: string | null;
      dialogueDelay?: number;
    }) => {
      const formData = new FormData();
      formData.append("title", data.title);
      formData.append("description", data.description || "");
      formData.append("isPublic", data.isPublic.toString());
      if (data.backgroundColor) {
        formData.append("backgroundColor", data.backgroundColor);
      }
      formData.append("category", data.category || "");
      formData.append("tags", JSON.stringify(data.tags || []));
      if (data.accessType) {
        formData.append("accessType", data.accessType);
      }
      if (data.readLimitType) {
        formData.append("readLimitType", data.readLimitType);
      }
      if (data.maxReads !== null && data.maxReads !== undefined) {
        formData.append("maxReads", data.maxReads.toString());
      }
      if (data.maxPages !== null && data.maxPages !== undefined) {
        formData.append("maxPages", data.maxPages.toString());
      }
      if (data.enablePdfExport !== undefined) {
        formData.append("enablePdfExport", data.enablePdfExport.toString());
      }
      if (data.pdfExportRequiresPurchase !== undefined) {
        formData.append("pdfExportRequiresPurchase", data.pdfExportRequiresPurchase.toString());
      }
      if (data.enableEbookExport !== undefined) {
        formData.append("enableEbookExport", data.enableEbookExport.toString());
      }
      if (data.ebookExportRequiresPurchase !== undefined) {
        formData.append("ebookExportRequiresPurchase", data.ebookExportRequiresPurchase.toString());
      }
      if (data.enableKindleExport !== undefined) {
        formData.append("enableKindleExport", data.enableKindleExport.toString());
      }
      if (data.kindleExportRequiresPurchase !== undefined) {
        formData.append("kindleExportRequiresPurchase", data.kindleExportRequiresPurchase.toString());
      }
      if (data.bookLanguage) {
        formData.append("bookLanguage", data.bookLanguage);
      }
      if (data.price) {
        formData.append("price", data.price);
      }
      if (data.dialogueDelay !== undefined) {
        formData.append("dialogueDelay", (data.dialogueDelay * 1000).toString());
      }
      if (data.templateId) {
        formData.append("templateId", data.templateId);
      }
      data.coverFiles.forEach(file => {
        formData.append("coverImageFiles", file);
      });
      if (data.coverImages.length > 0) {
        formData.append("coverImagesMetadata", JSON.stringify(data.coverImages));
      }
      return fetch("/api/books", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Book created successfully!" });
      setIsCreatingBook(false);
      setSelectedTemplateForBook(null);
    },
    onError: () => {
      toast({ title: "Failed to create book", variant: "destructive" });
    },
  });

  const updateBookMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { 
      title: string;
      description?: string | null;
      coverImages: Image[]; 
      coverFiles: File[]; 
      isPublic: boolean;
      backgroundColor?: string;
      accessType?: string;
      readLimitType?: string | null;
      maxReads?: number | null;
      maxPages?: number | null;
      enablePdfExport?: boolean;
      pdfExportRequiresPurchase?: boolean;
      enableEbookExport?: boolean;
      ebookExportRequiresPurchase?: boolean;
      enableKindleExport?: boolean;
      kindleExportRequiresPurchase?: boolean;
      category?: string | null;
      tags?: string[];
      bookLanguage?: string | null;
      price?: string | null;
      dialogueDelay?: number;
    } }) => {
      const formData = new FormData();
      formData.append("title", data.title);
      formData.append("description", data.description || "");
      formData.append("isPublic", data.isPublic.toString());
      if (data.backgroundColor) {
        formData.append("backgroundColor", data.backgroundColor);
      }
      formData.append("category", data.category || "");
      formData.append("tags", JSON.stringify(data.tags || []));
      if (data.accessType) {
        formData.append("accessType", data.accessType);
      }
      if (data.readLimitType) {
        formData.append("readLimitType", data.readLimitType);
      } else {
        formData.append("readLimitType", "");
      }
      if (data.maxReads !== null && data.maxReads !== undefined) {
        formData.append("maxReads", data.maxReads.toString());
      }
      if (data.maxPages !== null && data.maxPages !== undefined) {
        formData.append("maxPages", data.maxPages.toString());
      }
      if (data.enablePdfExport !== undefined) {
        formData.append("enablePdfExport", data.enablePdfExport.toString());
      }
      if (data.pdfExportRequiresPurchase !== undefined) {
        formData.append("pdfExportRequiresPurchase", data.pdfExportRequiresPurchase.toString());
      }
      if (data.enableEbookExport !== undefined) {
        formData.append("enableEbookExport", data.enableEbookExport.toString());
      }
      if (data.ebookExportRequiresPurchase !== undefined) {
        formData.append("ebookExportRequiresPurchase", data.ebookExportRequiresPurchase.toString());
      }
      if (data.enableKindleExport !== undefined) {
        formData.append("enableKindleExport", data.enableKindleExport.toString());
      }
      if (data.kindleExportRequiresPurchase !== undefined) {
        formData.append("kindleExportRequiresPurchase", data.kindleExportRequiresPurchase.toString());
      }
      if (data.bookLanguage) {
        formData.append("bookLanguage", data.bookLanguage);
      }
      if (data.price) {
        formData.append("price", data.price);
      }
      if (data.dialogueDelay !== undefined) {
        formData.append("dialogueDelay", (data.dialogueDelay * 1000).toString());
      }
      data.coverFiles.forEach(file => {
        formData.append("coverImageFiles", file);
      });
      if (data.coverImages.length > 0) {
        formData.append("coverImagesMetadata", JSON.stringify(data.coverImages));
      }
      return fetch(`/api/books/${id}`, {
        method: "PATCH",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Book updated successfully!" });
      setEditingBook(null);
    },
    onError: () => {
      toast({ title: "Failed to update book", variant: "destructive" });
    },
  });

  const deleteBookMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/books/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Book deleted successfully!" });
      if (selectedBook?.id === editingBook?.id) {
        setSelectedBook(null);
      }
    },
  });

  const unlockBookMutation = useMutation({
    mutationFn: async (id: string) => {
      const formData = new FormData();
      formData.append("isPublic", "false");
      formData.append("approvalStatus", "draft");
      return fetch(`/api/books/${id}`, {
        method: "PATCH",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async (updatedBook: Book) => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"], refetchType: 'active' });
      
      // Update local state if the unlocked book is currently selected or being edited
      if (selectedBook?.id === updatedBook.id) {
        setSelectedBook(updatedBook);
      }
      if (editingBook?.id === updatedBook.id) {
        setEditingBook(updatedBook);
      }
      
      toast({ title: "Book unlocked for editing!" });
    },
    onError: () => {
      toast({ title: "Failed to unlock book", variant: "destructive" });
    },
  });

  // Section mutations
  const createSectionMutation = useMutation({
    mutationFn: async (data: { bookId: string; title: string; order: number; images: Image[]; imageFiles: File[]; displaySectionPage?: boolean; backgroundColor?: string }) => {
      const formData = new FormData();
      formData.append("bookId", data.bookId);
      formData.append("title", data.title);
      formData.append("order", data.order.toString());
      if (data.displaySectionPage !== undefined) {
        formData.append("displaySectionPage", data.displaySectionPage.toString());
      }
      if (data.backgroundColor) {
        formData.append("backgroundColor", data.backgroundColor);
      }
      data.imageFiles.forEach(file => {
        formData.append("imageFiles", file);
      });
      if (data.images.length > 0) {
        formData.append("imagesMetadata", JSON.stringify(data.images));
      }
      return fetch("/api/sections", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      if (selectedBook?.id) {
        await queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook.id, "sections"] });
        await queryClient.refetchQueries({ queryKey: ["/api/books", selectedBook.id, "sections"], type: "all" });
      }
      toast({ title: "Section created successfully!" });
      setIsCreatingSection(false);
    },
    onError: () => {
      toast({ title: "Failed to create section", variant: "destructive" });
    },
  });

  const updateSectionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { bookId: string; title: string; order: number; images: Image[]; imageFiles: File[]; displaySectionPage?: boolean; backgroundColor?: string } }) => {
      const formData = new FormData();
      formData.append("title", data.title);
      formData.append("order", data.order.toString());
      if (data.displaySectionPage !== undefined) {
        formData.append("displaySectionPage", data.displaySectionPage.toString());
      }
      if (data.backgroundColor) {
        formData.append("backgroundColor", data.backgroundColor);
      }
      data.imageFiles.forEach(file => {
        formData.append("imageFiles", file);
      });
      formData.append("imagesMetadata", JSON.stringify(data.images));
      return fetch(`/api/sections/${id}`, {
        method: "PATCH",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"], refetchType: 'active' });
      if (selectedBook?.id) {
        await queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook.id, "sections"], refetchType: 'active' });
      }
      toast({ title: "Section updated successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to update section", variant: "destructive" });
    },
  });

  const deleteSectionMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/sections/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      if (selectedBook?.id) {
        await queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook.id, "sections"] });
        await queryClient.refetchQueries({ queryKey: ["/api/books", selectedBook.id, "sections"], type: "all" });
      }
      toast({ title: "Section deleted successfully!" });
      if (selectedSection?.id === editingSection?.id) {
        setSelectedSection(null);
      }
    },
  });

  // Section Page mutations
  const createPageMutation = useMutation({
    mutationFn: async (data: { sectionId: string; pageNumber: number; content: string; images: Image[]; imageFiles: File[]; audioSegments: any[]; soundButtons: any[]; backgroundColor?: string }) => {
      const formData = new FormData();
      formData.append("sectionId", data.sectionId);
      formData.append("pageNumber", data.pageNumber.toString());
      formData.append("content", data.content);
      data.imageFiles.forEach(file => {
        formData.append("imageFiles", file);
      });
      if (data.images.length > 0) {
        formData.append("imagesMetadata", JSON.stringify(data.images));
      }
      if (data.audioSegments) {
        formData.append("audioSegments", JSON.stringify(data.audioSegments));
      }
      if (data.soundButtons) {
        formData.append("soundButtons", JSON.stringify(data.soundButtons));
      }
      if (data.backgroundColor !== undefined) {
        formData.append("backgroundColor", data.backgroundColor);
      }
      return fetch("/api/section-pages", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      await queryClient.refetchQueries({ queryKey: ["/api/sections"], type: "all" });
      if (selectedSection?.id) {
        await queryClient.invalidateQueries({ queryKey: ["/api/sections", selectedSection.id, "pages"] });
        await queryClient.refetchQueries({ queryKey: ["/api/sections", selectedSection.id, "pages"], type: "all" });
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook?.id, "all-pages"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books", selectedBook?.id, "all-pages"], type: "all" });
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Page saved successfully!" });
      setIsCreatingPage(false);
      setEditingPage(null);
    },
  });

  const updatePageMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { sectionId: string; pageNumber: number; content: string; images: Image[]; imageFiles: File[]; audioSegments: any[]; soundButtons: any[]; backgroundColor?: string } }) => {
      const formData = new FormData();
      formData.append("pageNumber", data.pageNumber.toString());
      formData.append("content", data.content);
      data.imageFiles.forEach(file => {
        formData.append("imageFiles", file);
      });
      formData.append("imagesMetadata", JSON.stringify(data.images));
      if (data.audioSegments) {
        formData.append("audioSegments", JSON.stringify(data.audioSegments));
      }
      if (data.soundButtons) {
        formData.append("soundButtons", JSON.stringify(data.soundButtons));
      }
      if (data.backgroundColor !== undefined) {
        formData.append("backgroundColor", data.backgroundColor);
      }
      return fetch(`/api/section-pages/${id}`, {
        method: "PATCH",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      await queryClient.refetchQueries({ queryKey: ["/api/sections"], type: "all" });
      if (selectedSection?.id) {
        await queryClient.invalidateQueries({ queryKey: ["/api/sections", selectedSection.id, "pages"] });
        await queryClient.refetchQueries({ queryKey: ["/api/sections", selectedSection.id, "pages"], type: "all" });
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook?.id, "all-pages"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books", selectedBook?.id, "all-pages"], type: "all" });
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Page updated successfully!" });
      setIsCreatingPage(false);
      setEditingPage(null);
    },
  });

  const deletePageMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/section-pages/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      await queryClient.refetchQueries({ queryKey: ["/api/sections"], type: "all" });
      if (selectedSection?.id) {
        await queryClient.invalidateQueries({ queryKey: ["/api/sections", selectedSection.id, "pages"] });
        await queryClient.refetchQueries({ queryKey: ["/api/sections", selectedSection.id, "pages"], type: "all" });
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/books", selectedBook?.id, "all-pages"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books", selectedBook?.id, "all-pages"], type: "all" });
      await queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      await queryClient.refetchQueries({ queryKey: ["/api/books"], type: "all" });
      toast({ title: "Page deleted successfully!" });
    },
  });

  // Character mutations
  const createCharacterMutation = useMutation({
    mutationFn: async (name: string) => {
      return apiRequest("POST", "/api/characters", { name });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/characters"] });
      toast({ title: "Character added successfully!" });
    },
  });

  const deleteCharacterMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/characters/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/characters"] });
      toast({ title: "Character deleted successfully!" });
    },
  });

  // Sound effect mutations
  const createSoundEffectMutation = useMutation({
    mutationFn: async ({ name, file }: { name: string; file: File }) => {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("sound", file);
      return fetch("/api/sound-effects", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/sound-effects"] });
      toast({ title: "Sound effect added successfully!" });
    },
  });

  const deleteSoundEffectMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/sound-effects/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["/api/sound-effects"] });
      toast({ title: "Sound effect deleted successfully!" });
    },
  });

  // Preview mode: Fetch all pages for the selected or editing book
  const previewBookId = selectedBook?.id || editingBook?.id;
  const { data: previewPages = [] } = useQuery<ReaderPage[]>({
    queryKey: ["/api/books", previewBookId, "pages"],
    queryFn: async () => {
      if (!previewBookId) return [];
      const res = await fetch(`/api/books/${previewBookId}/pages`);
      return res.json();
    },
    enabled: !!previewBookId && isPreviewMode,
  });

  // Analyze narration across all pages for preview mode
  const previewNarrationInfo = useMemo(() => {
    if (previewPages.length === 0) return { type: 'none' as const, voiceId: null, isConsistent: true };
    
    let hasSpeechify = false;
    let hasAudioFile = false;
    let speechifyVoiceId: string | null = null;
    let totalDialogueBoxes = 0;
    let dialogueBoxesWithNarration = 0;
    let dialogueBoxesEnabledNarration = 0;
    
    for (const page of previewPages) {
      const legacySegments = page.audioSegments || [];
      const dialogueImages = (page.images || []).filter(img => img.isDialogueBox);
      
      for (const segment of legacySegments) {
        totalDialogueBoxes++;
        if (segment.useNarration) {
          dialogueBoxesEnabledNarration++;
          if (segment.voiceFileUrl) {
            hasAudioFile = true;
            dialogueBoxesWithNarration++;
          }
        }
      }
      
      for (const img of dialogueImages) {
        totalDialogueBoxes++;
        if (img.useNarration) {
          dialogueBoxesEnabledNarration++;
          if (img.voiceSourceType === 'speechify_voice' && img.speechifyVoiceId) {
            hasSpeechify = true;
            dialogueBoxesWithNarration++;
            if (!speechifyVoiceId) speechifyVoiceId = img.speechifyVoiceId;
          } else if (img.voiceSourceType === 'audio_file' && img.voiceFileUrl) {
            hasAudioFile = true;
            dialogueBoxesWithNarration++;
          }
        }
      }
    }
    
    if (totalDialogueBoxes === 0) {
      return { type: 'none' as const, voiceId: null, isConsistent: true };
    }
    
    if (dialogueBoxesEnabledNarration === 0) {
      return { type: 'none' as const, voiceId: null, isConsistent: true };
    }
    
    const allEnabledHaveAssets = dialogueBoxesWithNarration === dialogueBoxesEnabledNarration;
    const allBoxesHaveNarration = dialogueBoxesEnabledNarration === totalDialogueBoxes;
    const noMixedTypes = !(hasSpeechify && hasAudioFile);
    const isConsistent = allEnabledHaveAssets && allBoxesHaveNarration && noMixedTypes;
    
    if (isConsistent && hasSpeechify) {
      return { type: 'speechify' as const, voiceId: speechifyVoiceId, isConsistent: true };
    } else if (isConsistent && hasAudioFile) {
      return { type: 'audio_file' as const, voiceId: null, isConsistent: true };
    } else {
      return { type: 'none' as const, voiceId: null, isConsistent: false };
    }
  }, [previewPages]);

  // Audio playback functions for preview mode
  const handleReadPage = () => {
    const currentPageData = previewPages.find((p) => p.pageNumber === previewCurrentPage);
    if (!currentPageData?.audioSegments || currentPageData.audioSegments.length === 0) return;

    const sorted = [...currentPageData.audioSegments].sort((a, b) => (a.order || 0) - (b.order || 0));
    sortedSegmentsRef.current = sorted;
    currentAudioIndexRef.current = 0;
    playNextSegment();
  };

  const playNextSegment = () => {
    if (currentAudioIndexRef.current >= sortedSegmentsRef.current.length) {
      setIsPlayingAudio(false);
      setCurrentPlayingIndex(-1);
      return;
    }

    const segment = sortedSegmentsRef.current[currentAudioIndexRef.current];
    setCurrentPlayingIndex(currentAudioIndexRef.current);
    setIsPlayingAudio(true);

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    const audio = new Audio(segment.voiceFileUrl);
    audioRef.current = audio;

    audio.onended = () => {
      currentAudioIndexRef.current++;
      playNextSegment();
    };

    audio.play();
  };

  const handleStopNarration = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    // Clean up word highlighting
    if (wordHighlightCleanupRef.current) {
      wordHighlightCleanupRef.current();
      wordHighlightCleanupRef.current = null;
    }
    setIsPlayingAudio(false);
    setCurrentPlayingIndex(-1);
    setCurrentWordIndex(-1);
    
    // Clear highlighted dialogue images
    setHighlightedDialogueImages(new Map());
  };

  const handleSoundButtonClick = (soundButton: SoundButton) => {
    const sound = soundEffects.find(s => s.id === soundButton.soundEffectId);
    if (sound?.fileUrl) {
      const audio = new Audio(sound.fileUrl);
      audio.play();
    }
  };

  const handleDialogueBoxClick = async (index: number) => {
    // Click-to-play disabled - narration off mode should not allow clicking dialogue boxes
    return;
  };

  const handleDialogueBoxClickDisabled = async (index: number) => {
    if (narrationMode === "off") {
      const currentPageData = previewPages.find((p) => p.pageNumber === previewCurrentPage);
      if (!currentPageData) return;

      // Combine both audio segments and dialogue box images
      const legacySegments = (currentPageData.audioSegments || []).map(seg => ({
        ...seg,
        isLegacy: true,
      }));
      const imageSegments = (currentPageData.images || [])
        .filter(img => img.isDialogueBox)
        .map(img => ({
          ...img,
          text: img.dialogueText,
          isLegacy: false,
        }));
      
      const allDialogues = [...legacySegments, ...imageSegments].sort((a, b) => (a.order || 0) - (b.order || 0));
      const dialogue = allDialogues[index];
      if (!dialogue) return;

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      // Clean up previous word highlighting
      if (wordHighlightCleanupRef.current) {
        wordHighlightCleanupRef.current();
        wordHighlightCleanupRef.current = null;
      }

      setCurrentPlayingIndex(index);
      setIsPlayingAudio(true);
      setCurrentWordIndex(-1);

      // Handle Speechify voice
      if (!dialogue.isLegacy && 'voiceSourceType' in dialogue && dialogue.voiceSourceType === "speechify_voice" && 'speechifyVoiceId' in dialogue && dialogue.speechifyVoiceId && dialogue.text) {
        try {
          const plainText = dialogue.text.replace(/<[^>]*>/g, '');
          const words = plainText.trim().split(/\s+/).filter(w => w.length > 0);
          
          // Generate highlighted dialogue box images if this is a dialogue box with words
          if (words.length > 0 && !highlightedDialogueImages.has(index) && !dialogue.isLegacy) {
            try {
              const highlightedUrls = await generateHighlightedDialogueBoxes({
                text: dialogue.text,
                characterId: dialogue.characterId || null,
                characterName: ('characterName' in dialogue ? dialogue.characterName as string | undefined : undefined),
                useNarration: dialogue.useNarration || false,
                borderColor: dialogue.borderColor || "#000000",
                fontFamily: dialogue.fontFamily || "Arial",
                fontColor: dialogue.fontColor || "#000000",
                fontSize: dialogue.fontSize || 16,
                width: dialogue.width || 300,
                height: dialogue.height || 100,
                orderNumber: dialogue.order,
                hideOrderNumber: dialogue.hideOrderNumber || false,
                backgroundColor: dialogue.backgroundColor || "rgba(255, 255, 255, 0.9)",
              });
              
              setHighlightedDialogueImages(prev => {
                const newMap = new Map(prev);
                newMap.set(index, highlightedUrls);
                return newMap;
              });
            } catch (err) {
              console.error("Failed to generate highlighted dialogue boxes:", err);
            }
          }
          
          const response = await fetch("/api/speechify/stream", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              input: plainText,
              voice_id: dialogue.speechifyVoiceId,
            }),
          });

          if (!response.ok) throw new Error("Failed to fetch audio");

          const blob = await response.blob();
          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          audioRef.current = audio;

          // Start word highlighting if this has words
          if (words.length > 0) {
            wordHighlightCleanupRef.current = scheduleWordHighlights(
              audio,
              words,
              (wordIdx) => setCurrentWordIndex(wordIdx)
            );
          }

          audio.onended = () => {
            if (wordHighlightCleanupRef.current) {
              wordHighlightCleanupRef.current();
              wordHighlightCleanupRef.current = null;
            }
            setIsPlayingAudio(false);
            setCurrentPlayingIndex(-1);
            setCurrentWordIndex(-1);
            URL.revokeObjectURL(audioUrl);
          };

          audio.play();
        } catch (error) {
          console.error("Failed to play Speechify audio:", error);
          setIsPlayingAudio(false);
          setCurrentPlayingIndex(-1);
        }
      } 
      // Handle uploaded audio file
      else if (dialogue.voiceFileUrl) {
        const audio = new Audio(dialogue.voiceFileUrl);
        audioRef.current = audio;

        // Start word highlighting for uploaded audio too
        if (dialogue.text) {
          const words = dialogue.text.replace(/<[^>]*>/g, '').trim().split(/\s+/).filter(w => w.length > 0);
          
          if (words.length > 0) {
            wordHighlightCleanupRef.current = scheduleWordHighlights(
              audio,
              words,
              (wordIdx) => setCurrentWordIndex(wordIdx)
            );
          }
          
          audio.onended = () => {
            if (wordHighlightCleanupRef.current) {
              wordHighlightCleanupRef.current();
              wordHighlightCleanupRef.current = null;
            }
            setIsPlayingAudio(false);
            setCurrentPlayingIndex(-1);
            setCurrentWordIndex(-1);
          };
        } else {
          audio.onended = () => {
            setIsPlayingAudio(false);
            setCurrentPlayingIndex(-1);
            setCurrentWordIndex(-1);
          };
        }

        audio.play();
      }
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation("/")}
              data-testid="button-back"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <h1 className="font-heading text-3xl">Story Management</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm">
              <span className="text-muted-foreground">Logged in as: </span>
              <span className="font-medium" data-testid="text-user-email">{user.email}</span>
              {user.isAdmin && (
                <span className="ml-2 text-xs bg-primary text-primary-foreground px-2 py-1 rounded" data-testid="badge-admin">
                  Admin
                </span>
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" data-testid="button-user-menu">
                  <User className="w-4 h-4 mr-2" />
                  Menu
                  <ChevronDown className="w-4 h-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {isAdmin && (
                  <>
                    <DropdownMenuItem 
                      onClick={() => {
                        setShowReportBuilder(true);
                        setSelectedBook(null);
                        setEditingBook(null);
                        setIsCreatingBook(false);
                      }}
                      data-testid="menu-report-builder"
                    >
                      <BarChart3 className="w-4 h-4 mr-2" />
                      Report Builder
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem onClick={handleLogout} data-testid="menu-logout">
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {showReportBuilder ? (
          <div>
            <Button
              variant="outline"
              onClick={() => setShowReportBuilder(false)}
              className="mb-4"
              data-testid="button-back-to-management"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Story Management
            </Button>
            <ReportBuilder />
          </div>
        ) : (
          <Tabs defaultValue="books" className="space-y-6">
            <TabsList>
              <TabsTrigger value="books" data-testid="tab-books">Books</TabsTrigger>
              <TabsTrigger value="voices" data-testid="tab-voices">Characters</TabsTrigger>
              <TabsTrigger value="sounds" data-testid="tab-sounds">Sound Effects</TabsTrigger>
              <TabsTrigger value="images" data-testid="tab-images">My Images</TabsTrigger>
            </TabsList>

          <TabsContent value="books" className="space-y-6">
            {!selectedBook && !isCreatingBook && !editingBook && (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="font-heading text-xl">Books</h2>
                  <Button onClick={() => setShowTemplateChoice(true)} data-testid="button-create-book">
                    <Plus className="w-4 h-4 mr-2" />
                    Create Book
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {books.map((book) => (
                    <Card key={book.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-heading text-lg">{book.title}</h3>
                        </div>
                      </div>
                      {book.coverImages && book.coverImages.length > 0 && (
                        <img
                          src={book.coverImages[0].url}
                          alt={book.title}
                          className="w-full h-32 object-cover rounded"
                        />
                      )}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedBook(book)}
                          data-testid={`button-manage-book-${book.id}`}
                        >
                          <BookOpen className="w-4 h-4 mr-2" />
                          Manage Sections
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingBook(book)}
                          disabled={book.approvalStatus === "approved"}
                          data-testid={`button-edit-book-${book.id}`}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteBookMutation.mutate(book.id)}
                          data-testid={`button-delete-book-${book.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                      {book.approvalStatus === "approved" && (
                        <div className="pt-2 border-t">
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full"
                            onClick={() => unlockBookMutation.mutate(book.id)}
                            disabled={unlockBookMutation.isPending}
                            data-testid={`button-unlock-book-${book.id}`}
                          >
                            <Unlock className="w-4 h-4 mr-2" />
                            Unlock Book
                          </Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {isCreatingBook && (
              <CoverEditor
                templateId={selectedTemplateForBook || undefined}
                onSave={(data) => createBookMutation.mutate({ ...data, templateId: selectedTemplateForBook })}
                onCancel={() => {
                  setIsCreatingBook(false);
                  setSelectedTemplateForBook(null);
                }}
              />
            )}

            {editingBook && !isPreviewMode && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-heading text-xl">Edit Book Cover</h2>
                  <Button onClick={() => {
                    setSelectedBook(editingBook);
                    setIsPreviewMode(true);
                  }} variant="outline" data-testid="button-preview-from-cover">
                    <Eye className="w-4 h-4 mr-2" />
                    Preview Book
                  </Button>
                </div>
                <CoverEditor
                  book={editingBook}
                  onSave={(data) => updateBookMutation.mutate({ id: editingBook.id, data })}
                  onCancel={() => setEditingBook(null)}
                />
              </div>
            )}

            {selectedBook && !selectedSection && !isCreatingSection && !editingSection && !isPreviewMode && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedBook(null)}
                    data-testid="button-back-to-books"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
                  <h2 className="font-heading text-xl">{selectedBook.title} - Sections</h2>
                </div>
                <div className="flex justify-end gap-2 mb-4">
                  <Button onClick={() => setIsPreviewMode(true)} variant="outline" data-testid="button-preview-book">
                    <Eye className="w-4 h-4 mr-2" />
                    Preview Book
                  </Button>
                  <Button 
                    onClick={() => setIsCreatingSection(true)} 
                    disabled={selectedBook.approvalStatus === "approved"}
                    data-testid="button-create-section"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create Section
                  </Button>
                </div>
                {selectedBook.approvalStatus === "approved" && (
                  <Card className="mb-4 bg-muted/50">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">
                          This book is locked for editing as it has been approved for public display.
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => unlockBookMutation.mutate(selectedBook.id)}
                          disabled={unlockBookMutation.isPending}
                          data-testid="button-unlock-book"
                        >
                          <Unlock className="w-4 h-4 mr-2" />
                          Unlock Book
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sections.sort((a, b) => a.order - b.order).map((section) => (
                    <Card key={section.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-heading text-lg">{section.title}</h3>
                          <p className="text-sm text-muted-foreground">Order: {section.order}</p>
                        </div>
                      </div>
                      {section.images && section.images.length > 0 && (
                        <img
                          src={section.images[0].url}
                          alt={section.title}
                          className="w-full h-32 object-cover rounded"
                        />
                      )}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelectedSection(section)}
                          data-testid={`button-manage-section-${section.id}`}
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Manage Pages
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingSection(section)}
                          disabled={selectedBook.approvalStatus === "approved"}
                          data-testid={`button-edit-section-${section.id}`}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deleteSectionMutation.mutate(section.id)}
                          disabled={selectedBook.approvalStatus === "approved"}
                          data-testid={`button-delete-section-${section.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {isCreatingSection && selectedBook && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setIsCreatingSection(false)}
                      data-testid="button-back-to-sections"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <h2 className="font-heading text-xl">Create Section</h2>
                  </div>
                  <Button onClick={() => {
                    setIsPreviewMode(true);
                  }} variant="outline" data-testid="button-preview-from-section-create">
                    <Eye className="w-4 h-4 mr-2" />
                    Preview Book
                  </Button>
                </div>
                <SectionEditor
                  bookId={selectedBook.id}
                  templateId={selectedBook.templateId || undefined}
                  defaultOrder={(sections.length || 0) + 1}
                  onSave={(data) => createSectionMutation.mutate(data)}
                  onCancel={() => setIsCreatingSection(false)}
                />
              </div>
            )}

            {editingSection && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditingSection(null)}
                      data-testid="button-back-to-sections"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </Button>
                    <h2 className="font-heading text-xl">Edit Section</h2>
                  </div>
                  <Button onClick={() => {
                    setIsPreviewMode(true);
                  }} variant="outline" data-testid="button-preview-from-section-edit">
                    <Eye className="w-4 h-4 mr-2" />
                    Preview Book
                  </Button>
                </div>
                <SectionEditor
                  section={editingSection}
                  bookId={editingSection.bookId}
                  templateId={selectedBook?.templateId || undefined}
                  onSave={(data) => updateSectionMutation.mutate({ id: editingSection.id, data })}
                  onCancel={() => setEditingSection(null)}
                />
              </div>
            )}

            {selectedSection && !isCreatingPage && !editingPage && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelectedSection(null)}
                    data-testid="button-back-to-sections"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
                  <h2 className="font-heading text-xl">{selectedSection.title} - Pages</h2>
                </div>
                <div className="flex justify-end mb-4">
                  <Button 
                    onClick={() => setIsCreatingPage(true)} 
                    disabled={selectedBook?.approvalStatus === "approved"}
                    data-testid="button-create-page"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Create Page
                  </Button>
                </div>
                {selectedBook?.approvalStatus === "approved" && (
                  <Card className="mb-4 bg-muted/50">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">
                          This book is locked for editing as it has been approved for public display.
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => unlockBookMutation.mutate(selectedBook.id)}
                          disabled={unlockBookMutation.isPending}
                          data-testid="button-unlock-book-pages"
                        >
                          <Unlock className="w-4 h-4 mr-2" />
                          Unlock Book
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {sectionPages.sort((a, b) => a.pageNumber - b.pageNumber).map((page) => (
                    <Card key={page.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-heading text-lg">Page {page.pageNumber}</h3>
                          <p className="text-sm text-muted-foreground line-clamp-2">{page.content}</p>
                        </div>
                      </div>
                      {page.images && page.images.length > 0 && (
                        <img
                          src={page.images[0].url}
                          alt={`Page ${page.pageNumber}`}
                          className="w-full h-32 object-cover rounded"
                        />
                      )}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingPage(page)}
                          disabled={selectedBook?.approvalStatus === "approved"}
                          data-testid={`button-edit-page-${page.id}`}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => deletePageMutation.mutate(page.id)}
                          disabled={selectedBook?.approvalStatus === "approved"}
                          data-testid={`button-delete-page-${page.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {(isCreatingPage || editingPage) && selectedSection && (
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setIsCreatingPage(false);
                      setEditingPage(null);
                    }}
                    data-testid="button-back-to-pages"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
                  <h2 className="font-heading text-xl">{editingPage ? "Edit Page" : "Create Page"}</h2>
                </div>
                <SectionPageEditor
                  key={editingPage?.id || 'new'}
                  page={editingPage || undefined}
                  sectionId={selectedSection.id}
                  templateId={selectedBook?.templateId || undefined}
                  nextPageNumber={isCreatingPage ? (allBookPages.length > 0 ? Math.max(...allBookPages.map(p => p.pageNumber)) + 1 : 1) : undefined}
                  characters={characters}
                  soundEffects={soundEffects}
                  onSave={(data) => {
                    if (editingPage) {
                      updatePageMutation.mutate({ id: editingPage.id, data });
                    } else {
                      createPageMutation.mutate(data);
                    }
                  }}
                  onCancel={() => {
                    setIsCreatingPage(false);
                    setEditingPage(null);
                  }}
                />
              </div>
            )}

            {/* Preview Mode - Book Reading View */}
            {isPreviewMode && (selectedBook || editingBook) && (
              <div className="fixed inset-0 z-50 bg-background flex">
                <div className={isPreviewSidebarCollapsed ? "w-auto" : "w-full lg:w-2/5"}>
                  <BookSidebar
                    book={selectedBook || editingBook!}
                    pages={previewPages}
                    currentPage={previewCurrentPage}
                    onPageSelect={setPreviewCurrentPage}
                    onClose={() => {
                      setIsPreviewMode(false);
                      setPreviewCurrentPage(1);
                      setIsPreviewSidebarCollapsed(false);
                      handleStopNarration();
                      // If we came from cover editor, don't clear selectedBook
                      if (!editingBook) {
                        // We're in sections view, keep selectedBook
                      } else {
                        // We're in cover editor, clear selectedBook to go back to editor
                        setSelectedBook(null);
                      }
                    }}
                    narrationMode={narrationMode}
                    onNarrationModeChange={setNarrationMode}
                    onCollapseChange={setIsPreviewSidebarCollapsed}
                    narrationInfo={previewNarrationInfo}
                  />
                </div>
                <div className="flex-1">
                  <PageTurner
                    pages={previewPages}
                    currentPage={previewCurrentPage}
                    onPageChange={setPreviewCurrentPage}
                    onReadPage={handleReadPage}
                    onStopNarration={handleStopNarration}
                    isPlayingAudio={isPlayingAudio}
                    currentPlayingIndex={currentPlayingIndex}
                    currentWordIndex={currentWordIndex}
                    onSoundButtonClick={handleSoundButtonClick}
                    characters={characters}
                    narrationMode={narrationMode}
                    onDialogueBoxClick={handleDialogueBoxClick}
                    highlightedDialogueImages={highlightedDialogueImages}
                  />
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="voices">
            <VoiceLibrary
              characters={characters}
              onAddCharacter={(name: string) => createCharacterMutation.mutate(name)}
              onRemoveCharacter={(id: string) => deleteCharacterMutation.mutate(id)}
              onPlayVoice={(voiceUrl: string) => {
                const audio = new Audio(voiceUrl);
                audio.play();
              }}
            />
          </TabsContent>

          <TabsContent value="sounds">
            <SoundEffectsLibrary
              soundEffects={soundEffects}
              onAddSoundEffect={(name: string, file: File) => createSoundEffectMutation.mutate({ name, file })}
              onRemoveSoundEffect={(id: string) => deleteSoundEffectMutation.mutate(id)}
              onPlaySound={(soundUrl: string) => {
                const audio = new Audio(soundUrl);
                audio.play();
              }}
            />
          </TabsContent>

          <TabsContent value="images">
            <ImageBank />
          </TabsContent>
        </Tabs>
        )}
      </div>

      {/* Template Choice Dialog */}
      <Dialog open={showTemplateChoice} onOpenChange={setShowTemplateChoice}>
        <DialogContent data-testid="dialog-template-choice">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">Create New Book</DialogTitle>
            <DialogDescription>
              Choose how you want to start your new book
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card 
              className="p-6 cursor-pointer hover-elevate flex flex-col items-center justify-center text-center gap-3"
              onClick={() => {
                setShowTemplateChoice(false);
                setSelectedTemplateForBook(null);
                setIsCreatingBook(true);
              }}
              data-testid="button-create-from-scratch"
            >
              <Plus className="w-10 h-10 text-muted-foreground" />
              <div>
                <h3 className="font-heading text-lg">Create from Scratch</h3>
                <p className="text-sm text-muted-foreground">Start with a blank canvas</p>
              </div>
            </Card>
            <Card 
              className="p-6 cursor-pointer hover-elevate flex flex-col items-center justify-center text-center gap-3"
              onClick={() => {
                setShowTemplateChoice(false);
                // Show template list in dialog format
                if (templates.length === 0) {
                  setShowUploadTemplate(true);
                  toast({
                    title: "No templates available",
                    description: "Upload a template to get started",
                  });
                } else {
                  // Show template selection UI within cover editor creation
                  setSelectedTemplateForBook(templates[0]?.id || null);
                  setIsCreatingBook(true);
                }
              }}
              data-testid="button-create-from-template"
            >
              <Layout className="w-10 h-10 text-muted-foreground" />
              <div>
                <h3 className="font-heading text-lg">Create from Template</h3>
                <p className="text-sm text-muted-foreground">Use pre-made assets</p>
              </div>
            </Card>
          </div>
          <div className="pt-4 border-t mt-4">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                setShowTemplateChoice(false);
                setShowUploadTemplate(true);
              }}
              data-testid="button-upload-template"
            >
              <FileArchive className="w-4 h-4 mr-2" />
              Upload Template (ZIP)
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Template Dialog */}
      <Dialog open={showUploadTemplate} onOpenChange={setShowUploadTemplate}>
        <DialogContent data-testid="dialog-upload-template">
          <DialogHeader>
            <DialogTitle className="font-heading text-2xl">Upload Template</DialogTitle>
            <DialogDescription>
              Upload a ZIP file with folders: Borders, Backgrounds, Characters, Additional Images
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="template-zip">Template ZIP File</Label>
              <div className="mt-2">
                <label
                  htmlFor="template-zip"
                  className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
                >
                  <FileArchive className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {templateZipFile ? templateZipFile.name : "Select ZIP file"}
                  </span>
                </label>
                <input
                  id="template-zip"
                  type="file"
                  accept=".zip"
                  onChange={(e) => setTemplateZipFile(e.target.files?.[0] || null)}
                  className="hidden"
                  data-testid="input-template-zip"
                />
              </div>
            </div>

            <div className="bg-muted p-3 rounded-md">
              <p className="text-xs text-muted-foreground">
                <strong>ZIP Structure:</strong><br />
                TemplateName.zip<br />
                ├── Borders/<br />
                ├── Backgrounds/<br />
                ├── Characters/<br />
                └── Additional Images/
              </p>
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowUploadTemplate(false);
                  setTemplateZipFile(null);
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (templateZipFile) {
                    const formData = new FormData();
                    formData.append("file", templateZipFile);
                    uploadTemplateMutation.mutate(formData);
                  }
                }}
                disabled={!templateZipFile || uploadTemplateMutation.isPending}
                data-testid="button-upload-template-confirm"
              >
                {uploadTemplateMutation.isPending ? "Uploading..." : "Upload Template"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
