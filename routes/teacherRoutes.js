const express = require("express");
const router = express.Router();
const teacherController = require("../controllers/teacherController");
const commonController = require("../controllers/commonController");
const reportController = require("../controllers/reportController");
const selectionListController = require("../controllers/selectionListController");
const messageController = require("../controllers/messageController");
const { upload, uploadWithErrorHandler } = require("../middlewares/upload");
const { storageUploadMiddleware } = require("../middlewares/storageUploads");

const {
  verifyTeacherOrStaff,staffAccess
} = require("../middlewares/teacherMiddleware");

const staffAllowedRoutes = [
  "/getSchoolDetails",
  "/duties",
  "/updateAssignedDuty",
  "/leaveRequest",
  "/getLeaveTypes",
  "/getLatestNotices",
  "/getLatestEvents",
  "/getLatestNews",
  "/getAchievementsBySchool",
  "/getAchievementById",
  "/todayAttendanceStatus",
  "/markSelfAttendance",
  "/markCheckOutSelfAttendance",
  "/getMyStaffAttendance",
  "/getProfileDetails",
  "/updateProfileDetails",
  "/changePassword",
  "/updateFcmToken",
  "/updateDp",
  "/getMyPrfileAndSchoolDetails",
];

router.use(verifyTeacherOrStaff);
router.use((req, res, next) => {
  const user = req.user;
  if (user && user.role === "staff") {
    const path = req.path;
    const isGetAchievementById = req.method === "GET" && /^\/achievements\/\d+$/.test(path);
    const allowed = isGetAchievementById || staffAllowedRoutes.some((route) =>
      path === route || path.startsWith(`${route}/`),
    );

    if (!allowed) {
      return res.status(403).json({
        message: "Forbidden: Staff cannot access this teacher route",
      });
    }
  }
  next();
});

router.get("/getExams", teacherController.getExams);
// Exam Timetable
router.get("/getAllExamTimeTablebyStandard", teacherController.getAllExamTimeTablebyStandard);
router.get("/examtimetableById/:id", teacherController.examtimetableById);
router.get("/getExamTimeTablesByOwnSubjects", teacherController.getExamTimeTablesByOwnSubjects);
// Internal Exam
router.post("/internalmarks", teacherController.createInternalMarkWithMarks);
router.post("/checkExistingInternal", teacherController.checkExistingInternal);
router.get("/internalmarks/:id", teacherController.getInternalMarksById);
router.put("/internalmarks/:id", teacherController.updateInternalMark);
router.delete("/internalmarks/:id", teacherController.deleteInternalMark);
router.delete("/deleteTermMark/:id", teacherController.deleteTermMark);
router.get("/getInternalMarksByIdWithSubject/:id", teacherController.getInternalMarksByIdWithSubject);
router.post("/createNewMarksByInternalId/:internal_id", teacherController.createNewMarksByInternalId);
router.delete("/deleteMarkById/:mark_id", teacherController.deleteMarkById);  
router.put("/updateMark/:mark_id", teacherController.updateMark);
router.put("/bulkUpdateMarks", teacherController.bulkUpdateMarks);
router.get("/myMultiTeacherSubjectInternalMarks", teacherController.getMultiTeacherSubjectInternalMarks);
router.get("/getClassWaiseTermMarksPdf", reportController.getClassWaiseTermMarksPdf);
router.get("/getProgressReportByStudentId/:student_id", reportController.getProgressReportByStudentId);
router.get("/getMissingStudentsFromClassByInternalMarkId/:id", teacherController.getMissingStudentsFromClassByInternalMarkId);
router.post("/getMissingStudentsListfromClassId/:class_id", teacherController.getMissingStudentsListfromClassId);

router.get(
  "/getInternalMarkByRecordedBy",
  teacherController.getInternalMarkByRecordedBy,
);
router.get("/getExamMarkByRecordedBy", teacherController.getExamMarkByRecordedBy);
router.get(
  "/getTrashedInternalMarkByRecordedBy",
  teacherController.getTrashedInternalMarkByRecordedBy);
router.get(
  "/getTrashedExamMarkByRecordedBy",
  teacherController.getTrashedExamMarkByRecordedBy);
router.patch(
  "/restoreInternalMark/:id",
  teacherController.restoreInternalMark);
