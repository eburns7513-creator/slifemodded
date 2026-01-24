import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth";
import Home from "@/pages/Home";
import Management from "@/pages/Management";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import InviteRegister from "@/pages/InviteRegister";
import CategoryView from "@/pages/CategoryView";
import Cart from "@/pages/Cart";
import Checkout from "@/pages/Checkout";
import PurchaseComplete from "@/pages/PurchaseComplete";
import OrderHistory from "@/pages/OrderHistory";
import Favorites from "@/pages/Favorites";
import ReadingLists from "@/pages/ReadingLists";
import Analytics from "@/pages/Analytics";
import AdminAnalytics from "@/pages/AdminAnalytics";
import BookApproval from "@/pages/BookApproval";
import Notifications from "@/pages/Notifications";
import FamilyManagement from "@/pages/FamilyManagement";
import RewardsStore from "@/pages/RewardsStore";
import ReadingAnalysisResults from "@/pages/ReadingAnalysisResults";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/invite-register" component={InviteRegister} />
      <Route path="/manage" component={Management} />
      <Route path="/category/:category" component={CategoryView} />
      <Route path="/cart" component={Cart} />
      <Route path="/checkout" component={Checkout} />
      <Route path="/purchase-complete" component={PurchaseComplete} />
      <Route path="/orders" component={OrderHistory} />
      <Route path="/favorites" component={Favorites} />
      <Route path="/reading-lists" component={ReadingLists} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/admin-analytics" component={AdminAnalytics} />
      <Route path="/book-approval" component={BookApproval} />
      <Route path="/notifications" component={Notifications} />
      <Route path="/family" component={FamilyManagement} />
      <Route path="/rewards" component={RewardsStore} />
      <Route path="/analysis-results/:bookId" component={ReadingAnalysisResults} />
      <Route path="/book/:bookId" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
