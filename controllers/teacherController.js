const { Op, where, Sequelize } = require("sequelize");
const moment = require("moment");
const momentTimezone = require("moment-timezone");

const geolib = require("geolib");
const logger = require("../utils/logger");
const Mark = require("../models/marks");
const InternalMark = require("../models/internal_marks");
const School = require("../models/school");
const Class = require("../models/class");
const Subject = require("../models/subject");
const Student = require("../models/student");
const Attendance = require("../models/attendance");
const AttendanceMarked = require("../models/attendancemarked");
const DutyAssignment = require("../models/dutyassignment");
const Duty = require("../models/duty");
const User = require("../models/user");
const Achievement = require("../models/achievement");
const StudentAchievement = require("../models/studentachievement");
const LeaveRequest = require("../models/leaverequest");
const Notice = require("../models/notice");
const ParentNote = require("../models/parent_note");
const ParentNoteStudent = require("../models/parent_note_student");
const Timetable = require("../models/timetables");
const TimetableSubstitution = require("../models/timetable_substitutions");
const Staff = require("../models/staff");
const Chat = require("../models/chat");
const Message = require("../models/messages");
const StaffAttendance = require("../models/staff_attendance");
const StaffSubject = require("../models/staffsubject");
const StaffPermission = require("../models/staff_permissions");
const SpecialClassStudent = require("../models/special_class_students");
const Homework = require("../models/homework");
const HomeworkAssignment = require("../models/homeworkassignment");  
const StudentCompetencyAssessment = require("../models/assesment/student_competency_assessment");
const Competency = require("../models/assesment/competency");
const CompetencyIndicator = require("../models/assesment/competency_indicator");
const CoScholasticArea = require("../models/assesment/co_scholastic_area");
const StudentCoScholasticAssessment = require("../models/assesment/student_co_scholastic_assessment");
const {
  getStaffsForFilter,
} = require("./commonController");
const { sendPushNotification } = require("../utils/notifcationHandler");
const { deleteFile } = require("../middlewares/storageUploads");
const Exam = require("../models/exams");
const ExamTimetable = require("../models/exam_timetable");
const { Console } = require("winston/lib/winston/transports");

const createInternalMarkWithMarks = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id ;

    const {
      class_id,
      subject_id,
      internal_name,
      max_marks,
      date,
      marks,
      exam_id,
    } = req.body;
    if (!school_id || !class_id || !subject_id || !internal_name || !date) {
      return res.status(400).json({ error: "Missing or invalid fields" });
    }
    const existingWhere = {
      school_id,
      class_id,
      subject_id,
      internal_name,
    };
    if (exam_id !== null && exam_id !== undefined && exam_id !== "") {
      existingWhere.exam_id = exam_id;
    } else {
      existingWhere.date = date;
    }

    const existingInternal = await InternalMark.findOne({
      where: existingWhere,
    });

    if (existingInternal) {
      return res.status(400).json({
        error: "Internal mark already exists",

      });
    }
    if(!marks || marks.length === 0) {
      return res.status(400).json({ error: "Marks are required" });
    }
    const internal = await InternalMark.create({
      school_id,
      class_id,
      subject_id,
      internal_name,
      max_marks,
      date,
      exam_id,
      recorded_by,
    });

    const marksData = marks.map((m) => ({
      internal_id: internal.id,
      student_id: m.student_id,
      marks_obtained: m.marks_obtained,
      status: m.status,
    }));

    await Mark.bulkCreate(marksData);

    res
      .status(201)
      .json({ message: "Internal internal and marks created", internal });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error creating internal mark and marks:",
      error,
    );
    console.error("Error creating internal mark and marks:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
const checkExistingInternal = async (req, res) => {
  try {
    const school_id = req.user.school_id ;
    const recorded_by = req.user.user_id ;
    const {
      class_id,
      subject_id,
      internal_name,
      date,
      exam_id,
    } = req.body;
    if (!school_id || !class_id || !subject_id || !internal_name || !date) {
      return res.status(400).json({ error: "Missing or invalid fields" });
    }
    const existingWhere = {
      school_id,
      class_id,
      subject_id,
      internal_name,
    };
    if (exam_id !== null && exam_id !== undefined && exam_id !== "") {
      existingWhere.exam_id = exam_id;
    } else {
      existingWhere.date = date;
    }

    const existingInternal = await InternalMark.findOne({
      where: existingWhere,
    });
    let status=false
    if (existingInternal) {
      status=true
    }
    return res.status(200).json({
      success: status,
      message: "Internal mark status fetched successfully",
      class_id,
      subject_id,
      internal_name,
      date,
      exam_id
    })
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error creating internal mark and marks:",
      error,
    );
    console.error("Error creating internal mark and marks:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};


const getExams = async (req, res) => {
  try {
    const school_id = req.user.school_id || "";
    const exams = await Exam.findAll({
      where: {
        school_id,
        // publish: false,
        trash:false,
      },
      attributes: ["id", "exam_name", "education_year"],
      order: [["createdAt", "DESC"]],
    });
    return res.status(200).json({
      success: true,
      message: "Exams fetched successfully",
      data: exams,
    });
  } catch (e) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch exams",
      error: e.message,
    });
  }
};

const getInternalMarksById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const searchQuery = req.query.q || "";
    const internalMark = await InternalMark.findOne({
      where: { id, school_id: schoolId, trash: false },
      attributes: ["id", "recorded_by"],
    });

    if (!internalMark) {
      return res.status(404).json({ error: "Internal mark not found" });
    }
    const isRecordedByUser = Number(internalMark.recorded_by) === Number(userId);
    const staff = isRecordedByUser 
      ? null
      : await Staff.findOne({
          where: { user_id: userId, school_id: schoolId, trash: false },
          attributes: ["class_id"],
        });
    const studentWhere = isRecordedByUser
      ? undefined
      : { class_id: staff?.class_id };

    if (!isRecordedByUser && !staff?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }
    if(searchQuery){
      studentWhere.full_name = { [Op.like]: `%${searchQuery}%` };
    }

    const internal = await InternalMark.findOne({
      where: { id, school_id: schoolId, trash: false },
      include: [
        {
          model: Mark,
          required: !isRecordedByUser,
          attributes: ["id", "marks_obtained", "status"],
          include: [
            {
              model: Student,
              required: !isRecordedByUser,
              where: studentWhere,
              attributes: ["id", "full_name", "roll_number"],
              order: [["full_name", "ASC"]],
              include: [
                {
                  model: Class,
                  attributes: ["id", "classname"],
                },
              ],

            },
          ],
        },
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "year", "division", "classname"] },
        { model: Subject, attributes: ["id", "subject_name"] },
        { model: Exam, attributes: ["id", "exam_name", "education_year"] },
        { model: User, attributes: ["id", "name"] },
      ],
    });
    if (!internal) {
      return res.status(404).json({ error: "Internal mark data not found" });
    }
    res.status(200).json(internal);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      " Error fetching internal mark:",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
};
const getInternalMarksByIdWithSubject = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;
    const subject_id = req.query.subject_id;
    if(!subject_id){
      return res.status(403).json({ error: "subjectid is required" });
    }
    let whereClause = {
      id,
      school_id,
      trash: false,
      subject_id
    };
     const internal = await InternalMark.findOne({
      where: whereClause,
      include: [
        {
          model: Mark,
          attributes: ["id", "marks_obtained", "status"],
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "roll_number"],
              order: [["full_name", "ASC"]],
              include: [
                {
                  model: Class,
                  attributes: ["id", "classname"],
                },
              ],

            },
          ],
        },
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "year", "division", "classname"] },
        { model: Subject, attributes: ["id", "subject_name"] },
        { model: Exam, attributes: ["id", "exam_name", "education_year"] },
        { model: User, attributes: ["id", "name"] },
      ],
    });
    if (!internal) {
      return res.status(404).json({ error: "Internal mark data not found" });
    }
    res.status(200).json(internal);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      " Error fetching internal mark:",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
  
}
const updateInternalMark = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const{
      subject_id,
      internal_name,
      max_marks,
      date,
      exam_id
    } = req.body;
    const existingExam = await InternalMark.findByPk(id);

    if (!existingExam) {
      return res.status(404).json({ error: "Internal mark not found" });
    }

    let subjectIdToUpdate = subject_id;
    if(subject_id=== "0" || !subject_id){
      subjectIdToUpdate = existingExam.subject_id;
    }

    const existingWhere = {
      id: { [Op.ne]: id },
      school_id,
      class_id: existingExam.class_id,
      subject_id:subjectIdToUpdate,
      internal_name:internal_name ? internal_name : existingExam.internal_name,
    };

    if (exam_id !== null && exam_id !== undefined && exam_id !== "") {
      existingWhere.exam_id = exam_id ? exam_id : existingExam.exam_id;
    } else {
      existingWhere.date = date ? date : existingExam.date;
    }

    const existingInternal = await InternalMark.findOne({
      where: existingWhere,
    });
    if (existingInternal) {
      return res.status(400).json({ error: "Internal mark already exists" });
    }
    
    const updated = await InternalMark.update(
      {
        subject_id: subjectIdToUpdate,
        internal_name,
        max_marks,
        date,
        exam_id
      },
      {
      where: { id: id },
    });
    res.status(200).json({ message: "Exam detail updated", updated });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating exam detail:",
      error,
    );
    console.log(error);
    res.status(500).json({ error: "Update failed" });
  }
};

