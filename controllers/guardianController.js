const path = require("path");
const fs = require("fs");
const bcrypt = require("bcrypt");
const { Op, where } = require("sequelize");
const logger = require("../utils/logger");
const { deleteFile } = require("../middlewares/storageUploads");
const { normalizeGuardianRelation } = require("../utils/supportingFunction");
const { Class } = require("../models");
const Mark = require("../models/marks");
const InternalMark = require("../models/internal_marks");
const Routes = require("../models/tracker/routes");
const Stop = require("../models/tracker/stop");
const StopRoute = require("../models/tracker/stop_route");
const Vehicle = require("../models/tracker/vehicle");
const Exams = require("../models/exams");
const ExamTimetable = require("../models/exam_timetable");
const HomeworkAssignment = require("../models/homeworkassignment");
const Student = require("../models/student");
const School = require("../models/school");
const User = require("../models/user");
const Payment = require("../models/payment");
const TransportInvoice = require("../models/transport_invoice");
const LeaveRequest = require("../models/leaverequest");
const Notice = require("../models/notice");
const NoticeClass = require("../models/noticeclass");
const Staff = require("../models/staff");
const StaffPermission = require("../models/staff_permissions");
const Staffsubject = require("../models/staffsubject");
const Subject = require("../models/subject");
const Timetable = require("../models/timetables");
const Invoice = require("../models/invoice");
const InvoiceStudent = require("../models/invoice_students");
const TimetableSubstitution = require("../models/timetable_substitutions");
const Chat = require("../models/chat");
const Message = require("../models/messages");
const Guardian = require("../models/guardian");
const Homework = require("../models/homework");
const Achievement = require("../models/achievement");
const StudentAchievement = require("../models/studentachievement");
const ParentNote = require("../models/parent_note");
const ParentNoteStudent = require("../models/parent_note_student");
const { schoolSequelize } = require("../config/connection");
const { getschoolIdByStudentId } = require("../controllers/commonController");
const { sendPushNotification } = require("../utils/notifcationHandler");
// Routes is already imported above from "../models" on line 11


const getSchoolIdByStudentId = async (student_id) => {
  try {
    const guardian_id = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id },
    });
    if (!student) return "student not found";

    const school_id = student.school_id;
    return school_id;
    // res.status(200).json({ school_id });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting school id by student id:",
      error,
    );
    return "error in getting school id";
  }
};

const getNoticeByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;
    const guardian_id = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id, trash: false },
      attributes: ["class_id", "school_id"],
    });
    if (!student) return res.status(404).json({ error: "student not found" });
    const classId = student.class_id;
    const SchoolId = student.school_id;
    const whereClause = {
      trash: false,
      school_id: SchoolId,
      [Op.or]: [{ type: "all" }, { type: "classes" }],
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { content: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const notices = await Notice.findAll({
      where: whereClause,
      offset,
      limit,
      include: [
        {
          model: NoticeClass,
          attributes: ["class_id"],
          where: { class_id: classId },
          required: false,
          include: [
            {
              model: Class,
              attributes: ["classname"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
      distinct: true,
    });
    const count = notices.length;
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      notices,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting notices by student id:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getPaymentByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;
    const guardian_id = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id },
    });
    if (!student) return res.status(404).json({ error: "student not found" });
    const searchQuery = req.query.q || "";
    const date = req.query.date || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {
      trash: false,
      student_id: student_id,
    };
    if (searchQuery) {
      whereClause[Op.or] = [
        { payment_category: { [Op.like]: `%${searchQuery}%` } },
        { amount: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    if (date) {
      whereClause.payment_date = date;
    }
    const { count, rows: payment } = await Payment.findAndCountAll({
      offset,
      distinct: true, // Add this line
      limit,
      where: whereClause,
      include: [
        {
          model: InvoiceStudent,
          attributes: ["id", "invoice_id","student_id", "status"],
          required: false,
          include: [
            {
              model: Invoice,
              attributes: ["title", "category", "due_date", "amount"],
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
      payment,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting payment by student id:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getInvoiceByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    if (!student_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const guardian_id = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id },
    });
    if (!student) return res.status(404).json({ error: "student not found" });
    const whereClause = { trash: false };

    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { amount: { [Op.like]: `%${searchQuery}%` } },
      ];
    }

    const { rows: invoices, count } = await InvoiceStudent.findAndCountAll({
      offset,
      limit,
      distinct: true,
      where: { student_id: student_id },
      include: [
        {
          model: Invoice,
          where: whereClause,
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      invoices,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting invoice by student id:",
      error,
    );
    console.error("Error fetching invoices:", error);
    res.status(500).json({ error: "Failed to fetch invoices" });
  }
};
const getStudentInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const invoice = await InvoiceStudent.findOne({
      where: { id,},
      include: [
        {
          model: Invoice,
          where:{trash:false, school_id:school_id},
          attributes:["id","title","amount","description", "due_date","category"]
        },
        {
          model: Student,
          where: {
            guardian_id: user_id,
          },
          attributes: ["id", "full_name"],
        },
      ],
    });
    if (!invoice) {
      return res.status(404).json({ error: "Invoice not found" });
    }
    const totalAmountPaid = await Payment.sum("amount", {
      where: {
        invoice_student_id: id,
        payment_status: "completed",
      },
    });
    const pendingAmount =  invoice.Invoice.amount - totalAmountPaid;
    res.status(200).json({
      totalAmountPaid: totalAmountPaid,
      pendingAmount: pendingAmount,
      data: invoice,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting invoice by id:",
      error,
    );
    console.error("Error fetching invoice:", error);
    res.status(500).json({ error: "Failed to fetch invoice" });
  }
};
const createPayment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const {
      student_id,
      invoice_student_id,
      amount,
      payment_date,
      payment_category,
      transaction_id,
      payment_method,
    } = req.body;
console.log(  student_id,
      invoice_student_id,
      amount,
      payment_date,
      payment_category,
      payment_method,"-----")
    if (
      !student_id ||
      !school_id ||
      amount == null ||
      !invoice_student_id ||
      !payment_date ||
      !payment_category
    ) {
      return res.status(400).json({
        error: "Required fields are missing",
      });
    }

    const payment = await schoolSequelize.transaction(async (transaction) => {

      if (transaction_id) {
        const existingTransaction = await Payment.findOne({
          where: {
            transaction_id,
          },
          transaction,
        });

        if (existingTransaction) {
          throw new Error("Transaction ID already exists");
        }
      }

      const existingPayment = await Payment.findOne({
        where: {
          school_id,
          student_id,
          amount,
          payment_date,
          payment_category,
        },
        transaction,
      });

      if (existingPayment) {
        throw new Error(
          "Payment with the same details already exists"
        );
      }

      const payment_attachmentUrl =
        req.uploadedFiles?.payment_attachment?.url || null;

      // const payment = await Payment.create(
      //   {
      //     school_id,
      //     student_id,
      //     invoice_student_id,
      //     amount,
      //     payment_date,
      //     payment_category,
      //     transaction_id: transaction_id || null,
      //     payment_method,
      //     payment_status: "pending",
      //     recorded_by: req.user.user_id,
      //     payment_attachment: payment_attachmentUrl,
      //   },
      //   {
      //     transaction,
      //   }
      // );

      // await InvoiceStudent.update(
      //   {
      //     status: "waiting_for_approval",
      //   },
      //   {
      //     where: {
      //       id: invoice_student_id,
      //     },
      //     transaction,
      //   }
      // );

      // return payment;
    });

    try {
      const [studentRecord, adminUsers, permittedStaffRecords] = await Promise.all([
        Student.findOne({
          where: { id: student_id, school_id },
          attributes: ["id", "full_name"],
        }),
        User.findAll({
          where: {
            school_id,
            role: "admin",
            trash: false,
            fcm_token: { [Op.ne]: null },
          },
          attributes: ["id", "fcm_token"],
        }),
        Staff.findAll({
          where: {
            school_id,
            trash: false,
            [Op.or]: [
              { role: "staff" },
              { role: "teacher", staff_incharge: true },
            ],
          },
          attributes: ["user_id"],
        }),
      ]);

      let permittedStaffUsers = [];
      const permittedStaffUserIds = permittedStaffRecords.map((s) => s.user_id);
      if (permittedStaffUserIds.length > 0) {
        const paymentPermissions = await StaffPermission.findAll({
          where: {
            user_id: { [Op.in]: permittedStaffUserIds },
            payments: true,
          },
          attributes: ["user_id"],
        });
        const paymentPermittedUserIds = paymentPermissions.map((p) => p.user_id);
        if (paymentPermittedUserIds.length > 0) {
          permittedStaffUsers = await User.findAll({
            where: {
              id: { [Op.in]: paymentPermittedUserIds },
              school_id,
              trash: false,
              fcm_token: { [Op.ne]: null },
            },
            attributes: ["id", "fcm_token"],
          });
        }
      }
console.log(permittedStaffUsers,"---------")

      const tokens = [
        ...new Set(
          [...adminUsers, ...permittedStaffUsers]
            .map((u) => u.fcm_token)
            .filter((token) => typeof token === "string" && token.trim() !== "")
        ),
      ];

      if (tokens.length > 0) {
        const studentName = studentRecord?.full_name || `Student #${student_id}`;
        const title = "New Payment Submitted";
        const body = `A payment of ₹${amount} (${payment_category}) has been submitted for ${studentName} on ${payment_date} and is waiting for approval.`;

        await sendPushNotification(tokens, title, body, {
          type: "payment_alert",
          payment_id: String(payment.id),
          student_id: String(student_id),
          invoice_student_id: String(invoice_student_id),
          amount: String(amount),
          payment_date: String(payment_date),
          payment_category: String(payment_category),
          payment_method: payment_method ? String(payment_method) : "",
          status: String(payment.payment_status),
        });
      }
    } catch (notificationError) {
      logger.error(
        "schoolId:",
        school_id,
        "createPayment notification error:",
        notificationError
      );
    }

    return res.status(201).json({
      message: "Payment created",
      // payment,
    });

  } catch (error) {
    logger.error(
      "schoolId:",
      req.user.school_id,
      "createPayment:",
      error
    );

    if (error.message === "Transaction ID already exists") {
      return res.status(400).json({
        error: error.message,
      });
    }

    if (
      error.message ===
      "Payment with the same details already exists"
    ) {
      return res.status(400).json({
        error: error.message,
      });
    }

    return res.status(500).json({
      error: error.message,
    });
  }
};
//update payment
const updatePayment = async (req, res) => {
  try {
    const id = req.params.id;
    const school_id = req.user.school_id;
    const userId = req.user.user_id;
    const {
      amount,
      payment_date,
      transaction_id,
      payment_method,
    } = req.body;
    const payment = await Payment.findOne({
      where: { id, school_id, trash: false ,recorded_by:userId},
    });
    if (!payment) {
      return res.status(404).json({ error: "Payment not found" });
  }
  if(payment.payment_status ==="completed") 
      return res.status(400).json({ error: "Payment already completed" });
    const existingTransaction_id = await Payment.findOne({
      where: { transaction_id, id: { [Op.ne]: req.params.id } },
    });
    if (
      existingTransaction_id &&
      existingTransaction_id.transaction_id !== ""
    ) {
      return res.status(400).json({ error: "Transaction ID already exists" });
    }
    const existingPayment = await Payment.findOne({
      where: {
        id: { [Op.ne]: req.params.id },
        school_id,
        amount: amount || payment.amount,
        payment_date: payment_date || payment.payment_date,
        payment_method: payment_method || payment.payment_method,
        payment_category: payment.payment_category,
        recorded_by:userId,
        student_id: payment.student_id,
        invoice_student_id: payment.invoice_student_id,
      },
    })
    if(existingPayment) return res.status(400).json({ error: "Payment with the same details already exists" });
  
    let fileName =payment.payment_attachment;
    const newFile = req.uploadedFiles?.payment_attachment?.url || null;
    if (newFile) {
      if (payment.payment_attachment) {
        await deleteFile(payment.payment_attachment);
      }
      fileName = newFile;
    }
    await Payment.update(
      {
        amount: amount || payment.amount,
        payment_date: payment_date || payment.payment_date,
        transaction_id: transaction_id || payment.transaction_id,
        payment_method: payment_method || payment.payment_method,
        payment_attachment: fileName,
      },
      {
        where: { id },
      }
    );
    res.status(200).json({ message: "Payment updated successfully" });
  } catch (error) {
    logger.error("schoolId:", req.user.school_id, "updatePayment:", error);
    res.status(500).json({ error: error.message });
  }
}
const getPaymentById = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    if (!school_id) {
      return res.status(404).json({ error: "School not found" });
    }

    const payment = await Payment.findOne({
      where: { id: req.params.id, school_id, trash: false },
      include: [
        {
          model: Student,
          where: {
            guardian_id: user_id,
          },
          attributes: ["id", "full_name", "reg_no", "image"],
        },
        {
          model:InvoiceStudent,
          required:false,
          attributes:["id"],
          include:[
            {
              model:Invoice,
              attributes:["title","amount"]
            }
          ]
        },
        {
          model:TransportInvoice,
          required:false,
          attributes:["id","amount","term","due_date"],
          include:[
            {
              model:Stop,
              attributes:["stop_name","charge"]
            }
          ]
        }
      ],
    });
    if (!payment)
      return res.status(404).json({ error: "Payment not found" });
    res.status(200).json(payment);
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching payment:", error);
    console.error("Error fetching payment:", error);
    res.status(500).json({ error: error.message });
  }
};
const getUnPaidInvoicesByGuardian = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const students= await Student.findAll({
      where:{
        guardian_id:user_id,
        school_id:school_id,
        trash:false
      },
      attributes:["id"]
    })
    if(!students||students.length === 0)
      return res.status(404).json({ error: "No students found" });
   const invoices = await InvoiceStudent.findAll({
    where:{
     student_id: { [Op.in]: students.map((student) => student.id) },
     status:{ [Op.ne]: "paid" }
    },
    attributes:["id","status"],
    include:[
      {
        model:Invoice,
        attributes:["id","title","amount", "due_date","category"]
      },
      {
        model:Student,
        attributes:["id","full_name"]
      }
    ],
    order:[["createdAt","DESC"]]
   })
    res.status(200).json({
      count:invoices.length,
      data:invoices});
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching invoices:", error);
    console.error("Error fetching invoices:", error);
    res.status(500).json({ error: error.message });
  }
};
const getUnPaidTransportInvoicesByGuardian = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const students= await Student.findAll({
      where:{
        guardian_id:user_id,
        school_id:school_id,
        trash:false
      },
      attributes:["id"]
    })
    if(!students||students.length === 0)
      return res.status(404).json({ error: "No students found" });
   const invoices = await TransportInvoice.findAll({
    where:{
     student_id: { [Op.in]: students.map((student) => student.id) },
     status:{ [Op.ne]: "paid" }
    },
    attributes:["id","amount","term","due_date"],
    include:[
      {
        model:Student,
        attributes:["id","full_name"]
      }
    ],
    order:[["createdAt","DESC"]]
   })
    res.status(200).json({
      count:invoices.length,
      data:invoices});
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching invoices:", error);
    console.error("Error fetching invoices:", error);
    res.status(500).json({ error: error.message });
  }
};
const createTransportInvoicePayment = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const {
      student_id,
      amount,
      payment_date,
      transaction_id,
      payment_method,
      transport_invoice_id,
    } = req.body;

    if (
      !student_id ||
      !school_id ||
      amount == null ||
      !transport_invoice_id ||
      !payment_date ||
      !payment_method
    ) {
      return res.status(400).json({
        error: "Required fields are missing",
      });
    }

    const payment = await schoolSequelize.transaction(async (transaction) => {

      if (transaction_id) {
        const existingTransaction = await Payment.findOne({
          where: {
            transaction_id,
          },
          transaction,
        });

        if (existingTransaction) {
          throw new Error("Transaction ID already exists");
        }
      }

      const existingPayment = await Payment.findOne({
        where: {
          school_id,
          student_id,
          amount,
          payment_date,
          payment_category:"transport",
        },
        transaction,
      });

      if (existingPayment) {
        throw new Error(
          "Payment with the same details already exists"
        );
      }

      const payment_attachmentUrl =
        req.uploadedFiles?.payment_attachment?.url || null;

      const payment = await Payment.create(
        {
          school_id,
          student_id,
          amount,
          payment_date,
          payment_category:"transport",
          transaction_id: transaction_id || null,
          payment_method,
          payment_status: "pending",
          recorded_by: req.user.user_id,
          payment_attachment: payment_attachmentUrl,
          transport_invoice_id ,
        },
        {
          transaction,
        }
      );

      await TransportInvoice.update(
        {
          status: "waiting_for_approval",
        },
        {
          where: {
            id: transport_invoice_id,
          },
          transaction,
        }
      );

      return payment;
    });

    return res.status(201).json({
      message: "Payment created",
      payment,
    });

  } catch (error) {
    logger.error(
      "schoolId:",
      req.user.school_id,
      "createPayment:",
      error
    );

    if (error.message === "Transaction ID already exists") {
      return res.status(400).json({
        error: error.message,
      });
    }

    if (
      error.message ===
      "Payment with the same details already exists"
    ) {
      return res.status(400).json({
        error: error.message,
      });
    }

    return res.status(500).json({
      error: error.message,
    });
  }
};
 const getTransportInvoiceByOwnStudentId  = async (req, res) => {
   try{
    const student_id = req.params.id;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const searchQuery = req.query.q || "";
    let whereClause = {
      school_id: school_id,
      trash: false
    };
    if(searchQuery){
      whereClause.term ={[Op.like]:`%${searchQuery}%`};
    }
    const student = await Student.findOne({
      where: { id: student_id ,guardian_id:user_id},
      attributes: ["id"],
    });
    if(!student){
      return res.status(404).json({ error: "Student not found" });
    }
    const { count, rows: transportInvoices } = await TransportInvoice.findAndCountAll({
      where: { student_id: student_id },
      include: [
        {
          model: Stop,     
          attributes: ["id", "stop_name"],
        },
      ],
      offset,
      limit,
      order:[["createdAt", "DESC"]]
    });
    
   const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      data:transportInvoices,
    });
   }catch(error){
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching payments:",
      error
    );
    console.error("Fetch Error:", error);
    res.status(500).json({ error: "Failed to fetch payments" });
   }
  };  
  const getTransportInvoiceById= async (req, res) => {
    try {
      const id = req.params.id;
      const user_id=req.user.user_id;
      const school_id = req.user.school_id;
      const transportInvoice = await TransportInvoice.findOne({
      where: { id: id, school_id: school_id },
      include:[
        {
          model:Stop,
          attributes: ["id", "stop_name"],
          include:[
            {
              model: Routes,
              as: "routes",
              attributes: ["id","route_name","type","active"],
              through: { attributes: ["priority"] },
            },
          ],
        },
        {
          model:Student,
          where:{guardian_id:user_id},
          attributes:["id","full_name"]
        }
      ],
    });
    if (!transportInvoice) {
      return res.status(404).json({ error: "Transport invoice not found" });
    }
    const totalAmountPaid = await Payment.sum("amount", {
      where: {
        transport_invoice_id: transportInvoice.id,
        payment_status: "completed",
      },
    });
    const totalAmount = transportInvoice.amount ;
    const pendingAmount = totalAmount - totalAmountPaid;
    
    res.status(200).json({
      message: "Transport invoice fetched successfully",
      pendingAmount,
      totalAmountPaid,
      data:transportInvoice,
    });
    } catch (error) {
      logger.error(
        "userId:",
        req.user.user_id,
        "Error fetching transport:",
        error
      );
      console.error("Fetch Error:", error);
      res.status(500).json({ error: "Failed to fetch transport" });
    }
  };
