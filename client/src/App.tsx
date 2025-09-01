import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import InstructorDashboard from "@/pages/instructor-dashboard";
import SessionCreation from "@/pages/session-creation";
import MediaUpload from "@/pages/media-upload";
import ReviewInterface from "@/pages/review-interface";
import StudentPortal from "@/pages/student-portal";
import InstitutionalIntegration from "@/pages/institutional-integration";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/dashboard" component={InstructorDashboard} />
      <Route path="/sessions/create" component={SessionCreation} />
      <Route path="/sessions/:sessionId/upload" component={MediaUpload} />
      <Route path="/sessions/:sessionId/review" component={ReviewInterface} />
      <Route path="/student" component={StudentPortal} />
      <Route path="/integration" component={InstitutionalIntegration} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
