import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { TopBar } from "@/components/TopBar";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { RefreshCw, ChevronDown, ChevronRight } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BookAnalytics {
  bookId: string;
  bookTitle: string;
  reads: number;
  cartAdditions: number;
  purchases: number;
  revenue: number;
}

interface CategoryAnalytics {
  category: string;
  reads: number;
  cartAdditions: number;
  purchases: number;
  revenue: number;
  books: BookAnalytics[];
}

interface UsageAnalytics {
  integration: string;
  apiCalls: number;
  requestSize: number;
  responseSize: number;
  totalSize: number;
}

interface BookStats {
  category: string;
  totalBooks: number;
  publicBooks: number;
  nonPublicBooks: number;
  pendingApproval: number;
  rejected: number;
  freePublicBooks: number;
  pricedPublicBooks: number;
}

interface BookReportResponse {
  totals: {
    totalBooks: number;
    publicBooks: number;
    nonPublicBooks: number;
    pendingApproval: number;
    rejected: number;
    freePublicBooks: number;
    pricedPublicBooks: number;
  };
  byCategory: BookStats[];
}

type SortField = 'bookTitle' | 'reads' | 'cartAdditions' | 'purchases' | 'revenue';
type BookStatsSortField = 'category' | 'totalBooks' | 'publicBooks' | 'nonPublicBooks' | 'pendingApproval' | 'rejected' | 'freePublicBooks' | 'pricedPublicBooks';
type UsageSortField = 'integration' | 'apiCalls' | 'requestSize' | 'responseSize' | 'totalSize';
type SortDirection = 'asc' | 'desc';