const createLeaveRequest = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const {
      student_id,
      from_date,
      to_date,
      leave_type,
      reason,
      leave_duration,
      half_section,
    } = req.body;
    if (!student_id || !from_date || !to_date || !leave_type || !reason) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const existingRequest = await LeaveRequest.findOne({
      where: {
        school_id: school_id,
        user_id: user_id,
        student_id: student_id,
        from_date: from_date,
        to_date: to_date,
      },
    });

    if (existingRequest) {
      return res.status(400).json({ error: "Leave request already exists" });
    }

    const fileUrl = req.uploadedFiles?.attachment?.url || null;
    const data = await LeaveRequest.create({
      school_id: school_id,
      user_id: user_id,
      student_id: student_id,
      role: "student",
      from_date: from_date,
      to_date: to_date,
      leave_type: leave_type,
      reason: reason,
      attachment: fileUrl,
      leave_duration,
      half_section,
    });
    res.status(201).json(data);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error creating leave request:",
      error,
    );
    console.error("Create Error:", error);
    res.status(500).json({ error: "Failed to create leave request" });
  }
};

const getAllLeaveRequests = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    if (!school_id || !user_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const searchQuery = req.query.q || "";
    const date = req.query.date || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const whereClause = {
      trash: false,
      school_id: school_id,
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
      attributes: [
        "id",
        "from_date",
        "to_date",
        "leave_type",
        "leave_duration",
        "reason",
        "attachment",
        "leave_duration",
        "status",
        "admin_remarks",
        "half_section",
      ],
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: User,
          attributes: ["id", "name", "email", "phone"],
        },
      ],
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
      "Error fetching leave requests:",
      error,
    );
    console.error("Fetch Error:", error);
    res.status(500).json({ error: "Failed to fetch leave requests" });
  }
};

