import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface Kudo {
  id: string;
  itemName: string;
  imageUrl: string;
  createdAt: string;
}

interface GroupedKudo {
  itemName: string;
  imageUrl: string;
  count: number;
  mostRecentDate: string;
}

interface ReceivedKudosProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReceivedKudos({ isOpen, onOpenChange }: ReceivedKudosProps) {
  const { data: receivedKudos = [] } = useQuery<Kudo[]>({
    queryKey: ["/api/kudos/received"],
    enabled: isOpen,
    refetchInterval: 3000,
    staleTime: 0,
    gcTime: 0,
  });

  const markViewedMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/kudos/mark-viewed", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kudos/unread-count"] });
    },
  });

  useEffect(() => {
    if (isOpen && receivedKudos.length > 0) {
      markViewedMutation.mutate();
    }
  }, [isOpen, receivedKudos.length]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Group kudos by itemName and count occurrences
  const groupedKudos: GroupedKudo[] = Object.values(
    receivedKudos.reduce((acc, kudo) => {
      if (!acc[kudo.itemName]) {
        acc[kudo.itemName] = {
          itemName: kudo.itemName,
          imageUrl: kudo.imageUrl,
          count: 0,
          mostRecentDate: kudo.createdAt,
        };
      }
      acc[kudo.itemName].count += 1;
      // Keep track of the most recent date
      if (new Date(kudo.createdAt) > new Date(acc[kudo.itemName].mostRecentDate)) {
        acc[kudo.itemName].mostRecentDate = kudo.createdAt;
      }
      return acc;
    }, {} as Record<string, GroupedKudo>)
  ).sort((a, b) => new Date(b.mostRecentDate).getTime() - new Date(a.mostRecentDate).getTime());

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Your Kudos</DialogTitle>
          <DialogDescription>
            Recognition you've received from your parent
          </DialogDescription>
        </DialogHeader>

        {groupedKudos.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">
              No kudos yet. Keep up the great work!
            </p>
          </div>
        ) : (
          <ScrollArea className="h-64">
            <div className="space-y-3 pr-4">
              {groupedKudos.map((kudo, index) => (
                <div
                  key={`${kudo.itemName}-${index}`}
                  className="flex items-center gap-3 p-3 border rounded-lg"
                  data-testid={`kudo-received-group-${kudo.itemName}`}
                >
                  <div className="relative flex-shrink-0">
                    <div className="w-12 h-12 rounded bg-muted overflow-hidden">
                      <img
                        src={kudo.imageUrl}
                        alt={kudo.itemName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {kudo.count > 1 && (
                      <Badge 
                        className="absolute -top-2 -right-2 bg-primary text-primary-foreground text-xs font-bold"
                        data-testid={`badge-kudo-count-${kudo.itemName}`}
                      >
                        {kudo.count}
                      </Badge>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm" data-testid={`text-kudo-name-${kudo.itemName}`}>
                      {kudo.itemName}
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid={`text-kudo-date-${kudo.itemName}`}>
                      {formatDate(kudo.mostRecentDate)}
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