router.delete(
  "/permanentDeleteInternalMarks/:id",
  teacherController.permanentDeleteInternalMarks,
);
router.delete(
  "/permanentDeleteTermMarks/:id",
  teacherController.permanentDeleteTermMarks,
);
router.get(
    "/getMissingStudentsfromClassByHomeworkId/:id",
    teacherController.getMissingStudentsfromClassByHomeworkId,
  );
//my class exam mark
router.get("/getMyClassExamMark",teacherController.getMyClassExamMark);
router.get("/getMyClassInternalMark",teacherController.getMyClassInternalMark);

// Homework
router.post(
  "/homeworks",
  uploadWithErrorHandler(upload.single("file")),
  storageUploadMiddleware("homeworks"),
  teacherController.createHomeworkWithAssignments,
);
router.get("/homeworks", teacherController.getAllHomework);
router.get("/homeworks/:id", teacherController.getHomeworkById);
router.put(
  "/homeworks/:id",
  uploadWithErrorHandler(upload.single("file")),
  storageUploadMiddleware("homeworks"),
  teacherController.updateHomework,
);
router.delete("/homeworks/:id", teacherController.deleteHomework);
router.patch("/homeworks/:id", teacherController.restoreHomework);
router.delete(
  "/permanentDeleteHomework/:id",
  teacherController.permanentDeleteHomework,
);
router.put(
  "/updateHomeworkAssignment/:id",
  uploadWithErrorHandler(upload.single("file")),
  storageUploadMiddleware("homeworks"),
  teacherController.updateHomeworkAssignment,
);
router.post(
  "/createNewHomeworkAssignment/:homework_id",
  teacherController.createNewHomeworkAssignment,
);
router.delete(
  "/deleteHomeworkAssignment/:id",
  teacherController.deleteHomeworkAssignment,
);

router.put(
  "/bulkUpdateHomeworkAssignments/",
  teacherController.bulkUpdateHomeworkAssignments,
);
router.get(
  "/getHomeworkAssignmentById/:id",
  teacherController.getHomeworkAssignmentById,
);
router.get("/getHomeworkByTeacher/", teacherController.getHomeworkByTeacher);
router.get("/getMyClassHomework", teacherController.getMyClassHomework);
// Attendance
router.post("/attendance", teacherController.createAttendance);
router.get("/attendance", teacherController.getAllAttendance);
router.put("/attendance/:id", teacherController.updateAttendance);
router.get("/attendance/:id", teacherController.getAttendanceById);
router.get(
  "/getTrashedAttendanceByTeacher/",
  teacherController.getTrashedAttendanceByTeacher,
);
router.get("/getAttendanceByTeacher/", teacherController.getAttendanceByTeacher);
router.delete("/attendance/:id", teacherController.deleteAttendance);
router.patch("/attendance/:id", teacherController.restoreAttendance);
router.put(
  "updateAttendanceMarkedById/:id",
  teacherController.updateAttendanceMarkedById,
);
router.delete(
  "/permanentDeleteAttendance/:id",
  teacherController.permanentDeleteAttendance,
);
router.put(
  "/bulkUpdateAttendanceById/:attendance_id",
  teacherController.bulkUpdateAttendanceById,
);
router.get(
  "/getAttendanceByclassIdAndDate",
  teacherController.getAttendanceByclassIdAndDate,
);
router.get(
  "/getAllClassesAttendanceStatus",
  teacherController.getAllClassesAttendanceStatus,
);
//duty
router.get("/duties", teacherController.getAllDuties);
router.get("/duties/:id", teacherController.getAssignedDutyById);

router.put(
  "/updateAssignedDuty/:id",
  uploadWithErrorHandler(upload.single("solved_file")),
  storageUploadMiddleware("duties"),
  teacherController.updateAssignedDuty,
);

