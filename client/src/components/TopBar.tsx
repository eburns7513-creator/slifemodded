import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Settings, User, Users, BookOpen, Search, ShoppingCart, Heart, Package, BarChart3, Check, Bell, FileText, Star, List, MessageSquare, CalendarDays, Clock, Video, CheckCircle, History, LayoutDashboard, LogOut } from "lucide-react";
import { FamilyMessenger } from "./FamilyMessenger";
import { KudosGiver } from "./KudosGiver";
import { ReceivedKudos } from "./ReceivedKudos";
import { Input } from "@/components/ui/input";
import { Book, ScheduledMeeting } from "@shared/schema";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { UserProfileModal } from "./UserProfileModal";
import { VirtualPetViewer } from "./VirtualPetViewer";
import { VirtualBookshelf } from "./VirtualBookshelf";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

const BOOK_CATEGORIES = [
  "Children's Books (Non-Readers Ages 1-5)",
  "Children's Books (Kindergarten)",
  "Children's Books (1st Grade)",
  "Children's Books (2nd Grade)",
  "Children's Books (3rd-5th Grades)",
  "Children's Books (Middle School)",
  "Faith Based Books",
];

export function TopBar() {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMessengerOpen, setIsMessengerOpen] = useState(false);
  const [isKudosGiverOpen, setIsKudosGiverOpen] = useState(false);
  const [isReceivedKudosOpen, setIsReceivedKudosOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isVirtualPetOpen, setIsVirtualPetOpen] = useState(false);
  const [isBookshelfOpen, setIsBookshelfOpen] = useState(false);
  const [calendarView, setCalendarView] = useState<"day" | "week" | "month">("day");
  const [showProgress, setShowProgress] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [viewDate, setViewDate] = useState<Date>(new Date());

  useEffect(() => {
    if (selectedDate) {
      setViewDate(selectedDate);
    }
  }, [selectedDate]);

  const handlePrev = () => {
    const newDate = new Date(viewDate);
    if (calendarView === "week") {
      newDate.setDate(newDate.getDate() - 7);
    } else if (calendarView === "month") {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setDate(newDate.getDate() - 1);
    }
    setViewDate(newDate);
    setSelectedDate(newDate);
  };

  const handleNext = () => {
    const newDate = new Date(viewDate);
    if (calendarView === "week") {
      newDate.setDate(newDate.getDate() + 7);
    } else if (calendarView === "month") {
      newDate.setMonth(newDate.getMonth() + 1);
    } else {
      newDate.setDate(newDate.getDate() + 1);
    }
    setViewDate(newDate);
    setSelectedDate(newDate);
  };
  const [selectedCategories, setSelectedCategories] = useState<string[]>(BOOK_CATEGORIES);
  const [preferredLanguageOnly, setPreferredLanguageOnly] = useState(false);
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Book[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const { data: displayPreferences } = useQuery<{ visibleCategories: string[] | null; preferredLanguageOnly: boolean | null; lockedByParent: boolean }>({
    queryKey: ["/api/user/display-preferences"],
    enabled: !!user,
  });

  const { data: cartItems = [] } = useQuery<any[]>({
    queryKey: ["/api/cart"],
    enabled: !!user,
  });

  const { data: unreadNotifications } = useQuery<{ count: number }>({
    queryKey: ["/api/notifications/unread-count"],
    enabled: !!user,
    refetchInterval: 5000,
  });

  const { data: unreadMessages } = useQuery<{ count: number }>({
    queryKey: ["/api/messages/unread-count"],
    enabled: !!user,
    refetchInterval: 5000,
  });

  const { data: userPoints } = useQuery<{ totalPoints: number }>({
    queryKey: ["/api/user/points"],
    enabled: !!user && !!user.parentUserId,
  });

  const { data: unreadKudos } = useQuery<{ count: number }>({
    queryKey: ["/api/kudos/unread-count"],
    enabled: !!user && !!user?.parentUserId,
    refetchInterval: 5000,
  });

  const { data: scheduledMeetings = [] } = useQuery<ScheduledMeeting[]>({
    queryKey: ["/api/meetings/scheduled"],
    enabled: !!user,
  });

  const { data: readingAnalysis = [] } = useQuery<any[]>({
    queryKey: ["/api/reading-analysis"],
    enabled: !!user && showProgress,
  });

  useEffect(() => {
    if (displayPreferences?.visibleCategories) {
      setSelectedCategories(displayPreferences.visibleCategories);
    }
    if (displayPreferences?.preferredLanguageOnly !== undefined && displayPreferences?.preferredLanguageOnly !== null) {
      setPreferredLanguageOnly(displayPreferences.preferredLanguageOnly);
    }
  }, [displayPreferences]);

  const savePreferencesMutation = useMutation({
    mutationFn: async (data: { visibleCategories: string[]; preferredLanguageOnly: boolean }) => {
      if (data.visibleCategories.length === 0) {
        throw new Error("At least one category must be selected");
      }
      return apiRequest("POST", "/api/user/display-preferences", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/display-preferences"] });
      queryClient.invalidateQueries({ queryKey: ["/api/books"] });
      toast({ title: "Settings saved", description: "Your display preferences have been updated." });
      setIsSettingsOpen(false);
    },
    onError: (error: Error) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to save settings.", 
        variant: "destructive" 
      });
    },
  });

  const handleSaveSettings = () => {
    if (selectedCategories.length === 0) {
      toast({ 
        title: "Validation Error", 
        description: "Please select at least one category.", 
        variant: "destructive" 
      });
      return;
    }
    savePreferencesMutation.mutate({ visibleCategories: selectedCategories, preferredLanguageOnly });
  };

  const handleCategoryToggle = (category: string) => {
    setSelectedCategories(prev => 
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const handleLogout = async () => {
    await logout();
    setLocation("/");
  };

  // Handle search with debouncing
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    
    if (!query.trim()) {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }
    
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/books?includePublic=true&search=${encodeURIComponent(query)}`);
        let books = await res.json();
        
        // Filter by preferred language if setting is enabled
        if (displayPreferences?.preferredLanguageOnly && user?.preferredLanguage) {
          books = books.filter((book: Book) => book.bookLanguage === user.preferredLanguage);
        }
        
        setSearchResults(books);
        setShowSearchResults(true);
      } catch (error) {
        console.error("Search failed:", error);
      }
    }, 300);
  };

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    };
    
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleBookClick = (bookId: string) => {
    setShowSearchResults(false);
    setSearchQuery("");
    setLocation(`/?book=${bookId}`);
  };

  return (
    <>
      <header className="border-b bg-background">
        <div className="flex items-center justify-between h-14 px-4 gap-4">
          <h1 className="font-heading text-xl font-bold" data-testid="text-storylife-logo" onClick={() => setLocation("/")} style={{ cursor: 'pointer' }}>
            Storylife
          </h1>

          {/* Global Search */}
          <div ref={searchContainerRef} className="relative flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search books by title or tags..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => searchQuery && setShowSearchResults(true)}
                className="pl-9"
                data-testid="input-global-search"
              />
            </div>
            
            {/* Search Results Dropdown */}
            {showSearchResults && searchResults.length > 0 && (
              <div className="absolute top-full mt-2 w-full bg-card border rounded-lg shadow-lg max-h-96 overflow-y-auto z-50">
                {searchResults.map((book) => (
                  <button
                    key={book.id}
                    onClick={() => handleBookClick(book.id)}
                    className="w-full text-left px-4 py-3 hover-elevate active-elevate-2 border-b last:border-b-0 flex items-start gap-3"
                    data-testid={`search-result-${book.id}`}
                  >
                    {book.coverImages && book.coverImages.length > 0 && (
                      <img
                        src={book.coverImages[0].url}
                        alt={book.title}
                        className="w-12 h-16 object-cover rounded"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium truncate">{book.title}</h3>
                      {book.tags && book.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {book.tags.slice(0, 3).map((tag, idx) => (
                            <span key={idx} className="text-xs bg-muted px-2 py-0.5 rounded">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
            
            {showSearchResults && searchQuery && searchResults.length === 0 && (
              <div className="absolute top-full mt-2 w-full bg-card border rounded-lg shadow-lg p-4 z-50">
                <p className="text-sm text-muted-foreground text-center">No books found</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                {userPoints && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setLocation("/rewards")}
                    className="flex items-center gap-1"
                    data-testid="button-rewards-store"
                  >
                    <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" data-testid="icon-points" />
                    <span className="text-sm font-semibold" data-testid="text-points-count">{userPoints.totalPoints}</span>
                  </Button>
                )}

                {user?.userType === "Family/Team Account" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsKudosGiverOpen(true)}
                    data-testid="button-give-kudos"
                    className="relative"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" style={{ width: '24px', height: '24px' }}>
                      <circle cx="12" cy="12" r="10" />
                      <text x="12" y="12" fontSize="11" fontWeight="bold" textAnchor="middle" dominantBaseline="central" fill="currentColor">K</text>
                    </svg>
                  </Button>
                )}

                {!!user?.parentUserId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsReceivedKudosOpen(true)}
                    data-testid="button-view-kudos"
                    className="relative"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" style={{ width: '24px', height: '24px' }}>
                      <circle cx="12" cy="12" r="10" />
                      <text x="12" y="12" fontSize="11" fontWeight="bold" textAnchor="middle" dominantBaseline="central" fill="currentColor">K</text>
                    </svg>
                    {unreadKudos && unreadKudos.count > 0 && (
                      <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground rounded-full w-5 h-5 text-xs flex items-center justify-center leading-none" data-testid="badge-new-kudos">
                        {unreadKudos.count}
                      </span>
                    )}
                  </Button>
                )}

                {user?.messagingEnabled !== false && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsMessengerOpen(true)}
                    data-testid="button-family-messenger"
                    className="relative"
                  >
                    <MessageSquare className="text-muted-foreground" style={{ width: '24px', height: '24px' }} />
                    {unreadMessages && unreadMessages.count > 0 && (
                      <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground rounded-full w-5 h-5 text-xs flex items-center justify-center leading-none">
                        {unreadMessages.count}
                      </span>
                    )}
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setLocation("/notifications")}
                  data-testid="button-view-notifications"
                  className="relative"
                >
                  <Bell className="text-muted-foreground" style={{ width: '24px', height: '24px' }} />
                  {unreadNotifications && unreadNotifications.count > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground rounded-full w-5 h-5 text-xs flex items-center justify-center leading-none">
                      {unreadNotifications.count}
                    </span>
                  )}
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setLocation("/cart")}
                  data-testid="button-view-cart"
                  className="relative"
                >
                  <ShoppingCart className="text-muted-foreground" style={{ width: '24px', height: '24px' }} />
                  {cartItems.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground rounded-full w-5 h-5 text-xs flex items-center justify-center leading-none">
                      {cartItems.length}
                    </span>
                  )}
                </Button>

                {(user.isAdmin || user.bookCreatorEnabled) && (
                  <Button
                    onClick={() => setLocation("/manage")}
                    data-testid="button-open-book-creator"
                    className="flex items-center gap-2"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span className="text-sm font-medium">Book Creator</span>
                  </Button>
                )}

                {user?.parentUserId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsVirtualPetOpen(true)}
                    data-testid="button-virtual-pet"
                    title={user?.selectedPetId ? "Virtual Pet" : "Adopt a Pet"}
                    className="relative group"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={cn("text-muted-foreground transition-colors", !user?.selectedPetId && "text-primary animate-pulse")} style={{ width: '24px', height: '24px' }}>
                      <circle cx="12" cy="9" r="6" />
                      <ellipse cx="12" cy="20" rx="8" ry="4" />
                      <circle cx="10" cy="8" r="1" fill="currentColor" />
                      <circle cx="14" cy="8" r="1" fill="currentColor" />
                      <path d="M10 11 C10 12, 14 12, 14 11" />
                      <path d="M6 5 L4 2" />
                      <path d="M18 5 L20 2" />
                    </svg>
                    {!user?.selectedPetId && (
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                      </span>
                    )}
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsBookshelfOpen(true)}
                  data-testid="button-bookshelf"
                  title="My Bookshelf"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground" style={{ width: '24px', height: '24px' }}>
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                    <path d="M8 7h6" />
                    <path d="M8 11h8" />
                  </svg>
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsSettingsOpen(true)}
                  data-testid="button-display-settings"
                >
                  <Settings className="text-muted-foreground" style={{ width: '24px', height: '24px' }} />
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsCalendarOpen(true)}
                  data-testid="button-reading-calendar"
                  className="hidden md:flex"
                >
                  <CalendarDays className="text-muted-foreground" style={{ width: '24px', height: '24px' }} />
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid="button-user-menu">
                      <User className="text-muted-foreground" style={{ width: '24px', height: '24px' }} />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem
                      onClick={() => setIsProfileModalOpen(true)}
                      data-testid="menu-item-profile"
                    >
                      <User className="w-4 h-4 mr-2" />
                      Profile
                    </DropdownMenuItem>
                    <DropdownMenuItem className="cursor-pointer" onClick={() => setIsCalendarOpen(true)} data-testid="menu-item-calendar">
                      <CalendarDays className="mr-2 h-4 w-4" />
                      Reading Calendar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setLocation("/favorites")}
                      data-testid="menu-item-favorites"
                    >
                      <Heart className="w-4 h-4 mr-2" />
                      Favorites
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setLocation("/orders")}
                      data-testid="menu-item-orders"
                    >
                      <Package className="w-4 h-4 mr-2" />
                      My Orders
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setLocation("/reading-lists")}
                      data-testid="menu-item-reading-lists"
                    >
                      <List className="w-4 h-4 mr-2" />
                      Reading Lists
                    </DropdownMenuItem>
                    {(user.isAdmin || user.bookCreatorEnabled) && (
                      <DropdownMenuItem
                        onClick={() => setLocation("/analytics")}
                        data-testid="menu-item-analytics"
                      >
                        <BarChart3 className="w-4 h-4 mr-2" />
                        Analytics
                      </DropdownMenuItem>
                    )}
                    {user.email === "jburnsep@gmail.com" && (
                      <>
                        <DropdownMenuItem
                          onClick={() => setLocation("/admin-analytics")}
                          data-testid="menu-item-admin-analytics"
                        >
                          <BarChart3 className="w-4 h-4 mr-2" />
                          Admin Analytics
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setLocation("/manage?view=reports")}
                          data-testid="menu-item-report-builder"
                        >
                          <FileText className="w-4 h-4 mr-2" />
                          Report Builder
                        </DropdownMenuItem>
                      </>
                    )}
                    {user.isAdmin && (
                      <DropdownMenuItem
                        onClick={() => setLocation("/book-approval")}
                        data-testid="menu-item-book-approval"
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Book Approval
                      </DropdownMenuItem>
                    )}
                    {user.userType === "Family/Team Account" && (
                      <DropdownMenuItem
                        onClick={() => setLocation("/family")}
                        data-testid="menu-item-family-management"
                      >
                        <Users className="w-4 h-4 mr-2" />
                        Family Management
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} data-testid="menu-item-logout">
                      Logout
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => setLocation("/login")}
                  data-testid="button-login"
                >
                  Login
                </Button>
                <Button
                  onClick={() => setLocation("/register")}
                  data-testid="button-signup"
                >
                  Sign Up
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {user && (
        <UserProfileModal
          open={isProfileModalOpen}
          onOpenChange={setIsProfileModalOpen}
        />
      )}

      <VirtualPetViewer
        open={isVirtualPetOpen}
        onOpenChange={setIsVirtualPetOpen}
      />

      <VirtualBookshelf
        open={isBookshelfOpen}
        onOpenChange={setIsBookshelfOpen}
      />

      <Dialog open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader className="flex flex-row items-center justify-between space-y-0">
            <DialogTitle className="font-heading text-2xl flex items-center gap-2">
              <CalendarDays className="w-6 h-6 text-primary" />
              Reading Calendar
            </DialogTitle>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 mr-2">
                <Switch 
                  id="show-progress" 
                  checked={showProgress} 
                  onCheckedChange={setShowProgress} 
                  className="scale-75"
                />
                <Label htmlFor="show-progress" className="text-xs cursor-pointer">Show Progress</Label>
              </div>
              <div className="flex bg-muted rounded-lg p-1">
                <Button
                  variant={calendarView === "day" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setCalendarView("day")}
                  className="h-8 text-xs"
                >
                  Day
                </Button>
                <Button
                  variant={calendarView === "week" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setCalendarView("week")}
                  className="h-8 text-xs"
                >
                  Week
                </Button>
                <Button
                  variant={calendarView === "month" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setCalendarView("month")}
                  className="h-8 text-xs"
                >
                  Month
                </Button>
              </div>
            </div>
          </DialogHeader>
          <div className="flex flex-col gap-6 py-4">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="shrink-0">
                <CalendarComponent
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  month={viewDate}
                  onMonthChange={setViewDate}
                  className="rounded-md border shadow-sm"
                />
              </div>
              <div className="flex-1 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    {calendarView === "day" ? (
                      selectedDate ? format(selectedDate, "PPP") : "Select a date"
                    ) : calendarView === "week" ? (
                      `Week of ${format(new Date(viewDate).setDate(viewDate.getDate() - viewDate.getDay()), "MMM d")}`
                    ) : (
                      format(viewDate, "MMMM yyyy")
                    )}
                  </h3>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handlePrev}>
                      <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4"><path d="M8.84182 3.13514C9.04327 3.32401 9.05348 3.64042 8.86462 3.84188L5.43521 7.49991L8.86462 11.1579C9.05348 11.3594 9.04327 11.6758 8.84182 11.8647C8.64036 12.0535 8.32394 12.0433 8.13508 11.8419L4.38508 7.84188C4.20477 7.64955 4.20477 7.35027 4.38508 7.15794L8.13508 3.15794C8.32394 2.95648 8.64036 2.94627 8.84182 3.13514Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path></svg>
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNext}>
                      <svg width="15" height="15" viewBox="0 0 15 15" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-4 w-4"><path d="M6.15833 3.13514C5.95687 3.32401 5.94667 3.64042 6.13553 3.84188L9.56494 7.49991L6.13553 11.1579C5.94667 11.3594 5.95687 11.6758 6.15833 11.8647C6.35979 12.0535 6.67621 12.0433 6.86507 11.8419L10.6151 7.84188C10.7954 7.64955 10.7954 7.35027 10.6151 7.15794L6.86507 3.15794C6.67621 2.95648 6.35979 2.94627 6.15833 3.13514Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path></svg>
                    </Button>
                  </div>
                </div>
                
                {calendarView === "day" ? (
                  <ScrollArea className="h-[350px] pr-4">
                    <div className="space-y-3">
                      {showProgress ? (
                        readingAnalysis
                          .filter(a => selectedDate && format(new Date(a.timestamp), 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd'))
                          .map((analysis, idx) => (
                            <div key={idx} className="p-3 border rounded-xl bg-green-50/30 hover:bg-green-50/50 transition-colors border-green-100">
                              <div className="flex justify-between items-start mb-2">
                                <span className="font-medium text-green-900">Completed Reading Session</span>
                                <span className="text-xs bg-green-600 text-white px-2 py-0.5 rounded-full">
                                  {format(new Date(analysis.timestamp), "h:mm a")}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2 mt-2">
                                <div className="text-[10px] text-green-700">
                                  <span className="font-semibold">Accuracy:</span> {analysis.accuracy}%
                                </div>
                                <div className="text-[10px] text-green-700">
                                  <span className="font-semibold">WPM:</span> {analysis.wpm}
                                </div>
                              </div>
                            </div>
                          ))
                      ) : (
                        scheduledMeetings
                          .filter(m => selectedDate && format(new Date(m.startTime), 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd'))
                          .map((meeting) => (
                            <div key={meeting.id} className="p-3 border rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors">
                              <div className="flex justify-between items-start mb-2">
                                <span className="font-medium">{meeting.title}</span>
                                <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                                  {format(new Date(meeting.startTime), "h:mm a")}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Video className="w-3 h-3" />
                                <span>Video Reading Session</span>
                              </div>
                            </div>
                          ))
                      )}
                      {((!showProgress && scheduledMeetings.filter(m => selectedDate && format(new Date(m.startTime), 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd')).length === 0) || 
                        (showProgress && readingAnalysis.filter(a => selectedDate && format(new Date(a.timestamp), 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd')).length === 0)) && (
                        <div className="text-center py-12 text-muted-foreground">
                          <CalendarDays className="w-12 h-12 mx-auto mb-4 opacity-20" />
                          <p>{showProgress ? "No reading progress recorded for this day" : "No reading sessions scheduled for this day"}</p>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                ) : calendarView === "week" ? (
                  <div className="grid grid-cols-7 gap-2">
                    {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                      <div key={day} className="text-center text-[10px] font-bold text-muted-foreground uppercase">{day}</div>
                    ))}
                    {Array.from({ length: 7 }).map((_, i) => {
                      const date = new Date(viewDate);
                      const day = new Date(date.setDate(date.getDate() - date.getDay() + i));
                      const dayStr = format(day, 'yyyy-MM-dd');
                      const dayMeetings = scheduledMeetings.filter(m => format(new Date(m.startTime), 'yyyy-MM-dd') === dayStr);
                      const dayProgress = readingAnalysis.filter(a => format(new Date(a.timestamp), 'yyyy-MM-dd') === dayStr);
                      const uniqueBooksRead = new Set(dayProgress.map(a => a.bookId)).size;
                      const isToday = dayStr === format(new Date(), 'yyyy-MM-dd');
                      const isSelected = selectedDate && dayStr === format(selectedDate, 'yyyy-MM-dd');
                      
                      return (
                        <button
                          key={i}
                          onClick={() => setSelectedDate(day)}
                          className={cn(
                            "aspect-square rounded-lg border p-1 flex flex-col items-center justify-start gap-1 transition-all hover:bg-muted/50",
                            isToday && "border-primary bg-primary/5",
                            isSelected && "ring-2 ring-primary bg-primary/10"
                          )}
                        >
                          <span className={cn("text-xs font-medium", isToday && "text-primary font-bold")}>{format(day, "d")}</span>
                          {showProgress && uniqueBooksRead > 0 ? (
                            <div className="text-[10px] font-bold text-green-600 bg-green-50 rounded-full w-5 h-5 flex items-center justify-center border border-green-200">
                              {uniqueBooksRead}
                            </div>
                          ) : (
                            <div className="flex flex-wrap justify-center gap-0.5">
                              {dayMeetings.slice(0, 3).map(m => (
                                <div key={m.id} className="w-1.5 h-1.5 rounded-full bg-primary" />
                              ))}
                              {dayMeetings.length > 3 && <div className="text-[8px] leading-none">+</div>}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-7 gap-1">
                    {["S", "M", "T", "W", "T", "F", "S"].map((day, i) => (
                      <div key={i} className="text-center text-[10px] font-bold text-muted-foreground uppercase py-1">{day}</div>
                    ))}
                    {Array.from({ length: 42 }).map((_, i) => {
                      const baseDate = viewDate;
                      const firstDayOfMonth = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
                      const startOffset = firstDayOfMonth.getDay();
                      const day = new Date(baseDate.getFullYear(), baseDate.getMonth(), i + 1 - startOffset);
                      const dayStr = format(day, 'yyyy-MM-dd');
                      
                      const dayMeetings = scheduledMeetings.filter(m => format(new Date(m.startTime), 'yyyy-MM-dd') === dayStr);
                      const dayProgress = readingAnalysis.filter(a => format(new Date(a.timestamp), 'yyyy-MM-dd') === dayStr);
                      const uniqueBooksRead = new Set(dayProgress.map(a => a.bookId)).size;
                      const isCurrentMonth = day.getMonth() === baseDate.getMonth();
                      const isToday = dayStr === format(new Date(), 'yyyy-MM-dd');
                      const isSelected = selectedDate && dayStr === format(selectedDate, 'yyyy-MM-dd');
                      
                      return (
                        <button
                          key={i}
                          onClick={() => setSelectedDate(day)}
                          className={cn(
                            "aspect-square rounded-md border p-0.5 flex flex-col items-center justify-start transition-all hover:bg-muted/50",
                            !isCurrentMonth && "opacity-20",
                            isToday && "border-primary bg-primary/5",
                            isSelected && "ring-2 ring-primary bg-primary/10"
                          )}
                        >
                          <span className={cn("text-[10px] font-medium", isToday && "text-primary font-bold")}>{format(day, "d")}</span>
                          {showProgress && uniqueBooksRead > 0 ? (
                            <div className="mt-auto mb-0.5 text-[9px] font-bold text-green-600 bg-green-50 rounded px-1 border border-green-200">
                              {uniqueBooksRead}
                            </div>
                          ) : dayMeetings.length > 0 && (
                            <div className="mt-auto mb-0.5 flex gap-0.5">
                              <div className="w-1 h-1 rounded-full bg-primary" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <Button className="w-full mt-2" onClick={() => {
                  setIsCalendarOpen(false);
                  setLocation("/");
                  toast({
                    title: "Schedule a Session",
                    description: "Select a book from the library to schedule a new reading session.",
                    variant: "default",
                    className: "bg-yellow-400 text-black border-yellow-500",
                    duration: Infinity,
                  });
                  localStorage.setItem("pending_schedule_session", "true");
                }}>
                  Schedule New Session
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent data-testid="modal-display-settings">
          <DialogHeader>
            <DialogTitle>Display Settings</DialogTitle>
            <DialogDescription>
              {displayPreferences?.lockedByParent
                ? "Your display preferences are controlled by your parent account"
                : user?.userType === "Family/Team Account"
                ? "Manage your display settings or child account settings"
                : "Select which categories to display on the home page"}
            </DialogDescription>
          </DialogHeader>

          {displayPreferences?.lockedByParent ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Your parent account manages which categories you can view. Contact your parent account administrator to request changes.
              </p>
              <div className="space-y-2">
                <p className="text-sm font-medium">Current visible categories:</p>
                <div className="flex flex-wrap gap-2">
                  {selectedCategories.map((category) => (
                    <span key={category} className="px-2 py-1 bg-muted rounded text-sm">
                      {category}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : user?.userType === "Family/Team Account" ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                As a Family/Team account, you can manage child account display settings from the Family Management page.
              </p>
              <Button
                onClick={() => {
                  setIsSettingsOpen(false);
                  setLocation("/family");
                }}
                data-testid="button-family-management"
                className="w-full"
              >
                Go to Family Management
              </Button>
              <div className="border-t pt-4">
                <p className="text-sm font-medium mb-3">Your Personal Display Settings</p>
                <div className="space-y-3">
                  {BOOK_CATEGORIES.map((category) => (
                    <div key={category} className="flex items-center space-x-2">
                      <Checkbox
                        id={category}
                        checked={selectedCategories.includes(category)}
                        onCheckedChange={() => handleCategoryToggle(category)}
                        data-testid={`checkbox-category-${category}`}
                      />
                      <Label htmlFor={category} className="text-sm cursor-pointer">
                        {category}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {BOOK_CATEGORIES.map((category) => (
                <div key={category} className="flex items-center space-x-2">
                  <Checkbox
                    id={category}
                    checked={selectedCategories.includes(category)}
                    onCheckedChange={() => handleCategoryToggle(category)}
                    data-testid={`checkbox-category-${category}`}
                  />
                  <Label htmlFor={category} className="text-sm cursor-pointer">
                    {category}
                  </Label>
                </div>
              ))}
              
              <div className="border-t pt-4 mt-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="preferred-language-only" className="font-medium">
                      Preferred Language Only
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Only show books in your preferred language
                    </p>
                  </div>
                  <Switch
                    id="preferred-language-only"
                    checked={preferredLanguageOnly}
                    onCheckedChange={setPreferredLanguageOnly}
                    data-testid="switch-preferred-language-only"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => setIsSettingsOpen(false)}
              data-testid="button-cancel-settings"
            >
              {displayPreferences?.lockedByParent ? "Close" : "Cancel"}
            </Button>
            {!displayPreferences?.lockedByParent && (
              <Button
                onClick={handleSaveSettings}
                disabled={savePreferencesMutation.isPending}
                data-testid="button-save-settings"
              >
                {savePreferencesMutation.isPending ? "Saving..." : "Save"}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <FamilyMessenger isOpen={isMessengerOpen} onOpenChange={setIsMessengerOpen} />
      <KudosGiver isOpen={isKudosGiverOpen} onOpenChange={setIsKudosGiverOpen} />
      <ReceivedKudos isOpen={isReceivedKudosOpen} onOpenChange={setIsReceivedKudosOpen} />
    </>
  );
}
