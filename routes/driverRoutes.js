const express = require("express");
const router = express.Router();
const trackerController = require("../controllers/trackerController");
const commonController = require("../controllers/commonController");
const { upload, uploadWithErrorHandler } = require("../middlewares/upload");
const { storageUploadMiddleware } = require("../middlewares/storageUploads");
const { body, param, query } = require("express-validator");
const { validate } = require("../middlewares/validateMiddleware");
const { route } = require("./schoolAdminRoutes");

router.get("/getDriverAssignedRoutes", trackerController.DriverAssignedRoutes);
router.get("/getUnAssignedStopsInPairRouteByRouteId/:route_id", trackerController.getUnAssignedStopsInPairRouteByRouteId);
router.get("/getStudentsWithUnassignedStopsByRouteId/:route_id", trackerController.getStudentsWithUnassignedStopsByRouteId);
router.post("/assignedStopIdsFromPairRoute/:route_id", trackerController.assignedStopIdsFromPairRoute);
router.post("/updateRouteActive", trackerController.updateRouteActive);
router.get("/getStudentsByRouteId/:route_id", trackerController.getStudentsByRouteId);

router.post("/assignStudentToStop", trackerController.assignStudentsToStop);
router.post("/createStopForDriver", trackerController.createStopForDriver);
router.get("/getStopsForDriver/:route_id", trackerController.getStopsForDriverByRouteId);
router.get("/getStopDetailsForDriver/:stop_id", trackerController.getStopDetailsForDriver);
router.put("/updateStopandStudent", trackerController.updateStopandStudent);
router.put("/editStudentsStopStatus/:id", trackerController.editStudentsStopStatus);
router.post("/routeInactive", trackerController.routeInactive);
router.put("/updateStopForDriver/:stopId", trackerController.updateStopForDriver);
router.put("/bulkchangeStopPrioritybyRouteId/:route_id", trackerController.bulkchangeStopPrioritybyRouteId);
router.delete("/deleteStopById/:id", trackerController.deleteStopById);
router.delete("/deleteStudentFromStop/:stop_id/:student_id", trackerController.deleteStudentFromStop);

router.post("/updateLiveLocation", trackerController.updateLiveLocation);
router.get("/getTrackedDataWithDateByRouteId/:route_id", trackerController.getTrackedDataWithDateByRouteId);
router.put("/updateOwnProfileForDriver", trackerController.updateOwnProfileForDriver);
router.put("/updateFcmToken", commonController.updateFcmToken);
router.put(
  "/updateDp",
  uploadWithErrorHandler(upload.single("dp")),
  storageUploadMiddleware("profileDp"),
  [],
  commonController.updateDp,
);
router.get("/getMyProfileAndSchoolDetails",commonController.getMyProfileAndSchoolDetails);
router.get("/getTransportInvoiceByStudentId/:id",commonController.getTransportInvoiceByStudentId);
router.get("/getStudentDetailsById/:id", commonController.getStudentDetailsById);

// Transport Leave Management
router.get(
  "/transportLeaves/daily-summary",
  [
    query("date").notEmpty().isString().trim().matches(/^\d{4}-\d{2}-\d{2}$/),
    query("route_id").notEmpty().isInt({ min: 1 }).toInt(),
  ],
  // validate,
  trackerController.getDailyRouteTransportLeaveSummary
);
router.get(
  "/transportLeaves",
  [
    query("route_id").isInt({ min: 1 }).toInt(),
    query("date").optional().isString().trim().matches(/^\d{4}-\d{2}-\d{2}$/),
    query("student_id").optional().isInt({ min: 1 }).toInt(),
    query("trip_type").optional().isString().trim().isIn(["pickup", "dropoff", "both"]),
    query("status").optional().isString().trim().isIn(["pending", "accepted", "rejected"]),
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  // validate,
  trackerController.getDriverTransportLeaves
);
router.get(
  "/getTransportLeaveByStopIdForDriver",
  [
    query("stop_id").isInt({ min: 1 }).toInt(),
    query("date").optional().isString().trim().matches(/^\d{4}-\d{2}-\d{2}$/),,
    query("trip_type").optional().isString().trim().isIn(["pickup", "dropoff", "both"]),
    query("status").optional().isString().trim().isIn(["pending", "accepted", "rejected"]),
 
  ],
  // validate,
  trackerController.getTransportLeaveByStopIdForDriver
);
router.patch(
  "/transportLeaves/:id/accept",
  [
    param("id").notEmpty().isInt({ min: 1 }).toInt(),
    body("staff_remarks").optional({ values: "null" }).isString().trim().isLength({ max: 1000 }),
  ],
  // validate,
  trackerController.acceptTransportLeave
);
router.patch(
  "/transportLeaves/:id/reject",
  [
    param("id").notEmpty().isInt({ min: 1 }).toInt(),
    body("staff_remarks").optional({ values: "null" }).isString().trim().isLength({ max: 1000 }),
  ],
  validate,
  trackerController.rejectTransportLeave
);
router.get(
  "/students/:studentId/transport-leave",
  [
    param("studentId").notEmpty().isInt({ min: 1 }).toInt(),
    query("date").notEmpty().isString().trim().matches(/^\d{4}-\d{2}-\d{2}$/),
    query("trip_type").optional().isString().trim().isIn(["pickup", "dropoff", "both"]),
  ],
  // validate,
  trackerController.checkStudentTransportLeave
);

module.exports = router;