const getLeaveRequestById = async (req, res) => {
  try {
    const Id = req.params.id;
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    if (!school_id || !user_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const data = await LeaveRequest.findOne({
      where: {
        id: Id,
        user_id,
        school_id,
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
    const school_id = req.user.school_id;
    const user_id = req.user.user_id;
    const {
      student_id,
      from_date,
      to_date,
      leave_type,
      reason,
      leave_duration,
      half_section,
    } = req.body;
    const data = await LeaveRequest.findByPk(Id);
    if (!data){
      return res.status(404).json({ error: "Leave request not found" });
    }
    const existingRequest = await LeaveRequest.findOne({
      where: {
        school_id: school_id,
        user_id: user_id,
        student_id: student_id,
        from_date: from_date,
        to_date: to_date,
        id: { [Op.ne]: Id },
      },
    });
    if (existingRequest) {
      return res.status(400).json({ error: "Leave request already exists" });
    }
    let fileName = data.attachment;
    const newFileUrl = req.uploadedFiles?.attachment?.url || null;
    if (newFileUrl) {
      if (data.attachment) {
        await deleteFile(data.attachment);
      }
      fileName = newFileUrl;
    }
    await data.update({
      student_id: student_id,
      from_date: from_date,
      to_date: to_date,
      leave_type: leave_type,
      reason: reason,
      attachment: fileName ? fileName : null,
      leave_duration,
      half_section,
    });

    res.status(200).json(data);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating leave request:",
      error,
    );
    console.error("Update Error:", error);
    res.status(500).json({ error: "Failed to update leave request" });
  }
};

const deleteLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const leave = await LeaveRequest.findOne({
      where: { id, user_id, school_id },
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
const getStudentsUnderGuardianBySchoolId = async (req, res) => {
  try {
    const school_id = req.params.school_id;
    const user_id = req.user.user_id;
    if (!school_id || !user_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const students = await Student.findAll({
      where: { school_id: school_id, guardian_id: user_id, trash: false },
      attributes: ["id", "full_name", "reg_no", "image"],
      include: [
        {
          model: Class,
          attributes: ["id", "classname", "year", "division"],
        },
        {
          model:InvoiceStudent,
          required:false,
          where:{
                status:{ [Op.ne]: "paid" }
                // status:"overdue",
              },
          include:[
            {
              model:Invoice,
              attributes:["id","title","category","due_date","amount"],
            }
          ]
        }
      ],
    });
    if (!students || students.length === 0) {
      return res.status(404).json({ error: "No students found" });
    }
    res.status(200).json(students);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error fetching students:",
      error,
    );
    console.error("Error fetching students:", error);
    res.status(500).json({ error: "Failed to fetch students" });
  }
};
const getSchoolsByUser = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const schools = await Student.findAll({
      where: { guardian_id: user_id, trash: false },
      attributes: ["school_id"],
      include: [
        {
          model: School,
          attributes: [
            "id",
            "name",
            "address",
            "phone",
            "email",
            "logo",
            "bg_image",
          ],
        },
      ],
      group: ["school_id"],
    });
    if (!schools || schools.length === 0) {
      return res.status(404).json({ error: "No schools found" });
    }
    res.status(200).json({
      totalcontent: schools.length,
      schools,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching schools:", error);
    console.error("Error fetching schools:", error);
    return null;
  }
};
const getSchoolById = async (req, res) => {
  try {
    const { id } = req.params;
    const school = await School.findOne({
       where: { id , trash: false}, 
       attributes:["id","name","address","phone","email","logo","bg_image","primary_colour","secondary_colour","status","location","upi_id","upi_name"],
    });
    if (!school) return res.status(404).json({ error: "School not found" });
    res.status(200).json({ school });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id,"role:", req.user.role,"userId:", req.user.user_id,"Error getting school by ID:", error);
    res.status(500).json({ error: error.message });
  }
}

const getStaffsBySchoolId = async (req, res) => {
  try {
    const school_id = req.params.school_id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 3;
    const offset = (page - 1) * limit;
    const searchQuery = req.query.q || "";
    const role = req.query.role || "teacher";
    if (!school_id) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    let whereClause = { school_id: school_id, role: role, trash: false };
    if (searchQuery) {
      whereClause[Op.or] = [{ name: { [Op.like]: `%${searchQuery}%` } }];
    }
    const { count, rows: staffs } = await User.findAndCountAll({
      where: whereClause,
      attributes: ["id", "name", "email", "phone", "dp", "role", "createdAt"],
      include: [
        {
          model: Staff,
          attributes: [
            "id",
            "user_id",
            "school_id",
            "class_id",
            "role",
            "qualification",
            "address",
          ],
          include: [
            {
              model: Staffsubject,
              attributes: ["id", "staff_id", "subject_id"],
              include: [
                {
                  model: Subject,
                  attributes: ["id", "subject_name"],
                },
              ],
            },
            {
              model: Class,
              attributes: ["id", "classname", "year", "division"],
            },
          ],
        },
      ],
      order: [["name", "ASC"]],
      offset,
      distinct: true, // Add this line
      limit,
    });
    if (!staffs || staffs.length === 0) {
      return res.status(404).json({ error: "No staffs found" });
    }
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      staffs,
    });
  } catch (error) {
    logger.error("userId:", req.user.user_id, "Error fetching staffs:", error);
    console.error("Error fetching staffs:", error);
    res.status(500).json({ error: "Failed to fetch staffs" });
  }
};
const getTodayTimetableByStudentId = async (req, res) => {
  try {
    const student_id = req.params.student_id;
    const guardian_id = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id },
    });
    if (!student) return res.status(404).json({ error: "student not found" });
    const class_id = student.class_id;
    const school_id = student.school_id;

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
const getAllDayTimetableByStudentId = async (req, res) => {
  try {
    const student_id = req.params.student_id;
    const guardian_id = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id },
    });
    if (!student) return res.status(404).json({ error: "student not found" });
    const class_id = student.class_id;
    const school_id = student.school_id;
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
      student_id,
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
// Update guardian profile details from guardian table
const updateProfileDetails = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const {
      guardian_relation,
      guardian_job,
      guardian2_relation,
      guardian2_name,
      guardian2_job,
      guardian2_contact,
      father_name,
      mother_name,
      house_name,
      street,
      city,
      landmark,
      district,
      state,
      country,
      post,
      pincode,
    } = req.body;
    const guardian = await Guardian.findOne({
      where: { user_id: userId },
    });

    if (!guardian) return res.status(404).json({ error: "Guardian not found" });

    await guardian.update({
      guardian_relation: normalizeGuardianRelation(guardian_relation),
      guardian_job,
      guardian2_relation: normalizeGuardianRelation(guardian2_relation),
      guardian2_name,
      guardian2_job,
      guardian2_contact,
      father_name,
      mother_name,
      house_name,
      street,
      city,
      landmark,
      district,
      state,
      country,
      post,
      pincode,
    });
    const user = await User.findOne({ where: { id: userId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const newDpUrl = req.uploadedFiles?.dp?.url || null;
    let finalDp = user.dp;

    if (newDpUrl) {
      if (user.dp) {
        await deleteFile(user.dp);
      }
      finalDp = newDpUrl;
      await user.update({ dp: finalDp });
    }

    res
      .status(200)
      .json({ message: "Guardian profile updated", guardian, user });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating guardian profile:",
      error,
    );
    console.error("Error updating guardian profile:", error);
    res.status(500).json({ error: error.message });
  }
};
const changeIdentifiersAndName = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { guardian_email, guardian_name, guardian_contact } = req.body;

    const guardian = await User.findOne({
      where: { id: userId,role:"guardian" },
    });

    if (!guardian) return res.status(404).json({ error: "Guardian not found" });
    if (guardian_contact) {
      const existingPhone = await User.findOne({
        where: {
          phone: guardian_contact,
          id: { [Op.ne]: userId },
        },
      });

      if (existingPhone) {
        return res
          .status(400)
          .json({ error: "Guardian phone already exists in user table" });
      }
      await User.update({ phone: guardian_contact }, { where: { id: userId } });
    }
    if (guardian_email) {
      const existingEmail = await User.findOne({
        where: {
          email: guardian_email,
          id: { [Op.ne]: userId },
        },
      });

      if (existingEmail ) {
        return res
          .status(400)
          .json({ error: "Guardian email already exists in user table" });
      }
    }
    await User.update(
        { email: guardian_email || null },
        {
          where: { id: userId },
        },
      );
    if (guardian_name) {
      await User.update(
        { name: guardian_name },
        {
          where: { id: userId },
        },
      );
    }
    res.status(200).json({ message: "Guardian Identifiers updated", guardian });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating guardian profile:",
      error,
    );
    console.error("Error updating guardian profile:", error);
    res.status(500).json({ error: error.message });
  }
};

