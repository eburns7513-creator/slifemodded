import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { RichTextEditor } from "@/components/RichTextEditor";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Upload, X, Image as ImageIcon, Trash2, Plus, ChevronDown, ChevronRight, ChevronUp, Maximize2, Play, Shapes, Clock, CheckCircle, Images, Sparkles, ArrowLeftRight, ArrowUpDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { renderDialogueBoxAsImage, calculateDialogueBoxHeight, renderDialogueBoxSurface, renderDialogueTextSurface } from "@/lib/dialogueBoxRenderer";
import { renderTextFieldAsImage, calculateTextFieldHeight } from "@/lib/textFieldRenderer";
import { renderShapeAsImage } from "@/lib/shapeRenderer";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { languages } from "@/lib/languages";
import type { Book, Image, Character, TemplateAsset } from "@shared/schema";
import { ImageBankSelector } from "@/components/ImageBankSelector";
import { FlagIcon } from "@/components/FlagIcon";
import { AudioRecorder } from "@/components/AudioRecorder";
import { assignDialogueBoxNumbers, renumberDialogueBoxes, getNextDialogueBoxNumber } from "@/lib/dialogueBoxNumbering";

const BOOK_CATEGORIES = [
  "Children's Books (Non-Readers Ages 1-5)",
  "Children's Books (Kindergarten)",
  "Children's Books (1st Grade)",
  "Children's Books (2nd Grade)",
  "Children's Books (3rd-5th Grades)",
  "Children's Books (Middle School)",
  "Faith Based Books",
];

const GRID_SIZE_PX = 25;

interface CoverEditorProps {
  book?: Book;
  templateId?: string;
  onSave: (data: {
    title: string;
    description?: string | null;
    coverImages: Image[];
    coverFiles: File[];
    isPublic: boolean;
    availableToChildren?: boolean;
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
  }) => void;
  onCancel: () => void;
}

type PositionedImage = Image & {
  x: number;
  y: number;
  isNew?: boolean;
  file?: File;
  fileName?: string;
};

interface SpeechifyVoice {
  id: string;
  name: string;
  language?: string;
  gender?: string;
}

interface VoiceSourceSelectorProps {
  dialogueIndex: number;
  actualIndex: number;
  voiceSourceType: "audio_file" | "speechify_voice";
  speechifyVoiceId: string | null | undefined;
  voiceFileUrl: string | null | undefined;
  onVoiceSourceChange: (updates: Partial<Image>) => void;
}

