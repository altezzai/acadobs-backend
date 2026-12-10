const { where } = require("sequelize");
const moment = require("moment");
const momentTz = require("moment-timezone");
const Driver = require("../models/tracker/driver");
const Routes  = require("../models/tracker/routes");
const Stop = require("../models/tracker/stop");
const StopRoute = require("../models/tracker/stop_route");
const Student  = require("../models/student");
const Guardian = require("../models/guardian");
const TransportLeave = require("../models/tracker/transport_leave");
const LiveLocation = require("../models/tracker/livelocation");
const User = require("../models/user");
const StudentsStopStatus = require("../models/tracker/students_stop_status");
const Vehicle = require("../models/tracker/vehicle");
const Class = require("../models/class");
const { Sequelize } = require("sequelize");
const { Op } = require("sequelize");
const cron = require("node-cron");
const { deleteFile } = require("../middlewares/storageUploads");
const { sendPushNotification } = require("../utils/notifcationHandler");
const logger = require("../utils/logger");
const { schoolSequelize } = require("../config/connection");

// getDriverById
const getDriverById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const driver = await User.findOne({
      where: {
        id,
        trash: false,
        school_id: school_id,
        role: "driver",
      },
      attributes: ["id", "name", "phone", "email","dp"],
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id", "route_name", "vehicle_id", "type", "active", "activated_at"],
          through: {
            attributes: [],
          },
        },
      ],
    });

    if (!driver) {
      return res.status(404).json({
        error: "Driver not found",
      });
    }

    return res.status(200).json({
      message: "Fetched successfully",
      data: driver,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching driver:", error);
    console.error("Error fetching driver:", error);
    return res.status(500).json({
      error: "Failed to fetch driver",
    });
  }
};


//updateById
const updateDriverById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const { name, phone, email, address } = req.body || {};

 
    const user = await User.findOne({
      where: {
        id,
        trash: false,
        school_id: school_id,
        role: "driver",
      },
    });
    if (!user) {
      return res.status(404).json({
        error: "Driver not found",
      });
    }

    const newPhotoUrl = req.uploadedFiles?.photo?.[0]?.url || null;

    let finalPhoto = user.dp;

    if (newPhotoUrl) {
      if (user.dp) {
        await deleteFile(user.dp);
      }
      finalPhoto = newPhotoUrl;
    }

    await user.update({
      name,
      dp: finalPhoto,
      phone,
      email,
    });
    // const driver = await Driver.findOne({
    //   where: {
    //     user_id: id,
    //     school_id: school_id,
    //     trash: false,
    //   },
    // });

    // await driver.update({ phone, email, address });

    return res.status(200).json({
      message: "Driver updated successfully",
      data: user,
    });
  } catch (error) {
     logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error updating driver:", error);
    console.error("Error updating driver:", error);
    return res.status(500).json({
      error: "Failed to update driver",
    });
  }
};
const updateOwnProfileForDriver = async (req,res) => {
  try{
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const { name, phone, email } = req.body;
    const user = await User.findOne({
      where: {
        id: user_id,
        trash: false,
        school_id: school_id,
        role: "driver",
      },
    });
    if (!user) {
      return res.status(404).json({
        error: "Driver not found",
      });
    }
    await user.update({
      name,
      phone,
      email,
    });

    return res.status(200).json({
      message: "Driver updated successfully",
      data: {name:user.name,phone:user.phone,email:user.email},
    });

  }catch (error){
    
  }
} 

//deleteDriverById
const deleteDriverById = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const { id } = req.params;
    const driver = await User.findOne({
      where: {
        id: id,
        school_id: school_id,
        trash: false,
        role: "driver",
      },
    });
    if (!driver) {
      return res.status(404).json({
        error: "Driver not found",
      });
    }
    await driver.update({ trash: true });
    res.status(200).json({ message: "Driver deleted successfully" });
  } catch (error) {
     logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in deleting driver:", error);
    console.log("Error in deleting driver: ", error);
  }
};

//admin sees driver assinged routes
const getDriverAssignedRoutesAdmin = async (req, res) => {
  try {
    const { driverId } = req.params;
    const school_id = req.user.school_id;
    const driver = await User.findOne({
      where: {
        id: driverId,
        trash: false,
        school_id: school_id,
        role: "driver",
      },
      attributes: ["id", "name", "phone","user_id",],
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id", "route_name", "vehicle_id", "type", "active", "activated_at"],
          through: {
            attributes: [],
          },
        },
      ],
    });

    if (!driver) {
      return res.status(404).json({
        message: "Driver not found",
      });
    }

    return res.status(200).json({
      message: "Assigned routes fetched successfully",
      data: driver.routes,
    });
  } catch (error) {
     logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching driver routes:", error);
    console.error("Error fetching driver routes:", error);
    return res.status(500).json({
      error: "Failed to fetch assigned routes",
    });
  }
};

//driver sees thier assigned routes
const DriverAssignedRoutes = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const routes= await Routes.findAll({
      where:{
        driver_id:user_id,
        school_id:school_id,
        trash:false,
      },
      attributes: [
        "id",
        "route_name",
        "vehicle_id",
        "type",
        "active",
        "activated_at",
        "isLock",
        "pickId"
      ],
      include: [
        {
          model: Stop,
          as: "stops",
          attributes: [],
          where: { trash: false },
          required: false,
        },
      ],
    })
    for (const route of routes) {
    let RouteId = route.id;
    const route1 = await Routes.findOne({
      where: { id: route.id, school_id, trash: false },
      attributes: ["id",  "type","pickId","active"  ],
    });
    if (route1.type === "DROP" && route1.pickId) {
      RouteId = route1.pickId;
    }
      let StopUnAssignedStudents;
      let totalStudents;
      if (route1.type === "PICKUP" ) {
        totalStudents = await Student.count({
        where: {
          route_id: RouteId,
          trash: false,
        },
      });
        StopUnAssignedStudents = await Student.count({
          where: {
            route_id: RouteId,
            trash: false,
            stop_id:null,
          }
        });
      } else if(route1.type === "DROP" ){
        StopUnAssignedStudents = await Student.count({
          where: {
            drop_route_id: route1.id,
            trash: false,
            stop_id:null,
          },
         
        });
        totalStudents = await Student.count({
        where: {
          drop_route_id: route1.id,
          trash: false,
        },
      });
      }    
      const totalStops = await StopRoute.count({
        where: {
          route_id: route.id,
        },
        include:[{
          model:Stop,
          where:{trash:false}
        }]
      });
      
      route.dataValues.StopUnAssignedStudents = StopUnAssignedStudents;
      route.dataValues.total_students = totalStudents;
      route.dataValues.total_stops = totalStops;
    }
    return res.status(200).json({
      message: "Assigned routes fetched successfully",
      data: routes,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching driver routes:", error);
    console.error("Error fetching driver routes:", error);
    return res.status(500).json({
      error: "Failed to fetch assigned routes",
    });
  }
};


//create stop for driver
const createStopForDriver = async (req, res) => {
  try {
    const { route_id, stop_name, priority, latitude, longitude, both } = req.body;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;

    if (!route_id || !stop_name || !latitude || !longitude) {
      return res.status(400).json({ message: "Fields are missing" });
    }
    const driver = await User.findOne({
      where: {
        id:user_id,
        trash: false,
        school_id,
        role: "driver",
      },
    });

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    const route = await Routes.findOne({
      where: {
        id: route_id,
        trash: false,
        driver_id: user_id,
      },
    });

    if (!route) {
      return res.status(404).json({
        message: "Route not found",
      });
    }

    const existingStop = await Stop.findOne({
      where: {
        school_id,
        stop_name,
        trash: false,
      },
    });
    if (existingStop) {
      return res.status(400).json({
        message: "Stop name already exists for this route .Please choose a different name.",
      });
    }

    let pairedRouteId = null;
    if (both === true && route.type === "DROP") {
      pairedRouteId = route.pickId;
    } else if (both === true) {
      const dropRoute = await Routes.findOne({
        where: { pickId: route.id, trash: false },
        attributes: ["id"],
      });
      pairedRouteId = dropRoute?.id || null;
    }

    if (both === true && !pairedRouteId) {
      return res.status(400).json({
        message: "Both routes must exist to create a stop for both routes",
      });
    }

    const routeIds = [route.id];
    if (both === true && pairedRouteId !== route.id) {
      routeIds.push(pairedRouteId);
    }

    const transaction = await Stop.sequelize.transaction();
    try {
      const stop = await Stop.create(
        {
          school_id,
          stop_name,
          latitude,
          longitude,
          trash: false,
          recorded_by: user_id,
        },
        { transaction },
      );
      const stopRoutes = await StopRoute.bulkCreate(
        routeIds.map((id) => ({
          route_id: id,
          stop_id: stop.id,
          priority: id === route.id ? priority : null,
        })),
        { transaction },
      );

      await transaction.commit();

      return res.status(201).json({
        message: "Stop created successfully",
        stop,
        stopRoutes,
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error creating stop:", error);
    console.error("Error creating stop:", error);
    res.status(500).json({ error: "Failed to create stop" });
  }
};
const getStopsForDriverByRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const today= new Date().toISOString().split("T")[0];
    const driver = await User.findOne({
      where: {
        id:user_id,
        trash: false,
        role: "driver",
        school_id,
      },
    });

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }
    const route = await Routes.findOne({
      where: {
        id: route_id,
        trash: false,
        driver_id: user_id,
      },
    });
    if (!route) {
      return res.status(403).json({
        message: "You are not assigned to this route",
      });
    }

    const stops = await Stop.findAll({
      where: { trash: false },
      attributes: ["id", "stop_name", "longitude", "latitude"],
      include: [
        {
          model: StopRoute,
          where: {
            route_id: route_id,
          },
          attributes: ["priority"],
        },
        {
          model:LiveLocation,
          required: false,
          attributes: ["latitude", "longitude", "route_id", "stop_id","createdAt"],
          where: {
            route_id: route_id,
             createdAt: {
          [Op.gte]: today + " 00:00:00",
          [Op.lte]: today + " 23:59:59",
        }
          },
      },
      {
          model: Student,
          as: "students",
          attributes: [
            "id",
            "full_name",
            "reg_no",
          ],
          where:{
            trash:false,
            alumni:false,
            [Op.or]: {
              route_id: route_id,
              drop_route_id: route_id,
            },
          },
          required:false,
          include: [
            {
              model: User,
              attributes: ["name", "phone"],
            },
            {
              model: Class,
              attributes: ["classname"],
            },
          ],
        },
      ],
      order: [[StopRoute, "priority", "ASC"]],
    });

    return res.status(200).json({
      message: "Stops fetched successfully",
      route,
      count: stops.length,
      data: stops,
    });

  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching stops:", error);
    console.error("Error fetching stops:", error);
    return res.status(500).json({
      error: "Failed to fetch stops",
    });
  }
};


// driver assigns student to a stop
const assignStudentsToStop = async (req, res) => {
  try {
    const { student_ids, stop_id } = req.body;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;

    if (
      !Array.isArray(student_ids) ||
      student_ids.length === 0 ||
      !stop_id
    ) {
      return res.status(400).json({
        message: "student_ids (array) and stop_id are required",
      });
    }

    const driver = await User.findOne({
      where: {
        id: user_id,
        trash: false,
        role: "driver",
        school_id,
      },
    });

    if (!driver) {
      return res.status(403).json({
        message: "Driver profile not found",
      });
    }

    const stop = await Stop.findOne({
      where: {
        id: stop_id,
        trash: false,
        school_id,
      },
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id", "driver_id", "type"], // id added
          where: {
            driver_id: user_id,
            type: "pickup",
            school_id,
            trash: false,
          },
          required: true,
        },
      ],
    });

    if (!stop) {
      return res.status(404).json({
        message: "Stop not found or not assigned to this driver",
      });
    }

    const route = Array.isArray(stop.routes)
      ? stop.routes[0]
      : stop.routes;

    if (!route) {
      return res.status(404).json({
        message: "Pickup route not found for this stop",
      });
    }

    const route_id = route.id;

    const students = await Student.findAll({
      where: {
        id: student_ids,
        route_id,
        school_id,
        trash: false,
      },
      attributes: ["id", "full_name", "route_id", "stop_id"],
    });

    if (students.length !== student_ids.length) {
      return res.status(404).json({
        message:
          "One or more students not found or not assigned to this driver's pickup route",
      });
    }

    await Student.update(
      {
        stop_id,
      },
      {
        where: {
          id: student_ids,
          route_id,
          school_id,
          trash: false,
        },
      }
    );

    return res.status(200).json({
      message: "Students assigned to stop successfully",
      assigned_count: students.length,
      route_id,
      stop_id,
    });
  } catch (error) {
    logger.error(
      "role:",
      req.user.role,
      "userId:",
      req.user.user_id,
      "Error assigning students to stop:",
      error
    );

    console.error("Error assigning students to stop:", error);

    return res.status(500).json({
      error: "Failed to assign students to stop",
    });
  }
};

