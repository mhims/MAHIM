export type CoverLanguage = 'bn' | 'en';

export type CoverTemplateId = 'website_dot' | 'academic' | 'classic' | 'boxed';

export type IdLabelType = 'class_roll' | 'student_id' | 'roll';

export type TermLabelType = 'year' | 'semester' | 'both';

export type CourseNameDisplay = 'both' | 'bn' | 'en';

export interface GroupMember {
  id: string;
  name: string;
  idValue: string;
  regNo: string;
}

export interface CoverPageFormData {
  language: CoverLanguage;
  template: CoverTemplateId;

  // Document & Course Info
  docType: string;
  assignmentNo: string;
  topic: string;
  courseCode: string;
  courseTitleBn: string;
  courseTitleEn: string;
  courseDisplay: CourseNameDisplay;

  // Submitted To
  teacherName: string;
  teacherDesignation: string;
  teacherDepartment: string;

  // Submitted By
  studentName: string;
  idLabelType: IdLabelType;
  customIdLabel?: string;
  idValue: string;
  regNo: string;
  session: string;
  termLabelType: TermLabelType;
  termValue: string;
  attachedCampus: string;

  // Submission Date
  submissionDate: string;

  // Group / Multi-Student Assignment Support
  isGroupAssignment: boolean;
  groupMembers: GroupMember[];
}
