import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Camera, Users, GraduationCap } from "lucide-react";

interface RoleSelectionModalProps {
  onRoleSelect: (role: 'instructor' | 'student') => void;
  isOpen: boolean;
}

export default function RoleSelectionModal({ onRoleSelect, isOpen }: RoleSelectionModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" data-testid="modal-role-selection">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="p-6 text-center">
          <div className="mb-6">
            <Camera className="h-16 w-16 text-primary mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-foreground mb-2">Welcome to ClassCam Attend</h2>
            <p className="text-muted-foreground">Select your role to continue</p>
          </div>
          
          <div className="space-y-4">
            <Button
              onClick={() => onRoleSelect('instructor')}
              className="w-full bg-primary text-primary-foreground p-4 h-auto text-left hover:bg-primary/90"
              data-testid="button-select-instructor"
            >
              <div className="flex items-center space-x-3">
                <Users className="h-8 w-8" />
                <div>
                  <p className="font-semibold">Instructor</p>
                  <p className="text-sm opacity-90">Manage sessions and review attendance</p>
                </div>
              </div>
            </Button>
            
            <Button
              onClick={() => onRoleSelect('student')}
              variant="secondary"
              className="w-full bg-secondary text-secondary-foreground p-4 h-auto text-left hover:bg-accent"
              data-testid="button-select-student"
            >
              <div className="flex items-center space-x-3">
                <GraduationCap className="h-8 w-8" />
                <div>
                  <p className="font-semibold">Student</p>
                  <p className="text-sm opacity-75">Create your face recognition profile</p>
                </div>
              </div>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