function VoiceSourceSelector({
  dialogueIndex,
  actualIndex,
  voiceSourceType,
  speechifyVoiceId,
  voiceFileUrl,
  onVoiceSourceChange,
}: VoiceSourceSelectorProps) {
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [isVoiceListExpanded, setIsVoiceListExpanded] = useState(false);
  const [playingExistingAudio, setPlayingExistingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const { data: voices, isLoading: isLoadingVoices } = useQuery<SpeechifyVoice[]>({
    queryKey: ["/api/speechify/voices"],
    enabled: voiceSourceType === "speechify_voice",
  });

  const handlePlaySample = async (voiceId: string) => {
    try {
      setPlayingVoiceId(voiceId);
      
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      const audio = new Audio(`/api/speechify/voices/${voiceId}/sample`);
      audioRef.current = audio;
      
      audio.onended = () => {
        setPlayingVoiceId(null);
        audioRef.current = null;
      };
      
      audio.onerror = () => {
        setPlayingVoiceId(null);
        audioRef.current = null;
      };

      await audio.play();
    } catch (error) {
      console.error("Failed to play voice sample:", error);
      setPlayingVoiceId(null);
    }
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      <div>
        <Label>Voice Source</Label>
        <RadioGroup
          value={voiceSourceType}
          onValueChange={(value: "audio_file" | "speechify_voice") => {
            onVoiceSourceChange({
              voiceSourceType: value,
              speechifyVoiceId: value === "audio_file" ? null : speechifyVoiceId,
            });
          }}
          className="flex flex-row gap-4"
        >
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="audio_file" id={`audio-file-${dialogueIndex}`} data-testid={`radio-audio-file-${dialogueIndex}`} />
            <Label htmlFor={`audio-file-${dialogueIndex}`} className="cursor-pointer">Use Audio File</Label>
          </div>
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="speechify_voice" id={`speechify-voice-${dialogueIndex}`} data-testid={`radio-speechify-voice-${dialogueIndex}`} />
            <Label htmlFor={`speechify-voice-${dialogueIndex}`} className="cursor-pointer">Choose Voice</Label>
          </div>
        </RadioGroup>
      </div>

      {voiceSourceType === "audio_file" && (
        <div className="space-y-3">
          {voiceFileUrl ? (
            <div className="border rounded-md p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label>Saved Audio File</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (playingExistingAudio && audioRef.current) {
                        audioRef.current.pause();
                        audioRef.current = null;
                        setPlayingExistingAudio(false);
                      } else {
                        if (audioRef.current) {
                          audioRef.current.pause();
                          audioRef.current = null;
                        }
                        const audio = new Audio(voiceFileUrl);
                        audioRef.current = audio;
                        audio.onended = () => {
                          setPlayingExistingAudio(false);
                          audioRef.current = null;
                        };
                        audio.onerror = () => {
                          setPlayingExistingAudio(false);
                          audioRef.current = null;
                        };
                        audio.play();
                        setPlayingExistingAudio(true);
                      }
                    }}
                    className="gap-2"
                    data-testid={`button-play-existing-audio-${dialogueIndex}`}
                  >
                    <Play className="w-4 h-4" />
                    {playingExistingAudio ? "Stop" : "Play"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (audioRef.current) {
                        audioRef.current.pause();
                        audioRef.current = null;
                      }
                      setPlayingExistingAudio(false);
                      onVoiceSourceChange({
                        voiceFileUrl: null,
                      });
                    }}
                    className="gap-2"
                    data-testid={`button-delete-existing-audio-${dialogueIndex}`}
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Audio file is attached to this dialogue box</p>
            </div>
          ) : (
            <>
              <div>
                <Label htmlFor={`voice-upload-${dialogueIndex}`}>Upload Audio File</Label>
                <Input
                  id={`voice-upload-${dialogueIndex}`}
                  type="file"
                  accept="audio/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try {
                        const formData = new FormData();
                        formData.append("voice", file);
                        
                        const response = await fetch("/api/dialogue-voice", {
                          method: "POST",
                          body: formData,
                        });
                        
                        if (!response.ok) {
                          throw new Error("Failed to upload voice file");
                        }
                        
                        const data = await response.json();
                        onVoiceSourceChange({ 
                          voiceSourceType: "audio_file",
                          voiceFileUrl: data.voiceFileUrl 
                        });
                      } catch (error) {
                        console.error("Failed to upload voice file:", error);
                      }
                    }
                  }}
                  data-testid={`input-voice-upload-${dialogueIndex}`}
                />
              </div>
          
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          <div>
            <Label>Record Audio</Label>
            <AudioRecorder
              onSave={async (audioBlob, audioUrl) => {
                try {
                  const audioFile = new File([audioBlob], `recorded-audio-${Date.now()}.webm`, { type: audioBlob.type });
                  const formData = new FormData();
                  formData.append("voice", audioFile);
                  
                  const response = await fetch("/api/dialogue-voice", {
                    method: "POST",
                    body: formData,
                  });
                  
                  if (!response.ok) {
                    throw new Error("Failed to upload voice file");
                  }
                  
                  const data = await response.json();
                  onVoiceSourceChange({
                    voiceSourceType: "audio_file",
                    voiceFileUrl: data.voiceFileUrl,
                  });
                } catch (error) {
                  console.error("Failed to upload recorded audio:", error);
                }
              }}
              onDelete={() => {
                onVoiceSourceChange({
                  voiceFileUrl: null,
                });
              }}
            />
          </div>
            </>
          )}
        </div>
      )}

      {voiceSourceType === "speechify_voice" && (
        <div>
          <div className="flex items-center justify-between">
            <Label>Select Voice</Label>
            {speechifyVoiceId && !isVoiceListExpanded && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsVoiceListExpanded(true)}
                data-testid={`button-change-voice-${dialogueIndex}`}
              >
                Change Voice
              </Button>
            )}
          </div>
          {isLoadingVoices ? (
            <p className="text-sm text-muted-foreground">Loading voices...</p>
          ) : speechifyVoiceId && !isVoiceListExpanded ? (
            <div className="border rounded-md p-3">
              <p className="text-sm font-medium">
                {voices?.find(v => v.id === speechifyVoiceId)?.name || "Selected Voice"}
              </p>
            </div>
          ) : (
            <div className="border rounded-md p-3 max-h-64 overflow-y-auto space-y-2">
              <RadioGroup
                value={speechifyVoiceId || ""}
                onValueChange={(value) => {
                  onVoiceSourceChange({ 
                    voiceSourceType: "speechify_voice",
                    speechifyVoiceId: value 
                  });
                  setIsVoiceListExpanded(false);
                }}
              >
                {voices?.map((voice) => (
                  <div
                    key={voice.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-md hover-elevate"
                    data-testid={`voice-option-${voice.id}`}
                  >
                    <div className="flex items-center gap-2 flex-1">
                      <RadioGroupItem
                        value={voice.id}
                        id={`voice-${voice.id}-${dialogueIndex}`}
                        data-testid={`radio-voice-${voice.id}`}
                      />
                      <Label
                        htmlFor={`voice-${voice.id}-${dialogueIndex}`}
                        className="cursor-pointer flex-1"
                      >
                        <span>{voice.name}</span>
                        {voice.language && (
                          <span className="text-xs text-muted-foreground ml-2">
                            ({voice.language})
                          </span>
                        )}
                      </Label>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.preventDefault();
                        handlePlaySample(voice.id);
                      }}
                      disabled={playingVoiceId === voice.id}
                      data-testid={`button-play-sample-${voice.id}`}
                    >
                      <Play className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </RadioGroup>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const stripHTML = (html: string): string => {
  const tmp = document.createElement("DIV");
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || "";
};

const getDialoguePreview = (text: string | undefined): string => {
  if (!text) return "Empty dialogue";
  const cleanText = stripHTML(text);
  const words = cleanText.trim().split(/\s+/).filter(word => word.length > 0);
  if (words.length === 0) return "Empty dialogue";
  const preview = words.slice(0, 3).join(' ');
  return words.length > 3 ? `${preview}...` : preview;
};

const snapToGrid = (percentX: number, percentY: number, containerWidth: number, containerHeight: number, gridSize: number) => {
  const pixelX = (percentX / 100) * containerWidth;
  const pixelY = (percentY / 100) * containerHeight;
  
  const snappedPixelX = Math.floor(pixelX / gridSize) * gridSize;
  const snappedPixelY = Math.floor(pixelY / gridSize) * gridSize;
  
  const snappedPercentX = (snappedPixelX / containerWidth) * 100;
  const snappedPercentY = (snappedPixelY / containerHeight) * 100;
  
  return {
    x: snappedPercentX,
    y: snappedPercentY
  };
};

interface PositionedImageItemProps {
  img: PositionedImage;
  index: number;
  selectedIndex: number | null;
  onMouseDown: (index: number, type: 'image', e: React.MouseEvent) => void;
  onRemoveImage: (index: number) => void;
  onScaleStart: (index: number, e: React.MouseEvent) => void;
  onRotateStart: (index: number, e: React.MouseEvent) => void;
  onWidthResizeStart?: (index: number, e: React.MouseEvent) => void;
  onHeightResizeStart?: (index: number, e: React.MouseEvent) => void;
  onRemoveBackground?: (index: number) => void;
  onDoubleClick?: (index: number) => void;
  totalImages: number;
  isRemovingBackground?: boolean;
}

function PositionedImageItem({
  img,
  index,
  selectedIndex,
  onMouseDown,
  onRemoveImage,
  onScaleStart,
  onRotateStart,
  onWidthResizeStart,
  onHeightResizeStart,
  onRemoveBackground,
  onDoubleClick,
  totalImages,
  isRemovingBackground,
}: PositionedImageItemProps) {
  const transformedDivRef = useRef<HTMLDivElement>(null);
  const [transformedWidth, setTransformedWidth] = useState(0);
  
  useEffect(() => {
    const updateWidth = () => {
      if (transformedDivRef.current) {
        const rect = transformedDivRef.current.getBoundingClientRect();
        setTransformedWidth(rect.width);
      }
    };
    
    updateWidth();
    const timeout = setTimeout(updateWidth, 100);
    return () => clearTimeout(timeout);
  }, [img.scale, img.rotate, img.url]);
  
  return (
    <div
      className="absolute"
      style={{
        left: `${img.x}%`,
        top: `${img.y}%`,
        zIndex: img.isDialogueBox ? 100 + (img.order || index) : 10 + index,
      }}
    >
      <div className="relative inline-block">
        <div
          ref={transformedDivRef}
          className={`relative cursor-move border-2 rounded inline-block ${
            selectedIndex === index ? 'border-primary/80' : 'border-primary/30 hover-elevate'
          }`}
          style={{
            transform: `scale(${img.scale || 1}) rotate(${img.rotate || 0}deg)`,
            transformOrigin: 'center',
          }}
          onMouseDown={(e) => onMouseDown(index, 'image', e)}
          onDoubleClick={(e) => {
            if ((img.isTextField || img.isDialogueBox || img.isShape) && onDoubleClick) {
              e.stopPropagation();
              onDoubleClick(index);
            }
          }}
          data-testid={`positioned-image-${index}`}
        >
          <img
            src={img.url}
            alt={`Image ${index + 1}`}
            className="block rounded pointer-events-none"
            style={
              img.isDialogueBox || img.isTextField || img.isShape
                ? { width: `${img.width}px`, height: `${img.height}px` }
                : { maxHeight: '300px', maxWidth: '300px' }
            }
            onLoad={() => {
              if (transformedDivRef.current) {
                const rect = transformedDivRef.current.getBoundingClientRect();
                setTransformedWidth(rect.width);
              }
            }}
          />
        </div>
        {/* Order number badge - renders separately to avoid scaling */}
        {img.isDialogueBox && !img.hideOrderNumber && img.layerType !== "text" && (img.dialogueBoxOrderNumber !== undefined || img.order !== undefined) && (
          <div
            className="absolute top-1 right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center pointer-events-none"
            style={{
              zIndex: 1000,
            }}
          >
            <span className="text-xs font-bold text-primary-foreground">
              {(img.dialogueBoxOrderNumber !== undefined ? img.dialogueBoxOrderNumber : img.order) + 1}
            </span>
          </div>
        )}
        <div 
          className="absolute top-0 flex flex-col gap-2 pointer-events-auto"
          style={{
            left: `${transformedWidth + 8}px`,
          }}
        >
          <Button
            type="button"
            size="icon"
            variant="destructive"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onRemoveImage(index);
            }}
            data-testid={`button-close-${index}`}
          >
            <X className="w-4 h-4" />
          </Button>
          {selectedIndex === index && (
            <>
              {!img.isDialogueBox && !img.isTextField && (
                <button
                  type="button"
                  className="bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs cursor-ns-resize hover-elevate w-8 h-8"
                  onMouseDown={(e) => onScaleStart(index, e)}
                  title="Drag to scale"
                  data-testid={`button-scale-${index}`}
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
              {(img.isDialogueBox || img.isTextField) && onWidthResizeStart && (
                <button
                  type="button"
                  className="bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs cursor-ew-resize hover-elevate w-8 h-8"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onWidthResizeStart(index, e);
                  }}
                  title="Drag to resize width"
                  data-testid={`button-resize-width-${index}`}
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                className="bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs cursor-ew-resize hover-elevate w-8 h-8"
                onMouseDown={(e) => onRotateStart(index, e)}
                title="Drag to rotate"
                data-testid={`button-rotate-${index}`}
              >
                ↻
              </button>
              {!img.isDialogueBox && !img.isTextField && !img.isShape && onRemoveBackground && (
                <Button
                  type="button"
                  size="icon"
                  variant="default"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveBackground(index);
                  }}
                  title="Remove background"
                  disabled={isRemovingBackground}
                  data-testid={`button-remove-bg-${index}`}
                >
                  <Sparkles className="w-4 h-4" />
                </Button>
              )}
            </>
          )}
        </div>
        {/* Vertical resize handle at the bottom of dialogue box */}
        {selectedIndex === index && img.isDialogueBox && onHeightResizeStart && (
          <div
            className="absolute flex justify-center pointer-events-auto"
            style={{
              bottom: '-20px',
              left: '50%',
              transform: 'translateX(-50%)',
            }}
          >
            <button
              type="button"
              className="bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs cursor-ns-resize hover-elevate w-8 h-8"
              onMouseDown={(e) => {
                e.stopPropagation();
                onHeightResizeStart(index, e);
              }}
              title="Drag to resize height"
              data-testid={`button-resize-height-${index}`}
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function CoverEditor({ book, templateId, onSave, onCancel }: CoverEditorProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [title, setTitle] = useState(book?.title || "");
  const [description, setDescription] = useState(book?.description || "");
  const [price, setPrice] = useState(book?.price || "");
  const [positionedImages, setPositionedImages] = useState<PositionedImage[]>([]);
  const [isPublic, setIsPublic] = useState(book?.isPublic || book?.approvalStatus === "pending_approval" || false);
  const [availableToChildren, setAvailableToChildren] = useState(book?.availableToChildren || false);
  const [backgroundColor, setBackgroundColor] = useState(book?.backgroundColor || "#ffffff");
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [draggingType, setDraggingType] = useState<'dialogue' | 'image' | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [interactionMode, setInteractionMode] = useState<'move' | 'scale' | 'rotate' | 'resize-width' | 'resize-height' | null>(null);
  const [interactionStart, setInteractionStart] = useState<{x: number, y: number, value: number} | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());
  
  // Access type control
  const [accessType, setAccessType] = useState<string>(book?.accessType || "unlimited");
  
  // Reading limit controls
  const [readLimitType, setReadLimitType] = useState<string | null>(book?.readLimitType || "reads");
  const [maxReads, setMaxReads] = useState<number>(book?.maxReads || 3);
  const [maxPages, setMaxPages] = useState<number>(book?.maxPages || 10);
  
  // Export options
  const [enablePdfExport, setEnablePdfExport] = useState(book?.enablePdfExport || false);
  const [enableEbookExport, setEnableEbookExport] = useState(book?.enableEbookExport || false);
  const [enableKindleExport, setEnableKindleExport] = useState(book?.enableKindleExport || false);
  // Global export purchase requirement (applies to all export types)
  const [exportRequiresPurchase, setExportRequiresPurchase] = useState(
    book?.pdfExportRequiresPurchase || book?.ebookExportRequiresPurchase || book?.kindleExportRequiresPurchase || false
  );

  // Category and tags
  const [category, setCategory] = useState<string | null>(book?.category || null);
  const [tags, setTags] = useState<string[]>(book?.tags || []);
  const [tagInput, setTagInput] = useState("");

  // Book language - default to user's preferred language for new books
  const [bookLanguage, setBookLanguage] = useState<string>(book?.bookLanguage || user?.preferredLanguage || "en");

  // Dialogue delay for narration (global book setting)
  const [dialogueDelay, setDialogueDelay] = useState(book?.dialogueDelay || 0);

  // Dialogue box state
  const [useNarration, setUseNarration] = useState(false);
  const [hideOrderNumber, setHideOrderNumber] = useState(false);
  const [expandedDialogues, setExpandedDialogues] = useState<Set<number>>(new Set());
  const [imagesCollapsed, setImagesCollapsed] = useState(true);
  const [coverSettingsCollapsed, setCoverSettingsCollapsed] = useState(false);
  const [lastVoiceSourceType, setLastVoiceSourceType] = useState<"audio_file" | "speechify_voice">("audio_file");
  const [lastSpeechifyVoiceId, setLastSpeechifyVoiceId] = useState<string | null>(null);
  const [gridSize, setGridSize] = useState(GRID_SIZE_PX);
  const [shapeColor, setShapeColor] = useState("#3b82f6");
  const [showGrid, setShowGrid] = useState(true);
  const [imageBankSelectorOpen, setImageBankSelectorOpen] = useState(false);
  const [removingBackgroundIndex, setRemovingBackgroundIndex] = useState<number | null>(null);
  const [textFieldFont, setTextFieldFont] = useState("Arial");
  const [textFieldFontSize, setTextFieldFontSize] = useState(24);
  const [textFieldColor, setTextFieldColor] = useState("#000000");
  const [textFieldBackgroundColor, setTextFieldBackgroundColor] = useState("transparent");
  const [expandedTexts, setExpandedTexts] = useState<Set<number>>(new Set());
  const [editingTextIndex, setEditingTextIndex] = useState<number | null>(null);
  const [editingTextValue, setEditingTextValue] = useState("");
  const [editingDialogueIndex, setEditingDialogueIndex] = useState<number | null>(null);
  const [editingDialogueValue, setEditingDialogueValue] = useState("");
  const [contextMenu, setContextMenu] = useState<{x: number, y: number, show: boolean}>({x: 0, y: 0, show: false});
  const [editingShapeIndex, setEditingShapeIndex] = useState<number | null>(null);
  const regenerationTimeoutRef = useRef<Map<number, NodeJS.Timeout>>(new Map());
  const positionedImagesRef = useRef<PositionedImage[]>(positionedImages);
  const editInputRef = useRef<HTMLInputElement>(null);
  const dialogueEditInputRef = useRef<HTMLInputElement>(null);

  // Fetch frequent tags for suggestions
  const { data: frequentTags = [] } = useQuery<{ tag: string; count: number }[]>({
    queryKey: ["/api/tags/frequent"],
  });

  const { data: characters = [] } = useQuery<Character[]>({
    queryKey: ["/api/characters"],
  });

  // Fetch template assets when a templateId is provided
  const { data: templateAssets = [] } = useQuery<TemplateAsset[]>({
    queryKey: ["/api/templates", templateId, "assets"],
    queryFn: async () => {
      if (!templateId) return [];
      const res = await fetch(`/api/templates/${templateId}/assets`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!templateId,
  });

  // Group template assets by category
  const templateBackgrounds = templateAssets.filter(a => a.category === "background");
  const templateBorders = templateAssets.filter(a => a.category === "border");
  const templateCharacters = templateAssets.filter(a => a.category === "character");
  const templateAdditionalImages = templateAssets.filter(a => a.category === "additional_image");

  // For child accounts: fetch siblings and book shares
  const [selectedSiblingId, setSelectedSiblingId] = useState<string>("");
  
  const { data: siblings = [] } = useQuery<any[]>({
    queryKey: ["/api/siblings"],
    enabled: !!user?.parentUserId,
  });

  const { data: bookShares = [] } = useQuery<any[]>({
    queryKey: ["/api/books", book?.id, "shares"],
    enabled: !!book?.id && !!user?.parentUserId,
    queryFn: async () => {
      if (!book?.id) return [];
      const res = await fetch(`/api/books/${book.id}/shares`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const shareBookMutation = useMutation({
    mutationFn: async (siblingId: string) => {
      if (!book?.id) throw new Error("Book not found");
      return apiRequest("POST", `/api/books/${book.id}/share`, { childUserId: siblingId });
    },
    onSuccess: async () => {
      await (window as any).queryClient?.invalidateQueries({ queryKey: ["/api/books", book?.id, "shares"] });
      toast({ title: "Book shared successfully!" });
      setSelectedSiblingId("");
    },
    onError: () => {
      toast({ title: "Failed to share book", variant: "destructive" });
    },
  });

  const revokeShareMutation = useMutation({
    mutationFn: async (siblingId: string) => {
      if (!book?.id) throw new Error("Book not found");
      return fetch(`/api/books/${book.id}/share/${siblingId}`, { method: "DELETE" }).then(r => r.json());
    },
    onSuccess: async () => {
      await (window as any).queryClient?.invalidateQueries({ queryKey: ["/api/books", book?.id, "shares"] });
      toast({ title: "Share revoked successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to revoke share", variant: "destructive" });
    },
  });

  useEffect(() => {
    positionedImagesRef.current = positionedImages;
  }, [positionedImages]);

  // Focus input when editing starts
  useEffect(() => {
    if (editingTextIndex !== null && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingTextIndex]);

  useEffect(() => {
    if (editingDialogueIndex !== null && dialogueEditInputRef.current) {
      dialogueEditInputRef.current.focus();
      dialogueEditInputRef.current.select();
    }
  }, [editingDialogueIndex]);

  // Sync text field controls with selected text field's properties
  useEffect(() => {
    if (selectedIndex !== null && positionedImages[selectedIndex]?.isTextField) {
      const selectedTextField = positionedImages[selectedIndex];
      setTextFieldFont(selectedTextField.fontFamily || "Arial");
      setTextFieldFontSize(selectedTextField.fontSize || 24);
      setTextFieldColor(selectedTextField.fontColor || "#000000");
      setTextFieldBackgroundColor(selectedTextField.backgroundColor || "transparent");
    }
  }, [selectedIndex, positionedImages]);

  // Sync shape color with selected shape's properties
  useEffect(() => {
    if (selectedIndex !== null && positionedImages[selectedIndex]?.isShape) {
      const selectedShape = positionedImages[selectedIndex];
      setShapeColor(selectedShape.shapeColor || "#3b82f6");
    }
  }, [selectedIndex, positionedImages]);

  useEffect(() => {
    if (!previewRef.current) return;
    
    let previousWidth = previewRef.current.getBoundingClientRect().width;
    let previousHeight = previewRef.current.getBoundingClientRect().height;
    
    const calculateGridSize = () => {
      if (!previewRef.current) return;
      
      const rect = previewRef.current.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      
      const FIXED_COLS = 28;
      const finalSize = width / FIXED_COLS;
      
      if (Math.abs(width - previousWidth) > 1 || Math.abs(height - previousHeight) > 1) {
        setPositionedImages(prev => prev.map(img => {
          const snapped = snapToGrid(img.x, img.y, width, height, finalSize);
          return { ...img, x: snapped.x, y: snapped.y };
        }));
        previousWidth = width;
        previousHeight = height;
      }
      
      setGridSize(finalSize);
    };
    
    calculateGridSize();
    
    const resizeObserver = new ResizeObserver(() => {
      calculateGridSize();
    });
    
    resizeObserver.observe(previewRef.current);
    window.addEventListener('resize', calculateGridSize);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', calculateGridSize);
    };
  }, []);

  useEffect(() => {
    if (book) {
      setTitle(book.title);
      setDescription(book.description || "");
      setPrice(book.price || "");
      setIsPublic(book.isPublic || book.approvalStatus === "pending_approval" || false);
      setAvailableToChildren(book.availableToChildren || false);
      setBackgroundColor(book.backgroundColor || "#ffffff");
      setAccessType(book.accessType || "unlimited");
      setReadLimitType(book.readLimitType || null);
      setMaxReads(book.maxReads || 3);
      setMaxPages(book.maxPages || 10);
      setEnablePdfExport(book.enablePdfExport || false);
      setEnableEbookExport(book.enableEbookExport || false);
      setEnableKindleExport(book.enableKindleExport || false);
      setExportRequiresPurchase(book.pdfExportRequiresPurchase || book.ebookExportRequiresPurchase || book.kindleExportRequiresPurchase || false);
      setCategory(book.category || null);
      setTags(book.tags || []);
      setBookLanguage(book.bookLanguage || user?.preferredLanguage || "en");
      setDialogueDelay(book.dialogueDelay || 0);
      
      if (book.coverImages) {
        const positioned: PositionedImage[] = book.coverImages.map((img, idx) => {
          let fileName = (img as any).fileName;
          if (!fileName && img.url) {
            const urlParts = img.url.split('/');
            fileName = urlParts[urlParts.length - 1];
          }
          return {
            ...img,
            x: img.x ?? 50,
            y: img.y ?? 50,
            fileName,
            voiceSourceType: img.voiceSourceType || "audio_file",
            speechifyVoiceId: img.speechifyVoiceId || null,
          };
        });
        // Assign proper dialogue box numbers to existing dialogue boxes
        setPositionedImages(assignDialogueBoxNumbers(positioned));
        
        // Initialize useNarration and hideOrderNumber from existing dialogue boxes
        const hasUseNarration = book.coverImages.some(img => img.isDialogueBox && img.useNarration) || false;
        const hasHideOrderNumber = book.coverImages.some(img => img.isDialogueBox && img.hideOrderNumber) || false;
        setUseNarration(hasUseNarration);
        setHideOrderNumber(hasHideOrderNumber);
      }
    }
  }, [book, user]);

  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    setPositionedImages(prev => prev.map(img => {
      if (img.isDialogueBox) {
        return {
          ...img,
          useNarration: useNarration
        };
      }
      return img;
    }));
  }, [useNarration]);

  useEffect(() => {
    setPositionedImages(prev => prev.map(img => {
      if (img.isDialogueBox) {
        return {
          ...img,
          hideOrderNumber: hideOrderNumber
        };
      }
      return img;
    }));
  }, [hideOrderNumber]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const newImages: PositionedImage[] = files.map((file, idx) => {
        const url = URL.createObjectURL(file);
        setPreviewUrls(prev => new Map(prev).set(file.name, url));
        
        return {
          url: url,
          order: positionedImages.length + idx,
          x: 50 + (idx * 5),
          y: 50 + (idx * 5),
          scale: 1,
          rotate: 0,
          isDialogueBox: false,
          isTextField: false,
          isShape: false,
          useNarration: false,
          voiceSourceType: "audio_file" as const,
          speechifyVoiceId: null,
          borderColor: "#000000",
          backgroundColor: "rgba(255, 255, 255, 0.9)",
          fontFamily: "Arial",
          fontColor: "#000000",
          fontSize: 14,
          hideOrderNumber: false,
          delay: 0,
          layerType: "legacy" as const,
          textPadding: 8,
          isNew: true,
          file,
          fileName: file.name,
        };
      });
      setPositionedImages(prev => [...prev, ...newImages]);
    }
  };

  const handleImageBankSelect = async (imageUrl: string) => {
    const newImage: PositionedImage = {
      url: imageUrl,
      order: positionedImages.length,
      x: 50,
      y: 50,
      scale: 1,
      rotate: 0,
      isDialogueBox: false,
      isTextField: false,
      isShape: false,
      useNarration: false,
      voiceSourceType: "audio_file" as const,
      speechifyVoiceId: null,
      borderColor: "#000000",
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      fontFamily: "Arial",
      fontColor: "#000000",
      fontSize: 14,
      hideOrderNumber: false,
      delay: 0,
      layerType: "legacy" as const,
      textPadding: 8,
      isNew: false,
    };
    setPositionedImages(prev => [...prev, newImage]);
  };

  const createShape = async (shapeType: 'rectangle' | 'square' | 'circle' | 'oval') => {
    const SCALE_FACTOR = 3;
    const width = shapeType === 'square' ? 200 : 300;
    const height = shapeType === 'square' || shapeType === 'circle' ? 200 : 150;
    
    const darkerStroke = shapeColor.replace('#', '');
    const r = Math.max(0, parseInt(darkerStroke.substring(0, 2), 16) - 40);
    const g = Math.max(0, parseInt(darkerStroke.substring(2, 4), 16) - 40);
    const b = Math.max(0, parseInt(darkerStroke.substring(4, 6), 16) - 40);
    const strokeColor = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    
    const canvas = document.createElement('canvas');
    canvas.width = width * SCALE_FACTOR;
    canvas.height = height * SCALE_FACTOR;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return;
    
    ctx.scale(SCALE_FACTOR, SCALE_FACTOR);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    
    ctx.fillStyle = shapeColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 3;
    
    if (shapeType === 'rectangle' || shapeType === 'square') {
      ctx.fillRect(0, 0, width, height);
      ctx.strokeRect(0, 0, width, height);
    } else {
      ctx.beginPath();
      const radiusX = width / 2;
      const radiusY = height / 2;
      ctx.ellipse(radiusX, radiusY, radiusX - 2, radiusY - 2, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const fileName = `shape-${Date.now()}.png`;
        const file = new File([blob], fileName, { type: 'image/png' });
        
        setPreviewUrls(prev => new Map(prev).set(fileName, url));
        
        const newShapeImage: PositionedImage = {
          url,
          order: positionedImages.length,
          x: 50,
          y: 50,
          scale: 1,
          rotate: 0,
          isDialogueBox: false,
          isTextField: false,
          isShape: true,
          shapeType,
          shapeColor,
          width,
          height,
          useNarration: false,
          voiceSourceType: "audio_file",
          speechifyVoiceId: null,
          borderColor: "#000000",
          backgroundColor: "rgba(255, 255, 255, 0.9)",
          fontFamily: "Arial",
          fontColor: "#000000",
          fontSize: 14,
          hideOrderNumber: false,
          delay: 0,
          layerType: "legacy" as const,
          textPadding: 8,
          isNew: true,
          file,
          fileName,
        };
        
        setPositionedImages(prev => [...prev, newShapeImage]);
      }
    });
  };

  const createTextField = async () => {
    const width = 300;
    const text = "";
    const height = calculateTextFieldHeight(text, textFieldFontSize, textFieldFont, width);
    
    const textConfig = {
      text,
      fontFamily: textFieldFont,
      fontColor: textFieldColor,
      fontSize: textFieldFontSize,
      width,
      height,
      backgroundColor: textFieldBackgroundColor !== "transparent" ? textFieldBackgroundColor : undefined,
    };
    
    const blob = await renderTextFieldAsImage(textConfig);
    const url = URL.createObjectURL(blob);
    const fileName = `text-${Date.now()}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });
    
    setPreviewUrls(prev => new Map(prev).set(fileName, url));
    
    const newTextField: PositionedImage = {
      url,
      order: positionedImages.length,
      x: 50,
      y: 50,
      scale: 1,
      rotate: 0,
      isDialogueBox: false,
      isTextField: true,
      isShape: false,
      textContent: text,
      useNarration: false,
      voiceSourceType: "audio_file",
      speechifyVoiceId: null,
      borderColor: "#000000",
      backgroundColor: textFieldBackgroundColor,
      fontFamily: textFieldFont,
      fontColor: textFieldColor,
      fontSize: textFieldFontSize,
      hideOrderNumber: false,
      delay: 0,
      layerType: "legacy" as const,
      textPadding: 8,
      width,
      height,
      isNew: true,
      file,
      fileName,
    };
    
    setPositionedImages(prev => [...prev, newTextField]);
    const newIndex = positionedImages.length;
    setExpandedTexts(prev => new Set(prev).add(newIndex));
  };

  const handleRegenerateTextField = async (index: number) => {
    const img = positionedImagesRef.current[index];
    if (!img.isTextField) return;
    
    const width = img.width || 300;
    const text = img.textContent || "Text";
    const height = calculateTextFieldHeight(text, img.fontSize || textFieldFontSize, img.fontFamily || textFieldFont, width);
    
    const textConfig = {
      text,
      fontFamily: img.fontFamily || textFieldFont,
      fontColor: img.fontColor || textFieldColor,
      fontSize: img.fontSize || textFieldFontSize,
      width,
      height,
      backgroundColor: img.backgroundColor && img.backgroundColor !== "transparent" ? img.backgroundColor : undefined,
    };
    
    const blob = await renderTextFieldAsImage(textConfig);
    const url = URL.createObjectURL(blob);
    const fileName = `text-${Date.now()}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });
    
    if (img.fileName && img.isNew) {
      const oldUrl = previewUrls.get(img.fileName);
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
      }
    }
    
    setPreviewUrls(prev => {
      const newMap = new Map(prev);
      if (img.fileName) {
        newMap.delete(img.fileName);
      }
      newMap.set(fileName, url);
      return newMap;
    });
    
    setPositionedImages(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        url,
        file,
        fileName,
        height,
      };
      return updated;
    });
  };

  const handleTextFieldPropertyChange = (index: number, updates: Partial<Image>) => {
    setPositionedImages(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...updates };
      return updated;
    });
    
    const existingTimeout = regenerationTimeoutRef.current.get(index);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }
    
    const timeout = setTimeout(() => {
      handleRegenerateTextField(index);
      regenerationTimeoutRef.current.delete(index);
    }, 500);
    
    regenerationTimeoutRef.current.set(index, timeout);
  };

  const handleTextFieldDoubleClick = (index: number) => {
    const img = positionedImages[index];
    if (!img.isTextField) return;
    setEditingTextIndex(index);
    setEditingTextValue(img.textContent || "");
  };

  const handleSaveInlineTextEdit = async () => {
    if (editingTextIndex === null) return;
    
    handleTextFieldPropertyChange(editingTextIndex, { textContent: editingTextValue });
    setEditingTextIndex(null);
    setEditingTextValue("");
  };

  const handleCancelInlineTextEdit = () => {
    setEditingTextIndex(null);
    setEditingTextValue("");
  };

  const handleRegenerateShape = async (index: number) => {
    const img = positionedImagesRef.current[index];
    if (!img.isShape) return;

    const shapeConfig = {
      shapeType: img.shapeType as 'rectangle' | 'square' | 'circle' | 'oval',
      width: img.width || 300,
      height: img.height || 150,
      color: img.shapeColor || shapeColor,
    };

    const blob = await renderShapeAsImage(shapeConfig);
    const url = URL.createObjectURL(blob);
    const fileName = `shape-${Date.now()}.png`;
    const file = new File([blob], fileName, { type: 'image/png' });

    if (img.fileName && img.isNew) {
      const oldUrl = previewUrls.get(img.fileName);
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
      }
    }

    setPreviewUrls(prev => {
      const newMap = new Map(prev);
      if (img.fileName) {
        newMap.delete(img.fileName);
      }
      newMap.set(fileName, url);
      return newMap;
    });

    setPositionedImages(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        url,
        file,
        fileName,
      };
      return updated;
    });
  };

  const handleShapePropertyChange = (index: number, updates: Partial<Image>) => {
    setPositionedImages(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...updates };
      return updated;
    });

    const existingTimeout = regenerationTimeoutRef.current.get(index);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    const timeout = setTimeout(() => {
      handleRegenerateShape(index);
      regenerationTimeoutRef.current.delete(index);
    }, 500);

    regenerationTimeoutRef.current.set(index, timeout);
  };

  const handleDialogueDoubleClick = (index: number) => {
    const img = positionedImages[index];
    if (!img.isDialogueBox) return;
    setEditingDialogueIndex(index);
    setEditingDialogueValue(stripHTML(img.dialogueText || ""));
  };

  const handleSaveInlineDialogueEdit = async () => {
    if (editingDialogueIndex === null) return;

    handleDialoguePropertyChange(editingDialogueIndex, { dialogueText: editingDialogueValue });
    setEditingDialogueIndex(null);
    setEditingDialogueValue("");
  };

  const handleCancelInlineDialogueEdit = () => {
    setEditingDialogueIndex(null);
    setEditingDialogueValue("");
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setContextMenu({ x, y, show: true });
  };

  const handleShapeDoubleClick = (index: number) => {
    const img = positionedImages[index];
    if (!img.isShape) return;
    setEditingShapeIndex(index);
  };

  const handleAddDialogue = async () => {
    const dialogueBoxes = positionedImages.filter(img => img.isDialogueBox && img.layerType !== 'text');
    const orderNumber = getNextDialogueBoxNumber(positionedImages);
    
    const rect = previewRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    
    const startPixelX = 60;
    const startPixelY = 60;
    const offsetPixelX = orderNumber * GRID_SIZE_PX;
    const offsetPixelY = orderNumber * (GRID_SIZE_PX * 2);
    
    const finalPixelX = startPixelX + offsetPixelX;
    const finalPixelY = startPixelY + offsetPixelY;
    
    const percentX = (finalPixelX / rect.width) * 100;
    const percentY = (finalPixelY / rect.height) * 100;
    
    // Generate unique ID to link box and text layers
    const dialogueId = `dialogue-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    
    const width = 200;
    const height = 100;
    const padding = 8;
    
    // Render box layer (background, border, badges)
    const boxBlob = await renderDialogueBoxSurface({
      borderColor: "#000000",
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      width,
      height,
      orderNumber,
      hideOrderNumber: hideOrderNumber,
      useNarration: useNarration,
      characterName: undefined,
    });
    const boxUrl = URL.createObjectURL(boxBlob);
    const boxFileName = `dialogue-box-${Date.now()}.png`;
    const boxFile = new File([boxBlob], boxFileName, { type: 'image/png' });
    
    setPreviewUrls(prev => new Map(prev).set(boxFileName, boxUrl));
    
    // Render text layer (text only, transparent background)
    const textBlob = await renderDialogueTextSurface({
      text: "",
      fontFamily: "Arial",
      fontColor: "#000000",
      fontSize: 14,
      width,
      height,
      padding,
      useNarration: useNarration,
      characterName: undefined,
    });
    const textUrl = URL.createObjectURL(textBlob);
    const textFileName = `dialogue-text-${Date.now()}.png`;
    const textFile = new File([textBlob], textFileName, { type: 'image/png' });
    
    setPreviewUrls(prev => new Map(prev).set(textFileName, textUrl));
    
    // Create box layer
    const newBoxLayer: PositionedImage = {
      url: boxUrl,
      order: orderNumber,
      x: percentX,
      y: percentY,
      scale: 1,
      rotate: 0,
      isDialogueBox: true,
      isTextField: false,
      isShape: false,
      dialogueText: "",
      characterId: null,
      voiceFileUrl: null,
      useNarration: useNarration,
      voiceSourceType: lastVoiceSourceType,
      speechifyVoiceId: lastSpeechifyVoiceId,
      borderColor: "#000000",
      backgroundColor: "rgba(255, 255, 255, 0.9)",
      fontFamily: "Arial",
      fontColor: "#000000",
      fontSize: 14,
      hideOrderNumber: hideOrderNumber,
      dialogueBoxOrderNumber: orderNumber,
      delay: 0,
      dialogueId,
      layerType: "box" as const,
      textPadding: padding,
      width,
      height,
      isNew: true,
      file: boxFile,
      fileName: boxFileName,
    };
    
    // Create text layer (positioned at same location as box)
    const newTextLayer: PositionedImage = {
      url: textUrl,
      order: orderNumber,
      x: percentX,
      y: percentY,
      scale: 1,
      rotate: 0,
      isDialogueBox: true,
      isTextField: false,
      isShape: false,
      dialogueText: "",
      characterId: null,
      voiceFileUrl: null,
      useNarration: useNarration,
      voiceSourceType: lastVoiceSourceType,
      speechifyVoiceId: lastSpeechifyVoiceId,
      borderColor: "#000000",
      backgroundColor: "transparent",
      fontFamily: "Arial",
      fontColor: "#000000",
      fontSize: 14,
      hideOrderNumber: hideOrderNumber,
      dialogueBoxOrderNumber: orderNumber,
      delay: 0,
      dialogueId,
      layerType: "text" as const,
      textPadding: padding,
      width,
      height,
      isNew: true,
      file: textFile,
      fileName: textFileName,
    };
    
    setPositionedImages(prev => [...prev, newBoxLayer, newTextLayer]);
    const newIndex = positionedImages.length;
    setExpandedDialogues(prev => new Set(prev).add(newIndex));
    
    // Auto-collapse cover settings when dialogue box is added
    setCoverSettingsCollapsed(true);
  };

  const handleRegenerateDialogueImage = async (index: number) => {
    // Read current dialogue config using functional update to avoid closure
    let dialogueConfig: any = null;
    let oldFileName: string | null = null;
    let isLayered = false;
    let layerType: "box" | "text" | "legacy" | undefined = undefined;
    let dialogueId: string | undefined = undefined;
    let pairedLayerIndex: number | null = null;
    let oldPairedFileName: string | null = null;
    
    setPositionedImages(images => {
      const currentDialogue = images[index];
      
      if (!currentDialogue?.isDialogueBox) return images;
      
      // Check if this is a layered dialogue box
      isLayered = !!(currentDialogue.dialogueId && (currentDialogue.layerType === "box" || currentDialogue.layerType === "text"));
      layerType = currentDialogue.layerType;
      dialogueId = currentDialogue.dialogueId;
      
      // If layered, find the paired layer
      if (isLayered && dialogueId) {
        const targetLayerType = layerType === "box" ? "text" : "box";
        pairedLayerIndex = images.findIndex((img, idx) => 
          idx !== index && 
          img.dialogueId === dialogueId && 
          img.layerType === targetLayerType
        );
        if (pairedLayerIndex !== -1) {
          oldPairedFileName = images[pairedLayerIndex].file?.name || null;
        }
      }
      
      // Count dialogue boxes to get the correct order number
      const dialogueBoxes = images.filter(img => img.isDialogueBox);
      const orderNumber = dialogueBoxes.findIndex(db => db === currentDialogue);
      
      const character = characters.find(c => c.id === currentDialogue.characterId);
      const characterName = currentDialogue.characterId === "narrator" 
        ? "Narrator" 
        : character?.name || undefined;
      
      dialogueConfig = {
        text: currentDialogue.dialogueText || "",
        characterId: currentDialogue.characterId || null,
        characterName,
        useNarration: currentDialogue.useNarration || false,
        borderColor: currentDialogue.borderColor || "#000000",
        backgroundColor: currentDialogue.backgroundColor || "rgba(255, 255, 255, 0.9)",
        fontFamily: currentDialogue.fontFamily || "Arial",
        fontColor: currentDialogue.fontColor || "#000000",
        fontSize: currentDialogue.fontSize || 14,
        width: currentDialogue.width || 200,
        height: currentDialogue.height || 100,
        orderNumber,
        hideOrderNumber: currentDialogue.hideOrderNumber || false,
        padding: currentDialogue.textPadding || 8,
      };
      
      oldFileName = currentDialogue.file?.name || null;
      
      // Return unchanged for now
      return images;
    });
    
    if (!dialogueConfig) return;
    
    try {
      // Handle layered dialogue boxes (box + text layers)
      if (isLayered && layerType && dialogueId) {
        if (layerType === "box") {
          // Regenerate box layer
          const boxBlob = await renderDialogueBoxSurface({
            borderColor: dialogueConfig.borderColor,
            backgroundColor: dialogueConfig.backgroundColor,
            width: dialogueConfig.width,
            height: dialogueConfig.height,
            orderNumber: dialogueConfig.orderNumber,
            hideOrderNumber: dialogueConfig.hideOrderNumber,
            useNarration: dialogueConfig.useNarration,
            characterName: dialogueConfig.characterName,
          });
          const boxUrl = URL.createObjectURL(boxBlob);
          const boxFileName = `dialogue-box-${Date.now()}.png`;
          const boxFile = new File([boxBlob], boxFileName, { type: 'image/png' });
          
          // Clean up old preview URL
          if (oldFileName) {
            const oldUrl = previewUrls.get(oldFileName);
            if (oldUrl) {
              URL.revokeObjectURL(oldUrl);
              setPreviewUrls(prev => {
                const newMap = new Map(prev);
                newMap.delete(oldFileName!);
                return newMap;
              });
            }
          }
          
          setPreviewUrls(prev => new Map(prev).set(boxFileName, boxUrl));
          
          // Update box layer
          setPositionedImages(images => {
            const current = images[index];
            if (!current) return images;
            
            const updated = [...images];
            updated[index] = {
              ...current,
              url: boxUrl,
              file: boxFile,
              fileName: boxFileName,
            };
            return updated;
          });
          
          // Also regenerate paired text layer if it exists
          if (pairedLayerIndex !== null && pairedLayerIndex !== -1) {
            const textBlob = await renderDialogueTextSurface({
              text: dialogueConfig.text,
              fontFamily: dialogueConfig.fontFamily,
              fontColor: dialogueConfig.fontColor,
              fontSize: dialogueConfig.fontSize,
              width: dialogueConfig.width,
              height: dialogueConfig.height,
              padding: dialogueConfig.padding,
              useNarration: dialogueConfig.useNarration,
              characterName: dialogueConfig.characterName,
            });
            const textUrl = URL.createObjectURL(textBlob);
            const textFileName = `dialogue-text-${Date.now()}.png`;
            const textFile = new File([textBlob], textFileName, { type: 'image/png' });
            
            // Clean up old paired preview URL
            if (oldPairedFileName) {
              const oldUrl = previewUrls.get(oldPairedFileName);
              if (oldUrl) {
                URL.revokeObjectURL(oldUrl);
                setPreviewUrls(prev => {
                  const newMap = new Map(prev);
                  newMap.delete(oldPairedFileName!);
                  return newMap;
                });
              }
            }
            
            setPreviewUrls(prev => new Map(prev).set(textFileName, textUrl));
            
            // Update text layer
            setPositionedImages(images => {
              const current = images[pairedLayerIndex!];
              if (!current) return images;
              
              const updated = [...images];
              updated[pairedLayerIndex!] = {
                ...current,
                url: textUrl,
                file: textFile,
                fileName: textFileName,
              };
              return updated;
            });
          }
        } else if (layerType === "text") {
          // Regenerate text layer
          const textBlob = await renderDialogueTextSurface({
            text: dialogueConfig.text,
            fontFamily: dialogueConfig.fontFamily,
            fontColor: dialogueConfig.fontColor,
            fontSize: dialogueConfig.fontSize,
            width: dialogueConfig.width,
            height: dialogueConfig.height,
            padding: dialogueConfig.padding,
            useNarration: dialogueConfig.useNarration,
            characterName: dialogueConfig.characterName,
          });
          const textUrl = URL.createObjectURL(textBlob);
          const textFileName = `dialogue-text-${Date.now()}.png`;
          const textFile = new File([textBlob], textFileName, { type: 'image/png' });
          
          // Clean up old preview URL
          if (oldFileName) {
            const oldUrl = previewUrls.get(oldFileName);
            if (oldUrl) {
              URL.revokeObjectURL(oldUrl);
              setPreviewUrls(prev => {
                const newMap = new Map(prev);
                newMap.delete(oldFileName!);
                return newMap;
              });
            }
          }
          
          setPreviewUrls(prev => new Map(prev).set(textFileName, textUrl));
          
          // Update text layer
          setPositionedImages(images => {
            const current = images[index];
            if (!current) return images;
            
            const updated = [...images];
            updated[index] = {
              ...current,
              url: textUrl,
              file: textFile,
              fileName: textFileName,
            };
            return updated;
          });
          
          // Also regenerate paired box layer if it exists
          if (pairedLayerIndex !== null && pairedLayerIndex !== -1) {
            const boxBlob = await renderDialogueBoxSurface({
              borderColor: dialogueConfig.borderColor,
              backgroundColor: dialogueConfig.backgroundColor,
              width: dialogueConfig.width,
              height: dialogueConfig.height,
              orderNumber: dialogueConfig.orderNumber,
              hideOrderNumber: dialogueConfig.hideOrderNumber,
              useNarration: dialogueConfig.useNarration,
              characterName: dialogueConfig.characterName,
            });
            const boxUrl = URL.createObjectURL(boxBlob);
            const boxFileName = `dialogue-box-${Date.now()}.png`;
            const boxFile = new File([boxBlob], boxFileName, { type: 'image/png' });
            
            // Clean up old paired preview URL
            if (oldPairedFileName) {
              const oldUrl = previewUrls.get(oldPairedFileName);
              if (oldUrl) {
                URL.revokeObjectURL(oldUrl);
                setPreviewUrls(prev => {
                  const newMap = new Map(prev);
                  newMap.delete(oldPairedFileName!);
                  return newMap;
                });
              }
            }
            
            setPreviewUrls(prev => new Map(prev).set(boxFileName, boxUrl));
            
            // Update box layer
            setPositionedImages(images => {
              const current = images[pairedLayerIndex!];
              if (!current) return images;
              
              const updated = [...images];
              updated[pairedLayerIndex!] = {
                ...current,
                url: boxUrl,
                file: boxFile,
                fileName: boxFileName,
              };
              return updated;
            });
          }
        }
      } else {
        // Handle legacy single-image dialogue boxes
        const imageBlob = await renderDialogueBoxAsImage(dialogueConfig);
        const imageUrl = URL.createObjectURL(imageBlob);
        const fileName = `dialogue-${Date.now()}.png`;
        const file = new File([imageBlob], fileName, { type: 'image/png' });
        
        // Clean up old preview URL if it exists
        if (oldFileName) {
          const oldUrl = previewUrls.get(oldFileName);
          if (oldUrl) {
            URL.revokeObjectURL(oldUrl);
            setPreviewUrls(prev => {
              const newMap = new Map(prev);
              newMap.delete(oldFileName!);
              return newMap;
            });
          }
        }
        
        setPreviewUrls(prev => new Map(prev).set(fileName, imageUrl));
        
        // Update with regenerated image - PRESERVE POSITION FROM CURRENT STATE
        setPositionedImages(images => {
          const current = images[index];
          if (!current) return images;
          
          const updated = [...images];
          // Preserve ALL current properties, only update url, file, and fileName
          updated[index] = {
            ...current,
            url: imageUrl,
            file,
            fileName,
          };
          return updated;
        });
      }
    } catch (error) {
      console.error('Failed to regenerate dialogue box image:', error);
    }
  };

  const handleDialoguePropertyChange = (index: number, updates: Partial<Image>) => {
    const img = positionedImagesRef.current[index];
    
    // For layered dialogue boxes (new system), update both box and text layers
    if (img.dialogueId && img.layerType !== "legacy") {
      const dialogueId = img.dialogueId;
      
      setPositionedImages(prev => {
        return prev.map((item) => {
          // Update both layers that share the same dialogueId
          if (item.dialogueId === dialogueId) {
            return { ...item, ...updates };
          }
          return item;
        });
      });
      
      // Trigger regeneration for all layers with this dialogueId
      const layersToRegenerate = positionedImagesRef.current
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => item.dialogueId === dialogueId);
      
      layersToRegenerate.forEach(({ idx }) => {
        const existingTimeout = regenerationTimeoutRef.current.get(idx);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
        }
        
        const timeout = setTimeout(() => {
          handleRegenerateDialogueImage(idx);
          regenerationTimeoutRef.current.delete(idx);
        }, 500);
        
        regenerationTimeoutRef.current.set(idx, timeout);
      });
    } else {
      // Legacy dialogue box system - single image
      setPositionedImages(prev => {
        const updated = [...prev];
        updated[index] = { ...updated[index], ...updates };
        return updated;
      });
      
      const existingTimeout = regenerationTimeoutRef.current.get(index);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }
      
      const timeout = setTimeout(() => {
        handleRegenerateDialogueImage(index);
        regenerationTimeoutRef.current.delete(index);
      }, 500);
      
      regenerationTimeoutRef.current.set(index, timeout);
    }
  };

  const handleRemoveImage = (index: number) => {
    const img = positionedImages[index];
    if (img.isNew && img.fileName) {
      const url = previewUrls.get(img.fileName);
      if (url) {
        URL.revokeObjectURL(url);
        const newMap = new Map(previewUrls);
        newMap.delete(img.fileName);
        setPreviewUrls(newMap);
      }
    }
    
    // If this image has a dialogueId, remove all linked layers (box and text)
    if (img.dialogueId) {
      const dialogueId = img.dialogueId;
      
      // Build a new expanded dialogues set based on the filtered images
      const filteredImages = positionedImages.filter(image => image.dialogueId !== dialogueId);
      const newExpanded = new Set<number>();
      
      // Map old indices in expandedDialogues to new indices after filtering
      expandedDialogues.forEach(oldIndex => {
        const oldImage = positionedImages[oldIndex];
        // Only keep expanded state if the image wasn't removed
        if (oldImage && oldImage.dialogueId !== dialogueId) {
          // Find this image's new index in the filtered array
          const newIndex = filteredImages.findIndex(img => 
            img.url === oldImage.url && 
            img.order === oldImage.order &&
            img.x === oldImage.x &&
            img.y === oldImage.y
          );
          if (newIndex !== -1) {
            newExpanded.add(newIndex);
          }
        }
      });
      
      // Renumber dialogue boxes after removal
      setPositionedImages(renumberDialogueBoxes(filteredImages));
      setExpandedDialogues(newExpanded);
    } else {
      // Otherwise just remove the single image
      const filteredImages = positionedImages.filter((_, i) => i !== index);
      // Renumber dialogue boxes after removal
      setPositionedImages(renumberDialogueBoxes(filteredImages));
      
      if (expandedDialogues.has(index)) {
        const newExpanded = new Set(expandedDialogues);
        newExpanded.delete(index);
        const adjustedExpanded = new Set<number>();
        newExpanded.forEach(i => {
          if (i > index) {
            adjustedExpanded.add(i - 1);
          } else {
            adjustedExpanded.add(i);
          }
        });
        setExpandedDialogues(adjustedExpanded);
      }
    }
  };

  const handleUpdateImage = (index: number, field: keyof PositionedImage, value: any) => {
    setPositionedImages(current => {
      const updated = [...current];
      const targetImage = updated[index];
      
      // Update the target image
      updated[index] = { ...updated[index], [field]: value };
      
      // For width changes on text fields, trigger regeneration to rewrap text
      if (field === 'width' && targetImage.isTextField && targetImage.fileName) {
        // Use fileName as a stable identifier for debouncing
        const textFieldKey = targetImage.fileName;
        const existingTimeout = regenerationTimeoutRef.current.get(index);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
        }
        
        const timeout = setTimeout(() => {
          // Find the text field by fileName in the current state
          setPositionedImages(currentImages => {
            const currentIndex = currentImages.findIndex(img => img.fileName === textFieldKey);
            if (currentIndex !== -1) {
              handleRegenerateTextField(currentIndex);
            }
            regenerationTimeoutRef.current.delete(index);
            return currentImages;
          });
        }, 100);
        
        regenerationTimeoutRef.current.set(index, timeout);
        return updated;
      }
      
      // For width/height changes on dialogue boxes, update BOTH layers (box and text)
      // so they stay synchronized
      if ((field === 'width' || field === 'height') && targetImage.dialogueId) {
        const dialogueId = targetImage.dialogueId;
        updated.forEach((img, idx) => {
          if (idx !== index && img.dialogueId === dialogueId) {
            updated[idx] = { ...updated[idx], [field]: value };
          }
        });
        return updated;
      }
      
      // For other fields (like position, rotation, etc), update all linked layers
      if (targetImage.dialogueId) {
        const dialogueId = targetImage.dialogueId;
        updated.forEach((img, idx) => {
          if (idx !== index && img.dialogueId === dialogueId) {
            updated[idx] = { ...updated[idx], [field]: value };
          }
        });
      }
      
      return updated;
    });
  };

  const handleMoveImageUp = (index: number) => {
    if (index === 0) return; // Can't move first image up
    const updated = [...positionedImages];
    [updated[index - 1], updated[index]] = [updated[index], updated[index - 1]];
    setPositionedImages(renumberDialogueBoxes(updated));
  };

  const handleMoveImageDown = (index: number) => {
    if (index === positionedImages.length - 1) return; // Can't move last image down
    const updated = [...positionedImages];
    [updated[index], updated[index + 1]] = [updated[index + 1], updated[index]];
    setPositionedImages(renumberDialogueBoxes(updated));
  };

  const handleAddTag = (tag: string) => {
    const trimmedTag = tag.trim();
    const wordCount = trimmedTag.split(/\s+/).length;
    
    if (trimmedTag && wordCount <= 2 && !tags.includes(trimmedTag)) {
      setTags(prev => [...prev, trimmedTag]);
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(prev => prev.filter(tag => tag !== tagToRemove));
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddTag(tagInput);
    }
  };

  const handleMouseDown = (index: number, type: 'image' | 'dialogue', e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setDraggingType(type);
    setInteractionMode('move');
    
    // Calculate and store the offset between mouse position and image position
    if (previewRef.current) {
      const rect = previewRef.current.getBoundingClientRect();
      const mouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const mouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;
      
      const img = positionedImages[index];
      if (img) {
        setInteractionStart({
          x: mouseXPercent - img.x,
          y: mouseYPercent - img.y,
          value: 0
        });
      }
    }
  };

  const handleScaleStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('scale');
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: positionedImages[index].scale || 1
    });
  };

  const handleRemoveBackground = async (index: number) => {
    const img = positionedImages[index];
    if (!img || !img.url) return;

    console.log('[Remove BG] Image:', { url: img.url, hasFile: !!img.file, isBlobUrl: img.url.startsWith('blob:') });

    setRemovingBackgroundIndex(index);

    try {
      let response: Response;

      // If image is a blob URL (newly uploaded), send the file directly
      if (img.url.startsWith('blob:') && img.file) {
        console.log('[Remove BG] Sending file via FormData');
        const formData = new FormData();
        formData.append('imageFile', img.file);
        
        response = await fetch('/api/remove-background', {
          method: 'POST',
          body: formData,
        });
      } else {
        // Otherwise send the image URL
        console.log('[Remove BG] Sending image URL:', img.url);
        response = await fetch('/api/remove-background', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ imageUrl: img.url }),
        });
      }

      if (!response.ok) {
        throw new Error('Failed to remove background');
      }

      const data = await response.json();

      // Update the image with the new URL
      setPositionedImages(prev => {
        const updated = [...prev];
        updated[index] = {
          ...updated[index],
          url: data.url,
          isNew: true, // Mark as new so it doesn't get uploaded again
        };
        return updated;
      });

      toast({
        title: "Background removed",
        description: "The background has been successfully removed from the image.",
      });
    } catch (error) {
      console.error('Error removing background:', error);
      toast({
        title: "Error",
        description: "Failed to remove background. Please try again.",
        variant: "destructive",
      });
    } finally {
      setRemovingBackgroundIndex(null);
    }
  };

  const handleRotateStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('rotate');
    const img = positionedImages[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img.rotate || 0
    });
  };

  const handleWidthResizeStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('resize-width');
    const img = positionedImages[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img.width || 300
    });
  };

  const handleHeightResizeStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setInteractionMode('resize-height');
    const img = positionedImages[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img.height || 150
    });
  };

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingIndex === null || !previewRef.current || interactionMode === null) return;

    if (interactionMode === 'move' && interactionStart) {
      const rect = previewRef.current.getBoundingClientRect();
      const mouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const mouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;

      // Calculate position by subtracting the drag offset
      const topLeftX = mouseXPercent - interactionStart.x;
      const topLeftY = mouseYPercent - interactionStart.y;

      const snapped = snapToGrid(topLeftX, topLeftY, rect.width, rect.height, gridSize);

      const updated = [...positionedImages];
      const draggedImage = updated[draggingIndex];
      
      // Update the dragged image position
      updated[draggingIndex] = {
        ...updated[draggingIndex],
        x: snapped.x,
        y: snapped.y
      };
      
      // If this image has a dialogueId, also move all linked layers (box and text)
      if (draggedImage && draggedImage.dialogueId) {
        const dialogueId = draggedImage.dialogueId;
        // Find and update all other images with the same dialogueId
        updated.forEach((img, idx) => {
          if (idx !== draggingIndex && img.dialogueId === dialogueId) {
            updated[idx] = {
              ...updated[idx],
              x: snapped.x,
              y: snapped.y
            };
          }
        });
      }
      
      setPositionedImages(updated);
    } else if (interactionMode === 'scale' && interactionStart) {
      const deltaY = e.clientY - interactionStart.y;
      const scaleDelta = deltaY * 0.01;
      const newScale = Math.max(0.5, Math.min(3, interactionStart.value + scaleDelta));
      handleUpdateImage(draggingIndex, 'scale', newScale);
    } else if (interactionMode === 'rotate' && interactionStart) {
      const deltaX = e.clientX - interactionStart.x;
      const rotateDelta = deltaX * 2;
      const newRotate = (interactionStart.value + rotateDelta) % 360;
      handleUpdateImage(draggingIndex, 'rotate', newRotate);
    } else if (interactionMode === 'resize-width' && interactionStart) {
      const deltaX = e.clientX - interactionStart.x;
      const newWidth = Math.max(100, Math.min(1200, interactionStart.value + deltaX));
      handleUpdateImage(draggingIndex, 'width', newWidth);
    } else if (interactionMode === 'resize-height' && interactionStart) {
      const deltaY = e.clientY - interactionStart.y;
      const newHeight = Math.max(50, Math.min(800, interactionStart.value + deltaY));
      handleUpdateImage(draggingIndex, 'height', newHeight);
    }
  };

  const handlePreviewMouseUp = () => {
    // If we were resizing a dialogue box or text field, trigger regeneration
    if (draggingIndex !== null && (interactionMode === 'resize-width' || interactionMode === 'resize-height')) {
      const img = positionedImages[draggingIndex];
      if (img?.isDialogueBox) {
        handleRegenerateDialogueImage(draggingIndex);
      } else if (img?.isTextField) {
        handleRegenerateTextField(draggingIndex);
      }
    }
    
    setDraggingIndex(null);
    setDraggingType(null);
    setInteractionMode(null);
    setInteractionStart(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate narration settings for dialogue boxes that have useNarration enabled
    const dialogueBoxes = positionedImages.filter(img => img.isDialogueBox);
    const dialogueBoxesWithNarration = dialogueBoxes.filter(img => img.useNarration);
    
    if (dialogueBoxesWithNarration.length > 0) {
      // Check that all dialogue boxes with narration enabled have either audio file or Speechify voice
      const missingNarration = dialogueBoxesWithNarration.some(img => {
        const hasAudioFile = img.voiceSourceType === 'audio_file' && img.voiceFileUrl;
        const hasSpeechifyVoice = img.voiceSourceType === 'speechify_voice' && img.speechifyVoiceId;
        
        return !hasAudioFile && !hasSpeechifyVoice;
      });
      
      if (missingNarration) {
        toast({
          title: "Narration Settings Required",
          description: "One or more dialogue boxes with narration enabled are missing audio file or Speechify voice settings",
          variant: "destructive",
        });
        return;
      }
    }
    
    const coverImages: Image[] = positionedImages.map(img => ({
      url: img.url,
      order: img.order,
      x: img.x,
      y: img.y,
      scale: img.scale,
      rotate: img.rotate,
      isDialogueBox: img.isDialogueBox,
      isTextField: img.isTextField,
      isShape: img.isShape || false,
      textContent: img.textContent,
      dialogueText: img.dialogueText,
      characterId: img.characterId,
      voiceFileUrl: img.voiceFileUrl,
      useNarration: img.useNarration,
      voiceSourceType: img.voiceSourceType,
      speechifyVoiceId: img.speechifyVoiceId,
      borderColor: img.borderColor,
      backgroundColor: img.backgroundColor || "rgba(255, 255, 255, 0.9)",
      fontFamily: img.fontFamily,
      fontColor: img.fontColor,
      fontSize: img.fontSize,
      hideOrderNumber: img.hideOrderNumber,
      delay: img.delay,
      layerType: img.layerType || "legacy",
      textPadding: img.textPadding || 8,
      width: img.width,
      height: img.height,
      fileName: img.fileName,
    }));

    const coverFiles: File[] = positionedImages
      .filter(img => img.file && img.url.startsWith('blob:'))
      .map(img => img.file!);

    onSave({ 
      title,
      description: description || null,
      coverImages, 
      coverFiles, 
      isPublic,
      availableToChildren,
      backgroundColor,
      accessType,
      readLimitType: accessType === 'unlimited' ? null : readLimitType,
      maxReads: accessType === 'unlimited' || readLimitType === 'reads' ? null : (readLimitType === 'reads' ? maxReads : null),
      maxPages: accessType === 'unlimited' || readLimitType === 'pages' ? null : (readLimitType === 'pages' ? maxPages : null),
      enablePdfExport,
      pdfExportRequiresPurchase: exportRequiresPurchase,
      enableEbookExport,
      ebookExportRequiresPurchase: exportRequiresPurchase,
      enableKindleExport,
      kindleExportRequiresPurchase: exportRequiresPurchase,
      category: category || null,
      tags,
      bookLanguage: bookLanguage || null,
      price: price || null,
      dialogueDelay,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="min-h-screen flex flex-col lg:flex-row gap-6">
      {/* Left Column: Edit Options */}
      <div className="lg:w-2/5 space-y-6 overflow-y-auto max-h-screen">
        <div>
          <h2 className="font-heading text-2xl mb-4">
            {book ? "Edit Book Cover" : "Create New Book"}
          </h2>
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg">Cover Settings</h3>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setCoverSettingsCollapsed(!coverSettingsCollapsed)}
              data-testid="button-toggle-cover-settings"
            >
              {coverSettingsCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>

          {!coverSettingsCollapsed && (
            <>
              <div>
                <Label htmlFor="book-title">Book Title</Label>
                <Input
                  id="book-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter book title..."
                  required
                  data-testid="input-book-title"
                />
              </div>

              <div>
                <Label htmlFor="book-description">Description</Label>
                <Textarea
                  id="book-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter a short description of the book..."
                  rows={3}
                  data-testid="textarea-book-description"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="book-price">Price ($)</Label>
                  <Input
                    id="book-price"
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    data-testid="input-book-price"
                  />
                </div>

                <div>
                  <Label htmlFor="book-language">Book Language</Label>
                  <Select value={bookLanguage} onValueChange={setBookLanguage}>
                    <SelectTrigger id="book-language" data-testid="select-book-language">
                      <SelectValue placeholder="Select book language" />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((lang) => (
                        <SelectItem key={lang.code} value={lang.code}>
                          <span className="flex items-center gap-2">
                            <FlagIcon countryCode={lang.countryCode} />
                            <span>{lang.name}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="dialogue-delay" className="text-sm">Delay Between Dialogue Boxes (seconds)</Label>
                <Input
                  id="dialogue-delay"
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={dialogueDelay / 1000}
                  onChange={(e) => {
                    const seconds = parseFloat(e.target.value) || 0;
                    setDialogueDelay(Math.round(seconds * 1000));
                  }}
                  className="h-9"
                  data-testid="input-dialogue-delay"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Controls the pause between reading dialogue boxes with narration enabled throughout the entire book
                </p>
              </div>

              {/* Share with Siblings - Only show for child accounts */}
              {!!user?.parentUserId && book && (
                <div className="border-t pt-4">
                  <Label className="font-semibold text-sm">Share for Editing</Label>
                  <p className="text-xs text-muted-foreground mt-1 mb-3">
                    Share this book with sibling accounts
                  </p>
                  
                  {siblings.length > 0 ? (
                    <>
                      <div className="flex gap-2 mb-3">
                        <Select value={selectedSiblingId} onValueChange={setSelectedSiblingId}>
                          <SelectTrigger className="text-sm" data-testid="select-sibling">
                            <SelectValue placeholder="Select sibling" />
                          </SelectTrigger>
                          <SelectContent>
                            {siblings.map((sibling: any) => (
                              <SelectItem key={sibling.id} value={sibling.id} data-testid={`option-sibling-${sibling.id}`}>
                                {sibling.firstName || sibling.email}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => selectedSiblingId && shareBookMutation.mutate(selectedSiblingId)}
                          disabled={!selectedSiblingId || shareBookMutation.isPending || bookShares.some((s: any) => s.childUserId === selectedSiblingId)}
                          data-testid="button-share-with-sibling"
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>

                      {bookShares.length > 0 && (
                        <div className="space-y-2 text-xs">
                          <p className="font-medium">Shared with:</p>
                          {bookShares.map((share: any) => (
                            <div key={share.childUserId} className="flex items-center justify-between p-1.5 bg-muted rounded">
                              <span>{share.childUser?.firstName || share.childUser?.email}</span>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => revokeShareMutation.mutate(share.childUserId)}
                                disabled={revokeShareMutation.isPending}
                                className="h-6 w-6 p-0"
                                data-testid={`button-revoke-share-${share.childUserId}`}
                              >
                                <X className="w-3 h-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">No sibling accounts available to share with</p>
                  )}
                </div>
              )}

              <div>
                <Label htmlFor="book-category">Category</Label>
                <select
                  id="book-category"
                  value={category || ""}
                  onChange={(e) => setCategory(e.target.value || null)}
                  className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  data-testid="select-book-category"
                >
                  <option value="">No Category</option>
                  {BOOK_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <Label htmlFor="book-tags">Tags (2 words max per tag)</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    id="book-tags"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleTagInputKeyDown}
                    placeholder="Add a tag..."
                    data-testid="input-book-tag"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => handleAddTag(tagInput)}
                    data-testid="button-add-tag"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {tags.map(tag => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="gap-1"
                        data-testid={`badge-tag-${tag}`}
                      >
                        {tag}
                        <X
                          className="w-3 h-3 cursor-pointer hover-elevate"
                          onClick={() => handleRemoveTag(tag)}
                          data-testid={`button-remove-tag-${tag}`}
                        />
                      </Badge>
                    ))}
                  </div>
                )}
                {frequentTags.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-muted-foreground mb-2">Suggested tags:</p>
                    <div className="flex flex-wrap gap-2">
                      {frequentTags.slice(0, 10).map(({ tag }) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="cursor-pointer hover-elevate"
                          onClick={() => handleAddTag(tag)}
                          data-testid={`badge-suggested-tag-${tag}`}
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {user && !user.parentUserId && (
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="public-toggle">Make Public</Label>
                    <p className="text-sm text-muted-foreground">
                      Public books appear on the home page for everyone to read
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {book?.approvalStatus === "pending_approval" && (
                      <p className="text-sm text-orange-600 dark:text-orange-400 font-medium flex items-center gap-1" data-testid="text-pending-approval">
                        <Clock className="w-4 h-4" />
                        Pending Approval
                      </p>
                    )}
                    {book?.approvalStatus === "approved" && (
                      <p className="text-sm text-green-600 dark:text-green-400 font-medium flex items-center gap-1" data-testid="text-approved">
                        <CheckCircle className="w-4 h-4" />
                        Approved
                      </p>
                    )}
                    <Switch
                      id="public-toggle"
                      checked={isPublic}
                      onCheckedChange={setIsPublic}
                      data-testid="switch-public"
                    />
                  </div>
                </div>
              )}

              {/* Available to Children - Only show for parent accounts */}
              {user && !user.parentUserId && (user.userType === "Family/Team Account" || user.userType === "Content Creator") && (
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="children-toggle">Available to Child Accounts</Label>
                    <p className="text-sm text-muted-foreground">
                      Make this book available to your child accounts (does not require approval)
                    </p>
                  </div>
                  <Switch
                    id="children-toggle"
                    checked={availableToChildren}
                    onCheckedChange={setAvailableToChildren}
                    data-testid="switch-available-to-children"
                  />
                </div>
              )}


              {/* Access Control - Only show when public */}
              {isPublic && (
                <div className="border-t pt-4 space-y-4">
                  <div>
                    <Label className="text-base font-semibold">Access Control</Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      Control how readers can access this book
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="access-type">Access Type</Label>
                    <select
                      id="access-type"
                      value={accessType}
                      onChange={(e) => {
                        setAccessType(e.target.value);
                        if (e.target.value === "unlimited") {
                          setReadLimitType(null);
                        }
                      }}
                      className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                      data-testid="select-access-type"
                    >
                      <option value="unlimited">Unlimited Access</option>
                      <option value="limited">Limited Access</option>
                      <option value="purchase_only">Purchase Only</option>
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">
                      {accessType === "purchase_only" 
                        ? "Users must purchase to read or export this book"
                        : accessType === "limited"
                        ? "Users can read with limits (export options may require purchase)"
                        : "Users can read for free (export options may require purchase)"}
                    </p>
                  </div>

                  {accessType === "limited" && (
                    <>
                      <div>
                        <Label htmlFor="limit-type">Reading Limit Type</Label>
                        <select
                          id="limit-type"
                          value={readLimitType || "none"}
                          onChange={(e) => setReadLimitType(e.target.value === "none" ? null : e.target.value)}
                          className="w-full mt-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                          data-testid="select-limit-type"
                        >
                          <option value="none">None</option>
                          <option value="reads">Limit Number of Reads</option>
                          <option value="pages">Limit Number of Pages</option>
                        </select>
                      </div>

                      {readLimitType === 'reads' && (
                        <div>
                          <Label htmlFor="max-reads">Maximum Reads</Label>
                          <Input
                            id="max-reads"
                            type="number"
                            min="1"
                            value={maxReads}
                            onChange={(e) => setMaxReads(parseInt(e.target.value) || 1)}
                            data-testid="input-max-reads"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Readers can open the book this many times
                          </p>
                        </div>
                      )}

                      {readLimitType === 'pages' && (
                        <div>
                          <Label htmlFor="max-pages">Maximum Pages</Label>
                          <Input
                            id="max-pages"
                            type="number"
                            min="1"
                            value={maxPages}
                            onChange={(e) => setMaxPages(parseInt(e.target.value) || 1)}
                            data-testid="input-max-pages"
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            Readers can view up to this many pages
                          </p>
                        </div>
                      )}

                      <div className="bg-muted/50 rounded-md p-3 text-xs text-muted-foreground">
                        <p className="font-medium mb-1">Note:</p>
                        <ul className="list-disc list-inside space-y-1">
                          <li>Admins have unlimited access</li>
                          <li>You (the creator) have unlimited access</li>
                          <li>Other users are bound by these limits</li>
                        </ul>
                      </div>
                    </>
                  )}

                  {/* Export Options */}
                  <div className="border-t pt-4 space-y-4">
                <div>
                  <Label className="text-base font-semibold">Export Options</Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Enable download options for readers
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="export-require-purchase"
                    checked={exportRequiresPurchase}
                    onCheckedChange={(checked) => setExportRequiresPurchase(checked as boolean)}
                    data-testid="checkbox-export-require-purchase"
                  />
                  <Label htmlFor="export-require-purchase" className="text-sm cursor-pointer">
                    Require purchase to export (applies to all export formats)
                  </Label>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="pdf-export-toggle">Enable PDF Export</Label>
                      <p className="text-sm text-muted-foreground">
                        Allow readers to download this book as a PDF
                      </p>
                    </div>
                    <Switch
                      id="pdf-export-toggle"
                      checked={enablePdfExport}
                      onCheckedChange={setEnablePdfExport}
                      data-testid="switch-pdf-export"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="ebook-export-toggle">Enable Ebook Export</Label>
                      <p className="text-sm text-muted-foreground">
                        Allow readers to download this book as an EPUB ebook
                      </p>
                    </div>
                    <Switch
                      id="ebook-export-toggle"
                      checked={enableEbookExport}
                      onCheckedChange={setEnableEbookExport}
                      data-testid="switch-ebook-export"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="kindle-export-toggle">Enable Kindle Export</Label>
                      <p className="text-sm text-muted-foreground">
                        Allow readers to download this book in Kindle format
                      </p>
                    </div>
                    <Switch
                      id="kindle-export-toggle"
                      checked={enableKindleExport}
                      onCheckedChange={setEnableKindleExport}
                      data-testid="switch-kindle-export"
                    />
                  </div>
                </div>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>

        {positionedImages.filter(img => !img.isDialogueBox).length > 0 && (
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-heading text-lg">Images ({positionedImages.filter(img => !img.isDialogueBox).length})</h3>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setImagesCollapsed(!imagesCollapsed)}
                data-testid="button-toggle-images"
              >
                {imagesCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </div>
            {!imagesCollapsed && (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {positionedImages.filter(img => !img.isDialogueBox).slice().reverse().map((img, filteredIndex) => {
                  const actualIndex = positionedImages.indexOf(img);
                  const displayName = img.fileName || `Image ${positionedImages.filter(i => !i.isDialogueBox).length - filteredIndex}`;
                  
                  return (
                    <Card key={actualIndex} className="p-3">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <ImageIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                            <span className="text-sm truncate" title={displayName}>{displayName}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => handleMoveImageUp(actualIndex)}
                              disabled={actualIndex === 0}
                              data-testid={`button-move-up-image-${filteredIndex}`}
                              className="h-8 w-8"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => handleMoveImageDown(actualIndex)}
                              disabled={actualIndex === positionedImages.length - 1}
                              data-testid={`button-move-down-image-${filteredIndex}`}
                              className="h-8 w-8"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => handleRemoveImage(actualIndex)}
                              data-testid={`button-remove-image-${filteredIndex}`}
                              className="h-8 w-8"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading text-lg">Dialogue Boxes ({positionedImages.filter(img => img.isDialogueBox && img.layerType !== 'text').length})</h3>
            <Button
              type="button"
              size="sm"
              onClick={handleAddDialogue}
              data-testid="button-add-dialogue"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Dialogue
            </Button>
          </div>

          <div className="flex items-center justify-between mb-4 p-3 bg-muted rounded-md gap-6">
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="use-narration" 
                checked={useNarration}
                onCheckedChange={(checked) => setUseNarration(checked as boolean)}
                data-testid="checkbox-use-narration"
              />
              <Label htmlFor="use-narration" className="text-sm font-medium cursor-pointer">
                Use Narration
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="hide-order-number" 
                checked={hideOrderNumber}
                onCheckedChange={(checked) => setHideOrderNumber(checked as boolean)}
                data-testid="checkbox-hide-order-number"
              />
              <Label htmlFor="hide-order-number" className="text-sm font-medium cursor-pointer">
                Hide Order Number
              </Label>
            </div>
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto">
            {positionedImages.filter(img => img.isDialogueBox && img.layerType !== 'text').map((dialogueImg, dialogueIndex) => {
              const actualIndex = positionedImages.indexOf(dialogueImg);
              const isExpanded = expandedDialogues.has(actualIndex);
              return (
              <Card key={actualIndex} className="p-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-2 flex-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          const newExpanded = new Set(expandedDialogues);
                          if (isExpanded) {
                            newExpanded.delete(actualIndex);
                          } else {
                            newExpanded.add(actualIndex);
                          }
                          setExpandedDialogues(newExpanded);
                        }}
                        data-testid={`button-toggle-dialogue-${dialogueIndex}`}
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </Button>
                      <span className="font-medium" title={dialogueImg.dialogueText}>{getDialoguePreview(dialogueImg.dialogueText)}</span>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => handleRemoveImage(actualIndex)}
                      data-testid={`button-remove-dialogue-${dialogueIndex}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                  {isExpanded && (
                    <div className="flex-1 space-y-3">
                      {useNarration && (
                        <>
                          <div>
                            <Label>Character</Label>
                            <Select
                              value={dialogueImg.characterId || "none"}
                              onValueChange={(value) => {
                                const char = characters.find(c => c.id === value);
                                const updates: Partial<Image> = {
                                  characterId: value === "none" ? null : value,
                                };
                                if (char?.voiceFileUrl) {
                                  updates.voiceFileUrl = char.voiceFileUrl;
                                }
                                handleDialoguePropertyChange(actualIndex, updates);
                              }}
                            >
                              <SelectTrigger data-testid={`select-character-${dialogueIndex}`}>
                                <SelectValue placeholder="Select character">
                                  {dialogueImg.characterId === "narrator"
                                    ? "Narrator"
                                    : dialogueImg.characterId 
                                    ? characters.find(c => c.id === dialogueImg.characterId)?.name || "None"
                                    : "None"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">None</SelectItem>
                                <SelectItem value="narrator">Narrator</SelectItem>
                                {characters.map((char) => (
                                  <SelectItem key={char.id} value={char.id}>
                                    {char.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <VoiceSourceSelector
                            dialogueIndex={dialogueIndex}
                            actualIndex={actualIndex}
                            voiceSourceType={dialogueImg.voiceSourceType || "audio_file"}
                            speechifyVoiceId={dialogueImg.speechifyVoiceId}
                            voiceFileUrl={dialogueImg.voiceFileUrl}
                            onVoiceSourceChange={(updates) => {
                              handleDialoguePropertyChange(actualIndex, updates);
                              if (updates.voiceSourceType !== undefined) {
                                setLastVoiceSourceType(updates.voiceSourceType);
                              }
                              if (updates.speechifyVoiceId !== undefined) {
                                setLastSpeechifyVoiceId(updates.speechifyVoiceId);
                              }
                            }}
                          />
                        </>
                      )}

                      <div>
                        <Label>Dialogue/Text</Label>
                        <RichTextEditor
                          key={`dialogue-${actualIndex}`}
                          content={dialogueImg.dialogueText || ""}
                          onChange={async (html) => {
                            handleDialoguePropertyChange(actualIndex, { dialogueText: html });
                          }}
                          placeholder="What this character says..."
                        />
                      </div>

                      <div className="text-xs text-muted-foreground mt-2">
                        Tip: Double-click the dialogue box in the preview to edit styling
                      </div>
                    </div>
                  )}
                </div>
              </Card>
              );
            })}
          </div>
        </Card>

        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button type="submit" data-testid="button-save-book">
            {book ? "Save Changes" : "Create Book"}
          </Button>
        </div>
      </div>

      {/* Right Column: Preview */}
      <div className="lg:w-3/5 flex-1">
        <Card className="p-6 h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 gap-2 flex-wrap relative z-50">
            <h3 className="font-heading text-lg">Cover Preview</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <label
                htmlFor="cover-image-upload"
                className="flex items-center justify-center gap-1 border-2 border-dashed border-border rounded-md px-2 py-1 cursor-pointer hover-elevate transition-colors"
              >
                <Upload className="w-3 h-3 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Upload</span>
              </label>
              <input
                id="cover-image-upload"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-cover-image"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImageBankSelectorOpen(true)}
                className="gap-1 h-8"
                data-testid="button-my-images"
              >
                <Images className="w-3 h-3" />
                <span className="text-xs">My Images</span>
              </Button>
              {templateId && templateAssets.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1 h-8"
                      data-testid="button-template-assets"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span className="text-xs">Template Assets</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-64 max-h-80 overflow-y-auto">
                    {templateBackgrounds.length > 0 && (
                      <>
                        <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">Backgrounds</div>
                        <div className="grid grid-cols-3 gap-1 p-2">
                          {templateBackgrounds.map((asset) => (
                            <button
                              key={asset.id}
                              type="button"
                              className="relative aspect-square overflow-hidden rounded border hover-elevate"
                              onClick={() => handleImageBankSelect(asset.fileUrl)}
                              data-testid={`template-asset-${asset.id}`}
                            >
                              <img
                                src={asset.fileUrl}
                                alt={asset.label}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {templateBorders.length > 0 && (
                      <>
                        <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">Borders</div>
                        <div className="grid grid-cols-3 gap-1 p-2">
                          {templateBorders.map((asset) => (
                            <button
                              key={asset.id}
                              type="button"
                              className="relative aspect-square overflow-hidden rounded border hover-elevate"
                              onClick={() => handleImageBankSelect(asset.fileUrl)}
                              data-testid={`template-asset-${asset.id}`}
                            >
                              <img
                                src={asset.fileUrl}
                                alt={asset.label}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {templateCharacters.length > 0 && (
                      <>
                        <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">Characters</div>
                        <div className="grid grid-cols-3 gap-1 p-2">
                          {templateCharacters.map((asset) => (
                            <button
                              key={asset.id}
                              type="button"
                              className="relative aspect-square overflow-hidden rounded border hover-elevate"
                              onClick={() => handleImageBankSelect(asset.fileUrl)}
                              data-testid={`template-asset-${asset.id}`}
                            >
                              <img
                                src={asset.fileUrl}
                                alt={asset.label}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                    {templateAdditionalImages.length > 0 && (
                      <>
                        <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">Additional Images</div>
                        <div className="grid grid-cols-3 gap-1 p-2">
                          {templateAdditionalImages.map((asset) => (
                            <button
                              key={asset.id}
                              type="button"
                              className="relative aspect-square overflow-hidden rounded border hover-elevate"
                              onClick={() => handleImageBankSelect(asset.fileUrl)}
                              data-testid={`template-asset-${asset.id}`}
                            >
                              <img
                                src={asset.fileUrl}
                                alt={asset.label}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <div className="flex items-center gap-1">
                <Label htmlFor="background-color" className="text-xs">BG:</Label>
                <Input
                  id="background-color"
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="h-8 w-16"
                  data-testid="input-background-color"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowGrid(!showGrid)}
                data-testid="button-toggle-grid"
              >
                {showGrid ? "Hide Grid" : "Show Grid"}
              </Button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <div 
              ref={previewRef}
              className="relative w-full rounded-lg overflow-visible shadow-lg cursor-crosshair"
              style={{ backgroundColor, maxWidth: '700px', maxHeight: '600px', aspectRatio: '4/3.45' }}
              onMouseMove={handlePreviewMouseMove}
              onMouseUp={handlePreviewMouseUp}
              onMouseLeave={handlePreviewMouseUp}
              onContextMenu={handleContextMenu}
              onClick={() => setContextMenu({x: 0, y: 0, show: false})}
            >
            {showGrid && (
              <>
                <div 
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    backgroundImage: `
                      linear-gradient(to right, rgba(0, 0, 0, 0.1) 1px, transparent 1px),
                      linear-gradient(to bottom, rgba(0, 0, 0, 0.1) 1px, transparent 1px)
                    `,
                    backgroundSize: `${gridSize}px ${gridSize}px`,
                  }}
                />
                {/* Horizontal center line */}
                <div 
                  className="absolute left-0 right-0 pointer-events-none"
                  style={{
                    top: '50%',
                    height: '2px',
                    backgroundColor: 'hsl(var(--primary) / 0.4)',
                    transform: 'translateY(-50%)'
                  }}
                />
                {/* Vertical center line */}
                <div 
                  className="absolute top-0 bottom-0 pointer-events-none"
                  style={{
                    left: '50%',
                    width: '2px',
                    backgroundColor: 'hsl(var(--primary) / 0.4)',
                    transform: 'translateX(-50%)'
                  }}
                />
              </>
            )}

            {positionedImages.map((img, index) => (
              <PositionedImageItem
                key={index}
                img={img}
                index={index}
                selectedIndex={selectedIndex}
                onMouseDown={handleMouseDown}
                onRemoveImage={handleRemoveImage}
                onScaleStart={handleScaleStart}
                onRotateStart={handleRotateStart}
                onWidthResizeStart={handleWidthResizeStart}
                onHeightResizeStart={handleHeightResizeStart}
                onRemoveBackground={handleRemoveBackground}
                onDoubleClick={(index: number) => {
                  const img = positionedImages[index];
                  if (img.isTextField) {
                    handleTextFieldDoubleClick(index);
                  } else if (img.isDialogueBox) {
                    handleDialogueDoubleClick(index);
                  } else if (img.isShape) {
                    handleShapeDoubleClick(index);
                  }
                }}
                totalImages={positionedImages.length}
                isRemovingBackground={removingBackgroundIndex === index}
              />
            ))}

            {/* Enhanced text editing popup */}
            {editingTextIndex !== null && positionedImages[editingTextIndex]?.isTextField && (
              <div
                className="absolute bg-background border-2 border-primary rounded-md shadow-lg p-3 z-[1000]"
                style={{
                  left: `${positionedImages[editingTextIndex].x}%`,
                  top: `${positionedImages[editingTextIndex].y}%`,
                  minWidth: '300px',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="edit-text-content" className="text-xs">Text Content</Label>
                    <Input
                      id="edit-text-content"
                      ref={editInputRef}
                      value={editingTextValue}
                      onChange={(e) => {
                        setEditingTextValue(e.target.value);
                        handleTextFieldPropertyChange(editingTextIndex, { textContent: e.target.value });
                      }}
                      placeholder="Enter text..."
                      className="mt-1"
                      data-testid="input-inline-text-edit"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="edit-font-size" className="text-xs">Font Size</Label>
                      <Input
                        id="edit-font-size"
                        type="number"
                        value={positionedImages[editingTextIndex].fontSize || 24}
                        onChange={(e) => {
                          handleTextFieldPropertyChange(editingTextIndex, { fontSize: parseInt(e.target.value) });
                        }}
                        min={8}
                        max={72}
                        className="mt-1 h-8"
                        data-testid="input-edit-font-size"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-font-family" className="text-xs">Font</Label>
                      <Select
                        value={positionedImages[editingTextIndex].fontFamily || "Arial"}
                        onValueChange={(value) => {
                          handleTextFieldPropertyChange(editingTextIndex, { fontFamily: value });
                        }}
                      >
                        <SelectTrigger className="mt-1 h-8" id="edit-font-family" data-testid="select-edit-font">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Arial">Arial</SelectItem>
                          <SelectItem value="Helvetica">Helvetica</SelectItem>
                          <SelectItem value="Times New Roman">Times New Roman</SelectItem>
                          <SelectItem value="Georgia">Georgia</SelectItem>
                          <SelectItem value="Courier New">Courier New</SelectItem>
                          <SelectItem value="Verdana">Verdana</SelectItem>
                          <SelectItem value="Comic Sans MS">Comic Sans MS</SelectItem>
                          <SelectItem value="Impact">Impact</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="edit-text-color" className="text-xs">Text Color</Label>
                      <Input
                        id="edit-text-color"
                        type="color"
                        value={positionedImages[editingTextIndex].fontColor || "#000000"}
                        onChange={(e) => {
                          handleTextFieldPropertyChange(editingTextIndex, { fontColor: e.target.value });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-text-color"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-bg-color" className="text-xs">BG Color</Label>
                      <Input
                        id="edit-bg-color"
                        type="color"
                        value={positionedImages[editingTextIndex].backgroundColor || "transparent"}
                        onChange={(e) => {
                          handleTextFieldPropertyChange(editingTextIndex, { backgroundColor: e.target.value });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-bg-color"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 justify-end mt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingTextIndex(null);
                      setEditingTextValue("");
                    }}
                    data-testid="button-cancel-inline-edit"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}

            {/* Inline dialogue editing overlay */}
            {editingDialogueIndex !== null && positionedImages[editingDialogueIndex]?.isDialogueBox && (
              <div
                className="absolute bg-background border-2 border-primary rounded-md shadow-lg p-3 z-[1000]"
                style={{
                  left: `${positionedImages[editingDialogueIndex].x}%`,
                  top: `${positionedImages[editingDialogueIndex].y}%`,
                  minWidth: '300px',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="edit-dialogue-text" className="text-xs">Dialogue Text</Label>
                    <Textarea
                      id="edit-dialogue-text"
                      value={stripHTML(positionedImages[editingDialogueIndex].dialogueText || "")}
                      onChange={(e) => {
                        handleDialoguePropertyChange(editingDialogueIndex, { dialogueText: e.target.value });
                      }}
                      placeholder="Enter dialogue text..."
                      className="mt-1 min-h-24"
                      data-testid="input-inline-dialogue-edit"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label htmlFor="edit-dialogue-border-color" className="text-xs">Border</Label>
                      <Input
                        id="edit-dialogue-border-color"
                        type="color"
                        value={positionedImages[editingDialogueIndex].borderColor || "#000000"}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { borderColor: e.target.value });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-dialogue-border-color"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-dialogue-bg-color" className="text-xs">Background</Label>
                      <Input
                        id="edit-dialogue-bg-color"
                        type="color"
                        value={positionedImages[editingDialogueIndex].backgroundColor?.replace(/rgba?\((\d+),\s*(\d+),\s*(\d+).*\)/, (_, r, g, b) => `#${parseInt(r).toString(16).padStart(2, '0')}${parseInt(g).toString(16).padStart(2, '0')}${parseInt(b).toString(16).padStart(2, '0')}`) || "#ffffff"}
                        onChange={(e) => {
                          const hex = e.target.value;
                          const r = parseInt(hex.slice(1, 3), 16);
                          const g = parseInt(hex.slice(3, 5), 16);
                          const b = parseInt(hex.slice(5, 7), 16);
                          handleDialoguePropertyChange(editingDialogueIndex, { backgroundColor: `rgba(${r}, ${g}, ${b}, 0.9)` });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-dialogue-bg-color"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-dialogue-font-color" className="text-xs">Font</Label>
                      <Input
                        id="edit-dialogue-font-color"
                        type="color"
                        value={positionedImages[editingDialogueIndex].fontColor || "#000000"}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { fontColor: e.target.value });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-dialogue-font-color"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="edit-dialogue-font-family" className="text-xs">Font Family</Label>
                      <Select
                        value={positionedImages[editingDialogueIndex].fontFamily || "Arial"}
                        onValueChange={(value) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { fontFamily: value });
                        }}
                      >
                        <SelectTrigger id="edit-dialogue-font-family" className="mt-1 h-8" data-testid="select-edit-dialogue-font-family">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Arial">Arial</SelectItem>
                          <SelectItem value="Georgia">Georgia</SelectItem>
                          <SelectItem value="Quicksand">Quicksand</SelectItem>
                          <SelectItem value="Fredoka">Fredoka</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="edit-dialogue-font-size" className="text-xs">Font Size</Label>
                      <Input
                        id="edit-dialogue-font-size"
                        type="number"
                        min="10"
                        max="32"
                        value={positionedImages[editingDialogueIndex].fontSize || 14}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { fontSize: parseFloat(e.target.value) });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-dialogue-font-size"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="edit-dialogue-width" className="text-xs">Width</Label>
                      <Input
                        id="edit-dialogue-width"
                        type="number"
                        min="100"
                        max="1200"
                        step="10"
                        value={positionedImages[editingDialogueIndex].width || 200}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { width: parseFloat(e.target.value) });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-dialogue-width"
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-dialogue-height" className="text-xs">Height</Label>
                      <Input
                        id="edit-dialogue-height"
                        type="number"
                        min="50"
                        max="800"
                        step="10"
                        value={positionedImages[editingDialogueIndex].height || 100}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { height: parseFloat(e.target.value) });
                        }}
                        className="mt-1 h-8"
                        data-testid="input-edit-dialogue-height"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 justify-end mt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingDialogueIndex(null)}
                    data-testid="button-close-dialogue-edit"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}

            {/* Shape editing popup */}
            {editingShapeIndex !== null && positionedImages[editingShapeIndex]?.isShape && (
              <div
                className="absolute bg-background border-2 border-primary rounded-md shadow-lg p-3 z-[1000]"
                style={{
                  left: `${positionedImages[editingShapeIndex].x}%`,
                  top: `${positionedImages[editingShapeIndex].y}%`,
                  minWidth: '200px',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="edit-shape-color" className="text-xs">Shape Color</Label>
                    <Input
                      id="edit-shape-color"
                      type="color"
                      value={positionedImages[editingShapeIndex].shapeColor || "#3b82f6"}
                      onChange={(e) => {
                        handleShapePropertyChange(editingShapeIndex, { shapeColor: e.target.value });
                      }}
                      className="mt-1 h-8"
                      data-testid="input-edit-shape-color"
                    />
                  </div>
                </div>
                <div className="flex gap-2 justify-end mt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingShapeIndex(null)}
                    data-testid="button-close-shape-edit"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}

            {/* Context menu */}
            {contextMenu.show && (
              <div
                className="absolute bg-background border-2 border-border rounded-md shadow-lg z-[1001] overflow-hidden"
                style={{
                  left: `${contextMenu.x}px`,
                  top: `${contextMenu.y}px`,
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="py-1">
                  <button
                    type="button"
                    className="w-full text-left px-4 py-2 text-sm hover-elevate flex items-center gap-2"
                    onClick={() => {
                      createTextField();
                      setContextMenu({x: 0, y: 0, show: false});
                    }}
                    data-testid="context-menu-add-text"
                  >
                    <Plus className="w-4 h-4" />
                    Add Text
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="w-full text-left px-4 py-2 text-sm hover-elevate flex items-center gap-2"
                        data-testid="context-menu-create-shape"
                      >
                        <Shapes className="w-4 h-4" />
                        Create Shape
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="right">
                      <DropdownMenuItem
                        onClick={() => {
                          createShape('rectangle');
                          setContextMenu({x: 0, y: 0, show: false});
                        }}
                        data-testid="context-menu-shape-rectangle"
                      >
                        Rectangle
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          createShape('square');
                          setContextMenu({x: 0, y: 0, show: false});
                        }}
                        data-testid="context-menu-shape-square"
                      >
                        Square
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          createShape('circle');
                          setContextMenu({x: 0, y: 0, show: false});
                        }}
                        data-testid="context-menu-shape-circle"
                      >
                        Circle
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          createShape('oval');
                          setContextMenu({x: 0, y: 0, show: false});
                        }}
                        data-testid="context-menu-shape-oval"
                      >
                        Oval
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            )}

            {positionedImages.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-white/80">
                  <div className="text-4xl mb-2">📚</div>
                  <p className="text-sm font-heading">Cover Preview</p>
                  <p className="text-xs opacity-75 mt-2">Upload images to see preview</p>
                  <p className="text-xs opacity-75 mt-1">Drag images to reposition them</p>
                </div>
              </div>
            )}
            </div>
          </div>

          <div className="mt-4 space-y-1">
            <p className="text-sm text-muted-foreground">
              {positionedImages.length} image{positionedImages.length !== 1 ? 's' : ''} added
            </p>
            {positionedImages.length > 0 && (
              <p className="text-xs text-muted-foreground">
                💡 Click and drag images on the preview to reposition them
              </p>
            )}
          </div>
        </Card>
      </div>

      <ImageBankSelector
        open={imageBankSelectorOpen}
        onOpenChange={setImageBankSelectorOpen}
        onSelectImage={handleImageBankSelect}
      />
    </form>
  );
}
