import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Volume2, Loader2, BookOpen, Settings2 } from "lucide-react";
import { fetchWordDefinition, DictionaryEntry, WordWithTranslation } from "@/lib/dictionaryApi";
import { FlagIcon } from "@/components/FlagIcon";
import { languages } from "@/lib/languages";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DictionaryLookupProps {
  word: string;
  isOpen: boolean;
  onClose: () => void;
  translateFrom?: string;
  translateTo?: string | null;
}

export function DictionaryLookup({ word, isOpen, onClose, translateFrom, translateTo }: DictionaryLookupProps) {
  const [entry, setEntry] = useState<DictionaryEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [translatedDefinitions, setTranslatedDefinitions] = useState<string[]>([]);
  const [translatingDefinitions, setTranslatingDefinitions] = useState(false);

  // Helper function to get country code from language code
  const getCountryCode = (languageCode: string): string => {
    const language = languages.find(lang => lang.code === languageCode);
    return language?.countryCode || 'us';
  };

  const translatedCountryCode = translateTo ? getCountryCode(translateTo) : 'us';

  useEffect(() => {
    if (isOpen && word) {
      setLoading(true);
      setError(null);
      setTranslatedDefinitions([]);
      
      const fetchData = async () => {
        try {
          const result = await fetchWordDefinition(word);
          
          if (result) {
            // If translation is enabled, fetch translation and pronunciation
            if (translateFrom && translateTo) {
              try {
                const response = await fetch('/api/translate', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    text: word,
                    sourceLanguage: translateFrom,
                    targetLanguage: translateTo,
                  }),
                });
                
                if (response.ok) {
                  const data = await response.json();
                  result.translatedWord = data.translatedText;
                  result.translatedAudioUrl = data.audioUrl || undefined;
                  result.translatedPronunciation = data.translatedText;
                  
                  console.log("[Dictionary] Translation response:", data);
                  console.log("[Dictionary] Translated audio URL:", data.audioUrl);
                }
              } catch (translationError) {
                console.error("Failed to fetch translation for word:", translationError);
              }
              
              // Translate definitions
              if (result.definitions && result.definitions.length > 0) {
                setTranslatingDefinitions(true);
                try {
                  const translatedDefs = await Promise.all(
                    result.definitions.map(async (def) => {
                      try {
                        const response = await fetch('/api/translate', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                          },
                          body: JSON.stringify({
                            text: def,
                            sourceLanguage: translateFrom,
                            targetLanguage: translateTo,
                          }),
                        });
                        
                        if (response.ok) {
                          const data = await response.json();
                          return data.translatedText;
                        }
                        return def;
                      } catch {
                        return def;
                      }
                    })
                  );
                  setTranslatedDefinitions(translatedDefs);
                } catch (error) {
                  console.error("Failed to translate definitions:", error);
                } finally {
                  setTranslatingDefinitions(false);
                }
              }
            }
            
            setEntry(result);
            setError(null);
          } else {
            setEntry(null);
            setError("No definition found for this word.");
          }
        } catch {
          setEntry(null);
          setError("Failed to fetch definition. Please try again.");
        } finally {
          setLoading(false);
        }
      };
      
      fetchData();
    }

    return () => {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    };
  }, [isOpen, word, translateFrom, translateTo]);

  const playAudio = (audioUrl: string) => {
    if (audioUrl) {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      
      // If the audio URL is from Google Translate, proxy it through our server to avoid CORS issues
      let finalUrl = audioUrl;
      if (audioUrl.includes('translate.google.com') || audioUrl.includes('translate_tts')) {
        finalUrl = `/api/translate/audio-proxy?url=${encodeURIComponent(audioUrl)}`;
      }
      
      const newAudio = new Audio(finalUrl);
      setAudio(newAudio);
      newAudio.play().catch((err) => {
        console.error("Error playing audio:", err);
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] z-[9999]" data-testid="dialog-dictionary">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2" data-testid="text-dictionary-word">
            <BookOpen className="w-5 h-5 text-primary" />
            {word}
          </DialogTitle>
          <DialogDescription data-testid="text-dictionary-description">
            Definition and pronunciation
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex items-center justify-center py-8" data-testid="loader-dictionary">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}

        {error && !loading && (
          <div className="py-4 text-center text-muted-foreground" data-testid="text-dictionary-error">
            {error}
          </div>
        )}

        {entry && !loading && (
          <div className="space-y-4">
            {/* English Pronunciation */}
            {entry.pronunciation && (
              <div className="flex items-center gap-3 p-3 bg-muted rounded-md" data-testid="container-pronunciation">
                <div className="flex-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <FlagIcon countryCode="us" className="w-5 h-4" />
                    English Pronunciation
                  </div>
                  <div className="text-lg font-semibold" data-testid="text-pronunciation">
                    {entry.pronunciation}
                  </div>
                </div>
                {entry.audioUrl && (
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => playAudio(entry.audioUrl!)}
                    data-testid="button-play-pronunciation"
                  >
                    <Volume2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            )}

            {/* Translated Word and Pronunciation */}
            {entry.translatedWord && (
              <div className="flex items-center gap-3 p-3 bg-muted rounded-md" data-testid="container-translated-pronunciation">
                <div className="flex-1">
                  <div className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                    <FlagIcon countryCode={translatedCountryCode} className="w-5 h-4" />
                    Translated Word
                  </div>
                  <div className="text-lg font-semibold" data-testid="text-translated-pronunciation">
                    {entry.translatedWord}
                  </div>
                </div>
                {entry.translatedAudioUrl && (
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => playAudio(entry.translatedAudioUrl!)}
                    data-testid="button-play-translated-pronunciation"
                  >
                    <Volume2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            )}

            {/* Definitions */}
            <div data-testid="container-definitions">
              {translateFrom && translateTo ? (
                <Tabs defaultValue="english" className="w-full">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="english" data-testid="tab-english-definitions">
                      <FlagIcon countryCode="us" className="w-5 h-4 mr-2" />
                      English
                    </TabsTrigger>
                    <TabsTrigger value="translated" data-testid="tab-translated-definitions">
                      <FlagIcon countryCode={translatedCountryCode} className="w-5 h-4 mr-2" />
                      Translated
                    </TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="english" data-testid="content-english-definitions">
                    <div className="text-sm font-medium text-muted-foreground mb-2">
                      Definition{entry.definitions.length > 1 ? 's' : ''}
                    </div>
                    <ScrollArea className="max-h-[300px]">
                      <ol className="space-y-2 list-decimal list-inside">
                        {entry.definitions.map((def, idx) => (
                          <li key={idx} className="text-sm" data-testid={`text-definition-${idx}`}>
                            {def}
                          </li>
                        ))}
                      </ol>
                    </ScrollArea>
                  </TabsContent>
                  
                  <TabsContent value="translated" data-testid="content-translated-definitions">
                    <div className="text-sm font-medium text-muted-foreground mb-2">
                      Translated Definition{translatedDefinitions.length > 1 ? 's' : ''}
                    </div>
                    {translatingDefinitions ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin text-primary" />
                      </div>
                    ) : (
                      <ScrollArea className="max-h-[300px]">
                        <ol className="space-y-2 list-decimal list-inside">
                          {translatedDefinitions.map((def, idx) => (
                            <li key={idx} className="text-sm" data-testid={`text-translated-definition-${idx}`}>
                              {def}
                            </li>
                          ))}
                        </ol>
                      </ScrollArea>
                    )}
                  </TabsContent>
                </Tabs>
              ) : (
                <>
                  <div className="text-sm font-medium text-muted-foreground mb-2">
                    Definition{entry.definitions.length > 1 ? 's' : ''}
                  </div>
                  <ScrollArea className="max-h-[300px]">
                    <ol className="space-y-2 list-decimal list-inside">
                      {entry.definitions.map((def, idx) => (
                        <li key={idx} className="text-sm" data-testid={`text-definition-${idx}`}>
                          {def}
                        </li>
                      ))}
                    </ol>
                  </ScrollArea>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface WordListPopoverProps {
  words: WordWithTranslation[];
  isOpen: boolean;
  onClose: () => void;
  onWordSelect: (word: string) => void;
  position: { x: number; y: number };
}

export function WordListPopover({ words, isOpen, onClose, onWordSelect, position }: WordListPopoverProps) {
  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop to close menu when clicking outside */}
      <div
        className="fixed inset-0 z-[9998]"
        onClick={onClose}
        data-testid="backdrop-word-list"
      />
      
      {/* Context menu */}
      <div
        className="fixed z-[9999] bg-card border rounded-md shadow-lg"
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
          maxWidth: '400px',
        }}
        data-testid="popover-word-list"
      >
        <div className="p-2 border-b">
          <h3 className="text-sm font-semibold" data-testid="text-word-list-title">
            Select a word to look up
          </h3>
        </div>
        <ScrollArea className="max-h-[400px]">
          <div className="p-1">
            {words.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground text-center" data-testid="text-no-words">
                No text available in this dialogue box.
                <br />
                <span className="text-xs mt-1 block">The dialogue text may not be stored in the system.</span>
              </div>
            ) : (
              words.map((wordObj, idx) => (
                <Button
                  key={idx}
                  variant="ghost"
                  className="w-full justify-start text-left font-normal"
                  onClick={() => {
                    onWordSelect(wordObj.english);
                    onClose();
                  }}
                  data-testid={`button-word-${idx}`}
                >
                  {wordObj.english}
                  {wordObj.translated && (
                    <span className="ml-2 text-muted-foreground">({wordObj.translated})</span>
                  )}
                </Button>
              ))
            )}
          </div>
        </ScrollArea>
      </div>
    </>
  );
}

interface ClickableTextPopoverProps {
  text: string;
  isOpen: boolean;
  onClose: () => void;
  onWordClick: (word: string) => void;
  position: { x: number; y: number };
  dyslexicFont?: boolean;
}

export function ClickableTextPopover({
  text,
  isOpen,
  onClose,
  onWordClick,
  position,
  dyslexicFont = false,
}: ClickableTextPopoverProps) {
  const [activeFont, setActiveFont] = useState<"opendyslexic" | "lexend">("opendyslexic");
  const [lexendWeight, setLexendWeight] = useState<number>(400);
  const [dyslexicWeight, setDyslexicWeight] = useState<number>(400);

  if (!isOpen) return null;

  const handleTextClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'SPAN' && target.dataset.word) {
      const word = target.dataset.word;
      if (word.length >= 1) {
        onWordClick(word);
        onClose();
      }
    }
  };

  const renderClickableText = () => {
    if (!text || text.trim().length === 0) {
      return (
        <div className="p-4 text-sm text-muted-foreground text-center" data-testid="text-no-text">
          No text available in this dialogue box.
          <br />
          <span className="text-xs mt-1 block">The dialogue text may not be stored in the system.</span>
        </div>
      );
    }

    const words = text.split(/(\s+)/);
    const fontClass = dyslexicFont 
      ? (activeFont === "opendyslexic" ? "font-dyslexic" : "font-lexend")
      : "";

    return (
      <div 
        key={`${activeFont}-${lexendWeight}-${dyslexicWeight}`}
        className={cn(
          "max-h-[150px] overflow-y-auto scrollbar-thin scrollbar-thumb-muted-foreground/20 p-4", 
          fontClass
        )}
        style={{ 
          fontSize: dyslexicFont ? '16.1px' : '14px',
          letterSpacing: dyslexicFont ? '1.5px' : 'normal',
          lineHeight: dyslexicFont ? '1.5' : 'normal',
          fontWeight: dyslexicFont ? (activeFont === "lexend" ? lexendWeight : dyslexicWeight) : 'normal'
        }}
        onClick={handleTextClick}
      >
        {words.map((segment, idx) => {
          const cleanWord = segment.replace(/[.,!?;:'"()]/g, '').trim();
          if (/\s/.test(segment)) {
            return <span key={idx}>{segment}</span>;
          }
          if (cleanWord.length >= 1) {
            return (
              <span
                key={idx}
                data-word={cleanWord}
                className="cursor-pointer hover:bg-accent hover:text-accent-foreground rounded px-0.5 transition-colors"
                data-testid={`clickable-word-${idx}`}
              >
                {segment}
              </span>
            );
          }
          return <span key={idx}>{segment}</span>;
        })}
      </div>
    );
  };

  return (
    <>
      {/* Backdrop to close menu when clicking outside */}
      <div
        className="fixed inset-0 z-[9998]"
        onClick={onClose}
        data-testid="backdrop-clickable-text"
      />
      
      {/* Popover */}
      <div
        className={cn(
          "absolute z-[9999] bg-card border rounded-md shadow-lg left-0 right-0 top-0",
          dyslexicFont && (activeFont === "opendyslexic" ? "font-dyslexic" : "font-lexend")
        )}
        style={{
          letterSpacing: dyslexicFont ? '1.5px' : 'normal',
          pointerEvents: 'auto'
        }}
        data-testid="popover-clickable-text"
      >
        <div className="p-2 border-b bg-muted/30 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground" data-testid="text-clickable-text-title">
            Click on a word to look it up
          </h3>
          
          {dyslexicFont && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-tighter">Font:</span>
                <select 
                  value={activeFont}
                  onChange={(e) => setActiveFont(e.target.value as "opendyslexic" | "lexend")}
                  className="text-xs bg-transparent border rounded px-1 h-6 outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="opendyslexic">OpenDyslexic</option>
                  <option value="lexend">Lexend</option>
                </select>
              </div>

              <div className="flex items-center gap-2 border-l pl-3 h-6" onClick={e => e.stopPropagation()}>
                <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-tighter">Weight:</span>
                <input
                  type="range"
                  min="100"
                  max="900"
                  step="50"
                  value={activeFont === "lexend" ? lexendWeight : dyslexicWeight}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    if (activeFont === "lexend") {
                      setLexendWeight(val);
                    } else {
                      setDyslexicWeight(val);
                    }
                  }}
                  className="w-20 h-1 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                />
                <span className="text-[10px] font-mono text-muted-foreground w-6">
                  {activeFont === "lexend" ? lexendWeight : dyslexicWeight}
                </span>
              </div>
            </div>
          )}
        </div>
        {renderClickableText()}
      </div>
    </>
  );
}
