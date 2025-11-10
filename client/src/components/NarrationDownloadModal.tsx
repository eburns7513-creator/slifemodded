import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import type { ReaderPage } from "@shared/schema";

interface NarrationDownloadModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pages: ReaderPage[];
  bookId: string;
  onComplete: () => void;
  sourceLanguage?: string;
}

interface DialogueProgress {
  pageId: string;
  pageNumber: number;
  dialogueIndex: number;
  dialogueId: string;
  text: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  audioUrl?: string;
  error?: string;
}

export function NarrationDownloadModal({
  open,
  onOpenChange,
  pages,
  bookId,
  onComplete,
  sourceLanguage = "en-US"
}: NarrationDownloadModalProps) {
  const [dialogueProgress, setDialogueProgress] = useState<DialogueProgress[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Initialize dialogue list when modal opens (or reinitialize on reopen)
  useEffect(() => {
    if (open) {
      // Reinitialize to allow retries with a clean slate
      setDialogueProgress([]);
      const allDialogues: DialogueProgress[] = [];
      
      pages.forEach(page => {
        const dialogueImages = (page.images || []).filter((img: any) => img.isDialogueBox);
        if (dialogueImages.length > 0) {
          // Group dialogue boxes by dialogueId or order + text combination
          const dialogueMap = new Map<string, any>();
          
          dialogueImages.forEach((img: any, imgIdx: number) => {
            // Only process text layers (they have the dialogue text)
            if (img.layerType === 'text' && img.dialogueText && img.dialogueText.trim()) {
              // Use dialogueId if available, otherwise generate a key based on order and text
              let key = img.dialogueId;
              if (!key) {
                // For ungrouped dialogue boxes, use order + text as the key
                key = `dialogue-${page.id}-${img.order || imgIdx}-${img.dialogueText.substring(0, 20)}`;
              }
              
              if (!dialogueMap.has(key)) {
                dialogueMap.set(key, { ...img, dialogueId: key });
              }
            }
          });

          // Add each unique dialogue to the list
          Array.from(dialogueMap.entries()).forEach(([dialogueId, dialogue]: [string, any], idx: number) => {
            allDialogues.push({
              pageId: page.id,
              pageNumber: page.pageNumber,
              dialogueIndex: idx,
              dialogueId: dialogueId,
              text: dialogue.dialogueText,
              status: 'pending'
            });
          });
        }
      });

      setDialogueProgress(allDialogues);
    }
  }, [open, pages]);

  const startDownload = async () => {
    setIsDownloading(true);
    setCurrentIndex(0);

    // Track errors with a local flag
    let encounteredError = false;

    // Process each dialogue box
    for (let i = 0; i < dialogueProgress.length; i++) {
      setCurrentIndex(i);
      const dialogue = dialogueProgress[i];

      // Update status to processing
      setDialogueProgress(prev => prev.map((d, idx) => 
        idx === i ? { ...d, status: 'processing' } : d
      ));

      try {
        // Call translation API to generate audio
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: dialogue.text,
            sourceLanguage: sourceLanguage,
            targetLanguage: sourceLanguage, // Same language for narration
            generateAudio: true
          }),
        });

        if (!response.ok) {
          throw new Error(`Failed to generate audio: ${response.statusText}`);
        }

        const data = await response.json();

        // Update status to completed with audio URL
        setDialogueProgress(prev => prev.map((d, idx) => 
          idx === i ? { 
            ...d, 
            status: 'completed',
            audioUrl: data.audioUrl 
          } : d
        ));

        // Store the narration audio in the database
        const storeResponse = await fetch('/api/narration-audio', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            bookId,
            pageId: dialogue.pageId,
            dialogueId: dialogue.dialogueId,
            audioUrl: data.audioUrl,
            text: dialogue.text
          }),
        });

        if (!storeResponse.ok) {
          throw new Error(`Failed to store audio: ${storeResponse.statusText}`);
        }

      } catch (error) {
        console.error(`Error generating narration for dialogue ${i}:`, error);
        encounteredError = true;
        setDialogueProgress(prev => prev.map((d, idx) => 
          idx === i ? { 
            ...d, 
            status: 'error',
            error: error instanceof Error ? error.message : 'Unknown error'
          } : d
        ));
      }
    }

    setIsDownloading(false);
    
    // Only call onComplete if all dialogues succeeded (no errors)
    if (!encounteredError) {
      onComplete();
    }
  };

  const completedCount = dialogueProgress.filter(d => d.status === 'completed').length;
  const errorCount = dialogueProgress.filter(d => d.status === 'error').length;
  const progressPercentage = dialogueProgress.length > 0 
    ? (completedCount / dialogueProgress.length) * 100 
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md !z-[9999]" data-testid="modal-narration-download">
        <DialogHeader>
          <DialogTitle data-testid="text-narration-download-title">Download Narration</DialogTitle>
          <DialogDescription data-testid="text-narration-download-description">
            This book doesn't have narration audio yet. Generate audio narration for all dialogue boxes to enable Full Auto Play and Manual Page Turn modes.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Overall Progress */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span data-testid="text-progress-label">
                Progress: {completedCount} / {dialogueProgress.length} dialogue boxes
              </span>
              <span data-testid="text-progress-percentage">{Math.round(progressPercentage)}%</span>
            </div>
            <Progress value={progressPercentage} data-testid="progress-narration-download" />
          </div>

          {/* Error Summary */}
          {errorCount > 0 && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-md p-3 text-sm text-destructive" data-testid="text-error-summary">
              {errorCount} dialogue box{errorCount > 1 ? 'es' : ''} failed to generate audio
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isDownloading}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button
            onClick={startDownload}
            disabled={isDownloading || completedCount === dialogueProgress.length}
            data-testid="button-start-download"
          >
            {isDownloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Generating Audio...
              </>
            ) : completedCount === dialogueProgress.length && completedCount > 0 ? (
              'Complete'
            ) : (
              'Start Download'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
