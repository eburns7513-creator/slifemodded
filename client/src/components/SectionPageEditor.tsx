import { SectionPage, AudioSegment, SoundButton, Character, SoundEffect, TemplateAsset, type Image } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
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
import { Plus, Trash2, Save, Upload, X, Image as ImageIcon, Maximize2, ChevronDown, ChevronRight, ChevronUp, Play, Shapes, Images, Sparkles, ArrowLeftRight, ArrowUpDown } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { renderDialogueBoxAsImage, calculateDialogueBoxHeight, renderDialogueBoxSurface, renderDialogueTextSurface } from "@/lib/dialogueBoxRenderer";
import { renderTextFieldAsImage, calculateTextFieldHeight } from "@/lib/textFieldRenderer";
import { renderShapeAsImage } from "@/lib/shapeRenderer";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { AudioRecorder } from "@/components/AudioRecorder";
import { ImageBankSelector } from "@/components/ImageBankSelector";
import { assignDialogueBoxNumbers, renumberDialogueBoxes, getNextDialogueBoxNumber } from "@/lib/dialogueBoxNumbering";

interface SectionPageEditorProps {
  page?: SectionPage;
  sectionId: string;
  templateId?: string;
  nextPageNumber?: number;
  characters: Character[];
  soundEffects: SoundEffect[];
  onSave: (pageData: {
    sectionId: string;
    pageNumber: number;
    content: string;
    images: Image[];
    imageFiles: File[];
    audioSegments: AudioSegment[];
    soundButtons: SoundButton[];
    backgroundColor?: string;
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

const GRID_SIZE_PX = 25;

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
  
  // Update button position when scale, rotation, or image changes
  useEffect(() => {
    const updateWidth = () => {
      if (transformedDivRef.current) {
        const rect = transformedDivRef.current.getBoundingClientRect();
        setTransformedWidth(rect.width);
      }
    };
    
    // Update on mount and when transform or image changes
    updateWidth();
    
    // Also update after a small delay to ensure transform and image are loaded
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
            if (onDoubleClick) {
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
              // Update width when image loads
              if (transformedDivRef.current) {
                const rect = transformedDivRef.current.getBoundingClientRect();
                setTransformedWidth(rect.width);
              }
            }}
          />
          {/* Order number badge - rotates with dialogue box but maintains size */}
          {img.isDialogueBox && !img.hideOrderNumber && img.layerType !== "text" && (img.dialogueBoxOrderNumber !== undefined || img.order !== undefined) && (
            <div
              className="absolute top-1 right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center pointer-events-none"
              style={{
                zIndex: 1000,
                transform: `scale(${1 / (img.scale || 1)})`,
                transformOrigin: 'center',
              }}
            >
              <span className="text-xs font-bold text-primary-foreground">
                {(img.dialogueBoxOrderNumber !== undefined ? img.dialogueBoxOrderNumber : img.order) + 1}
              </span>
            </div>
          )}
        </div>
        {/* Control buttons positioned outside the transformed element */}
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
              {!img.isDialogueBox && !img.isTextField && !img.isShape && (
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
              <button
                type="button"
                className="bg-primary text-primary-foreground rounded-full flex items-center justify-center text-xs cursor-ew-resize hover-elevate w-8 h-8"
                onMouseDown={(e) => onRotateStart(index, e)}
                title="Drag to rotate"
                data-testid={`button-rotate-${index}`}
              >
                ↻
              </button>
              {(img.isDialogueBox || img.isTextField || img.isShape) && onWidthResizeStart && (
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
        {/* Vertical resize handle at the bottom of dialogue box or shape */}
        {selectedIndex === index && (img.isDialogueBox || img.isShape) && onHeightResizeStart && (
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

export function SectionPageEditor({
  page,
  sectionId,
  templateId,
  nextPageNumber,
  characters,
  soundEffects,
  onSave,
  onCancel,
}: SectionPageEditorProps) {
  const [pageNumber, setPageNumber] = useState(page?.pageNumber || nextPageNumber || 1);
  const [backgroundColor, setBackgroundColor] = useState(page?.backgroundColor || "#ffffff");
  const [positionedImages, setPositionedImages] = useState<PositionedImage[]>([]);
  const [audioSegments, setAudioSegments] = useState<AudioSegment[]>(page?.audioSegments || []);
  const [soundButtons, setSoundButtons] = useState<SoundButton[]>(page?.soundButtons || []);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [draggingType, setDraggingType] = useState<'dialogue' | 'image' | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [interactionMode, setInteractionMode] = useState<'move' | 'scale' | 'rotate' | 'resize' | 'resize-width' | 'resize-height' | null>(null);
  const [interactionStart, setInteractionStart] = useState<{x: number, y: number, value: number} | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());
  const [resizingDialogueIndex, setResizingDialogueIndex] = useState<number | null>(null);
  const [useNarration, setUseNarration] = useState(false);
  const [hideOrderNumber, setHideOrderNumber] = useState(false);
  const [expandedDialogues, setExpandedDialogues] = useState<Set<number>>(new Set());
  const { toast } = useToast();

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

  const [imagesCollapsed, setImagesCollapsed] = useState(true);
  const [pageSettingsCollapsed, setPageSettingsCollapsed] = useState(false);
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
  const shapeRegenerationTimeoutRef = useRef<Map<string, NodeJS.Timeout>>(new Map());
  const positionedImagesRef = useRef<PositionedImage[]>(positionedImages);
  const editInputRef = useRef<HTMLInputElement>(null);
  const dialogueEditInputRef = useRef<HTMLInputElement>(null);

  // Keep ref in sync with state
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

  // Calculate grid size to fit full squares and re-snap positions when preview resizes
  useEffect(() => {
    if (!previewRef.current) return;
    
    let previousWidth = previewRef.current.getBoundingClientRect().width;
    let previousHeight = previewRef.current.getBoundingClientRect().height;
    
    const calculateGridSize = () => {
      if (!previewRef.current) return;
      
      const rect = previewRef.current.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      
      // FIXED grid dimensions: 28 columns × 24 rows
      const FIXED_COLS = 28;
      
      // Always use width-based calculation to ensure exactly 28 columns
      const finalSize = width / FIXED_COLS;
      
      // If size changed, re-snap all positioned elements to maintain grid alignment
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
    
    // Use ResizeObserver to detect preview area size changes
    const resizeObserver = new ResizeObserver(() => {
      calculateGridSize();
    });
    
    resizeObserver.observe(previewRef.current);
    
    // Also recalculate on window resize
    window.addEventListener('resize', calculateGridSize);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', calculateGridSize);
    };
  }, []);

  // Initialize useNarration from page data
  useEffect(() => {
    // Check both audioSegments and dialogue box images
    const hasNarrationInSegments = page?.audioSegments?.some(segment => segment.useNarration) || false;
    const hasNarrationInDialogues = page?.images?.some(img => img.isDialogueBox && img.useNarration) || false;
    
    setUseNarration(hasNarrationInSegments || hasNarrationInDialogues);
  }, [page]);

  // Initialize hideOrderNumber from page data
  useEffect(() => {
    const hasHideOrderNumber = page?.images?.some(img => img.isDialogueBox && img.hideOrderNumber) || false;
    
    setHideOrderNumber(hasHideOrderNumber);
  }, [page]);

  // Initialize positioned images from existing page images
  useEffect(() => {
    if (page?.images) {
      const positioned: PositionedImage[] = page.images.map((img, idx) => {
        // Extract fileName from URL if not present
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
          // Ensure voiceSourceType and speechifyVoiceId are preserved from saved data
          voiceSourceType: img.voiceSourceType || "audio_file",
          speechifyVoiceId: img.speechifyVoiceId || null,
        };
      });
      // Assign proper dialogue box numbers to existing dialogue boxes
      setPositionedImages(assignDialogueBoxNumbers(positioned));
    }
  }, [page]);

  // Update all segments when global useNarration changes
  useEffect(() => {
    if (audioSegments.length > 0) {
      const updated = audioSegments.map(segment => ({
        ...segment,
        useNarration: useNarration
      }));
      setAudioSegments(updated);
    }
  }, [useNarration]);

  // Update all dialogue box images when global useNarration changes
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

  // Update all dialogue box images when global hideOrderNumber changes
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

  // Initialize audio segments with default positions if not set
  useEffect(() => {
    if (page?.audioSegments) {
      const withPositions = page.audioSegments.map((segment, idx) => ({
        ...segment,
        x: segment.x ?? (10 + (idx * 5)),
        y: segment.y ?? (10 + (idx * 10)),
      }));
      setAudioSegments(withPositions);
    }
  }, [page]);

  // Create preview URLs for new image files
  useEffect(() => {
    return () => {
      previewUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      const newImagesPromises = files.map(async (file, idx) => {
        const url = URL.createObjectURL(file);
        setPreviewUrls(prev => new Map(prev).set(file.name, url));
        
        // Load image to get natural dimensions
        const dimensions = await new Promise<{width: number, height: number}>((resolve) => {
          const img = new Image();
          img.onload = () => {
            resolve({ width: img.naturalWidth, height: img.naturalHeight });
          };
          img.onerror = () => {
            // Fallback if image fails to load
            resolve({ width: 0, height: 0 });
          };
          img.src = url;
        });
        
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
          width: dimensions.width || undefined,
          height: dimensions.height || undefined,
        };
      });
      const newImages = await Promise.all(newImagesPromises);
      setPositionedImages(prev => [...prev, ...newImages]);
    }
  };

  const handleImageBankSelect = async (imageUrl: string) => {
    // Load image to get natural dimensions
    const dimensions = await new Promise<{width: number, height: number}>((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => {
        // Fallback if image fails to load
        resolve({ width: 0, height: 0 });
      };
      img.src = imageUrl;
    });
    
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
      width: dimensions.width || undefined,
      height: dimensions.height || undefined,
    };
    setPositionedImages(prev => [...prev, newImage]);
  };

  const createShape = async (shapeType: 'rectangle' | 'square' | 'circle' | 'oval') => {
    const width = shapeType === 'square' ? 200 : 300;
    const height = shapeType === 'square' || shapeType === 'circle' ? 200 : 150;
    
    const blob = await renderShapeAsImage({
      shapeType,
      color: shapeColor,
      borderColor: 'none',
      width,
      height
    });
    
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
      shapeBorderColor: 'none',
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
    if (!img || !img.isShape) return;
    
    const width = img.width || (img.shapeType === 'square' ? 200 : 300);
    const height = img.height || (img.shapeType === 'square' || img.shapeType === 'circle' ? 200 : 150);
    
    const blob = await renderShapeAsImage({
      shapeType: img.shapeType as 'rectangle' | 'square' | 'circle' | 'oval',
      color: img.shapeColor || '#3b82f6',
      width,
      height,
      borderColor: img.shapeBorderColor
    });
    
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
    const img = positionedImages[index];
    if (!img || !img.isShape || !img.fileName) return;
    
    setPositionedImages(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...updates };
      return updated;
    });
    
    const shapeKey = img.fileName;
    const existingTimeout = shapeRegenerationTimeoutRef.current.get(shapeKey);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }
    
    const timeout = setTimeout(() => {
      setPositionedImages(currentImages => {
        const currentIndex = currentImages.findIndex(img => img.fileName === shapeKey);
        if (currentIndex !== -1) {
          handleRegenerateShape(currentIndex);
        }
        shapeRegenerationTimeoutRef.current.delete(shapeKey);
        return currentImages;
      });
    }, 500);
    
    shapeRegenerationTimeoutRef.current.set(shapeKey, timeout);
  };

  const handleDialogueDoubleClick = (index: number) => {
    const img = positionedImages[index];
    if (!img.isDialogueBox) return;
    setEditingDialogueIndex(index);
    setEditingDialogueValue(stripHTML(img.dialogueText || ""));
  };

  const handleSaveInlineDialogueEdit = () => {
    if (editingDialogueIndex !== null) {
      handleDialoguePropertyChange(editingDialogueIndex, { dialogueText: editingDialogueValue });
      setEditingDialogueIndex(null);
      setEditingDialogueValue("");
    }
  };

  const handleCancelInlineDialogueEdit = () => {
    setEditingDialogueIndex(null);
    setEditingDialogueValue("");
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!previewRef.current) return;
    
    const rect = previewRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setContextMenu({ x, y, show: true });
  };

  const handleShapeDoubleClick = (index: number) => {
    const img = positionedImages[index];
    if (!img.isShape) return;
    setEditingShapeIndex(index);
  };

  const handleRemoveImage = (index: number) => {
    const img = positionedImages[index];
    
    // Clear any pending regeneration timeout for this image if it's a shape
    if (img.isShape && img.fileName) {
      const existingTimeout = shapeRegenerationTimeoutRef.current.get(img.fileName);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
        shapeRegenerationTimeoutRef.current.delete(img.fileName);
      }
    }
    
    if (img.isNew && img.file) {
      const url = previewUrls.get(img.file.name);
      if (url) {
        URL.revokeObjectURL(url);
        const newMap = new Map(previewUrls);
        newMap.delete(img.file.name);
        setPreviewUrls(newMap);
      }
    }
    
    // If this image has a dialogueId, remove all linked layers (box and text)
    if (img.dialogueId) {
      const dialogueId = img.dialogueId;
      const filteredImages = positionedImages.filter(image => image.dialogueId !== dialogueId);
      // Renumber dialogue boxes after removal
      setPositionedImages(renumberDialogueBoxes(filteredImages));
    } else {
      // Otherwise just remove the single image
      const filteredImages = positionedImages.filter((_, i) => i !== index);
      // Renumber dialogue boxes after removal
      setPositionedImages(renumberDialogueBoxes(filteredImages));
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
      
      // For width/height changes on shapes, trigger regeneration
      if ((field === 'width' || field === 'height') && targetImage.isShape && targetImage.fileName) {
        // Use fileName as a stable identifier for debouncing
        const shapeKey = targetImage.fileName;
        const existingTimeout = shapeRegenerationTimeoutRef.current.get(shapeKey);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
        }
        
        const timeout = setTimeout(() => {
          // Find the shape by fileName in the current state
          setPositionedImages(currentImages => {
            const currentIndex = currentImages.findIndex(img => img.fileName === shapeKey);
            if (currentIndex !== -1) {
              handleRegenerateShape(currentIndex);
            }
            shapeRegenerationTimeoutRef.current.delete(shapeKey);
            return currentImages;
          });
        }, 100);
        
        shapeRegenerationTimeoutRef.current.set(shapeKey, timeout);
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
    
    const percentX = Math.min((finalPixelX / rect.width) * 100, 80);
    const percentY = Math.min((finalPixelY / rect.height) * 100, 80);
    
    const dialogueId = crypto.randomUUID();
    const width = 200;
    const height = 100;
    const padding = 8;
    
    try {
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
        backgroundColor: "rgba(255, 255, 255, 0.9)",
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
      
      // Add both layers to positioned images
      setPositionedImages(prev => [...prev, newBoxLayer, newTextLayer]);
      
      // Expand the newly added dialogue box (the box layer)
      const newIndex = positionedImages.length;
      setExpandedDialogues(new Set([newIndex]));
      
      // Collapse page settings when dialogue is added
      setPageSettingsCollapsed(true);
    } catch (error) {
      console.error('Failed to create dialogue box layers:', error);
    }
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

  // Auto-regenerate dialogue box image when properties change (without auto-resizing height)
  const handleDialoguePropertyChange = (index: number, updates: Partial<PositionedImage>) => {
    setPositionedImages(current => {
      const updated = [...current];
      const targetImage = updated[index];
      
      // Update the target image
      updated[index] = { ...updated[index], ...updates };
      
      // If this image has a dialogueId, also update all linked layers (box and text)
      // BUT exclude width/height from propagation - only the box layer should resize
      if (targetImage.dialogueId) {
        const dialogueId = targetImage.dialogueId;
        // Create updates without width/height for paired layers
        const { width, height, ...otherUpdates } = updates;
        const hasSizeChanges = width !== undefined || height !== undefined;
        
        updated.forEach((img, idx) => {
          if (idx !== index && img.dialogueId === dialogueId) {
            // Only propagate non-size changes to paired layers
            updated[idx] = { ...updated[idx], ...otherUpdates };
          }
        });
      }
      
      return updated;
    });

    // Clear any existing timeout for this dialogue box
    const existingTimeout = regenerationTimeoutRef.current.get(index);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    // Set a new timeout to regenerate after 500ms of no changes
    const newTimeout = setTimeout(() => {
      handleRegenerateDialogueImage(index);
      regenerationTimeoutRef.current.delete(index);
    }, 500);

    regenerationTimeoutRef.current.set(index, newTimeout);
  };

  const handleMouseDown = (index: number, type: 'dialogue' | 'image', e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (type === 'image') {
      setSelectedIndex(index);
      setDraggingIndex(index);
      setDraggingType(type);
      setInteractionMode('move');
      
      // Record the offset between mouse and element's top-left corner
      if (previewRef.current) {
        const rect = previewRef.current.getBoundingClientRect();
        const mouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
        const mouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;
        
        // Use ref to get the latest image position
        const img = positionedImagesRef.current[index];
        if (img) {
          setInteractionStart({
            x: mouseXPercent - img.x,
            y: mouseYPercent - img.y,
            value: 0
          });
          
          // If this is a dialogue box layer with a dialogueId, prepare to move all related layers
          if (img.isDialogueBox && img.dialogueId) {
            // Store the initial positions of all layers in this dialogue group
            const groupOffsets = positionedImagesRef.current
              .map((otherImg, otherIndex) => {
                if (otherImg.isDialogueBox && otherImg.dialogueId === img.dialogueId && otherIndex !== index) {
                  return {
                    index: otherIndex,
                    offsetX: otherImg.x - img.x,
                    offsetY: otherImg.y - img.y
                  };
                }
                return null;
              })
              .filter(Boolean);
            
            // Store group info in a way that handleMouseMove can access
            (setInteractionStart as any).groupOffsets = groupOffsets;
          }
        }
      }
    }
  };


  const handleScaleStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setDraggingType('image');
    setInteractionMode('scale');
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: positionedImagesRef.current[index]?.scale || 1
    });
  };

  const handleRemoveBackground = async (index: number) => {
    const img = positionedImages[index];
    if (!img || !img.url) return;

    setRemovingBackgroundIndex(index);

    try {
      let response: Response;

      // If image is a blob URL (newly uploaded), send the file directly
      if (img.url.startsWith('blob:') && img.file) {
        const formData = new FormData();
        formData.append('imageFile', img.file);
        
        response = await fetch('/api/remove-background', {
          method: 'POST',
          body: formData,
        });
      } else {
        // Otherwise send the image URL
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
    setDraggingType('image');
    setInteractionMode('rotate');
    const img = positionedImagesRef.current[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img?.rotate || 0
    });
  };

  const handleWidthResizeStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setDraggingType('image');
    setInteractionMode('resize-width');
    const img = positionedImagesRef.current[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img?.width || 200
    });
  };

