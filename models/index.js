const Exams = require("./exams");
const ExamTimetable = require("./exam_timetable");
const Homework = require("./homework");
const HomeworkAssignment = require("./homeworkassignment");
const Student = require("./student");
const Class = require("./class");
const Subject = require("./subject");
const School = require("./school");
const InternalMark = require("./internal_marks");
const Mark = require("./marks");
const User = require("./user");
const Guardian = require("./guardian");
const Staff = require("./staff");
const staffsubject = require("./staffsubject");
const Attendance = require("./attendance");
const AttendanceMarked = require("./attendancemarked");
const Duty = require("./duty");
const DutyAssignment = require("./dutyassignment");
const Achievement = require("./achievement");
const StudentAchievement = require("./studentachievement");
const Payment = require("./payment");
const Invoice = require("./invoice");
const InvoiceStudent = require("./invoice_students");
const LeaveRequest = require("./leaverequest");
const News = require("./news");
const NewsImage = require("./newsimage");
const Notice = require("./notice");
const NoticeClass = require("./noticeclass");
const Message = require("./messages");
const Chat = require("./chat");
const Timetable = require("./timetables");
const TimetableSubstitution = require("./timetable_substitutions");
const StaffPermission = require("./staff_permissions");
const StaffAttendance = require("./staff_attendance");
const AccountDelete = require("./accountdelete");
const Syllabus = require("./syllabus");
const Driver = require("./tracker/driver");
const Vehicle = require("./tracker/vehicle");
const Stop = require("./tracker/stop");
const Routes = require("./tracker/routes");
const StopRoutes = require("./tracker/stop_route");
const LiveLocation = require("./tracker/livelocation");
const Session = require("./session");
const StudentTransfer = require("./student_transfer");
const SpecialClassStudent = require("./special_class_students");
const Event = require("./event");
const ParentNote = require("./parent_note");
const ParentNoteStudent = require("./parent_note_student");
const StudentsStopStatus = require("./tracker/students_stop_status");
const TransportLeave = require("./tracker/transport_leave");
const TransportInvoice = require("./transport_invoice");
const Competency = require("./assesment/competency");
const CompetencyIndicator = require("./assesment/competency_indicator");
const StudentCompetencyAssessment = require("./assesment/student_competency_assessment");
const CoScholasticArea = require("./assesment/co_scholastic_area");
const StudentCoScholasticAssessment = require("./assesment/student_co_scholastic_assessment");
const Otp = require("./otp");
// Relations

User.belongsTo(School, { foreignKey: "school_id" });
School.hasMany(User, { foreignKey: "school_id" });
// Associations
Class.belongsTo(School, { foreignKey: "school_id" });
Class.hasMany(Student, { foreignKey: "class_id" });

Homework.hasMany(HomeworkAssignment, { foreignKey: "homework_id" });
Homework.belongsTo(Class, { foreignKey: "class_id" });
Homework.belongsTo(Subject, { foreignKey: "subject_id" });
Homework.belongsTo(School, { foreignKey: "school_id" });
Homework.belongsTo(User, { foreignKey: "teacher_id" });

HomeworkAssignment.belongsTo(Homework, { foreignKey: "homework_id" });
HomeworkAssignment.belongsTo(Student, { foreignKey: "student_id" });

Attendance.hasMany(AttendanceMarked, { foreignKey: "attendance_id" });
Attendance.belongsTo(Class, { foreignKey: "class_id" });
Attendance.belongsTo(Subject, { foreignKey: "subject_id" });
Attendance.belongsTo(School, { foreignKey: "school_id" });
Attendance.belongsTo(User, { foreignKey: "teacher_id" });

AttendanceMarked.belongsTo(Attendance, { foreignKey: "attendance_id" });
AttendanceMarked.belongsTo(Student, { foreignKey: "student_id" });
Student.hasMany(AttendanceMarked, { foreignKey: "student_id" });

Staff.belongsTo(User, { foreignKey: "user_id" });
Staff.belongsTo(School, { foreignKey: "school_id" });
Staff.belongsTo(Class, { foreignKey: "class_id" });
Staff.hasMany(staffsubject, { foreignKey: "staff_id" });
User.hasOne(Staff, { foreignKey: "user_id" });

