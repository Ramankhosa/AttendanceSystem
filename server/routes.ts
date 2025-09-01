import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import { storage } from "./storage";
import { faceRecognitionService } from "./services/faceRecognition";
import { mediaProcessor } from "./services/mediaProcessor";
import { auditLogger } from "./services/auditLogger";
import { privacyCompliance } from "./services/privacyCompliance";
import { institutionalAPI } from "./services/institutionalAPI";
import {
  insertStudentSchema,
  insertSessionSchema,
  insertCourseSchema,
} from "@shared/schema";

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'video/mp4', 'video/mov'];
    cb(null, allowedTypes.includes(file.mimetype));
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Audit logging middleware
  app.use((req, res, next) => {
    res.on('finish', () => {
      if (req.url.startsWith('/api')) {
        auditLogger.log({
          userId: (req as any).user?.id,
          action: `${req.method} ${req.url}`,
          resourceType: 'api_endpoint',
          resourceId: req.url,
          details: {
            statusCode: res.statusCode,
            userAgent: req.get('User-Agent'),
          },
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
        });
      }
    });
    next();
  });

  // Dashboard stats endpoint
  app.get('/api/dashboard/stats/:instructorId', async (req, res) => {
    try {
      const { instructorId } = req.params;
      const stats = await storage.getDashboardStats(instructorId);
      res.json(stats);
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      res.status(500).json({ message: 'Failed to fetch dashboard stats' });
    }
  });

  // Course management
  app.get('/api/courses/instructor/:instructorId', async (req, res) => {
    try {
      const { instructorId } = req.params;
      const courses = await storage.getCoursesByInstructor(instructorId);
      res.json(courses);
    } catch (error) {
      console.error('Error fetching courses:', error);
      res.status(500).json({ message: 'Failed to fetch courses' });
    }
  });

  app.post('/api/courses', async (req, res) => {
    try {
      const courseData = insertCourseSchema.parse(req.body);
      const course = await storage.createCourse(courseData);
      
      await auditLogger.log({
        userId: courseData.instructorId,
        action: 'CREATE_COURSE',
        resourceType: 'course',
        resourceId: course.id,
        details: { courseName: course.name, courseCode: course.code },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.status(201).json(course);
    } catch (error) {
      console.error('Error creating course:', error);
      res.status(500).json({ message: 'Failed to create course' });
    }
  });

  // Session management
  app.get('/api/sessions/course/:courseId', async (req, res) => {
    try {
      const { courseId } = req.params;
      const sessions = await storage.getSessionsByCourse(courseId);
      res.json(sessions);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      res.status(500).json({ message: 'Failed to fetch sessions' });
    }
  });

  app.get('/api/sessions/recent/:instructorId', async (req, res) => {
    try {
      const { instructorId } = req.params;
      const limit = parseInt(req.query.limit as string) || 10;
      const sessions = await storage.getRecentSessions(instructorId, limit);
      res.json(sessions);
    } catch (error) {
      console.error('Error fetching recent sessions:', error);
      res.status(500).json({ message: 'Failed to fetch recent sessions' });
    }
  });

  app.post('/api/sessions', async (req, res) => {
    try {
      const sessionData = insertSessionSchema.parse(req.body);
      const session = await storage.createSession(sessionData);
      
      await auditLogger.log({
        action: 'CREATE_SESSION',
        resourceType: 'session',
        resourceId: session.id,
        details: { sessionName: session.name, courseId: session.courseId },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.status(201).json(session);
    } catch (error) {
      console.error('Error creating session:', error);
      res.status(500).json({ message: 'Failed to create session' });
    }
  });

  app.get('/api/sessions/:sessionId', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const session = await storage.getSession(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }
      res.json(session);
    } catch (error) {
      console.error('Error fetching session:', error);
      res.status(500).json({ message: 'Failed to fetch session' });
    }
  });

  // Media upload and processing
  app.post('/api/sessions/:sessionId/upload', upload.array('files'), async (req, res) => {
    try {
      const { sessionId } = req.params;
      const files = req.files as Express.Multer.File[];
      
      if (!files || files.length === 0) {
        return res.status(400).json({ message: 'No files uploaded' });
      }

      const session = await storage.getSession(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      const uploadedFiles = [];
      
      for (const file of files) {
        // Move file to permanent location
        const fileName = `${Date.now()}-${file.originalname}`;
        const filePath = path.join('uploads', sessionId, fileName);
        
        await fs.mkdir(path.dirname(filePath), { recursive: true });
        await fs.rename(file.path, filePath);
        
        // Save to database
        const mediaFile = await storage.createMediaFile({
          sessionId,
          fileName: file.originalname,
          filePath,
          fileSize: file.size,
          mimeType: file.mimetype,
        });
        
        uploadedFiles.push(mediaFile);
        
        // Start processing in background
        mediaProcessor.processMedia(mediaFile.id).catch(error => {
          console.error('Error processing media:', error);
        });
      }

      await auditLogger.log({
        action: 'UPLOAD_MEDIA',
        resourceType: 'media_file',
        resourceId: sessionId,
        details: { fileCount: files.length, totalSize: files.reduce((sum, f) => sum + f.size, 0) },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });

      res.status(201).json({ files: uploadedFiles });
    } catch (error) {
      console.error('Error uploading files:', error);
      res.status(500).json({ message: 'Failed to upload files' });
    }
  });

  // Get session media files
  app.get('/api/sessions/:sessionId/files', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const files = await storage.getMediaFilesBySession(sessionId);
      res.json(files);
    } catch (error) {
      console.error('Error fetching media files:', error);
      res.status(500).json({ message: 'Failed to fetch media files' });
    }
  });

  // Attendance review
  app.get('/api/sessions/:sessionId/attendance', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const attendance = await storage.getAttendanceBySession(sessionId);
      res.json(attendance);
    } catch (error) {
      console.error('Error fetching attendance:', error);
      res.status(500).json({ message: 'Failed to fetch attendance' });
    }
  });

  app.get('/api/sessions/:sessionId/uncertain', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const uncertainAttendance = await storage.getUncertainAttendance(sessionId);
      
      // Fetch additional data for review
      const reviewData = await Promise.all(uncertainAttendance.map(async (record) => {
        const faceDetection = record.faceDetectionId 
          ? await storage.getFaceDetectionsByMedia(record.faceDetectionId) 
          : null;
        const student = record.studentId 
          ? await storage.getStudent(record.studentId) 
          : null;
        
        return {
          ...record,
          faceDetection: faceDetection?.[0],
          suggestedStudent: student,
        };
      }));
      
      res.json(reviewData);
    } catch (error) {
      console.error('Error fetching uncertain attendance:', error);
      res.status(500).json({ message: 'Failed to fetch uncertain attendance' });
    }
  });

  app.put('/api/attendance/:recordId/review', async (req, res) => {
    try {
      const { recordId } = req.params;
      const { status, studentId, reviewNotes } = req.body;
      
      const updates = {
        status,
        studentId,
        reviewStatus: 'reviewed' as const,
        reviewNotes,
        reviewedAt: new Date(),
      };
      
      const record = await storage.updateAttendanceRecord(recordId, updates);
      
      await auditLogger.log({
        action: 'REVIEW_ATTENDANCE',
        resourceType: 'attendance_record',
        resourceId: recordId,
        details: { newStatus: status, reviewNotes },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.json(record);
    } catch (error) {
      console.error('Error reviewing attendance:', error);
      res.status(500).json({ message: 'Failed to review attendance' });
    }
  });

  // Student operations
  app.get('/api/students/roll/:rollNumber', async (req, res) => {
    try {
      const { rollNumber } = req.params;
      const student = await storage.getStudentByRollNumber(rollNumber);
      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }
      res.json(student);
    } catch (error) {
      console.error('Error fetching student:', error);
      res.status(500).json({ message: 'Failed to fetch student' });
    }
  });

  app.post('/api/students', async (req, res) => {
    try {
      // Handle consentDate conversion
      const requestBody = { ...req.body };
      if (requestBody.consentDate && typeof requestBody.consentDate === 'string') {
        requestBody.consentDate = new Date(requestBody.consentDate);
      }
      
      const studentData = insertStudentSchema.parse(requestBody);
      
      // Check if student already exists
      const existingStudent = await storage.getStudentByRollNumber(studentData.rollNumber);
      if (existingStudent) {
        return res.status(409).json({ message: 'Student with this roll number already exists' });
      }
      
      const student = await storage.createStudent(studentData);
      
      await auditLogger.log({
        action: 'CREATE_STUDENT_PROFILE',
        resourceType: 'student',
        resourceId: student.id,
        details: { rollNumber: student.rollNumber, name: student.name },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.status(201).json(student);
    } catch (error) {
      console.error('Error creating student:', error);
      res.status(500).json({ message: 'Failed to create student' });
    }
  });

  // Student photo upload for profile creation
  app.post('/api/students/:studentId/photos', upload.array('photos', 5), async (req, res) => {
    try {
      const { studentId } = req.params;
      const files = req.files as Express.Multer.File[];
      
      if (!files || files.length < 3) {
        return res.status(400).json({ message: 'Minimum 3 photos required' });
      }

      const student = await storage.getStudent(studentId);
      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }

      if (!student.consentGiven) {
        return res.status(400).json({ message: 'Consent not given' });
      }

      const embeddings = [];
      
      for (const file of files) {
        try {
          // Process face detection and embedding
          const faceData = await faceRecognitionService.processFaceImage(file.path);
          
          if (faceData.faces.length === 0) {
            continue; // Skip images without faces
          }

          // Take the best quality face from the image
          const bestFace = faceData.faces.reduce((best, current) => 
            current.quality > best.quality ? current : best
          );

          // Save embedding
          const embedding = await storage.createFaceEmbedding({
            studentId,
            embedding: bestFace.embedding,
            imageHash: faceData.imageHash,
            quality: bestFace.quality,
          });
          
          embeddings.push(embedding);
          
          // Clean up temporary file
          await fs.unlink(file.path);
        } catch (error) {
          console.error('Error processing face image:', error);
          await fs.unlink(file.path).catch(() => {}); // Clean up on error
        }
      }

      if (embeddings.length < 3) {
        return res.status(400).json({ 
          message: 'Could not extract sufficient face data. Please upload clearer photos.' 
        });
      }

      // Update student profile as completed
      await storage.updateStudent(studentId, { profileCompleted: true });

      await auditLogger.log({
        action: 'CREATE_FACE_PROFILE',
        resourceType: 'student',
        resourceId: studentId,
        details: { embeddingCount: embeddings.length },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });

      res.json({ embeddings: embeddings.length, message: 'Face profile created successfully' });
    } catch (error) {
      console.error('Error creating face profile:', error);
      res.status(500).json({ message: 'Failed to create face profile' });
    }
  });

  // Update student consent
  app.put('/api/students/:studentId/consent', async (req, res) => {
    try {
      const { studentId } = req.params;
      const { consentGiven } = req.body;
      
      const updates = {
        consentGiven,
        consentDate: consentGiven ? new Date() : null,
      };
      
      const student = await storage.updateStudent(studentId, updates);
      
      await auditLogger.log({
        action: 'UPDATE_CONSENT',
        resourceType: 'student',
        resourceId: studentId,
        details: { consentGiven },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.json(student);
    } catch (error) {
      console.error('Error updating consent:', error);
      res.status(500).json({ message: 'Failed to update consent' });
    }
  });

  // Export attendance data
  app.get('/api/sessions/:sessionId/export', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const session = await storage.getSession(sessionId);
      const attendance = await storage.getAttendanceBySession(sessionId);
      
      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      // Generate CSV data
      const csvHeaders = ['Roll Number', 'Student Name', 'Status', 'Confidence', 'Review Status'];
      const csvRows = [];
      
      for (const record of attendance) {
        const student = record.studentId ? await storage.getStudent(record.studentId) : null;
        csvRows.push([
          student?.rollNumber || 'Unknown',
          student?.name || 'Unknown',
          record.status,
          record.confidence || 'N/A',
          record.reviewStatus,
        ]);
      }

      const csvContent = [csvHeaders, ...csvRows]
        .map(row => row.map(field => `"${field}"`).join(','))
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${session.name}_attendance.csv"`);
      res.send(csvContent);

      await auditLogger.log({
        action: 'EXPORT_ATTENDANCE',
        resourceType: 'session',
        resourceId: sessionId,
        details: { recordCount: attendance.length },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
    } catch (error) {
      console.error('Error exporting attendance:', error);
      res.status(500).json({ message: 'Failed to export attendance' });
    }
  });

  // Privacy compliance - data deletion requests
  app.delete('/api/students/:studentId/data', async (req, res) => {
    try {
      const { studentId } = req.params;
      await privacyCompliance.deleteStudentData(studentId);
      
      await auditLogger.log({
        action: 'DELETE_STUDENT_DATA',
        resourceType: 'student',
        resourceId: studentId,
        details: { reason: 'Privacy compliance request' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.json({ message: 'Student data deleted successfully' });
    } catch (error) {
      console.error('Error deleting student data:', error);
      res.status(500).json({ message: 'Failed to delete student data' });
    }
  });

  // System metrics
  app.get('/api/metrics/:sessionId?', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const metrics = await storage.getMetrics(sessionId);
      res.json(metrics);
    } catch (error) {
      console.error('Error fetching metrics:', error);
      res.status(500).json({ message: 'Failed to fetch metrics' });
    }
  });

  // Institutional API Integration Routes
  app.post('/api/institutional/configure', async (req, res) => {
    try {
      const config = req.body;
      await institutionalAPI.initialize(config);
      res.json({ message: 'Institutional API configured successfully' });
    } catch (error) {
      console.error('Error configuring institutional API:', error);
      res.status(500).json({ message: 'Failed to configure institutional API' });
    }
  });

  app.post('/api/institutional/sync/students', async (req, res) => {
    try {
      const result = await institutionalAPI.syncStudents();
      res.json(result);
    } catch (error) {
      console.error('Error syncing students:', error);
      res.status(500).json({ message: 'Failed to sync students' });
    }
  });

  app.post('/api/institutional/export/attendance/:sessionId', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const result = await institutionalAPI.exportAttendance(sessionId);
      res.json(result);
    } catch (error) {
      console.error('Error exporting attendance:', error);
      res.status(500).json({ message: 'Failed to export attendance' });
    }
  });

  app.post('/api/institutional/sync/enrollments/:courseId', async (req, res) => {
    try {
      const { courseId } = req.params;
      const result = await institutionalAPI.syncCourseEnrollments(courseId);
      res.json(result);
    } catch (error) {
      console.error('Error syncing enrollments:', error);
      res.status(500).json({ message: 'Failed to sync enrollments' });
    }
  });

  app.get('/api/institutional/report', async (req, res) => {
    try {
      const report = await institutionalAPI.generateIntegrationReport();
      res.json(report);
    } catch (error) {
      console.error('Error generating integration report:', error);
      res.status(500).json({ message: 'Failed to generate report' });
    }
  });

  // Webhook endpoints for institutional system updates
  app.post('/api/webhooks/institutional', async (req, res) => {
    try {
      const signature = req.get('X-Webhook-Signature');
      const source = req.get('X-Webhook-Source') || 'unknown';
      
      // In production, verify webhook signature here
      
      await institutionalAPI.handleWebhook(req.body, source);
      res.status(200).json({ message: 'Webhook processed successfully' });
    } catch (error) {
      console.error('Error processing webhook:', error);
      res.status(500).json({ message: 'Failed to process webhook' });
    }
  });

  // Generic webhook endpoint for third-party integrations
  app.post('/api/webhooks/:source', async (req, res) => {
    try {
      const { source } = req.params;
      
      await auditLogger.log({
        action: 'WEBHOOK_RECEIVED',
        resourceType: 'webhook',
        details: { source, payload: req.body },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      });
      
      res.status(200).json({ message: 'Webhook received' });
    } catch (error) {
      console.error('Error handling webhook:', error);
      res.status(500).json({ message: 'Failed to handle webhook' });
    }
  });

  // Start privacy compliance cleanup job
  privacyCompliance.startCleanupJob();

  const httpServer = createServer(app);
  return httpServer;
}
