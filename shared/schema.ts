import { sql, relations } from 'drizzle-orm';
import {
  pgTable,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  decimal,
  jsonb,
  index,
  serial
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table for authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role").notNull().default("instructor"), // instructor or student
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Students table for face recognition profiles
export const students = pgTable("students", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rollNumber: varchar("roll_number").notNull().unique(),
  name: varchar("name").notNull(),
  email: varchar("email").notNull(),
  consentGiven: boolean("consent_given").notNull().default(false),
  consentDate: timestamp("consent_date"),
  profileCompleted: boolean("profile_completed").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Courses table
export const courses = pgTable("courses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: varchar("code").notNull().unique(),
  name: varchar("name").notNull(),
  instructorId: varchar("instructor_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Face embeddings for recognition
export const faceEmbeddings = pgTable("face_embeddings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  studentId: varchar("student_id").notNull(),
  embedding: jsonb("embedding").notNull(), // Face embedding vector
  imageHash: varchar("image_hash"), // For deduplication
  quality: decimal("quality", { precision: 5, scale: 2 }), // Image quality score
  createdAt: timestamp("created_at").defaultNow(),
  retentionPolicy: varchar("retention_policy").default("course_completion"),
});

// Attendance sessions
export const sessions = pgTable("sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  courseId: varchar("course_id").notNull(),
  sessionType: varchar("session_type").notNull(), // lecture, lab, tutorial
  sessionDate: timestamp("session_date").notNull(),
  status: varchar("status").notNull().default("pending"), // pending, processing, completed, requires_review
  conservativeThreshold: boolean("conservative_threshold").default(true),
  mandatoryReview: boolean("mandatory_review").default(true),
  qualityFilterLevel: varchar("quality_filter_level").default("medium"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Media files uploaded for processing
export const mediaFiles = pgTable("media_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  fileName: varchar("file_name").notNull(),
  filePath: varchar("file_path").notNull(),
  fileSize: integer("file_size").notNull(),
  mimeType: varchar("mime_type").notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  processedAt: timestamp("processed_at"),
  deletionScheduledAt: timestamp("deletion_scheduled_at"), // Auto-delete after 30 days
  status: varchar("status").default("uploaded"), // uploaded, processing, processed, failed
});

// Face detections from media
export const faceDetections = pgTable("face_detections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  mediaFileId: varchar("media_file_id").notNull(),
  boundingBox: jsonb("bounding_box").notNull(), // Face coordinates
  embedding: jsonb("embedding").notNull(),
  confidence: decimal("confidence", { precision: 5, scale: 2 }).notNull(),
  quality: decimal("quality", { precision: 5, scale: 2 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Attendance records
export const attendanceRecords = pgTable("attendance_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  studentId: varchar("student_id"),
  faceDetectionId: varchar("face_detection_id"),
  status: varchar("status").notNull(), // present, absent, uncertain, unknown, false_detection
  confidence: decimal("confidence", { precision: 5, scale: 2 }),
  reviewStatus: varchar("review_status").default("pending"), // pending, reviewed, confirmed
  reviewedBy: varchar("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
  reviewNotes: text("review_notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Audit logs for compliance
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id"),
  action: varchar("action").notNull(),
  resourceType: varchar("resource_type").notNull(),
  resourceId: varchar("resource_id"),
  details: jsonb("details"),
  ipAddress: varchar("ip_address"),
  userAgent: text("user_agent"),
  timestamp: timestamp("timestamp").defaultNow(),
}, (table) => [
  index("audit_logs_user_id_idx").on(table.userId),
  index("audit_logs_action_idx").on(table.action),
  index("audit_logs_timestamp_idx").on(table.timestamp),
]);

// Course enrollments
export const courseEnrollments = pgTable("course_enrollments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  courseId: varchar("course_id").notNull(),
  studentId: varchar("student_id").notNull(),
  enrolledAt: timestamp("enrolled_at").defaultNow(),
});

// System metrics for monitoring
export const systemMetrics = pgTable("system_metrics", {
  id: serial("id").primaryKey(),
  metricType: varchar("metric_type").notNull(), // precision, recall, processing_time, etc.
  value: decimal("value", { precision: 10, scale: 4 }).notNull(),
  sessionId: varchar("session_id"),
  recordedAt: timestamp("recorded_at").defaultNow(),
}, (table) => [
  index("system_metrics_type_idx").on(table.metricType),
  index("system_metrics_session_idx").on(table.sessionId),
]);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  courses: many(courses),
}));

export const studentsRelations = relations(students, ({ many }) => ({
  embeddings: many(faceEmbeddings),
  attendanceRecords: many(attendanceRecords),
  enrollments: many(courseEnrollments),
}));

export const coursesRelations = relations(courses, ({ one, many }) => ({
  instructor: one(users, {
    fields: [courses.instructorId],
    references: [users.id],
  }),
  sessions: many(sessions),
  enrollments: many(courseEnrollments),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  course: one(courses, {
    fields: [sessions.courseId],
    references: [courses.id],
  }),
  mediaFiles: many(mediaFiles),
  attendanceRecords: many(attendanceRecords),
}));

export const mediaFilesRelations = relations(mediaFiles, ({ one, many }) => ({
  session: one(sessions, {
    fields: [mediaFiles.sessionId],
    references: [sessions.id],
  }),
  faceDetections: many(faceDetections),
}));

export const faceDetectionsRelations = relations(faceDetections, ({ one, many }) => ({
  mediaFile: one(mediaFiles, {
    fields: [faceDetections.mediaFileId],
    references: [mediaFiles.id],
  }),
  attendanceRecords: many(attendanceRecords),
}));

export const attendanceRecordsRelations = relations(attendanceRecords, ({ one }) => ({
  session: one(sessions, {
    fields: [attendanceRecords.sessionId],
    references: [sessions.id],
  }),
  student: one(students, {
    fields: [attendanceRecords.studentId],
    references: [students.id],
  }),
  faceDetection: one(faceDetections, {
    fields: [attendanceRecords.faceDetectionId],
    references: [faceDetections.id],
  }),
}));

export const faceEmbeddingsRelations = relations(faceEmbeddings, ({ one }) => ({
  student: one(students, {
    fields: [faceEmbeddings.studentId],
    references: [students.id],
  }),
}));

export const courseEnrollmentsRelations = relations(courseEnrollments, ({ one }) => ({
  course: one(courses, {
    fields: [courseEnrollments.courseId],
    references: [courses.id],
  }),
  student: one(students, {
    fields: [courseEnrollments.studentId],
    references: [students.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertStudentSchema = createInsertSchema(students).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCourseSchema = createInsertSchema(courses).omit({
  id: true,
  createdAt: true,
});

export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMediaFileSchema = createInsertSchema(mediaFiles).omit({
  id: true,
  uploadedAt: true,
});

export const insertAttendanceRecordSchema = createInsertSchema(attendanceRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFaceEmbeddingSchema = createInsertSchema(faceEmbeddings).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Student = typeof students.$inferSelect;
export type InsertStudent = z.infer<typeof insertStudentSchema>;
export type Course = typeof courses.$inferSelect;
export type InsertCourse = z.infer<typeof insertCourseSchema>;
export type Session = typeof sessions.$inferSelect;
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type MediaFile = typeof mediaFiles.$inferSelect;
export type InsertMediaFile = z.infer<typeof insertMediaFileSchema>;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type InsertAttendanceRecord = z.infer<typeof insertAttendanceRecordSchema>;
export type FaceEmbedding = typeof faceEmbeddings.$inferSelect;
export type InsertFaceEmbedding = z.infer<typeof insertFaceEmbeddingSchema>;
export type FaceDetection = typeof faceDetections.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type SystemMetric = typeof systemMetrics.$inferSelect;