StaffPermission.belongsTo(User, { foreignKey: "user_id" });
User.hasOne(StaffPermission, { foreignKey: "user_id" });

StaffAttendance.belongsTo(User, { foreignKey: "staff_id" });
StaffAttendance.belongsTo(User, { foreignKey: "marked_by",as:"markedBy" });

User.hasOne(StaffAttendance, { foreignKey: "staff_id" });

staffsubject.belongsTo(Staff, { foreignKey: "staff_id" });
staffsubject.belongsTo(Subject, { foreignKey: "subject_id" });
Subject.hasMany(staffsubject, { foreignKey: "subject_id" });
Subject.belongsTo(Syllabus, { foreignKey: "syllabus_id" });
Subject.belongsTo(School, { foreignKey: "school_id" });

Syllabus.hasMany(Subject, { foreignKey: "syllabus_id" });
Syllabus.hasMany(School, { foreignKey: "syllabus_id" });
School.belongsTo(Syllabus, { foreignKey: "syllabus_id" });

Guardian.belongsTo(User, { foreignKey: "user_id" });

Duty.hasMany(DutyAssignment, { foreignKey: "duty_id" });
Duty.belongsTo(School, { foreignKey: "school_id" });
Duty.belongsTo(User,{ foreignKey: "recorded_by" });
DutyAssignment.belongsTo(Duty, { foreignKey: "duty_id" });
DutyAssignment.belongsTo(User, { foreignKey: "staff_id" });

Achievement.belongsToMany(Student, {
  through: StudentAchievement,
  foreignKey: "achievement_id",
  otherKey: "student_id",
});
Achievement.hasMany(StudentAchievement, { foreignKey: "achievement_id" });
Achievement.belongsTo(User,{ foreignKey: "recorded_by" });
StudentAchievement.belongsTo(Achievement, { foreignKey: "achievement_id" });
StudentAchievement.belongsTo(Student, { foreignKey: "student_id" });

Student.belongsTo(Class, { foreignKey: "class_id" });
Student.belongsTo(School, { foreignKey: "school_id" });
Student.belongsTo(User, { foreignKey: "guardian_id" });
User.hasMany(Student, { foreignKey: "guardian_id" });
User.hasOne(Guardian, { foreignKey: "user_id" });
Session.belongsTo(User, { foreignKey: "user_id" });
User.hasMany(Session, { foreignKey: "user_id" });

InternalMark.belongsTo(School, { foreignKey: "school_id" });
InternalMark.belongsTo(Class, { foreignKey: "class_id" });
InternalMark.belongsTo(Subject, { foreignKey: "subject_id" });
InternalMark.belongsTo(User, { foreignKey: "recorded_by" });
InternalMark.belongsTo(Exams, { foreignKey: "exam_id" });
InternalMark.belongsTo(User,{ foreignKey: "recorded_by" });

Exams.hasMany(InternalMark, { foreignKey: "exam_id" });
Exams.belongsTo(School, { foreignKey: "school_id" });
ExamTimetable.belongsTo(School, { foreignKey: "school_id" });
School.hasMany(ExamTimetable, { foreignKey: "school_id" });
ExamTimetable.belongsTo(Exams, { foreignKey: "exam_id" });
Exams.hasMany(ExamTimetable, { foreignKey: "exam_id" });
ExamTimetable.belongsTo(Subject, { foreignKey: "subject_id" });
Subject.hasMany(ExamTimetable, { foreignKey: "subject_id" });
ExamTimetable.belongsTo(User, { foreignKey: "recorded_by" });
InternalMark.hasMany(Mark, { foreignKey: "internal_id" });
Mark.belongsTo(InternalMark, { foreignKey: "internal_id" });
Mark.belongsTo(Student, { foreignKey: "student_id" });

Payment.belongsTo(School, { foreignKey: "school_id" });
Payment.belongsTo(Student, { foreignKey: "student_id" });
Payment.belongsTo(User, { as: "recorded", foreignKey: "recorded_by" });
Payment.belongsTo(User,{as: "updated", foreignKey: "updated_by" });
Payment.belongsTo(InvoiceStudent, { foreignKey: "invoice_student_id" });
Payment.belongsTo(TransportInvoice, { foreignKey: "transport_invoice_id" });
TransportInvoice.hasMany(Payment, { foreignKey: "transport_invoice_id" });