  const handleHeightResizeStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setDraggingType('image');
    setInteractionMode('resize-height');
    const img = positionedImagesRef.current[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img?.height || 100
    });
  };

  const handlePreviewMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (draggingIndex === null || !previewRef.current || interactionMode === null) return;

    if (interactionMode === 'move' && interactionStart) {
      const rect = previewRef.current.getBoundingClientRect();
      const mouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const mouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;

      // Calculate top-left corner position by subtracting the drag offset
      const topLeftX = mouseXPercent - interactionStart.x;
      const topLeftY = mouseYPercent - interactionStart.y;

      // Snap the top-left corner to grid
      const snapped = snapToGrid(topLeftX, topLeftY, rect.width, rect.height, gridSize);

      // Bounds restriction removed - images can now be positioned outside the grid

      if (draggingType === 'image') {
        // Use functional update to ensure we're always working with latest state
        setPositionedImages(currentImages => {
          const updated = [...currentImages];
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
          
          return updated;
        });
      }
    } else if (interactionMode === 'scale' && interactionStart && draggingType === 'image') {
      const deltaY = e.clientY - interactionStart.y;
      const scaleDelta = deltaY * 0.01;
      const newScale = Math.max(0.5, Math.min(3, interactionStart.value + scaleDelta));
      handleUpdateImage(draggingIndex, 'scale', newScale);
    } else if (interactionMode === 'rotate' && interactionStart && draggingType === 'image') {
      const deltaX = e.clientX - interactionStart.x;
      const rotateDelta = deltaX * 2;
      const newRotate = (interactionStart.value + rotateDelta) % 360;
      handleUpdateImage(draggingIndex, 'rotate', newRotate);
    } else if (interactionMode === 'resize-width' && interactionStart && draggingType === 'image') {
      const deltaX = e.clientX - interactionStart.x;
      const newWidth = Math.max(100, Math.min(1200, interactionStart.value + deltaX));
      handleUpdateImage(draggingIndex, 'width', newWidth);
    } else if (interactionMode === 'resize-height' && interactionStart && draggingType === 'image') {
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


  const handleSave = () => {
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
    
    // Include ALL images with their positions (both existing and new)
    // New images will have blob URLs initially, backend will replace with real URLs
    const allImages: Image[] = positionedImages.map(img => ({
      url: img.url,
      order: img.order,
      x: img.x,
      y: img.y,
      scale: img.scale,
      rotate: img.rotate,
      isDialogueBox: img.isDialogueBox || false,
      isTextField: img.isTextField || false,
      isShape: img.isShape || false,
      textContent: img.textContent,
      dialogueText: img.dialogueText,
      characterId: img.characterId,
      voiceFileUrl: img.voiceFileUrl,
      useNarration: img.useNarration || false,
      voiceSourceType: img.voiceSourceType || "audio_file",
      speechifyVoiceId: img.speechifyVoiceId || null,
      borderColor: img.borderColor || "#000000",
      backgroundColor: img.backgroundColor || "rgba(255, 255, 255, 0.9)",
      fontFamily: img.fontFamily || "Arial",
      fontColor: img.fontColor || "#000000",
      fontSize: img.fontSize || 14,
      hideOrderNumber: img.hideOrderNumber || false,
      delay: img.delay || 0,
      dialogueId: img.dialogueId,
      layerType: img.layerType || "legacy",
      textPadding: img.textPadding || 8,
      dialogueBoxOrderNumber: img.dialogueBoxOrderNumber,
      width: img.width,
      height: img.height,
    }));

    // Collect all image files that have blob URLs (need to be uploaded)
    const imageFiles: File[] = positionedImages
      .filter(img => img.file && img.url.startsWith('blob:'))
      .map(img => img.file!);

    onSave({
      sectionId,
      pageNumber,
      content: "",
      images: allImages,
      imageFiles,
      audioSegments,
      soundButtons,
      backgroundColor,
    });
  };

  return (
    <div className="h-full flex flex-col lg:flex-row gap-6">
      {/* Left Column: Edit Options */}
      <div className="lg:w-2/5 space-y-6 overflow-y-auto max-h-screen">
        <div>
          <h2 className="font-heading text-2xl mb-4">
            {page ? "Edit Page" : "Create New Page"}
          </h2>
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-lg">Page Settings</h3>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setPageSettingsCollapsed(!pageSettingsCollapsed)}
              data-testid="button-toggle-page-settings"
            >
              {pageSettingsCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>

          {!pageSettingsCollapsed && (
            <>
              <div>
                <Label htmlFor="page-number">Page Number (auto-assigned)</Label>
                <Input
                  id="page-number"
                  type="number"
                  value={pageNumber}
                  onChange={(e) => setPageNumber(parseInt(e.target.value))}
                  min={1}
                  disabled
                  className="bg-muted"
                  data-testid="input-page-number"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Page numbers are automatically assigned based on section order
                </p>
              </div>
            </>
          )}
        </Card>

        {/* Images List */}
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
                  const displayName = img.isDialogueBox 
                    ? getDialoguePreview(img.dialogueText)
                    : (img.fileName || `Image ${positionedImages.filter(i => !i.isDialogueBox).length - filteredIndex}`);
                  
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
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="text-xs">Scale: {img.scale?.toFixed(1)}x</Label>
                            <Input
                              type="range"
                              min="0.5"
                              max="3"
                              step="0.1"
                              value={img.scale || 1}
                              onChange={(e) => handleUpdateImage(actualIndex, 'scale', parseFloat(e.target.value))}
                            />
                          </div>
                          <div>
                            <Label className="text-xs">Rotate: {img.rotate?.toFixed(0)}°</Label>
                            <Input
                              type="range"
                              min="0"
                              max="360"
                              value={img.rotate || 0}
                              onChange={(e) => handleUpdateImage(actualIndex, 'rotate', parseInt(e.target.value))}
                            />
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

        {/* Dialogue Boxes */}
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
                              // Track last selected voice settings for propagation to new dialogues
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
            )})}

            {positionedImages.filter(img => img.isDialogueBox && img.layerType !== 'text').length === 0 && (
              <p className="text-center text-muted-foreground py-4">
                No dialogue boxes yet. Add dialogue boxes to create narration.
              </p>
            )}
          </div>
        </Card>

        <div className="flex gap-2 justify-end pb-4">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button onClick={handleSave} data-testid="button-save-page">
            <Save className="w-4 h-4 mr-2" />
            Save Page
          </Button>
        </div>
      </div>

      {/* Right Column: Preview */}
      <div className="lg:w-3/5 flex-1">
        <Card className="p-6 h-full flex flex-col">
          <div className="flex items-center justify-between mb-4 gap-2 relative z-50">
            <h3 className="font-heading text-lg">Page Preview</h3>
            <div className="flex items-center gap-2">
              <label
                htmlFor="page-image-upload-header"
                className="flex items-center justify-center gap-1 border border-border rounded-md px-2 py-1 cursor-pointer hover-elevate transition-colors h-8"
              >
                <Upload className="w-3 h-3" />
                <span className="text-xs">Upload</span>
              </label>
              <input
                id="page-image-upload-header"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-page-image-header"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImageBankSelectorOpen(true)}
                className="gap-1 h-8"
                data-testid="button-my-images-header"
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
                              <img src={asset.fileUrl} alt={asset.label} className="w-full h-full object-cover" />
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
                              <img src={asset.fileUrl} alt={asset.label} className="w-full h-full object-cover" />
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
                              <img src={asset.fileUrl} alt={asset.label} className="w-full h-full object-cover" />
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
                              <img src={asset.fileUrl} alt={asset.label} className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <div className="flex items-center gap-1">
                <Label htmlFor="page-background-color-header" className="text-xs whitespace-nowrap">BG:</Label>
                <Input
                  id="page-background-color-header"
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="w-12 h-8 p-1"
                  data-testid="input-page-background-color-header"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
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
              style={{ backgroundColor, aspectRatio: '4/3.45', maxWidth: '700px', maxHeight: '600px' }}
              onMouseMove={handlePreviewMouseMove}
              onMouseUp={handlePreviewMouseUp}
              onMouseLeave={handlePreviewMouseUp}
              onContextMenu={handleContextMenu}
              onClick={() => setContextMenu({x: 0, y: 0, show: false})}
            >
              {/* Grid Overlay - dynamically sized squares to fit evenly */}
              {showGrid && (
              <div 
                className="absolute inset-0 pointer-events-none"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, hsl(var(--foreground) / 0.15) 1px, transparent 1px),
                    linear-gradient(to bottom, hsl(var(--foreground) / 0.15) 1px, transparent 1px)
                  `,
                  backgroundSize: `${gridSize}px ${gridSize}px`
                }}
              />
            )}
            
            {/* Center Lines */}
            {showGrid && (
              <>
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
            
            {/* Positioned Images */}
            {positionedImages.map((img, index) => (
              <PositionedImageItem
                key={`img-${index}`}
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
                    data-testid="button-close-text-edit"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}

            {/* Inline dialogue editing overlay */}
            {editingDialogueIndex !== null && positionedImages[editingDialogueIndex]?.isDialogueBox && (
              <div
                className="absolute bg-background border-2 border-primary rounded-md shadow-lg p-2 z-[1000]"
                style={{
                  left: `${positionedImages[editingDialogueIndex].x}%`,
                  top: `${positionedImages[editingDialogueIndex].y}%`,
                  width: '315px',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Close button - absolute position */}
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 absolute top-1 right-1 z-10"
                  onClick={() => setEditingDialogueIndex(null)}
                  data-testid="button-close-dialogue-edit"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>

                <div className="space-y-1.5">
                  {/* Preview area */}
                  <div 
                    className="border-2 rounded-md p-2 h-24 overflow-hidden text-left break-words"
                    style={{
                      borderColor: positionedImages[editingDialogueIndex].borderColor === 'none' ? 'transparent' : (positionedImages[editingDialogueIndex].borderColor || '#000000'),
                      backgroundColor: positionedImages[editingDialogueIndex].backgroundColor === 'transparent' ? 'transparent' : (positionedImages[editingDialogueIndex].backgroundColor || 'rgba(255, 255, 255, 0.9)'),
                      color: positionedImages[editingDialogueIndex].fontColor || '#000000',
                      fontFamily: positionedImages[editingDialogueIndex].fontFamily || 'Arial',
                      fontSize: `${positionedImages[editingDialogueIndex].fontSize || 14}px`,
                      wordWrap: 'break-word',
                      overflowWrap: 'break-word',
                    }}
                  >
                    {stripHTML(positionedImages[editingDialogueIndex].dialogueText || "Dialogue Text")}
                  </div>

                  {/* Color controls row */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <Label className="text-xs mb-1 block">Border Color</Label>
                      <div className="flex gap-1">
                        <Input
                          type="color"
                          value={positionedImages[editingDialogueIndex].borderColor === 'none' ? "#000000" : (positionedImages[editingDialogueIndex].borderColor || "#000000")}
                          onChange={(e) => {
                            handleDialoguePropertyChange(editingDialogueIndex, { borderColor: e.target.value });
                          }}
                          className="flex-1 h-8 cursor-pointer"
                          disabled={positionedImages[editingDialogueIndex].borderColor === 'none'}
                          data-testid="input-edit-dialogue-border-color"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant={positionedImages[editingDialogueIndex].borderColor === 'none' ? 'default' : 'outline'}
                          className="h-8 w-8"
                          onClick={() => {
                            handleDialoguePropertyChange(editingDialogueIndex, { 
                              borderColor: positionedImages[editingDialogueIndex].borderColor === 'none' ? '#000000' : 'none'
                            });
                          }}
                          data-testid="button-toggle-border"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs mb-1 block">BG Color</Label>
                      <div className="flex gap-1">
                        <Input
                          type="color"
                          value={positionedImages[editingDialogueIndex].backgroundColor === 'transparent' ? "#ffffff" : (positionedImages[editingDialogueIndex].backgroundColor?.replace(/rgba?\((\d+),\s*(\d+),\s*(\d+).*\)/, (_, r, g, b) => `#${parseInt(r).toString(16).padStart(2, '0')}${parseInt(g).toString(16).padStart(2, '0')}${parseInt(b).toString(16).padStart(2, '0')}`) || "#ffffff")}
                          onChange={(e) => {
                            const hex = e.target.value;
                            const r = parseInt(hex.slice(1, 3), 16);
                            const g = parseInt(hex.slice(3, 5), 16);
                            const b = parseInt(hex.slice(5, 7), 16);
                            handleDialoguePropertyChange(editingDialogueIndex, { backgroundColor: `rgba(${r}, ${g}, ${b}, 0.9)` });
                          }}
                          className="flex-1 h-8 cursor-pointer"
                          disabled={positionedImages[editingDialogueIndex].backgroundColor === 'transparent'}
                          data-testid="input-edit-dialogue-bg-color"
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant={positionedImages[editingDialogueIndex].backgroundColor === 'transparent' ? 'default' : 'outline'}
                          className="h-8 w-8"
                          onClick={() => {
                            handleDialoguePropertyChange(editingDialogueIndex, { 
                              backgroundColor: positionedImages[editingDialogueIndex].backgroundColor === 'transparent' ? 'rgba(255, 255, 255, 0.9)' : 'transparent'
                            });
                          }}
                          data-testid="button-toggle-bg"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Font color - full width */}
                  <div>
                    <Label className="text-xs mb-1 block">Font Color</Label>
                    <div className="flex gap-1">
                      <Input
                        type="color"
                        value={positionedImages[editingDialogueIndex].fontColor || "#000000"}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { fontColor: e.target.value });
                        }}
                        className="flex-1 h-8 cursor-pointer"
                        data-testid="input-edit-dialogue-font-color"
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 opacity-50 cursor-not-allowed"
                        disabled
                        data-testid="button-toggle-font-color"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Font Style and Size */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <Label htmlFor="edit-dialogue-font-family" className="text-xs mb-1 block">Font Style</Label>
                      <Select
                        value={positionedImages[editingDialogueIndex].fontFamily || "Arial"}
                        onValueChange={(value) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { fontFamily: value });
                        }}
                      >
                        <SelectTrigger id="edit-dialogue-font-family" className="h-8" data-testid="select-edit-dialogue-font-family">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="z-[10000]">
                          <SelectItem value="Arial">Arial</SelectItem>
                          <SelectItem value="Helvetica">Helvetica</SelectItem>
                          <SelectItem value="Times New Roman">Times New Roman</SelectItem>
                          <SelectItem value="Georgia">Georgia</SelectItem>
                          <SelectItem value="Courier New">Courier New</SelectItem>
                          <SelectItem value="Verdana">Verdana</SelectItem>
                          <SelectItem value="Comic Sans MS">Comic Sans MS</SelectItem>
                          <SelectItem value="Impact">Impact</SelectItem>
                          <SelectItem value="Quicksand">Quicksand</SelectItem>
                          <SelectItem value="Fredoka">Fredoka</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="edit-dialogue-font-size" className="text-xs mb-1 block">Font Size</Label>
                      <Input
                        id="edit-dialogue-font-size"
                        type="number"
                        min="10"
                        max="32"
                        value={positionedImages[editingDialogueIndex].fontSize || 14}
                        onChange={(e) => {
                          handleDialoguePropertyChange(editingDialogueIndex, { fontSize: parseFloat(e.target.value) });
                        }}
                        className="h-8"
                        data-testid="input-edit-dialogue-font-size"
                      />
                    </div>
                  </div>

                  {/* Edit text area */}
                  <div>
                    <Label htmlFor="edit-dialogue-text" className="text-xs mb-1 block">Edit Text</Label>
                    <Textarea
                      id="edit-dialogue-text"
                      value={stripHTML(positionedImages[editingDialogueIndex].dialogueText || "")}
                      onChange={(e) => {
                        handleDialoguePropertyChange(editingDialogueIndex, { dialogueText: e.target.value });
                      }}
                      placeholder="Enter dialogue text..."
                      className="min-h-12 text-xs"
                      data-testid="input-inline-dialogue-edit"
                    />
                  </div>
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
                  <div>
                    <Label htmlFor="edit-shape-border-color" className="text-xs">Border Color</Label>
                    <div className="flex gap-1 items-center mt-1">
                      <Input
                        id="edit-shape-border-color"
                        type="color"
                        value={positionedImages[editingShapeIndex].shapeBorderColor === 'none' ? "#000000" : (positionedImages[editingShapeIndex].shapeBorderColor || "#000000")}
                        onChange={(e) => {
                          handleShapePropertyChange(editingShapeIndex, { shapeBorderColor: e.target.value });
                        }}
                        className="h-8 flex-1"
                        disabled={positionedImages[editingShapeIndex].shapeBorderColor === 'none'}
                        data-testid="input-edit-shape-border-color"
                      />
                      <div className="flex items-center gap-1">
                        <Checkbox
                          id="edit-shape-no-border"
                          checked={positionedImages[editingShapeIndex].shapeBorderColor === 'none'}
                          onCheckedChange={(checked) => {
                            handleShapePropertyChange(editingShapeIndex, { 
                              shapeBorderColor: checked ? 'none' : '#000000' 
                            });
                          }}
                          data-testid="checkbox-edit-shape-no-border"
                        />
                        <Label htmlFor="edit-shape-no-border" className="text-xs cursor-pointer">None</Label>
                      </div>
                    </div>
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

            {/* Placeholder when no content */}
            {positionedImages.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <div className="text-4xl mb-2">📖</div>
                  <p className="text-sm font-heading">Page {pageNumber}</p>
                  <p className="text-xs opacity-75 mt-2">Add images and dialogue boxes to see them here</p>
                  <p className="text-xs opacity-75 mt-1">Drag elements to reposition them</p>
                </div>
              </div>
            )}
            </div>
          </div>
        </Card>
      </div>

      <ImageBankSelector
        open={imageBankSelectorOpen}
        onOpenChange={setImageBankSelectorOpen}
        onSelectImage={handleImageBankSelect}
      />
    </div>
  );
}
