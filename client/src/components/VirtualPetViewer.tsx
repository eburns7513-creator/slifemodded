import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import petGif from "/leminha_pet.gif";

interface VirtualPetViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VirtualPetViewer({ open, onOpenChange }: VirtualPetViewerProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md h-auto flex flex-col p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
            >
              <circle cx="12" cy="9" r="6" />
              <ellipse cx="12" cy="20" rx="8" ry="4" />
              <circle cx="10" cy="8" r="1" fill="currentColor" />
              <circle cx="14" cy="8" r="1" fill="currentColor" />
            </svg>
            Virtual Pet - Leminha
          </DialogTitle>
          <DialogDescription className="sr-only">
            Interactive view of your virtual pet porcupine.
          </DialogDescription>
        </DialogHeader>
        
        <div className="mt-4 rounded-xl overflow-hidden bg-gradient-to-b from-sky-100 to-green-100 dark:from-sky-900/30 dark:to-green-900/30 p-8 flex items-center justify-center border-2 border-primary/10 shadow-inner">
          <img 
            src={petGif} 
            alt="Leminha the Porcupine" 
            className="w-full h-auto max-w-[250px] pixelated drop-shadow-2xl"
          />
        </div>
        
        <div className="mt-6 text-center space-y-2">
          <p className="text-lg font-bold text-primary">Leminha is happy to see you!</p>
          <p className="text-sm text-muted-foreground">
            A friendly porcupine who loves stories.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
