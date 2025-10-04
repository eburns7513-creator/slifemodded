import { SoundEffect } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, Play, Trash2, Volume2 } from "lucide-react";
import { useState } from "react";

interface SoundEffectsLibraryProps {
  soundEffects: SoundEffect[];
  onAddSoundEffect: (name: string, file: File) => void;
  onRemoveSoundEffect: (id: string) => void;
  onPlaySound: (soundUrl: string) => void;
}

export function SoundEffectsLibrary({
  soundEffects,
  onAddSoundEffect,
  onRemoveSoundEffect,
  onPlaySound,
}: SoundEffectsLibraryProps) {
  const [newSoundName, setNewSoundName] = useState("");
  const [soundFile, setSoundFile] = useState<File | null>(null);

  const handleAddSound = () => {
    if (newSoundName && soundFile) {
      onAddSoundEffect(newSoundName, soundFile);
      setNewSoundName("");
      setSoundFile(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl mb-4">Sound Effects Library</h2>
        <p className="text-sm text-muted-foreground">
          Add sounds to play on interactive page buttons
        </p>
      </div>

      {/* Add New Sound */}
      <Card className="p-6">
        <h3 className="font-heading text-lg mb-4">Add New Sound</h3>
        <div className="space-y-4">
          <div>
            <Label htmlFor="sound-name">Sound Name</Label>
            <Input
              id="sound-name"
              value={newSoundName}
              onChange={(e) => setNewSoundName(e.target.value)}
              placeholder="e.g., Door Knock, Bell Ring"
              data-testid="input-sound-name"
            />
          </div>

          <div>
            <Label htmlFor="sound-file">Sound File (MP3/WAV)</Label>
            <div className="mt-2">
              <label
                htmlFor="sound-file"
                className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
              >
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {soundFile ? soundFile.name : "Click to upload sound file"}
                </span>
              </label>
              <input
                id="sound-file"
                type="file"
                accept="audio/*"
                onChange={(e) => setSoundFile(e.target.files?.[0] || null)}
                className="hidden"
                data-testid="input-sound-file"
              />
            </div>
          </div>

          <Button
            onClick={handleAddSound}
            disabled={!newSoundName || !soundFile}
            className="w-full"
            data-testid="button-add-sound"
          >
            <Upload className="w-4 h-4 mr-2" />
            Add Sound
          </Button>
        </div>
      </Card>

      {/* Sound List */}
      <div className="space-y-3">
        {soundEffects.map((sound) => (
          <Card key={sound.id} className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Volume2 className="w-6 h-6 text-primary" />
              </div>

              <div className="flex-1">
                <h4 className="font-heading text-sm">{sound.name}</h4>
                <p className="text-xs text-muted-foreground">Sound effect</p>
              </div>

              <div className="flex gap-2">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => onPlaySound(sound.fileUrl)}
                  data-testid={`button-play-sound-${sound.id}`}
                >
                  <Play className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => onRemoveSoundEffect(sound.id)}
                  data-testid={`button-remove-sound-${sound.id}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}

        {soundEffects.length === 0 && (
          <p className="text-center text-muted-foreground py-8">
            No sound effects added yet
          </p>
        )}
      </div>
    </div>
  );
}
