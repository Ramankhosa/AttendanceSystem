import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Settings, RotateCw, Download, Upload, CheckCircle, XCircle, AlertCircle } from "lucide-react";

interface InstitutionalConfig {
  baseUrl: string;
  apiKey: string;
  institutionId: string;
  syncEnabled: boolean;
  endpoints: {
    students: string;
    courses: string;
    enrollment: string;
    attendance: string;
    grades: string;
  };
  authType: 'api_key' | 'oauth2' | 'basic_auth';
  dataFormat: 'json' | 'xml';
  batchSize: number;
  syncInterval: number;
}

interface IntegrationReport {
  lastSync: Date | null;
  studentsImported: number;
  attendanceExported: number;
  errors: number;
  connectionStatus: 'healthy' | 'unhealthy';
}

export default function InstitutionalIntegration() {
  const { toast } = useToast();
  const [config, setConfig] = useState<InstitutionalConfig>({
    baseUrl: '',
    apiKey: '',
    institutionId: '',
    syncEnabled: false,
    endpoints: {
      students: '/api/students',
      courses: '/api/courses',
      enrollment: '/api/enrollments',
      attendance: '/api/attendance',
      grades: '/api/grades'
    },
    authType: 'api_key',
    dataFormat: 'json',
    batchSize: 100,
    syncInterval: 60
  });

  const { data: report, isLoading: reportLoading } = useQuery<IntegrationReport>({
    queryKey: ['/api/institutional/report'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const configureMutation = useMutation({
    mutationFn: async (config: InstitutionalConfig) => {
      const response = await fetch('/api/institutional/configure', {
        method: 'POST',
        body: JSON.stringify(config),
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) throw new Error('Configuration failed');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Configuration Saved",
        description: "Institutional API integration has been configured successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/institutional/report'] });
    },
    onError: (error) => {
      toast({
        title: "Configuration Failed",
        description: "Failed to configure institutional integration. Please check your settings.",
        variant: "destructive",
      });
    },
  });

  const syncStudentsMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/institutional/sync/students', {
        method: 'POST'
      });
      if (!response.ok) throw new Error('Student sync failed');
      return response.json();
    },
    onSuccess: (result) => {
      toast({
        title: "Student Sync Complete",
        description: `Imported ${result.imported} students, updated ${result.updated} students.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/institutional/report'] });
    },
    onError: () => {
      toast({
        title: "Sync Failed",
        description: "Failed to sync students from institutional system.",
        variant: "destructive",
      });
    },
  });

  const exportAttendanceMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await fetch(`/api/institutional/export/attendance/${sessionId}`, {
        method: 'POST'
      });
      if (!response.ok) throw new Error('Attendance export failed');
      return response.json();
    },
    onSuccess: (result) => {
      toast({
        title: "Attendance Export Complete",
        description: `Exported ${result.exported} attendance records.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/institutional/report'] });
    },
    onError: () => {
      toast({
        title: "Export Failed",
        description: "Failed to export attendance to institutional system.",
        variant: "destructive",
      });
    },
  });

  const handleConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    configureMutation.mutate(config);
  };

  const handleSyncStudents = () => {
    syncStudentsMutation.mutate();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'unhealthy':
        return <XCircle className="h-4 w-4 text-red-600" />;
      default:
        return <AlertCircle className="h-4 w-4 text-yellow-600" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variant = status === 'healthy' ? 'default' : status === 'unhealthy' ? 'destructive' : 'secondary';
    return <Badge variant={variant} className="ml-2">{status}</Badge>;
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Settings className="h-6 w-6" />
        <h1 className="text-2xl font-bold">Institutional Integration</h1>
      </div>

      <Tabs defaultValue="configuration" className="space-y-6">
        <TabsList>
          <TabsTrigger value="configuration" data-testid="tab-configuration">Configuration</TabsTrigger>
          <TabsTrigger value="sync" data-testid="tab-sync">Data Sync</TabsTrigger>
          <TabsTrigger value="status" data-testid="tab-status">Status & Reports</TabsTrigger>
          <TabsTrigger value="webhooks" data-testid="tab-webhooks">Webhooks</TabsTrigger>
        </TabsList>

        <TabsContent value="configuration">
          <Card>
            <CardHeader>
              <CardTitle>API Configuration</CardTitle>
              <CardDescription>
                Configure connection settings for your institutional attendance system
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleConfigSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="baseUrl">Base URL</Label>
                    <Input
                      id="baseUrl"
                      data-testid="input-base-url"
                      placeholder="https://api.university.edu"
                      value={config.baseUrl}
                      onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                      required
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="institutionId">Institution ID</Label>
                    <Input
                      id="institutionId"
                      data-testid="input-institution-id"
                      placeholder="UNIV123"
                      value={config.institutionId}
                      onChange={(e) => setConfig({ ...config, institutionId: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="apiKey">API Key</Label>
                  <Input
                    id="apiKey"
                    data-testid="input-api-key"
                    type="password"
                    placeholder="Enter your API key"
                    value={config.apiKey}
                    onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="authType">Authentication Type</Label>
                    <Select 
                      value={config.authType} 
                      onValueChange={(value: 'api_key' | 'oauth2' | 'basic_auth') => 
                        setConfig({ ...config, authType: value })
                      }
                    >
                      <SelectTrigger data-testid="select-auth-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="api_key">API Key</SelectItem>
                        <SelectItem value="oauth2">OAuth 2.0</SelectItem>
                        <SelectItem value="basic_auth">Basic Auth</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="dataFormat">Data Format</Label>
                    <Select 
                      value={config.dataFormat} 
                      onValueChange={(value: 'json' | 'xml') => 
                        setConfig({ ...config, dataFormat: value })
                      }
                    >
                      <SelectTrigger data-testid="select-data-format">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="json">JSON</SelectItem>
                        <SelectItem value="xml">XML</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="batchSize">Batch Size</Label>
                    <Input
                      id="batchSize"
                      data-testid="input-batch-size"
                      type="number"
                      min="1"
                      max="1000"
                      value={config.batchSize}
                      onChange={(e) => setConfig({ ...config, batchSize: parseInt(e.target.value) })}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="syncEnabled"
                    data-testid="switch-sync-enabled"
                    checked={config.syncEnabled}
                    onCheckedChange={(checked) => setConfig({ ...config, syncEnabled: checked })}
                  />
                  <Label htmlFor="syncEnabled">Enable automatic synchronization</Label>
                </div>

                {config.syncEnabled && (
                  <div className="space-y-2">
                    <Label htmlFor="syncInterval">Sync Interval (minutes)</Label>
                    <Input
                      id="syncInterval"
                      data-testid="input-sync-interval"
                      type="number"
                      min="5"
                      max="1440"
                      value={config.syncInterval}
                      onChange={(e) => setConfig({ ...config, syncInterval: parseInt(e.target.value) })}
                    />
                  </div>
                )}

                <Separator />

                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">API Endpoints</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="studentsEndpoint">Students Endpoint</Label>
                      <Input
                        id="studentsEndpoint"
                        data-testid="input-students-endpoint"
                        value={config.endpoints.students}
                        onChange={(e) => setConfig({ 
                          ...config, 
                          endpoints: { ...config.endpoints, students: e.target.value }
                        })}
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="attendanceEndpoint">Attendance Endpoint</Label>
                      <Input
                        id="attendanceEndpoint"
                        data-testid="input-attendance-endpoint"
                        value={config.endpoints.attendance}
                        onChange={(e) => setConfig({ 
                          ...config, 
                          endpoints: { ...config.endpoints, attendance: e.target.value }
                        })}
                      />
                    </div>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  data-testid="button-save-config"
                  disabled={configureMutation.isPending}
                  className="w-full"
                >
                  {configureMutation.isPending ? 'Saving...' : 'Save Configuration'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sync">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Download className="h-5 w-5" />
                  Import Data
                </CardTitle>
                <CardDescription>
                  Sync student and course data from institutional system
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button 
                  onClick={handleSyncStudents}
                  data-testid="button-sync-students"
                  disabled={syncStudentsMutation.isPending}
                  className="w-full"
                >
                  <RotateCw className="h-4 w-4 mr-2" />
                  {syncStudentsMutation.isPending ? 'Syncing...' : 'Sync Students'}
                </Button>
                
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    This will import student profiles and update existing records with institutional data.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Export Data
                </CardTitle>
                <CardDescription>
                  Export attendance data to institutional system
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Attendance data is automatically exported after each session review. 
                  Manual export can be triggered from individual session pages.
                </p>
                
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Only reviewed and confirmed attendance records are exported to maintain data accuracy.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="status">
          <Card>
            <CardHeader>
              <CardTitle>Integration Status</CardTitle>
              <CardDescription>
                Monitor the health and performance of your institutional integration
              </CardDescription>
            </CardHeader>
            <CardContent>
              {reportLoading ? (
                <div className="text-center py-8">Loading integration status...</div>
              ) : report ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center">
                      <span className="text-sm font-medium">Connection Status</span>
                      {getStatusIcon(report.connectionStatus)}
                      {getStatusBadge(report.connectionStatus)}
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <span className="text-sm font-medium">Students Imported</span>
                    <div className="text-2xl font-bold text-blue-600" data-testid="text-students-imported">
                      {report.studentsImported}
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <span className="text-sm font-medium">Attendance Exported</span>
                    <div className="text-2xl font-bold text-green-600" data-testid="text-attendance-exported">
                      {report.attendanceExported}
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <span className="text-sm font-medium">Sync Errors</span>
                    <div className="text-2xl font-bold text-red-600" data-testid="text-sync-errors">
                      {report.errors}
                    </div>
                  </div>
                  
                  <div className="space-y-2 md:col-span-2">
                    <span className="text-sm font-medium">Last Sync</span>
                    <div className="text-sm text-muted-foreground" data-testid="text-last-sync">
                      {report.lastSync ? new Date(report.lastSync).toLocaleString() : 'Never'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">No integration data available</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="webhooks">
          <Card>
            <CardHeader>
              <CardTitle>Webhook Configuration</CardTitle>
              <CardDescription>
                Set up webhooks for real-time data synchronization
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div>
                  <Label className="text-sm font-medium">Webhook URL</Label>
                  <div className="mt-1 p-3 bg-muted rounded-lg font-mono text-sm">
                    {window.location.origin}/api/webhooks/institutional
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Configure this URL in your institutional system to receive real-time updates
                  </p>
                </div>

                <div>
                  <Label className="text-sm font-medium">Supported Events</Label>
                  <div className="mt-2 space-y-2">
                    <Badge variant="outline">student.created</Badge>
                    <Badge variant="outline">student.updated</Badge>
                    <Badge variant="outline">enrollment.created</Badge>
                    <Badge variant="outline">course.updated</Badge>
                  </div>
                </div>

                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Webhook signatures should be verified in production. Include X-Webhook-Signature 
                    header for security validation.
                  </AlertDescription>
                </Alert>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}