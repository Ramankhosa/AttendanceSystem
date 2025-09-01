import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/navigation";
import {
  Video,
  Users,
  AlertTriangle,
  TrendingUp,
  Plus,
  Upload,
  Eye,
  Download,
  Calendar,
  Clock,
} from "lucide-react";

// Mock instructor ID - in production, get from auth context
const INSTRUCTOR_ID = "instructor-1";

export default function InstructorDashboard() {
  const [, setLocation] = useLocation();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/dashboard/stats', INSTRUCTOR_ID],
    enabled: !!INSTRUCTOR_ID,
  });

  const { data: recentSessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['/api/sessions/recent', INSTRUCTOR_ID],
    enabled: !!INSTRUCTOR_ID,
  });

  const handleCreateSession = () => {
    setLocation('/sessions/create');
  };

  const handleUploadMedia = () => {
    // Navigate to media upload with a session selector
    setLocation('/sessions/upload');
  };

  const handleViewSession = (sessionId: string) => {
    setLocation(`/sessions/${sessionId}/review`);
  };

  const handleExportSession = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/export`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_${sessionId}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error exporting attendance:', error);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800">Completed</Badge>;
      case 'requires_review':
        return <Badge className="bg-orange-100 text-orange-800">Pending Review</Badge>;
      case 'processing':
        return <Badge className="bg-blue-100 text-blue-800">Processing</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-foreground mb-2">Welcome back, Instructor</h2>
          <p className="text-muted-foreground">Manage your attendance sessions and review student recognition results.</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card data-testid="card-active-sessions">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Active Sessions</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="text-active-sessions">
                    {statsLoading ? '-' : stats?.activeSessions || 0}
                  </p>
                </div>
                <div className="bg-primary/10 p-3 rounded-full">
                  <Video className="h-5 w-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-enrolled-students">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Students Enrolled</p>
                  <p className="text-2xl font-bold text-foreground" data-testid="text-enrolled-students">
                    {statsLoading ? '-' : stats?.enrolledStudents || 0}
                  </p>
                </div>
                <div className="bg-green-500/10 p-3 rounded-full">
                  <Users className="h-5 w-5 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-pending-reviews">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Pending Reviews</p>
                  <p className="text-2xl font-bold text-orange-600" data-testid="text-pending-reviews">
                    {statsLoading ? '-' : stats?.pendingReviews || 0}
                  </p>
                </div>
                <div className="bg-orange-500/10 p-3 rounded-full">
                  <AlertTriangle className="h-5 w-5 text-orange-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="card-accuracy">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Recognition Accuracy</p>
                  <p className="text-2xl font-bold text-green-600" data-testid="text-accuracy">
                    {statsLoading ? '-' : `${stats?.accuracy || 0}%`}
                  </p>
                </div>
                <div className="bg-green-500/10 p-3 rounded-full">
                  <TrendingUp className="h-5 w-5 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold mb-4">Create New Session</h3>
              <p className="text-muted-foreground mb-4">Start a new attendance session for your class.</p>
              <Button onClick={handleCreateSession} data-testid="button-create-session">
                <Plus className="h-4 w-4 mr-2" />
                New Session
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <h3 className="text-lg font-semibold mb-4">Upload Media</h3>
              <p className="text-muted-foreground mb-4">Upload photos or videos for attendance processing.</p>
              <Button variant="secondary" onClick={handleUploadMedia} data-testid="button-upload-media">
                <Upload className="h-4 w-4 mr-2" />
                Upload Media
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Recent Sessions */}
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Recent Sessions</CardTitle>
              <Button variant="ghost" size="sm">View All</Button>
            </div>
          </CardHeader>
          <CardContent>
            {sessionsLoading ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Loading sessions...</p>
              </div>
            ) : !recentSessions || recentSessions.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No sessions found. Create your first session to get started.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Session</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentSessions.map((session: any) => (
                      <tr key={session.id} className="hover:bg-muted/30" data-testid={`row-session-${session.id}`}>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-medium" data-testid={`text-session-name-${session.id}`}>
                              {session.name}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {session.sessionType}
                            </p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2 text-sm">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span data-testid={`text-session-date-${session.id}`}>
                              {new Date(session.sessionDate).toLocaleDateString()}
                            </span>
                          </div>
                          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                            <Clock className="h-4 w-4" />
                            <span>
                              {new Date(session.sessionDate).toLocaleTimeString([], { 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4" data-testid={`status-session-${session.id}`}>
                          {getStatusBadge(session.status)}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex space-x-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewSession(session.id)}
                              data-testid={`button-view-${session.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleExportSession(session.id)}
                              data-testid={`button-export-${session.id}`}
                            >
                              <Download className="h-4 w-4 mr-1" />
                              Export
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
