import { Character } from "@shared/schema";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Upload, Play, Trash2 } from "lucide-react";
import { useState } from "react";

interface VoiceLibraryProps {
  characters: Character[];
  onAddCharacter: (name: string, file: File) => void;
  onRemoveCharacter: (id: string) => void;
  onPlayVoice: (voiceUrl: string) => void;
}

export function VoiceLibrary({
  characters,
  onAddCharacter,
  onRemoveCharacter,
  onPlayVoice,
}: VoiceLibraryProps) {
  const [newCharacterName, setNewCharacterName] = useState("");
  const [voiceFile, setVoiceFile] = useState<File | null>(null);

  const handleAddCharacter = () => {
    if (newCharacterName && voiceFile) {
      onAddCharacter(newCharacterName, voiceFile);
      setNewCharacterName("");
      setVoiceFile(null);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl mb-4">Voice Library</h2>
        <p className="text-sm text-muted-foreground">
          Manage character voices for narration
        </p>
      </div>

      {/* Add New Character */}
      <Card className="p-6">
        <h3 className="font-heading text-lg mb-4">Add New Character</h3>
        <div className="space-y-4">
          <div>
            <Label htmlFor="character-name">Character Name</Label>
            <Input
              id="character-name"
              value={newCharacterName}
              onChange={(e) => setNewCharacterName(e.target.value)}
              placeholder="e.g., Howl, Growl, Narrator"
              data-testid="input-character-name"
            />
          </div>

          <div>
            <Label htmlFor="voice-file">Voice File (MP3/WAV)</Label>
            <div className="mt-2">
              <label
                htmlFor="voice-file"
                className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-md p-6 cursor-pointer hover-elevate transition-colors"
              >
                <Upload className="w-5 h-5 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">
                  {voiceFile ? voiceFile.name : "Click to upload voice file"}
                </span>
              </label>
              <input
                id="voice-file"
                type="file"
                accept="audio/*"
                onChange={(e) => setVoiceFile(e.target.files?.[0] || null)}
                className="hidden"
                data-testid="input-voice-file"
              />
            </div>
          </div>

          <Button
            onClick={handleAddCharacter}
            disabled={!newCharacterName || !voiceFile}
            className="w-full"
            data-testid="button-add-character"
          >
            <Upload className="w-4 h-4 mr-2" />
            Add Character
          </Button>
        </div>
      </Card>

      {/* Character List */}
      <div className="space-y-3">
        {characters.map((character) => (
          <Card key={character.id} className="p-4">
            <div className="flex items-center gap-4">
              <Avatar className="w-12 h-12">
                <AvatarFallback className="bg-primary text-primary-foreground font-heading">
                  {getInitials(character.name)}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1">
                <h4 className="font-heading text-sm">{character.name}</h4>
                {character.voiceFileUrl && (
                  <p className="text-xs text-muted-foreground">Voice assigned</p>
                )}
              </div>

              <div className="flex gap-2">
                {character.voiceFileUrl && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => onPlayVoice(character.voiceFileUrl!)}
                    data-testid={`button-play-voice-${character.id}`}
                  >
                    <Play className="w-4 h-4" />
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => onRemoveCharacter(character.id)}
                  data-testid={`button-remove-character-${character.id}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}

        {characters.length === 0 && (
          <p className="text-center text-muted-foreground py-8">
            No characters added yet
          </p>
        )}
      </div>
    </div>
  );
}
