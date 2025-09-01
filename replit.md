# ClassCam Attend - Face Recognition Attendance System

## Overview

ClassCam Attend is a privacy-compliant facial recognition attendance system designed for educational institutions. The application provides two primary interfaces: an instructor dashboard for managing sessions and reviewing attendance, and a student portal for face recognition profile creation. The system processes images and videos to automatically detect and match student faces for attendance tracking, with built-in privacy safeguards and manual review capabilities for uncertain matches.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **UI Framework**: shadcn/ui components built on Radix UI primitives with Tailwind CSS for styling
- **Routing**: Wouter for client-side routing with dedicated pages for instructors and students
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Form Handling**: React Hook Form with Zod validation for type-safe form management
- **Design System**: Custom design tokens with CSS variables for theming and consistent styling

### Backend Architecture
- **Framework**: Express.js with TypeScript running on Node.js
- **API Design**: RESTful API with structured route handlers and middleware
- **File Processing**: Multer for handling media uploads with file type and size validation
- **Development Setup**: Vite middleware integration for hot module replacement in development
- **Error Handling**: Centralized error handling with structured API responses

### Database Architecture
- **ORM**: Drizzle ORM with PostgreSQL dialect for type-safe database operations
- **Database**: PostgreSQL (configured for Neon serverless) with connection pooling
- **Schema Design**: Relational schema with tables for users, students, courses, sessions, media files, face detections, attendance records, and audit logs
- **Data Relationships**: Foreign key relationships between courses, sessions, enrollments, and attendance records

### Face Recognition System
- **Processing Pipeline**: Mock face recognition service with interfaces for production integration
- **Detection Workflow**: Image/video processing → face detection → feature extraction → matching against enrolled students
- **Confidence Thresholds**: Conservative (0.85) and uncertain (0.65) thresholds for attendance classification
- **Quality Control**: Image quality assessment and filtering based on configurable quality levels

### Privacy and Compliance
- **Audit Logging**: Comprehensive audit trail for all face recognition operations and data access
- **Data Retention**: Configurable retention policies for media files and biometric data
- **Consent Management**: Student consent tracking and profile completion verification
- **Privacy Controls**: Built-in data deletion capabilities and compliance monitoring

### Session Management
- **Session Types**: Support for lectures, labs, and tutorials with customizable settings
- **Review Interface**: Manual review system for uncertain face matches with instructor approval
- **Media Processing**: Asynchronous processing queue for uploaded images and videos
- **Attendance Tracking**: Real-time attendance status with multiple classification states

## External Dependencies

### Core Technologies
- **Neon Database**: Serverless PostgreSQL for data persistence
- **Radix UI**: Headless UI components for accessibility and customization
- **TanStack Query**: Server state management and data synchronization
- **Drizzle ORM**: Type-safe database operations and migrations

### Development Tools
- **Vite**: Frontend build tool and development server
- **TypeScript**: Type safety across the entire application stack
- **Tailwind CSS**: Utility-first CSS framework for styling
- **ESBuild**: Fast JavaScript bundling for production builds

### Processing and Storage
- **Multer**: File upload handling and validation
- **Sharp** (implied): Image processing capabilities
- **File System**: Local file storage for uploaded media (configurable for cloud storage)

### Monitoring and Compliance
- **Node Cron**: Scheduled tasks for data cleanup and maintenance
- **WebSocket Support**: Real-time updates for processing status
- **Custom Audit System**: Internal logging and compliance tracking