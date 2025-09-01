import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import Navigation from "@/components/navigation";
import {
  ArrowLeft,
  Check,
  Search,
  HelpCircle,
  X,
  Calendar,
  Clock,
  AlertTriangle,
} from "lucide-react";

interface UncertainMatch {
  id: string;
  confidence: number;
  faceDetection: {
    boundingBox: any;
    confidence: string;
  };
  suggestedStudent: {
    id: string;
    name: string;
    rollNumber: string;
    email: string;
  } | null;
  status: string;
}

export default function ReviewInterface() {
  const { sessionId } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);

  const { data: session, isLoading: sessionLoading } = useQuery({
    queryKey: ['/api/sessions', sessionId],
    enabled: !!sessionId,
  });

  const { data: uncertainMatches, isLoading: matchesLoading } = useQuery({
    queryKey: ['/api/sessions', sessionId, 'uncertain'],
    enabled: !!sessionId,
  });

  const reviewMutation = useMutation({
    mutationFn: async ({ recordId, status, studentId, reviewNotes }: {
      recordId: string;
      status: string;
      studentId?: string;
      reviewNotes?: string;
    }) => {
      const response = await apiRequest('PUT', `/api/attendance/${recordId}/review`, {
        status,
        studentId,
        reviewNotes,
      });
      return response.json();
    },
    onSuccess: () => {
      // Move to next review or complete
      if (currentReviewIndex < (uncertainMatches?.length - 1)) {
        setCurrentReviewIndex(prev => prev + 1);
      } else {
        toast({
          title: "Review completed",
          description: "All uncertain matches have been reviewed.",
        });
        setLocation('/dashboard');
      }
      
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['/api/sessions', sessionId, 'uncertain'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
    },
    onError: (error) => {
      toast({
        title: "Review failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleReviewDecision = (decision: 'confirm' | 'manual' | 'unknown' | 'false') => {
    const currentMatch = uncertainMatches?.[currentReviewIndex];
    if (!currentMatch) return;

    let status = decision;
    let studentId = currentMatch.suggestedStudent?.id;
    let reviewNotes = "";

    switch (decision) {
      case 'confirm':
        status = 'present';
        reviewNotes = 'Confirmed by instructor review';
        break;
      case 'manual':
        // TODO: Open student selection modal
        toast({
          title: "Feature coming soon",
          description: "Manual student selection will be available in the next update.",
        });
        return;
      case 'unknown':
        status = 'unknown';
        studentId = undefined;
        reviewNotes = 'Marked as unknown by instructor';
        break;
      case 'false':
        status = 'false_detection';
        studentId = undefined;
        reviewNotes = 'Marked as false detection by instructor';
        break;
    }

    reviewMutation.mutate({
      recordId: currentMatch.id,
      status,
      studentId,
      reviewNotes,
    });
  };

  const handleBack = () => {
    setLocation('/dashboard');
  };

  if (sessionLoading || matchesLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center min-h-[500px]">
          <p className="text-muted-foreground">Loading review interface...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center min-h-[500px]">
          <p className="text-muted-foreground">Session not found</p>
        </div>
      </div>
    );
  }

  if (!uncertainMatches || uncertainMatches.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">No Reviews Needed</h2>
            <p className="text-muted-foreground mb-6">
              All attendance records for this session have been automatically processed or already reviewed.
            </p>
            <Button onClick={handleBack} data-testid="button-back-no-reviews">
              Return to Dashboard
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const currentMatch = uncertainMatches[currentReviewIndex];
  const progress = ((currentReviewIndex + 1) / uncertainMatches.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={handleBack}
            className="mb-4"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <h2 className="text-3xl font-bold text-foreground mb-2">Review Uncertain Matches</h2>
          <p className="text-muted-foreground">Review and confirm attendance for uncertain face recognition matches.</p>
        </div>

        {/* Session Info */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold" data-testid="text-session-name">{session.name}</h3>
                <div className="flex items-center space-x-4 text-muted-foreground mt-1">
                  <div className="flex items-center space-x-1">
                    <Calendar className="h-4 w-4" />
                    <span data-testid="text-session-date">
                      {new Date(session.sessionDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Clock className="h-4 w-4" />
                    <span data-testid="text-session-time">
                      {new Date(session.sessionDate).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center space-x-2 mb-2">
                  <AlertTriangle className="h-5 w-5 text-orange-600" />
                  <p className="text-sm text-muted-foreground">Pending Reviews</p>
                </div>
                <p className="text-2xl font-bold text-orange-600" data-testid="text-pending-count">
                  {uncertainMatches.length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Review Card */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>
                Review {currentReviewIndex + 1} of {uncertainMatches.length}
              </CardTitle>
              <Badge variant="secondary" data-testid="text-confidence">
                Confidence: {Math.round(currentMatch.confidence * 100)}%
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Detected Face */}
              <div className="text-center">
                <h4 className="text-sm font-medium text-foreground mb-3">Detected Face</h4>
                <div className="bg-muted rounded-lg p-4 mb-3">
                  <div className="w-32 h-32 bg-gray-300 rounded-lg mx-auto border-2 border-red-300 flex items-center justify-center">
                    <span className="text-gray-600 text-sm">Face Image</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Confidence: <span className="font-medium text-orange-600">
                    {Math.round(currentMatch.confidence * 100)}%
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Source: Detection from uploaded media
                </p>
              </div>

              {/* Suggested Match */}
              <div className="text-center">
                <h4 className="text-sm font-medium text-foreground mb-3">Suggested Match</h4>
                {currentMatch.suggestedStudent ? (
                  <>
                    <div className="bg-muted rounded-lg p-4 mb-3">
                      <div className="w-32 h-32 bg-blue-200 rounded-lg mx-auto flex items-center justify-center">
                        <span className="text-blue-600 text-sm">Profile Photo</span>
                      </div>
                    </div>
                    <p className="text-sm font-medium" data-testid="text-suggested-name">
                      {currentMatch.suggestedStudent.name}
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid="text-suggested-roll">
                      Roll #: {currentMatch.suggestedStudent.rollNumber}
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid="text-suggested-email">
                      {currentMatch.suggestedStudent.email}
                    </p>
                  </>
                ) : (
                  <div className="bg-muted rounded-lg p-4 mb-3">
                    <div className="w-32 h-32 bg-gray-200 rounded-lg mx-auto flex items-center justify-center">
                      <HelpCircle className="h-8 w-8 text-gray-500" />
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">No match found</p>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col justify-center space-y-4">
                <h4 className="text-sm font-medium text-foreground text-center">Review Decision</h4>
                
                <Button
                  onClick={() => handleReviewDecision('confirm')}
                  disabled={reviewMutation.isPending || !currentMatch.suggestedStudent}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  data-testid="button-confirm-match"
                >
                  <Check className="h-4 w-4 mr-2" />
                  Confirm Match
                </Button>
                
                <Button
                  onClick={() => handleReviewDecision('manual')}
                  disabled={reviewMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  data-testid="button-manual-select"
                >
                  <Search className="h-4 w-4 mr-2" />
                  Select Different Student
                </Button>
                
                <Button
                  onClick={() => handleReviewDecision('unknown')}
                  disabled={reviewMutation.isPending}
                  className="bg-gray-600 hover:bg-gray-700 text-white"
                  data-testid="button-mark-unknown"
                >
                  <HelpCircle className="h-4 w-4 mr-2" />
                  Mark as Unknown
                </Button>
                
                <Button
                  onClick={() => handleReviewDecision('false')}
                  disabled={reviewMutation.isPending}
                  className="bg-red-600 hover:bg-red-700 text-white"
                  data-testid="button-false-detection"
                >
                  <X className="h-4 w-4 mr-2" />
                  False Detection
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Review Progress */}
        <Card>
          <CardContent className="p-6">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-sm text-muted-foreground mb-2" data-testid="text-progress">
                  Progress: {currentReviewIndex + 1} of {uncertainMatches.length} reviews completed
                </p>
                <div className="w-64">
                  <Progress value={progress} className="h-2" />
                </div>
              </div>
              <div className="flex space-x-4">
                <Button
                  variant="secondary"
                  disabled={reviewMutation.isPending}
                  data-testid="button-save-progress"
                >
                  Save Progress
                </Button>
                <Button
                  onClick={handleBack}
                  disabled={reviewMutation.isPending}
                  data-testid="button-complete-review"
                >
                  <Check className="h-4 w-4 mr-2" />
                  Complete Review
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