router.post(
  "/achievements",
  teacherController.createAchievementWithStudents,
);
router.get("/allAchievements", teacherController.getAllAchievementsByStaffId);
router.get("/achievements/:id", teacherController.getAchievementById);
router.put("/achievements/:id", teacherController.updateAchievement);
router.delete("/achievements/:id", teacherController.deleteAchievement);
router.patch("/achievements/:id", teacherController.restoreAchievement);
router.put(
  "/updateStudentAchievement/:id",
  uploadWithErrorHandler(upload.any()),
  teacherController.updateStudentAchievement,
);
//Leave Request
router.post(
  "/leaveRequest",
  uploadWithErrorHandler(upload.single("attachment")),
  storageUploadMiddleware("leave_requests"),
  teacherController.createLeaveRequest,
);
router.get("/leaveRequest", teacherController.getAllLeaveRequests);
router.get("/leaveRequest/:id", teacherController.getLeaveRequestById);
router.put(
  "/leaveRequest/:id",
  uploadWithErrorHandler(upload.single("attachment")),
  storageUploadMiddleware("leave_requests"),
  teacherController.updateLeaveRequest,
);
router.delete("/leaveRequest/:id", teacherController.deleteLeaveRequest);
router.patch("/leaveRequest/:id", teacherController.restoreLeaveRequest);

//student leave request for class teacher
router.get(
  "/getStudentLeaveRequestsForClassTeacher",
  teacherController.getStudentLeaveRequestsForClassTeacher,
);
router.patch(
  "/leaveRequestpermission/:id",
  teacherController.leaveRequestPermission,
);

//parent notes
router.post(
  "/parentNotes",
  uploadWithErrorHandler(upload.single("note_attachment")),
  storageUploadMiddleware("parent_notes"),
  teacherController.createParentNote,
);
router.get("/parentNotes", teacherController.getAllParentNotesByTeacher);
router.get("/parentNotes/:id", teacherController.getParentNoteById);
router.put(
  "/parentNotes/:id",
  uploadWithErrorHandler(upload.single("note_attachment")),
  storageUploadMiddleware("parent_notes"),
  teacherController.updateParentNote,
);
router.delete("/parentNotes/:id", teacherController.deleteParentNote);
router.patch("/parentNotes/:id", teacherController.restoreParentNote);
router.get("/getTrashedParentNotes", teacherController.getTrashedParentNotes);

//timetable
router.get(
  "/getTodayTimetableForStaff",
  teacherController.getTodayTimetableForStaff,
);
router.get(
  "/getAllDayTimetableForStaff",
  teacherController.getAllDaysTimetableForStaff,
);

router.get("/getMyClassTodayTimetable", teacherController.getMyClassTodayTimetable);
router.get("/getMyClassAllDayTimetable", teacherController.getMyClassAllDayTimetable);

router.get("/getNavigationBarCounts", teacherController.getNavigationBarCounts);
//staff attendance
router.post("/markSelfAttendance", teacherController.markSelfAttendance);
router.put(
  "/markCheckOutSelfAttendance",
  teacherController.markCheckOutSelfAttendance,
);
router.get("/todayAttendanceStatus", teacherController.todayAttendanceStatus);
router.get("/getMyStaffAttendance", teacherController.getMyStaffAttendance);
//profile
router.put(
  "/updateProfileDetails",
  uploadWithErrorHandler(upload.single("dp")),
  storageUploadMiddleware("staffs"),
  teacherController.updateProfileDetails,
);
router.get("/getProfileDetails", teacherController.getProfileDetails);

//subject
router.get("/getSubjects", teacherController.getSubjects);
router.get("/getStaffSubjects", teacherController.getStaffSubjects);

router.get("/getMyPermissions", teacherController.getMyPermissions);

router.get("/getCompetencyAndIndicators", teacherController.getCompetencyAndIndicators);
router.post("/createStudentCompetencyAssessment", teacherController.createStudentCompetencyAssessment);
router.get("/getCompetencyAssessmentbyStudentIdandExamId/:student_id/:exam_id", teacherController.getCompetencyAssessmentbyStudentIdandExamId);
router.put("/bulkUpdateCompetencyAssessmentbyStudentIdandExamId", teacherController.bulkUpdateCompetencyAssessmentbyStudentIdandExamId);
router.delete("/deleteCompetencyAssessment/:student_id/:exam_id", teacherController.deleteCompetencyAssessment);

