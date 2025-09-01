import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, Users, Shield, ChartLine } from "lucide-react";

export default function Landing() {
  const [, setLocation] = useLocation();
  const [selectedRole, setSelectedRole] = useState<'instructor' | 'student' | null>(null);

  const handleRoleSelection = (role: 'instructor' | 'student') => {
    setSelectedRole(role);
    if (role === 'instructor') {
      setLocation('/dashboard');
    } else {
      setLocation('/student');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10"></div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <div className="flex items-center justify-center space-x-3 mb-6">
              <Camera className="h-12 w-12 text-primary" />
              <h1 className="text-4xl font-bold text-foreground">ClassCam Attend</h1>
            </div>
            <p className="text-xl text-muted-foreground mb-8 max-w-3xl mx-auto">
              Privacy-compliant facial recognition attendance system with instructor management tools 
              and student registration portal
            </p>
            
            {/* Role Selection */}
            <div className="max-w-2xl mx-auto">
              <h2 className="text-2xl font-semibold mb-6">Choose Your Role</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card 
                  className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105"
                  onClick={() => handleRoleSelection('instructor')}
                  data-testid="button-instructor-role"
                >
                  <CardContent className="p-8 text-center">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Users className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Instructor</h3>
                    <p className="text-muted-foreground mb-4">
                      Manage sessions, upload media, and review attendance results
                    </p>
                    <Button className="w-full" data-testid="button-access-instructor">
                      Access Dashboard
                    </Button>
                  </CardContent>
                </Card>

                <Card 
                  className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105"
                  onClick={() => handleRoleSelection('student')}
                  data-testid="button-student-role"
                >
                  <CardContent className="p-8 text-center">
                    <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Shield className="h-8 w-8 text-green-600" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Student</h3>
                    <p className="text-muted-foreground mb-4">
                      Create your face recognition profile for attendance tracking
                    </p>
                    <Button variant="secondary" className="w-full" data-testid="button-access-student">
                      Create Profile
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-16 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-foreground mb-4">Privacy-First Features</h2>
            <p className="text-lg text-muted-foreground">
              Advanced face recognition with comprehensive privacy protection
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Shield className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Privacy Compliant</h3>
              <p className="text-muted-foreground">
                Consent capture, auto-deletion after 30 days, and full audit logging
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <ChartLine className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">High Accuracy</h3>
              <p className="text-muted-foreground">
                Conservative thresholds and mandatory review for uncertain matches
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Camera className="h-8 w-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Fast Processing</h3>
              <p className="text-muted-foreground">
                ≤60s for 6 images, ≤90s for 15-second 1080p video processing
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-card border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-muted-foreground">
            © 2024 ClassCam Attend. Privacy-compliant attendance tracking system.
          </p>
        </div>
      </footer>
    </div>
  );
}