//driver deletes the students from the stop
const deleteStudentFromStop = async (req, res) => {
  try {
    const {stop_id, student_id } = req.params;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;

    const driver = await User.findOne({
      where: { id:user_id, trash: false , role: "driver" , school_id},
    });

    if (!driver) {
      return res.status(403).json({
        message: "Driver profile not found",
      });
    }

    const stop = await Stop.findOne({
      where: { id: stop_id, trash: false },
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id", "isLock"],
          where: { driver_id: user_id },
         
        },
      ],
    });

    if (!stop) {
      return res.status(404).json({
        message: "Stop not found or not assigned to this driver",
      });
    }

    if (stop.route?.isLock === true) {
      return res.status(403).json({
        message: "This route is locked. You cannot modify students.",
      });
    }

    // ✅ USE findOne INSTEAD OF findAll
    const student = await Student.findOne({
      where: {
        id: student_id,
        stop_id: stop_id,
        trash: false,
      },
    });

    if (!student) {
      return res.status(404).json({
        message: "Student not found in this stop",
      });
    }
    await student.update({
      stop_id: null,
    });

    return res.status(200).json({
      message: "Student marked as deleted successfully",
    });

  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error deleting students from stop:", error);
    console.error("Error deleting students from stop:", error);
    return res.status(500).json({
      error: "Failed to delete students from stop",
    });
  }
};