// Co-Scholastic Assessment
router.get("/getCoScholasticAreasListByStudentId/:id", teacherController.getCoScholasticAreasListByStudentId);
router.get("/getCoScholasticMusicOrArtsOrRobticsByYear/:year", teacherController.getCoScholasticMusicOrArtsOrRobticsByYear);
router.post("/createStudentCoScholasticAssessment", teacherController.createStudentCoScholasticAssessment);
router.post("/createStudentPhysicalAssessment", teacherController.createStudentPhysicalAssessment);
router.post("/createStudentMusicOrArtsOrRoboticsAssessment", teacherController.createStudentMusicOrArtsOrRoboticsAssessment);
router.get("/getCoScholasticAssessmentRecordedByMe", teacherController.getCoScholasticAssessmentRecordedByMe);
router.put("/updateCoScholasticAssessmentById/:id", teacherController.updateCoScholasticAssessmentById);
router.get("/getCoScholasticAssessmentbyStudentIdandExamId/:student_id/:exam_id", teacherController.getCoScholasticAssessmentbyStudentIdandExamId);
router.put("/bulkUpdateCoScholasticAssessmentbyStudentIdandExamId", teacherController.bulkUpdateCoScholasticAssessmentbyStudentIdandExamId);
router.delete("/deleteCoScholasticAssessment/:student_id/:exam_id", teacherController.deleteCoScholasticAssessment);

//common Controller
router.get("/getLatestEvents", commonController.getLatestEvents);
router.get("/getLatestNews", commonController.getLatestNews);
router.get("/getLatestNotices", commonController.getLatestNotices);

router.get(
  "/getStudentsByClassId/:class_id",
  commonController.getStudentsByClassId,
);
router.get(
  "/getStudentsBySpecialClassId/:class_id",
  commonController.getSpecialClassStudentsByClassId,
);
router.get("/getClassesByYear/:year", commonController.getClassesByYear);

//common controller for student
router.get("/students/:id", commonController.getStudentDetailsById);
router.get(
  "/getGuarduianIdbyStudentId",
  commonController.getGuarduianIdbyStudentId,
);
router.get("/getHomeworkByIdAndStudentId/:id/:student_id",
   commonController.getHomeworkByIdAndStudentId);
router.get(
  "/getHomeworkByStudentId/:student_id",
  commonController.getHomeworkByStudentId,
);
router.get(
  "/getAttendanceByStudentId/:student_id",
  commonController.getAttendanceByStudentId,
);
router.get(
  "/getStudentAttendanceByDate/:student_id",
  commonController.getStudentAttendanceByDate,
);
router.get(
  "/getInternalMarkByStudentId/:student_id",
  commonController.getInternalMarkByStudentId,
);
router.get(
  "/getTermExamByStudentId/:student_id",
  commonController.getTermExamByStudentId,
);
router.get("/getAllExams", commonController.getAllExams);

router.get(
  "/getAllExamsFromExamTable",
  commonController.getAllExamsFromExamTable,
);
router.get(
  "/getLeaveRequestByStudentId/:student_id",
  commonController.getLeaveRequestByStudentId,
);
router.get("/getSchoolDetails", commonController.getSchoolDetails);

router.put("/changePassword", commonController.changePassword);
router.put("/updateFcmToken", commonController.updateFcmToken);
router.put(
  "/updateDp",
  uploadWithErrorHandler(upload.single("dp")),
  storageUploadMiddleware("profileDp"),
  commonController.updateDp,
);

router.get("/getPaymentById/:id", commonController.getPaymentById);
router.get(
  "/achievementByStudentId/:student_id",
  commonController.achievementByStudentId,
);
router.get(
  "/getAchievementsBySchool",
  commonController.getAchievementsBySchool,
);
router.get(
  "/getAchievementById/:id",
  commonController.getAchievementById,
);
router.get("/getMyProfileAndSchoolDetails",commonController.getMyProfileAndSchoolDetails);
router.get("/getCompetencyAssesmentByStudentId/:student_id",
commonController.getCompetencyAssesmentByStudentId);
router.get("/getCoScholasticAssessmentByStudentId/:student_id",
  commonController.getCoScholasticAssessmentByStudentId);
//selection list
router.get("/getExamTitles",selectionListController.getExamTitles);
router.get("/getLeaveTypes", selectionListController.getLeaveTypes);
router.get("/getMessageTypes", selectionListController.getMessageTypes);
//message
router.post("/createMessage",messageController.createMessage);
router.get("/getMyChats", messageController.getMyChats);
router.get("/getMessagesByChatId/:chat_id", messageController.getMessagesByChatId);

module.exports = router;
