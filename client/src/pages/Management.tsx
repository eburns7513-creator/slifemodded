import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Book, Character, SoundEffect, Page } from "@shared/schema";
import { BookManager } from "@/components/BookManager";
import { VoiceLibrary } from "@/components/VoiceLibrary";
import { SoundEffectsLibrary } from "@/components/SoundEffectsLibrary";
import { PageEditor } from "@/components/PageEditor";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Plus, Lock } from "lucide-react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const MANAGEMENT_PASSWORD = "Selas2019!#";

export default function Management() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [editingPage, setEditingPage] = useState<Page | null>(null);
  const [isCreatingPage, setIsCreatingPage] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");

  const { data: books = [], isLoading: booksLoading } = useQuery<Book[]>({
    queryKey: ["/api/books"],
  });

  const { data: characters = [], isLoading: charactersLoading } = useQuery<Character[]>({
    queryKey: ["/api/characters"],
  });

  const { data: soundEffects = [], isLoading: soundEffectsLoading } = useQuery<SoundEffect[]>({
    queryKey: ["/api/sound-effects"],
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

  // Book mutations
  const createBookMutation = useMutation({
    mutationFn: async ({ title, section, coverFile }: { title: string; section: string; coverFile: File | null }) => {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("section", section);
      if (coverFile) {
        formData.append("cover", coverFile);
      }
      return fetch("/api/books", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      toast({ title: "Book created successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to create book", variant: "destructive" });
    },
  });

  const updateBookMutation = useMutation({
    mutationFn: async ({ id, title, section, coverFile }: { id: string; title: string; section: string; coverFile: File | null }) => {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("section", section);
      if (coverFile) {
        formData.append("cover", coverFile);
      }
      return fetch(`/api/books/${id}`, {
        method: "PATCH",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      toast({ title: "Book updated successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to update book", variant: "destructive" });
    },
  });

  const deleteBookMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/books/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      toast({ title: "Book deleted successfully!" });
    },
  });

  // Character mutations
  const createCharacterMutation = useMutation({
    mutationFn: async ({ name, file }: { name: string; file: File }) => {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("voice", file);
      return fetch("/api/characters", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/characters"] });
      toast({ title: "Character added successfully!" });
    },
  });

  const deleteCharacterMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/characters/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/characters"] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sound-effects"] });
      toast({ title: "Sound effect added successfully!" });
    },
  });

  const deleteSoundEffectMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/sound-effects/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sound-effects"] });
      toast({ title: "Sound effect deleted successfully!" });
    },
  });

  // Page mutations
  const createPageMutation = useMutation({
    mutationFn: async (pageData: any) => {
      const formData = new FormData();
      formData.append("bookId", pageData.bookId);
      formData.append("pageNumber", pageData.pageNumber.toString());
      formData.append("content", pageData.content);
      if (pageData.audioSegments) {
        formData.append("audioSegments", JSON.stringify(pageData.audioSegments));
      }
      if (pageData.soundButtons) {
        formData.append("soundButtons", JSON.stringify(pageData.soundButtons));
      }
      if (pageData.imageFile) {
        formData.append("image", pageData.imageFile);
      }
      return fetch("/api/pages", {
        method: "POST",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({
        predicate: (query) => {
          const [first, , third] = query.queryKey;
          return first === "/api/books" && third === "pages";
        },
      });
      toast({ title: "Page saved successfully!" });
    },
  });

  const updatePageMutation = useMutation({
    mutationFn: async ({ id, pageData }: { id: string; pageData: any }) => {
      const formData = new FormData();
      if (pageData.pageNumber !== undefined) {
        formData.append("pageNumber", pageData.pageNumber.toString());
      }
      if (pageData.content) {
        formData.append("content", pageData.content);
      }
      if (pageData.audioSegments) {
        formData.append("audioSegments", JSON.stringify(pageData.audioSegments));
      }
      if (pageData.soundButtons) {
        formData.append("soundButtons", JSON.stringify(pageData.soundButtons));
      }
      if (pageData.imageFile) {
        formData.append("image", pageData.imageFile);
      }
      return fetch(`/api/pages/${id}`, {
        method: "PATCH",
        body: formData,
      }).then((res) => res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      queryClient.invalidateQueries({
        predicate: (query) => {
          const [first, , third] = query.queryKey;
          return first === "/api/books" && third === "pages";
        },
      });
      toast({ title: "Page updated successfully!" });
    },
  });

  const handleAddBook = (title: string, section: string, coverFile: File | null) => {
    createBookMutation.mutate({ title, section, coverFile });
  };

  const handleEditBook = (id: string, title: string, section: string, coverFile: File | null) => {
    updateBookMutation.mutate({ id, title, section, coverFile });
  };

  const handleRemoveBook = (id: string) => {
    deleteBookMutation.mutate(id);
  };

  const handleAddCharacter = (name: string, file: File) => {
    createCharacterMutation.mutate({ name, file });
  };

  const handleRemoveCharacter = (id: string) => {
    deleteCharacterMutation.mutate(id);
  };

  const handlePlayVoice = (voiceUrl: string) => {
    const audio = new Audio(voiceUrl);
    audio.play().catch(console.error);
  };

  const handleAddSoundEffect = (name: string, file: File) => {
    createSoundEffectMutation.mutate({ name, file });
  };

  const handleRemoveSoundEffect = (id: string) => {
    deleteSoundEffectMutation.mutate(id);
  };

  const handlePlaySound = (soundUrl: string) => {
    const audio = new Audio(soundUrl);
    audio.play().catch(console.error);
  };

  const handleSavePage = (pageData: Partial<Page> & { imageFile?: File | null }) => {
    if (editingPage) {
      updatePageMutation.mutate({ id: editingPage.id, pageData });
    } else {
      createPageMutation.mutate(pageData);
    }
    setIsCreatingPage(false);
    setEditingPage(null);
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === MANAGEMENT_PASSWORD) {
      setIsAuthenticated(true);
      setPasswordInput("");
    } else {
      toast({
        title: "Incorrect password",
        description: "Please try again.",
        variant: "destructive",
      });
      setPasswordInput("");
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-amber-100 to-orange-50">
        <Card className="w-full max-w-md p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
              <Lock className="w-8 h-8 text-primary" />
            </div>
            <h1 className="font-heading text-2xl mb-2">Content Management</h1>
            <p className="text-muted-foreground">Please enter the password to continue</p>
          </div>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <Input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter password"
                autoFocus
                data-testid="input-management-password"
              />
            </div>
            <Button type="submit" className="w-full" data-testid="button-submit-password">
              <Lock className="w-4 h-4 mr-2" />
              Unlock Management
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => setLocation("/")}
              data-testid="button-back-from-password"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Reading
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  if (selectedBook) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => {
                setSelectedBook(null);
                setIsCreatingPage(false);
                setEditingPage(null);
              }}
              data-testid="button-back-to-books"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Books
            </Button>
          </div>

          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="font-heading text-3xl">{selectedBook.title}</h1>
              <p className="text-muted-foreground">{selectedBook.section}</p>
            </div>
            {!isCreatingPage && !editingPage && (
              <Button onClick={() => setIsCreatingPage(true)} data-testid="button-create-page">
                <Plus className="w-4 h-4 mr-2" />
                Create Page
              </Button>
            )}
          </div>

          {isCreatingPage || editingPage ? (
            <PageEditor
              page={editingPage || undefined}
              characters={characters}
              soundEffects={soundEffects}
              onSave={handleSavePage}
              bookId={selectedBook.id}
            />
          ) : pagesLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-primary mx-auto mb-4" />
              <p className="text-muted-foreground">Loading pages...</p>
            </div>
          ) : (
            <div className="grid gap-4">
              <h2 className="font-heading text-xl">Pages</h2>
              {pages.length > 0 ? (
                pages.map((page) => (
                  <Card key={page.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <h3 className="font-heading">Page {page.pageNumber}</h3>
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {page.content}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => setEditingPage(page)}
                        data-testid={`button-edit-page-${page.id}`}
                      >
                        Edit
                      </Button>
                    </div>
                  </Card>
                ))
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No pages yet. Create your first page!
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  const isLoading = booksLoading || charactersLoading || soundEffectsLoading;

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="font-heading text-3xl">Content Management</h1>
            <Button
              variant="outline"
              onClick={() => setLocation("/")}
              data-testid="button-back-to-reading"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Reading
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary mx-auto mb-4" />
            <p className="font-heading text-lg text-muted-foreground">Loading...</p>
          </div>
        ) : (
          <Tabs defaultValue="books" className="space-y-6">
            <TabsList>
              <TabsTrigger value="books" data-testid="tab-books">Books</TabsTrigger>
              <TabsTrigger value="voices" data-testid="tab-voices">Voice Library</TabsTrigger>
              <TabsTrigger value="sounds" data-testid="tab-sounds">Sound Effects</TabsTrigger>
            </TabsList>

            <TabsContent value="books">
              <BookManager
                books={books}
                onAddBook={handleAddBook}
                onEditBook={handleEditBook}
                onRemoveBook={handleRemoveBook}
                onSelectBook={setSelectedBook}
              />
            </TabsContent>

            <TabsContent value="voices">
              <VoiceLibrary
                characters={characters}
                onAddCharacter={handleAddCharacter}
                onRemoveCharacter={handleRemoveCharacter}
                onPlayVoice={handlePlayVoice}
              />
            </TabsContent>

            <TabsContent value="sounds">
              <SoundEffectsLibrary
                soundEffects={soundEffects}
                onAddSoundEffect={handleAddSoundEffect}
                onRemoveSoundEffect={handleRemoveSoundEffect}
                onPlaySound={handlePlaySound}
              />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}