const updateMark = async (req, res) => {
  try {
    const { mark_id } = req.params;
    const updated = await Mark.update(req.body, {
      where: { id: mark_id },
    });
    res.status(200).json({ message: "mark updated", updated });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating mark detail:",
      error,
    );
    res.status(500).json({ error: "Update failed" });
  }
};
const createNewMarksByInternalId = async (req, res) => {
  try {
    const { internal_id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;
    const marks = req.body;
    if (!internal_id) {
      return res.status(400).json({
        error: "Internal mark ID is required",
      });
    }

    if (!Array.isArray(marks) || marks.length === 0) {
      return res.status(400).json({
        error: "Marks are required and must be an array",
      });
    }

    const internalMark = await InternalMark.findOne({
      where: {
        id: internal_id,
        school_id,
        recorded_by: userId,
        trash: false,
      },
    });

    if (!internalMark) {
      return res.status(404).json({
        error: "Internal mark not found",
      });
    }

    for (const mark of marks) {
      if (!mark.student_id) {
        return res.status(400).json({
          error: "student_id is required for every mark",
        });
      }

      if (
        mark.marks_obtained === undefined ||
        mark.marks_obtained === null
      ) {
        return res.status(400).json({
          error: `marks_obtained is required for student ${mark.student_id}`,
        });
      }
    }

    const marksData = marks.map((mark) => ({
      student_id: mark.student_id,
      marks_obtained: mark.marks_obtained,
      status: mark.status || "present",
      internal_id: internal_id,
    }));
    const newMarks = await Mark.bulkCreate(marksData);

    return res.status(201).json({
      message: "Marks created successfully",
      newMarks,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error creating marks:",
      error
    );
    console.error("Error creating marks:", error);
    return res.status(500).json({
      error: "Marks creation failed",
    });
  }
};
const deleteInternalMark = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;
    const internalMark = await InternalMark.findOne({
      where: { id, recorded_by: userId, trash: false ,school_id,},
    })
    if (!internalMark) {
      return res.status(404).json({ error: "Internal mark not found" });
    }
    await InternalMark.update({ trash: true }, { where: { id: id } });
    res.status(200).json({ message: "Exam soft-deleted" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error deleting exam:", error);
    res.status(500).json({ error: "Delete failed" });
  }
};
const deleteTermMark = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;
    const termMark = await InternalMark.findOne({
      where: {
        id,
        recorded_by: userId,
        trash: false,
        school_id,
        exam_id: { [Op.not]: null },
      },
      include: [
        {
          model: Exam,
          attributes: ["id", "publish"],
        },
      ],
    });
    if (!termMark) {
      return res.status(404).json({ error: "Term mark not found" });
    }
    const associatedExam = termMark.exam || termMark.Exam;
    if (!associatedExam) {
      return res.status(404).json({ error: "Associated exam not found" });
    }
    if (associatedExam.publish !== false) {
      return res.status(400).json({
        error: "Cannot delete term marks of a published exam",
      });
    }
    await termMark.update({ trash: true });
    res.status(200).json({ message: "Term mark soft-deleted" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error deleting term mark:", error);
    res.status(500).json({ error: "Delete failed" });
  }
};
const deleteMarkById = async (req, res) => {
  try {
    const { mark_id } = req.params;
    const userId = req.user.user_id;
    const mark = await Mark.findOne({
      where: { id: mark_id},
    });
    if (!mark) {
      return res.status(404).json({ error: "Mark not found" });
    }
    const internalMark = await InternalMark.findOne({
      where: { id: mark.internal_id, recorded_by: userId, trash: false },
    })
    if (!internalMark) {
      return res.status(404).json({ error: "Internal mark not found" });
    }
    await Mark.destroy({ where: { id: mark_id } });
    res.status(200).json({ message: "Mark soft-deleted" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error deleting mark:", error);
    res.status(500).json({ error: "Delete failed" });
  }
  
}
//update bulk marks
const bulkUpdateMarks = async (req, res) => {
  try {
    const { internal_id, marks } = req.body;

    if (!internal_id || !Array.isArray(marks)) {
      return res
        .status(400)
        .json({ error: "internal_id and marks array are required" });
    }

    const sortedMarks = [...marks].sort(
      (a, b) => Number(a.student_id) - Number(b.student_id),
    );

    for (const item of sortedMarks) {
      await Mark.update(
        {
          marks_obtained: item.marks_obtained,
          status: item.status,
        },
        {
          where: {
            internal_id,
            student_id: item.student_id,
          },
        },
      );
    }

    res.status(200).json({ message: "Marks updated successfully" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Bulk update failed:", error);
    console.error("Bulk update failed:", error);
    res.status(500).json({ error: "Bulk update failed" });
  }
};
const getInternalMarkByRecordedBy = async (req, res) => {
  try {
    const recorded_by = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    let whereClause = {
      recorded_by,
      trash: false,
      exam_id: null,
    };

    if (searchQuery) {
      whereClause[Op.or] = [
        { internal_name: { [Op.like]: `%${searchQuery}%` } },
        { date: { [Op.like]: `%${searchQuery}%` } },
      ];
    }

    const { count, rows: exams } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,

      where: whereClause,
      attributes: ["id", "internal_name", "max_marks", "date"],
      include: [
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "classname","special"] },
        { model: Subject, attributes: ["id", "subject_name"] },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      exams,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching exams:", error);
    console.error("Error fetching exams:", error);
    res.status(500).json({ error: "Failed to fetch exams" });
  }
};

const getExamMarkByRecordedBy = async (req, res) => {
  try {
    const recorded_by = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const subject_id = req.query.subject_id;
    const exam_id = req.query.exam_id;
    const class_id = req.query.class_id;
    let whereClause = {
      recorded_by,
      trash: false,
      exam_id: { [Op.not]: null },
    };
    if(subject_id){
      whereClause.subject_id = subject_id;
    }
    if(exam_id){
      whereClause.exam_id = exam_id;
    }
    if(class_id){
      whereClause.class_id = class_id;
    }
      if (searchQuery) {
     whereClause.internal_name= { [Op.like]: `%${searchQuery}%` };
    }
    const { count, rows: exams } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,

      where: whereClause,
      attributes: ["id", "internal_name", "max_marks", "date", "exam_id"],
      include: [
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "classname","special"] },
        { model: Subject, attributes: ["id", "subject_name"] },
        { model: Exam, attributes: ["id", "exam_name", "education_year"] },

      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      exams,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching exams:", error);
    console.error("Error fetching exams:", error);
    res.status(500).json({ error: "Failed to fetch exams" });
  }
};
const getMyClassInternalMark = async (req, res) => {
  try {
    const user_id =req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const school_id = req.user.school_id;
    const subject_id = req.query.subject_id;
    const exam_id = req.query.exam_id;

 const classRecord = await Staff.findOne({
      where: { user_id },
      attributes: ["class_id"],
    });

    if (!classRecord?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }

    const teacherClassId = classRecord.class_id;
    const studentClassSubQuery = Sequelize.literal(`(
      SELECT DISTINCT m.internal_id
      FROM marks m
      INNER JOIN students s ON s.id = m.student_id
      WHERE s.class_id = ${teacherClassId}
    )`);

    const whereClause = {
      [Op.and]: [
        {
          trash: false,
          exam_id: null,
          school_id,
        },
        {
          [Op.or]: [
            { class_id: teacherClassId },
            { id: { [Op.in]: studentClassSubQuery } },
          ],
        },
      ],
    };

    if (searchQuery) {
     whereClause.internal_name= { [Op.like]: `%${searchQuery}%` };
    }
    if(subject_id){
      whereClause.subject_id = subject_id;
    }
    if(exam_id){
      whereClause.exam_id = exam_id;
    }
    const { count, rows: exams } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,

      where: whereClause,
      attributes: ["id", "internal_name", "max_marks", "date"],
      include: [
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "classname","special"] },
        { model: Subject, attributes: ["id", "subject_name"] },
        { model: User, attributes: ["id", "name"] },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      exams,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching exams:", error);
    console.error("Error fetching exams:", error);
    res.status(500).json({ error: "Failed to fetch exams" });
  }
};

const getMyClassExamMark = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const subject_id = req.query.subject_id;
    const exam_id = req.query.exam_id;

    const classRecord = await Staff.findOne({
      where: { user_id },
      attributes: ["class_id"],
    });

    if (!classRecord?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }

    const teacherClassId = classRecord.class_id;
    const studentClassSubQuery = Sequelize.literal(`(
      SELECT DISTINCT m.internal_id
      FROM marks m
      INNER JOIN students s ON s.id = m.student_id
      WHERE s.class_id = ${teacherClassId}
    )`);

    const whereClause = {
      [Op.and]: [
        {
          trash: false,
          exam_id: { [Op.not]: null },
          school_id,
        },
        {
          [Op.or]: [
            { class_id: teacherClassId },
            { id: { [Op.in]: studentClassSubQuery } },
          ],
        },
      ],
    };

    if (searchQuery) {
     whereClause.internal_name= { [Op.like]: `%${searchQuery}%` };
    }
    if(subject_id){
      whereClause.subject_id = subject_id;
    }
    if(exam_id){
      whereClause.exam_id = exam_id;
    }

    const { count, rows: exams } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      attributes: ["id", "internal_name", "max_marks", "date", "exam_id"],
      include: [
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "classname","special"] },
        { model: Subject, attributes: ["id", "subject_name"] },
        { model: Exam, attributes: ["id", "exam_name", "education_year"] },
        { model: User, attributes: ["id", "name"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      exams,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching exams:", error);
    console.error("Error fetching exams:", error);
    res.status(500).json({ error: "Failed to fetch exams" });
  }
};

const getTrashedInternalMarkByRecordedBy = async (req, res) => {
  try {
    const  recorded_by  = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    let whereClause = {
      recorded_by,
      trash: true,
      exam_id: null,
    };

    if (searchQuery) {
      whereClause[Op.or] = [
        { internal_name: { [Op.like]: `%${searchQuery}%` } },
        { date: { [Op.like]: `%${searchQuery}%` } },
      ];
    }

    const { count, rows: exams } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,

      where: whereClause,
      attributes: ["id", "internal_name", "max_marks", "date"],
      include: [
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "classname","special"] },
        { model: Subject, attributes: ["id", "subject_name"] },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      exams,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching exams:", error);
    console.error("Error fetching exams:", error);
    res.status(500).json({ error: "Failed to fetch exams" });
  }
};

const getTrashedExamMarkByRecordedBy = async (req, res) => {
  try {
    const  recorded_by  = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    let whereClause = {
      recorded_by,
      trash: true,
      exam_id: { [Op.not]: null },
    };

    if (searchQuery) {
      whereClause[Op.or] = [
        { internal_name: { [Op.like]: `%${searchQuery}%` } },
        { date: { [Op.like]: `%${searchQuery}%` } },
      ];
    }

    const { count, rows: exams } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,

      where: whereClause,
      attributes: ["id", "internal_name", "max_marks", "date", "exam_id"],
      include: [
        { model: School, attributes: ["id", "name"] },
        { model: Class, attributes: ["id", "classname","special"] },
        { model: Subject, attributes: ["id", "subject_name"] },
        { model: Exam, attributes: ["id", "exam_name", "education_year"] },

      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      exams,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching exams:", error);
    console.error("Error fetching exams:", error);
    res.status(500).json({ error: "Failed to fetch exams" });
  }
};
const permanentDeleteInternalMarks = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;

    const internalMark = await InternalMark.findOne({
      where: {
        id,
        school_id,
        trash: true,
        exam_id: null,
      },
    });

    if (!internalMark) {
      return res.status(404).json({ error: "Internal Mark not found in trash" });
    }

    if (Number(internalMark.recorded_by) !== Number(userId)) {
      return res.status(403).json({
        error: "Only the recorded user can permanently delete this internal mark",
      });
    }

    const transaction = await InternalMark.sequelize.transaction();
    try {
      await Mark.destroy({ where: { internal_id: internalMark.id }, transaction });
      await internalMark.destroy({ transaction });
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }

    return res.status(200).json({ message: "Internal Mark permanently deleted" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error permanently deleting internal mark:", error);
    console.error("Error permanently deleting internal mark:", error);
    return res.status(500).json({ error: "Failed to permanently delete internal mark" });
  }
};

const permanentDeleteTermMarks = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;

    const termMark = await InternalMark.findOne({
      where: {
        id,
        school_id,
        trash: true,
        exam_id: { [Op.not]: null },
      },
      include: [
        {
          model: Exam,
          attributes: ["id", "publish"],
        },
      ],
    });

    if (!termMark) {
      return res.status(404).json({ error: "Term Mark not found in trash" });
    }

    if (Number(termMark.recorded_by) !== Number(userId)) {
      return res.status(403).json({
        error: "Only the recorded user can permanently delete this term mark",
      });
    }

    const associatedExam = termMark.exam || termMark.Exam;
    if (associatedExam && associatedExam.publish) {
      return res.status(400).json({
        error: "Cannot permanently delete term marks of a published exam",
      });
    }

    const transaction = await InternalMark.sequelize.transaction();
    try {
      await Mark.destroy({ where: { internal_id: termMark.id }, transaction });
      await termMark.destroy({ transaction });
      await transaction.commit();
    } catch (err) {
      await transaction.rollback();
      throw err;
    }

    return res.status(200).json({ message: "Term Mark permanently deleted" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error permanently deleting term mark:", error);
    console.error("Error permanently deleting term mark:", error);
    return res.status(500).json({ error: "Failed to permanently delete term mark" });
  }
};

const restoreInternalMark = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;
    const internalMark = await InternalMark.findOne({
      where: { id, school_id, trash: true ,recorded_by: userId},
    });
    if (!internalMark) {
      return res.status(404).json({ error: "Internal Mark not found" });
    }
    await internalMark.update({ trash: false });
    res.status(200).json({ message: "Internal Mark restored successfully" });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error restoring internal mark:", error);
    console.error("Error restoring internal mark:", error);
    res.status(500).json({ error: "Failed to restore internal mark" });
  }
};
const getMissingStudentsFromClassByInternalMarkId = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const userId = req.user.user_id;

    const internalMark = await InternalMark.findOne({
      where: {
        id,
        school_id,
        trash: false,
      },
      attributes: [
        "id",
        "class_id",
        "subject_id",
        "exam_id",
        "internal_name",
      ],
    });

    if (!internalMark) {
      return res.status(404).json({
        error: "Internal mark not found",
      });
    }

    let classId = internalMark.class_id;

    if (!classId) {
      const mark = await Mark.findOne({
        where: {
          internal_id: internalMark.id,
        },
        attributes: ["student_id"],
        include: [
          {
            model: Student,
            attributes: ["id", "class_id"],
          },
        ],
      });

      classId = mark?.Student?.class_id || null;
    }

    if (!classId) {
      return res.status(400).json({
        error: "Class not found for this internal mark",
      });
    }

    const classData = await Class.findOne({
      where: {
        id: classId,
        school_id,
        trash: false,
      },
      attributes: [
        "id",
        "year",
        "division",
        "classname",
      ],
    });

    if (!classData) {
      return res.status(404).json({
        error: "Class not found",
      });
    }

    const students = await Student.findAll({
      where: {
        class_id: classId,
        school_id,
        trash: false,
      },
      attributes: [
        "id",
        "full_name",
        "roll_number",
        "image",
      ],
      order: [
        ["roll_number", "ASC"],
      ],
    });

    if (!students.length) {
      return res.status(200).json({
        internal_mark_id: internalMark.id,
        class: classData,
        total_students: 0,
        marked_students: 0,
        missing_students: 0,
        students: [],
      });
    }

    const marks = await Mark.findAll({
      where: {
        internal_id: internalMark.id,
      },
      attributes: [
        "student_id",
      ],
    });

    const markedStudentIds = new Set(
      marks.map(
        (mark) => Number(mark.student_id)
      )
    );

    const missingStudents = students.filter(
      (student) =>
        !markedStudentIds.has(
          Number(student.id)
        )
    );

    return res.status(200).json({
      internal_mark_id: internalMark.id,

      class: classId,
      total_students: students.length,

      marked_students:
        students.length -
        missingStudents.length,

      missing_students:
        missingStudents.length,

      students: missingStudents,
    });

  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching missing students from internal mark:",
      error
    );

    console.error(
      "Error fetching missing students from internal mark:",
      error
    );

    return res.status(500).json({
      error: error.message,
    });
  }
};
const getMissingStudentsListfromClassId = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const classId = req.params.class_id;
    const rawStudentIds = req.body.studentIds || [];


    if (!classId) {
      return res.status(400).json({ error: "classid is required" });
    }

    const classRecord = await Class.findOne({
      where: { id: classId, school_id, trash: false },
      attributes: ["id", "classname", "special"],
    });

    if (!classRecord) {
      return res.status(404).json({ error: "Class not found" });
    }

    const insertedIds = Array.isArray(rawStudentIds)
      ? rawStudentIds
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0)
      : [];

    let studentIds = [];

    if (classRecord.special === true) {
      const assignments = await SpecialClassStudent.findAll({
        where: { class_id: classId },
        attributes: ["student_id"],
      });
      studentIds = assignments.map((entry) => Number(entry.student_id));
    } else {
      const students = await Student.findAll({
        where: { class_id: classId, school_id, trash: false, alumni: false },
        attributes: ["id"],
      });
      studentIds = students.map((student) => Number(student.id));
    }

    const missingStudentIds = studentIds.filter(
      (studentId) => !insertedIds.includes(studentId),
    );

    const missingStudents = missingStudentIds.length
      ? await Student.findAll({
          where: {
            id: missingStudentIds,
            school_id,
            trash: false,
            alumni: false,
          },
          attributes: [
            "id",
            "full_name",
            "reg_no",
            "roll_number",
            "class_id",
            "image",
          ],
          order: [["roll_number", "ASC"]],
          include: [
            { model: Class, attributes: ["id", "year", "division", "classname"] },
          ],
        })
      : [];

    return res.status(200).json({
      class_id: classId,
      totalMissing: missingStudents.length,
      missingStudents,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user?.user_id,
      "Error fetching missing students by class id:",
      error,
    );
    console.error("Error fetching missing students by class id:", error);
    return res.status(500).json({ error: error.message || "Failed to fetch missing students" });
  }
};
const createHomeworkWithAssignments = async (req, res) => {
  try {
    const school_id = req.user.school_id || "";
    const teacher_id = req.user.user_id || "";
    const {
      class_id,
      subject_id,
      description,
      due_date,
      title,
      type,
      assignments,
    } = req.body;

    if (
      !school_id ||
      !teacher_id ||
      !class_id ||
      !subject_id ||
      !title ||
      !due_date
    ) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const fileUrl = req.uploadedFiles?.file?.url || null;

    const existingHomework = await Homework.findOne({
      where: {
        school_id,
        teacher_id,
        class_id,
        subject_id,
        due_date,
        title,
      },
    });

    if (existingHomework) {
      return res.status(200).json({
        message: "Homework already exists",
        homework: existingHomework,
      });
    }

    const homework = await Homework.create({
      school_id,
      teacher_id,
      class_id,
      subject_id,
      description,
      due_date,
      title,
      type,
      file: fileUrl ? fileUrl : null,
    });
    if (!assignments || assignments.length === 0) {
      return res.status(200).json({
        message: "Homework and assignments created",
        homework,
      });
    }
    const assignmentData = assignments.map((a) => ({
      ...a,
      homework_id: homework.id,
    }));

    await HomeworkAssignment.bulkCreate(assignmentData);

    res.status(201).json({
      message: "Homework and assignments created",
      homework,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error creating homework:", error);
    console.error("Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
const getAllHomework = async (req, res) => {
  try {
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const whereClause = {
      trash: false,
      teacher_id,
      school_id,
    };
    if (searchQuery) {
      whereClause.title = { [Op.like]: `%${searchQuery}%` };
    }

    const { count, rows: homework } = await Homework.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: {
        description: { [Op.like]: `%${searchQuery}%` },
        trash: false,
      },
      include: [
        {
          model: HomeworkAssignment,
          attributes: ["id", "remarks", "points", "solved_file", "is_seen"],

          include: [
            {
              model: Student,
              attributes: ["id", "reg_no", "full_name", "image"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      homework,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching homework:", error);
    res.status(500).json({ error: error.message });
  }
};
const getMyClassHomework = async (req, res) => {
  try {
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
     const classRecord = await Staff.findOne({
      where: { user_id },
      attributes: ["class_id"],
    });

    if (!classRecord?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }

    const teacherClassId = classRecord.class_id;
    const studentClassSubQuery = Sequelize.literal(`(
      SELECT DISTINCT h.homework_id
      FROM  homework_assignments h
      INNER JOIN students s ON s.id = h.student_id
      WHERE s.class_id = ${teacherClassId}
    )`);

    const whereClause = {
      [Op.and]: [
        {
          trash: false,
          school_id,
        },
        {
          [Op.or]: [
            { class_id: teacherClassId },
            { id: { [Op.in]: studentClassSubQuery } },
          ],
        },
      ],
    };
    if (searchQuery) {
      whereClause.title = { [Op.like]: `%${searchQuery}%` };
    }

    const { count, rows } = await Homework.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
        attributes: [
        "id",
        "title",
        "description",
        "due_date",
        "class_id",
        "createdAt",
      ],
      include: [
        {model: Subject,attributes: ["id", "subject_name"],},
        {model: User, attributes: ["id", "name"] },
      ],
      order: [["createdAt", "DESC"]],
    });
     const grouped = rows.reduce((acc, hw) => {
      const dateKey = hw.createdAt.toISOString().split("T")[0];
      // const dateKey = hw.createdAt;
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(hw);
      return acc;
    }, {});

    const groupedHomework = Object.keys(grouped).map((date) => ({
      date,
      homeworks: grouped[date],
    }));
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      groupedHomework,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching homework:", error);
    res.status(500).json({ error: error.message });
  }
};

// READ ONE
const getHomeworkById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const userId = req.user.user_id;
    const data = await Homework.findOne({
      where: { id, school_id, trash: false },
      attributes: ["id", "teacher_id"],
    });

    if (!data) {
      return res.status(404).json({ error: "Homework not found" });
    }
     const isRecordedByUser = Number(data.teacher_id) === Number(userId);
    const staff = isRecordedByUser
      ? null
      : await Staff.findOne({
          where: { user_id: userId, school_id, trash: false },
          attributes: ["class_id"],
        });
    const studentWhere = isRecordedByUser
      ? undefined
      : { class_id: staff?.class_id };

    if (!isRecordedByUser && !staff?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }
    const homework = await Homework.findByPk(id, {
      include: [
        {
          model: HomeworkAssignment,
          required: !isRecordedByUser,
          attributes: ["id", "remarks", "points", "solved_file", "is_seen"],
          include: [
            {
              model: Student,
              required: !isRecordedByUser,
              where: studentWhere,
              attributes: ["id", "full_name", "roll_number"],
            },
          ],
        },
        {model: Class,attributes: ["id", "classname"], },
        {model: Subject,attributes: ["id", "subject_name"],},
        { model: User, attributes: ["id", "name"] },

      ],
    });
    if (!homework) return res.status(404).json({ error: "Not found" });
    res.status(200).json(homework);
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching homework:", error);
    res.status(500).json({ error: error.message });
  }
};

// UPDATE
const updateHomework = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;
    const { title, description,due_date,subject_id,type } = req.body;
    const homework = await Homework.findOne({
      where: { id: id, school_id: school_id, teacher_id: teacher_id },
    });
    if (!homework) return res.status(404).json({ error: "Not found" });
     let subjectIdToUpdate = subject_id;
    if( subject_id === "0" || !subject_id){
      subjectIdToUpdate = homework.subject_id;
    }
    const existingHomework = await Homework.findOne({
      where: {
        id: { [Op.ne]: id },
        school_id ,
        teacher_id,
        subject_id: subjectIdToUpdate,
        title,
        due_date:due_date,
        trash: false,
      },
    });
    if (existingHomework) {
      return res.status(200).json({
        message: "Homework already exists in the same class",
        homework: existingHomework,
      });
    }
    let finalFile = homework.file;
    const newFileUrl = req.uploadedFiles?.file?.url || null;
    if (newFileUrl) {
      if (homework.file) {
        await deleteFile(homework.file);
      }
      finalFile = newFileUrl;
    }

    await homework.update({
      title,
      description,
      subject_id: subjectIdToUpdate || homework.subject_id,
      due_date,
      file: finalFile,
      type,
    });
    res.status(200).json({ message: "Updated successfully d", homework });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error updating homework:", error);
    res.status(500).json({ error: error.message });
  }
};
const updateHomeworkAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { remarks, points, is_seen } = req.body;

    const assignment = await HomeworkAssignment.findByPk(id);
    if (!assignment) return res.status(404).json({ error: "Not found" });
    let fileName = assignment.solved_file;
    const newFileUrl = req.uploadedFiles?.file?.url || null;
    if (newFileUrl) {
      if (assignment.solved_file) {
        await deleteFile(assignment.solved_file);
      }
      fileName = newFileUrl;
    }

    const updateData = {
      remarks,
      points,
      solved_file: fileName ? fileName : assignment.solved_file,
    };
    if (is_seen !== undefined) {
      updateData.is_seen = is_seen;
    }

    await assignment.update(updateData);
    res.status(200).json({ message: "Updated successfully", assignment });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating homework assignment:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const createNewHomeworkAssignment = async (req, res) => {
  try {
    const  id  = req.params.homework_id;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;
    const assignments = req.body;

    if (!id) return res.status(400).json({ error: "Invalid request" });

    const homework = await Homework.findOne({
      where: { id, school_id, teacher_id },
    });
    if (!homework) return res.status(404).json({ error: "Not found" });
    

  if (!Array.isArray(assignments) || assignments.length === 0) {
        return res.status(400).json({
          error: "assignments are required and must be an array",
        });
      }
       for (const assignment of assignments) {
      if (!assignment.student_id) {
        return res.status(400).json({
          error: "student_id is required for every assignment",
        });
      }
      const existingAssignment = await HomeworkAssignment.findOne({
        where: {
          homework_id: id,
          student_id: assignment.student_id,
        },
      })
      if (existingAssignment) {
        return res.status(200).json({
          message: "Assignment already exists",
          assignment: existingAssignment,
        });
      }
    }
    const assignmentData = assignments.map((assignment) => ({
      student_id: assignment.student_id,
      points: assignment.points,
      remarks: assignment.remarks,
      homework_id: id,
    }));

    const assignment = await HomeworkAssignment.bulkCreate(assignmentData);
  
    res.status(200).json({ message: "Added successfully", assignmentData });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error adding new homework assignment:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
}
// DELETE
const deleteHomework = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;
    const homework = await Homework.findOne({
      where: { id: id, school_id: school_id, teacher_id: teacher_id },
    });
    if (!homework)
      return res.status(404).json({ error: "Not found" });

    await Homework.update({ trash: true }, { where: { id: id } });
    res.status(200).json({
      message: `Deleted successfully,'description : ${homework.title}'.`,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error deleting homework:", error);
    res.status(500).json({ error: "Delete failed" });
  }
};
const deleteHomeworkAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;

    const assignment = await HomeworkAssignment.findByPk(id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    const homework = await Homework.findOne({
      where: { id: assignment.homework_id,school_id,teacher_id:user_id },
    });
    if (!homework) return res.status(404).json({ error: "Not found or unauthorized" });
     const solvedFile = assignment.solved_file;
    if (solvedFile) {
      await deleteFile(solvedFile);
    }
    await assignment.destroy();

    res.status(200).json({ message: "Deleted successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error deleting homework assignment:",
      error,
    );
    res.status(500).json({ error: "Delete failed" });
  }
}
const permanentDeleteHomework = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;
    const homework = await Homework.findOne({
      where: { id: id, school_id, teacher_id,trash:true },
    });
    if (!homework) return res.status(404).json({ error: "Not found" });

    await HomeworkAssignment.destroy({ where: { homework_id: id } });
    await homework.destroy();

    res.status(200).json({ message: "Deleted successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error permanently deleting homework:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const restoreHomework = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;
    const homework = await Homework.findOne({
      where: { id: id, school_id, teacher_id,trash:true },
    });
    if (!homework) return res.status(404).json({ error: "Not found" });

    await Homework.update({ trash: false }, { where: { id: id } });

    res.json({
      message: `restored 'description : ${homework.description}'`,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error restoring homework:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const bulkUpdateHomeworkAssignments = async (req, res) => {
  try {
    const { homework_id, assignments } = req.body;

    if (!homework_id || !Array.isArray(assignments)) {
      return res
        .status(400)
        .json({ error: "homework_id and assignments array are required" });
    }

    const updatePromises = assignments.map(async (item) => {
      const updateData = {
        remarks: item.remarks,
        points: item.points,
      };
      if (item.is_seen !== undefined) {
        updateData.is_seen = item.is_seen;
      }
      return HomeworkAssignment.update(
        updateData,
        {
          where: {
            homework_id,
            student_id: item.student_id,
          },
        },
      );
    });

    await Promise.all(updatePromises);

    res
      .status(200)
      .json({ message: "Homework assignments updated successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error bulk updating homework assignments:",
      error,
    );
    console.error("Bulk update failed:", error);
    res.status(500).json({ error: "Bulk update failed" });
  }
};
const getHomeworkAssignmentById = async (req, res) => {
  try {
    const { id } = req.params;
    const assignment = await HomeworkAssignment.findByPk(id, {
      include: [
        {
          model: Student,
          attributes: ["id", "reg_no", "full_name", "image"],
        },
      ],
    });
    if (!assignment) return res.status(404).json({ error: "Not found" });
    res.status(200).json(assignment);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting homework assignment:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getHomeworkByTeacher = async (req, res) => {
  try {
    const teacher_id = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { count, rows } = await Homework.findAndCountAll({
      offset,
      limit,
      distinct: true,
      where: {
        teacher_id,
        trash: false,
        title: { [Op.like]: `%${searchQuery}%` },
      },
      attributes: [
        "id",
        "title",
        "description",
        "due_date",
        "class_id",
        "type",
        "createdAt",
      ],
      include: [
        {
          model: Class,
          attributes: ["id", "classname"],
        },
      ],

      order: [["createdAt", "DESC"]],
    });
    const grouped = rows.reduce((acc, hw) => {
      const dateKey = hw.createdAt.toISOString().split("T")[0];
      // const dateKey = hw.createdAt;
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(hw);
      return acc;
    }, {});

    const groupedHomework = Object.keys(grouped).map((date) => ({
      date,
      homeworks: grouped[date],
    }));

    const totalPages = Math.ceil(count / limit);

    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      groupedHomework,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting homework by teacher:",
      error,
    );

    res.status(500).json({ error: error.message });
  }
};
const getMissingStudentsfromClassByHomeworkId = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;

    const homework = await Homework.findOne({
      where: {
        id,
        school_id,
        trash: false,
        teacher_id,
      },
      attributes: [
        "id",
        "class_id",
      ],
    });

    if (!homework) {
      return res.status(404).json({
        error: "Homework not found",
      });
    }

    if (!homework.class_id) {
      return res.status(400).json({
        error: "Homework is not assigned to a class",
      });
    }

    const students = await Student.findAll({
      where: {
        class_id: homework.class_id,
        school_id,
        trash: false,
      },
      attributes: [
        "id",
        "full_name",
        "roll_number",
        "image",
      ],
      order: [
        ["roll_number", "ASC"],
      ],
    });

    if (!students.length) {
      return res.status(200).json({
        homework_id: homework.id,
        class_id: homework.class_id,
        total_students: 0,
        assigned_students: 0,
        missing_students: 0,
        students: [],
      });
    }

    const assignments = await HomeworkAssignment.findAll({
      where: {
        homework_id: homework.id,
      },
      attributes: [
        "student_id",
      ],
    });

    const assignedStudentIds = new Set(
      assignments.map(
        (assignment) =>
          Number(assignment.student_id)
      )
    );

    const missingStudents = students.filter(
      (student) =>
        !assignedStudentIds.has(
          Number(student.id)
        )
    );

    return res.status(200).json({
      homework_id: homework.id,
      class_id: homework.class_id,
      total_students: students.length,
      assigned_students: students.length -
        missingStudents.length,
      missing_students: missingStudents.length,
      students: missingStudents,
    });

  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching missing homework students:",
      error
    );

    console.error(
      "Error fetching missing homework students:",
      error
    );

    return res.status(500).json({
      error: error.message,
    });
  }
};
const createAttendance = async (req, res) => {
  try {
    const school_id = req.user.school_id || "";
    const teacher_id = req.user.user_id || "";
    const { class_id, subject_id, period, date, students } = req.body;

    if (
      !school_id ||
      !class_id ||
      !period ||
      !date ||
      !students ||
      !Array.isArray(students)
    ) {
      return res.status(400).json({ error: "Missing or invalid fields" });
    }

    const leaveStudents = await LeaveRequest.findAll({
      where: {
        school_id,
        role: "student",
        status: "approved",
        from_date: { [Op.lte]: date },
        to_date: { [Op.gte]: date },
        trash: false,
      },
      attributes: ["student_id"],
    });

    const leaveStudentIds = leaveStudents.map((leave) => leave.student_id);

    const filteredStudents = students.filter(
      (student) => !leaveStudentIds.includes(student.student_id),
    );

    let attendance = await Attendance.findOne({
      where: {
        school_id,
        class_id,
        period,
        date,
      },
    });

    if (attendance) {
      await attendance.update({
        subject_id,
      });
    } else {
      attendance = await Attendance.create({
        teacher_id,
        school_id,
        class_id,
        subject_id,
        period,
        date,
      });
    }

    const records = filteredStudents.map((student) => ({
      attendance_id: attendance.id,
      student_id: student.student_id,
      status: student.status,
      remarks: student.remarks || null,
    }));

    const insertedRecords = await AttendanceMarked.bulkCreate(records, {
      returning: true,
    });

    const absentStudents = filteredStudents.filter(
      (s) => s.status.toLowerCase() === "absent",
    );

    if (absentStudents.length > 0) {
      const absentStudentIds = absentStudents.map((s) => s.student_id);

      const studentRecords = await Student.findAll({
        where: { id: absentStudentIds },
        attributes: ["id", "guardian_id", "full_name"],
      });

      const markedIdMap = {};
      insertedRecords.forEach((rec) => {
        markedIdMap[rec.student_id] = rec.id;
      });

      const guardianIds = studentRecords.map((s) => s.guardian_id);
      const guardians = await User.findAll({
        where: {
          id: guardianIds,
          fcm_token: { [Op.ne]: null },
        },
        attributes: ["id", "fcm_token", "name"],
      });

      const tokens = guardians.map((g) => g.fcm_token);
      let status;
      if (tokens.length > 0) {
        for (const student of studentRecords) {
          const guardian = guardians.find((g) => g.id === student.guardian_id);

          if (guardian && guardian.fcm_token) {
            const absentNames = studentRecords.map((s) => s.full_name).join(", ");
            const title = "Student Absence Alert";
            const body = `Your child ${absentNames} was marked absent on ${date} during the ${period} period..`;
            const attendanceMarkedId = markedIdMap[student.id];
            status = await sendPushNotification(tokens, title, body, {
              type: "attendance_alert",
              date: String(date),
              attendance_id: String(attendance.id),
              attendanceMarkedIds: JSON.stringify(attendanceMarkedId),
              student_id: JSON.stringify(student.id), // Convert array to JSON string
            });
          }
        }
      }
    }
    res.status(201).json({
      message: attendance ? "Attendance updated" : "Attendance created",
      attendance_id: attendance.id,
      inserted_count: insertedRecords.length,
      // notifications_sent: notificationResults.length,
      // notification_details: notificationResults,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Create Attendance Error:", error);
    console.error("Create Attendance Error:", error);
    res.status(500).json({ error: "Failed to create/update attendance" });
  }
};

const getAllAttendance = async (req, res) => {
  try {
    const date = req.query.date || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const school_id = req.user.school_id;
    const teacher_id = req.user.user_id;
    const whereClause = {
      trash: false,
      school_id,
      teacher_id,
    };

    if (date) {
      whereClause.date = date;
    }

    const { count, rows: attendance } = await Attendance.findAndCountAll({
      offset,
      distinct: true,
      limit,

      where: whereClause,
      include: [
        {
          model: AttendanceMarked,
          attributes: ["id", "status", "remarks"],
          include: [
            { model: Student, attributes: ["id", "full_name", "image"] },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      attendance,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Get All Attendance Error:", error);
    res.status(500).json({ error: error.message });
  }
};
const getAttendanceById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const attendance = await Attendance.findOne({
      where: { id, trash: false, school_id },
      include: [
        {
          model: AttendanceMarked,
          separate: true, // Important for ordering nested include
          order: [[{ model: Student }, "roll_number", "ASC"]],
          attributes: ["id", "status", "remarks"],
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "image", "roll_number"],
            },
          ],
        },
        {model: Class,attributes: ["id", "classname"], },
        {model: Subject,attributes: ["id", "subject_name"],},
        { model: User, attributes: ["id", "name"] },

      ],
    });

    if (!attendance) {
      return res.status(404).json({ error: "Not found" });
    }
    res.json(attendance);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Get Attendance By Id Error:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};

const updateAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const { subject_id, period, date } = req.body;

    const attendance = await Attendance.findOne({
      where: { id, trash: false, school_id, teacher_id },
    });
    const existingAttendance = await Attendance.findOne({
      where: {
        school_id,
        class_id: attendance.class_id,
        period,
        date,
      },
    });
    if (existingAttendance && existingAttendance.id != id) {
      return res.status(400).json({ error: "Attendance already exists" });
    }

    if (!attendance) return res.status(404).json({ error: "Not found" });
    await Attendance.update({ subject_id, period, date }, { where: { id } });
    res.json({ message: "Updated", attendance });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Update Attendance Error:", error);
    res.status(500).json({ error: error.message });
  }
};
const updateAttendanceMarkedById = async (req, res) => {
  try {
    const { id } = req.params;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const { status, remarks } = req.body;
    const attendanceMarked = await AttendanceMarked.findByPk(id);
    if (!attendanceMarked) return res.status(404).json({ error: "Not found" });
    const attendance = await Attendance.findOne({
      where: {
        id: attendanceMarked.attendance_id,
        trash: false,
        school_id,
        teacher_id,
      },
    });
    if (!attendance)
      return res.status(404).json({ error: "Attendance Not found" });

    await AttendanceMarked.update({ status, remarks }, { where: { id } });

    res.json({ message: "Updated" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      " Update Attendance Marked Error:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
// Bulk update attendance marked
const bulkUpdateAttendanceById = async (req, res) => {
  try {
    const { attendance_id } = req.params;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const { data } = req.body;
    if (!attendance_id || !Array.isArray(data)) {
      return res
        .status(400)
        .json({ error: "attendance_id and data array are required" });
    }
    const attendance = await Attendance.findOne({
      where: { id: attendance_id, trash: false, school_id, teacher_id },
    });
    if (!attendance)
      return res.status(404).json({ error: "Attendance Not found" });

    const updatePromises = data.map(async (item) => {
      return AttendanceMarked.update(
        {
          status: item.status,
          remarks: item.remarks,
        },
        {
          where: {
            id: item.id,
            attendance_id: attendance_id,
          },
        },
      );
    });

    await Promise.all(updatePromises);

    res.status(200).json({ message: "Attendance marked updated successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Bulk Update Attendance Marked Error:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};

const getAttendanceByclassIdAndDate = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const class_id = req.query.class_id;
    const period = req.query.period || 1;
    const date = req.query.date || moment().format("YYYY-MM-DD");
    if (!school_id || !class_id || !date || !period) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const attendance = await Attendance.findOne({
      where: { school_id, class_id, date, period },
      attributes: [
        "id",
        "period",
        "date",
        "class_id",
        "subject_id",
        "teacher_id",
        "trash",
      ],
      include: [
        {
          model: User,
          attributes: ["id", "name", "role"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name"],
        },
        {
          model: AttendanceMarked,
          separate: true,
          attributes: ["id", "status", "remarks"],
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "roll_number"],
            },
          ],
        },
      ],
    });

    if (attendance && attendance.teacher_id) {
      res.json({ status: "recorded", attendance, trash: attendance.trash });
    } else {
      const students = await Student.findAll({
        where: { class_id, school_id, trash: false },
        attributes: ["id", "full_name", "roll_number"],
        order: [["roll_number", "ASC"]],
        include: [
          {
            model: AttendanceMarked,
            where: { attendance_id: attendance ? attendance.id : 0 },
            attributes: ["id", "status"],
            required: false,
          },
        ], // Order by roll_number
      });
      res.json({
        status: "not_recorded",
        students,
      });
    }
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Get Attendance By Class Id And Date Error:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};

const getAllClassesAttendanceStatus = async (req, res) => {
  try {
    const school_id = req.user.school_id || "";
    const date = req.query.date || moment().format("YYYY-MM-DD");
    const attendanceData = await Attendance.findAll({
      where: { school_id, date: date, trash: false },
      attributes: ["id", "period", "date", "class_id", "subject_id"],
      include: [
        {
          model: AttendanceMarked,
          attributes: ["id", "status", "remarks"],
          include: [{ model: Student, attributes: ["id", "full_name"] }],
        },
        { model: Class, attributes: ["id", "classname"] },
        { model: Subject, attributes: ["id", "subject_name"] },
      ],
    });

    if (!attendanceData || attendanceData.length === 0) {
      return res
        .status(404)
        .json({ error: "No attendance found for this date" });
    }

    // Grouping by class_id and then period
    const grouped = {};

    attendanceData.forEach((att) => {
      const classId = att.class_id;
      const className = att.Class?.classname;
      const subjectName = att.Subject?.subject_name;
      const period = att.period;

      if (!grouped[classId]) {
        grouped[classId] = {
          class_id: classId,
          class_name: className,
          date: att.date,
          periods: {},
        };
      }

      if (!grouped[classId].periods[period]) {
        grouped[classId].periods[period] = {
          subject: subjectName,
          total_present: 0,
          total_absent: 0,
          total_leave: 0,
          total_late: 0,
          total_students: 0,

          // attendance_records: [],
        };
      }

      const currentPeriod = grouped[classId].periods[period];

      att.AttendanceMarkeds.forEach((mark) => {
        if (mark.status === "present") currentPeriod.total_present += 1;
        if (mark.status === "absent") currentPeriod.total_absent += 1;
        if (mark.status === "leave") currentPeriod.total_leave += 1;
        if (mark.status === "late") currentPeriod.total_late += 1;
        currentPeriod.total_students += 1;
      });
    });

    res.json({ status: "checked", attendance: Object.values(grouped) });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Get All Classes Attendance Status Error:",
      error,
    );
    console.error("Error fetching attendance:", error);
    res.status(500).json({ error: error.message });
  }
};

const deleteAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const attendance = await Attendance.findOne({
      where: { id, trash: false, school_id, teacher_id },
    });
    if (!attendance) return res.status(404).json({ error: "Not found" });

    await Attendance.update({ trash: true }, { where: { id: id } });
    res.status(200).json({
      message: `Deleted successfully.`,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error deleting attendance:",
      error,
    );
    res.status(500).json({ error: "Delete failed" });
  }
};

const restoreAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const attendance = await Attendance.findOne({
      where: { id, trash: false, school_id, teacher_id },
    });
    if (!attendance) return res.status(404).json({ error: "Not found" });

    await Attendance.update({ trash: false }, { where: { id: id } });

    res.json({
      message: `restored successfully.`,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error restoring attendance:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
//get trashed attendance

const permanentDeleteAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const attendance = await Attendance.findOne({
      where: { id, trash: true, school_id, teacher_id },
    });
    if (!attendance) return res.status(404).json({ error: "Not found" });

    await AttendanceMarked.destroy({ where: { attendance_id: id } });
    await Attendance.destroy({ where: { id } });
    res.json({ message: "Peremently Deleted" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error deleting attendance:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getTrashedAttendanceByTeacher = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const whereClause = {
      trash: true,
      school_id,
    };
    if (teacher_id) {
      whereClause.teacher_id = teacher_id;
    }

    const { count, rows: attendance } = await Attendance.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      include: [
        {
          model: Class,
          attributes: ["id", "classname"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name"],
        },
      ],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      attendance,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting trashed attendance:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getAttendanceByTeacher = async (req, res) => {
  try {
    const teacher_id = req.user.user_id;
    const school_id = req.user.school_id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const date = req.query.date || "";
    const whereClause = {
      trash: false,
      teacher_id,
      school_id,
    };
    if (date) {
      whereClause.date = date;
    }

    const { count, rows: attendance } = await Attendance.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      attributes: ["id", "period", "date"],
      include: [
        {
          model: Class,
          attributes: ["id", "classname"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name"],
        },
      ],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      attendance,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error getting attendance:", error);
    res.status(500).json({ error: error.message });
  }
};
const getAllDuties = async (req, res) => {
  try {
    const staff_id = req.user.user_id;
    const searchQuery = req.query.q || "";
    const deadline = req.query.deadline || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {
      trash: false,
    };

    if (deadline) {
      whereClause.deadline = deadline;
    }
    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { description: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { count, rows } = await DutyAssignment.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: { staff_id },
      attributes: ["id", "remarks", "status", "solved_file", "createdAt"],
      include: [
        {
          model: Duty,
          where: whereClause,
          attributes: [
            "id",
            "title",
            "description",
            "deadline",
            "file",
            "start_date",
            "createdAt",
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const grouped = rows.reduce((acc, Duties) => {
      const dateKey = Duties.createdAt.toISOString().split("T")[0];
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(Duties);
      return acc;
    }, {});

    // Convert object to desired array format
    const groupedDuties = Object.keys(grouped)
      .sort((a, b) => new Date(b) - new Date(a)) // newest date first
      .map((date) => ({
        date,
        requests: grouped[date],
      }));
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      duties: groupedDuties,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error in getAllDuties →", error);
    res.status(500).json({ error: "Failed to fetch duties" });
  }
};
const getAssignedDutyById = async (req, res) => {
  try {
    const id = req.params.id;
    const staff_id = req.user.user_id;
    const duty = await DutyAssignment.findOne({
      where: { id, staff_id },
      attributes: ["id", "remarks", "status", "solved_file"],
      include: [
        {
          model: Duty,

          attributes: [
            "id",
            "title",
            "description",
            "deadline",
            "file",
            "start_date",
          ],
          include: [
            { model: User, attributes: ["id", "name"] },

      ],
        },
      ],
    });

    if (!duty) {
      return res.status(404).json({ error: "Duty not found" });
    }

    res.json(duty);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in getAssignedDutyById :",
      error,
    );
    res.status(500).json({ error: "Failed to fetch duty" });
  }
};
const updateAssignedDuty = async (req, res) => {
  try {
    const { id } = req.params;
    const staff_id = req.user.user_id;
    const { remarks, status } = req.body;
    const assignedDuty = await DutyAssignment.findOne({
      where: {
        id,
        staff_id,
      },
    });
    if (!assignedDuty) {
      return res.status(404).json({ error: "Not found" });
    }
    let fileName = assignedDuty.solved_file;
    const newFileUrl = req.uploadedFiles?.solved_file?.url || null; 
    if (newFileUrl) {
      if (fileName) {
        await deleteFile(fileName);
      }
      fileName = newFileUrl;
    }
    const updatedDuty = await assignedDuty.update({
      status,
      remarks,
      solved_file: fileName,
    });
    res.json({ message: "Updated", updatedDuty });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "updateAssignedDuty →", error);
    res.status(500).json({ error: error.message });
  }
};
const createAchievementWithStudents = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    const {
      title,
      description,
      category,
      date,
      awarding_body,
      students,
      level,
    } = req.body;
    if (
      students === undefined ||
      students.length === 0 ||
      students[0].student_id === undefined
    ) {
      return res
        .status(400)
        .json({ error: "At least one student id is required" });
    }

    let parsedStudents;
    if (typeof students === "string") {
      parsedStudents = JSON.parse(students);
    } else {
      parsedStudents = students;
    }
    const existingAchievement = await Achievement.findOne({
      where: {
        school_id,
        title,
        date,
        recorded_by,
      },
    });

    if (existingAchievement) {
      return res
        .status(400)
        .json({ error: "An achievement with the same title already exists" });
    }
    const achievement = await Achievement.create({
      school_id,
      title,
      description,
      category,
      level: level || "class",
      date,
      awarding_body,
      recorded_by,
    });

    const studentAchievements = await Promise.all(
      parsedStudents.map(async (student, index) => {
       

        return {
          achievement_id: achievement.id,
          student_id: student.student_id,
          status: student.status,
          remarks: student.remarks,
        };
      }),
    );

    await StudentAchievement.bulkCreate(studentAchievements);

    res.status(201).json({
      message: "Achievement with students saved successfully",
      achievement,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "createAchievementWithStudents :",
      error,
    );
    console.error("Error:", error);
    res.status(500).json({ error: "Server error" });
  }
};
const getAllAchievementsByStaffId = async (req, res) => {
  try {
    const staffId = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {
      trash: false,
      recorded_by: staffId,
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { description: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { count, rows: achievements } = await Achievement.findAndCountAll({
      offset,
      distinct: true, // Add this line
      limit,
      where: whereClause,
      attributes: ["id", "title", "description", "category", "level", "date"],

      order: [["createdAt", "DESC"]],
    });

    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      achievements,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "getAllAchievementsByStaffId →",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
};

const getAchievementById = async (req, res) => {
  try {
     const id = req.params.id;
    const school_id = req.user.school_id;
    const achievement = await Achievement.findOne({
      where: { id, school_id, trash: false },
      attributes: ["id", "title", "description", "category", "level", "date"],
      include: [
        {
          model: StudentAchievement,
          attributes: ["student_id", "status", "proof_document", "remarks"],
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no", "image"],
              include: [
                {
                  model: Class,
                  attributes: ["id", "classname", "year", "division"],
                },
              ],
            },
          ],
        },
        {
          model: User,
          attributes: ["id", "name"],
        },
      ],
    });
    if (!achievement) {
      return res.status(404).json({ error: "Achievement not found" });
    }
    res.status(200).json(achievement);
  } catch (error) {
    logger.error("userId:", req.user.user_id, "getAchievementById :", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

const updateAchievement = async (req, res) => {
  try {
    const id = req.params.id;
    const recorded_by = req.user.user_id;
    const achievement = await Achievement.findOne({
      where: { id, recorded_by },
      attributes: ["id", "title", "description", "category", "level", "date"],
    });

    if (!achievement) {
      return res.status(404).json({ error: "Achievement not found" });
    }
    const { title, description, category, level, date, awarding_body } =
      req.body;

    await achievement.update({
      title,
      description,
      category,
      level,
      date,
      awarding_body,
    });
    res
      .status(200)
      .json({ message: "Achievement updated successfully", achievement });
  } catch (error) {
    console.error("Error:", error);
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in updateAchievement:",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
};
const deleteAchievement = async (req, res) => {
  try {
    const recorded_by = req.user.user_id;
    const school_id = req.user.school_id;
    const achievement = await Achievement.findOne({
      where: { id: req.params.id, recorded_by, school_id },
    });
    if (!achievement) {
      return res.status(404).json({ error: "Achievement not found" });
    }

    await Achievement.update({ trash: true }, { where: { id: req.params.id } });
    res.status(200).json({ message: "Achievement trashed successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in deleteAchievement:",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
};
const restoreAchievement = async (req, res) => {
  try {
    const recorded_by = req.user.user_id;
    const school_id = req.user.school_id;
    await Achievement.update(
      { trash: false, recorded_by, school_id },
      { where: { id: req.params.id } },
    );
    res.status(200).json({ message: "Achievement restored successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in restoreAchievement:",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
};
const updateStudentAchievement = async (req, res) => {
  try {
    const recorded_by = req.user.user_id;

    const { status, remarks } = req.body;
    if (
      status !== "1st prize" &&
      status !== "2nd prize" &&
      status !== "3rd prize" &&
      status !== "participant" &&
      status !== "other"
    ) {
      return res.status(400).json({ error: "Invalid status" });
    }
    const StudentAchievementData = await StudentAchievement.findOne({
      where: { id: req.params.id },
      attributes: ["id", "status", "proof_document", "remarks"],
      include: [
        {
          model: Achievement,
          where: { recorded_by },
          attributes: ["id", "title"],
        },
      ],
    });
    if (!StudentAchievementData) {
      return res.status(404).json({ error: "Student achievement not found" });
    }
    await StudentAchievementData.update({
      status,
      remarks,
    });
    res.status(200).json({
      message: "Student achievement updated successfully",
      StudentAchievementData,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in updateStudentAchievement:",
      error,
    );
    console.error("Error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
const createLeaveRequest = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const role = req.user.role || "staff";
    const {
      from_date,
      to_date,
      leave_type,
      reason,
      leave_duration,
      half_section,
    } = req.body;
    if (!from_date || !to_date || !leave_type || !reason) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const existingRequest = await LeaveRequest.findOne({
      where: {
        school_id: school_id,
        user_id: user_id,
        from_date: from_date,
        to_date: to_date,
      },
    });

    if (existingRequest) {
      return res.status(400).json({ error: "Leave request already exists" });
    }

    const attachmentUrl = req.uploadedFiles?.attachment?.url || null;
    const data = await LeaveRequest.create({
      school_id: school_id,
      user_id: user_id,
      role: role,
      from_date: from_date,
      to_date: to_date,
      leave_type: leave_type,
      reason: reason,
      attachment: attachmentUrl,
      leave_duration,
      half_section,
    });
    res.status(201).json(data);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in createLeaveRequest:",
      error,
    );
    console.error("Create Error:", error);
    res.status(500).json({ error: "Failed to create leave request" });
  }
};

const getAllLeaveRequests = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    if (!user_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const searchQuery = req.query.q || "";
    const date = req.query.date || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {
      trash: false,
      user_id: user_id,
    };
    if (searchQuery) {
      whereClause[Op.or] = [{ reason: { [Op.like]: `%${searchQuery}%` } }];
    }
    if (date) {
      whereClause[Op.or] = [
        { from_date: { [Op.like]: `%${date}%` } },
        { to_date: { [Op.like]: `%${date}%` } },
      ];
    }
    const { count, rows: leaves } = await LeaveRequest.findAndCountAll({
      offset,
      distinct: true, // Add this line
      limit,
      where: whereClause,
      include: [
        {
          model: User,
          attributes: ["id", "name", "email", "phone"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      leaves,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in getAllLeaveRequests:",
      error,
    );
    console.error("Fetch Error:", error);
    res.status(500).json({ error: "Failed to fetch leave requests" });
  }
};

const getLeaveRequestById = async (req, res) => {
  try {
    const Id = req.params.id;
    const user_id = req.user.user_id;
    if (!user_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const data = await LeaveRequest.findOne({
      where: {
        id: Id,
        user_id,
        trash: false,
      },
    });
    if (!data) return res.status(404).json({ error: "Not found" });
    res.status(200).json(data);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching leave request:",
      error,
    );
    console.error("Fetch One Error:", error);
    res.status(500).json({ error: "Failed to fetch leave request" });
  }
};

const updateLeaveRequest = async (req, res) => {
  try {
    const Id = req.params.id;
    const school_id = req.user.school_id || "";
    const {
      user_id,
      from_date,
      to_date,
      leave_type,
      reason,
      leave_duration,
      half_section,
    } = req.body;

    const data = await LeaveRequest.findByPk(Id);
    if (!data) return res.status(404).json({ error: "Not found" });
    const existingRequest = await LeaveRequest.findOne({
      where: {
        school_id: school_id,
        user_id: user_id,
        from_date: from_date,
        to_date: to_date,
        id: { [Op.ne]: Id },
      },
    });
    if (existingRequest) {
      return res.status(400).json({ error: "Leave request already exists" });
    }
 
    const newFileUrl = req.uploadedFiles?.attachment?.url || null;
    let finalFile = data.attachment;
    if (newFileUrl) {
      if (data.attachment) {
        await deleteFile(data.attachment);
      }
      finalFile = newFileUrl;
    }
    await data.update({
      from_date: from_date,
      to_date: to_date,
      leave_type: leave_type,
      reason: reason,
      attachment: finalFile,
      leave_duration,
      half_section,
    });

    res.status(200).json(data);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error in updateLeaveRequest:",
      error,
    );
    console.error("Update Error:", error);
    res.status(500).json({ error: "Failed to update leave request" });
  }
};

const deleteLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const leave = await LeaveRequest.findOne({
      where: {
        id: id,
        user_id: user_id,
        trash: false,
      },
    });
    if (!leave) return res.status(404).json({ error: "Not found" });

    await leave.update({ trash: true });
    res.status(200).json("Successfully deleted");
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error deleting leave request:",
      error,
    );
    console.error("Delete Error:", error);
    res.status(500).json({ error: "Failed to delete leave request" });
  }
};
const restoreLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id } = req.query;

    const leave = await LeaveRequest.findOne({
      where: { id: id, trash: true, user_id: user_id },
    });
    if (!leave) return res.status(404).json({ error: "Not found" });

    await leave.update({ trash: false });
    res.status(200).json("Successfully restored");
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error restoring leave request:",
      error,
    );
    console.error("Restore Error:", error);
    res.status(500).json({ error: "Failed to restore leave request" });
  }
};

const leaveRequestPermission = async (req, res) => {
  try {
    const Id = req.params.id;
    const school_id = req.user.school_id;
    const userId = req.user.user_id;
    const status = req.query.status;
    const admin_remarks = req.query.admin_remarks;

    if (!userId || !status) {
      return res.status(400).json({ error: "User ID and status are required" });
    }

    const leaveRequest = await LeaveRequest.findOne({
      where: { id: Id, trash: false, school_id },
    });
    if (!leaveRequest) return res.status(404).json({ error: "Not found" });

    const SchoolDetails = await School.findOne({
      where: { id: school_id },
      attributes: ["attendance_count"],
    });
    const attendance_count = SchoolDetails.attendance_count;

    leaveRequest.approved_by = userId;
    leaveRequest.admin_remarks = admin_remarks;

    if (status === "approved") {
      leaveRequest.status = "approved";

      const student_id = leaveRequest.student_id;
      const fromDate = moment(leaveRequest.from_date);
      const toDate = moment(leaveRequest.to_date);
      const student = await Student.findOne({
        where: { id: student_id },
      });

      // ✅ Determine period count based on leave type (half/full)
      let periodCount = attendance_count;
      let startCount = 1;
      if (leaveRequest.leave_duration === "half") {
        const divCount = Math.ceil(attendance_count / 2);
        if (leaveRequest.half_section === "afternoon") {
          startCount = divCount + 1;
          periodCount = attendance_count;
        } else {
          periodCount = divCount;
        }
      }
      const dates = [];
      let current = moment(fromDate);
      while (current.isSameOrBefore(toDate, "day")) {
        dates.push(current.format("YYYY-MM-DD"));
        current.add(1, "days");
      }

      for (const date of dates) {
        for (let period = startCount; period <= periodCount; period++) {
          let attendance = await Attendance.findOrCreate({
            where: {
              school_id,
              date,
              class_id: student.class_id,
              period,
            },
          });
          const attendanceRecord = await AttendanceMarked.findOne({
            where: {
              attendance_id: attendance[0].id,
              student_id,
            },
          });

          if (attendanceRecord) {
            // update existing
            await attendanceRecord.update({
              status: "leave",
              remarks:
                leaveRequest.leave_type === "half"
                  ? "Half-day Leave approved"
                  : "Full-day Leave approved",
            });
          } else {
            // create new
            await AttendanceMarked.create({
              attendance_id: attendance[0].id,
              student_id,
              status: "leave",
              remarks:
                leaveRequest.leave_type === "half"
                  ? "Half-day Leave approved"
                  : "Full-day Leave approved",
            });
          }
        }
      }
    } else if (status === "rejected") {
      leaveRequest.status = "rejected";
    } else {
      return res.status(400).json({ error: "Invalid status" });
    }

    await leaveRequest.save();
    res.status(200).json({
      message: `Leave request ${status} successfully`,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error approving leave request:",
      error,
    );
    console.error("Approve Error:", error);
    res.status(500).json({ error: "Failed to approve leave request" });
  }
};

const getStudentLeaveRequestsForClassTeacher = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const staff = await Staff.findOne({ where: { user_id, school_id } });
    const class_id = staff ? staff.class_id : null;
    const searchQuery = req.query.q || "";
    const date = req.query.date || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {
      trash: false,
      school_id: school_id,
      role: "student",
    };

    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { description: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    if (date) {
      whereClause.date = date;
    }
    const { count, rows } = await LeaveRequest.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      attributes: [
        "id",
        "user_id",
        "from_date",
        "to_date",
        "status",
        "attachment",
        "leave_type",
        "reason",
        "leave_duration",
        "half_section",
        "createdAt",
      ],
      include: [
        {
          model: Student,
          attributes: ["id", "full_name", "reg_no", "class_id"],
          where: { class_id: class_id },
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    const grouped = rows.reduce((acc, leave) => {
      const dateKey = leave.createdAt.toISOString().split("T")[0];
      if (!acc[dateKey]) acc[dateKey] = [];
      acc[dateKey].push(leave);
      return acc;
    }, {});

    // Convert object to desired array format
    const groupedLeaveRequests = Object.keys(grouped)
      .sort((a, b) => new Date(b) - new Date(a)) // newest date first
      .map((date) => ({
        date,
        requests: grouped[date],
      }));
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      leaveRequests: groupedLeaveRequests,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching leave requests:",
      error,
    );
    console.error("Error fetching leave requests:", error);
    res.status(500).json({ error: "Failed to fetch leave requests" });
  }
};


//parent note section
const createParentNote = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    const { note_title, note_content, studentIds } = req.body;

    if (!note_title || !note_content) {
      return res.status(400).json({
        error: "Note title and content are required",
      });
    }

    let parsedStudentIds = studentIds;

    if (typeof studentIds === "string") {
      try {
        parsedStudentIds = JSON.parse(studentIds);
      } catch {
        return res.status(400).json({
          error: "studentIds must be a valid JSON array",
        });
      }
    }

    if (
      !Array.isArray(parsedStudentIds) ||
      parsedStudentIds.length === 0 ||
      parsedStudentIds.some(
        (id) => !Number.isInteger(Number(id)) || Number(id) <= 0
      )
    ) {
      return res.status(400).json({
        error: "At least one valid student ID is required",
      });
    }

    const existingNote = await ParentNote.findOne({
      where: {
        school_id,
        note_title,
        note_content,
        recorded_by,
        trash: false,
      },
    });

    if (existingNote) {
      return res.status(400).json({
        error: "Note already exists",
      });
    }

    const note_attachment =
      req.uploadedFiles?.note_attachment?.url || null;

    const note = await ParentNote.create({
      school_id,
      note_title,
      note_content,
      note_attachment,
      recorded_by,
    });

    await ParentNoteStudent.bulkCreate(
      [...new Set(parsedStudentIds.map(Number))].map((student_id) => ({
        parentnote_id: note.id,
        student_id,
      }))
    );

    return res.status(201).json({
      message: "Parent note created successfully",
      note,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error creating parent note:",
      error
    );

    return res.status(500).json({
      error: error.message,
    });
  }
};

const getAllParentNotesByTeacher = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const searchQuery = req.query.q || "";
    const whereClause = {
      school_id,
      recorded_by,
      trash: false,
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { note_title: { [Op.like]: `%${searchQuery}%` } },
        { note_content: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { count, rows: notes } = await ParentNote.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      include: [
        {
          model: ParentNoteStudent,
          attributes: ["id", "student_id", "is_seen"],
          where: { trash: false },
          required: false,
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no", "class_id"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);

    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      notes,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching parent notes:",
      error,
    );
    console.error("Error fetching parent notes:", error);
    res.status(500).json({ error: "Failed to fetch parent notes" });
  }
};
const getParentNoteById = async (req, res) => {
  try {
    const id = req.params.id;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    const note = await ParentNote.findOne({
      where: { id, school_id, recorded_by, trash: false },
      include: [
        {
          model: ParentNoteStudent,
          attributes: ["id", "student_id", "is_seen"],
          where: { trash: false },
          required: false,
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no", "class_id"],
            },
          ],
        },
      ],
    });

    if (!note) {
      return res.status(404).json({ error: "Parent note not found" });
    }

    res.status(200).json(note);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching parent note:",
      error,
    );
    console.error("Error fetching parent note:", error);
    res.status(500).json({ error: "Failed to fetch parent note" });
  }
};
const updateParentNote = async (req, res) => {
  try {
    const noteId = req.params.id;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    const { note_title, note_content, studentIds } = req.body;

    const note = await ParentNote.findOne({
      where: {
        id: noteId,
        school_id,
        recorded_by,
        trash: false,
      },
    });

    if (!note) {
      return res.status(404).json({
        error: "Parent note not found",
      });
    }

    let parsedStudentIds = studentIds;

    if (typeof studentIds === "string") {
      try {
        parsedStudentIds = JSON.parse(studentIds);
      } catch {
        return res.status(400).json({
          error: "studentIds must be a valid JSON array",
        });
      }
    }

    if (parsedStudentIds !== undefined) {
      if (
        !Array.isArray(parsedStudentIds) ||
        parsedStudentIds.some(
          (id) => !Number.isInteger(Number(id)) || Number(id) <= 0
        )
      ) {
        return res.status(400).json({
          error: "studentIds must be an array of valid student IDs",
        });
      }

      parsedStudentIds = [
        ...new Set(parsedStudentIds.map(Number)),
      ];
    }

    const updatedTitle = note_title ?? note.note_title;

    if (updatedTitle) {
      const existingNote = await ParentNote.findOne({
        where: {
          school_id,
          recorded_by,
          note_title: updatedTitle,
          trash: false,
          id: { [Op.ne]: noteId },
        },
      });

      if (existingNote) {
        return res.status(400).json({
          error: "Note with same title exists",
        });
      }
    }

    let fileName = note.note_attachment;
    const newFileUrl = req.uploadedFiles?.note_attachment?.url;

    if (newFileUrl) {
      fileName = newFileUrl;
    }

    const updatedNote = await note.update({
      note_title: updatedTitle,
      note_content: note_content ?? note.note_content,
      note_attachment: fileName,
    });

    if (newFileUrl && note.note_attachment && note.note_attachment !== newFileUrl) {
      try {
        await deleteFile(note.note_attachment);
      } catch (deleteError) {
        logger.error("Error deleting previous attachment:", deleteError);
      }
    }

    if (parsedStudentIds !== undefined) {
      const existingLinks = await ParentNoteStudent.findAll({
        where: {
          parentnote_id: noteId,
          trash: false,
        },
      });

      const existingIds = new Set(
        existingLinks.map((item) => Number(item.student_id))
      );

      const incomingIds = new Set(parsedStudentIds);

      const linksToCreate = parsedStudentIds
        .filter((student_id) => !existingIds.has(student_id))
        .map((student_id) => ({
          parentnote_id: noteId,
          student_id,
          trash: false,
        }));

      if (linksToCreate.length > 0) {
        await ParentNoteStudent.bulkCreate(linksToCreate);
      }

      const linksToDelete = existingLinks.filter(
        (item) => !incomingIds.has(Number(item.student_id))
      );

      if (linksToDelete.length > 0) {
        await ParentNoteStudent.destroy({
          where: {
            id: linksToDelete.map((item) => item.id),
          },
        });
      }
    }

    return res.status(200).json({
      message: "Parent note updated successfully",
      updatedNote,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating parent note:",
      error
    );

    return res.status(500).json({
      error: "Failed to update parent note",
    });
  }
};

const deleteParentNote = async (req, res) => {
  try {
    const noteId = req.params.id;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    const note = await ParentNote.findOne({
      where: { id: noteId, school_id, recorded_by, trash: false },
    });

    if (!note) {
      return res.status(404).json({ error: "Parent note not found" });
    }
    await note.update({ trash: true });
    await ParentNoteStudent.update(
      { trash: true },
      { where: { parentnote_id: noteId } },
    );
    res.status(200).json({ message: "Parent note deleted successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error deleting parent note:",
      error,
    );
    console.error("Error deleting parent note:", error);
    res.status(500).json({ error: "Failed to delete parent note" });
  }
};
const getTrashedParentNotes = async (req, res) => {
  try {
   const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const searchQuery = req.query.q || "";
    const whereClause = {
      school_id,
      recorded_by,
      trash: true,
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { note_title: { [Op.like]: `%${searchQuery}%` } },
        { note_content: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { count, rows: notes } = await ParentNote.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      include: [
        {
          model: ParentNoteStudent,
          attributes: ["id", "student_id", "is_seen"],
          where: { trash: false },
          required: false,
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no", "class_id"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);

    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      notes,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching trashed parent notes:",
      error,
    );
    console.error("Error fetching trashed parent notes:", error);
    res.status(500).json({ error: "Failed to fetch trashed parent notes" });
  }
}

const restoreParentNote = async (req, res) => {
  try {
    const noteId = req.params.id;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    const note = await ParentNote.findOne({
      where: { id: noteId, school_id, recorded_by, trash: true },
    });

    if (!note) {
      return res.status(404).json({ error: "Parent note not found" });
    }
    await note.update({ trash: false });
    await ParentNoteStudent.update(
      { trash: false },
      { where: { parentnote_id: noteId } },
    );
    res.status(200).json({ message: "Parent note restored successfully" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error restoring parent note:",
      error,
    );
    console.error("Error restoring parent note:", error);
    res.status(500).json({ error: "Failed to restore parent note" });
  }
}
const permanentlyDeleteParentNote = async (req, res) => {
  try {
    const noteId = req.params.id;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    const note = await ParentNote.findOne({
      where: { id: noteId, school_id, recorded_by, trash: true },
    });

    if (!note) {
      return res.status(404).json({ error: "Parent note not found" });
    }
    if (note.note_attachment) {
      deleteFile(note.note_attachment);
    }
    await note.destroy();
    await ParentNoteStudent.destroy({ where: { parentnote_id: noteId } });
    res.status(200).json({ message: "Parent note deleted permanently" });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error permanently deleting parent note:",
      error,
    );
    console.error("Error permanently deleting parent note:", error);
    res.status(500).json({ error: "Failed to permanently delete parent note" });
  }
}
const getTodayTimetableForStaff = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const staff_id = req.user.user_id;

    const indiaDateParts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());

    const getPart = (type) =>
      indiaDateParts.find((part) => part.type === type)?.value;

    const weekdayMap = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };

    let today = weekdayMap[getPart("weekday")];
    const currentHour = Number(getPart("hour"));

    let year = Number(getPart("year"));
    let month = Number(getPart("month"));
    let day = Number(getPart("day"));
    let message = "today's timetable";

    // After 7 PM IST, return tomorrow's timetable.
    if (currentHour >= 19) {
      today = (today + 1) % 7;
      message = "tomorrow's timetable";

      const tomorrow = new Date(Date.UTC(year, month - 1, day + 1));

      year = tomorrow.getUTCFullYear();
      month = tomorrow.getUTCMonth() + 1;
      day = tomorrow.getUTCDate();
    }

    // YYYY-MM-DD format, suitable for a Sequelize DATEONLY column.
    const targetDate = `${year}-${String(month).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`;

    const timetable = await Timetable.findAll({
      where: {
        school_id,
        staff_id,
        day_of_week: today,
      },
      order: [["period_number", "ASC"]],
      include: [
        {
          model: Subject,
          attributes: ["id", "subject_name"],
        },
        {
          model: Class,
          attributes: ["id", "classname"],
        },
      ],
    });

    const substitutions = await TimetableSubstitution.findAll({
      where: {
        sub_staff_id: staff_id,
        school_id,
        date: targetDate,
      },
      order: [
        ["date", "ASC"],
        ["timetable_id", "ASC"],
      ],
      include: [
        {
          model: Timetable,
          attributes: ["id", "day_of_week", "period_number"],
          required: false,
          include: [
            {
              model: Class,
              attributes: ["id", "classname"],
            },
          ],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name"],
        },
      ],
    });

    return res.json({
      message: `Here is ${message}`,
      today,
      date: targetDate,
      timetable,
      substitutions,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "getTodayTimetableForStaff error:",
      error,
    );

    console.error("getTodayTimetableForStaff error:", error);

    return res.status(500).json({
      error: error.message,
    });
  }
};
const getAllDaysTimetableForStaff = async (req, res) => {
  try {
    const staff_id = req.user.user_id;
    const school_id = req.user.school_id;
    const timetable = await Timetable.findAll({
      where: {
        staff_id,
        school_id,
      },
      order: [
        ["day_of_week", "ASC"],
        ["period_number", "ASC"],
      ],
      include: [
        { model: Subject, attributes: ["id", "subject_name"] }, // optional
        { model: Class, attributes: ["id", "classname"] }, // optional
      ],
    });

    return res.json({
      timetable,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "getAllDaysTimetableForStaff error:",
      error,
    );
    console.error("getAllDaysTimetableForStaff error:", error);
    return res.status(500).json({ error: error.message });
  }
};
const getMyClassTodayTimetable = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
       const classRecord = await Staff.findOne({
      where: { user_id },
      attributes: ["class_id"],
    });

    if (!classRecord?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }
    const class_id = classRecord.class_id;
    let date = new Date();
    let today = date.getDay();
    let message = "today's timetable";

    // If time >= 19:00 (7PM), shift to tomorrow
    if (date.getHours() >= 19) {
      today = (today + 1) % 7;
      date.setDate(date.getDate() + 1); // Move to next day
      message = "tomorrow's timetable";
    }

    const timetable = await Timetable.findAll({
      where: {
        class_id,
        school_id,
        day_of_week: today,
      },

      order: [["period_number", "ASC"]],
      include: [
        { model: User, attributes: ["id", "name"] },
        { model: Subject, attributes: ["id", "subject_name"] }, // optional
        { model: Class, attributes: ["id", "classname"] }, // optional
      ],
    });
    //the class id used TimetableSubstitution get the substitutions for today
    const substitutions = await TimetableSubstitution.findAll({
      where: { date },
      include: [
        {
          model: Timetable,
          where: { class_id: class_id },
          attributes: ["id", "day_of_week", "class_id", "period_number"],
          required: true,
        },
        {
          model: User,
          attributes: ["id", "name"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name"],
        },
      ],
    });

    return res.json({
      message: `Here is ${message}`,
      today,
      timetable,
      substitutions,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "getTodayTimetableForStaff error:",
      error,
    );
    console.error("getTodayTimetableForStaff error:", error);
    return res.status(500).json({ error: error.message });
  }
};
const getMyClassAllDayTimetable = async (req, res) => {
  try {
      const school_id = req.user.school_id;
      const user_id = req.user.user_id;
      const classRecord = await Staff.findOne({
      where: { user_id },
      attributes: ["class_id"],
    });

    if (!classRecord?.class_id) {
      return res.status(403).json({ error: "You are not assigned to a class" });
    }
    const class_id = classRecord.class_id;
    const timetable = await Timetable.findAll({
      where: {
        class_id,
        school_id,
      },
      attributes: [
        "id",
        "day_of_week",
        "period_number",
        "subject_id",
        "staff_id",
        "createdAt",
      ],
      order: [
        ["day_of_week", "ASC"],
        ["period_number", "ASC"],
      ],
      include: [
        { model: User, attributes: ["id", "name"] },
        { model: Subject, attributes: ["id", "subject_name"] }, // optional
        { model: Class, attributes: ["id", "classname"] }, // optional
      ],
    });
    const grouped = timetable.reduce((acc, entry) => {
      const day = entry.day_of_week;
      if (!acc[day]) {
        acc[day] = [];
      }
      acc[day].push(entry);
      return acc;
    }, {});

    // Convert grouped object to array with "day_of_week" key
    const formatted = Object.keys(grouped).map((day) => ({
      day_of_week: parseInt(day),
      periods: grouped[day],
    }));

    return res.json({
      class_id,
      school_id,
      timetable: formatted,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "getAllDayTimetableByStudentId error:",
      error,
    );
    console.error("getAllDayTimetableByStudentId error:", error);
    return res.status(500).json({ error: error.message });
  }
};
const getNavigationBarCounts = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const staff = await Staff.findOne({ where: { user_id, school_id } });
    const class_id = staff ? staff.class_id : null;

    const studentLeaveRequestCount = await LeaveRequest.count({
      where: {
        school_id,
        role: "student",
        status: "pending",
        trash: false,
      },
      include: [
        {
          model: Student,
          attributes: ["id", "full_name", "reg_no", "class_id"],
          where: { class_id: class_id },
        },
      ],
    });
    const unreadChatCount = await Chat.findAll({
      where: {
        [Op.or]: [{ user1_id: user_id }, { user2_id: user_id }],
      },
      include: [
        {
          model: Message,
          attributes: ["id", "receiver_id", "status"],
          where: { status: { [Op.ne]: "read" }, trash: false },
        },
      ],
    });
    res.json({
      studentLeaveRequestCount,
      unreadChatCount: unreadChatCount.length,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching pending leave request counts by role:",
      error,
    );
    console.error(
      "Error fetching pending leave request counts by role:",
      error,
    );
    res
      .status(500)
      .json({ error: "Failed to fetch pending leave request counts" });
  }
};


const countryTimezones = {
  India: "Asia/Kolkata",
  UAE: "Asia/Dubai",
  "United Arab Emirates": "Asia/Dubai",
  "Saudi Arabia": "Asia/Riyadh",
  Qatar: "Asia/Qatar",
  Oman: "Asia/Muscat",
  Kuwait: "Asia/Kuwait",
  Bahrain: "Asia/Bahrain",
  Singapore: "Asia/Singapore",
  Malaysia: "Asia/Kuala_Lumpur",
  "United Kingdom": "Europe/London",
  UK: "Europe/London",
  "United States": "America/New_York",
  USA: "America/New_York",
  Canada: "America/Toronto",
  Australia: "Australia/Sydney",
};

const markSelfAttendance = async (req, res) => {
  try {
    const staff_id = req.user.user_id;
    const school_id = req.user.school_id;
    const role = (req.user.role || "").toLowerCase();
    const { remarks, latitude, longitude, marked_device_id } = req.body;

    const school = await School.findOne({
      where: { id: school_id },
    });

    if (!school) {
      return res.status(400).json({
        message: "School not found",
      });
    }

    const country = "India";
    const timezone = countryTimezones[country] || "Asia/Kolkata";

    const currentMoment = momentTimezone.tz(timezone);
    const date = currentMoment.format("YYYY-MM-DD");

    const existing = await StaffAttendance.findOne({
      where: {
        staff_id,
        school_id,
        date,
        trash: false,
      },
    });

    if (existing) {
      if (existing.status === "Leave") {
        return res.status(400).json({
          message: "You are on leave",
        });
      }

      return res.status(400).json({
        message: "Attendance already marked for today",
      });
    }

    if (!latitude || !longitude) {
      return res.status(400).json({
        message: "Location coordinates (latitude, longitude) are required",
      });
    }

    if (!school.location) {
      return res.status(400).json({
        message: "School location not configured",
      });
    }

    const [schoolLat, schoolLon] = school.location
      .split(",")
      .map(Number);

    const distance = geolib.getDistance(
      { latitude, longitude },
      { latitude: schoolLat, longitude: schoolLon },
    );

    if (distance > 100) {
      return res.status(400).json({
        message: `You are too far from the school to mark attendance (Distance: ${distance}m)`,
      });
    }

    const now = currentMoment.toDate();

    let status = "Present";

    const expectedCheckInTime =
      role === "teacher"
        ? school.teacher_check_in_time
        : school.staff_check_in_time;

    if (expectedCheckInTime) {
      const expectedMoment = momentTimezone.tz(
        expectedCheckInTime,
        ["HH:mm:ss", "HH:mm", "YYYY-MM-DD HH:mm:ss"],
        timezone,
      );

      if (expectedMoment.isValid()) {
        const threshold = currentMoment.clone().set({
          hour: expectedMoment.hour(),
          minute: expectedMoment.minute(),
          second: expectedMoment.second(),
          millisecond: 0,
        });

        if (currentMoment.isAfter(threshold)) {
          status = "Late";
        }
      }
    }

    const newAttendance = await StaffAttendance.create({
      school_id,
      staff_id,
      date,
      status,
      check_in_time: now,
      marked_by: staff_id,
      marked_method: "Self",
      remarks,
      latitude,
      longitude,
      marked_device_id,
    });

    res.status(201).json({
      message: "Attendance marked successfully",
      attendance: newAttendance,
      distance: `${distance} meters`,
      country,
      timezone,
      current_time: currentMoment.format("YYYY-MM-DD HH:mm:ss"),
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error marking attendance:",
      error,
    );

    logger.error(
      "Error marking attendance:",
      error.message,
    );

    res.status(500).json({
      error: "Failed to mark attendance",
    });
  }
};

const markCheckOutSelfAttendance = async (req, res) => {
  try {
    const staff_id = req.user.user_id;
    const school_id = req.user.school_id;
    const { latitude, longitude } = req.body;

    const school = await School.findOne({
      where: { id: school_id },
    });

    if (!school) {
      return res.status(400).json({
        message: "School not found",
      });
    }

    if (!school.location) {
      return res.status(400).json({
        message: "School location not configured",
      });
    }

    const country = "India";
    const timezone = countryTimezones[country] || "Asia/Kolkata";
    const currentTime = momentTimezone.tz(timezone);
    const date = currentTime.format("YYYY-MM-DD");

    if (!latitude || !longitude) {
      return res.status(400).json({
        message: "Location coordinates (latitude, longitude) are required",
      });
    }

    const [schoolLat, schoolLon] = school.location.split(",").map(Number);

    const distance = geolib.getDistance(
      { latitude, longitude },
      { latitude: schoolLat, longitude: schoolLon }
    );

    if (distance > 100) {
      return res.status(400).json({
        message: `You are too far from the school to mark attendance (Distance: ${distance}m)`,
      });
    }

    const existing = await StaffAttendance.findOne({
      where: {
        staff_id,
        school_id,
        date,
        trash: false,
      },
    });

    if (!existing) {
      return res.status(400).json({
        message: "Attendance not marked for today",
      });
    }

    if (existing.check_out_time) {
      return res.status(400).json({
        message: "Check-out already marked for today",
      });
    }

    const checkOut = currentTime.toDate();

    const checkIn = moment(existing.check_in_time);

    const diff = currentTime.diff(checkIn, "minutes") / 60;

    const total_hours = diff.toFixed(2);

    existing.check_out_time = checkOut;
    existing.total_hours = total_hours;

    await existing.save();

    res.status(200).json({
      message: "Check-out marked successfully",
      attendance: existing,
      timezone,
      current_date: date,
      current_time: currentTime.format("YYYY-MM-DD HH:mm:ss"),
      total_hours,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error marking check-out attendance:",
      error
    );

    console.error("Error marking check-out attendance:", error);

    res.status(500).json({
      error: "Failed to mark check-out attendance",
    });
  }
};
const todayAttendanceStatus = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const staff_id = req.user.user_id;
    const date = new Date().toISOString().split("T")[0];
    const attendanceRecords = await StaffAttendance.findOne({
      where: { school_id, staff_id, date, trash: false },
    });

    let status = "Not Marked";
    if (attendanceRecords) {
      if (attendanceRecords.check_out_time) {
        status = "Checked Out";
      } else if (attendanceRecords.check_in_time) {
        status = "Checked In";
      }
    }
    res.status(200).json({
      status,
      attendanceRecords,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching today's attendance status:",
      error,
    );
    console.error("Error fetching today's attendance status:", error);
    res
      .status(500)
      .json({ error: "Failed to fetch today's attendance status" });
  }
};
const getMyStaffAttendance = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const staff_id = req.user.user_id;
    const date = req.query.date || "";
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {school_id, staff_id, trash: false};
    if (date) {
      whereClause.date = date;
    }
    const { count, rows: attendanceRecords } = await StaffAttendance.findAndCountAll({
      where:whereClause,
      attributes:[
        "id",
        "school_id",
        "staff_id",
        "date",
        "status",
        "check_in_time",
        "check_out_time",
        "total_hours",
        "marked_method",
        "remarks",
        "marked_device_id",
      ],
      limit,
      offset,
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      data:attendanceRecords,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching my staff attendance:",
      error,
    );
    console.error("Error fetching my staff attendance:", error);
    res.status(500).json({ error: "Failed to fetch my staff attendance" });
  }
};
const updateProfileDetails = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const { name, phone, qualification, address } = req.body;
    const staff = await Staff.findOne({ where: { user_id } });
    if (!staff) {
      return res.status(404).json({ error: "Staff not found" });
    }
    const user = await User.findOne({ where: { id: user_id } });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    let finalDp = user.dp;
    const newDpUrl = req.uploadedFiles?.dp?.url || null;

    if (newDpUrl) {
      if (user.dp) {
        await deleteFile(user.dp);
      }
      finalDp = newDpUrl;
    }

    await staff.update({
      qualification,
      address,
    });

    await user.update({
      name,
      phone,
      dp: finalDp,
    });

    res
      .status(200)
      .json({ message: "Profile details updated successfully", staff });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating profile details:",
      error,
    );
    console.error("Error updating profile details:", error);
    res.status(500).json({ error: "Failed to update profile details" });
  }
};
const getProfileDetails = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const staff = await Staff.findOne({
      where: { user_id },
      attributes: ["id", "qualification", "address"],
    });
    if (!staff) {
      return res.status(404).json({ error: "Staff not found" });
    }
    const user = await User.findOne({
      where: { id: user_id },
      attributes: ["id", "name", "email", "phone", "dp"],
    });

    res.status(200).json({ staff, user });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching profile details:",
      error,
    );
    console.error("Error fetching profile details:", error);
    logger.error("Error fetching profile details:", error);
    res.status(500).json({ error: "Failed to fetch profile details" });
  }
};
const getSubjects = async (req, res) => {
  try {
    const searchQuery = req.query.q || "";
    const range = req.query.range || "";
    const school_id = req.user.school_id;
    const schoolDetails = await School.findOne({
      where: { id: school_id },
      attributes: ["syllabus_id"],
    });
    let whereClause = {
      trash: false,
      syllabus_id: schoolDetails.syllabus_id,
      [Op.or]: [
        { school_id: school_id },
        { school_id: null }, // include global subjects
      ],
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { subject_name: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    if (range) {
      whereClause.class_range = range;
    }

    const subjects = await Subject.findAll({
      distinct: true,
      where: whereClause,
      order: [["subject_name", "ASC"]],
    });
    res.status(200).json({
      totalcontent: subjects.length,
      subjects,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching subjects:", error);
    console.error("Error fetching subjects:", error);
    res.status(500).json({ error: error.message });
  }
};
const getStaffSubjects = async (req, res) => {
  try {
    const staff_id = req.user.user_id;
    const searchQuery = req.query.q || "";
    const school_id = req.user.school_id;
    let whereClause = {
      school_id,
      trash: false,
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { subject_name: { [Op.like]: `%${searchQuery}%` } },
      ];
    }

    const staff = await Staff.findOne({
      where: { user_id: staff_id },
    });

    const subjects = await Subject.findAll({
      distinct: true,
      attributes: ["id", "subject_name"],
      where: whereClause,
      include: [
        {
          model: StaffSubject,
          where: { staff_id: staff.id },
          attributes: [],
        },
      ],
      order: [["subject_name", "ASC"]],
    });
    res.status(200).json({
      totalcontent: subjects.length,
      subjects,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching subjects:", error);
    console.error("Error fetching subjects:", error);
    res.status(500).json({ error: error.message });
  }
};

const getMultiTeacherSubjectInternalMarks = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = (page - 1) * limit;
    const exam_id = req.query.exam_id || "";
    const subject_id = req.query.subject_id || "";
    const class_id = req.query.class_id || "";
    const staff = await Staff.findOne({
      where: { user_id },
    });

    if (!staff) {
      return res.status(404).json({ error: "Staff not found" });
    }  

    const subjects = await Subject.findAll({
      distinct: true,
      attributes: ["id"],
      where: {
        trash: false,
        is_multi_teacher: true,
        [Op.or]: [{ school_id }, { school_id: null }],
      },
      include: [
        {
          model: StaffSubject,
          required: true,
          where: { staff_id: staff.id },
          attributes: [],
        },
      ],
    });

    const subjectIds = subjects.map((subject) => subject.id);
    if (!subjectIds.length) {
      return res.status(200).json({
        totalcontent: 0,
        totalPages: 0,
        currentPage: page,
        subjects: [],
        internalMarks: [],
      });
    }

    const internalWhere = {
      school_id,
      subject_id: { [Op.in]: subjectIds },
      trash: false,
    };
    if (searchQuery) {
      internalWhere.internal_name = { [Op.like]: `%${searchQuery}%` };
    }

    if (exam_id) {
      internalWhere.exam_id = exam_id;
    }
    if (subject_id) {
      internalWhere.subject_id = subject_id;
    }
    if (class_id) {
      internalWhere.class_id = class_id;
    }

    const { count, rows: internalMarks } = await InternalMark.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: internalWhere,
      include: [
        { model: Subject, attributes: ["id", "subject_name", "is_multi_teacher"] },
        { model: Class, attributes: ["id", "year", "division", "classname"] },
        { model: Exam, attributes: ["id", "exam_name", "education_year"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    res.status(200).json({
      totalcontent: count,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
      internalMarks,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching multi-teacher internal marks:",
      error,
    );
    console.error("Error fetching multi-teacher internal marks:", error);
    res.status(500).json({ error: error.message });
  }
};

const getMyPermissions = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const permissions = await StaffPermission.findAll({
      where: { user_id },
    });
    res.status(200).json(permissions);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching permissions:",
      error,
    );
    console.error("Error fetching permissions:", error);
    logger.error("Error fetching permissions:", error);
    res.status(500).json({ error: error.message });
  }
};

const getAllExamTimeTablebyStandard = async (req, res) => {
  try {
    const school_id = req.user.school_id || "";
    const user_id = req.user.user_id;
    const standardInput = req.query.standard  || null;
    const exam_id = req.query.exam_id || null;
    const title = req.query.title || null;
    const status = req.query.status || null;
    const start_date = req.query.start_date || null;
    const end_date = req.query.end_date || null;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const offset = (page - 1) * limit;

    let whereClause = {
      school_id,
      trash: false,
    };
    let standard= standardInput;
    if(!standard){
      const staff=await Staff.findOne({ where: { user_id } });
      if(staff){
        const staffClass= await Class.findOne({ where: { id: staff.class_id } });
        if(staffClass){
          standard=staffClass.year;
        }else{
          return res.status(404).json({success: false,message: "Staff class not found",});
       }
      }else{
        return res.status(404).json({success: false,message: "Staff not found",});
      }
    }
    if (standard) whereClause.standard= standard;
    if (title) whereClause.title = title;
    if (exam_id) whereClause.exam_id = exam_id;
    if (status) whereClause.status = status;

    if (start_date && end_date) {
      whereClause.exam_date = { [Op.between]: [start_date, end_date] };
    } else if (start_date) {
      whereClause.exam_date = { [Op.gte]: start_date };
    } else if (end_date) {
      whereClause.exam_date = { [Op.lte]: end_date };
    }

    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { instructions: { [Op.like]: `%${searchQuery}%` } },
      ];
    }


    const { count, rows: timetables } = await ExamTimetable.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      distinct: true,
      include: [
        {
          model: Exam,
          attributes: ["id", "exam_name", "education_year", "publish"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name", "class_range", "is_multi_teacher", "priority"],
        },
        {
          model: User,
          attributes: ["id", "name", "email", "role"],
        },
      ],
      order: [
        ["exam_date", "ASC"],
        ["start_time", "ASC"],
        ["id", "DESC"],
      ],
    });

    const totalPages = Math.ceil(count / limit);
    return res.status(200).json({
      success: true,
      totalcontent: count,
      totalPages,
      currentPage: page,
      data: timetables,
    });
  } catch (error) {
    logger.error("userId:", req.user?.user_id, "Error fetching exam timetables by standard:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch exam timetables by standard",
      error: error.message,
    });
  }
};

const examtimetableById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;

    const examTimetable = await ExamTimetable.findOne({
      where: { id, school_id, trash: false },
      include: [
        {
          model: Exam,
          attributes: ["id", "exam_name", "education_year", "publish"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name", "class_range", "is_multi_teacher", "priority"],
        },
        {
          model: User,
          attributes: ["id", "name", "email", "role"],
        },
      ],
    });

    if (!examTimetable) {
      return res.status(404).json({ success: false, error: "Exam timetable not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Exam timetable fetched successfully",
      data: examTimetable,
    });
  } catch (error) {
    logger.error("userId:", req.user?.user_id, "Error fetching exam timetable by id:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch exam timetable",
      error: error.message,
    });
  }
};
const getExamTimeTablesByOwnSubjects = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const exam_id = req.query.exam_id || null;
    const status = req.query.status || null;
    const start_date = req.query.start_date || null;
    const end_date = req.query.end_date || null;
    const searchQuery = req.query.q || "";
    const title =req.query.title||null;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const staff = await Staff.findOne({
      where: { user_id,role:"teacher" },
    });
    if (!staff) {
      return res.status(404).json({ success: false, error: "Staff not found" });
    }
    const subjectIds = await StaffSubject.findAll({
      where: { staff_id: staff.id },
      attributes: ["subject_id"],
    });
    const subjectIdsArray = subjectIds.map((subject) => subject.subject_id);
    let whereClause = {
      school_id,
      subject_id: { [Op.in]: subjectIdsArray },
    };
    if (exam_id) whereClause.exam_id = exam_id;
    if (status) whereClause.status = status;
    if(title) whereClause.title = title ;
    if (start_date && end_date) {
      whereClause.exam_date = { [Op.between]: [start_date, end_date] };
    } else if (start_date) {
      whereClause.exam_date = { [Op.gte]: start_date };
    } else if (end_date) {
      whereClause.exam_date = { [Op.lte]: end_date };
    }
    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { instructions: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { count, rows: timetables } = await ExamTimetable.findAndCountAll({
      where: whereClause,
      limit,
      offset,
      distinct: true,
      include: [
        {
          model: Exam,
          attributes: ["id", "exam_name", "education_year", "publish"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name", "class_range", "is_multi_teacher", "priority"],
        },
      ],
      order: [
        ["exam_date", "ASC"],
        ["start_time", "ASC"],
        ["id", "DESC"],
      ],
    });
    const totalPages = Math.ceil(count / limit);
    return res.status(200).json({
      success: true,
      totalcontent: count,
      totalPages,
      currentPage: page,
      data: timetables,
    });
  } catch (error) {
    logger.error("userId:", req.user?.user_id, "Error fetching exam timetables by standard:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch exam timetables by standard",
      error: error.message,
    });
  }
};
const getCompetencyAndIndicators = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const competency = await Competency.findAll({
      attributes: ["id", "title","description","display_order","status"],
      include: [
        {
          model: CompetencyIndicator,
          attributes: ["id", "title", "status","display_order"],
        },
      ],
      order: [
        ["display_order", "ASC"],
        [CompetencyIndicator, "display_order", "ASC"],
      ],
    });
   
    return res.status(200).json({
      success: true,
      message: "Competency and indicators fetched successfully",
      data:competency,
    });
  } catch (error) {
    logger.error("userId:", req.user?.user_id, "Error fetching competency and indicators:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch competency and indicators",
      error: error.message,
    });
  }
};
const createStudentCompetencyAssessment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    if (!school_id) {
      return res.status(400).json({ error: "school_id is required" });
    }

    const {
      student_id,
      exam_id,
      competency_id,
      indicator_id,
      rating,
      remarks,
      assessments,
    } = req.body || {};

    let assessmentList = [];

    if (Array.isArray(req.body)) {
      assessmentList = req.body;
    } else if (Array.isArray(assessments) && assessments.length > 0) {
      assessmentList = assessments.map((item) => ({
        student_id: item.student_id || student_id,
        exam_id: item.exam_id || exam_id,
        competency_id: item.competency_id || competency_id,
        indicator_id: item.indicator_id,
        rating: item.rating,
        remarks: item.remarks !== undefined ? item.remarks : null,
      }));
    } else if (
      student_id &&
      exam_id &&
      competency_id &&
      indicator_id &&
      rating !== undefined
    ) {
      assessmentList = [
        {
          student_id,
          exam_id,
          competency_id,
          indicator_id,
          rating,
          remarks: remarks !== undefined ? remarks : null,
        },
      ];
    } else {
      return res.status(400).json({
        error:
          "Invalid payload. Required fields: student_id, exam_id, competency_id, indicator_id, and rating (or an array of assessments).",
      });
    }

    if (assessmentList.length === 0) {
      return res.status(400).json({ error: "No assessment data provided." });
    }

    for (const item of assessmentList) {
      if (
        !item.student_id ||
        !item.exam_id ||
        !item.competency_id ||
        !item.indicator_id ||
        item.rating === undefined ||
        item.rating === null ||
        String(item.rating).trim() === ""
      ) {
        return res.status(400).json({
          error:
            "Missing required fields in one or more assessment items (student_id, exam_id, competency_id, indicator_id, rating).",
        });
      }
    }

    const recordsToSave = assessmentList.map((item) => ({
      school_id,
      recorded_by,
      student_id: item.student_id,
      exam_id: item.exam_id,
      competency_id: item.competency_id,
      indicator_id: item.indicator_id,
      rating: String(item.rating).trim(),
      remarks: item.remarks !== undefined ? item.remarks : null,
    }));

    const result = await StudentCompetencyAssessment.bulkCreate(recordsToSave, {
      updateOnDuplicate: [
        "rating",
        "remarks",
        "competency_id",
        "recorded_by",
        "updatedAt",
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Student competency assessment saved successfully",
      data: result,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error creating student competency assessment:",
      error
    );
    console.error("Error creating student competency assessment:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to save student competency assessment",
      details: error.message,
    });
  }
};

const getCompetencyAssessmentbyStudentIdandExamId = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const student_id = req.params.student_id || req.query.student_id;
    const exam_id = req.params.exam_id || req.query.exam_id;

    if (!student_id || !exam_id) {
      return res.status(400).json({
        success: false,
        error: "student_id and exam_id are required",
      });
    }

    const assessments = await StudentCompetencyAssessment.findAll({
      where: {
        school_id,
        student_id,
        exam_id,
      },
      include: [
        {
          model: Competency,
          attributes: ["id", "title", "description", "display_order", "status"],
        },
        {
          model: CompetencyIndicator,
          attributes: [
            "id",
            "competency_id",
            "title",
            "display_order",
            "status",
          ],
        },
        {
          model: Student,
          attributes: [
            "id",
            "full_name",
            "roll_number",
          ],
        },
        {
          model: Exam,
          attributes: ["id", "exam_name", "education_year"],
        },
      ],
      order: [
        [Competency, "display_order", "ASC"],
        [CompetencyIndicator, "display_order", "ASC"],
        ["id", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Competency assessments fetched successfully",
      data: assessments,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error fetching competency assessment by student and exam:",
      error
    );
    console.error(
      "Error fetching competency assessment by student and exam:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to fetch competency assessments",
      details: error.message,
    });
  }
};

const bulkUpdateCompetencyAssessmentbyStudentIdandExamId = async (
  req,
  res
) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    if (!school_id) {
      return res.status(400).json({ error: "school_id is required" });
    }

    const student_id = req.body.student_id;
    const exam_id = req.body.exam_id;

    const rawAssessments = Array.isArray(req.body)
      ? req.body
      : req.body.assessments;

    if (
      !rawAssessments ||
      !Array.isArray(rawAssessments) ||
      rawAssessments.length === 0
    ) {
      return res.status(400).json({
        success: false,
        error: "assessments array is required and cannot be empty",
      });
    }

    const recordsToSave = [];
    for (const item of rawAssessments) {
      const sId = item.student_id || student_id;
      const eId = item.exam_id || exam_id;
      const cId = item.competency_id;
      const iId = item.indicator_id;
      const rating = item.rating;

      if (
        !sId ||
        !eId ||
        !cId ||
        !iId ||
        rating === undefined ||
        rating === null ||
        String(rating).trim() === ""
      ) {
        return res.status(400).json({
          success: false,
          error:
            "Each assessment must contain student_id, exam_id, competency_id, indicator_id, and rating",
        });
      }

      recordsToSave.push({
        school_id,
        recorded_by,
        student_id: Number(sId),
        exam_id: Number(eId),
        competency_id: Number(cId),
        indicator_id: Number(iId),
        rating: String(rating).trim(),
        remarks: item.remarks !== undefined ? item.remarks : null,
      });
    }

    const result = await StudentCompetencyAssessment.bulkCreate(recordsToSave, {
      updateOnDuplicate: [
        "rating",
        "remarks",
        "competency_id",
        "recorded_by",
        "updatedAt",
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Competency assessments updated successfully",
      data: result,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error bulk updating competency assessment:",
      error
    );
    console.error("Error bulk updating competency assessment:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to update competency assessments",
      details: error.message,
    });
  }
};

const deleteCompetencyAssessment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const student_id =
      req.params.student_id || req.query.student_id || req.body?.student_id;
    const exam_id =
      req.params.exam_id || req.query.exam_id || req.body?.exam_id;

      const assessments = await StudentCompetencyAssessment.findAll({
        where: {
          school_id,
          student_id,
          exam_id,
        },
      });

      if (!assessments) {
        return res.status(404).json({
          success: false,
          error: "Competency assessment not found",
        });
      }

       for (const assessment of assessments) {
         await assessment.destroy();
       }

      return res.status(200).json({
        success: true,
        deletedCount: assessments.length,
        message: "Competency assessment deleted successfully",
      });
    } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error deleting competency assessment:",
      error
    );
    console.error("Error deleting competency assessment:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to delete competency assessment",
      details: error.message,
    });
  }
};


const getCoScholasticAreasListByStudentId = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const id = req.params.id;

    const student = await Student.findOne({
      where: {
        id,
        school_id,
      },
      attributes: ["id", "class_id"],
      include: [
        {
          model: Class,
          attributes: ["id", "classname", "year"],
        },
      ],
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        error: "Student not found",
      });
    }
    const school = await School.findOne({
      where: {
        id: school_id,
      },
      attributes: ["id", "syllabus_id"],
    });
    const syllabus_id = school?.syllabus_id || null;

    const whereClause = {
      [Op.or]: [{ school_id: school_id }, { school_id: null }],
    };
    
    if (syllabus_id) {
      whereClause[Op.or].push({ syllabus_id: syllabus_id }, { syllabus_id: null });
    }


    const areas = await CoScholasticArea.findAll({
      where: whereClause,
      attributes: [
        "id",
        "school_id",
        "syllabus_id",
        "name",
        "class_group",
        "display_order",
        "status",
      ],
      order: [
        ["display_order", "ASC"],
        ["id", "ASC"],
      ],
    });

    const studentYear = student.Class?.year;

    const filteredAreas = areas.filter((area) => {
      const group = area.class_group;
      if (!group || group.trim().toLowerCase() === "all") return true;
      if (studentYear === null || studentYear === undefined) return false;
      return group
        .split(",")
        .map((s) => s.trim())
        .includes(String(studentYear));
    });

    return res.status(200).json({
      success: true,
      message: "Co-scholastic areas fetched successfully",
      data: filteredAreas,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user?.user_id,
      "Error fetching co-scholastic areas:",
      error
    );
    return res.status(500).json({
      success: false,
      message: "Failed to fetch co-scholastic areas",
      error: error.message,
    });
  }
};
const getCoScholasticMusicOrArtsOrRobticsByYear =async (req, res) => {
  try {
    const year = req.params.year;
    const school_id = req.user.school_id;
    const schooldata = await School.findOne({
      where: {
        id: school_id,
      },
      attributes: ["id", "syllabus_id"],
    });

    const whereClause = {
      syllabus_id: schooldata.syllabus_id,
      [Op.or]: [{ school_id: school_id }, { school_id: null }],
      // class_group:year,
      id:[3,4,6,7]
    }
    
     const areas = await CoScholasticArea.findAll({
      where: whereClause,
      attributes: [
        "id",
        "school_id",
        "syllabus_id",
        "name",
        "class_group",
        "display_order",
        "status",
      ],
      order: [
        ["display_order", "ASC"],
        ["id", "ASC"],
      ],
    });

      const filteredAreas = areas.filter((area) => {
      const group = area.class_group;
      if (year === null || year === undefined) return false;
      return group
        .split(",")
        .map((s) => s.trim())
        .includes(String(year));
    });


    return res.status(200).json({
      success: true,
      message: "Co-scholastic music or arts or robtics fetched successfully",
      data: filteredAreas,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user?.user_id,
      "Error fetching co-scholastic music or arts or robtics:",
      error
    );
    return res.status(500).json({
      success: false,
      message: "Failed to fetch co-scholastic music or arts or robtics",
      error: error.message,
    });
  }
};

const createStudentCoScholasticAssessment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    if (!school_id) {
      return res.status(400).json({ error: "school_id is required" });
    }

    const {
      student_id,
      exam_id,
      area_id,
      grade,
      score,
      remarks,
      assessed_at,
      assessments,
    } = req.body || {};

    let assessmentList = [];

    if (Array.isArray(req.body)) {
      assessmentList = req.body;
    } else if (Array.isArray(assessments) && assessments.length > 0) {
      assessmentList = assessments.map((item) => ({
        student_id: item.student_id || student_id,
        exam_id: item.exam_id || exam_id,
        area_id: item.area_id,
        grade: item.grade,
        score: item.score !== undefined ? item.score : null,
        remarks: item.remarks !== undefined ? item.remarks : null,
        assessed_at:
          item.assessed_at || assessed_at || moment().format("YYYY-MM-DD"),
      }));
    } else if (student_id && exam_id && area_id) {
      assessmentList = [
        {
          student_id,
          exam_id,
          area_id,
          grade: grade !== undefined ? grade : null,
          score: score !== undefined ? score : null,
          remarks: remarks !== undefined ? remarks : null,
          assessed_at: assessed_at || moment().format("YYYY-MM-DD"),
        },
      ];
    } else {
      return res.status(400).json({
        error:
          "Invalid payload. Required fields: student_id, exam_id, and area_id (or an array of assessments).",
      });
    }

    if (assessmentList.length === 0) {
      return res.status(400).json({ error: "No assessment data provided." });
    }

    for (const item of assessmentList) {
      if (!item.student_id || !item.exam_id || !item.area_id) {
        return res.status(400).json({
          error:
            "Missing required fields in one or more assessment items (student_id, exam_id, area_id).",
        });
      }
    }

    const recordsToSave = assessmentList.map((item) => ({
      school_id,
      recorded_by,
      student_id: Number(item.student_id),
      exam_id: Number(item.exam_id),
      area_id: Number(item.area_id),
      grade: item.grade ? String(item.grade).trim() : null,
      score:
        item.score !== undefined && item.score !== null && item.score !== ""
          ? Number(item.score)
          : null,
      remarks: item.remarks !== undefined ? item.remarks : null,
      assessed_at: item.assessed_at || moment().format("YYYY-MM-DD"),
    }));

    const result = await StudentCoScholasticAssessment.bulkCreate(
      recordsToSave,
      {
        updateOnDuplicate: [
          "grade",
          "score",
          "remarks",
          "recorded_by",
          "assessed_at",
          "updatedAt",
        ],
      }
    );

    return res.status(200).json({
      success: true,
      message: "Student co-scholastic assessment saved successfully",
      data: result,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error creating student co-scholastic assessment:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to save student co-scholastic assessment",
      details: error.message,
    });
  }
};

const createStudentPhysicalAssessment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    if (!school_id) {
      return res.status(400).json({ error: "school_id is required" });
    }

    const { exam_id, assessments, assessed_at } = req.body || {};

    if (!exam_id) {
      return res.status(400).json({ error: "exam_id is required" });
    }

    if (!assessments || !Array.isArray(assessments) || assessments.length === 0) {
      return res.status(400).json({
        error: "assessments array is required and cannot be empty",
      });
    }

    const PHYSICAL_EDUCATION_AREA_ID = 1;
    const defaultDate = assessed_at || moment().format("YYYY-MM-DD");

    for (const item of assessments) {
      if (!item.student_id || !item.grade) {
        return res.status(400).json({
          error: "Each assessment item must include student_id and grade",
        });
      }
    }

    const recordsToSave = assessments.map((item) => ({
      school_id,
      recorded_by,
      student_id: Number(item.student_id),
      exam_id: Number(item.exam_id || exam_id),
      area_id: PHYSICAL_EDUCATION_AREA_ID,
      grade: String(item.grade).trim(),
      score:
        item.score !== undefined && item.score !== null && item.score !== ""
          ? Number(item.score)
          : null,
      remarks: item.remarks !== undefined ? item.remarks : null,
      assessed_at: item.assessed_at || defaultDate,
    }));

    const result = await StudentCoScholasticAssessment.bulkCreate(
      recordsToSave,
      {
        updateOnDuplicate: [
          "grade",
          "score",
          "remarks",
          "recorded_by",
          "assessed_at",
          "updatedAt",
        ],
      }
    );

    return res.status(200).json({
      success: true,
      message: "Physical education assessments saved successfully",
      count: result.length,
      data: result,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error creating student physical assessment:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to save student physical assessment",
      details: error.message,
    });
  }
};
const createStudentMusicOrArtsOrRoboticsAssessment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    if (!school_id) {
      return res.status(400).json({ error: "school_id is required" });
    }

    const { exam_id,area_id, assessments, assessed_at } = req.body || {};

    if (!exam_id ||!area_id ) {
      return res.status(400).json({ error: "exam_id and area_id is required" });
    }
 
    if (!assessments || !Array.isArray(assessments) || assessments.length === 0) {
      return res.status(400).json({
        error: "assessments array is required and cannot be empty",
      });
    }

    const defaultDate = assessed_at || moment().format("YYYY-MM-DD");

    for (const item of assessments) {
      if (!item.student_id || !item.grade) {
        return res.status(400).json({
          error: "Each assessment item must include student_id and grade",
        });
      }
    }

    const recordsToSave = assessments.map((item) => ({
      school_id,
      recorded_by,
      student_id: Number(item.student_id),
      exam_id: Number(item.exam_id || exam_id),
      area_id,
      grade: String(item.grade).trim(),
      score:
        item.score !== undefined && item.score !== null && item.score !== ""
          ? Number(item.score)
          : null,
      remarks: item.remarks !== undefined ? item.remarks : null,
      assessed_at: item.assessed_at || defaultDate,
    }));

    const result = await StudentCoScholasticAssessment.bulkCreate(
      recordsToSave,
      {
        updateOnDuplicate: [
          "grade",
          "score",
          "remarks",
          "recorded_by",
          "assessed_at",
          "updatedAt",
        ],
      }
    );

    return res.status(200).json({
      success: true,
      message: "Physical education assessments saved successfully",
      count: result.length,
      data: result,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error creating student physical assessment:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to save student physical assessment",
      details: error.message,
    });
  }
};
const getCoScholasticAssessmentRecordedByMe = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    const searchQuery = req.query.q?.trim() || "";
    const exam_id = req.query.exam_id;
    const area_id = req.query.area_id;
    const student_id = req.query.student_id;
    const class_id = req.query.class_id;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const offset = (page - 1) * limit;

    const whereClause = {
      school_id,
      recorded_by,
    };

    if (exam_id) {
      whereClause.exam_id = exam_id;
    }

    if (area_id) {
      whereClause.area_id = area_id;
    }

    if (student_id) {
      whereClause.student_id = student_id;
    }

    const studentWhereClause = {};

    if (searchQuery) {
      studentWhereClause[Op.or] = [
        {
          full_name: {
            [Op.like]: `%${searchQuery}%`,
          },
        },
        {
          reg_no: {
            [Op.like]: `%${searchQuery}%`,
          },
        },
      ];
    }

    if (class_id) {
      studentWhereClause.class_id = class_id;
    }

    const { count, rows: assessments } =
      await StudentCoScholasticAssessment.findAndCountAll({
        where: whereClause,
        limit,
        offset,
        distinct: true,
        include: [
          {
            model: CoScholasticArea,
            attributes: [
              "id",
              "name",
              "class_group",
              "display_order",
              "status",
            ],
          },
          {
            model: Student,
            where:studentWhereClause,
            attributes: ["id", "full_name", "roll_number", "reg_no"],
            include:[
              {
                model:Class,
                attributes:["id","classname"]
              }
            ]
          },
          {
            model: Exam,
            attributes: ["id", "exam_name", "publish", "education_year"],
          },
        ],
        order: [["id", "DESC"]],
      });

    const totalPages = Math.ceil(count / limit);

    return res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      data: assessments,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error fetching co-scholastic assessments:",
      error
    );

    return res.status(500).json({
      success: false,
      error: "Failed to fetch co-scholastic assessments",
      details: error.message,
    });
  }
};

