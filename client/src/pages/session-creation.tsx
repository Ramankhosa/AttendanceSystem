import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import Navigation from "@/components/navigation";
import { insertSessionSchema } from "@shared/schema";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";

const sessionFormSchema = insertSessionSchema.extend({
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
});

type SessionFormData = z.infer<typeof sessionFormSchema>;

// Mock instructor ID
const INSTRUCTOR_ID = "instructor-1";

export default function SessionCreation() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: courses, isLoading: coursesLoading } = useQuery({
    queryKey: ['/api/courses/instructor', INSTRUCTOR_ID],
    enabled: !!INSTRUCTOR_ID,
  });

  const form = useForm<SessionFormData>({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: {
      name: "",
      courseId: "",
      sessionType: "lecture",
      conservativeThreshold: true,
      mandatoryReview: true,
      qualityFilterLevel: "medium",
      date: "",
      time: "",
    },
  });

  const createSessionMutation = useMutation({
    mutationFn: async (data: SessionFormData) => {
      // Combine date and time into sessionDate
      const sessionDate = new Date(`${data.date}T${data.time}`);
      
      const sessionData = {
        ...data,
        sessionDate,
      };
      
      const response = await apiRequest('POST', '/api/sessions', sessionData);
      return response.json();
    },
    onSuccess: (session) => {
      toast({
        title: "Session created",
        description: `Session "${session.name}" has been created successfully.`,
      });
      
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['/api/sessions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      
      // Navigate back to dashboard
      setLocation('/dashboard');
    },
    onError: (error) => {
      toast({
        title: "Error creating session",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: SessionFormData) => {
    createSessionMutation.mutate(data);
  };

  const handleCancel = () => {
    setLocation('/dashboard');
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={handleCancel}
            className="mb-4"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <h2 className="text-3xl font-bold text-foreground mb-2">Create New Session</h2>
          <p className="text-muted-foreground">Set up a new attendance session for your class.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Session Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div>
                <Label htmlFor="name">Session Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., CS 101 - Lecture 16"
                  {...form.register("name")}
                  data-testid="input-session-name"
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="courseId">Course</Label>
                <Select 
                  onValueChange={(value) => form.setValue("courseId", value)}
                  value={form.watch("courseId")}
                >
                  <SelectTrigger data-testid="select-course">
                    <SelectValue placeholder="Select Course" />
                  </SelectTrigger>
                  <SelectContent>
                    {coursesLoading ? (
                      <SelectItem value="loading">Loading courses...</SelectItem>
                    ) : courses && courses.length > 0 ? (
                      courses.map((course: any) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.code} - {course.name}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-courses">No courses found</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {form.formState.errors.courseId && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.courseId.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="date">Session Date</Label>
                  <Input
                    id="date"
                    type="date"
                    {...form.register("date")}
                    data-testid="input-session-date"
                  />
                  {form.formState.errors.date && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.date.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="time">Session Time</Label>
                  <Input
                    id="time"
                    type="time"
                    {...form.register("time")}
                    data-testid="input-session-time"
                  />
                  {form.formState.errors.time && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.time.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <Label>Session Type</Label>
                <RadioGroup
                  value={form.watch("sessionType")}
                  onValueChange={(value) => form.setValue("sessionType", value as any)}
                  className="grid grid-cols-3 gap-3 mt-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="lecture" id="lecture" data-testid="radio-lecture" />
                    <Label htmlFor="lecture">Lecture</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="lab" id="lab" data-testid="radio-lab" />
                    <Label htmlFor="lab">Lab</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="tutorial" id="tutorial" data-testid="radio-tutorial" />
                    <Label htmlFor="tutorial">Tutorial</Label>
                  </div>
                </RadioGroup>
              </div>

              <div>
                <Label>Recognition Settings</Label>
                <Card className="mt-2">
                  <CardContent className="p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="conservative">Conservative Threshold</Label>
                        <p className="text-sm text-muted-foreground">
                          Use stricter matching criteria to reduce false positives
                        </p>
                      </div>
                      <Switch
                        id="conservative"
                        checked={form.watch("conservativeThreshold")}
                        onCheckedChange={(checked) => form.setValue("conservativeThreshold", checked)}
                        data-testid="switch-conservative"
                      />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <Label htmlFor="review">Mandatory Review for Uncertain</Label>
                        <p className="text-sm text-muted-foreground">
                          Require manual review for low-confidence matches
                        </p>
                      </div>
                      <Switch
                        id="review"
                        checked={form.watch("mandatoryReview")}
                        onCheckedChange={(checked) => form.setValue("mandatoryReview", checked)}
                        data-testid="switch-mandatory-review"
                      />
                    </div>

                    <div>
                      <Label htmlFor="quality">Quality Filter Level</Label>
                      <Select
                        value={form.watch("qualityFilterLevel")}
                        onValueChange={(value) => form.setValue("qualityFilterLevel", value as any)}
                      >
                        <SelectTrigger data-testid="select-quality-filter">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low (Accept blurry images)</SelectItem>
                          <SelectItem value="medium">Medium (Recommended)</SelectItem>
                          <SelectItem value="high">High (Strict quality requirements)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="flex space-x-4 pt-4">
                <Button
                  type="submit"
                  disabled={createSessionMutation.isPending}
                  data-testid="button-create-session"
                >
                  {createSessionMutation.isPending ? "Creating..." : "Create Session"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleCancel}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
