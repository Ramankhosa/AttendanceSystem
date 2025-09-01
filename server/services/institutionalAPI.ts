import { storage } from "../storage";
import { auditLogger } from "./auditLogger";
import { AttendanceRecord, Student, Session } from "@shared/schema";

// Interface for institutional system configuration
export interface InstitutionalConfig {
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
  syncInterval: number; // minutes
}

// Standard institutional data formats
export interface InstitutionalStudent {
  studentId: string;
  rollNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  program: string;
  year: number;
  status: 'active' | 'inactive' | 'graduated';
}

export interface InstitutionalCourse {
  courseId: string;
  courseCode: string;
  courseName: string;
  semester: string;
  year: number;
  instructorId: string;
  credits: number;
}

export interface InstitutionalAttendance {
  studentId: string;
  courseId: string;
  sessionDate: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  timestamp: string;
  method: 'manual' | 'facial_recognition' | 'card_scan';
  confidence?: number;
}

class InstitutionalAPIService {
  private config: InstitutionalConfig | null = null;
  private syncInterval: NodeJS.Timeout | null = null;

  async initialize(config: InstitutionalConfig): Promise<void> {
    this.config = config;
    
    // Validate connection
    await this.validateConnection();
    
    // Start periodic sync if enabled
    if (config.syncEnabled) {
      this.startPeriodicSync();
    }

    await auditLogger.log({
      action: 'INSTITUTIONAL_API_INITIALIZED',
      resourceType: 'system',
      details: { 
        institutionId: config.institutionId,
        baseUrl: config.baseUrl,
        syncEnabled: config.syncEnabled 
      },
    });
  }

  async validateConnection(): Promise<boolean> {
    if (!this.config) throw new Error('API not configured');

    try {
      const response = await this.makeRequest('GET', '/health');
      return response.status === 'healthy';
    } catch (error) {
      console.error('Failed to validate institutional API connection:', error);
      throw new Error('Could not connect to institutional system');
    }
  }

  // Import students from institutional system
  async syncStudents(): Promise<{ imported: number; updated: number; errors: number }> {
    if (!this.config) throw new Error('API not configured');

    let imported = 0;
    let updated = 0;
    let errors = 0;

    try {
      const institutionalStudents = await this.fetchStudents();
      
      for (const instStudent of institutionalStudents) {
        try {
          const existingStudent = await storage.getStudentByRollNumber(instStudent.rollNumber);
          
          if (existingStudent) {
            // Update existing student
            await storage.updateStudent(existingStudent.id, {
              name: `${instStudent.firstName} ${instStudent.lastName}`,
              email: instStudent.email,
            });
            updated++;
          } else {
            // Create new student
            await storage.createStudent({
              rollNumber: instStudent.rollNumber,
              name: `${instStudent.firstName} ${instStudent.lastName}`,
              email: instStudent.email,
              consentGiven: false, // Will need manual consent
            });
            imported++;
          }
        } catch (error) {
          console.error(`Error syncing student ${instStudent.rollNumber}:`, error);
          errors++;
        }
      }

      await auditLogger.log({
        action: 'STUDENT_SYNC_COMPLETED',
        resourceType: 'sync',
        details: { imported, updated, errors, total: institutionalStudents.length },
      });

      return { imported, updated, errors };
    } catch (error) {
      console.error('Student sync failed:', error);
      throw error;
    }
  }