export default function AdminAnalytics() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [startMonth, setStartMonth] = useState("2025-10");
  const [endMonth, setEndMonth] = useState(new Date().toISOString().slice(0, 7));
  const [reportType, setReportType] = useState<"revenue" | "usage" | "books">("revenue");
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>('bookTitle');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [bookStatsSortField, setBookStatsSortField] = useState<BookStatsSortField>('category');
  const [bookStatsSortDirection, setBookStatsSortDirection] = useState<SortDirection>('asc');
  const [usageSortField, setUsageSortField] = useState<UsageSortField>('integration');
  const [usageSortDirection, setUsageSortDirection] = useState<SortDirection>('asc');

  // Check if user is the specific admin
  const isSpecificAdmin = user?.email === "jburnsep@gmail.com";

  if (!user) {
    setLocation("/login");
    return null;
  }

  if (!isSpecificAdmin) {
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

  const { data: revenueData = [], isFetching: isFetchingRevenue, refetch: refetchRevenue } = useQuery<CategoryAnalytics[]>({
    queryKey: ["/api/admin/analytics/revenue", startMonth, endMonth],
    queryFn: async () => {
      const res = await fetch(`/api/admin/analytics/revenue?startMonth=${startMonth}&endMonth=${endMonth}`);
      if (!res.ok) throw new Error("Failed to fetch revenue analytics");
      return res.json();
    },
    enabled: reportType === "revenue" && isSpecificAdmin,
  });

  const { data: usageData = [], isFetching: isFetchingUsage, refetch: refetchUsage } = useQuery<UsageAnalytics[]>({
    queryKey: ["/api/admin/analytics/usage", startMonth, endMonth],
    queryFn: async () => {
      const res = await fetch(`/api/admin/analytics/usage?startMonth=${startMonth}&endMonth=${endMonth}`);
      if (!res.ok) throw new Error("Failed to fetch usage analytics");
      return res.json();
    },
    enabled: reportType === "usage" && isSpecificAdmin,
  });

  const { data: bookReportData, isFetching: isFetchingBooks, refetch: refetchBooks } = useQuery<BookReportResponse>({
    queryKey: ["/api/admin/analytics/books"],
    queryFn: async () => {
      const res = await fetch(`/api/admin/analytics/books`);
      if (!res.ok) throw new Error("Failed to fetch book analytics");
      return res.json();
    },
    enabled: reportType === "books" && isSpecificAdmin,
  });

  const handleRefresh = () => {
    if (reportType === "revenue") {
      refetchRevenue();
    } else if (reportType === "usage") {
      refetchUsage();
    } else {
      refetchBooks();
    }
  };

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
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

  const handleBookStatsSort = (field: BookStatsSortField) => {
    if (bookStatsSortField === field) {
      setBookStatsSortDirection(bookStatsSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setBookStatsSortField(field);
      setBookStatsSortDirection('asc');
    }
  };

  const sortBookStats = (stats: BookStats[]) => {
    return [...stats].sort((a, b) => {
      const aValue = a[bookStatsSortField];
      const bValue = b[bookStatsSortField];
      
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return bookStatsSortDirection === 'asc' 
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }
      
      return bookStatsSortDirection === 'asc' 
        ? (aValue as number) - (bValue as number)
        : (bValue as number) - (aValue as number);
    });
  };

  const handleUsageSort = (field: UsageSortField) => {
    if (usageSortField === field) {
      setUsageSortDirection(usageSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setUsageSortField(field);
      setUsageSortDirection('asc');
    }
  };

  const sortUsageData = (data: UsageAnalytics[]) => {
    return [...data].sort((a, b) => {
      const aValue = a[usageSortField];
      const bValue = b[usageSortField];
      
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return usageSortDirection === 'asc' 
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }
      
      return usageSortDirection === 'asc' 
        ? (aValue as number) - (bValue as number)
        : (bValue as number) - (aValue as number);
    });
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
  };

  const totalRevenue = revenueData.reduce((sum, cat) => sum + cat.revenue, 0);
  const totalReads = revenueData.reduce((sum, cat) => sum + cat.reads, 0);
  const totalCartAdditions = revenueData.reduce((sum, cat) => sum + cat.cartAdditions, 0);
  const totalPurchases = revenueData.reduce((sum, cat) => sum + cat.purchases, 0);

  const totalApiCalls = usageData.reduce((sum, item) => sum + item.apiCalls, 0);
  const totalDataSize = usageData.reduce((sum, item) => sum + item.totalSize, 0);

  const bookData = bookReportData?.byCategory || [];
  const totalBooksCount = bookReportData?.totals.totalBooks || 0;
  const totalPublicBooksCount = bookReportData?.totals.publicBooks || 0;
  const totalNonPublicBooksCount = bookReportData?.totals.nonPublicBooks || 0;
  const totalPendingApprovalCount = bookReportData?.totals.pendingApproval || 0;
  const totalRejectedCount = bookReportData?.totals.rejected || 0;
  const totalFreePublicBooksCount = bookReportData?.totals.freePublicBooks || 0;
  const totalPricedPublicBooksCount = bookReportData?.totals.pricedPublicBooks || 0;

  return (
    <div className="min-h-screen bg-white">
      <TopBar />
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-heading text-3xl" data-testid="text-admin-analytics-title">Admin Analytics Dashboard</h1>
          <div className="flex items-center gap-2">
            <Button 
              onClick={handleRefresh} 
              variant="outline"
              size="default"
              disabled={isFetchingRevenue || isFetchingUsage || isFetchingBooks}
              data-testid="button-refresh-analytics"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${(isFetchingRevenue || isFetchingUsage || isFetchingBooks) ? 'animate-spin' : ''}`} />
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
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label htmlFor="report-type">Report Type</Label>
              <Select value={reportType} onValueChange={(value: "revenue" | "usage" | "books") => setReportType(value)}>
                <SelectTrigger id="report-type" data-testid="select-report-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="revenue">Revenue Report</SelectItem>
                  <SelectItem value="usage">API Usage Report</SelectItem>
                  <SelectItem value="books">Book Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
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

        {reportType === "revenue" && (
          <>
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
              <h2 className="font-heading text-xl mb-4">Revenue by Category</h2>
              <div className="space-y-2">
                {revenueData.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No revenue data available for the selected date range
                  </div>
                ) : (
                  revenueData.map((category) => (
                    <div key={category.category} className="border rounded-lg">
                      <div 
                        className="flex items-center justify-between p-4 cursor-pointer hover-elevate active-elevate-2"
                        onClick={() => toggleCategory(category.category)}
                        data-testid={`category-header-${category.category}`}
                      >
                        <div className="flex items-center gap-2">
                          {expandedCategories.has(category.category) ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                          <span className="font-semibold">{category.category}</span>
                        </div>
                        <div className="flex gap-8 text-sm">
                          <div>
                            <span className="text-muted-foreground">Reads: </span>
                            <span className="font-medium">{category.reads.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Cart Adds: </span>
                            <span className="font-medium">{category.cartAdditions.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Purchases: </span>
                            <span className="font-medium">{category.purchases.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Revenue: </span>
                            <span className="font-medium">${category.revenue.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                      
                      {expandedCategories.has(category.category) && (
                        <div className="border-t">
                          <table className="w-full">
                            <thead className="bg-muted">
                              <tr>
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
                              {sortBooks(category.books).map((book) => (
                                <tr key={book.bookId} className="border-t hover-elevate" data-testid={`row-book-${book.bookId}`}>
                                  <td className="py-3 px-4" data-testid={`text-book-title-${book.bookId}`}>{book.bookTitle}</td>
                                  <td className="text-right py-3 px-4" data-testid={`text-reads-${book.bookId}`}>{book.reads.toLocaleString()}</td>
                                  <td className="text-right py-3 px-4" data-testid={`text-cart-additions-${book.bookId}`}>{book.cartAdditions.toLocaleString()}</td>
                                  <td className="text-right py-3 px-4" data-testid={`text-purchases-${book.bookId}`}>{book.purchases.toLocaleString()}</td>
                                  <td className="text-right py-3 px-4" data-testid={`text-revenue-${book.bookId}`}>${book.revenue.toFixed(2)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </Card>
          </>
        )}

        {reportType === "usage" && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Total API Calls</div>
                <div className="text-3xl font-bold" data-testid="text-total-api-calls">{totalApiCalls.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Total Data Transfer</div>
                <div className="text-3xl font-bold" data-testid="text-total-data-size">{formatBytes(totalDataSize)}</div>
              </Card>
            </div>

            <Card className="p-6">
              <h2 className="font-heading text-xl mb-4">API Usage by Integration</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th 
                        className="text-left py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleUsageSort('integration')}
                        data-testid="header-integration"
                      >
                        Integration {usageSortField === 'integration' && (usageSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleUsageSort('apiCalls')}
                        data-testid="header-api-calls"
                      >
                        API Calls {usageSortField === 'apiCalls' && (usageSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleUsageSort('requestSize')}
                        data-testid="header-request-size"
                      >
                        Request Size {usageSortField === 'requestSize' && (usageSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleUsageSort('responseSize')}
                        data-testid="header-response-size"
                      >
                        Response Size {usageSortField === 'responseSize' && (usageSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleUsageSort('totalSize')}
                        data-testid="header-total-size"
                      >
                        Total Size {usageSortField === 'totalSize' && (usageSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {usageData.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-muted-foreground">
                          No usage data available for the selected date range
                        </td>
                      </tr>
                    ) : (
                      sortUsageData(usageData).map((item) => (
                        <tr key={item.integration} className="border-b hover-elevate" data-testid={`row-integration-${item.integration}`}>
                          <td className="py-3 px-4" data-testid={`text-integration-${item.integration}`}>{item.integration}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-api-calls-${item.integration}`}>{item.apiCalls.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-request-size-${item.integration}`}>{formatBytes(item.requestSize)}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-response-size-${item.integration}`}>{formatBytes(item.responseSize)}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-total-size-${item.integration}`}>{formatBytes(item.totalSize)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}

        {reportType === "books" && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-7 gap-4 mb-6">
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Total Books</div>
                <div className="text-3xl font-bold" data-testid="text-total-books">{totalBooksCount.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Total Public Books</div>
                <div className="text-3xl font-bold" data-testid="text-total-public-books">{totalPublicBooksCount.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Total Non-Public Books</div>
                <div className="text-3xl font-bold" data-testid="text-total-non-public-books">{totalNonPublicBooksCount.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Books Pending Approval</div>
                <div className="text-3xl font-bold" data-testid="text-total-pending-approval">{totalPendingApprovalCount.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Books Rejected</div>
                <div className="text-3xl font-bold" data-testid="text-total-rejected">{totalRejectedCount.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Free Public Books</div>
                <div className="text-3xl font-bold" data-testid="text-total-free-public-books">{totalFreePublicBooksCount.toLocaleString()}</div>
              </Card>
              <Card className="p-6">
                <div className="text-sm text-muted-foreground mb-1">Priced Public Books</div>
                <div className="text-3xl font-bold" data-testid="text-total-priced-public-books">{totalPricedPublicBooksCount.toLocaleString()}</div>
              </Card>
            </div>

            <Card className="p-6">
              <h2 className="font-heading text-xl mb-4">Book Statistics by Category</h2>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th 
                        className="text-left py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('category')}
                        data-testid="header-category"
                      >
                        Category {bookStatsSortField === 'category' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('totalBooks')}
                        data-testid="header-total-books"
                      >
                        Total Books {bookStatsSortField === 'totalBooks' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('publicBooks')}
                        data-testid="header-public-books"
                      >
                        Public Books {bookStatsSortField === 'publicBooks' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('nonPublicBooks')}
                        data-testid="header-non-public-books"
                      >
                        Non-Public Books {bookStatsSortField === 'nonPublicBooks' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('pendingApproval')}
                        data-testid="header-pending-approval"
                      >
                        Pending Approval {bookStatsSortField === 'pendingApproval' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('rejected')}
                        data-testid="header-rejected"
                      >
                        Rejected {bookStatsSortField === 'rejected' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('freePublicBooks')}
                        data-testid="header-free-public-books"
                      >
                        Free Public {bookStatsSortField === 'freePublicBooks' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                      <th 
                        className="text-right py-3 px-4 font-semibold cursor-pointer hover-elevate"
                        onClick={() => handleBookStatsSort('pricedPublicBooks')}
                        data-testid="header-priced-public-books"
                      >
                        Priced Public {bookStatsSortField === 'pricedPublicBooks' && (bookStatsSortDirection === 'asc' ? '↑' : '↓')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookData.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-8 text-muted-foreground">
                          No book data available
                        </td>
                      </tr>
                    ) : (
                      sortBookStats(bookData).map((item) => (
                        <tr key={item.category} className="border-b hover-elevate" data-testid={`row-category-${item.category}`}>
                          <td className="py-3 px-4" data-testid={`text-category-${item.category}`}>{item.category}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-total-books-${item.category}`}>{item.totalBooks.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-public-books-${item.category}`}>{item.publicBooks.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-non-public-books-${item.category}`}>{item.nonPublicBooks.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-pending-approval-${item.category}`}>{item.pendingApproval.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-rejected-${item.category}`}>{item.rejected.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-free-public-books-${item.category}`}>{item.freePublicBooks.toLocaleString()}</td>
                          <td className="text-right py-3 px-4" data-testid={`text-priced-public-books-${item.category}`}>{item.pricedPublicBooks.toLocaleString()}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