//update ownstudent profile details in student table
const updateStudentProfile = async (req, res) => {

  try {
   
    const userId = req.user.user_id;
    const { student_id } = req.params;
    const { address } = req.body;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: userId },
    });
    if (!student) return res.status(404).json({ error: "Student not found" });

    // Existing image
    let finalImage = student.image;

    // New uploaded image from MinIO
    const newImageUrl = req.uploadedFiles?.image?.url || null;

    if (newImageUrl) {
      // Delete old image from MinIO
      if (student.image) {
        await deleteFile(student.image);
      }

      finalImage = newImageUrl;
    }

    await student.update({
      image: finalImage,
      address,
    });
    res.status(200).json({ message: "Student profile updated", student });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error updating student profile:",
      error,
    );
    console.error("Error updating student profile:", error);
    res.status(500).json({ error: error.message });
  }
};
const getProfileDetails = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const guardian = await Guardian.findOne({
      where: { user_id: user_id },
      attributes: [
        "guardian_name",
        "guardian_contact",
        "guardian_email",
        "guardian_job",
        "guardian_relation",
        "guardian2_name",
        "guardian2_contact",
        "guardian2_job",
        "guardian2_relation",
        "father_name",
        "mother_name",
        "house_name",
        "street",
        "city",
        "landmark",
        "district",
        "state",
        "country",
        "post",
        "pincode",
      ],
    });
    if (!guardian) return res.status(404).json({ error: "Guardian not found" });
    const user = await User.findOne({
      where: { id: user_id },
      attributes: ["name", "email", "phone", "dp"],
    });

    res
      .status(200)
      .json({ message: "Guardian profile details", guardian, user });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting guardian profile details:",
      error,
    );
    console.error("Error getting guardian profile details:", error);
    res.status(500).json({ error: error.message });
  }
};
const updateHomeworkAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const guardian_id = req.user.user_id;
    const assignment = await HomeworkAssignment.findByPk(id);
    if (!assignment) return res.status(404).json({ error: "homework assignment not found" });
    const student = await Student.findOne({
      where: { id: assignment.student_id, guardian_id: guardian_id },
    });
    if (!student) return res.status(404).json({ error: "student not found" });
    
    let fileName = assignment.solved_file;
    const newFileUrl = req.uploadedFiles?.solved_file?.url || null;
    if (newFileUrl) {
      if (assignment.solved_file) {
        await deleteFile(assignment.solved_file);
      }
      fileName = newFileUrl;
    }
 
    const updateData = {
      solved_file: fileName,
    };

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
const getHomeworkByIdAndStudentId = async (req, res) => {
  try {
    const { id, student_id } = req.params;
    const userId = req.user.user_id;
    const school_id = req.user.school_id;
    if(!id || !student_id) return res.status(400).json({ error: "Missing required parameters" });
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: userId },
    });
    if(!student) return res.status(404).json({ error: "Student not found" });
    const homework = await Homework.findOne({
      where: { id, school_id },
      attributes: ["id", "title", "description", "due_date","file","type"],
      include: [
        {
          model: HomeworkAssignment,
          required: true,
          where: { student_id : student_id },
          attributes: ["id", "remarks", "points", "solved_file", "is_seen"],
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no", "roll_number"],
            },
          ],
        },
        {model: Class,attributes: ["id", "classname"], },
        {model: Subject,attributes: ["id", "subject_name"],},
        {model: User, attributes: ["id", "name"] },

      ],
  });
    if (!homework) return res.status(404).json({ error: "homework not found" });
    await HomeworkAssignment.update(
      { is_seen: true },
      { where: { homework_id: id, student_id } }
    );
    res.status(200).json(homework);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting homework by id:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getUnseenHomeworkCountByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;
    const userId = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: userId },
    });
    if(!student) return res.status(404).json({ error: "Student not found" });

    const unseenHomeworkCount = await HomeworkAssignment.count({
      where: { student_id: student_id, is_seen: false },
      include: [
        {
          model: Homework,
          where: { trash: false },
        },
      ],
    });
    res.status(200).json({ unseenHomeworkCount });
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting unseen homework count:",
      error,
    );
    res.status(500).json({ error: error.message });
  }
};
const getAchievementById = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const achievement = await Achievement.findOne({
      where: { id: req.params.id, school_id, trash: false },
      attributes: [
        "id",
        "title",
        "description",
        "category",
        "level",
        "date",
        "awarding_body",
      ],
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
      ],
      order:[["createdAt", "DESC"]]
    });
    if (!achievement) return res.status(404).json({ error: "Not found" });
    res.status(200).json(achievement);
  } catch (error) {
    logger.error(
      "userId:",
      req.user.user_id,
      "Error getting achievement by id:",
      error,
    );
    res.status(500).json({ error: "Internal server error" });
  }
};