  // Export attendance to institutional system
  async exportAttendance(sessionId: string): Promise<{ exported: number; errors: number }> {
    if (!this.config) throw new Error('API not configured');

    const session = await storage.getSession(sessionId);
    if (!session) throw new Error('Session not found');

    const attendanceRecords = await storage.getAttendanceBySession(sessionId);
    let exported = 0;
    let errors = 0;

    const attendanceData: InstitutionalAttendance[] = [];

    for (const record of attendanceRecords) {
      try {
        if (!record.studentId || record.status === 'uncertain') continue;

        const student = await storage.getStudent(record.studentId);
        if (!student) continue;

        const institutionalRecord: InstitutionalAttendance = {
          studentId: student.rollNumber,
          courseId: session.courseId,
          sessionDate: session.sessionDate.toISOString().split('T')[0],
          status: this.mapAttendanceStatus(record.status),
          timestamp: new Date().toISOString(),
          method: 'facial_recognition',
          confidence: record.confidence ? parseFloat(record.confidence) : undefined,
        };

        attendanceData.push(institutionalRecord);
      } catch (error) {
        console.error(`Error preparing attendance record ${record.id}:`, error);
        errors++;
      }
    }

    // Batch export to institutional system
    try {
      await this.exportAttendanceBatch(attendanceData);
      exported = attendanceData.length;

      await auditLogger.log({
        action: 'ATTENDANCE_EXPORT_COMPLETED',
        resourceType: 'session',
        resourceId: sessionId,
        details: { exported, errors, sessionName: session.name },
      });
    } catch (error) {
      console.error('Attendance export failed:', error);
      throw error;
    }

    return { exported, errors };
  }

  // Real-time attendance push
  async pushAttendanceUpdate(attendanceRecord: AttendanceRecord): Promise<void> {
    if (!this.config?.syncEnabled) return;

    try {
      const student = await storage.getStudent(attendanceRecord.studentId!);
      const session = await storage.getSession(attendanceRecord.sessionId);
      
      if (!student || !session) return;

      const institutionalRecord: InstitutionalAttendance = {
        studentId: student.rollNumber,
        courseId: session.courseId,
        sessionDate: session.sessionDate.toISOString().split('T')[0],
        status: this.mapAttendanceStatus(attendanceRecord.status),
        timestamp: new Date().toISOString(),
        method: 'facial_recognition',
        confidence: attendanceRecord.confidence ? parseFloat(attendanceRecord.confidence) : undefined,
      };

      await this.makeRequest('POST', this.config.endpoints.attendance, institutionalRecord);

      await auditLogger.log({
        action: 'REALTIME_ATTENDANCE_PUSH',
        resourceType: 'attendance_record',
        resourceId: attendanceRecord.id,
        details: { studentRoll: student.rollNumber, status: attendanceRecord.status },
      });
    } catch (error) {
      console.error('Failed to push attendance update:', error);
      // Don't throw - this shouldn't break the main attendance flow
    }
  }

  // Import course enrollment from institutional system
  async syncCourseEnrollments(courseId: string): Promise<{ enrolled: number; errors: number }> {
    if (!this.config) throw new Error('API not configured');

    const course = await storage.getCourse(courseId);
    if (!course) throw new Error('Course not found');

    let enrolled = 0;
    let errors = 0;

    try {
      const enrollmentData = await this.fetchCourseEnrollments(course.code);
      
      for (const enrollment of enrollmentData) {
        try {
          const student = await storage.getStudentByRollNumber(enrollment.studentId);
          if (student) {
            await storage.enrollStudent(courseId, student.id);
            enrolled++;
          }
        } catch (error) {
          console.error(`Error enrolling student ${enrollment.studentId}:`, error);
          errors++;
        }
      }

      await auditLogger.log({
        action: 'ENROLLMENT_SYNC_COMPLETED',
        resourceType: 'course',
        resourceId: courseId,
        details: { enrolled, errors, courseCode: course.code },
      });

      return { enrolled, errors };
    } catch (error) {
      console.error('Enrollment sync failed:', error);
      throw error;
    }
  }

