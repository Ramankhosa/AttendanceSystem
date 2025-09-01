import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { insertStudentSchema } from "@shared/schema";
import { z } from "zod";
import {
  UserPlus,
  Camera,
  Upload,
  Check,
  Shield,
  Clock,
  Database,
  ArrowLeft,
} from "lucide-react";

const studentFormSchema = insertStudentSchema.extend({
  consentGiven: z.boolean().refine(val => val === true, {
    message: "Consent is required to create a profile",
  }),
});

type StudentFormData = z.infer<typeof studentFormSchema>;

interface PhotoSlot {
  id: number;
  file: File | null;
  status: 'empty' | 'uploaded' | 'uploading';
  required: boolean;
}

export default function StudentPortal() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [photoSlots, setPhotoSlots] = useState<PhotoSlot[]>([
    { id: 1, file: null, status: 'empty', required: true },
    { id: 2, file: null, status: 'empty', required: true },
    { id: 3, file: null, status: 'empty', required: true },
    { id: 4, file: null, status: 'empty', required: false },
    { id: 5, file: null, status: 'empty', required: false },
  ]);

  const form = useForm<StudentFormData>({
    resolver: zodResolver(studentFormSchema),
    defaultValues: {
      rollNumber: "",
      name: "",
      email: "",
      consentGiven: false,
    },
  });

  // Check if student exists
  const { data: existingStudent, refetch: checkStudent } = useQuery({
    queryKey: ['/api/students/roll', form.watch('rollNumber')],
    enabled: false,
  });

  const createStudentMutation = useMutation({
    mutationFn: async (data: StudentFormData) => {
      const response = await apiRequest('POST', '/api/students', {
        ...data,
        consentDate: new Date(),
      });
      return response.json();
    },
    onSuccess: (student) => {
      toast({
        title: "Profile created",
        description: "Student profile created successfully. Now upload your photos.",
      });
      return student;
    },
    onError: (error) => {
      toast({
        title: "Error creating profile",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const uploadPhotosMutation = useMutation({
    mutationFn: async ({ studentId, photos }: { studentId: string; photos: File[] }) => {
      const formData = new FormData();
      photos.forEach(photo => {
        formData.append('photos', photo);
      });

      const response = await fetch(`/api/students/${studentId}/photos`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Photo upload failed: ${response.statusText}`);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Profile completed",
        description: "Your face recognition profile has been created successfully.",
      });
      
      // Reset form and photos
      form.reset();
      setPhotoSlots(slots => slots.map(slot => ({ ...slot, file: null, status: 'empty' })));
    },
    onError: (error) => {
      toast({
        title: "Photo upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handlePhotoSelect = (slotId: number, file: File) => {
    setPhotoSlots(prev => prev.map(slot => 
      slot.id === slotId 
        ? { ...slot, file, status: 'uploaded' }
        : slot
    ));
  };

  const handlePhotoRemove = (slotId: number) => {
    setPhotoSlots(prev => prev.map(slot => 
      slot.id === slotId 
        ? { ...slot, file: null, status: 'empty' }
        : slot
    ));
  };

  const onSubmit = async (data: StudentFormData) => {
    try {
      // Create student profile first
      const student = await createStudentMutation.mutateAsync(data);
      
      // Get uploaded photos
      const photos = photoSlots.filter(slot => slot.file).map(slot => slot.file!);
      
      if (photos.length < 3) {
        toast({
          title: "Insufficient photos",
          description: "Please upload at least 3 photos to create your profile.",
          variant: "destructive",
        });
        return;
      }

      // Upload photos
      await uploadPhotosMutation.mutateAsync({ studentId: student.id, photos });
      
    } catch (error) {
      console.error('Error creating student profile:', error);
    }
  };

  const handleCheckRollNumber = async () => {
    const rollNumber = form.getValues('rollNumber');
    if (!rollNumber) {
      toast({
        title: "Enter roll number",
        description: "Please enter your roll number first.",
        variant: "destructive",
      });
      return;
    }

    try {
      await checkStudent();
      if (existingStudent) {
        toast({
          title: "Student already exists",
          description: "A profile with this roll number already exists.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Roll number available",
          description: "You can proceed with creating your profile.",
        });
      }
    } catch (error) {
      // 404 error means student doesn't exist, which is good
      toast({
        title: "Roll number available",
        description: "You can proceed with creating your profile.",
      });
    }
  };

  const uploadedPhotosCount = photoSlots.filter(slot => slot.file).length;
  const requiredPhotosCount = photoSlots.filter(slot => slot.required && slot.file).length;
  const canSubmit = requiredPhotosCount >= 3 && form.watch('consentGiven');

  return (
    <div className="min-h-screen bg-background">
      {/* Simple header for student portal */}
      <header className="bg-card border-b border-border shadow-sm">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <Camera className="h-8 w-8 text-primary" />
              <h1 className="text-xl font-bold text-foreground">ClassCam Attend</h1>
            </div>
            <Button
              variant="ghost"
              onClick={() => setLocation('/')}
              data-testid="button-back-home"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-8">
          <UserPlus className="h-16 w-16 text-primary mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-foreground mb-2">Student Portal</h2>
          <p className="text-muted-foreground">Create your face recognition profile for attendance tracking.</p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Privacy Consent */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="h-5 w-5 text-green-600" />
                <span>Privacy Consent</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted rounded-lg p-4 text-sm text-muted-foreground mb-4">
                <div className="space-y-2">
                  <p><strong>Data Collection:</strong> We will collect and process your facial biometric data for attendance purposes only.</p>
                  <p><strong>Data Retention:</strong> Your face images will be automatically deleted after 30 days. Face embeddings will be retained according to university policy.</p>
                  <p><strong>Data Usage:</strong> Your biometric data will only be used for attendance tracking in your enrolled courses.</p>
                  <p><strong>Your Rights:</strong> You can request deletion of your biometric data at any time by contacting your instructor.</p>
                </div>
              </div>
              <div className="flex items-start space-x-2">
                <Checkbox
                  id="consent"
                  checked={form.watch('consentGiven')}
                  onCheckedChange={(checked) => form.setValue('consentGiven', checked as boolean)}
                  data-testid="checkbox-consent"
                />
                <Label htmlFor="consent" className="text-sm leading-relaxed">
                  I consent to the collection and processing of my facial biometric data for attendance tracking purposes as described above.
                </Label>
              </div>
              {form.formState.errors.consentGiven && (
                <p className="text-sm text-destructive mt-2">
                  {form.formState.errors.consentGiven.message}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Student Information */}
          <Card>
            <CardHeader>
              <CardTitle>Student Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <Label htmlFor="rollNumber">Roll Number</Label>
                  <div className="flex space-x-2">
                    <Input
                      id="rollNumber"
                      placeholder="e.g., 2021CS042"
                      {...form.register("rollNumber")}
                      data-testid="input-roll-number"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCheckRollNumber}
                      data-testid="button-check-roll"
                    >
                      Check
                    </Button>
                  </div>
                  {form.formState.errors.rollNumber && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.rollNumber.message}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="name">Student Name</Label>
                  <Input
                    id="name"
                    placeholder="Full Name"
                    {...form.register("name")}
                    data-testid="input-student-name"
                  />
                  {form.formState.errors.name && (
                    <p className="text-sm text-destructive mt-1">
                      {form.formState.errors.name.message}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="student@university.edu"
                  {...form.register("email")}
                  data-testid="input-email"
                />
                {form.formState.errors.email && (
                  <p className="text-sm text-destructive mt-1">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Photo Upload */}
          <Card>
            <CardHeader>
              <CardTitle>Face Profile Setup</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Upload 3-5 clear photos of your face for accurate recognition. Ensure good lighting and face the camera directly.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-4">
                {photoSlots.map((slot) => (
                  <div key={slot.id} className="text-center">
                    <div
                      className={`border-2 border-dashed rounded-lg p-6 cursor-pointer transition-colors ${
                        slot.file 
                          ? 'border-green-300 bg-green-50' 
                          : 'border-border hover:border-primary/50'
                      }`}
                      onClick={() => {
                        const input = document.createElement('input');
                        input.type = 'file';
                        input.accept = 'image/*';
                        input.onchange = (e) => {
                          const file = (e.target as HTMLInputElement).files?.[0];
                          if (file) {
                            handlePhotoSelect(slot.id, file);
                          }
                        };
                        input.click();
                      }}
                      data-testid={`photo-slot-${slot.id}`}
                    >
                      {slot.file ? (
                        <div className="relative">
                          <div className="w-16 h-16 bg-green-100 rounded-lg mx-auto mb-2 flex items-center justify-center">
                            <Check className="h-6 w-6 text-green-600" />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute -top-2 -right-2 h-6 w-6 p-0 rounded-full bg-red-500 text-white hover:bg-red-600"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhotoRemove(slot.id);
                            }}
                            data-testid={`button-remove-photo-${slot.id}`}
                          >
                            ×
                          </Button>
                        </div>
                      ) : (
                        <Camera className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Photo {slot.id}
                    </p>
                    <p className={`text-xs ${slot.required ? 'text-red-600' : 'text-muted-foreground'}`}>
                      {slot.file ? 'Uploaded' : slot.required ? 'Required' : 'Optional'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex justify-center space-x-4 mb-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    // TODO: Implement camera capture
                    toast({
                      title: "Feature coming soon",
                      description: "Camera capture will be available in the next update.",
                    });
                  }}
                  data-testid="button-take-photo"
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Take Photo
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.multiple = true;
                    input.accept = 'image/*';
                    input.onchange = (e) => {
                      const files = Array.from((e.target as HTMLInputElement).files || []);
                      files.forEach((file, index) => {
                        const emptySlot = photoSlots.find(slot => !slot.file);
                        if (emptySlot) {
                          handlePhotoSelect(emptySlot.id, file);
                        }
                      });
                    };
                    input.click();
                  }}
                  data-testid="button-upload-photos"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Upload Photos
                </Button>
              </div>

              <div className="bg-muted rounded-lg p-4">
                <p className="text-sm text-muted-foreground">
                  <strong>Photo Guidelines:</strong>
                </p>
                <ul className="text-xs text-muted-foreground mt-2 space-y-1">
                  <li>• Face the camera directly with good lighting</li>
                  <li>• Remove glasses, hats, or face coverings if possible</li>
                  <li>• Use a neutral expression</li>
                  <li>• Ensure your face takes up most of the frame</li>
                  <li>• Upload photos from different angles for better recognition</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Privacy Features */}
          <Card>
            <CardHeader>
              <CardTitle>Privacy & Security Features</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-start space-x-3">
                  <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Auto-deletion</p>
                    <p className="text-xs text-muted-foreground">
                      Photos deleted after 30 days
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Database className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Secure Storage</p>
                    <p className="text-xs text-muted-foreground">
                      Encrypted biometric data
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <Shield className="h-5 w-5 text-purple-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">GDPR Compliant</p>
                    <p className="text-xs text-muted-foreground">
                      Full data protection rights
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="text-center">
            <Button
              type="submit"
              disabled={!canSubmit || createStudentMutation.isPending || uploadPhotosMutation.isPending}
              className="px-8 py-3 text-lg font-medium"
              data-testid="button-create-profile"
            >
              {createStudentMutation.isPending || uploadPhotosMutation.isPending ? (
                "Creating Profile..."
              ) : (
                <>
                  <UserPlus className="h-5 w-5 mr-2" />
                  Create Profile
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground mt-2" data-testid="text-photo-requirement">
              {uploadedPhotosCount}/5 photos uploaded (minimum 3 required)
            </p>
            {!form.watch('consentGiven') && (
              <p className="text-xs text-destructive mt-1">
                Please provide consent to create your profile
              </p>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
