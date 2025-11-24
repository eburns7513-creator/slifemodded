import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Kudo {
  id: string;
  itemName: string;
  imageUrl: string;
  createdAt: string;
}

interface ReceivedKudosProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReceivedKudos({ isOpen, onOpenChange }: ReceivedKudosProps) {
  const { data: receivedKudos = [] } = useQuery<Kudo[]>({
    queryKey: ["/api/kudos/received"],
    enabled: isOpen,
    refetchInterval: 5000,
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Your Kudos</DialogTitle>
          <DialogDescription>
            Recognition you've received from your parent
          </DialogDescription>
        </DialogHeader>

        {receivedKudos.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">
              No kudos yet. Keep up the great work!
            </p>
          </div>
        ) : (
          <ScrollArea className="h-64">
            <div className="space-y-3 pr-4">
              {receivedKudos.map((kudo) => (
                <div
                  key={kudo.id}
                  className="flex items-center gap-3 p-3 border rounded-lg"
                  data-testid={`kudo-received-${kudo.id}`}
                >
                  <div className="w-12 h-12 rounded bg-muted overflow-hidden flex-shrink-0">
                    <img
                      src={kudo.imageUrl}
                      alt={kudo.itemName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm" data-testid={`text-kudo-name-${kudo.id}`}>
                      {kudo.itemName}
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid={`text-kudo-date-${kudo.id}`}>
                      {formatDate(kudo.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
