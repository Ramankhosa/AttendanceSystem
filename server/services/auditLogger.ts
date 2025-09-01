import { storage } from "../storage";
import { AuditLog } from "@shared/schema";

interface AuditLogData {
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: any;
  ipAddress?: string;
  userAgent?: string;
}

class AuditLogger {
  async log(data: AuditLogData): Promise<void> {
    try {
      await storage.logAudit({
        userId: data.userId || null,
        action: data.action,
        resourceType: data.resourceType,
        resourceId: data.resourceId || null,
        details: data.details || null,
        ipAddress: data.ipAddress || null,
        userAgent: data.userAgent || null,
      });
    } catch (error) {
      console.error('Failed to log audit event:', error);
      // Don't throw - audit logging failure shouldn't break main functionality
    }
  }

  async logFaceRecognitionEvent(data: {
    userId?: string;
    sessionId: string;
    action: 'FACE_DETECTION' | 'FACE_MATCHING' | 'ATTENDANCE_RECORDED';
    studentId?: string;
    confidence?: number;
    details?: any;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await this.log({
      userId: data.userId,
      action: data.action,
      resourceType: 'face_recognition',
      resourceId: data.sessionId,
      details: {
        studentId: data.studentId,
        confidence: data.confidence,
        ...data.details,
      },
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
    });
  }

  async logPrivacyEvent(data: {
    userId?: string;
    action: 'CONSENT_GIVEN' | 'CONSENT_WITHDRAWN' | 'DATA_DELETED' | 'DATA_EXPORTED';
    studentId?: string;
    details?: any;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await this.log({
      userId: data.userId,
      action: data.action,
      resourceType: 'privacy_compliance',
      resourceId: data.studentId,
      details: data.details,
      ipAddress: data.ipAddress,
      userAgent: data.userAgent,
    });
  }

  async getAuditTrail(resourceType?: string, resourceId?: string, limit = 100): Promise<AuditLog[]> {
    // This would need to be implemented in storage if needed for admin interface
    return [];
  }
}

export const auditLogger = new AuditLogger();
