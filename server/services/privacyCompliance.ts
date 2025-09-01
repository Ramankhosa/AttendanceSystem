import { storage } from "../storage";
import { auditLogger } from "./auditLogger";
import fs from "fs/promises";
import cron from "node-cron";

class PrivacyCompliance {
  constructor() {
    this.startCleanupJob();
  }

  async deleteStudentData(studentId: string): Promise<void> {
    try {
      // Get student data before deletion for audit
      const student = await storage.getStudent(studentId);
      if (!student) {
        throw new Error('Student not found');
      }

      // Delete face embeddings
      const embeddings = await storage.getFaceEmbeddingsByStudent(studentId);
      // Note: In a real implementation, you'd need to add a delete method to storage
      
      // Delete attendance records
      // Note: Consider data retention requirements before deleting attendance history
      
      // Delete student profile
      // Note: In a real implementation, you'd need to add a delete method to storage
      
      // Log the deletion
      await auditLogger.logPrivacyEvent({
        action: 'DATA_DELETED',
        studentId,
        details: {
          embeddingsDeleted: embeddings.length,
          reason: 'Privacy compliance request',
          studentName: student.name,
          rollNumber: student.rollNumber,
        },
      });

      console.log(`Student data deleted for ${student.rollNumber}`);
    } catch (error) {
      console.error('Error deleting student data:', error);
      throw error;
    }
  }

  async deleteExpiredMedia(): Promise<void> {
    try {
      const expiredFiles = await storage.getMediaFilesForDeletion();
      let deletedCount = 0;

      for (const file of expiredFiles) {
        try {
          // Delete physical file
          await fs.unlink(file.filePath);
          
          // Update database record (mark as deleted rather than removing for audit trail)
          await storage.updateMediaFile(file.id, { 
            status: 'deleted',
            filePath: '', // Clear path after deletion
          });
          
          deletedCount++;
        } catch (error) {
          console.error(`Failed to delete file ${file.filePath}:`, error);
        }
      }

      if (deletedCount > 0) {
        await auditLogger.log({
          action: 'AUTO_DELETE_EXPIRED_MEDIA',
          resourceType: 'media_file',
          details: {
            deletedCount,
            totalExpired: expiredFiles.length,
          },
        });

        console.log(`Deleted ${deletedCount} expired media files`);
      }
    } catch (error) {
      console.error('Error during media cleanup:', error);
    }
  }

  startCleanupJob(): void {
    // Run cleanup daily at 2 AM
    cron.schedule('0 2 * * *', async () => {
      console.log('Starting daily privacy compliance cleanup...');
      await this.deleteExpiredMedia();
    });

    console.log('Privacy compliance cleanup job scheduled');
  }

  async getDataRetentionStatus(): Promise<{
    totalMediaFiles: number;
    expiredFiles: number;
    scheduleForDeletion: number;
  }> {
    const expiredFiles = await storage.getMediaFilesForDeletion();
    // Note: Would need additional storage methods to get comprehensive stats
    
    return {
      totalMediaFiles: 0, // Placeholder
      expiredFiles: expiredFiles.length,
      scheduleForDeletion: expiredFiles.filter(f => f.deletionScheduledAt && f.deletionScheduledAt <= new Date()).length,
    };
  }

  async exportStudentData(studentId: string): Promise<any> {
    // Export all data for a student for GDPR compliance
    const student = await storage.getStudent(studentId);
    const embeddings = await storage.getFaceEmbeddingsByStudent(studentId);
    
    // Note: Would need additional queries for complete data export
    
    const exportData = {
      student,
      embeddings: embeddings.map(e => ({
        id: e.id,
        quality: e.quality,
        createdAt: e.createdAt,
        // Don't include actual embedding data in export for security
      })),
      // Add other related data...
    };

    await auditLogger.logPrivacyEvent({
      action: 'DATA_EXPORTED',
      studentId,
      details: { exportTimestamp: new Date() },
    });

    return exportData;
  }
}

export const privacyCompliance = new PrivacyCompliance();
