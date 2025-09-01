import {
  users,
  students,
  courses,
  sessions,
  mediaFiles,
  faceDetections,
  attendanceRecords,
  faceEmbeddings,
  auditLogs,
  courseEnrollments,
  systemMetrics,
  type User,
  type InsertUser,
  type Student,
  type InsertStudent,
  type Course,
  type InsertCourse,
  type Session,
  type InsertSession,
  type MediaFile,
  type InsertMediaFile,
  type FaceDetection,
  type AttendanceRecord,
  type InsertAttendanceRecord,
  type FaceEmbedding,
  type InsertFaceEmbedding,
  type AuditLog,
  type SystemMetric,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, count, sql } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Student operations
  getStudent(id: string): Promise<Student | undefined>;
  getStudentByRollNumber(rollNumber: string): Promise<Student | undefined>;
  createStudent(student: InsertStudent): Promise<Student>;
  updateStudent(id: string, updates: Partial<Student>): Promise<Student>;
  getStudentsByCourse(courseId: string): Promise<Student[]>;
  
  // Course operations
  getCourse(id: string): Promise<Course | undefined>;
  getCoursesByInstructor(instructorId: string): Promise<Course[]>;
  createCourse(course: InsertCourse): Promise<Course>;
  
  // Session operations
  getSession(id: string): Promise<Session | undefined>;
  getSessionsByCourse(courseId: string): Promise<Session[]>;
  getRecentSessions(instructorId: string, limit?: number): Promise<Session[]>;
  createSession(session: InsertSession): Promise<Session>;
  updateSession(id: string, updates: Partial<Session>): Promise<Session>;
  
  // Media file operations
  createMediaFile(mediaFile: InsertMediaFile): Promise<MediaFile>;
  getMediaFilesBySession(sessionId: string): Promise<MediaFile[]>;
  updateMediaFile(id: string, updates: Partial<MediaFile>): Promise<MediaFile>;
  getMediaFilesForDeletion(): Promise<MediaFile[]>;
  
  // Face detection operations
  createFaceDetection(detection: Omit<FaceDetection, 'id' | 'createdAt'>): Promise<FaceDetection>;
  getFaceDetectionsByMedia(mediaFileId: string): Promise<FaceDetection[]>;
  
  // Face embedding operations
  createFaceEmbedding(embedding: InsertFaceEmbedding): Promise<FaceEmbedding>;
  getFaceEmbeddingsByStudent(studentId: string): Promise<FaceEmbedding[]>;
  getAllFaceEmbeddings(): Promise<FaceEmbedding[]>;
  
  // Attendance operations
  createAttendanceRecord(record: InsertAttendanceRecord): Promise<AttendanceRecord>;
  getAttendanceBySession(sessionId: string): Promise<AttendanceRecord[]>;
  getUncertainAttendance(sessionId: string): Promise<AttendanceRecord[]>;
  updateAttendanceRecord(id: string, updates: Partial<AttendanceRecord>): Promise<AttendanceRecord>;
  
  // Audit logging
  logAudit(log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<AuditLog>;
  
  // Metrics
  recordMetric(metric: Omit<SystemMetric, 'id' | 'recordedAt'>): Promise<SystemMetric>;
  getMetrics(sessionId?: string): Promise<SystemMetric[]>;
  
  // Course enrollments
  enrollStudent(courseId: string, studentId: string): Promise<void>;
  getEnrolledStudents(courseId: string): Promise<Student[]>;
  
  // Dashboard stats
  getDashboardStats(instructorId: string): Promise<{
    activeSessions: number;
    enrolledStudents: number;
    pendingReviews: number;
    accuracy: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async createUser(userData: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(userData).returning();
    return user;
  }

  async getStudent(id: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(eq(students.id, id));
    return student;
  }

  async getStudentByRollNumber(rollNumber: string): Promise<Student | undefined> {
    const [student] = await db.select().from(students).where(eq(students.rollNumber, rollNumber));
    return student;
  }

  async createStudent(studentData: InsertStudent): Promise<Student> {
    const [student] = await db.insert(students).values(studentData).returning();
    return student;
  }

  async updateStudent(id: string, updates: Partial<Student>): Promise<Student> {
    const [student] = await db
      .update(students)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(students.id, id))
      .returning();
    return student;
  }

  async getStudentsByCourse(courseId: string): Promise<Student[]> {
    return await db
      .select({ 
        id: students.id,
        rollNumber: students.rollNumber,
        name: students.name,
        email: students.email,
        consentGiven: students.consentGiven,
        consentDate: students.consentDate,
        profileCompleted: students.profileCompleted,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      })
      .from(students)
      .innerJoin(courseEnrollments, eq(students.id, courseEnrollments.studentId))
      .where(eq(courseEnrollments.courseId, courseId));
  }

  async getCourse(id: string): Promise<Course | undefined> {
    const [course] = await db.select().from(courses).where(eq(courses.id, id));
    return course;
  }

  async getCoursesByInstructor(instructorId: string): Promise<Course[]> {
    return await db.select().from(courses).where(eq(courses.instructorId, instructorId));
  }

  async createCourse(courseData: InsertCourse): Promise<Course> {
    const [course] = await db.insert(courses).values(courseData).returning();
    return course;
  }

  async getSession(id: string): Promise<Session | undefined> {
    const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
    return session;
  }

  async getSessionsByCourse(courseId: string): Promise<Session[]> {
    return await db
      .select()
      .from(sessions)
      .where(eq(sessions.courseId, courseId))
      .orderBy(desc(sessions.sessionDate));
  }

  async getRecentSessions(instructorId: string, limit = 10): Promise<Session[]> {
    return await db
      .select()
      .from(sessions)
      .innerJoin(courses, eq(sessions.courseId, courses.id))
      .where(eq(courses.instructorId, instructorId))
      .orderBy(desc(sessions.sessionDate))
      .limit(limit);
  }

  async createSession(sessionData: InsertSession): Promise<Session> {
    const [session] = await db.insert(sessions).values(sessionData).returning();
    return session;
  }

  async updateSession(id: string, updates: Partial<Session>): Promise<Session> {
    const [session] = await db
      .update(sessions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(sessions.id, id))
      .returning();
    return session;
  }

  async createMediaFile(mediaFileData: InsertMediaFile): Promise<MediaFile> {
    const deletionDate = new Date();
    deletionDate.setDate(deletionDate.getDate() + 30); // Auto-delete after 30 days
    
    const [mediaFile] = await db
      .insert(mediaFiles)
      .values({ ...mediaFileData, deletionScheduledAt: deletionDate })
      .returning();
    return mediaFile;
  }

  async getMediaFilesBySession(sessionId: string): Promise<MediaFile[]> {
    return await db.select().from(mediaFiles).where(eq(mediaFiles.sessionId, sessionId));
  }

  async updateMediaFile(id: string, updates: Partial<MediaFile>): Promise<MediaFile> {
    const [mediaFile] = await db
      .update(mediaFiles)
      .set(updates)
      .where(eq(mediaFiles.id, id))
      .returning();
    return mediaFile;
  }

  async getMediaFilesForDeletion(): Promise<MediaFile[]> {
    return await db
      .select()
      .from(mediaFiles)
      .where(sql`deletion_scheduled_at <= NOW()`);
  }

  async createFaceDetection(detectionData: Omit<FaceDetection, 'id' | 'createdAt'>): Promise<FaceDetection> {
    const [detection] = await db
      .insert(faceDetections)
      .values(detectionData)
      .returning();
    return detection;
  }

  async getFaceDetectionsByMedia(mediaFileId: string): Promise<FaceDetection[]> {
    return await db
      .select()
      .from(faceDetections)
      .where(eq(faceDetections.mediaFileId, mediaFileId));
  }

  async createFaceEmbedding(embeddingData: InsertFaceEmbedding): Promise<FaceEmbedding> {
    const [embedding] = await db
      .insert(faceEmbeddings)
      .values(embeddingData)
      .returning();
    return embedding;
  }

  async getFaceEmbeddingsByStudent(studentId: string): Promise<FaceEmbedding[]> {
    return await db
      .select()
      .from(faceEmbeddings)
      .where(eq(faceEmbeddings.studentId, studentId));
  }

  async getAllFaceEmbeddings(): Promise<FaceEmbedding[]> {
    return await db.select().from(faceEmbeddings);
  }

  async createAttendanceRecord(recordData: InsertAttendanceRecord): Promise<AttendanceRecord> {
    const [record] = await db
      .insert(attendanceRecords)
      .values(recordData)
      .returning();
    return record;
  }

  async getAttendanceBySession(sessionId: string): Promise<AttendanceRecord[]> {
    return await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.sessionId, sessionId));
  }

  async getUncertainAttendance(sessionId: string): Promise<AttendanceRecord[]> {
    return await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.sessionId, sessionId),
          eq(attendanceRecords.status, 'uncertain')
        )
      );
  }

  async updateAttendanceRecord(id: string, updates: Partial<AttendanceRecord>): Promise<AttendanceRecord> {
    const [record] = await db
      .update(attendanceRecords)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(attendanceRecords.id, id))
      .returning();
    return record;
  }

  async logAudit(logData: Omit<AuditLog, 'id' | 'timestamp'>): Promise<AuditLog> {
    const [log] = await db.insert(auditLogs).values(logData).returning();
    return log;
  }

  async recordMetric(metricData: Omit<SystemMetric, 'id' | 'recordedAt'>): Promise<SystemMetric> {
    const [metric] = await db.insert(systemMetrics).values(metricData).returning();
    return metric;
  }

  async getMetrics(sessionId?: string): Promise<SystemMetric[]> {
    const query = db.select().from(systemMetrics);
    
    if (sessionId) {
      return await query.where(eq(systemMetrics.sessionId, sessionId));
    }
    
    return await query.orderBy(desc(systemMetrics.recordedAt));
  }

  async enrollStudent(courseId: string, studentId: string): Promise<void> {
    await db.insert(courseEnrollments).values({ courseId, studentId });
  }

  async getEnrolledStudents(courseId: string): Promise<Student[]> {
    return await db
      .select({
        id: students.id,
        rollNumber: students.rollNumber,
        name: students.name,
        email: students.email,
        consentGiven: students.consentGiven,
        consentDate: students.consentDate,
        profileCompleted: students.profileCompleted,
        createdAt: students.createdAt,
        updatedAt: students.updatedAt,
      })
      .from(students)
      .innerJoin(courseEnrollments, eq(students.id, courseEnrollments.studentId))
      .where(eq(courseEnrollments.courseId, courseId));
  }

  async getDashboardStats(instructorId: string): Promise<{
    activeSessions: number;
    enrolledStudents: number;
    pendingReviews: number;
    accuracy: number;
  }> {
    // Get instructor's courses
    const instructorCourses = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.instructorId, instructorId));
    
    const courseIds = instructorCourses.map(c => c.id);
    
    if (courseIds.length === 0) {
      return { activeSessions: 0, enrolledStudents: 0, pendingReviews: 0, accuracy: 0 };
    }

    // Active sessions
    const [activeSessionsResult] = await db
      .select({ count: count() })
      .from(sessions)
      .where(
        and(
          sql`${sessions.courseId} = ANY(${courseIds})`,
          or(
            eq(sessions.status, 'pending'),
            eq(sessions.status, 'processing')
          )
        )
      );

    // Enrolled students
    const [enrolledStudentsResult] = await db
      .select({ count: count() })
      .from(courseEnrollments)
      .where(sql`${courseEnrollments.courseId} = ANY(${courseIds})`);

    // Pending reviews
    const [pendingReviewsResult] = await db
      .select({ count: count() })
      .from(attendanceRecords)
      .innerJoin(sessions, eq(attendanceRecords.sessionId, sessions.id))
      .where(
        and(
          sql`${sessions.courseId} = ANY(${courseIds})`,
          eq(attendanceRecords.reviewStatus, 'pending')
        )
      );

    // Calculate accuracy from recent metrics
    const recentAccuracyMetrics = await db
      .select({ value: systemMetrics.value })
      .from(systemMetrics)
      .where(eq(systemMetrics.metricType, 'precision'))
      .orderBy(desc(systemMetrics.recordedAt))
      .limit(10);

    const accuracy = recentAccuracyMetrics.length > 0
      ? recentAccuracyMetrics.reduce((sum, m) => sum + Number(m.value), 0) / recentAccuracyMetrics.length
      : 0;

    return {
      activeSessions: activeSessionsResult.count,
      enrolledStudents: enrolledStudentsResult.count,
      pendingReviews: pendingReviewsResult.count,
      accuracy: Math.round(accuracy * 1000) / 10, // Convert to percentage with 1 decimal
    };
  }
}

export const storage = new DatabaseStorage();
