import { Page, AudioSegment, SoundButton, Character, SoundEffect } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Upload, Plus, Trash2, Save } from "lucide-react";
import { useState } from "react";

interface PageEditorProps {
  page?: Page;
  characters: Character[];
  soundEffects: SoundEffect[];
  onSave: (pageData: Partial<Page> & { imageFile?: File | null }) => void;
  bookId: string;
}

export function PageEditor({
  page,
  characters,
  soundEffects,
  onSave,
  bookId,
}: PageEditorProps) {
  const [pageNumber, setPageNumber] = useState(page?.pageNumber || 1);
  const [content, setContent] = useState(page?.content || "");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [audioSegments, setAudioSegments] = useState<AudioSegment[]>(
    page?.audioSegments || []
  );
  const [soundButtons, setSoundButtons] = useState<SoundButton[]>(
    page?.soundButtons || []
  );

  const handleAddAudioSegment = () => {
    setAudioSegments([
      ...audioSegments,
      { characterId: null, text: "", voiceFileUrl: null, order: audioSegments.length, useNarration: false },
    ]);
  };

  const handleRemoveAudioSegment = (index: number) => {
    setAudioSegments(audioSegments.filter((_, i) => i !== index));
  };

  const handleUpdateAudioSegment = (
    index: number,
    field: keyof AudioSegment,
    value: any
  ) => {
    const updated = [...audioSegments];
    updated[index] = { ...updated[index], [field]: value };
    setAudioSegments(updated);
  };

  const handleAddSoundButton = () => {
    if (soundEffects.length === 0) return;
    setSoundButtons([
      ...soundButtons,
      { soundEffectId: soundEffects[0].id, x: 50, y: 50, label: "Sound" },
    ]);
  };

  const handleRemoveSoundButton = (index: number) => {
    setSoundButtons(soundButtons.filter((_, i) => i !== index));
  };

  const handleUpdateSoundButton = (
    index: number,
    field: keyof SoundButton,
    value: any
  ) => {
    const updated = [...soundButtons];
    updated[index] = { ...updated[index], [field]: value };
    setSoundButtons(updated);
  };

  const handleSave = () => {
    onSave({
      bookId,
      pageNumber,
      content,
      imageUrl: page?.imageUrl || undefined,
      audioSegments,
      soundButtons,
      imageFile,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl mb-4">
          {page ? "Edit Page" : "Create New Page"}
        </h2>
      </div>

      <Card className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="page-number">Page Number</Label>
            <Input
              id="page-number"
              type="number"
              value={pageNumber}
              onChange={(e) => setPageNumber(parseInt(e.target.value))}
              min={1}
              data-testid="input-page-number"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="page-content">Page Content</Label>
          <Textarea
            id="page-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Enter the story text for this page..."
            rows={6}
            data-testid="input-page-content"
          />
        </div>

        <div>
          <Label htmlFor="page-image">Page Image (Optional)</Label>
          <div className="mt-2">
            <label
              htmlFor="page-image"
              className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
            >
              <Upload className="w-5 h-5 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {imageFile ? imageFile.name : page?.imageUrl ? "Change image" : "Upload page image"}
              </span>
            </label>
            <input
              id="page-image"
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="hidden"
              data-testid="input-page-image"
            />
          </div>
        </div>
      </Card>

      {/* Audio Segments */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading text-lg">Audio Narration</h3>
          <Button
            size="sm"
            onClick={handleAddAudioSegment}
            data-testid="button-add-audio-segment"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Segment
          </Button>
        </div>

        <div className="space-y-4">
          {audioSegments.map((segment, index) => (
            <Card key={index} className="p-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-3">
                    <div>
                      <Label>Character</Label>
                      <Select
                        value={segment.characterId || "narrator"}
                        onValueChange={(value) => {
                          const char = characters.find(c => c.id === value);
                          handleUpdateAudioSegment(index, "characterId", value === "narrator" ? null : value);
                          handleUpdateAudioSegment(index, "voiceFileUrl", value === "narrator" ? null : char?.voiceFileUrl || null);
                        }}
                      >
                        <SelectTrigger data-testid={`select-character-${index}`}>
                          <SelectValue />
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
                      <Label>Dialogue/Text</Label>
                      <Textarea
                        value={segment.text}
                        onChange={(e) =>
                          handleUpdateAudioSegment(index, "text", e.target.value)
                        }
                        placeholder="What this character says..."
                        rows={2}
                        data-testid={`input-segment-text-${index}`}
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`use-narration-${index}`}
                        checked={segment.useNarration || false}
                        onChange={(e) =>
                          handleUpdateAudioSegment(index, "useNarration", e.target.checked)
                        }
                        className="w-4 h-4"
                        data-testid={`checkbox-use-narration-${index}`}
                      />
                      <Label htmlFor={`use-narration-${index}`} className="cursor-pointer">
                        Use Narration (show character name in dialogue)
                      </Label>
                    </div>
                  </div>

                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleRemoveAudioSegment(index)}
                    data-testid={`button-remove-segment-${index}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {audioSegments.length === 0 && (
            <p className="text-center text-muted-foreground py-4">
              No audio segments yet. Add segments to create narration.
            </p>
          )}
        </div>
      </Card>

      {/* Sound Buttons */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading text-lg">Interactive Sound Buttons</h3>
          <Button
            size="sm"
            onClick={handleAddSoundButton}
            disabled={soundEffects.length === 0}
            data-testid="button-add-sound-button"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Button
          </Button>
        </div>

        <div className="space-y-4">
          {soundButtons.map((button, index) => (
            <Card key={index} className="p-4">
              <div className="flex items-start gap-4">
                <div className="flex-1 grid grid-cols-3 gap-3">
                  <div>
                    <Label>Sound Effect</Label>
                    <Select
                      value={button.soundEffectId}
                      onValueChange={(value) =>
                        handleUpdateSoundButton(index, "soundEffectId", value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {soundEffects.map((sound) => (
                          <SelectItem key={sound.id} value={sound.id}>
                            {sound.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>X Position (%)</Label>
                    <Input
                      type="number"
                      value={button.x}
                      onChange={(e) =>
                        handleUpdateSoundButton(index, "x", parseFloat(e.target.value))
                      }
                      min={0}
                      max={100}
                    />
                  </div>

                  <div>
                    <Label>Y Position (%)</Label>
                    <Input
                      type="number"
                      value={button.y}
                      onChange={(e) =>
                        handleUpdateSoundButton(index, "y", parseFloat(e.target.value))
                      }
                      min={0}
                      max={100}
                    />
                  </div>
                </div>

                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleRemoveSoundButton(index)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Card>
          ))}

          {soundButtons.length === 0 && (
            <p className="text-center text-muted-foreground py-4">
              No sound buttons yet. Add buttons for interactive audio.
            </p>
          )}
        </div>
      </Card>

      <Button onClick={handleSave} size="lg" className="w-full" data-testid="button-save-page">
        <Save className="w-5 h-5 mr-2" />
        Save Page
      </Button>
    </div>
  );
}
