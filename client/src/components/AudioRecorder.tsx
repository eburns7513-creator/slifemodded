import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Play, Trash2, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AudioRecorderProps {
  onSave: (audioBlob: Blob, audioUrl: string) => void;
  onDelete?: () => void;
}

type RecorderState = "ready" | "recording" | "stopped" | "playing";

export function AudioRecorder({ onSave, onDelete }: AudioRecorderProps) {
  const [state, setState] = useState<RecorderState>("ready");
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, [recordedUrl]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedUrl(url);
        setState("stopped");

        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorder.start();
      setState("recording");
    } catch (error) {
      console.error("Error accessing microphone:", error);
      toast({
        title: "Microphone Access Denied",
        description: "Please allow microphone access to record audio.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const playRecording = () => {
    if (recordedUrl) {
      if (audioRef.current) {
        audioRef.current.pause();
      }

      const audio = new Audio(recordedUrl);
      audioRef.current = audio;

      audio.onended = () => {
        setState("stopped");
        audioRef.current = null;
      };

      audio.onerror = () => {
        setState("stopped");
        audioRef.current = null;
        toast({
          title: "Playback Error",
          description: "Failed to play the recorded audio.",
          variant: "destructive",
        });
      };

      audio.play();
      setState("playing");
    }
  };

  const handleSave = () => {
    if (recordedBlob && recordedUrl) {
      onSave(recordedBlob, recordedUrl);
      toast({
        title: "Audio Saved",
        description: "The recorded audio has been attached to the dialogue.",
      });
    }
  };

  const handleDelete = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    setRecordedBlob(null);
    setRecordedUrl(null);
    setState("ready");
    
    if (onDelete) {
      onDelete();
    }
    
    toast({
      title: "Recording Deleted",
      description: "The audio recording has been removed.",
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {state === "ready" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startRecording}
            className="gap-2"
            data-testid="button-record-audio"
          >
            <Mic className="w-4 h-4" />
            Record
          </Button>
        )}

        {state === "recording" && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={stopRecording}
            className="gap-2"
            data-testid="button-stop-recording"
          >
            <Square className="w-4 h-4" />
            Stop
          </Button>
        )}

        {state === "stopped" && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={playRecording}
              className="gap-2"
              data-testid="button-play-recording"
            >
              <Play className="w-4 h-4" />
              Play
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSave}
              className="gap-2"
              data-testid="button-save-recording"
            >
              <Save className="w-4 h-4" />
              Save
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDelete}
              className="gap-2"
              data-testid="button-delete-recording"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </Button>
          </>
        )}

        {state === "playing" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
              }
              setState("stopped");
            }}
            className="gap-2"
            data-testid="button-stop-playback"
          >
            <Square className="w-4 h-4" />
            Stop
          </Button>
        )}
      </div>

      {state === "recording" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="w-2 h-2 rounded-full bg-destructive animate-pulse" />
          Recording in progress...
        </div>
      )}

      {state === "stopped" && (
        <p className="text-sm text-muted-foreground">
          Recording ready. Play to preview or save to attach.
        </p>
      )}

      {state === "playing" && (
        <p className="text-sm text-muted-foreground">
          Playing recording...
        </p>
      )}
    </div>
  );
}
