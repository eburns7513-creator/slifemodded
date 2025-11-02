import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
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
        const dialogueImages = (page.images || []).filter((img: any) => img.isDialogueBox && img.dialogueText);
        if (dialogueImages.length > 0) {
          // Group by dialogueId to get unique dialogue boxes
          const dialogueMap = new Map<string, any>();
          dialogueImages.forEach((img: any) => {
            if (img.dialogueId && img.dialogueText && img.dialogueText.trim()) {
              if (!dialogueMap.has(img.dialogueId)) {
                dialogueMap.set(img.dialogueId, img);
              }
            }
          });

          // Add each unique dialogue to the list
          Array.from(dialogueMap.entries()).forEach(([dialogueId, dialogue]: [string, any], idx: number) => {
            if (dialogue.dialogueText && dialogue.dialogueText.trim()) {
              allDialogues.push({
                pageNumber: page.pageNumber,
                dialogueIndex: idx,
                dialogueId: dialogueId,
                text: dialogue.dialogueText,
                status: 'pending'
              });
            }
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
            pageNumber: dialogue.pageNumber,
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
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col !z-[100]" data-testid="modal-narration-download">
        <DialogHeader>
          <DialogTitle data-testid="text-narration-download-title">Download Narration</DialogTitle>
          <DialogDescription data-testid="text-narration-download-description">
            This book doesn't have narration audio yet. Generate audio narration for all dialogue boxes to enable Full Auto Play and Manual Page Turn modes.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto space-y-4">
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

          {/* Dialogue List */}
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {dialogueProgress.map((dialogue, index) => (
              <div 
                key={`${dialogue.pageNumber}-${dialogue.dialogueIndex}`}
                className={`flex items-start gap-3 p-3 rounded-md border ${
                  dialogue.status === 'processing' ? 'bg-primary/5 border-primary/20' :
                  dialogue.status === 'completed' ? 'bg-green-500/5 border-green-500/20' :
                  dialogue.status === 'error' ? 'bg-destructive/5 border-destructive/20' :
                  'bg-card border-border'
                }`}
                data-testid={`dialogue-item-${index}`}
              >
                <div className="flex-shrink-0 mt-0.5">
                  {dialogue.status === 'processing' && (
                    <Loader2 className="h-5 w-5 animate-spin text-primary" data-testid={`icon-processing-${index}`} />
                  )}
                  {dialogue.status === 'completed' && (
                    <CheckCircle2 className="h-5 w-5 text-green-500" data-testid={`icon-completed-${index}`} />
                  )}
                  {dialogue.status === 'error' && (
                    <XCircle className="h-5 w-5 text-destructive" data-testid={`icon-error-${index}`} />
                  )}
                  {dialogue.status === 'pending' && (
                    <div className="h-5 w-5 rounded-full border-2 border-muted" data-testid={`icon-pending-${index}`} />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium" data-testid={`text-dialogue-location-${index}`}>
                    Page {dialogue.pageNumber}, Dialogue {dialogue.dialogueIndex + 1}
                  </div>
                  <div className="text-sm text-muted-foreground truncate" data-testid={`text-dialogue-preview-${index}`}>
                    {dialogue.text}
                  </div>
                  {dialogue.error && (
                    <div className="text-xs text-destructive mt-1" data-testid={`text-error-${index}`}>
                      Error: {dialogue.error}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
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
            disabled={isDownloading || dialogueProgress.length === 0 || completedCount === dialogueProgress.length}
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