const updateCoScholasticAssessmentById = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    const id = req.params.id;
    const {exam_id,area_id,grade, score, remarks, assessed_at } = req.body || {};
    const assessment = await StudentCoScholasticAssessment.findOne({
      where: {
        id,
        school_id,
        recorded_by,
      },
    });
    if (!assessment) {
      return res.status(404).json({
        success: false,
        error: "Co-scholastic assessment not found",
      });
    }
    if(exam_id){
      assessment.exam_id = exam_id;
    }
    if(area_id){
      assessment.area_id = area_id;
    }
    if(grade){
      assessment.grade = grade;
    }
    if(score){
      assessment.score = score;
    }
    if(remarks){
      assessment.remarks = remarks;
    }
    if(assessed_at){
      assessment.assessed_at = assessed_at;
    }
    await assessment.save();
    return res.status(200).json({
      success: true,
      message: "Co-scholastic assessment updated successfully",
      data: assessment,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error updating co-scholastic assessment:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to update co-scholastic assessment",
      details: error.message,
    });
  }
};

const getCoScholasticAssessmentbyStudentIdandExamId = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const student_id = req.params.student_id || req.query.student_id;
    const exam_id = req.params.exam_id || req.query.exam_id;

    if (!student_id || !exam_id) {
      return res.status(400).json({
        success: false,
        error: "student_id and exam_id are required",
      });
    }

    const assessments = await StudentCoScholasticAssessment.findAll({
      where: {
        school_id,
        student_id,
        exam_id,
      },
      include: [
        {
          model: CoScholasticArea,
          attributes: [
            "id",
            "name",
            "class_group",
            "display_order",
            "status",
          ],
        },
        {
          model: Student,
          attributes: ["id", "full_name", "roll_number"],
        },
        {
          model: Exam,
          attributes: ["id", "exam_name", "education_year"],
        },
        {
          model: User,
          attributes: ["id", "name"],
        },
      ],
      order: [
        [CoScholasticArea, "display_order", "ASC"],
        ["id", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Co-scholastic assessments fetched successfully",
      data: assessments,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error fetching co-scholastic assessment by student and exam:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to fetch co-scholastic assessments",
      details: error.message,
    });
  }
};