const getStudentsWithUnassignedStopsByRouteId = async (req, res) => {
  try {
     const { route_id } = req.params;
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const route = await Routes.findOne({
      where: { id: route_id, school_id: school_id, trash: false },
      attributes: ["id",  "type","pickId","active"],
    });
    let whereClause={
      trash: false,
      school_id,
      stop_id:null,
    };
    if (route.type === "DROP" ) {
      whereClause.drop_route_id = route_id;
    } else {
      whereClause.route_id = route_id;
    }
    if(searchQuery){
      whereClause.full_name = { [Op.like]: `%${searchQuery}%` };
    }
    const {count, rows: students} = await Student.findAndCountAll({
      where: whereClause,
      attributes: ["id", "full_name", "reg_no","roll_number","gender"],
      include:[
        {
          model: User,
          attributes: ["name", "phone"],
          required: false,
        },
        {
          model: Class,
          attributes: ["classname"],
          required: false,
        }
      ],
      limit: limit,
      offset: offset,
    });

    const totalPages = Math.ceil(count / limit);
    return res.status(200).json({
      success: true,
      totalcontent: count,
      totalPages,
      currentPage: page,
      data:students,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching students:", error);
    console.error("Error fetching students:", error);
    return res.status(500).json({
      error: "Failed to fetch students",
    });
  }
};
const getStudentsWithUnassignedRoute = async (req, res) => { 
  try {
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";
    const class_id =req.query.class_id;
    const year = req.query.year;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const offset = (page - 1) * limit;
    let whereClause = {
       stop_id: null,
        route_id: null,
        alumni: false,
        trash: false,
        school_id,
      }
    if (class_id) {
      whereClause.class_id = class_id;
    }
    if (searchQuery) {
      whereClause[Op.or] = [
        { reg_no: { [Op.like]: `%${searchQuery}%` } },
        { full_name: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    const { count, rows: students } = await Student.findAndCountAll({
      offset,
      distinct: true,
      limit,
      where: whereClause,
      attributes: ["id", "full_name","roll_number", "reg_no", "image"],
      include: [
        {
          model: User,
          attributes: ["name", "phone"],
      },
      {
        model: Class,
        where: year ? {year:year}:{},
        attributes: ["id","classname","year"],
      }
      ],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      students,
    })
}
  catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching students:", error);
    console.error("Error fetching students:", error);
    return res.status(500).json({
      error: "Failed to fetch students",
    });
  }
};
const getStudentsWithRouteId = async (req, res) => {
  try {
    const school_id = req.user.school_id;
    const class_id = req.query.class_id;
    const route_id = req.query.route_id;
    const year = req.query.year;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const offset = (page - 1) * limit;
    // set route_id or pick_route_id is required
    const whereClause = {
        route_id: { [Op.ne]: null } || { pick_route_id: { [Op.ne]: null } },
        alumni: false,
        trash: false,
        school_id,
      }
    if (searchQuery) {
      whereClause[Op.or] = [
        { reg_no: { [Op.like]: `%${searchQuery}%` } },
        { full_name: { [Op.like]: `%${searchQuery}%` } },
      ];
    }
    if(class_id){
      whereClause.class_id = class_id;
    }
    if(route_id){
      whereClause.route_id = route_id;
    }
    const { count, rows: students } = await Student.findAndCountAll({
      where: whereClause,
      distinct: true,
      limit,
      offset,
      attributes: ["id", "full_name", "roll_number", "reg_no", "image"],
      include: [
        {
          model: User,
          attributes: ["name", "phone"],
      },
      {
        model: Class,
        where: year ? {year} : {},
        attributes: ["classname"],
      },
      {
        model: Routes,
        as: "routes",
        attributes: ["id","active","route_name","type",],
        
      },
       {
        model: Routes,
        as: "dropRoute",
        attributes: ["id","active","route_name","type",],
        
      }

      ],
    });
    const totalPages = Math.ceil(count / limit);
    res.status(200).json({
      totalcontent: count,
      totalPages,
      currentPage: page,
      students,
    })
} catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching students:", error);
    console.error("Error fetching students:", error);
    return res.status(500).json({
      error: "Failed to fetch students",
    });
  }
}
const getStopDetailsForDriver = async (req, res) => {
  try {
    const { stop_id } = req.params;
    const { route_id } = req.query;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const today= new Date().toISOString().split("T")[0];
    if (!stop_id || !route_id) {
      return res.status(400).json({
        message: "stop id  and route id are required"
      });
    }


    const driver = await User.findOne({
      where: {
        id:user_id,
        trash: false,
        role: "driver",
        school_id,
      },
    });

    if (!driver) {
      return res.status(403).json({
        message: "Driver profile not found",
      });
    }
    const singlestop = await Stop.findOne({
      where: {
        id: stop_id,
        trash: false,
      },
      attributes: ["id", "stop_name", "longitude", "latitude",],
      include: [
        {
          model: Routes,
          as: "routes",
          where: route_id ? { id: route_id } : undefined,
          attributes: ["id","route_name","type","active"],
          through: { attributes: ["priority"] },
        },
        {
          model:LiveLocation,
          required: false,
          attributes: ["latitude", "longitude", "route_id", "stop_id"],
          where: {
            route_id: route_id,
             createdAt: {
          [Op.gte]: today + " 00:00:00",
          [Op.lte]: today + " 23:59:59",
        }
          },
          include: [
           {
          model: StudentsStopStatus,
          required: false,
          attributes: ["id", "student_id", "status"],
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no"],
            },
          ],
        },
      ]
      },
        {
          model: Student,
          as: "students",
          attributes: ["id", "full_name", "reg_no"],
          required:false,
          where :{
            trash:false,
            alumni:false,
            [Op.or]: [
              { route_id: route_id },
              { drop_route_id: route_id },
            ],
          },
          include: [
            {
              model: User,
              attributes: ["name", "phone"],
              required: false,
            },
            {
              model: Class,
              attributes: ["classname"],
              required: false,
            }
          ]
        },
      ]
    });
    if (!singlestop) {
      return res.status(404).json({
        message: "stop not found"
      });
    }

    const selectedRoute = singlestop.routes?.[0];
    singlestop.setDataValue("priority", selectedRoute?.StopRoute?.priority ?? null);
    singlestop.setDataValue("route", selectedRoute || null);
    singlestop.setDataValue("routes", undefined);

    return res.status(200).json({
      message: "Stop details fetched successfully",
      data: singlestop,
    });

  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in fetching stop details:", error);
    console.log("Error in fetching stop details: ", error);
    return res.status(500).json({
      error: "Failed to fetch stop details"
    });
  }
}

//update route active 
const updateRouteActive = async (req, res) => {
  try {
    const { route_id } = req.body;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;

    if (!route_id) {
      return res.status(400).json({
        message: "Route id is required",
      });
    }

    const driver = await User.findOne({
      where: {id: user_id, trash: false, role: "driver", school_id },
    });

    if (!driver) {
      return res.status(403).json({
        message: "Driver profile not found",
      });
    }

    const existingActiveRoute = await Routes.findOne({
      where: {
        active: true,
        activated_by_driver_id: user_id,
        trash: false,
      },
    });

    if (existingActiveRoute) {
      return res.status(400).json({
        message: "You already have an active route. Deactivate it first.",
      });
    }

    const route = await Routes.findOne({
      where: { id: route_id, trash: false }, 
    });

    if (!route) {
      return res.status(403).json({
        message: "Route not assigned to you",
      });
    }
    route.active = true;
    route.activated_by_driver_id = driver.id;
    route.activated_at = new Date();
    await route.save();
    return res.status(200).json({
      message: "Route activated successfully",
    });

  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in activating the route:", error);
    console.log("Failed to activate the route:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};
//driver sets route as inactive 
const routeInactive = async (req, res) => {
  try {
    const { route_id } = req.body;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const driver = await User.findOne({
      where: { id:user_id, trash: false, role: "driver", school_id },
    });

    if (!driver) {
      return res.status(403).json({
        message: "Driver profile not found",
      });
    }

    const inactiveroute = await Routes.findOne({
      where: {
        id: route_id,
        activated_by_driver_id: user_id,
        active: true,
        trash: false,
      },
    });

    if (!inactiveroute) {
      return res.status(404).json({
        message: "No active routes found",
      });
    }

    inactiveroute.active = false;
    await inactiveroute.save();

    return res.status(200).json({
      message: "Route has been inactivated",
      route_id: inactiveroute.id,
    });

  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in inactivating the route:", error);
    console.log("Failed to inactivate the route: ", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};
const getStudentsByRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const route = await Routes.findOne({
      where: { id: route_id, school_id: school_id, trash: false },
      attributes: ["id",  "type","pickId","active"],
    });
    let whereClause={
      trash: false,
      school_id,
    };
    if (route.type === "DROP" ) {
      whereClause.drop_route_id = route_id;
    } else {
      whereClause.route_id = route_id;
    }
    if(searchQuery){
      whereClause.full_name = { [Op.like]: `%${searchQuery}%` };
    }
    const {count, rows: students} = await Student.findAndCountAll({
      where: whereClause,
      attributes: ["id", "full_name", "reg_no","roll_number","gender"],
      include:[
        {
          model: User,
          attributes: ["name", "phone"],
          required: false,
        },
        {
          model: Class,
          attributes: ["classname"],
          required: false,
        }
      ],
      limit: limit,
      offset: offset,
    });

     const totalPages = Math.ceil(count / limit);
    return res.status(200).json({
      success: true,
      totalcontent: count,
      totalPages,
      currentPage: page,
      students,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching students:", error);
    console.log("Error fetching students: ", error);
    return res.status(500).json({
      error: "Failed to fetch students",
    });
  }
};
const bulkchangeStopPrioritybyRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const { stops } = req.body || {};
    const school_id = req.user.school_id;

    if (!route_id || !Array.isArray(stops) || stops.length === 0) {
      return res.status(400).json({
        message: "route_id and a non-empty stops array are required",
      });
    }

    const stopIds = stops.map((stop) => stop.stop_id);
    const hasInvalidPriority = stops.some(
      (stop) =>
        !stop.stop_id ||
        (stop.priority !== null &&
          (!Number.isInteger(Number(stop.priority)) || Number(stop.priority) < 0)),
    );

    if (hasInvalidPriority || new Set(stopIds).size !== stopIds.length) {
      return res.status(400).json({
        message: "Each stop must have a unique stop_id and a non-negative integer priority",
      });
    }

    const route = await Routes.findOne({
      where: { id: route_id, school_id, trash: false },
    });

    if (!route) {
      return res.status(404).json({ message: "Route not found" });
    }

    const stopRoutes = await StopRoute.findAll({
      where: { route_id, stop_id: stopIds },
    });

    if (stopRoutes.length !== stopIds.length) {
      return res.status(404).json({
        message: "One or more stops are not assigned to this route",
      });
    }

    const transaction = await StopRoute.sequelize.transaction();
    try {
      await Promise.all(
        stops.map((stop) =>
          StopRoute.update(
            { priority: stop.priority === null ? null : Number(stop.priority) },
            { where: { route_id, stop_id: stop.stop_id }, transaction },
          ),
        ),
      );
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }

    return res.status(200).json({
      message: "Stop priorities updated successfully",
      route_id: Number(route_id),
      updated_count: stops.length,
    });
  } catch (error) {
    logger.error(
      "role:", req.user.role,
      "userId:", req.user.user_id,
      "Error updating stop priorities:", error,
    );
    console.error("Error updating stop priorities:", error);
    return res.status(500).json({ error: "Failed to update stop priorities" });
  }
};

const updateStopandStudent = async (req, res) => {try {
  
  const user_id = req.user.user_id;
  const school_id = req.user.school_id;
  const {
    stop_id,
    route_id,
    latitude,
    longitude,
    student_ids,
    leave_student_ids = [],
  } = req.body;

  if (
    !stop_id || !latitude || !longitude ||
    !Array.isArray(student_ids) ||
    !Array.isArray(leave_student_ids)
  ) {
    return res.status(400).json({
      message: "stop_id, latitude, longitude and student_ids array are required (leave_student_ids must be an array if provided)",
    });
  }

  const driver = await User.findOne({
    where: {
      id: user_id,
      trash: false,
      role: "driver",
      school_id,
    },
  });

  if (!driver) {
    return res.status(403).json({
      message: "Driver profile not found",
    });
  }

  const stop = await Stop.findOne({
    where: {
      school_id,
      id: stop_id,
      trash: false,
    },
  });

  if (!stop) {
    return res.status(404).json({
      message: "Stop not found",
    });
  }
  const activeRoute = await Routes.findOne({
    where: {
      school_id,
      id: route_id,
      activated_by_driver_id: user_id,
      active: true,
      trash: false,
    },
  });

  if (!activeRoute) {
    return res.status(400).json({
      message: "No active route found",
    });
  }

  let successStatus;
  let failedStatus;

  if (activeRoute.type === "DROP") {
    successStatus = "dropped";
    failedStatus = "not_dropped";
  } else if (activeRoute.type === "PICKUP") {
    successStatus = "picked";
    failedStatus = "not_picked";
  } else {
    return res.status(400).json({
      message: `Invalid route type: ${activeRoute.type}`,
    });
  }

  const stopStudents = await Student.findAll({
    where: {
      stop_id: stop_id,
      trash: false,
      alumni: false,
    },
    attributes: ["id"],
  });

  if (!stopStudents.length) {
    return res.status(404).json({
      message: "No students found for this stop",
    });
  }
  const selectedStudentIds = new Set(
    student_ids.map((id) => String(id))
  );
  const leaveStudentIds = new Set(
    leave_student_ids.map((id) => String(id))
  );
  const existingLiveLocations = await LiveLocation.findOne({
    where: {
      route_id,
      stop_id,
      createdAt: {
        [Op.gte]: new Date(new Date().setHours(0, 0, 0, 0)),
        [Op.lte]: new Date(new Date().setHours(23, 59, 59, 999)),
      },
    },
  })
  if (existingLiveLocations) {
    return res.status(400).json({
      message: "Live location for this stop has already been recorded today",
    });
  }
  const liveLocation = await LiveLocation.create({
    user_id,
    latitude,
    longitude,
    route_id: activeRoute.id,
    stop_id,
  });

  const studentStatuses = stopStudents.map((student) => {
    const studentId = String(student.id);
    const isOnLeave = leaveStudentIds.has(studentId);
    const isSelected = selectedStudentIds.has(studentId);

    let status;
    if (isOnLeave) {
      status = "leave";
    } else if (isSelected) {
      status = successStatus;
    } else {
      status = failedStatus;
    }

    return {
      livelocation_id: liveLocation.id,
      student_id: student.id,
      status,
    };
  });

  await StudentsStopStatus.bulkCreate(studentStatuses);

  return res.status(200).json({
    message: `${stop.stop_name} updated successfully`,
    route_type: activeRoute.type,
    data: {
      liveLocation,
      students: studentStatuses,
    },
  });

} catch (error) {
  logger.error(
    "role:",req.user.role,
    "userId:",req.user.user_id,
    "Error in updating stop and student:",error
  );
  console.log(
    "Failed to update stop and student:",
    error
  );
  return res.status(500).json({
    error: "Internal server error",
  });
}
};
const editStudentsStopStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const status = req.body.status;
    const student_id = req.body.student_id;
    if (!id || !status || !student_id) {
      return res.status(400).json({
        message: "id, status, and student_id are required",
      });
    }
    const StudentStatus = await StudentsStopStatus.findOne({
      where: { id, student_id },
      include: [
        {
          model: LiveLocation,
          // as: "livelocation",
          attributes: ["id"],
          include: [
            {
              model: Routes,
              required: true,
              where:{school_id},
              attributes: ["id", "route_name", "type"],
            },
          ],
        },
      ],
    });
  if (!StudentStatus) {
    return res.status(404).json({
      message: "Student status not found",
    });
  }
  await StudentStatus.update({
    status,
  });
  return res.status(200).json({
    message: "Student status updated successfully",
    data: StudentStatus,
  });
}
catch (error) {
  logger.error(
    "role:",req.user.role,
    "userId:",req.user.user_id,
    "Error in updating student status:",error
  );
  console.log(
    "Failed to update student status:",error
  );
  return res.status(500).json({
    error: "Internal server error",
  });
}
};

const updateLiveLocation = async (req, res) => {
  try {
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;
    const { latitude, longitude,route_id } = req.body;

    if (!latitude || !longitude || !route_id){
      return res.status(400).json({ message: "Fields are missing" });
    }
    const user = await User.findOne({
      where: {
        id:user_id,
        trash: false,
        role: "driver",
        school_id,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "Driver not found" });
    }
    const route = await Routes.findOne({
      where: {
        id: route_id,
        trash: false,
        driver_id: user_id,
        active: true,
      },
    });
    if (!route) {
      return res.status(404).json({
        message: "Route not found",
      });
    }
    const latestLocation = await LiveLocation.findOne({
      where: {
        route_id,
      },
      order: [["createdAt", "DESC"]],
    });
    if (latestLocation) {
      const now = Date.now();
      const createdAt = new Date(latestLocation.createdAt).getTime();

      const differenceInSeconds = (now - createdAt) / 1000;

      if (differenceInSeconds < 20) {
        const remainingSeconds = Math.ceil(20 - differenceInSeconds);

        return res.status(429).json({
          success: false,
          message: `Live location can be updated only once every 20 seconds`,
          remainingSeconds,
        });
      }
    }
    await LiveLocation.create(
      {
        user_id,
        latitude,
        longitude,
        route_id,
      },
    );
    return res.status(200).json({
      message: "Live location updated successfully",
      success: true,
      latitude,
      longitude,
      route_id,
     });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in updating live location:", error);
    console.error("Error updating live location:", error);
    res.status(500).json({ error: "Failed to update live location" });
  }
}
const getlatestLocationByRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const liveLocation = await LiveLocation.findOne({
      where: {
        route_id,
      },
      attributes: ["latitude", "longitude", "route_id", "stop_id"],
      order: [["createdAt", "DESC"]],
      limit: 1,
      include: [
        {
          model: Stop,
          attributes: ["id", "stop_name","latitude","longitude"],
          include: [
                {
                  model: StopRoute,
                  attributes: ["priority"],
                },
              ]
        },
        {
          model: Routes,
          where: { },
          attributes: ["id", "route_name","active"],
        },
      ]
    });
    if (!liveLocation) {
      return res.status(404).json({ message: "Live location not found" });
    }
    return res.status(200).json({
      message: "Live location fetched successfully",
      data: liveLocation,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in getting live location:", error);
    console.error("Error getting live location:", error);
    res.status(500).json({ error: "Failed to get live location" });
  }
}
const getTrackedDataWithDateByRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const school_id = req.user.school_id;
    const date = req.query.date || new Date().toISOString().split("T")[0];
    const route = await Routes.findOne({
      where: {
        id: route_id,
        school_id: school_id,
        trash: false,
      },
      attributes: ["id", "route_name","type","active"],
    })
    if (!route) {
      return res.status(404).json({ message: "Route not found" });
    }
 
    const trackedData = await LiveLocation.findAll({
      where: {
        route_id,
        stop_id:{[Op.ne]: null},
        createdAt: {
          [Op.gte]: date + " 00:00:00",
          [Op.lte]: date + " 23:59:59",
        }
      },
      attributes: ["latitude", "longitude", "route_id", "stop_id"],
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Stop,
          attributes: ["id", "stop_name","latitude","longitude"],
          include: [
            {
              model: StopRoute,
              attributes: ["priority"],
            },
          ]
        }, 
        {
          model: StudentsStopStatus,
          attributes: ["id", "student_id", "status"],
          include: [
            {
              model: Student,
              attributes: ["full_name", "id",],
              include: [
                {
                  model: Class,
                  attributes: ["id", "classname"],
                },
              ],
            },
          ]
        },
      ]}
    );
  
    return res.status(200).json({
      message: "Route fetched successfully",
      route,
      data: trackedData,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in getting route details:", error);
    console.error("Error getting route details:", error);
    res.status(500).json({ error: "Failed to get route details" });
  }
}
const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (value) => (Number(value) * Math.PI) / 180;
  const R = 6371; // Earth's radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const getTodayTransportationByStudentId = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const routeType = req.query.routeType || "PICKUP";
    const today = moment().format("YYYY-MM-DD");
    const date = req.query.date || today;
    const isToday = date === today;
    const student = await Student.findOne({
      where: {
        id,
        school_id: school_id,
        trash: false,
      },
      attributes: ["id", "full_name", "reg_no", "route_id", "stop_id"],
    });
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }
    let route_id = student.route_id;
    let route = await Routes.findOne({
      where: {
        id: route_id,
        school_id: school_id,
        trash: false,
      },
      attributes: ["id", "route_name", "type", "active"],
      include: [
        {
          model: Vehicle,
          as: "vehicle",
          attributes: ["id", "vehicle_number", "type", "model"],
        },
        {
          model: User,
          as: "driver",
          attributes: ["id", "name"],
        },
      ],
    });
    if (!route) {
      return res.status(404).json({ message: "Route not found" });
    }
    if (routeType === "DROP") {
       route = await Routes.findOne({
        where: {
          pickId: route_id,
          school_id: school_id,
          trash: false,
        },
        attributes: ["id", "route_name", "type", "active"],
        include: [
          {
            model: Vehicle,
            as: "vehicle",
            attributes: ["id", "vehicle_number", "type", "model"],
          },
          {
            model: User,
            as: "driver",
            attributes: ["id", "name"],
          },
        ],
      });
      if (!route) {
        return res.status(404).json({ message: "Drop route not found" });
      }
      route_id = route.id;
    }

    const stops = await Stop.findAll({
      where: {
        trash: false,
      },
      attributes: ["id", "stop_name", "latitude", "longitude"],
      include: [
        {
          model: StopRoute,
          where: { route_id },
          attributes: ["priority"],
        },
      ],
      order: [[StopRoute, "priority", "ASC"]],
    });
    if (!stops) {
      return res.status(404).json({ message: "Stops not found" });
    }
    const whereClause = {
      route_id,
      stop_id: { [Op.ne]: null },
      createdAt: {
        [Op.gte]: date + " 00:00:00",
        [Op.lte]: date + " 23:59:59",
      },
    };
    const trackedData = await LiveLocation.findAll({
      where: whereClause,
      attributes: ["latitude", "longitude", "route_id", "stop_id", "createdAt"],
      order: [["createdAt", "DESC"]],
      include: [
        {
          model: Stop,
          attributes: ["id", "stop_name", "latitude", "longitude"],
          include: [
            {
              model: StopRoute,
              where: { route_id },
              required: false,
              attributes: ["priority"],
            },
          ],
        },
        {
          model: StudentsStopStatus,
          where: {
            student_id: id,
          },
          required: false,
          attributes: ["id", "student_id", "status"],
        },
      ],
    });

    let lastLoaction = null;
    let nearestStop = null;

    lastLoaction = await LiveLocation.findOne({
      where: {
        route_id,
        createdAt: {
          [Op.gte]: date + " 00:00:00",
          [Op.lte]: date + " 23:59:59",
        },
      },
         include: [
        {
          model: Stop,
          required:false,
          attributes: ["id", "stop_name", "latitude", "longitude"],
       },
      ],
      order: [["createdAt", "DESC"]],
    });
    if (route.active === true && isToday ===true ) {

      if (
        lastLoaction &&
        lastLoaction.latitude != null &&
        lastLoaction.longitude != null
      ) {
        const collectedStopIds = new Set(
          trackedData.map((item) => Number(item.stop_id))
        );

        const remainingStops = stops.filter(
          (stop) =>
            !collectedStopIds.has(Number(stop.id)) &&
            stop.latitude != null &&
            stop.longitude != null
        );

        let minDistanceKm = Infinity;
        let closestStop = null;

        for (const stop of remainingStops) {
          const distanceKm = calculateDistanceKm(
            lastLoaction.latitude,
            lastLoaction.longitude,
            stop.latitude,
            stop.longitude
          );

          if (distanceKm < minDistanceKm) {
            minDistanceKm = distanceKm;
            closestStop = stop;
          }
        }

        if (closestStop) {
          const distanceMeters = Math.round(minDistanceKm * 1000);
          nearestStop = {
            id: closestStop.id,
            stop_name: closestStop.stop_name,
            latitude: closestStop.latitude,
            longitude: closestStop.longitude,
            priority:
              closestStop.StopRoutes?.[0]?.priority ??
              closestStop.StopRoute?.priority ??
              null,
            distance_km: Number(minDistanceKm.toFixed(2)),
            distance_meters: distanceMeters,
            distance:
              minDistanceKm < 1
                ? `${distanceMeters} m`
                : `${minDistanceKm.toFixed(2)} km`,
          };
        }
      }
    }

    return res.status(200).json({
      message: "Route fetched successfully",
      student,
      route,
      stops,
      data: trackedData,
      lastLoaction,
      nearestStop,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error in getting route details:", error);
    console.error("Error getting route details:", error);
    res.status(500).json({ error: "Failed to get route details" });
  }
}
const getRouteById = async (req, res) => {
  try {
    const RouteId = req.params.id;
    const school_id = req.user.school_id;
    const routeData = await Routes.findOne({
      where: { id: RouteId, school_id: school_id, trash: false },
      attributes: ["id", "route_name", "vehicle_id", "type","driver_id","active"],
      include: [
        {
          model: User,
          attributes: ["name"],
          as:"driver",
        },
        {
          model: Stop,
          as: "stops",
          attributes: ["id", "stop_name"],
          include: [
            {
              model: StopRoute,
              attributes: ["priority"],
            },
          ]
        }
      ],
    });
    if (!routeData) {
      return res.status(404).json({ message: "No students found" });
    }
    let students = [];
    if (routeData.type === "PICKUP") {
      students= await Student.findAll({
        where: {route_id: RouteId, school_id: school_id, trash: false },
        attributes: ["id", "full_name", "reg_no","roll_number"],
        include: [
          {
            model: User,
            attributes: ["id", "name","phone"],
          },
          {
            model:Class,
            attributes: ["id", "classname"],
          }
        ],
      });
    } else if (routeData.type === "DROP") {
      students = await Student.findAll({
        where: {drop_route_id: RouteId, school_id: school_id, trash: false },
         attributes: ["id", "full_name", "reg_no","roll_number"],
        include: [
          {
            model: User,
            attributes: ["id", "name","phone"],
          },
          {
            model:Class,
            attributes: ["id", "classname"],
          }
        ],
      });
    }
    return res
      .status(200)
      .json({ message: "Route fetched successfully", data: routeData ,students});
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching route:", error);
    console.log("Error has occured: ", error);
    return res.status(500).json({ error: "Failed to fetch route" });
  }
};