//get routes with student name and route name
const getRoutesForGuardian = async (req, res) => {
  try {
    const guardianId = req.user.user_id;
    const school_id = req.user.school_id;

    if (!guardianId || !school_id) {
      return res.status(400).json({
        error: "Invalid user id or school id",
      });
    }

    const students = await Student.findAll({
      where: {
        guardian_id: guardianId,
        school_id: school_id,
        trash: false,
      },
      attributes: ["id", "full_name", "reg_no"],
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id", "route_name",],
          required: true,
          where: {
            trash: false,
          },
          include:[
            {
              model:Vehicle,
              as: "vehicle",
              attributes: ["id", "vehicle_number","type","photo"],
            },
             {
              model:User,
              as: "driver",
              attributes: ["id", "name"],
            },
          ]
        },
      ],
    });

    return res.status(200).json({
      message: "Routes fetched successfully",
      data: students,
    });
  } catch (error) {
    console.error("Guardian route fetch error:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

const getGuardianRouteCount = async (req, res) => {
  try {
    const guardianId = req.user.user_id;
    const school_id = req.user.school_id;

    if (!guardianId || !school_id) {
      return res.status(400).json({
        error: "Invalid user id or school id",
      });
    }

    const students = await Student.findAll({
      where: {
        guardian_id: guardianId,
        school_id,
        trash: false,
      },
      attributes: [],
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id"],
          required: true,
          include: [
            {
              model: School,
              as: "school",
              attributes: ["id"],
              where: {
                id: school_id,
              },
            },
          ],
        },
      ],
    });

    const uniqueRoutes = new Set(students.map((student) => student.route.id));

    return res.status(200).json({
      message: "Route count fetched successfully",
      total_routes: uniqueRoutes.size,
    });
  } catch (error) {
    console.error("Guardian route count error:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// fetches stops for a specific route from your database.
const getStopsByRouteId = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { route_id } = req.query;

    if (!route_id) {
      return res.status(400).json({ message: "route_id is required" });
    }

    const stops = await Stop.findAll({
      where: { school_id, trash: false },
      include: {
        model:StopRoute,
        attributes: ["priority"],
      },
    });


    return res.status(200).json({
      message: "Stops fetched successfully",
      data: stops,
    });
  } catch (error) {
    console.error("Error fetching stops:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

//fetch all arrived route for their student for guardian
const getStopsForParent = async (req, res) => {
  try {
    const { route_id } = req.params;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const guardian = await Guardian.findOne({
      where: {
        user_id,
        trash: false,
      },
    });
    if (!guardian) {
      return res.status(404).json({ message: "guardian not found" });
    }
    const stops = await Stop.findAll({
      where: { trash: false,school_id },
      attributes: ["id", "stop_name", "arrived"],
      include: [
        {
          model: Routes,
          as: "routes",
          where: { id: route_id },
          attributes: ["route_name", "type"],
          through: { attributes: ["priority"] },
        },
      ],
    });
    const result = stops.map((s) => {
      const route = s.routes[0];
      return {
        id: s.id,
        stop_name: s.stop_name,
        priority: route.StopRoute?.priority ?? null,
        route_name: route.route_name,
        route_type: route.type,
        arrived: s.arrived,
      };
    });

    return res.status(200).json({
      message: "Stops fetched successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error fetching stops:", error);
    return res.status(500).json({
      error: "Failed to fetch stops",
    });
  }
};

const getParentNotesByStudentId = async (req, res) => {
  try {
    const { student_id } = req.params;
    const school_id = req.user.school_id;
    const guardian_id = req.user.user_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: guardian_id, trash: false },
    });
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
    let whereClause = { 
      school_id,
      trash: false, 
       };
    if (searchQuery) {
      whereClause[Op.or] = [
        { title: { [Op.like]: `%${searchQuery}%` } },
        { note: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { rows: notes, count } = await ParentNote.findAndCountAll({
      offset,
      limit,
      distinct: true,
      where: whereClause,
      include: [
        {
          model: ParentNoteStudent,
          attributes: ["id", "student_id", "is_seen"],
          where: { student_id, trash: false },
          required: true,
        },
      ],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      data: notes,
    });
  } catch (error) {
    logger.error(
      "userId:",
      req.user ? req.user.user_id : null,
      "Error getting parent notes by student id:",
      error,
    );
    return res.status(500).json({ error: error.message });
  }
};
const getParentNotesByIdAndStudentId = async (req, res) => {
  try {
    const { id, student_id } = req.params;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    if(!id || !student_id){
      return res.status(404).json({ error: "Missing required fields" });
    }
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: recorded_by, trash: false },
    });
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
     const note = await ParentNote.findOne({
      where: { id, school_id, trash: false },
      include: [
        {
          model: ParentNoteStudent,
          attributes: ["id", "student_id", "is_seen"],
          where: { student_id, trash: false },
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
      return res.status(404).json({ error: "Note not found" });
    }
    await ParentNoteStudent.update(
      { is_seen: true },
      { where: { parentnote_id: id, student_id } }
    )
    return res.status(200).json(note);
  } catch (error) {
    logger.error(
      "userId:",
      req.user ? req.user.user_id : null,
      "Error getting parent notes by id:",
      error,
    );
    return res.status(500).json({ error: error.message });
  }
}
const getParentNoteUnseenCount = async (req, res) => {
  try {
    const { student_id } = req.params;
    const school_id = req.user.school_id;
    const recorded_by = req.user.user_id;
    const student = await Student.findOne({
      where: { id: student_id, guardian_id: recorded_by, trash: false },
    });
    if (!student) {
      return res.status(404).json({ error: "Student not found" });
    }
  const unseednCount = await ParentNoteStudent.count({
    where: { student_id, is_seen: false },
  });
  return res.status(200).json({ unseenCount: unseednCount });
  } catch (error) {
    logger.error(
      "userId:",
      req.user ? req.user.user_id : null,
      "Error getting parent notes by id:",
      error,
    );
    return res.status(500).json({ error: error.message });
  }
};

const mapStandardToClassRange = (standard) => {
  if (!standard) return null;
  const std = standard.toString().trim().toUpperCase();
  if (["FS", "PS", "MS", "SS", "COMMON", "OTHER"].includes(std)) {
    return std.toLowerCase() === "common" ? "common" : std.toLowerCase() === "other" ? "other" : std;
  }
  const match = std.match(/\d+/);
  if (match) {
    const num = parseInt(match[0], 10);
    if (num >= 1 && num <= 4) return "FS";
    if (num >= 5 && num <= 7) return "PS";
    if (num >= 8 && num <= 10) return "MS";
    if (num >= 11 && num <= 12) return "SS";
  }
  if (["LKG", "UKG", "NURSERY", "PRE-KG", "KG"].includes(std)) {
    return "FS";
  }
  return null;
};

const getexamtimetablebyStudnetId = async (req, res) => {
  try {
    const studentId = req.params.student_id;
    const guardian_id = req.user.user_id;
    const exam_id = req.query.exam_id || null;
    const status = req.query.status || null;
    const start_date = req.query.start_date || null;
    const end_date = req.query.end_date || null;
    const title = req.query.title || null;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    if (!studentId) {
      return res.status(400).json({ success: false, error: "student_id is required" });
    }

    const student = await Student.findOne({
      where: { id: studentId, guardian_id, trash: false },
      include: [
        {
          model: Class,
          attributes: ["id", "classname", "year", "division"],
        },
      ],
    });

    if (!student) {
      return res.status(404).json({ success: false, error: "Student not found" });
    }

    let whereClause = {
      school_id: student.school_id,
      trash: false,
      standard: student.Class.year,
    };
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

    const {rows: timetables, count} = await ExamTimetable.findAndCountAll({
      where: whereClause,
      offset,
      limit,
      include: [
        {
          model: Exams,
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
      message: "Exam timetables fetched successfully",
      totalContent: count,
      totalPages,
      currentPage: page,
      data: timetables,
    });
  } catch (error) {
    logger.error("userId:", req.user?.user_id, "Error fetching student exam timetables:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch student exam timetables",
      error: error.message,
    });
  }
};

const examtimetableById = async (req, res) => {
  try {
    const { id } = req.params;
    const guardian_id = req.user.user_id;

    const students = await Student.findAll({
      where: { guardian_id, trash: false },
      attributes: ["school_id"],
    });

    if (!students || students.length === 0) {
      return res.status(404).json({ success: false, error: "No students associated with guardian" });
    }

    const schoolIds = [...new Set(students.map((s) => s.school_id))];

    const examTimetable = await ExamTimetable.findOne({
      where: {
        id,
        school_id: { [Op.in]: schoolIds },
        trash: false,
      },
      include: [
        {
          model: Exams,
          where: { publish: true },
          attributes: ["id", "exam_name", "education_year", "publish"],
        },
        {
          model: Subject,
          attributes: ["id", "subject_name", "class_range", "is_multi_teacher", "priority"],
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

module.exports = {
  

  getSchoolIdByStudentId,

  getNoticeByStudentId,
  getPaymentByStudentId,
  getInvoiceByStudentId,
  getStudentInvoiceById,
  createPayment,
  updatePayment,
  getPaymentById,
  getUnPaidInvoicesByGuardian,
  getUnPaidTransportInvoicesByGuardian,

  createTransportInvoicePayment,
  getTransportInvoiceByOwnStudentId,
  getTransportInvoiceById,

  createLeaveRequest,
  getAllLeaveRequests,
  getLeaveRequestById,
  updateLeaveRequest,
  deleteLeaveRequest,

  getStudentsUnderGuardianBySchoolId,
  getSchoolsByUser,
  getSchoolById,
  getStaffsBySchoolId,

  getTodayTimetableByStudentId,
  getAllDayTimetableByStudentId,

  getNavigationBarCounts,
  updateStudentProfile,
  updateProfileDetails,
  changeIdentifiersAndName,
  getProfileDetails,

  updateHomeworkAssignment,
  getHomeworkByIdAndStudentId,
  getUnseenHomeworkCountByStudentId,

  getAchievementById,
  getRoutesForGuardian,
  getGuardianRouteCount,
  
  getStopsByRouteId,
  getStopsForParent,

  getParentNotesByStudentId,
  getParentNotesByIdAndStudentId,
  getParentNoteUnseenCount,

  getexamtimetablebyStudnetId,
  examtimetableById,
};
