import { SectionPage, AudioSegment, SoundButton, Character, SoundEffect, Image } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RichTextEditor } from "@/components/RichTextEditor";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, Save, Upload, X, Image as ImageIcon, Maximize2, ChevronDown, ChevronRight } from "lucide-react";
import { useState, useEffect, useRef } from "react";

interface SectionPageEditorProps {
  page?: SectionPage;
  sectionId: string;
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
};

const GRID_SIZE_PX = 30;

const snapToGrid = (percentX: number, percentY: number, containerWidth: number, containerHeight: number) => {
  const pixelX = (percentX / 100) * containerWidth;
  const pixelY = (percentY / 100) * containerHeight;
  
  const snappedPixelX = Math.floor(pixelX / GRID_SIZE_PX) * GRID_SIZE_PX;
  const snappedPixelY = Math.floor(pixelY / GRID_SIZE_PX) * GRID_SIZE_PX;
  
  const snappedPercentX = (snappedPixelX / containerWidth) * 100;
  const snappedPercentY = (snappedPixelY / containerHeight) * 100;
  
  return {
    x: Math.max(0, Math.min(100, snappedPercentX)),
    y: Math.max(0, Math.min(100, snappedPercentY))
  };
};

export function SectionPageEditor({
  page,
  sectionId,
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
  const [interactionMode, setInteractionMode] = useState<'move' | 'scale' | 'rotate' | 'resize' | null>(null);
  const [interactionStart, setInteractionStart] = useState<{x: number, y: number, value: number} | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewUrls, setPreviewUrls] = useState<Map<string, string>>(new Map());
  const [resizingDialogueIndex, setResizingDialogueIndex] = useState<number | null>(null);
  const [useNarration, setUseNarration] = useState(false);
  const [expandedDialogues, setExpandedDialogues] = useState<Set<number>>(new Set());

  // Initialize useNarration from page data
  useEffect(() => {
    if (page?.audioSegments && page.audioSegments.length > 0) {
      const hasNarration = page.audioSegments.some(segment => segment.useNarration);
      setUseNarration(hasNarration);
    }
  }, [page]);

  // Initialize positioned images from existing page images
  useEffect(() => {
    if (page?.images) {
      const positioned: PositionedImage[] = page.images.map((img, idx) => ({
        ...img,
        x: img.x ?? 50,
        y: img.y ?? 50,
      }));
      setPositionedImages(positioned);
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
          isNew: true,
          file,
        };
      });
      setPositionedImages(prev => [...prev, ...newImages]);
    }
  };

  const handleRemoveImage = (index: number) => {
    const img = positionedImages[index];
    if (img.isNew && img.file) {
      const url = previewUrls.get(img.file.name);
      if (url) {
        URL.revokeObjectURL(url);
        const newMap = new Map(previewUrls);
        newMap.delete(img.file.name);
        setPreviewUrls(newMap);
      }
    }
    setPositionedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpdateImage = (index: number, field: keyof PositionedImage, value: any) => {
    const updated = [...positionedImages];
    updated[index] = { ...updated[index], [field]: value };
    setPositionedImages(updated);
  };

  const handleAddDialogue = () => {
    // Calculate grid-aligned position for new dialogue box
    if (!previewRef.current) {
      setAudioSegments([
        ...audioSegments,
        {
          characterId: null,
          text: "",
          voiceFileUrl: null,
          useNarration: useNarration,
          x: 20,
          y: 20,
          order: audioSegments.length,
          borderColor: "#000000",
          fontFamily: "Arial",
          fontColor: "#000000",
          fontSize: 14,
          hideOrderNumber: false,
        },
      ]);
      return;
    }
    
    const rect = previewRef.current.getBoundingClientRect();
    
    // Start at 2 grid cells from top-left (60px, 60px)
    // Then offset each new box by 1 grid cell right and 2 grid cells down
    const startPixelX = 60;  // 2 grid cells from left
    const startPixelY = 60;  // 2 grid cells from top
    const offsetPixelX = audioSegments.length * GRID_SIZE_PX;  // 1 grid cell per box
    const offsetPixelY = audioSegments.length * (GRID_SIZE_PX * 2);  // 2 grid cells per box
    
    const finalPixelX = startPixelX + offsetPixelX;
    const finalPixelY = startPixelY + offsetPixelY;
    
    const percentX = (finalPixelX / rect.width) * 100;
    const percentY = (finalPixelY / rect.height) * 100;
    
    setAudioSegments([
      ...audioSegments,
      {
        characterId: null,
        text: "",
        voiceFileUrl: null,
        useNarration: useNarration,
        x: Math.min(percentX, 80),  // Cap at 80% to keep visible
        y: Math.min(percentY, 80),  // Cap at 80% to keep visible
        order: audioSegments.length,
        borderColor: "#000000",
        fontFamily: "Arial",
        fontColor: "#000000",
        fontSize: 14,
        hideOrderNumber: false,
      },
    ]);
  };

  const handleRemoveDialogue = (index: number) => {
    setAudioSegments(audioSegments.filter((_, i) => i !== index));
  };

  const handleUpdateDialogue = (
    index: number,
    field: keyof AudioSegment,
    value: any
  ) => {
    const updated = [...audioSegments];
    updated[index] = { ...updated[index], [field]: value };
    setAudioSegments(updated);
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
        const img = positionedImages[index];
        setInteractionStart({
          x: mouseXPercent - img.x,
          y: mouseYPercent - img.y,
          value: 0
        });
      }
    }
  };

  const handleDialogueDragStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    setDraggingIndex(index);
    setDraggingType('dialogue');
    setInteractionMode('move');
    
    // Record the offset between mouse and element's top-left corner
    if (previewRef.current) {
      const rect = previewRef.current.getBoundingClientRect();
      const mouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const mouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;
      const segment = audioSegments[index];
      setInteractionStart({
        x: mouseXPercent - (segment.x || 0),
        y: mouseYPercent - (segment.y || 0),
        value: 0
      });
    }
  };

  const handleDialogueResizeStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingIndex(index);
    setDraggingType('dialogue');
    setInteractionMode('resize');
    const segment = audioSegments[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: segment.width || 150
    });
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
      value: positionedImages[index].scale || 1
    });
  };

  const handleRotateStart = (index: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedIndex(index);
    setDraggingIndex(index);
    setDraggingType('image');
    setInteractionMode('rotate');
    const img = positionedImages[index];
    setInteractionStart({
      x: e.clientX,
      y: e.clientY,
      value: img.rotate || 0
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
      const snapped = snapToGrid(topLeftX, topLeftY, rect.width, rect.height);

      if (draggingType === 'dialogue') {
        const updated = [...audioSegments];
        updated[draggingIndex] = {
          ...updated[draggingIndex],
          x: snapped.x,
          y: snapped.y
        };
        setAudioSegments(updated);
      } else if (draggingType === 'image') {
        const updated = [...positionedImages];
        updated[draggingIndex] = {
          ...updated[draggingIndex],
          x: snapped.x,
          y: snapped.y
        };
        setPositionedImages(updated);
      }
    } else if (interactionMode === 'scale' && interactionStart && draggingType === 'image') {
      const deltaY = e.clientY - interactionStart.y;
      const scaleDelta = deltaY * -0.01;
      const newScale = Math.max(0.5, Math.min(3, interactionStart.value + scaleDelta));
      handleUpdateImage(draggingIndex, 'scale', newScale);
    } else if (interactionMode === 'rotate' && interactionStart && draggingType === 'image') {
      const deltaX = e.clientX - interactionStart.x;
      const rotateDelta = deltaX * 2;
      const newRotate = (interactionStart.value + rotateDelta) % 360;
      handleUpdateImage(draggingIndex, 'rotate', newRotate);
    } else if (interactionMode === 'resize' && interactionStart && draggingType === 'dialogue') {
      const deltaX = e.clientX - interactionStart.x;
      const newWidth = Math.max(100, Math.min(500, interactionStart.value + deltaX));
      handleUpdateDialogue(draggingIndex, 'width', newWidth);
    }
  };

  const handlePreviewMouseUp = () => {
    setDraggingIndex(null);
    setDraggingType(null);
    setInteractionMode(null);
    setInteractionStart(null);
  };

  const handleDialogueClick = (index: number, e: React.MouseEvent) => {
    if (interactionMode === 'move' || interactionMode === 'resize') {
      return;
    }
    e.stopPropagation();
    setResizingDialogueIndex(resizingDialogueIndex === index ? null : index);
  };

  const handleSave = () => {
    // Include ALL images with their positions (both existing and new)
    // New images will have blob URLs initially, backend will replace with real URLs
    const allImages: Image[] = positionedImages.map(img => ({
      url: img.url,
      order: img.order,
      x: img.x,
      y: img.y,
      scale: img.scale,
      rotate: img.rotate,
    }));

    // Collect only new image files for upload
    const imageFiles: File[] = positionedImages
      .filter(img => img.isNew && img.file)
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

          <div>
            <Label htmlFor="page-background-color">Background Color</Label>
            <Input
              id="page-background-color"
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              data-testid="input-page-background-color"
            />
          </div>

          <div>
            <Label htmlFor="page-image-upload">Page Images</Label>
            <div className="mt-2">
              <label
                htmlFor="page-image-upload"
                className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
              >
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  Click to upload page images
                </span>
              </label>
              <input
                id="page-image-upload"
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-page-image"
              />
            </div>
          </div>
        </Card>

        {/* Images List */}
        {positionedImages.length > 0 && (
          <Card className="p-6">
            <h3 className="font-heading text-lg mb-4">Images ({positionedImages.length})</h3>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {positionedImages.map((img, index) => (
                <Card key={index} className="p-3">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <ImageIcon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm truncate">Image {index + 1}</span>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleRemoveImage(index)}
                        data-testid={`button-remove-image-${index}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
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
                          onChange={(e) => handleUpdateImage(index, 'scale', parseFloat(e.target.value))}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Rotate: {img.rotate?.toFixed(0)}°</Label>
                        <Input
                          type="range"
                          min="0"
                          max="360"
                          value={img.rotate || 0}
                          onChange={(e) => handleUpdateImage(index, 'rotate', parseInt(e.target.value))}
                        />
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </Card>
        )}

        {/* Dialogue Boxes */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading text-lg">Dialogue Boxes ({audioSegments.length})</h3>
            <Button
              size="sm"
              onClick={handleAddDialogue}
              data-testid="button-add-dialogue"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Dialogue
            </Button>
          </div>

          <div className="flex items-center space-x-2 mb-4 p-3 bg-muted rounded-md">
            <Checkbox 
              id="use-narration" 
              checked={useNarration}
              onCheckedChange={(checked) => setUseNarration(checked as boolean)}
              data-testid="checkbox-use-narration"
            />
            <Label htmlFor="use-narration" className="text-sm font-medium cursor-pointer">
              Use Narration (enable voice options for dialogue)
            </Label>
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto">
            {audioSegments.map((segment, index) => {
              const isExpanded = expandedDialogues.has(index);
              return (
              <Card key={index} className="p-4">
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
                            newExpanded.delete(index);
                          } else {
                            newExpanded.add(index);
                          }
                          setExpandedDialogues(newExpanded);
                        }}
                        data-testid={`button-toggle-dialogue-${index}`}
                      >
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </Button>
                      <span className="font-medium">Dialogue {index + 1}</span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleRemoveDialogue(index)}
                      data-testid={`button-remove-dialogue-${index}`}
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
                              value={segment.characterId || "narrator"}
                              onValueChange={(value) => {
                                const char = characters.find(c => c.id === value);
                                const updated = [...audioSegments];
                                updated[index] = {
                                  ...updated[index],
                                  characterId: value === "narrator" ? null : value,
                                  voiceFileUrl: value === "narrator" ? null : char?.voiceFileUrl || null
                                };
                                setAudioSegments(updated);
                              }}
                            >
                              <SelectTrigger data-testid={`select-character-${index}`}>
                                <SelectValue placeholder="Select character">
                                  {segment.characterId 
                                    ? characters.find(c => c.id === segment.characterId)?.name || "Narrator"
                                    : "Narrator"}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="narrator">Narrator</SelectItem>
                                {characters.map((char) => (
                                  <SelectItem key={char.id} value={char.id}>
                                    {char.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <Label>Voice File (optional - overrides character voice)</Label>
                            <div className="flex items-center gap-2">
                              <Input
                                type="file"
                                accept="audio/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    const url = URL.createObjectURL(file);
                                    handleUpdateDialogue(index, "voiceFileUrl", url);
                                  }
                                }}
                                data-testid={`input-voice-file-${index}`}
                              />
                              {segment.voiceFileUrl && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleUpdateDialogue(index, "voiceFileUrl", null)}
                                >
                                  Clear
                                </Button>
                              )}
                            </div>
                            {segment.voiceFileUrl && (
                              <p className="text-xs text-muted-foreground mt-1">Voice file selected</p>
                            )}
                          </div>
                        </>
                      )}

                      <div>
                        <Label>Dialogue/Text</Label>
                        <RichTextEditor
                          content={segment.text}
                          onChange={(html) =>
                            handleUpdateDialogue(index, "text", html)
                          }
                          placeholder="What this character says..."
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label>X: {segment.x?.toFixed(0)}%</Label>
                          <Input
                            type="range"
                            min="0"
                            max="100"
                            value={segment.x ?? 50}
                            onChange={(e) => handleUpdateDialogue(index, "x", parseFloat(e.target.value))}
                          />
                        </div>
                        <div>
                          <Label>Y: {segment.y?.toFixed(0)}%</Label>
                          <Input
                            type="range"
                            min="0"
                            max="100"
                            value={segment.y ?? 50}
                            onChange={(e) => handleUpdateDialogue(index, "y", parseFloat(e.target.value))}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label>Width: {segment.width || 150}px</Label>
                          <Input
                            type="range"
                            min="100"
                            max="400"
                            value={segment.width || 150}
                            onChange={(e) => handleUpdateDialogue(index, "width", parseFloat(e.target.value))}
                            data-testid={`input-dialogue-width-${index}`}
                          />
                        </div>
                        <div>
                          <Label>Height: {segment.height || 150}px</Label>
                          <Input
                            type="range"
                            min="50"
                            max="300"
                            value={segment.height || 150}
                            onChange={(e) => handleUpdateDialogue(index, "height", parseFloat(e.target.value))}
                            data-testid={`input-dialogue-height-${index}`}
                          />
                        </div>
                      </div>

                      <div>
                        <Label htmlFor={`border-color-${index}`}>Border Color</Label>
                        <Input
                          id={`border-color-${index}`}
                          type="color"
                          value={segment.borderColor || "#000000"}
                          onChange={(e) => handleUpdateDialogue(index, "borderColor", e.target.value)}
                          data-testid={`input-border-color-${index}`}
                        />
                      </div>

                      <div>
                        <Label htmlFor={`font-family-${index}`}>Font Family</Label>
                        <Select
                          value={segment.fontFamily || "Arial"}
                          onValueChange={(value) => handleUpdateDialogue(index, "fontFamily", value)}
                        >
                          <SelectTrigger id={`font-family-${index}`} data-testid={`select-font-family-${index}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Arial">Arial</SelectItem>
                            <SelectItem value="Times New Roman">Times New Roman</SelectItem>
                            <SelectItem value="Georgia">Georgia</SelectItem>
                            <SelectItem value="Verdana">Verdana</SelectItem>
                            <SelectItem value="Courier New">Courier New</SelectItem>
                            <SelectItem value="Comic Sans MS">Comic Sans MS</SelectItem>
                            <SelectItem value="Impact">Impact</SelectItem>
                            <SelectItem value="Trebuchet MS">Trebuchet MS</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label htmlFor={`font-color-${index}`}>Font Color</Label>
                          <Input
                            id={`font-color-${index}`}
                            type="color"
                            value={segment.fontColor || "#000000"}
                            onChange={(e) => handleUpdateDialogue(index, "fontColor", e.target.value)}
                            data-testid={`input-font-color-${index}`}
                          />
                        </div>
                        <div>
                          <Label>Font Size: {segment.fontSize || 14}px</Label>
                          <Input
                            type="range"
                            min="10"
                            max="32"
                            value={segment.fontSize || 14}
                            onChange={(e) => handleUpdateDialogue(index, "fontSize", parseFloat(e.target.value))}
                            data-testid={`input-font-size-${index}`}
                          />
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id={`hide-order-${index}`}
                          checked={segment.hideOrderNumber || false}
                          onCheckedChange={(checked) => handleUpdateDialogue(index, "hideOrderNumber", checked)}
                          data-testid={`checkbox-hide-order-${index}`}
                        />
                        <Label htmlFor={`hide-order-${index}`} className="text-sm cursor-pointer">
                          Hide Order Number
                        </Label>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            )})}

            {audioSegments.length === 0 && (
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
      <div className="lg:w-3/5 flex-1 flex items-center justify-center">
        <div className="w-full h-full flex items-center justify-center p-4">
          <div
            ref={previewRef}
            className="relative w-full h-full max-w-4xl rounded-lg overflow-hidden shadow-lg cursor-crosshair bg-card"
            style={{ backgroundColor, aspectRatio: '4/3' }}
            onMouseMove={handlePreviewMouseMove}
            onMouseUp={handlePreviewMouseUp}
            onMouseLeave={handlePreviewMouseUp}
          >
            {/* Grid Overlay - 30x30px squares */}
            <div 
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: `
                  linear-gradient(to right, hsl(var(--foreground) / 0.15) 1px, transparent 1px),
                  linear-gradient(to bottom, hsl(var(--foreground) / 0.15) 1px, transparent 1px)
                `,
                backgroundSize: `${GRID_SIZE_PX}px ${GRID_SIZE_PX}px`
              }}
            />
            
            {/* Positioned Images */}
            {positionedImages.map((img, index) => (
              <div
                key={`img-${index}`}
                className={`absolute cursor-move border-2 rounded ${
                  selectedIndex === index ? 'border-primary/80' : 'border-primary/30 hover-elevate'
                }`}
                style={{
                  left: `${img.x}%`,
                  top: `${img.y}%`,
                  transform: `scale(${img.scale || 1}) rotate(${img.rotate || 0}deg)`,
                  transformOrigin: 'top left',
                  zIndex: positionedImages.length - index,
                  maxWidth: '40%',
                  maxHeight: '40%',
                }}
                onMouseDown={(e) => handleMouseDown(index, 'image', e)}
                data-testid={`positioned-image-${index}`}
              >
                <img
                  src={img.url}
                  alt={`Image ${index + 1}`}
                  className="w-auto h-auto max-w-full max-h-full object-contain rounded pointer-events-none"
                  style={{ maxHeight: '300px', maxWidth: '300px' }}
                />
                <div className="absolute -top-2 -right-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveImage(index);
                    }}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
                {selectedIndex === index && (
                  <>
                    <button
                      type="button"
                      className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center text-xs cursor-ns-resize hover-elevate"
                      onMouseDown={(e) => handleScaleStart(index, e)}
                      title="Drag to scale"
                      data-testid={`button-scale-${index}`}
                    >
                      ⇕
                    </button>
                    <button
                      type="button"
                      className="absolute -right-8 top-1/2 -translate-y-1/2 bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center text-xs cursor-ew-resize hover-elevate"
                      onMouseDown={(e) => handleRotateStart(index, e)}
                      title="Drag to rotate"
                      data-testid={`button-rotate-${index}`}
                    >
                      ↻
                    </button>
                  </>
                )}
              </div>
            ))}

            {/* Dialogue Boxes */}
            {audioSegments.map((segment, index) => (
                <div
                  key={`dialogue-${index}`}
                  className="absolute backdrop-blur-sm bg-white/90 dark:bg-gray-800/90 border-2 shadow-lg p-3 cursor-move hover-elevate overflow-visible"
                  style={{
                    left: `${segment.x}%`,
                    top: `${segment.y}%`,
                    width: `${segment.width || 200}px`,
                    minHeight: `${segment.height || 100}px`,
                    borderColor: segment.borderColor || '#000000',
                  }}
                  onClick={(e) => handleDialogueClick(index, e)}
                  onMouseDown={(e) => handleDialogueDragStart(index, e)}
                  data-testid={`dialogue-box-${index}`}
                >
                  {!segment.hideOrderNumber && (
                    <div className="absolute top-0.5 right-0.5 bg-primary text-primary-foreground rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
                      {segment.order !== undefined ? segment.order + 1 : index + 1}
                    </div>
                  )}
                  {segment.useNarration && (
                    <div className="text-xs font-semibold text-primary mb-1">
                      {segment.characterId ? characters.find(c => c.id === segment.characterId)?.name : "Narrator"}
                    </div>
                  )}
                  <div 
                    className="break-words prose prose-sm max-w-none"
                    style={{
                      fontFamily: segment.fontFamily || 'Arial',
                      color: segment.fontColor || '#000000',
                      fontSize: `${segment.fontSize || 14}px`,
                    }}
                    dangerouslySetInnerHTML={{ __html: segment.text || '' }}
                  />
                  {resizingDialogueIndex === index && (
                    <button
                      type="button"
                      className="absolute -right-3 top-1/2 -translate-y-1/2 bg-primary text-primary-foreground rounded-full w-6 h-6 flex items-center justify-center cursor-ew-resize hover-elevate z-10"
                      onMouseDown={(e) => handleDialogueResizeStart(index, e)}
                      onClick={(e) => e.stopPropagation()}
                      title="Drag to resize"
                      data-testid={`button-resize-dialogue-${index}`}
                    >
                      <Maximize2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
            ))}

            {/* Placeholder when no content */}
            {positionedImages.length === 0 && audioSegments.length === 0 && (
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
      </div>
    </div>
  );
}
