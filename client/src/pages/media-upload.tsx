import { useState, useCallback } from "react";
import { useLocation, useParams } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import Navigation from "@/components/navigation";
import { ArrowLeft, Upload, CloudUpload, File, Image, Video, X, Shield, Key, ClipboardList } from "lucide-react";

// Mock instructor ID
const INSTRUCTOR_ID = "instructor-1";

interface UploadFile {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
}

export default function MediaUpload() {
  const { sessionId } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedSessionId, setSelectedSessionId] = useState(sessionId || "");
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ['/api/sessions/recent', INSTRUCTOR_ID],
    enabled: !!INSTRUCTOR_ID,
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ sessionId, files }: { sessionId: string; files: File[] }) => {
      const formData = new FormData();
      files.forEach(file => {
        formData.append('files', file);
      });

      const response = await fetch(`/api/sessions/${sessionId}/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Upload successful",
        description: "Media files have been uploaded and processing has started.",
      });
      
      // Clear upload queue
      setUploadFiles([]);
      
      // Invalidate session queries
      queryClient.invalidateQueries({ queryKey: ['/api/sessions'] });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = useCallback((files: FileList) => {
    const newFiles: UploadFile[] = Array.from(files).map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      progress: 0,
      status: 'pending',
    }));

    setUploadFiles(prev => [...prev, ...newFiles]);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files);
    }
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files);
    }
  }, [handleFileSelect]);

  const removeFile = (id: string) => {
    setUploadFiles(prev => prev.filter(f => f.id !== id));
  };

  const clearQueue = () => {
    setUploadFiles([]);
  };

  const startUpload = () => {
    if (!selectedSessionId) {
      toast({
        title: "No session selected",
        description: "Please select a session before uploading files.",
        variant: "destructive",
      });
      return;
    }

    if (uploadFiles.length === 0) {
      toast({
        title: "No files to upload",
        description: "Please add files to the upload queue first.",
        variant: "destructive",
      });
      return;
    }

    const files = uploadFiles.map(f => f.file);
    uploadMutation.mutate({ sessionId: selectedSessionId, files });
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) {
      return <Image className="h-5 w-5 text-blue-500" />;
    } else if (mimeType.startsWith('video/')) {
      return <Video className="h-5 w-5 text-purple-500" />;
    }
    return <File className="h-5 w-5 text-gray-500" />;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => setLocation('/dashboard')}
            className="mb-4"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <h2 className="text-3xl font-bold text-foreground mb-2">Upload Media</h2>
          <p className="text-muted-foreground">Upload photos or videos for attendance processing.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Upload Area */}
          <div className="space-y-6">
            {/* Session Selection */}
            <Card>
              <CardHeader>
                <CardTitle>Select Session</CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
                  <SelectTrigger data-testid="select-session">
                    <SelectValue placeholder="Choose a session" />
                  </SelectTrigger>
                  <SelectContent>
                    {sessionsLoading ? (
                      <SelectItem value="loading">Loading sessions...</SelectItem>
                    ) : sessions && sessions.length > 0 ? (
                      sessions.map((session: any) => (
                        <SelectItem key={session.id} value={session.id}>
                          {session.name} ({new Date(session.sessionDate).toLocaleDateString()})
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-sessions">No sessions available</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* File Upload */}
            <Card>
              <CardHeader>
                <CardTitle>Upload Files</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
                    isDragOver 
                      ? 'border-primary bg-primary/5' 
                      : 'border-border hover:border-primary/50'
                  }`}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onClick={() => document.getElementById('file-input')?.click()}
                  data-testid="drop-zone"
                >
                  <CloudUpload className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-medium text-foreground mb-2">Drag & drop files here</p>
                  <p className="text-muted-foreground mb-4">or click to browse</p>
                  <p className="text-sm text-muted-foreground">
                    Supports: JPG, PNG, MP4, MOV (Max 100MB per file)
                  </p>
                  <input
                    id="file-input"
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    className="hidden"
                    onChange={handleFileInputChange}
                    data-testid="file-input"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Upload Queue */}
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle>Upload Queue</CardTitle>
                  {uploadFiles.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearQueue}
                      data-testid="button-clear-queue"
                    >
                      <X className="h-4 w-4 mr-1" />
                      Clear
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {uploadFiles.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">No files in queue</p>
                ) : (
                  <div className="space-y-3">
                    {uploadFiles.map((file) => (
                      <div key={file.id} className="flex items-center space-x-3 p-3 bg-muted rounded-lg" data-testid={`file-${file.id}`}>
                        {getFileIcon(file.file.type)}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" data-testid={`file-name-${file.id}`}>
                            {file.file.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatFileSize(file.file.size)}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          {uploadMutation.isPending && (
                            <div className="w-16">
                              <Progress value={file.progress} className="h-1" />
                            </div>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFile(file.id)}
                            disabled={uploadMutation.isPending}
                            data-testid={`button-remove-${file.id}`}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Settings and Actions */}
          <div className="space-y-6">
            {/* Privacy & Retention */}
            <Card>
              <CardHeader>
                <CardTitle>Privacy & Retention</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start space-x-3">
                  <Shield className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Auto-deletion enabled</p>
                    <p className="text-xs text-muted-foreground">
                      Media files will be automatically deleted after 30 days
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Key className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Secure embedding storage</p>
                    <p className="text-xs text-muted-foreground">
                      Face embeddings stored with encryption
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <ClipboardList className="h-5 w-5 text-purple-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Full audit logging</p>
                    <p className="text-xs text-muted-foreground">
                      All operations tracked for compliance
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Upload Actions */}
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <Button
                    onClick={startUpload}
                    disabled={uploadFiles.length === 0 || !selectedSessionId || uploadMutation.isPending}
                    className="w-full"
                    data-testid="button-start-upload"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    {uploadMutation.isPending ? 'Uploading...' : 'Start Upload'}
                  </Button>
                  
                  {uploadMutation.isPending && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Uploading files...</span>
                        <span>{uploadFiles.length} files</span>
                      </div>
                      <Progress value={50} className="h-2" />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Processing Info */}
            <Card>
              <CardHeader>
                <CardTitle>Processing Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>• Images will be processed for face detection and recognition</p>
                <p>• Conservative thresholds applied to minimize false positives</p>
                <p>• Uncertain matches will require manual review</p>
                <p>• Processing time: ≤60s for 6 images, ≤90s for 15-second video</p>
                <p>• You will receive a notification when processing is complete</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