//update route
const updateRouteById = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const { start, stop, route_no, vehicle_id, driver_id, isLock, hasDropRoute } = req.body;
    const pickupRoute = await Routes.findOne({
      where: {
        id: id,
        school_id: school_id, trash: false,
      },
    });
    if (!pickupRoute) {
      return res.status(404).json({ message: "No route found" });
    }

    const pickupRouteName = route_no
      ? `${start}-${stop}-${route_no}`
      : `${start}-${stop}`;

    const dropRouteName = route_no
      ? `${stop}-${start}-${route_no}`
      : `${stop}-${start}`;

    await pickupRoute.update({
      route_name: pickupRouteName ?? pickupRoute.route_name,
      vehicle_id: vehicle_id ?? pickupRoute.vehicle_id,
      driver_id: driver_id ?? pickupRoute.driver_id,
      isLock: isLock ?? pickupRoute.isLock,
    });


    const dropRoute = await Routes.findOne({
      where: { pickId: pickupRoute.id, school_id: school_id, trash: false }
    });

    if (dropRoute) {
      await dropRoute.update({
        route_name: dropRouteName,
        vehicle_id: vehicle_id ?? dropRoute.vehicle_id,
        driver_id: driver_id ?? dropRoute.driver_id,
        isLock: isLock ?? dropRoute.isLock,
      });
    
    }
    let newDropRoute = null;
    if (hasDropRoute && !dropRoute) {
      newDropRoute = await Routes.create({
        school_id: school_id,
        route_name: dropRouteName,
        vehicle_id: vehicle_id ?? pickupRoute.vehicle_id,
        type: "DROP",
        pickId: pickupRoute.id,
        isLock: isLock ?? pickupRoute.isLock,
      });
    }

    return res.status(200).json({
      message: "Route updated successfully",
      data: { pickupRouteName, dropRouteName }
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error updating route:", error);
    console.error("Error updating route:", error);
    return res.status(500).json({
      error: "Failed to update route",
    });
  }
};