Invoice.belongsTo(School, { foreignKey: "school_id" });
Invoice.hasMany(InvoiceStudent, { foreignKey: "invoice_id" });
Invoice.belongsTo(User,{ foreignKey: "recorded_by" });
InvoiceStudent.belongsTo(Invoice, { foreignKey: "invoice_id" });
InvoiceStudent.belongsTo(Student, { foreignKey: "student_id" });
Student.hasMany(InvoiceStudent, { foreignKey: "student_id" });

TransportInvoice.belongsTo(School, { foreignKey: "school_id" });
School.hasMany(TransportInvoice, { foreignKey: "school_id" });
TransportInvoice.belongsTo(Student, { foreignKey: "student_id" });
Student.hasMany(TransportInvoice, { foreignKey: "student_id" });
TransportInvoice.belongsTo(Stop, { foreignKey: "stop_id" });
Stop.hasMany(TransportInvoice, { foreignKey: "stop_id" });

LeaveRequest.belongsTo(School, { foreignKey: "school_id" });
LeaveRequest.belongsTo(User, { foreignKey: "user_id" });
// LeaveRequest.belongsTo(User, { foreignKey: "approved_by" });
LeaveRequest.belongsTo(Student, { foreignKey: "student_id" });

News.belongsTo(School, { foreignKey: "school_id" });
News.belongsTo(User, { foreignKey: "user_id" });
// News.hasMany(NewsImage, { foreignKey: "news_id"});
// NewsImage.belongsTo(News, { foreignKey: "news_id" });
News.hasMany(NewsImage, {
  foreignKey: "news_id",
  as: "images",
});

NewsImage.belongsTo(News, {
  foreignKey: "news_id",
  as: "news",
});

Event.belongsTo(School, { foreignKey: "school_id" });
Event.belongsTo(User, { foreignKey: "recorded_by" });

ParentNote.belongsTo(School, { foreignKey: "school_id" });
ParentNote.belongsTo(User, { foreignKey: "recorded_by" });
ParentNote.hasMany(ParentNoteStudent, { foreignKey: "parentnote_id" });
ParentNoteStudent.belongsTo(ParentNote, { foreignKey: "parentnote_id" });
ParentNoteStudent.belongsTo(Student, { foreignKey: "student_id" });
Student.hasMany(ParentNoteStudent, { foreignKey: "student_id" });

// Notice associations
Notice.belongsTo(School, { foreignKey: "school_id" });
Notice.hasMany(NoticeClass, { foreignKey: "notice_id" });
Notice.belongsTo(User,{ foreignKey: "recorded_by" });
NoticeClass.belongsTo(Notice, { foreignKey: "notice_id" });
NoticeClass.belongsTo(Class, { foreignKey: "class_id" });

Timetable.belongsTo(School, { foreignKey: "school_id" });
Timetable.belongsTo(Class, { foreignKey: "class_id" });
Timetable.belongsTo(Subject, { foreignKey: "subject_id" });
Timetable.belongsTo(User, { foreignKey: "staff_id" });
Timetable.hasMany(TimetableSubstitution, { foreignKey: "timetable_id" });
TimetableSubstitution.belongsTo(School, { foreignKey: "school_id" });
TimetableSubstitution.belongsTo(Timetable, { foreignKey: "timetable_id" });
TimetableSubstitution.belongsTo(User, { foreignKey: "sub_staff_id" });
TimetableSubstitution.belongsTo(Subject, { foreignKey: "subject_id" });

AccountDelete.belongsTo(User, { foreignKey: "user_id" });

SpecialClassStudent.belongsTo(Class, { foreignKey: "class_id" });
SpecialClassStudent.belongsTo(Student, { foreignKey: "student_id" });
Student.hasMany(SpecialClassStudent, { foreignKey: "student_id" });
Class.hasMany(SpecialClassStudent, { foreignKey: "class_id" });

User.hasMany(Vehicle, { foreignKey: "driver_id", as: "vehicles" });
Vehicle.belongsTo(User, { foreignKey: "driver_id", as: "driver" });

