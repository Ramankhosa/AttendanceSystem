import { storage } from "../storage";
import { faceRecognitionService } from "./faceRecognition";
import { auditLogger } from "./auditLogger";

class MediaProcessor {
  private processingQueue: Map<string, Promise<void>> = new Map();

  async processMedia(mediaFileId: string): Promise<void> {
    // Prevent duplicate processing
    if (this.processingQueue.has(mediaFileId)) {
      return this.processingQueue.get(mediaFileId)!;
    }

    const processingPromise = this.doProcessMedia(mediaFileId);
    this.processingQueue.set(mediaFileId, processingPromise);

    try {
      await processingPromise;
    } finally {
      this.processingQueue.delete(mediaFileId);
    }
  }

  private async doProcessMedia(mediaFileId: string): Promise<void> {
    const startTime = Date.now();
    
    try {
      // Get media file info
      const mediaFile = await storage.updateMediaFile(mediaFileId, { status: 'processing' });
      
      // Get session info for settings
      const session = await storage.getSession(mediaFile.sessionId);
      if (!session) {
        throw new Error('Session not found');
      }

      // Get enrolled students and their embeddings for matching
      const course = await storage.getCourse(session.courseId);
      if (!course) {
        throw new Error('Course not found');
      }

      const enrolledStudents = await storage.getEnrolledStudents(course.id);
      const allEmbeddings = await storage.getAllFaceEmbeddings();
      
      // Filter embeddings for enrolled students only
      const knownEmbeddings = allEmbeddings
        .filter(emb => enrolledStudents.some(student => student.id === emb.studentId))
        .map(emb => ({
          studentId: emb.studentId,
          embedding: emb.embedding as number[],
        }));

      let faceResults;
      
      // Process based on file type
      if (mediaFile.mimeType.startsWith('image/')) {
        faceResults = [await faceRecognitionService.processFaceImage(mediaFile.filePath)];
      } else if (mediaFile.mimeType.startsWith('video/')) {
        faceResults = await faceRecognitionService.processVideo(mediaFile.filePath);
      } else {
        throw new Error('Unsupported media type');
      }

      // Process all detected faces
      const attendanceRecords = [];
      let totalFaces = 0;
      let matchedFaces = 0;
      let uncertainFaces = 0;

      for (const result of faceResults) {
        // Apply quality filter
        const filteredFaces = faceRecognitionService.applyQualityFilter(
          result.faces, 
          session.qualityFilterLevel as 'low' | 'medium' | 'high'
        );

        for (const face of filteredFaces) {
          totalFaces++;
          
          // Save face detection
          const detection = await storage.createFaceDetection({
            mediaFileId,
            boundingBox: face.boundingBox,
            embedding: face.embedding,
            confidence: face.confidence.toString(),
            quality: face.quality.toString(),
          });

          // Match against known faces
          if (knownEmbeddings.length > 0) {
            const match = await faceRecognitionService.matchFaces(face.embedding, knownEmbeddings);
            
            let finalStatus = match.status;
            let studentId = match.studentId || null;
            
            // Apply conservative threshold if enabled
            if (session.conservativeThreshold && match.confidence < 0.9) {
              finalStatus = 'uncertain';
            }

            // Create attendance record
            const attendanceRecord = await storage.createAttendanceRecord({
              sessionId: session.id,
              studentId,
              faceDetectionId: detection.id,
              status: finalStatus,
              confidence: match.confidence.toString(),
              reviewStatus: (finalStatus === 'uncertain' && session.mandatoryReview) ? 'pending' : 'reviewed',
            });

            attendanceRecords.push(attendanceRecord);

            if (finalStatus === 'present') {
              matchedFaces++;
            } else if (finalStatus === 'uncertain') {
              uncertainFaces++;
            }
          } else {
            // No known embeddings, mark as unknown
            const attendanceRecord = await storage.createAttendanceRecord({
              sessionId: session.id,
              studentId: null,
              faceDetectionId: detection.id,
              status: 'unknown',
              confidence: '0',
              reviewStatus: 'pending',
            });

            attendanceRecords.push(attendanceRecord);
          }
        }
      }

      // Update session status
      const needsReview = uncertainFaces > 0 && session.mandatoryReview;
      await storage.updateSession(session.id, {
        status: needsReview ? 'requires_review' : 'completed',
      });

      // Record metrics
      const processingTime = Date.now() - startTime;
      
      await storage.recordMetric({
        metricType: 'processing_time',
        value: processingTime.toString(),
        sessionId: session.id,
      });

      if (totalFaces > 0) {
        const precision = matchedFaces / totalFaces;
        await storage.recordMetric({
          metricType: 'precision',
          value: precision.toString(),
          sessionId: session.id,
        });

        const uncertainPercentage = uncertainFaces / totalFaces;
        await storage.recordMetric({
          metricType: 'uncertain_percentage',
          value: uncertainPercentage.toString(),
          sessionId: session.id,
        });
      }

      // Mark processing complete
      await storage.updateMediaFile(mediaFileId, { 
        status: 'processed',
        processedAt: new Date(),
      });

      // Log completion
      await auditLogger.log({
        action: 'PROCESS_MEDIA_COMPLETE',
        resourceType: 'media_file',
        resourceId: mediaFileId,
        details: {
          processingTime,
          totalFaces,
          matchedFaces,
          uncertainFaces,
          attendanceRecords: attendanceRecords.length,
        },
      });

      console.log(`Media processing completed for ${mediaFileId} in ${processingTime}ms`);
      
    } catch (error) {
      console.error('Error processing media:', error);
      
      // Mark as failed
      await storage.updateMediaFile(mediaFileId, { status: 'failed' });
      
      // Log error
      await auditLogger.log({
        action: 'PROCESS_MEDIA_ERROR',
        resourceType: 'media_file',
        resourceId: mediaFileId,
        details: { 
          error: error instanceof Error ? error.message : 'Unknown error',
          processingTime: Date.now() - startTime,
        },
      });
      
      throw error;
    }
  }

  async getProcessingStatus(mediaFileId: string): Promise<'pending' | 'processing' | 'completed' | 'failed'> {
    const mediaFile = await storage.updateMediaFile(mediaFileId, {});
    return mediaFile.status as any;
  }

  async getQueueLength(): Promise<number> {
    return this.processingQueue.size;
  }
}

export const mediaProcessor = new MediaProcessor();