//delete route
const deleteRoute = async (req, res) => {
  try {
    const { id } = req.params;
    const school_id = req.user.school_id;
    const studentroute = await Routes.findOne({
      where: {
        id: id,
        school_id: school_id,
        trash: false,
      },
    });
    if (!studentroute) {
      return res.status(404).json({ message: "No route found" });
    }
    await studentroute.destroy();

    res.status(200).json({ message: "Route deleted successfully" });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error deleting route:", error);
    console.error("Error deleting route:", error);
    return res.status(500).json({
      error: "Failed to delete route",
    });
  }
};
const getLiveLocationHistoryWIthDateByRouteId = async (req, res) => {
  try {
    const route_id = req.params.id;
    const school_id = req.user.school_id;
    const today = moment().format("YYYY-MM-DD");
    const date = req.query.date || today;
    const isToday = date === today;

    const routeData = await Routes.findOne({
      where: {
        id: route_id,
        school_id: school_id,
        trash: false,
      },
      attributes: ["id", "route_name", "type", "active"],
      include: [
        {
          model: Vehicle,
          as: "vehicle",
          attributes: ["id", "vehicle_number", "type", "model"],
        },
        {
          model: User,
          as: "driver",
          attributes: ["id", "name", "phone"],
        },
        {
          model: Stop,
          as: "stops",
          where: { trash: false },
          required: false,
          attributes: ["id", "stop_name", "latitude", "longitude"],
          include: [
            {
              model: StopRoute,
              where: { route_id },
              required: false,
              attributes: ["priority"],
            },
          ],
        },
      ],
    });

    if (!routeData) {
      return res.status(404).json({ message: "Route not found" });
    }

    const whereClause = {
      route_id,
      stop_id: { [Op.ne]: null },
      createdAt: {
        [Op.gte]: date + " 00:00:00",
        [Op.lte]: date + " 23:59:59",
      },
    };
    const liveLocationHistory = await LiveLocation.findAll({
      where: whereClause,
      include: [
        {
          model: StudentsStopStatus,
          required: false,
          include: [
            {
              model: Student,
              attributes: ["id", "full_name", "reg_no", "roll_number"],
              include: [
                {
                  model: Class,
                  attributes: ["id", "classname"],
                },
              ],
            },
          ],
        },
        {
          model: Stop,
          where: { trash: false },
          required: true,
          attributes: ["id", "stop_name"],
        },
      ],
    });

    const lastLoaction = await LiveLocation.findOne({
      where: {
        route_id,
        createdAt: {
          [Op.gte]: date + " 00:00:00",
          [Op.lte]: date + " 23:59:59",
        },
      },
      include: [
        {
          model: Stop,
          required: false,
          attributes: ["id", "stop_name", "latitude", "longitude"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    let nearestStop = null;
    if (isToday && routeData.active === true) {

      if (
        lastLoaction &&
        lastLoaction.latitude != null &&
        lastLoaction.longitude != null
      ) {
        const collectedStopIds = new Set(
          liveLocationHistory.map((item) => Number(item.stop_id))
        );

        const stops = routeData.stops || [];
        const remainingStops = stops.filter(
          (stop) =>
            !collectedStopIds.has(Number(stop.id)) &&
            stop.latitude != null &&
            stop.longitude != null
        );

        let minDistanceKm = Infinity;
        let closestStop = null;

        for (const stop of remainingStops) {
          const distanceKm = calculateDistanceKm(
            lastLoaction.latitude,
            lastLoaction.longitude,
            stop.latitude,
            stop.longitude
          );

          if (distanceKm < minDistanceKm) {
            minDistanceKm = distanceKm;
            closestStop = stop;
          }
        }

        if (closestStop) {
          const distanceMeters = Math.round(minDistanceKm * 1000);
          nearestStop = {
            id: closestStop.id,
            stop_name: closestStop.stop_name,
            latitude: closestStop.latitude,
            longitude: closestStop.longitude,
            priority:
              closestStop.StopRoutes?.[0]?.priority ??
              closestStop.StopRoute?.priority ??
              null,
            distance_km: Number(minDistanceKm.toFixed(2)),
            distance_meters: distanceMeters,
            distance:
              minDistanceKm < 1
                ? `${distanceMeters} m`
                : `${minDistanceKm.toFixed(2)} km`,
          };
        }
      }
    }

    const responsePayload = {
      message: "Live location history fetched successfully",
      routeData: routeData,
      data: liveLocationHistory,
      active: routeData.active,
      lastLoaction,
      nearestStop,
    };
    return res.status(200).json(responsePayload);
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching live location history:", error);
    console.error("Error fetching live location history:", error);
    return res.status(500).json({
      error: "Failed to fetch live location history",
    });
  }
}
const getLivelocationLastDataWIthRouteId = async (req, res) => {
  try {
    const {route_id } = req.params;
    const school_id = req.user.school_id;
    const route = await Routes.findOne({
      where:{
        id:route_id,
        school_id,
        trash:false,
      } 
    })
    if(!route){ return res.status(404).json({ message: "Route not found" });}
    if(route.active!=true){
      return res.status(404).json({ message: "Route is not active" }); 
    }
    const liveLocation = await LiveLocation.findOne({
      where: {
        route_id,
      },
      order: [["createdAt", "DESC"]],
    });
    return res.status(200).json({
      message: "Live location last data fetched successfully",
      data: liveLocation,
      route,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching live location last data:", error);
    console.error("Error fetching live location last data:", error);
    return res.status(500).json({
      error: "Failed to fetch live location last data",
    });
  }
}   
    

const getStopByIdAndRouteId = async (req, res) => {
  try {
    const { id,route_id } = req.params;
    const school_id = req.user.school_id;

    const studentStop = await Stop.findOne({
      where: {
        id,
        trash: false,
        school_id,
      },
      attributes: ["id", "stop_name", "longitude", "latitude"],
      include: [{
        model: Routes,
        as: "routes",
        attributes: ["id","type","route_name"],
        through: { attributes: ["priority"] ,
        where:{route_id:route_id}},
      },
      {
        model: Student,
        as: "students",
        attributes: ["id","full_name","reg_no","roll_number","image"],
        required:false,
        where:{
          trash:false,
          alumni:false,
          [Op.or]: {
              route_id: route_id,
              drop_route_id: route_id,
            },
        },
        include: [
          {
            model: Class,
            attributes: ["id","classname"],
          },
          {
            model: User,
            attributes: ["id","name","phone"],
          }
        ]
      }
      ]
    });

    if (!studentStop) {
      return res.status(404).json({
        message: "Stop not found",
      });
    }

    const stopRoute = studentStop.routes?.[0];
    studentStop.setDataValue("route_id", stopRoute?.id || null);
    studentStop.setDataValue("priority", stopRoute?.StopRoute?.priority ?? null);

    return res.status(200).json({
      message: "Stop fetched successfully",
      data: studentStop,
    });
  } catch (error) {
     logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching stop:", error);
    console.error("Error fetching stop:", error);
    return res.status(500).json({
      error: "Failed to fetch stop",
    });
  }
};

//updateStopById
const updateStopById = async (req, res) => {
  try {
    const { id } = req.params;
    const { stop_name, longitude, latitude } = req.body;
    const studentStop = await Stop.findOne({
      where: {
        id,
        trash: false,
      },
    });

    if (!studentStop) {
      return res.status(404).json({
        message: "Stop not found",
      });
    }
    await studentStop.update({
      stop_name: stop_name ?? studentStop.stop_name,
      longitude: longitude ?? studentStop.longitude,
      latitude: latitude ?? studentStop.latitude,
    });

    return res.status(200).json({
      message: "Stop updated successfully",
      data: studentStop,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error updating stop:", error);
    console.error("Error updating stop:", error);
    return res.status(500).json({
      error: "Failed to update stop",
    });
  }
};

//update stop for driver if the isLock in route is false
const updateStopForDriver = async (req, res) => {
  try {
    const { stopId } = req.params;
    const driverId = req.user.user_id;
    const school_id = req.user.school_id;

    const { stop_name, longitude, latitude } = req.body;
    const driverData = await User.findOne({
      where: {
        id: driverId,
        trash: false,
        role: "driver",
        school_id,
      },
    });

    if (!driverData) {
      return res.status(404).json({
        message: "Driver not found",
      });
    }

    const stopData = await Stop.findOne({
      where: {
        id: stopId,
        trash: false,
      },
      include: [
        {
          model: Routes,
          as: "routes",
          attributes: ["id", "isLock","route_name"],
          where: {driver_id: driverId, trash: false, school_id},
        },
      ],
    });

    if (!stopData) {
      return res.status(404).json({
        message: "Stop not found",
      });
    }
    if (stopData.route?.isLock === true) {
      return res.status(403).json({
        message: "This route is locked. You cannot edit stops.",
      });
    }
    const exisitingStop = await Stop.findOne({
      where: {
        id:{[Op.ne]:stopId},
        trash: false,
        school_id,
        stop_name:stop_name,
      },
    });
    if (exisitingStop) {
      return res.status(404).json({
        message: "Stop name is already taken . Please update the stop name .",
      });
    }
    await stopData.update({
      stop_name: stop_name ?? stopData.stop_name,
      longitude: longitude ?? stopData.longitude,
      latitude: latitude ?? stopData.latitude,
    });

    return res.status(200).json({
      message: "Stop updated successfully",
      stop: stopData,
    });

  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error updating stop for driver:", error);
    console.log("error in updating stop for driver", error);
    return res.status(500).json({
      error: "Failed to update stop for driver",
    });
  }
};

const deleteStopById = async (req, res) => {
  let transaction;
  try {
    const { id } = req.params;
    const user_id = req.user.user_id;
    const school_id = req.user.school_id;

    transaction = await schoolSequelize.transaction();
    const stop = await Stop.findOne({
      where: {
        id,
        trash: false,
        school_id,
        recorded_by: user_id,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!stop) {
      await transaction.rollback();

      return res.status(404).json({
        message: "Stop not found",
      });
    }

    await stop.update(
      {
        trash: true,
      },
      {
        transaction,
      }
    );

    await Student.update(
      {
        stop_id: null,
      },
      {
        where: {
          stop_id: stop.id,
          school_id,
        },
        transaction,
      }
    );
    await transaction.commit();

    return res.status(200).json({
      message: "Stop deleted successfully",
      stop,
    });
  } catch (error) {
   
    if (transaction) {
      try {
        await transaction.rollback();
      } catch (rollbackError) {
        console.error("Transaction rollback failed:", rollbackError);
      }
    }

    logger.error(
      "role:",
      req.user.role,
      "userId:",
      req.user.user_id,
      "Error deleting stop:",
      error
    );

    console.error("Error deleting stop:", error);

    return res.status(500).json({
      error: "Failed to delete stop",
      message: error.message,
    });
  }
};
const getStopsByRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";
  
    const route = await Routes.findOne({
      where: {
        id: route_id,
        trash: false,
        school_id,},
    });

    if (!route) {
      return res.status(404).json({
        message: "Route not found",
      });
    }
    let whereClause = { 
      trash: false ,
      school_id,
    };
    if (searchQuery) {
      whereClause[Op.or] = [{ stop_name: { [Op.like]: `%${searchQuery}%` } }];
    }

    const stops = await Stop.findAll({
      where: whereClause,
      attributes: ["id", "stop_name", "longitude", "latitude","charge"],
      include: {
        model:StopRoute,
        where:{
          route_id,
        },
        attributes: ["priority"],
      },
      order: [[StopRoute, "priority", "ASC"]],
    });

    return res.status(200).json({
      message: "Stops fetched successfully",
      data: stops,
    });
  } catch (error) {
    logger.error("role:", req.user.role,"userId:", req.user.user_id, "Error fetching stops:", error);
    console.error("Error fetching stops:", error);
    return res.status(500).json({
      error: "Failed to fetch stops",
    });
  }
};

const getUnAssignedStopsInPairRouteByRouteId = async (req, res) => {
  try {
    const { route_id } = req.params;
    const school_id = req.user.school_id;
    const searchQuery = req.query.q || "";

    if (!route_id) {
      return res.status(400).json({
        message: "Route ID is required",
      });
    }

    const route = await Routes.findOne({
      where: {
        id: route_id,
        trash: false,
        school_id,
      },
    });

    if (!route) {
      return res.status(404).json({
        message: "Route not found",
      });
    }

    let pairedRouteId = null;
    if (route.type === "DROP") {
      pairedRouteId = route.pickId;
    } else {
      const dropRoute = await Routes.findOne({
        where: { pickId: route.id, trash: false, school_id },
        attributes: ["id"],
      });
      pairedRouteId = dropRoute?.id || null;
    }

    if (!pairedRouteId) {
      return res.status(404).json({
        message: "No paired route found for this route",
      });
    }

    // Get stops already assigned to the current route
    const currentRouteStops = await StopRoute.findAll({
      where: { route_id },
      attributes: ["stop_id"],
    });
    const currentStopIds = currentRouteStops.map((sr) => sr.stop_id);

    // Get stops assigned to the paired route
    const pairedRouteStops = await StopRoute.findAll({
      where: { route_id: pairedRouteId },
      attributes: ["stop_id", "priority"],
    });
    const pairedStopIds = pairedRouteStops.map((sr) => sr.stop_id);

    // Filter stop IDs from paired route that are not in the current route
    const unassignedStopIds = pairedStopIds.filter(
      (stopId) => !currentStopIds.includes(stopId)
    );

    if (unassignedStopIds.length === 0) {
      return res.status(200).json({
        message: "No unassigned stops found in paired route",
        count: 0,
        paired_route_id: pairedRouteId,
        data: [],
      });
    }

    let stopWhereClause = {
      id: { [Op.in]: unassignedStopIds },
      trash: false,
      school_id,
    };

    if (searchQuery) {
      stopWhereClause[Op.or] = [
        { stop_name: { [Op.like]: `%${searchQuery}%` } },
      ];
    }

    const stops = await Stop.findAll({
      where: stopWhereClause,
      attributes: ["id", "stop_name", "latitude", "longitude"],
    });

    return res.status(200).json({
      message: "Unassigned stops from paired route fetched successfully",
      count: stops.length,
      paired_route_id: pairedRouteId,
      data: stops,
    });
  } catch (error) {
    logger.error(
      "role:",
      req.user?.role,
      "userId:",
      req.user?.user_id,
      "Error fetching unassigned stops in pair route:",
      error
    );
    console.error("Error fetching unassigned stops in pair route:", error);
    return res.status(500).json({
      error: "Failed to fetch unassigned stops in pair route",
    });
  }
};

const assignedStopIdsFromPairRoute = async (req, res) => {
  try {
    const route_id = req.params.route_id || req.body.route_id;
    const stops = Array.isArray(req.body) ? req.body : req.body.stops;

    if (!route_id || !Array.isArray(stops) || stops.length === 0) {
      return res.status(400).json({
        message: "route_id and a non-empty stops array are required",
      });
    }

    const stopIds = stops.map((item) => item.stop_id);

    // Check if any stop is already inserted into this route
    const alreadyInserted = await StopRoute.findAll({
      where: {
        route_id,
        stop_id: stopIds,
      },
    });

    if (alreadyInserted.length > 0) {
      const alreadyAddedIds = alreadyInserted.map((s) => s.stop_id);
      return res.status(400).json({
        message: "Some stops are already added to this route",
        already_added_stops: alreadyAddedIds,
      });
    }

    // Insert stops with priority
    const stopRoutes = stops.map((item) => ({
      route_id,
      stop_id: item.stop_id,
      priority: item.priority ?? null,
    }));

    await StopRoute.bulkCreate(stopRoutes);

    return res.status(200).json({
      message: "Stops assigned successfully",
      data: stopRoutes,
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error assigning stops:", error);
    console.error("Error assigning stops:", error);
    return res.status(500).json({
      error: "Failed to assign stops",
    });
  }
};

// Auto-inactivate routes that are currently active=true and updatedAt is >= 2 hours ago
const autoInactive = async (req, res) => {
  try {
    const twoHoursAgo = moment().subtract(2, "hours").toDate();

    const [updatedCount] = await Routes.update(
      { active: false },
      {
        where: {
          active: true,
          trash: false,
          activated_at: {
            [Op.lte]: twoHoursAgo,
          },
        },
      }
    );

    logger.info(
      `Auto-inactivated ${updatedCount} route(s) that were active for more than 2 hours.`
    );

    if (res && typeof res.status === "function") {
      return res.status(200).json({
        message: "Routes auto-inactivated successfully",
        updatedCount,
      });
    }

    return { updatedCount };
  } catch (error) {
    logger.error("Error in autoInactive routes:", error);
    console.error("Error in autoInactive routes:", error);
    if (res && typeof res.status === "function") {
      return res.status(500).json({
        error: "Failed to auto-inactivate routes",
      });
    }
  }
};

// Schedule autoInactive to run daily at 12:00 PM and 8:00 PM (Asia/Kolkata)
cron.schedule(
  "0 12,20 * * *",
  async () => {
    logger.info("Running scheduled autoInactive cron job (12:00 PM / 8:00 PM)...");
    await autoInactive();
  },
  {
    timezone: "Asia/Kolkata",
  }
);



// =============================================================================
// TRANSPORT LEAVE MANAGEMENT
// =============================================================================

const ACTIVE_TRANSPORT_LEAVE_WHERE = {
  trash: false,
  deletedAt: null,
};

const TRANSPORT_LEAVE_TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";

const toIntOrUndefined = (val) => {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  return Number.isInteger(n) ? n : undefined;
};

const isValidDateStr = (dateStr) =>
  typeof dateStr === "string" && moment(dateStr, "YYYY-MM-DD", true).isValid();

const getTodayDateStr = () =>
  momentTz().tz(TRANSPORT_LEAVE_TZ).format("YYYY-MM-DD");

const tripCoversRequested = (leaveTripType, requestedTripType) => {
  if (!requestedTripType || requestedTripType === "both") return true;
  return leaveTripType === "both" || leaveTripType === requestedTripType;
};

const safeSendTransportLeaveNotification = async (tokens, title, body, data) => {
  try {
    const validTokens = (tokens || []).filter(Boolean);
    if (validTokens.length === 0) return;
    await sendPushNotification(validTokens, title, body, data);
  } catch (err) {
    logger.error("Transport leave notification error:", err);
  }
};

const resolveStudentRouteForLeave = async (student, tripType, schoolId) => {
  let routeId = null;
  if (tripType === "pickup") {
    routeId = student.route_id || null;
  } else if (tripType === "dropoff") {
    routeId = student.drop_route_id || student.route_id || null;
  } else {
    routeId = student.route_id || student.drop_route_id || null;
  }

  if (!routeId) {
    return {
      error: "Student is not assigned to an active transport route for the selected trip type.",
      statusCode: 400,
    };
  }

  const route = await Routes.findOne({
    where: { id: routeId, school_id: schoolId, trash: false },
    attributes: ["id", "route_name", "driver_id", "type", "pickId"],
  });

  if (!route) {
    return {
      error: "Student's assigned transport route was not found or is inactive.",
      statusCode: 400,
    };
  }

  return { route };
};

const notifyDriversOnTransportLeaveCreate = async (leave, student, primaryRoute, schoolId) => {
  const driverUserIds = new Set();
  if (primaryRoute.driver_id) {
    driverUserIds.add(primaryRoute.driver_id);
  }
  if (
    (leave.trip_type === "both" || leave.trip_type === "dropoff") &&
    student.drop_route_id &&
    student.drop_route_id !== primaryRoute.id
  ) {
    const dropRoute = await Routes.findOne({
      where: { id: student.drop_route_id, school_id: schoolId, trash: false },
      attributes: ["id", "driver_id"],
    });
    if (dropRoute && dropRoute.driver_id) {
      driverUserIds.add(dropRoute.driver_id);
    }
  }
  if (driverUserIds.size === 0) return;

  const drivers = await User.findAll({
    where: { id: { [Op.in]: Array.from(driverUserIds) }, trash: false },
    attributes: ["id", "fcm_token"],
  });
  const tokens = drivers.map((d) => d.fcm_token).filter(Boolean);
  await safeSendTransportLeaveNotification(
    tokens,
    "New Transport Leave Request",
    `${student.full_name} has a transport leave request (${leave.trip_type}) for ${leave.leave_date}.`,
    {
      type: "transport_leave_created",
      leave_id: String(leave.id),
      student_id: String(student.id),
      route_id: String(primaryRoute.id),
      leave_date: String(leave.leave_date),
      trip_type: String(leave.trip_type),
      status: String(leave.status),
    }
  );
};

const notifyParentOnTransportLeaveStatus = async (leave, student, newStatus) => {
  if (!student || !student.guardian_id) return;
  const parentUser = await User.findOne({
    where: { id: student.guardian_id, trash: false },
    attributes: ["id", "fcm_token"],
  });
  if (!parentUser || !parentUser.fcm_token) return;

  const label =
    newStatus === "accepted"
      ? "Accepted"
      : newStatus === "rejected"
        ? "Rejected"
        : "Updated";

  await safeSendTransportLeaveNotification(
    [parentUser.fcm_token],
    `Transport Leave ${label}`,
    `Transport leave for ${student.full_name} on ${leave.leave_date} (${leave.trip_type}) has been ${newStatus}.${
      leave.staff_remarks ? ` Remarks: ${leave.staff_remarks}` : ""
    }`,
    {
      type: `transport_leave_${newStatus}`,
      leave_id: String(leave.id),
      student_id: String(student.id),
      leave_date: String(leave.leave_date),
      trip_type: String(leave.trip_type),
      status: String(newStatus),
    }
  );
};

const getStudentRouteForTrip = (student, tripType) => {
  if (!student) return null;
  if (tripType === "dropoff") {
    return student.dropRoute || student.routes || null;
  }
  return student.routes || student.dropRoute || null;
};

const isDriverAuthorizedForTransportLeave = (assignedRouteIds, leave, student) => {
  if (!student) return false;
  if (
    (leave.trip_type === "dropoff" || leave.trip_type === "both") &&
    student.drop_route_id &&
    assignedRouteIds.includes(student.drop_route_id)
  ) {
    return true;
  }
  if (
    (leave.trip_type === "pickup" || leave.trip_type === "both") &&
    student.route_id &&
    assignedRouteIds.includes(student.route_id)
  ) {
    return true;
  }
  // Fallback if student has only pickup route_id used for both trips
  if (
    leave.trip_type === "dropoff" &&
    !student.drop_route_id &&
    student.route_id &&
    assignedRouteIds.includes(student.route_id)
  ) {
    return true;
  }
  return false;
};

// -------------------- Parent Transport Leave Handlers --------------------

const createTransportLeave = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const student_id = toIntOrUndefined(req.body.student_id);
    const { leave_date, reason = null } = req.body;
    const trip_type = req.body.trip_type || "both";

    if (!isValidDateStr(leave_date)) {
      return res.status(400).json({
        success: false,
        message: "Invalid leave_date. Expected a valid YYYY-MM-DD date.",
      });
    }
    if (leave_date < getTodayDateStr()) {
      return res.status(400).json({
        success: false,
        message: "Leave date cannot be in the past.",
      });
    }

    const student = await Student.findOne({
      where: { id: student_id, school_id: schoolId, trash: false },
      attributes: ["id", "full_name", "guardian_id", "route_id", "drop_route_id", "one_way"],
    });

    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }
    if (student.guardian_id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only mark transport leave for your own children.",
      });
    }

    const resolved = await resolveStudentRouteForLeave(student, trip_type, schoolId);
    if (resolved.error) {
      return res.status(resolved.statusCode).json({ success: false, message: resolved.error });
    }
    const route = resolved.route;

    const existing = await TransportLeave.findOne({
      where: {
        student_id: student.id,
        leave_date,
        ...ACTIVE_TRANSPORT_LEAVE_WHERE,
      },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message:
          "An active transport leave request already exists for this student on the selected date.",
      });
    }

    let created;
    try {
      created = await TransportLeave.create({
        school_id: schoolId,
        student_id: student.id,
        leave_date,
        trip_type,
        reason: reason || null,
        status: "pending",
        created_by: userId,
        trash: false,
        deletedAt: null,
      });
    } catch (err) {
      if (err.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
          success: false,
          message:
            "An active transport leave request already exists for this student on the selected date.",
        });
      }
      throw err;
    }

    await notifyDriversOnTransportLeaveCreate(created, student, route, schoolId);

    return res.status(201).json({
      success: true,
      message: "Transport leave request created successfully.",
      data: {
        id: created.id,
        student_id: created.student_id,
        student_name: student.full_name,
        route_name: route.route_name,
        leave_date: created.leave_date,
        trip_type: created.trip_type,
        reason: created.reason,
        status: created.status,
        staff_remarks: created.staff_remarks,
        created_by: created.created_by,
        created_at: created.createdAt,
        reviewed_at: created.reviewedAt,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error creating transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getParentTransportLeaves = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const page = toIntOrUndefined(req.query.page) || 1;
    const limit = toIntOrUndefined(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const filterStudentId = toIntOrUndefined(req.query.student_id);
    const { from_date, to_date, status } = req.query;
    if(!filterStudentId){
      return res.status(400).json({ success: false, message: "student_id is required." });     
    }
    if (from_date && !isValidDateStr(from_date)) {
      return res.status(400).json({ success: false, message: "Invalid from_date." });
    }
    if (to_date && !isValidDateStr(to_date)) {
      return res.status(400).json({ success: false, message: "Invalid to_date." });
    }

    const children = await Student.findAll({
      where: { guardian_id: userId, school_id: schoolId, trash: false },
      attributes: ["id"],
    });
    const childIds = children.map((c) => c.id);

    if (filterStudentId && !childIds.includes(filterStudentId)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only view transport leaves for your own children.",
      });
    }

    if (childIds.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Transport leave history fetched successfully.",
        totalcontent: 0,
        totalPages:0,
        currentPage: page,     
        data: [],
      });
    }

    const where = {
      school_id: schoolId,
      student_id: filterStudentId ? filterStudentId : { [Op.in]: childIds },
      ...ACTIVE_TRANSPORT_LEAVE_WHERE,
    };
    if (status) where.status = status;
    if (from_date && to_date) {
      where.leave_date = { [Op.between]: [from_date, to_date] };
    } else if (from_date) {
      where.leave_date = { [Op.gte]: from_date };
    } else if (to_date) {
      where.leave_date = { [Op.lte]: to_date };
    }

    const { count, rows } = await TransportLeave.findAndCountAll({
      where,
      include: [
        {
          model: Student,
          as: "student",
          attributes: ["id", "full_name", "reg_no", "route_id", "drop_route_id"],
          include: [
            { model: Routes, as: "routes", attributes: ["id", "route_name", "type"], required: false },
            { model: Routes, as: "dropRoute", attributes: ["id", "route_name", "type"], required: false },
          ],
        },
      ],
      order: [
        ["leave_date", "DESC"],
        ["createdAt", "DESC"],
      ],
      limit,
      offset,
      distinct: true,
    });

    const data = rows.map((row) => {
      const route = getStudentRouteForTrip(row.student, row.trip_type);
      return {
        id: row.id,
        student_id: row.student_id,
        student_name: row.student ? row.student.full_name : null,
        leave_date: row.leave_date,
        route_name: route ? route.route_name : null,
        trip_type: row.trip_type,
        reason: row.reason,
        status: row.status,
        staff_remarks: row.staff_remarks,
        created_at: row.createdAt,
        reviewed_at: row.reviewedAt,
      };
    });

  const totalPages = Math.ceil(count / limit);
    return res.status(200).json({
      success: true,
      totalcontent: count,
      totalPages,
      currentPage: page,
      data,
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error listing parent transport leaves:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const updateParentTransportLeave = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);

    const leave = await TransportLeave.findOne({
      where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
      include: [
        {
          model: Student,
          as: "student",
          attributes: ["id", "full_name", "guardian_id", "route_id", "drop_route_id"],
          include: [
            { model: Routes, as: "routes", attributes: ["id", "route_name"], required: false },
            { model: Routes, as: "dropRoute", attributes: ["id", "route_name"], required: false },
          ],
        },
      ],
    });

    if (!leave) {
      return res.status(404).json({ success: false, message: "Transport leave request not found." });
    }
    if (!leave.student || leave.student.guardian_id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only edit transport leave requests for your own children.",
      });
    }
    if (leave.status === "accepted") {
      return res.status(400).json({
        success: false,
        message: "Transport leave has already been accepted. You cannot edit this request.",
      });
    }

    const nextDate = req.body.leave_date !== undefined ? req.body.leave_date : leave.leave_date;
    const nextTripType = req.body.trip_type !== undefined ? req.body.trip_type : leave.trip_type;
    const nextReason = req.body.reason !== undefined ? req.body.reason : leave.reason;

    if (req.body.leave_date !== undefined) {
      if (!isValidDateStr(nextDate)) {
        return res.status(400).json({ success: false, message: "Invalid leave_date." });
      }
      if (nextDate < getTodayDateStr()) {
        return res.status(400).json({ success: false, message: "Leave date cannot be in the past." });
      }
    }

    if (nextDate !== leave.leave_date) {
      const duplicate = await TransportLeave.findOne({
        where: {
          student_id: leave.student_id,
          leave_date: nextDate,
          id: { [Op.ne]: leave.id },
          ...ACTIVE_TRANSPORT_LEAVE_WHERE,
        },
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message:
            "An active transport leave request already exists for this student on the selected date.",
        });
      }
    }

    let resolvedRoute = getStudentRouteForTrip(leave.student, nextTripType);
    if (req.body.trip_type !== undefined && nextTripType !== leave.trip_type) {
      const resolved = await resolveStudentRouteForLeave(leave.student, nextTripType, schoolId);
      if (resolved.error) {
        return res.status(resolved.statusCode).json({ success: false, message: resolved.error });
      }
      resolvedRoute = resolved.route;
    }

    const updateFields = {
      leave_date: nextDate,
      trip_type: nextTripType,
      reason: nextReason,
      updatedAt: new Date(),
    };
    if (leave.status === "rejected") {
      updateFields.status = "pending";
      updateFields.reviewed_by = null;
      updateFields.reviewedAt = null;
    }

    try {
      await leave.update(updateFields);
    } catch (err) {
      if (err.name === "SequelizeUniqueConstraintError") {
        return res.status(409).json({
          success: false,
          message:
            "An active transport leave request already exists for this student on the selected date.",
        });
      }
      throw err;
    }

    return res.status(200).json({
      success: true,
      message: "Transport leave request updated successfully.",
      data: {
        id: leave.id,
        student_id: leave.student_id,
        student_name: leave.student.full_name,
        route_name: resolvedRoute ? resolvedRoute.route_name : null,
        leave_date: leave.leave_date,
        trip_type: leave.trip_type,
        reason: leave.reason,
        status: leave.status,
        staff_remarks: leave.staff_remarks,
        created_at: leave.createdAt,
        updated_at: leave.updatedAt,
        reviewed_at: leave.reviewedAt,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error updating parent transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const deleteParentTransportLeave = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);

    const leave = await TransportLeave.findOne({
      where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
      include: [{ model: Student, as: "student", attributes: ["id", "guardian_id"] }],
    });

    if (!leave) {
      return res.status(404).json({ success: false, message: "Transport leave request not found." });
    }
    if (!leave.student || leave.student.guardian_id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You can only delete transport leave requests for your own children.",
      });
    }
    if (leave.status === "accepted") {
      return res.status(400).json({
        success: false,
        message: "Accepted transport leave cannot be deleted.",
      });
    }

    await leave.update({ trash: true, deletedAt: new Date() });

    return res.status(200).json({
      success: true,
      message: "Transport leave request deleted successfully.",
      data: { id: leave.id, deleted: true },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error deleting parent transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// ---------------- Transport Staff (Driver) Leave Handlers ----------------

const getDriverTransportLeaves = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const page = toIntOrUndefined(req.query.page) || 1;
    const limit = toIntOrUndefined(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const filterRouteId = toIntOrUndefined(req.query.route_id);
    const filterStudentId = toIntOrUndefined(req.query.student_id);
    const { date, trip_type, status } = req.query;

    if (date && !isValidDateStr(date)) {
      return res.status(400).json({ success: false, message: "Invalid date." });
    }
    if(!filterRouteId){
      return res.status(400).json({ success: false, message: "route_id is required." });
    }
    const assignedRoutes = await Routes.findAll({
      where: { driver_id: userId, school_id: schoolId, trash: false },
      attributes: ["id", "route_name", "type", "pickId"],
    });
    const assignedRouteIds = assignedRoutes.map((r) => r.id);

    if (filterRouteId && !assignedRouteIds.includes(filterRouteId)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not assigned to the requested route.",
      });
    }

    if (assignedRouteIds.length === 0) {
      return res.status(200).json({
        success: true,
        message: "Transport leave requests fetched successfully.",
        pagination: { total: 0, page, limit, totalPages: 0 },
        data: [],
      });
    }

    const targetRouteIds = filterRouteId ? [filterRouteId] : assignedRouteIds;
    const routeStudents = await Student.findAll({
      where: {
        school_id: schoolId,
        trash: false,
        [Op.or]: [
          { route_id: { [Op.in]: targetRouteIds } },
          { drop_route_id: { [Op.in]: targetRouteIds } },
        ],
      },
      attributes: ["id"],
    });
    const routeStudentIds = routeStudents.map((s) => s.id);

    if (routeStudentIds.length === 0 || (filterStudentId && !routeStudentIds.includes(filterStudentId))) {
      return res.status(200).json({
        success: true,
        message: "Transport leave requests fetched successfully.",
        totalcontent: 0,
        totalPages:0,
        currentPage: page,
        data: [],
      });
    }

    const where = {
      school_id: schoolId,
      ...ACTIVE_TRANSPORT_LEAVE_WHERE,
      student_id: filterStudentId ? filterStudentId : { [Op.in]: routeStudentIds },
    };
    if (date) where.leave_date = date;
    if (trip_type) {
      const normalizedTripType = String(trip_type).trim().toLowerCase();
      if (normalizedTripType === "pickup") {
        where.trip_type = { [Op.in]: ["pickup", "both"] };
      } else if (normalizedTripType === "dropoff") {
        where.trip_type = { [Op.in]: ["dropoff", "both"] };
      } else if (normalizedTripType !== "both") {
        where.trip_type = normalizedTripType;
      }
    }
    if (status) where.status = status;

    const { count, rows } = await TransportLeave.findAndCountAll({
      where,
      include: [
        {
          model: Student,
          as: "student",
          attributes: ["id", "full_name", "reg_no", "class_id", "guardian_id", "route_id", "drop_route_id"],
          include: [
            { model: Class, attributes: ["id", "classname", "division"], required: false },
            { model: Routes, as: "routes", attributes: ["id", "route_name", "type"], required: false },
            { model: Routes, as: "dropRoute", attributes: ["id", "route_name", "type"], required: false },
            {
              model: User,
              attributes: ["id", "name", "phone"],
              required: false,
              include: [
                { model: Guardian, attributes: ["guardian_name", "guardian_contact"], required: false },
              ],
            },
          ],
        },
      ],
      order: [
        [
          Sequelize.literal(
            "CASE WHEN `TransportLeave`.`status` = 'pending' THEN 0 WHEN `TransportLeave`.`status` = 'accepted' THEN 1 ELSE 2 END"
          ),
          "ASC",
        ],
        ["leave_date", "ASC"],
        ["createdAt", "DESC"],
      ],
      limit,
      offset,
      distinct: true,
    });

    const data = rows.map((row) => {
      const student = row.student;
      const cls = student?.Class || null;
      const parentUser = student?.User || null;
      const guardianProfile = parentUser?.Guardian || null;
      const route = getStudentRouteForTrip(student, row.trip_type);

      return {
        id: row.id,
        student_id: row.student_id,
        student_name: student ? student.full_name : null,
        admission_number: student ? student.reg_no : null,
        class_name: cls ? cls.classname : null,
        division: cls ? cls.division : null,
        parent_contact: {
          name: guardianProfile?.guardian_name || parentUser?.name || null,
          phone: guardianProfile?.guardian_contact || parentUser?.phone || null,
        },
        route_id: route ? route.id : null,
        route_name: route ? route.route_name : null,
        leave_date: row.leave_date,
        trip_type: row.trip_type,
        reason: row.reason,
        status: row.status,
        staff_remarks: row.staff_remarks,
        created_at: row.createdAt,
        reviewed_at: row.reviewedAt,
      };
    });

    const totalPages = Math.ceil(count / limit);
    return res.status(200).json({
      success: true,
      totalcontent: count,
      totalPages,
      currentPage: page,
      data,
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error listing driver transport leaves:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
const getTransportLeaveByStopIdForDriver = async (req, res) => {
  try {
    const schoolId = req.user.school_id;
    const filterStopId = toIntOrUndefined(req.query.stop_id);
    const date = req.query.date || moment().format("YYYY-MM-DD");
    const {  trip_type, status } = req.query;

    if (date && !isValidDateStr(date)) {
      return res.status(400).json({ success: false, message: "Invalid date." });
    }
    if(!filterStopId && !trip_type){
      return res.status(400).json({ success: false, message: "stop_id & trip_type are required." });
    }
    const stopStudents = await Student.findAll({
      where: {
        school_id: schoolId,
        trash: false,
        stop_id:filterStopId,
      },
      attributes: ["id"],
    });
    const stopStudentIds = stopStudents.map((s) => s.id);

    if (stopStudentIds.length === 0 ) {
      return res.status(200).json({
        success: true,
        message: "Transport leave requests fetched successfully.",
        data: [],
      });
    }

    const where = {
      school_id: schoolId,
      ...ACTIVE_TRANSPORT_LEAVE_WHERE,
      student_id: { [Op.in]: stopStudentIds },
    };
    if (date) where.leave_date = date;
    if (trip_type) {
      const normalizedTripType = String(trip_type).trim().toLowerCase();
      if (normalizedTripType === "pickup") {
        where.trip_type = { [Op.in]: ["pickup", "both"] };
      } else if (normalizedTripType === "dropoff") {
        where.trip_type = { [Op.in]: ["dropoff", "both"] };
      } else if (normalizedTripType !== "both") {
        where.trip_type = normalizedTripType;
      }
    }
    if (status) where.status = status;

    const rows = await TransportLeave.findAll({
      where,
      include: [
        {
          model: Student,
          as: "student",
          attributes: ["id", "full_name", "reg_no", "class_id", "guardian_id", "route_id", "drop_route_id"],
        },
      ],
      order: [
        [
          Sequelize.literal(
            "CASE WHEN `TransportLeave`.`status` = 'pending' THEN 0 WHEN `TransportLeave`.`status` = 'accepted' THEN 1 ELSE 2 END"
          ),
          "ASC",
        ],
        ["leave_date", "ASC"],
        ["createdAt", "DESC"],
      ],
      distinct: true,
    });

    const data = rows.map((row) => {
      const student = row.student;
      return {
        id: row.id,
        student_id: row.student_id,
        student_name: student ? student.full_name : null,
        admission_number: student ? student.reg_no : null,
        leave_date: row.leave_date,
        trip_type: row.trip_type,
        reason: row.reason,
        status: row.status,
        staff_remarks: row.staff_remarks,
        created_at: row.createdAt,
        reviewed_at: row.reviewedAt,
      };
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error listing driver transport leaves:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
const reviewDriverTransportLeave = async (req, res, targetStatus) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);
    const staffRemarks = req.body.staff_remarks;

    const assignedRoutes = await Routes.findAll({
      where: { driver_id: userId, school_id: schoolId, trash: false },
      attributes: ["id"],
    });
    const assignedRouteIds = assignedRoutes.map((r) => r.id);

    let outcome;
    try {
      outcome = await schoolSequelize.transaction(async (transaction) => {
        const leave = await TransportLeave.findOne({
          where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
          lock: transaction.LOCK ? transaction.LOCK.UPDATE : undefined,
          transaction,
        });

        if (!leave) {
          return { statusCode: 404, message: "Transport leave request not found." };
        }

        const student = await Student.findOne({
          where: { id: leave.student_id, school_id: schoolId, trash: false },
          attributes: ["id", "full_name", "guardian_id", "route_id", "drop_route_id"],
          transaction,
        });

        if (!isDriverAuthorizedForTransportLeave(assignedRouteIds, leave, student)) {
          return {
            statusCode: 403,
            message: "Forbidden: You are not assigned to this student's transport route.",
          };
        }

        if (leave.status !== "pending") {
          if (targetStatus === "accepted" && leave.status === "accepted") {
            return { statusCode: 409, message: "Transport leave request has already been accepted." };
          }
          return {
            statusCode: 400,
            message: `Only pending transport leave requests can be ${targetStatus}. Current status: ${leave.status}.`,
          };
        }

        await leave.update(
          {
            status: targetStatus,
            reviewed_by: userId,
            reviewedAt: new Date(),
            staff_remarks: staffRemarks !== undefined ? staffRemarks : leave.staff_remarks,
          },
          { transaction }
        );

        return { leave, student };
      });
    } catch (txError) {
      throw txError;
    }

    if (outcome.statusCode) {
      return res.status(outcome.statusCode).json({ success: false, message: outcome.message });
    }

    await notifyParentOnTransportLeaveStatus(outcome.leave, outcome.student, targetStatus);

    return res.status(200).json({
      success: true,
      message: `Transport leave request ${targetStatus} successfully.`,
      data: {
        id: outcome.leave.id,
        student_id: outcome.leave.student_id,
        leave_date: outcome.leave.leave_date,
        trip_type: outcome.leave.trip_type,
        reason: outcome.leave.reason,
        status: outcome.leave.status,
        reviewed_by: outcome.leave.reviewed_by,
        reviewed_at: outcome.leave.reviewedAt,
        staff_remarks: outcome.leave.staff_remarks,
        updated_at: outcome.leave.updatedAt,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, `Error reviewing transport leave (${targetStatus}):`, error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const acceptTransportLeave = (req, res) => reviewDriverTransportLeave(req, res, "accepted");
const rejectTransportLeave = (req, res) => reviewDriverTransportLeave(req, res, "rejected");

const checkStudentTransportLeave = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const studentId = toIntOrUndefined(req.params.studentId);
    const { date, trip_type = null } = req.query;

    if (!isValidDateStr(date)) {
      return res.status(400).json({ success: false, message: "Invalid date." });
    }

    const assignedRoutes = await Routes.findAll({
      where: { driver_id: userId, school_id: schoolId, trash: false },
      attributes: ["id"],
    });
    const assignedRouteIds = assignedRoutes.map((r) => r.id);

    const student = await Student.findOne({
      where: { id: studentId, school_id: schoolId, trash: false },
      attributes: ["id", "full_name", "route_id", "drop_route_id"],
    });
    if (!student) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }

    const studentOnAssignedRoute =
      (student.route_id && assignedRouteIds.includes(student.route_id)) ||
      (student.drop_route_id && assignedRouteIds.includes(student.drop_route_id));
    if (!studentOnAssignedRoute) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: This student is not assigned to any of your routes.",
      });
    }

    const leave = await TransportLeave.findOne({
      where: {
        school_id: schoolId,
        student_id: studentId,
        leave_date: date,
        status: { [Op.in]: ["pending", "accepted"] },
        ...ACTIVE_TRANSPORT_LEAVE_WHERE,
      },
      attributes: ["id", "student_id", "leave_date", "trip_type", "status", "reason"],
    });

    if (!leave || (trip_type && !tripCoversRequested(leave.trip_type, trip_type))) {
      return res.status(200).json({ success: true, has_leave: false, data: null });
    }

    return res.status(200).json({
      success: true,
      has_leave: true,
      data: {
        id: leave.id,
        student_id: leave.student_id,
        leave_date: leave.leave_date,
        trip_type: leave.trip_type,
        status: leave.status,
        applies_to_pickup: leave.trip_type === "pickup" || leave.trip_type === "both",
        applies_to_dropoff: leave.trip_type === "dropoff" || leave.trip_type === "both",
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error checking student transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getDailyRouteTransportLeaveSummary = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const schoolId = req.user.school_id;
    const date = req.query.date || moment().format("YYYY-MM-DD");
    const parsedRouteId = toIntOrUndefined(req.query.route_id);

    if (!isValidDateStr(date)) {
      return res.status(400).json({ success: false, message: "Invalid date." });
    }

    const assignedRoutes = await Routes.findAll({
      where: { driver_id: userId, school_id: schoolId, trash: false },
      attributes: ["id", "route_name", "type", "pickId"],
    });
    const targetRoute = assignedRoutes.find((r) => r.id === parsedRouteId);
    if (!targetRoute) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not assigned to the requested route.",
      });
    }

    const studentWhere =
      targetRoute.type === "DROP"
        ? { school_id: schoolId, trash: false, status: "active", drop_route_id: parsedRouteId }
        : {
            school_id: schoolId,
            trash: false,
            status: "active",
            [Op.or]: [{ route_id: parsedRouteId }, { drop_route_id: parsedRouteId }],
          };

    const students = await Student.findAll({
      where: studentWhere,
      attributes: ["id", "route_id", "drop_route_id", "one_way"],
    });

    const uniqueStudentsMap = new Map();
    for (const s of students) uniqueStudentsMap.set(s.id, s);
    const uniqueStudents = Array.from(uniqueStudentsMap.values());
    const studentIds = uniqueStudents.map((s) => s.id);

    const leaves =
      studentIds.length > 0
        ? await TransportLeave.findAll({
            where: {
              school_id: schoolId,
              student_id: { [Op.in]: studentIds },
              leave_date: date,
              ...ACTIVE_TRANSPORT_LEAVE_WHERE,
            },
            attributes: ["id", "student_id", "trip_type", "status"],
          })
        : [];

    const leaveByStudentId = new Map();
    for (const l of leaves) leaveByStudentId.set(l.student_id, l);

    let acceptedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let expectedPickup = 0;
    let expectedDropoff = 0;
    let bothTripsStudents = 0;
    const acceptedBreakdown = { pickup: 0, dropoff: 0, both: 0 };

    for (const student of uniqueStudents) {
      const leave = leaveByStudentId.get(student.id);
      if (leave) {
        if (leave.status === "accepted") {
          acceptedCount += 1;
          if (acceptedBreakdown[leave.trip_type] !== undefined) {
            acceptedBreakdown[leave.trip_type] += 1;
          }
        } else if (leave.status === "pending") {
          pendingCount += 1;
        } else if (leave.status === "rejected") {
          rejectedCount += 1;
        }
      }

      let normalPickup = false;
      let normalDropoff = false;
      if (targetRoute.type === "DROP") {
        normalDropoff = student.drop_route_id === parsedRouteId;
      } else {
        normalPickup = student.route_id === parsedRouteId;
        normalDropoff =
          student.drop_route_id === parsedRouteId ||
          (!student.drop_route_id && student.route_id === parsedRouteId && !student.one_way);
      }

      const acceptedLeave = leave && leave.status === "accepted" ? leave : null;
      const excludedFromPickup =
        acceptedLeave && (acceptedLeave.trip_type === "pickup" || acceptedLeave.trip_type === "both");
      const excludedFromDropoff =
        acceptedLeave && (acceptedLeave.trip_type === "dropoff" || acceptedLeave.trip_type === "both");

      const willPickup = normalPickup && !excludedFromPickup;
      const willDropoff = normalDropoff && !excludedFromDropoff;

      if (willPickup) expectedPickup += 1;
      if (willDropoff) expectedDropoff += 1;
      if (willPickup && willDropoff) bothTripsStudents += 1;
    }

    return res.status(200).json({
      success: true,
      message: "Daily route transport leave summary fetched successfully.",
      data: {
        date,
        route_id: targetRoute.id,
        route_name: targetRoute.route_name,
        route_type: targetRoute.type,
        total_students: uniqueStudents.length,
        accepted_transport_leaves: acceptedCount,
        accepted_breakdown: acceptedBreakdown,
        pending_transport_leaves: pendingCount,
        rejected_transport_leaves: rejectedCount,
        expected_pickup_students: expectedPickup,
        expected_dropoff_students: expectedDropoff,
        both_trips_students: bothTripsStudents,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error getting daily route summary:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// --------------------- Admin Transport Leave Handlers ---------------------

const getAdminTransportLeaves = async (req, res) => {
  try {
    const schoolId = req.user.school_id;
    const page = toIntOrUndefined(req.query.page) || 1;
    const limit = toIntOrUndefined(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const filterStudentId = toIntOrUndefined(req.query.student_id);
    const filterRouteId = toIntOrUndefined(req.query.route_id);
    const { from_date, to_date, status, trip_type } = req.query;

    if (from_date && !isValidDateStr(from_date)) {
      return res.status(400).json({ success: false, message: "Invalid from_date." });
    }
    if (to_date && !isValidDateStr(to_date)) {
      return res.status(400).json({ success: false, message: "Invalid to_date." });
    }

    const where = { school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE };
    if (filterRouteId) {
      const routeStudents = await Student.findAll({
        where: {
          school_id: schoolId,
          trash: false,
          [Op.or]: [{ route_id: filterRouteId }, { drop_route_id: filterRouteId }],
        },
        attributes: ["id"],
      });
      const routeStudentIds = routeStudents.map((s) => s.id);
      if (routeStudentIds.length === 0 || (filterStudentId && !routeStudentIds.includes(filterStudentId))) {
        return res.status(200).json({
          success: true,
          message: "Transport leave requests fetched successfully.",
          pagination: { total: 0, page, limit, totalPages: 0 },
          data: [],
        });
      }
      where.student_id = filterStudentId ? filterStudentId : { [Op.in]: routeStudentIds };
    } else if (filterStudentId) {
      where.student_id = filterStudentId;
    }
    if (status) where.status = status;
    if (trip_type) where.trip_type = trip_type;
    if (from_date && to_date) {
      where.leave_date = { [Op.between]: [from_date, to_date] };
    } else if (from_date) {
      where.leave_date = { [Op.gte]: from_date };
    } else if (to_date) {
      where.leave_date = { [Op.lte]: to_date };
    }

    const { count, rows } = await TransportLeave.findAndCountAll({
      where,
      include: [
        {
          model: Student,
          as: "student",
          attributes: ["id", "full_name", "reg_no", "route_id", "drop_route_id"],
          include: [
            { model: Class, attributes: ["id", "classname", "division"], required: false },
            { model: Routes, as: "routes", attributes: ["id", "route_name", "type"], required: false },
            { model: Routes, as: "dropRoute", attributes: ["id", "route_name", "type"], required: false },
          ],
        },
        { model: User, as: "creator", attributes: ["id", "name", "phone", "role"] },
        { model: User, as: "reviewer", attributes: ["id", "name", "phone", "role"], required: false },
      ],
      order: [
        ["leave_date", "DESC"],
        ["createdAt", "DESC"],
      ],
      limit,
      offset,
      distinct: true,
    });

    const data = rows.map((row) => {
      const route = getStudentRouteForTrip(row.student, row.trip_type);
      return {
        id: row.id,
        student_id: row.student_id,
        student_name: row.student ? row.student.full_name : null,
        admission_number: row.student ? row.student.reg_no : null,
        class_name: row.student?.Class?.classname || null,
        division: row.student?.Class?.division || null,
        route_id: route ? route.id : null,
        route_name: route ? route.route_name : null,
        leave_date: row.leave_date,
        trip_type: row.trip_type,
        reason: row.reason,
        status: row.status,
        staff_remarks: row.staff_remarks,
        created_by: row.creator || null,
        reviewed_by: row.reviewer || null,
        created_at: row.createdAt,
        reviewed_at: row.reviewedAt,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Transport leave requests fetched successfully.",
      pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
      data,
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error listing admin transport leaves:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const getAdminTransportLeaveById = async (req, res) => {
  try {
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);

    const leave = await TransportLeave.findOne({
      where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
      include: [
        {
          model: Student,
          as: "student",
          attributes: ["id", "full_name", "reg_no", "roll_number", "route_id", "drop_route_id"],
          include: [
            { model: Class, attributes: ["id", "classname", "division"], required: false },
            { model: Routes, as: "routes", attributes: ["id", "route_name", "type", "driver_id", "vehicle_id"], required: false },
            { model: Routes, as: "dropRoute", attributes: ["id", "route_name", "type", "driver_id", "vehicle_id"], required: false },
            {
              model: User,
              attributes: ["id", "name", "phone", "email"],
              required: false,
              include: [
                {
                  model: Guardian,
                  attributes: ["guardian_name", "guardian_contact", "guardian_email", "guardian_relation"],
                  required: false,
                },
              ],
            },
          ],
        },
        { model: User, as: "creator", attributes: ["id", "name", "phone", "role"] },
        { model: User, as: "reviewer", attributes: ["id", "name", "phone", "role"], required: false },
      ],
    });

    if (!leave) {
      return res.status(404).json({ success: false, message: "Transport leave request not found." });
    }

    const parentUser = leave.student?.User || null;
    const guardianProfile = parentUser?.Guardian || null;
    const studentRoute = getStudentRouteForTrip(leave.student, leave.trip_type);

    return res.status(200).json({
      success: true,
      message: "Transport leave details fetched successfully.",
      data: {
        id: leave.id,
        student: leave.student
          ? {
              id: leave.student.id,
              full_name: leave.student.full_name,
              admission_number: leave.student.reg_no,
              roll_number: leave.student.roll_number,
              class_name: leave.student.Class?.classname || null,
              division: leave.student.Class?.division || null,
            }
          : null,
        parent: parentUser
          ? {
              user_id: parentUser.id,
              name: guardianProfile?.guardian_name || parentUser.name,
              phone: guardianProfile?.guardian_contact || parentUser.phone,
              email: guardianProfile?.guardian_email || parentUser.email,
              relation: guardianProfile?.guardian_relation || null,
            }
          : null,
        route: studentRoute
          ? {
              id: studentRoute.id,
              route_name: studentRoute.route_name,
              type: studentRoute.type,
              driver_id: studentRoute.driver_id,
              vehicle_id: studentRoute.vehicle_id,
            }
          : null,
        leave_date: leave.leave_date,
        trip_type: leave.trip_type,
        reason: leave.reason,
        status: leave.status,
        staff_remarks: leave.staff_remarks,
        created_by: leave.creator || null,
        created_at: leave.createdAt,
        reviewed_by: leave.reviewer || null,
        reviewed_at: leave.reviewedAt,
        updated_at: leave.updatedAt,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error fetching admin transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const updateAdminTransportLeave = async (req, res) => {
  try {
    const adminUserId = req.user.user_id;
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);
    const payload = req.body;

    let statusChangedTo = null;
    let studentForNotification = null;

    const outcome = await schoolSequelize.transaction(async (transaction) => {
      const leave = await TransportLeave.findOne({
        where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
        lock: transaction.LOCK ? transaction.LOCK.UPDATE : undefined,
        transaction,
      });

      if (!leave) {
        return { statusCode: 404, message: "Transport leave request not found." };
      }

      const nextStudentId =
        payload.student_id !== undefined ? toIntOrUndefined(payload.student_id) : leave.student_id;
      const nextDate = payload.leave_date !== undefined ? payload.leave_date : leave.leave_date;
      const nextTripType = payload.trip_type !== undefined ? payload.trip_type : leave.trip_type;

      if (payload.leave_date !== undefined && !isValidDateStr(nextDate)) {
        return { statusCode: 400, message: "Invalid leave_date." };
      }

      const student = await Student.findOne({
        where: { id: nextStudentId, school_id: schoolId, trash: false },
        attributes: ["id", "full_name", "guardian_id", "route_id", "drop_route_id"],
        transaction,
      });
      if (!student) {
        return { statusCode: 404, message: "Student not found." };
      }
      studentForNotification = student;

      const resolved = await resolveStudentRouteForLeave(student, nextTripType, schoolId);
      if (resolved.error) {
        return { statusCode: resolved.statusCode, message: resolved.error };
      }

      if (nextStudentId !== leave.student_id || nextDate !== leave.leave_date) {
        const duplicate = await TransportLeave.findOne({
          where: {
            student_id: nextStudentId,
            leave_date: nextDate,
            id: { [Op.ne]: leave.id },
            ...ACTIVE_TRANSPORT_LEAVE_WHERE,
          },
          transaction,
        });
        if (duplicate) {
          return {
            statusCode: 409,
            message:
              "An active transport leave request already exists for this student on the selected date.",
          };
        }
      }

      const updateFields = {
        student_id: nextStudentId,
        leave_date: nextDate,
        trip_type: nextTripType,
        reason: payload.reason !== undefined ? payload.reason : leave.reason,
        staff_remarks:
          payload.staff_remarks !== undefined ? payload.staff_remarks : leave.staff_remarks,
        updatedAt: new Date(),
      };

      if (payload.status !== undefined && payload.status !== leave.status) {
        updateFields.status = payload.status;
        updateFields.reviewed_by = adminUserId;
        updateFields.reviewedAt = new Date();
        statusChangedTo = payload.status;
      }

      try {
        await leave.update(updateFields, { transaction });
      } catch (err) {
        if (err.name === "SequelizeUniqueConstraintError") {
          return {
            statusCode: 409,
            message:
              "An active transport leave request already exists for this student on the selected date.",
          };
        }
        throw err;
      }

      return { leave };
    });

    if (outcome.statusCode) {
      return res.status(outcome.statusCode).json({ success: false, message: outcome.message });
    }

    if (statusChangedTo) {
      await notifyParentOnTransportLeaveStatus(outcome.leave, studentForNotification, statusChangedTo);
    }

    return res.status(200).json({
      success: true,
      message: "Transport leave request updated successfully.",
      data: {
        id: outcome.leave.id,
        student_id: outcome.leave.student_id,
        leave_date: outcome.leave.leave_date,
        trip_type: outcome.leave.trip_type,
        reason: outcome.leave.reason,
        status: outcome.leave.status,
        reviewed_by: outcome.leave.reviewed_by,
        reviewed_at: outcome.leave.reviewedAt,
        staff_remarks: outcome.leave.staff_remarks,
        updated_at: outcome.leave.updatedAt,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error updating admin transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const deleteAdminTransportLeave = async (req, res) => {
  try {
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);

    const leave = await TransportLeave.findOne({
      where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
    });
    if (!leave) {
      return res.status(404).json({ success: false, message: "Transport leave request not found." });
    }

    await leave.update({ trash: true, deletedAt: new Date() });

    return res.status(200).json({
      success: true,
      message: "Transport leave request deleted successfully.",
      data: { id: leave.id, deleted: true },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error deleting admin transport leave:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

const changeAdminTransportLeaveStatus = async (req, res) => {
  try {
    const adminUserId = req.user.user_id;
    const schoolId = req.user.school_id;
    const leaveId = toIntOrUndefined(req.params.id);
    const { status, staff_remarks } = req.body;

    const outcome = await schoolSequelize.transaction(async (transaction) => {
      const leave = await TransportLeave.findOne({
        where: { id: leaveId, school_id: schoolId, ...ACTIVE_TRANSPORT_LEAVE_WHERE },
        lock: transaction.LOCK ? transaction.LOCK.UPDATE : undefined,
        transaction,
      });

      if (!leave) {
        return { statusCode: 404, message: "Transport leave request not found." };
      }

      const student = await Student.findOne({
        where: { id: leave.student_id, school_id: schoolId, trash: false },
        attributes: ["id", "full_name", "guardian_id"],
        transaction,
      });

      await leave.update(
        {
          status,
          reviewed_by: adminUserId,
          reviewedAt: new Date(),
          staff_remarks: staff_remarks !== undefined ? staff_remarks : leave.staff_remarks,
        },
        { transaction }
      );

      return { leave, student };
    });

    if (outcome.statusCode) {
      return res.status(outcome.statusCode).json({ success: false, message: outcome.message });
    }

    await notifyParentOnTransportLeaveStatus(outcome.leave, outcome.student, status);

    return res.status(200).json({
      success: true,
      message: "Transport leave status updated successfully.",
      data: {
        id: outcome.leave.id,
        student_id: outcome.leave.student_id,
        leave_date: outcome.leave.leave_date,
        trip_type: outcome.leave.trip_type,
        reason: outcome.leave.reason,
        status: outcome.leave.status,
        reviewed_by: outcome.leave.reviewed_by,
        reviewed_at: outcome.leave.reviewedAt,
        staff_remarks: outcome.leave.staff_remarks,
        updated_at: outcome.leave.updatedAt,
      },
    });
  } catch (error) {
    logger.error("role:", req.user?.role, "userId:", req.user?.user_id, "Error changing admin transport leave status:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};

module.exports = {
  getDriverById,
  updateDriverById,
  updateOwnProfileForDriver,
  deleteDriverById,
  getDriverAssignedRoutesAdmin,
  DriverAssignedRoutes,

  createStopForDriver,
  assignStudentsToStop,

  getStudentsWithUnassignedStopsByRouteId,
  getStudentsWithUnassignedRoute,
  getStudentsWithRouteId,

  getStopsForDriverByRouteId,
  getStopDetailsForDriver,
  updateRouteActive,
  routeInactive,
  autoInactive,
  getStudentsByRouteId,
  deleteStudentFromStop,
  bulkchangeStopPrioritybyRouteId,
  
  updateStopandStudent,
  editStudentsStopStatus,
  updateLiveLocation,

  getlatestLocationByRouteId ,
  getTrackedDataWithDateByRouteId,
  getRouteById,
  updateRouteById,
  deleteRoute,
  getStopsByRouteId,
  getUnAssignedStopsInPairRouteByRouteId,
  assignedStopIdsFromPairRoute,
  getLiveLocationHistoryWIthDateByRouteId,

  getStopByIdAndRouteId, 
  updateStopById, 
  deleteStopById, 
  updateStopForDriver ,

  getTodayTransportationByStudentId,
  getLivelocationLastDataWIthRouteId,

  // Transport Leave Management
  createTransportLeave,
  getParentTransportLeaves,
  updateParentTransportLeave,
  deleteParentTransportLeave,

  getDriverTransportLeaves,
  getTransportLeaveByStopIdForDriver,
  acceptTransportLeave,
  rejectTransportLeave,
  checkStudentTransportLeave,
  getDailyRouteTransportLeaveSummary,

  getAdminTransportLeaves,
  getAdminTransportLeaveById,
  updateAdminTransportLeave,
  deleteAdminTransportLeave,
  changeAdminTransportLeaveStatus,
};