Driver.belongsTo(User, { foreignKey: "user_id", as: "user" });
User.hasMany(Driver, { foreignKey: "user_id", as: "drivers" });
// Route <-> Stop association through the stop_routes junction table.
Routes.belongsToMany(Stop, {
  through: StopRoutes,
  foreignKey: "route_id",
  otherKey: "stop_id",
  as: "stops",
});
Stop.belongsToMany(Routes, {
  through: StopRoutes,
  foreignKey: "stop_id",
  otherKey: "route_id",
  as: "routes",
});
Stop.hasMany(StopRoutes, { foreignKey: "stop_id" });
StopRoutes.belongsTo(Stop, { foreignKey: "stop_id" });
StopRoutes.belongsTo(Routes, { foreignKey: "route_id" });
Stop.belongsTo(User,{ foreignKey: "recorded_by" });


// Stop → Student
Stop.hasMany(Student, {
  foreignKey: "stop_id",
  as: "students",
});

Student.belongsTo(Stop, {
  foreignKey: "stop_id",
  as: "stop",
});

Student.belongsTo(Routes, {
  foreignKey: "route_id",
  as: "routes",
});

Student.belongsTo(Routes, {
  foreignKey: "drop_route_id",
  as: "dropRoute",
});

// Route ↔ Student
Routes.hasMany(Student, { foreignKey: "drop_route_id", as: "dropStudents" }); 
Routes.hasMany(Student, { foreignKey: "route_id", as: "students" }); 
Routes.belongsTo(Vehicle, {
  foreignKey: "vehicle_id",
  as: "vehicle",
});
Routes.belongsTo(Routes, {
  foreignKey: "pickId",
  as: "pickupRoute",
});
Routes.hasMany(Routes, {
  foreignKey: "pickId",
  as: "dropRoutes",
});

Vehicle.hasMany(Routes, {foreignKey: "vehicle_id"});
Routes.belongsTo(User, {foreignKey: "driver_id", as: "driver"});
User.hasMany(Routes, {foreignKey: "driver_id", as: "routes"});
Routes.belongsTo(School, {
  foreignKey: "school_id",
  as: "school",
});
LiveLocation.belongsTo(User, {
  foreignKey: "user_id",
});
User.hasMany(LiveLocation, {
  foreignKey: "user_id",
})
LiveLocation.belongsTo(Routes, {
  foreignKey: "route_id",
});
Routes.hasMany(LiveLocation, {
  foreignKey: "route_id",
});
LiveLocation.belongsTo(Stop, {
  foreignKey: "stop_id",
});
Stop.hasMany(LiveLocation, {
  foreignKey: "stop_id",
});
LiveLocation.hasMany(StudentsStopStatus, {
  foreignKey: "livelocation_id",
});
StudentsStopStatus.belongsTo(LiveLocation, {
  foreignKey: "livelocation_id",
})
StudentsStopStatus.belongsTo(Student, {
  foreignKey: "student_id",
});
Student.hasMany(StudentsStopStatus, {
  foreignKey: "student_id",
})

// Transport Leave associations
TransportLeave.belongsTo(School, {
  foreignKey: "school_id",
  as: "school",
});
School.hasMany(TransportLeave, {
  foreignKey: "school_id",
  as: "transportLeaves",
});
TransportLeave.belongsTo(Student, {
  foreignKey: "student_id",
  as: "student",
});
Student.hasMany(TransportLeave, {
  foreignKey: "student_id",
  as: "transportLeaves",
});
TransportLeave.belongsTo(User, {
  foreignKey: "created_by",
  as: "creator",
});
TransportLeave.belongsTo(User, {
  foreignKey: "reviewed_by",
  as: "reviewer",
});
  
StudentTransfer.belongsTo(Student, { foreignKey: "student_id" });
StudentTransfer.belongsTo(School, {
  foreignKey: "from_school_id",
  as: "FromSchool",
});
StudentTransfer.belongsTo(School, {
  foreignKey: "to_school_id",
  as: "ToSchool",
});
StudentTransfer.belongsTo(User, { foreignKey: "user_id", as: "Requester" });
StudentTransfer.belongsTo(User, { foreignKey: "reviewed_by", as: "Reviewer" });
Student.hasMany(StudentTransfer, { foreignKey: "student_id" });

