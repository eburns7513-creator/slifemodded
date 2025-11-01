import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { TopBar } from "@/components/TopBar";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Book } from "@shared/schema";
import { useLocation } from "wouter";
import { RefreshCw } from "lucide-react";

interface BookAnalytics {
  bookId: string;
  bookTitle: string;
  reads: number;
  cartAdditions: number;
  purchases: number;
  revenue: number;
}

type SortField = 'bookTitle' | 'reads' | 'cartAdditions' | 'purchases' | 'revenue';
type SortDirection = 'asc' | 'desc';

export default function Analytics() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [startMonth, setStartMonth] = useState("2025-10");
  const [endMonth, setEndMonth] = useState(new Date().toISOString().slice(0, 7));
  const [sortField, setSortField] = useState<SortField>('bookTitle');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  useEffect(() => {
    if (!user) {
      setLocation("/login");
    }
  }, [user, setLocation]);

  const { data: analyticsData = [], isFetching, refetch } = useQuery<BookAnalytics[]>({
    queryKey: ["/api/analytics/books", startMonth, endMonth],
    queryFn: async () => {
      const res = await fetch(`/api/analytics/books?startMonth=${startMonth}&endMonth=${endMonth}`);
      if (!res.ok) throw new Error("Failed to fetch analytics");
      return res.json();
    },
    enabled: !!user && (user.isAdmin || user.userType !== "Reader"),
  });

  const handleRefresh = () => {
    refetch();
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortBooks = (books: BookAnalytics[]) => {
    return [...books].sort((a, b) => {
      const aValue = a[sortField];
      const bValue = b[sortField];
      
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc' 
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }
      
      return sortDirection === 'asc' 
        ? (aValue as number) - (bValue as number)
        : (bValue as number) - (aValue as number);
    });
  };

  if (!user) {
    return null;
  }

  if (!user.isAdmin && user.userType === "Reader") {
    return (
      <>
        <TopBar />
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="text-center p-8">
            <p className="text-muted-foreground mb-6">Access Denied</p>
            <Button onClick={() => setLocation("/")}>Go Home</Button>
          </div>
        </div>
      </>
    );
  }

  const totalReads = analyticsData.reduce((sum, book) => sum + book.reads, 0);
  const totalCartAdditions = analyticsData.reduce((sum, book) => sum + book.cartAdditions, 0);
  const totalPurchases = analyticsData.reduce((sum, book) => sum + book.purchases, 0);
  const totalRevenue = analyticsData.reduce((sum, book) => sum + book.revenue, 0);

  return (
    <div className="min-h-screen bg-white">
      <TopBar />
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-heading text-3xl" data-testid="text-analytics-title">Analytics Dashboard</h1>
          <div className="flex items-center gap-2">
            <Button 
              onClick={handleRefresh} 
              variant="outline"
              size="default"
              disabled={isFetching}
              data-testid="button-refresh-analytics"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button 
              variant="outline" 
              onClick={() => setLocation("/")}
              data-testid="button-back-home"
            >
              Back to Home
            </Button>
          </div>
        </div>

        <Card className="p-6 mb-6">
          <h2 className="font-heading text-xl mb-4">Date Range Filter</h2>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label htmlFor="start-month">Start Month</Label>
              <Input
                id="start-month"
                type="month"
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                min="2025-10"
                data-testid="input-start-month"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="end-month">End Month</Label>
              <Input
                id="end-month"
                type="month"
                value={endMonth}
                onChange={(e) => setEndMonth(e.target.value)}
                min="2025-10"
                data-testid="input-end-month"
              />
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="p-6">
            <div className="text-sm text-muted-foreground mb-1">Total Reads</div>
            <div className="text-3xl font-bold" data-testid="text-total-reads">{totalReads.toLocaleString()}</div>
          </Card>
          <Card className="p-6">
            <div className="text-sm text-muted-foreground mb-1">Total Cart Additions</div>
            <div className="text-3xl font-bold" data-testid="text-total-cart-additions">{totalCartAdditions.toLocaleString()}</div>
          </Card>
          <Card className="p-6">
            <div className="text-sm text-muted-foreground mb-1">Total Purchases</div>
            <div className="text-3xl font-bold" data-testid="text-total-purchases">{totalPurchases.toLocaleString()}</div>
          </Card>
          <Card className="p-6">
            <div className="text-sm text-muted-foreground mb-1">Total Revenue</div>
            <div className="text-3xl font-bold" data-testid="text-total-revenue">${totalRevenue.toFixed(2)}</div>
          </Card>
        </div>

        <Card className="p-6">
          <h2 className="font-heading text-xl mb-4">Book Analytics (Public Books Only)</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th 
                    className="text-left py-3 px-4 font-semibold cursor-pointer hover-elevate"
                    onClick={() => handleSort('bookTitle')}
                    data-testid="header-book-title"
                  >
                    Book Title {sortField === 'bookTitle' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                    onClick={() => handleSort('reads')}
                    data-testid="header-reads"
                  >
                    Reads {sortField === 'reads' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                    onClick={() => handleSort('cartAdditions')}
                    data-testid="header-cart-additions"
                  >
                    Cart Additions {sortField === 'cartAdditions' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                    onClick={() => handleSort('purchases')}
                    data-testid="header-purchases"
                  >
                    Purchases {sortField === 'purchases' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                  <th 
                    className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                    onClick={() => handleSort('revenue')}
                    data-testid="header-revenue"
                  >
                    Revenue {sortField === 'revenue' && (sortDirection === 'asc' ? '↑' : '↓')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {analyticsData.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-muted-foreground">
                      No analytics data available for the selected date range
                    </td>
                  </tr>
                ) : (
                  sortBooks(analyticsData).map((book) => (
                    <tr key={book.bookId} className="border-b hover-elevate" data-testid={`row-book-${book.bookId}`}>
                      <td className="py-3 px-4" data-testid={`text-book-title-${book.bookId}`}>{book.bookTitle}</td>
                      <td className="text-right py-3 px-4" data-testid={`text-reads-${book.bookId}`}>{book.reads.toLocaleString()}</td>
                      <td className="text-right py-3 px-4" data-testid={`text-cart-additions-${book.bookId}`}>{book.cartAdditions.toLocaleString()}</td>
                      <td className="text-right py-3 px-4" data-testid={`text-purchases-${book.bookId}`}>{book.purchases.toLocaleString()}</td>
                      <td className="text-right py-3 px-4" data-testid={`text-revenue-${book.bookId}`}>${book.revenue.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