const bulkUpdateCoScholasticAssessmentbyStudentIdandExamId = async (
  req,
  res
) => {
  try {
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;

    if (!school_id) {
      return res.status(400).json({ error: "school_id is required" });
    }

    const student_id = req.body.student_id;
    const exam_id = req.body.exam_id;

    const rawAssessments = Array.isArray(req.body)
      ? req.body
      : req.body.assessments;

    if (
      !rawAssessments ||
      !Array.isArray(rawAssessments) ||
      rawAssessments.length === 0
    ) {
      return res.status(400).json({
        success: false,
        error: "assessments array is required and cannot be empty",
      });
    }

    const recordsToSave = [];
    for (const item of rawAssessments) {
      const sId = item.student_id || student_id;
      const eId = item.exam_id || exam_id;
      const aId = item.area_id;

      if (!sId || !eId || !aId) {
        return res.status(400).json({
          success: false,
          error:
            "Each assessment must contain student_id, exam_id, and area_id",
        });
      }

      recordsToSave.push({
        school_id,
        recorded_by,
        student_id: Number(sId),
        exam_id: Number(eId),
        area_id: Number(aId),
        grade: item.grade ? String(item.grade).trim() : null,
        score:
          item.score !== undefined && item.score !== null && item.score !== ""
            ? Number(item.score)
            : null,
        remarks: item.remarks !== undefined ? item.remarks : null,
        assessed_at:
          item.assessed_at || moment().format("YYYY-MM-DD"),
      });
    }

    const result = await StudentCoScholasticAssessment.bulkCreate(
      recordsToSave,
      {
        updateOnDuplicate: [
          "grade",
          "score",
          "remarks",
          "recorded_by",
          "assessed_at",
          "updatedAt",
        ],
      }
    );

    return res.status(200).json({
      success: true,
      message: "Co-scholastic assessments updated successfully",
      data: result,
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error bulk updating co-scholastic assessment:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to update co-scholastic assessments",
      details: error.message,
    });
  }
};