  // Webhook handler for institutional system updates
  async handleWebhook(payload: any, source: string): Promise<void> {
    try {
      switch (payload.eventType) {
        case 'student.created':
        case 'student.updated':
          await this.handleStudentUpdate(payload.data);
          break;
        
        case 'enrollment.created':
          await this.handleEnrollmentUpdate(payload.data);
          break;
        
        case 'course.updated':
          await this.handleCourseUpdate(payload.data);
          break;
        
        default:
          console.log(`Unhandled webhook event: ${payload.eventType}`);
      }

      await auditLogger.log({
        action: 'WEBHOOK_PROCESSED',
        resourceType: 'webhook',
        details: { source, eventType: payload.eventType },
      });
    } catch (error) {
      console.error('Webhook processing failed:', error);
      await auditLogger.log({
        action: 'WEBHOOK_ERROR',
        resourceType: 'webhook',
        details: { source, error: error instanceof Error ? error.message : 'Unknown error' },
      });
    }
  }

  // Generate integration report
  async generateIntegrationReport(): Promise<{
    lastSync: Date | null;
    studentsImported: number;
    attendanceExported: number;
    errors: number;
    connectionStatus: 'healthy' | 'unhealthy';
  }> {
    // This would query audit logs to generate statistics
    return {
      lastSync: new Date(),
      studentsImported: 0,
      attendanceExported: 0,
      errors: 0,
      connectionStatus: await this.validateConnection() ? 'healthy' : 'unhealthy',
    };
  }

  // Private helper methods
  private async makeRequest(method: string, endpoint: string, data?: any): Promise<any> {
    if (!this.config) throw new Error('API not configured');

    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Add authentication
    switch (this.config.authType) {
      case 'api_key':
        headers['X-API-Key'] = this.config.apiKey;
        break;
      case 'basic_auth':
        headers['Authorization'] = `Basic ${Buffer.from(this.config.apiKey).toString('base64')}`;
        break;
      // OAuth2 would require more complex token management
    }

    const response = await fetch(url, {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  private async fetchStudents(): Promise<InstitutionalStudent[]> {
    return this.makeRequest('GET', this.config!.endpoints.students);
  }

  private async fetchCourseEnrollments(courseCode: string): Promise<{ studentId: string }[]> {
    return this.makeRequest('GET', `${this.config!.endpoints.enrollment}?course=${courseCode}`);
  }

  private async exportAttendanceBatch(attendanceData: InstitutionalAttendance[]): Promise<void> {
    const batchSize = this.config!.batchSize;
    
    for (let i = 0; i < attendanceData.length; i += batchSize) {
      const batch = attendanceData.slice(i, i + batchSize);
      await this.makeRequest('POST', this.config!.endpoints.attendance + '/batch', { records: batch });
    }
  }

  private mapAttendanceStatus(status: string): 'present' | 'absent' | 'late' | 'excused' {
    switch (status) {
      case 'present': return 'present';
      case 'absent': return 'absent';
      case 'uncertain':
      case 'unknown':
      default: return 'absent';
    }
  }

  private async handleStudentUpdate(studentData: InstitutionalStudent): Promise<void> {
    const existingStudent = await storage.getStudentByRollNumber(studentData.rollNumber);
    
    if (existingStudent) {
      await storage.updateStudent(existingStudent.id, {
        name: `${studentData.firstName} ${studentData.lastName}`,
        email: studentData.email,
      });
    } else {
      await storage.createStudent({
        rollNumber: studentData.rollNumber,
        name: `${studentData.firstName} ${studentData.lastName}`,
        email: studentData.email,
        consentGiven: false,
      });
    }
  }

  private async handleEnrollmentUpdate(enrollmentData: { studentId: string; courseCode: string }): Promise<void> {
    // Implementation for handling enrollment updates
    console.log('Handling enrollment update:', enrollmentData);
  }

  private async handleCourseUpdate(courseData: InstitutionalCourse): Promise<void> {
    // Implementation for handling course updates
    console.log('Handling course update:', courseData);
  }

  private startPeriodicSync(): void {
    if (!this.config) return;

    this.syncInterval = setInterval(async () => {
      try {
        await this.syncStudents();
        console.log('Periodic student sync completed');
      } catch (error) {
        console.error('Periodic sync failed:', error);
      }
    }, this.config.syncInterval * 60 * 1000);
  }

  async shutdown(): Promise<void> {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }
}

export const institutionalAPI = new InstitutionalAPIService();