// Competency & Assessment associations
Competency.hasMany(CompetencyIndicator, {
  foreignKey: "competency_id",
  onDelete: "CASCADE",
});
CompetencyIndicator.belongsTo(Competency, {
  foreignKey: "competency_id",
});

Competency.hasMany(StudentCompetencyAssessment, {
  foreignKey: "competency_id",
});
StudentCompetencyAssessment.belongsTo(Competency, {
  foreignKey: "competency_id",
});

CompetencyIndicator.hasMany(StudentCompetencyAssessment, {
  foreignKey: "indicator_id",
});
StudentCompetencyAssessment.belongsTo(CompetencyIndicator, {
  foreignKey: "indicator_id",
});

StudentCompetencyAssessment.belongsTo(School, {
  foreignKey: "school_id",
});
School.hasMany(StudentCompetencyAssessment, {
  foreignKey: "school_id",
});

StudentCompetencyAssessment.belongsTo(Student, {
  foreignKey: "student_id",
});
Student.hasMany(StudentCompetencyAssessment, {
  foreignKey: "student_id",
});

StudentCompetencyAssessment.belongsTo(Exams, {
  foreignKey: "exam_id",
});
Exams.hasMany(StudentCompetencyAssessment, {
  foreignKey: "exam_id",
});

StudentCompetencyAssessment.belongsTo(User, {
  foreignKey: "recorded_by",
  as: "Recorder",
});

// Co-Scholastic Area & Assessment associations
CoScholasticArea.belongsTo(School, { foreignKey: "school_id" });
School.hasMany(CoScholasticArea, { foreignKey: "school_id" });

CoScholasticArea.hasMany(StudentCoScholasticAssessment, {
  foreignKey: "area_id",
  onDelete: "CASCADE",
});
StudentCoScholasticAssessment.belongsTo(CoScholasticArea, {foreignKey: "area_id",});
StudentCoScholasticAssessment.belongsTo(School, {foreignKey: "school_id",});
School.hasMany(StudentCoScholasticAssessment, {foreignKey: "school_id",});
StudentCoScholasticAssessment.belongsTo(Student, {foreignKey: "student_id",});
Student.hasMany(StudentCoScholasticAssessment, {foreignKey: "student_id",});
StudentCoScholasticAssessment.belongsTo(Exams, {foreignKey: "exam_id",});
Exams.hasMany(StudentCoScholasticAssessment, {foreignKey: "exam_id",});
StudentCoScholasticAssessment.belongsTo(User, {foreignKey: "recorded_by",});

// Chat Association 
Message.belongsTo(Chat, {foreignKey: "chat_id",});
Chat.hasMany(Message, {foreignKey: "chat_id",});
Message.belongsTo(User, {foreignKey: "sender_id",as:"sender",});
Message.belongsTo(User, {foreignKey: "receiver_id",as:"receiver",});
Message.belongsTo(Student, {foreignKey: "student_id",});
Student.hasMany(Message, {foreignKey: "student_id",});

Chat.belongsTo(User, {foreignKey: "user1_id",as:"user1",});
Chat.belongsTo(User, {foreignKey: "user2_id",as:"user2",});

User.hasMany(Message, {foreignKey: "sender_id",});
User.hasMany(Message, {foreignKey: "receiver_id",});


module.exports = {
  Exams,
  Homework,
  HomeworkAssignment,
  Student,
  Class,
  Subject,
  School,
  InternalMark,
  Mark,
  User,
  Guardian,
  Staff,
  Attendance,
  AttendanceMarked,
  Achievement,
  StudentAchievement,
  Payment,
  LeaveRequest,
  News,
  NewsImage,
  Notice,
  NoticeClass,
  Message,
  Chat,
  Timetable,
  TimetableSubstitution,
  staffsubject,
  Attendance,
  Duty,
  DutyAssignment,
  Driver,
  Vehicle,
  Stop,
  Routes,
  TransportLeave,
  Session,
  StudentTransfer,
  ExamTimetable,
  Invoice,
  InvoiceStudent,
  TransportInvoice,
  Competency,
  CompetencyIndicator,
  StudentCompetencyAssessment,
  CoScholasticArea,
  StudentCoScholasticAssessment,
  Otp,
};