const deleteCoScholasticAssessment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const student_id =
      req.params.student_id || req.query.student_id || req.body?.student_id;
    const exam_id =
      req.params.exam_id || req.query.exam_id || req.body?.exam_id;
    const area_id =
      req.params.area_id || req.query.area_id || req.body?.area_id;

    if (!student_id || !exam_id) {
      return res.status(400).json({
        success: false,
        error: "student_id and exam_id are required",
      });
    }

    const whereClause = { school_id, student_id, exam_id };
    if (area_id) whereClause.area_id = area_id;

    const assessments = await StudentCoScholasticAssessment.findAll({
      where: whereClause,
    });

    if (!assessments || assessments.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Co-scholastic assessment not found",
      });
    }

    for (const assessment of assessments) {
      await assessment.destroy();
    }

    return res.status(200).json({
      success: true,
      deletedCount: assessments.length,
      message: "Co-scholastic assessment deleted successfully",
    });
  } catch (error) {
    logger.error(
      "schoolId:",
      req.user?.school_id,
      "userId:",
      req.user?.user_id,
      "Error deleting co-scholastic assessment:",
      error
    );
    return res.status(500).json({
      success: false,
      error: "Failed to delete co-scholastic assessment",
      details: error.message,
    });
  }
};

module.exports = {
  createInternalMarkWithMarks,
  checkExistingInternal,
  getInternalMarksById,
  getInternalMarksByIdWithSubject,
  updateInternalMark,
  updateMark,
  createNewMarksByInternalId,
  deleteInternalMark,
  deleteTermMark,
  deleteMarkById,
  getInternalMarkByRecordedBy,
  bulkUpdateMarks,
  getExams,
  getExamMarkByRecordedBy,
  getMyClassExamMark,
  getMyClassInternalMark,
  getTrashedExamMarkByRecordedBy,
  getTrashedInternalMarkByRecordedBy,
  permanentDeleteInternalMarks,
  permanentDeleteTermMarks,
  restoreInternalMark,
  getMissingStudentsFromClassByInternalMarkId,

  createHomeworkWithAssignments,
  getAllHomework,
  getHomeworkById,
  getMyClassHomework,
  updateHomework,
  deleteHomework,
  restoreHomework,
  updateHomeworkAssignment, 
  createNewHomeworkAssignment,
  deleteHomeworkAssignment,
  permanentDeleteHomework,
  bulkUpdateHomeworkAssignments,
  getHomeworkAssignmentById,
  getHomeworkByTeacher,
  getMissingStudentsfromClassByHomeworkId,
  getMissingStudentsListfromClassId,

  createAttendance,
  getAllAttendance,
  updateAttendance,
  updateAttendanceMarkedById,
  deleteAttendance,
  restoreAttendance,
  permanentDeleteAttendance,
  getAttendanceById,
  getTrashedAttendanceByTeacher,
  getAttendanceByTeacher,
  bulkUpdateAttendanceById,
  getAttendanceByclassIdAndDate,
  getAllClassesAttendanceStatus,

  getAllDuties,
  getAssignedDutyById,
  updateAssignedDuty,

  createAchievementWithStudents,
  getAllAchievementsByStaffId,
  getAchievementById,
  updateAchievement,
  deleteAchievement,
  restoreAchievement,
  updateStudentAchievement,

  createLeaveRequest,
  getAllLeaveRequests,
  getLeaveRequestById,
  updateLeaveRequest,
  deleteLeaveRequest,
  restoreLeaveRequest,

  getStudentLeaveRequestsForClassTeacher,
  leaveRequestPermission,

  createParentNote,
  getAllParentNotesByTeacher,
  getParentNoteById,
  updateParentNote,
  deleteParentNote,
  restoreParentNote,
  getTrashedParentNotes,


  getTodayTimetableForStaff,
  getAllDaysTimetableForStaff,

  getNavigationBarCounts,

  markSelfAttendance,
  markCheckOutSelfAttendance,
  todayAttendanceStatus,
  getMyStaffAttendance,

  updateProfileDetails,
  getProfileDetails,

  getSubjects,
  getStaffSubjects,
  getMultiTeacherSubjectInternalMarks,

  getMyPermissions,
  getMyClassTodayTimetable,
  getMyClassAllDayTimetable,

  getAllExamTimeTablebyStandard,
  examtimetableById,
  getExamTimeTablesByOwnSubjects,
  
  getCompetencyAndIndicators,
  createStudentCompetencyAssessment,
  getCompetencyAssessmentbyStudentIdandExamId,
  bulkUpdateCompetencyAssessmentbyStudentIdandExamId,
  deleteCompetencyAssessment,

  getCoScholasticAreasListByStudentId,
  getCoScholasticMusicOrArtsOrRobticsByYear,
  createStudentCoScholasticAssessment,
  createStudentPhysicalAssessment,
  createStudentMusicOrArtsOrRoboticsAssessment,
  getCoScholasticAssessmentRecordedByMe,
  updateCoScholasticAssessmentById,
  getCoScholasticAssessmentbyStudentIdandExamId,
  bulkUpdateCoScholasticAssessmentbyStudentIdandExamId,
  deleteCoScholasticAssessment,

};
