"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { Readable, PassThrough } = require("node:stream");
const express = require("express");
const { Op } = require("sequelize");

// Prevent background cron timer in trackerController from keeping test process open
const cron = require("node-cron");
cron.schedule = () => ({ stop() {} });

// Stub push notifications before loading trackerController
const notificationHandler = require("../utils/notifcationHandler");
const notificationsSent = [];
notificationHandler.sendPushNotification = async (tokens, title, body, data) => {
  notificationsSent.push({ tokens, title, body, data });
};

// Load actual models, middlewares, and existing Acadobs role routers
const { schoolSequelize } = require("../config/connection");
const TransportLeave = require("../models/tracker/transport_leave");
const Student = require("../models/student");
const Routes = require("../models/tracker/routes");
const User = require("../models/user");
const guardianRoutes = require("../routes/guardianRoutes");
const driverRoutes = require("../routes/driverRoutes");
const schoolAdminRoutes = require("../routes/schoolAdminRoutes");
const verifyGuardian = require("../middlewares/guardianMiddleware");
const verifyDriver = require("../middlewares/driverMiddleware");
const verifyAdmin = require("../middlewares/adminMiddleware");

function createInMemoryState() {
  return {
    nextLeaveId: 1,
    users: [
      { id: 10, school_id: 1, name: "Parent One", phone: "9000000010", email: "p1@test.com", role: "guardian", fcm_token: "fcm_parent_10", trash: false },
      { id: 11, school_id: 1, name: "Parent Two", phone: "9000000011", email: "p2@test.com", role: "guardian", fcm_token: "fcm_parent_11", trash: false },
      { id: 20, school_id: 1, name: "Driver One", phone: "9000000020", email: "d1@test.com", role: "driver", fcm_token: "fcm_driver_20", trash: false },
      { id: 21, school_id: 1, name: "Driver Two", phone: "9000000021", email: "d2@test.com", role: "driver", fcm_token: "fcm_driver_21", trash: false },
      { id: 30, school_id: 1, name: "School Admin", phone: "9000000030", email: "a1@test.com", role: "admin", fcm_token: "fcm_admin_30", trash: false },
    ],
    guardians: [
      { id: 1, user_id: 10, guardian_name: "Parent One", guardian_contact: "9000000010", guardian_email: "p1@test.com", guardian_relation: "father", trash: false },
      { id: 2, user_id: 11, guardian_name: "Parent Two", guardian_contact: "9000000011", guardian_email: "p2@test.com", guardian_relation: "mother", trash: false },
    ],
    classes: [
      { id: 1, classname: "Grade 5", division: "A" },
      { id: 2, classname: "Grade 7", division: "B" },
    ],
    routes: [
      { id: 12, school_id: 1, route_name: "Route North", driver_id: 20, type: "PICKUP", pickId: null, vehicle_id: 1, trash: false },
      { id: 13, school_id: 1, route_name: "Route South", driver_id: 21, type: "PICKUP", pickId: null, vehicle_id: 2, trash: false },
    ],
    students: [
      { id: 516, school_id: 1, guardian_id: 10, full_name: "Ayaan Khan", reg_no: "ADM516", roll_number: 1, class_id: 1, route_id: 12, drop_route_id: null, one_way: false, status: "active", trash: false },
      { id: 517, school_id: 1, guardian_id: 10, full_name: "Zoya Khan", reg_no: "ADM517", roll_number: 2, class_id: 2, route_id: 12, drop_route_id: null, one_way: false, status: "active", trash: false },
      { id: 518, school_id: 1, guardian_id: 11, full_name: "Rohan Nair", reg_no: "ADM518", roll_number: 3, class_id: 1, route_id: 12, drop_route_id: null, one_way: false, status: "active", trash: false },
      { id: 519, school_id: 1, guardian_id: 11, full_name: "Meera Nair", reg_no: "ADM519", roll_number: 4, class_id: 1, route_id: 12, drop_route_id: null, one_way: true, status: "active", trash: false },
      { id: 520, school_id: 1, guardian_id: 11, full_name: "Kabir Das", reg_no: "ADM520", roll_number: 5, class_id: 2, route_id: 13, drop_route_id: null, one_way: false, status: "active", trash: false },
      { id: 521, school_id: 1, guardian_id: 10, full_name: "No Bus Child", reg_no: "ADM521", roll_number: 6, class_id: 1, route_id: null, drop_route_id: null, one_way: false, status: "active", trash: false },
    ],
    leaves: [],
  };
}

function matchesWhere(record, where) {
  if (!where) return true;
  for (const key of Object.keys(where)) {
    const cond = where[key];
    const val = record[key];
    if (cond === null) {
      if (val !== null && val !== undefined) return false;
    } else if (typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
      if (cond[Op.in] && !cond[Op.in].includes(val)) return false;
      if (cond[Op.ne] !== undefined && val === cond[Op.ne]) return false;
      if (cond[Op.gte] !== undefined && !(val >= cond[Op.gte])) return false;
      if (cond[Op.lte] !== undefined && !(val <= cond[Op.lte])) return false;
      if (cond[Op.between] && !(val >= cond[Op.between][0] && val <= cond[Op.between][1])) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  if (where[Op.or]) {
    if (!where[Op.or].some((sub) => matchesWhere(record, sub))) return false;
  }
  return true;
}

function bindInMemoryModels(state) {
  function hydrateLeave(row) {
    const student = state.students.find((s) => s.id === row.student_id) || null;
    let hydratedStudent = null;
    if (student) {
      const cls = state.classes.find((c) => c.id === student.class_id) || null;
      const parentUser = state.users.find((u) => u.id === student.guardian_id) || null;
      const guardian = parentUser
        ? state.guardians.find((g) => g.user_id === parentUser.id) || null
        : null;
      const pickupRoute = student.route_id
        ? state.routes.find((r) => r.id === student.route_id) || null
        : null;
      const dropRoute = student.drop_route_id
        ? state.routes.find((r) => r.id === student.drop_route_id) || null
        : null;
      hydratedStudent = {
        ...student,
        Class: cls,
        routes: pickupRoute,
        dropRoute,
        User: parentUser ? { ...parentUser, Guardian: guardian } : null,
      };
    }
    const creator = state.users.find((u) => u.id === row.created_by) || null;
    const reviewer = row.reviewed_by
      ? state.users.find((u) => u.id === row.reviewed_by) || null
      : null;

    const instance = {
      ...row,
      student: hydratedStudent,
      creator,
      reviewer,
      async update(fields) {
        const nextTrash = fields.trash !== undefined ? fields.trash : row.trash;
        const nextDeletedAt = fields.deletedAt !== undefined ? fields.deletedAt : row.deletedAt;
        const nextStudentId = fields.student_id !== undefined ? fields.student_id : row.student_id;
        const nextLeaveDate = fields.leave_date !== undefined ? fields.leave_date : row.leave_date;
        if (!nextTrash && nextDeletedAt === null) {
          const conflict = state.leaves.find(
            (l) =>
              l.id !== row.id &&
              l.student_id === nextStudentId &&
              l.leave_date === nextLeaveDate &&
              !l.trash &&
              l.deletedAt === null
          );
          if (conflict) {
            const err = new Error("Duplicate active transport leave");
            err.name = "SequelizeUniqueConstraintError";
            throw err;
          }
        }
        Object.assign(row, fields, { updatedAt: fields.updatedAt || new Date() });
        Object.assign(instance, row);
        return instance;
      },
    };
    return instance;
  }

  schoolSequelize.transaction = async (fn) => fn({ LOCK: { UPDATE: "UPDATE" } });

  TransportLeave.findOne = async ({ where }) => {
    const found = state.leaves.find((l) => matchesWhere(l, where));
    return found ? hydrateLeave(found) : null;
  };
  TransportLeave.findAll = async ({ where }) =>
    state.leaves.filter((l) => matchesWhere(l, where)).map(hydrateLeave);
  TransportLeave.findAndCountAll = async ({ where, limit = 10, offset = 0, order = [] }) => {
    const filtered = state.leaves.filter((l) => matchesWhere(l, where));
    const hasPendingOrder = order.some(
      (o) => Array.isArray(o) && o[0] && typeof o[0].val === "string" && o[0].val.includes("'pending'")
    );
    const sorted = [...filtered].sort((a, b) => {
      if (hasPendingOrder) {
        const rank = { pending: 0, accepted: 1, rejected: 2 };
        if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status];
        return a.leave_date.localeCompare(b.leave_date);
      }
      return b.leave_date.localeCompare(a.leave_date);
    });
    return { count: filtered.length, rows: sorted.slice(offset, offset + limit).map(hydrateLeave) };
  };
  TransportLeave.create = async (payload) => {
    const conflict = state.leaves.find(
      (l) =>
        l.student_id === payload.student_id &&
        l.leave_date === payload.leave_date &&
        !l.trash &&
        l.deletedAt === null
    );
    if (conflict) {
      const err = new Error("Duplicate active transport leave");
      err.name = "SequelizeUniqueConstraintError";
      throw err;
    }
    const now = new Date();
    const row = {
      id: state.nextLeaveId++,
      reviewed_by: null,
      reviewedAt: null,
      staff_remarks: null,
      trash: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      ...payload,
    };
    state.leaves.push(row);
    return hydrateLeave(row);
  };

  Student.findOne = async ({ where }) => state.students.find((s) => matchesWhere(s, where)) || null;
  Student.findAll = async ({ where }) => state.students.filter((s) => matchesWhere(s, where));
  Routes.findOne = async ({ where }) => state.routes.find((r) => matchesWhere(r, where)) || null;
  Routes.findAll = async ({ where }) => state.routes.filter((r) => matchesWhere(r, where));
  User.findOne = async ({ where }) => state.users.find((u) => matchesWhere(u, where)) || null;
  User.findAll = async ({ where }) => state.users.filter((u) => matchesWhere(u, where));
}

function createTestApp() {
  const app = express();
  app.use(express.json());
  const mockAuth = (req, res, next) => {
    const raw = req.headers["x-test-user"];
    if (!raw) return res.status(401).json({ message: "Unauthorized" });
    req.user = JSON.parse(raw);
    return next();
  };

  app.use("/api/s1/guardian", mockAuth, verifyGuardian, guardianRoutes);
  app.use("/api/s1/driver", mockAuth, verifyDriver, driverRoutes);
  app.use("/api/s1/schooladmin", mockAuth, verifyAdmin, schoolAdminRoutes);
  return app;
}

async function apiRequest(app, method, path, user, body) {
  return new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : "";
    const req = new Readable({
      read() {
        if (payload) this.push(payload);
        this.push(null);
      },
    });
    req.url = path;
    req.method = method;
    req.headers = {
      "content-type": "application/json",
      "content-length": String(Buffer.byteLength(payload)),
    };
    if (user) req.headers["x-test-user"] = JSON.stringify(user);
    req.socket = Object.assign(new PassThrough(), { remoteAddress: "127.0.0.1" });
    req.connection = req.socket;

    const chunks = [];
    const resHeaders = {};
    const res = {
      statusCode: 200,
      locals: {},
      setHeader(k, v) { resHeaders[k.toLowerCase()] = v; },
      getHeader(k) { return resHeaders[k.toLowerCase()]; },
      removeHeader(k) { delete resHeaders[k.toLowerCase()]; },
      writeHead(code, headers) {
        this.statusCode = code;
        if (headers) {
          for (const [k, v] of Object.entries(headers)) resHeaders[k.toLowerCase()] = v;
        }
        return this;
      },
      status(code) { this.statusCode = code; return this; },
      write(chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        return true;
      },
      end(chunk) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        const raw = Buffer.concat(chunks).toString("utf8");
        let parsed = raw;
        try { parsed = raw ? JSON.parse(raw) : null; } catch {}
        resolve({ status: this.statusCode, body: parsed });
      },
      json(obj) {
        this.setHeader("content-type", "application/json");
        return this.end(JSON.stringify(obj));
      },
      send(val) {
        if (typeof val === "object" && val !== null && !Buffer.isBuffer(val)) return this.json(val);
        return this.end(val);
      },
      on() { return this; },
      once() { return this; },
      emit() { return false; },
    };

    app.handle(req, res, (err) => {
      if (err) reject(err);
      else resolve({ status: 404, body: { message: "Not found" } });
    });
  });
}

const PARENT_1 = { user_id: 10, school_id: 1, role: "guardian" };
const PARENT_2 = { user_id: 11, school_id: 1, role: "guardian" };
const DRIVER_1 = { user_id: 20, school_id: 1, role: "driver" };
const DRIVER_2 = { user_id: 21, school_id: 1, role: "driver" };
const ADMIN_1 = { user_id: 30, school_id: 1, role: "admin" };

test("Transport Leave Management (trackerController + existing Acadobs routers)", async (t) => {
  const state = createInMemoryState();
  bindInMemoryModels(state);
  notificationsSent.length = 0;
  const app = createTestApp();

  await t.test("Authentication & RBAC enforcement across roles", async () => {
    assert.equal((await apiRequest(app, "GET", "/api/s1/guardian/transportLeaves", null)).status, 401);
    assert.equal((await apiRequest(app, "GET", "/api/s1/driver/transport-leaves", PARENT_1)).status, 403);
    assert.equal((await apiRequest(app, "GET", "/api/s1/guardian/transportLeaves", DRIVER_1)).status, 403);
    assert.equal((await apiRequest(app, "GET", "/api/s1/schooladmin/transport-leaves", DRIVER_1)).status, 403);
    assert.equal((await apiRequest(app, "GET", "/api/s1/guardian/transportLeaves", ADMIN_1)).status, 403);
  });

  await t.test("Parent: create leave, ignore spoofed route_id, reject past date & non-owned child", async () => {
    const pastRes = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 516,
      leave_date: "2020-01-01",
      trip_type: "both",
    });
    assert.equal(pastRes.status, 400);

    const otherChild = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 518,
      leave_date: "2099-12-09",
      trip_type: "both",
    });
    assert.equal(otherChild.status, 403);

    const noRoute = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 521,
      leave_date: "2099-12-09",
      trip_type: "both",
    });
    assert.equal(noRoute.status, 400);

    const created = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 516,
      leave_date: "2099-12-09",
      trip_type: "both",
      reason: "Going with parents",
      route_id: 999,
      parent_id: 999,
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.data.route_name, "Route North");
    assert.equal(state.leaves[0].route_id, undefined);
    assert.equal(created.body.data.status, "pending");
    assert.equal(created.body.data.created_by, 10);
    assert.equal(notificationsSent.length, 1);
    assert.deepEqual(notificationsSent[0].tokens, ["fcm_driver_20"]);

    const dup = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 516,
      leave_date: "2099-12-09",
      trip_type: "pickup",
    });
    assert.equal(dup.status, 409);
  });

  await t.test("Parent: multi-child history, edit pending, soft-delete & re-create on same date", async () => {
    const child2 = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 517,
      leave_date: "2099-12-09",
      trip_type: "pickup",
      reason: "Morning doctor visit",
    });
    assert.equal(child2.status, 201);

    const history = await apiRequest(app, "GET", "/api/s1/guardian/transportLeaves?page=1&limit=10", PARENT_1);
    assert.equal(history.status, 200);
    assert.equal(history.body.data.length, 2);

    assert.equal(
      (await apiRequest(app, "GET", "/api/s1/guardian/transportLeaves?student_id=518", PARENT_1)).status,
      403
    );

    const edited = await apiRequest(app, "PUT", `/api/s1/guardian/transportLeaves/${child2.body.data.id}`, PARENT_1, {
      trip_type: "dropoff",
      reason: "Afternoon pickup by parent",
    });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.data.trip_type, "dropoff");

    const del = await apiRequest(app, "DELETE", `/api/s1/guardian/transportLeaves/${child2.body.data.id}`, PARENT_1);
    assert.equal(del.status, 200);

    const recreated = await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_1, {
      student_id: 517,
      leave_date: "2099-12-09",
      trip_type: "pickup",
      reason: "Resubmitted morning leave",
    });
    assert.equal(recreated.status, 201);
  });

  await t.test("Driver: route authorization, pending-first list, accept/reject & parent lock", async () => {
    assert.equal(
      (await apiRequest(app, "GET", "/api/s1/driver/transport-leaves?route_id=12", DRIVER_2)).status,
      403
    );
    assert.equal(
      (await apiRequest(app, "PATCH", "/api/s1/driver/transport-leaves/1/accept", DRIVER_2, { staff_remarks: "No" })).status,
      403
    );

    const accepted = await apiRequest(app, "PATCH", "/api/s1/driver/transport-leaves/1/accept", DRIVER_1, {
      staff_remarks: "Leave accepted",
    });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.data.status, "accepted");
    assert.equal(accepted.body.data.reviewed_by, 20);

    const repeat = await apiRequest(app, "PATCH", "/api/s1/driver/transport-leaves/1/accept", DRIVER_1, {
      staff_remarks: "Again",
    });
    assert.equal(repeat.status, 409);

    const editAccepted = await apiRequest(app, "PUT", "/api/s1/guardian/transportLeaves/1", PARENT_1, {
      reason: "Changed mind",
    });
    assert.equal(editAccepted.status, 400);
    assert.equal(
      editAccepted.body.message,
      "Transport leave has already been accepted. You cannot edit this request."
    );

    const delAccepted = await apiRequest(app, "DELETE", "/api/s1/guardian/transportLeaves/1", PARENT_1);
    assert.equal(delAccepted.status, 400);
    assert.equal(delAccepted.body.message, "Accepted transport leave cannot be deleted.");

    const list = await apiRequest(app, "GET", "/api/s1/driver/transport-leaves?date=2099-12-09&route_id=12", DRIVER_1);
    assert.equal(list.status, 200);
    assert.equal(list.body.data[0].status, "pending");
    assert.equal(list.body.data[1].status, "accepted");

    const rejected = await apiRequest(app, "PATCH", "/api/s1/driver/transport-leaves/3/reject", DRIVER_1, {
      staff_remarks: "Please contact transport office",
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.data.status, "rejected");

    const editRejected = await apiRequest(app, "PUT", "/api/s1/guardian/transportLeaves/3", PARENT_1, {
      trip_type: "pickup",
      reason: "Updated after calling office",
    });
    assert.equal(editRejected.status, 200);
    assert.equal(editRejected.body.data.status, "pending");
  });

  await t.test("Driver: student check respects trip_type & daily summary math", async () => {
    assert.equal(
      (await apiRequest(app, "PATCH", "/api/s1/driver/transport-leaves/3/accept", DRIVER_1, { staff_remarks: "OK" })).status,
      200
    );
    assert.equal(
      (await apiRequest(app, "POST", "/api/s1/guardian/transportLeaves", PARENT_2, {
        student_id: 518,
        leave_date: "2099-12-09",
        trip_type: "dropoff",
        reason: "Pending dropoff leave",
      })).status,
      201
    );

    const checkPickup = await apiRequest(
      app,
      "GET",
      "/api/s1/driver/students/517/transport-leave?date=2099-12-09&trip_type=pickup",
      DRIVER_1
    );
    assert.equal(checkPickup.status, 200);
    assert.equal(checkPickup.body.has_leave, true);
    assert.equal(checkPickup.body.data.applies_to_pickup, true);
    assert.equal(checkPickup.body.data.applies_to_dropoff, false);

    const checkDropoff = await apiRequest(
      app,
      "GET",
      "/api/s1/driver/students/517/transport-leave?date=2099-12-09&trip_type=dropoff",
      DRIVER_1
    );
    assert.equal(checkDropoff.status, 200);
    assert.equal(checkDropoff.body.has_leave, false);
    assert.equal(checkDropoff.body.data, null);

    assert.equal(
      (await apiRequest(app, "GET", "/api/s1/driver/students/520/transport-leave?date=2099-12-09", DRIVER_1)).status,
      403
    );

    const summary = await apiRequest(
      app,
      "GET",
      "/api/s1/driver/transport-leaves/daily-summary?date=2099-12-09&route_id=12",
      DRIVER_1
    );
    assert.equal(summary.status, 200);
    assert.equal(summary.body.data.total_students, 4);
    assert.equal(summary.body.data.accepted_transport_leaves, 2);
    assert.equal(summary.body.data.pending_transport_leaves, 1);
    assert.equal(summary.body.data.rejected_transport_leaves, 0);
    assert.equal(summary.body.data.expected_pickup_students, 2);
    assert.equal(summary.body.data.expected_dropoff_students, 2);
    assert.equal(summary.body.data.both_trips_students, 1);
  });

  await t.test("School Admin: view all, detail, edit accepted, change status, soft-delete accepted", async () => {
    const all = await apiRequest(app, "GET", "/api/s1/schooladmin/transport-leaves", ADMIN_1);
    assert.equal(all.status, 200);
    assert.equal(all.body.data.length, 3);

    const detail = await apiRequest(app, "GET", "/api/s1/schooladmin/transport-leaves/1", ADMIN_1);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.student.id, 516);
    assert.equal(detail.body.data.parent.user_id, 10);
    assert.equal(detail.body.data.route.id, 12);

    const byRoute = await apiRequest(app, "GET", "/api/s1/schooladmin/transport-leaves?route_id=12", ADMIN_1);
    assert.equal(byRoute.status, 200);
    assert.equal(byRoute.body.data.length, 3);

    const byOtherRoute = await apiRequest(app, "GET", "/api/s1/schooladmin/transport-leaves?route_id=13", ADMIN_1);
    assert.equal(byOtherRoute.status, 200);
    assert.equal(byOtherRoute.body.data.length, 0);

    // Admin cannot switch leave to a student without an assigned transport route
    assert.equal(
      (await apiRequest(app, "PUT", "/api/s1/schooladmin/transport-leaves/1", ADMIN_1, { student_id: 521 })).status,
      400
    );

    const adminEdit = await apiRequest(app, "PUT", "/api/s1/schooladmin/transport-leaves/1", ADMIN_1, {
      trip_type: "dropoff",
      reason: "Adjusted by admin",
    });
    assert.equal(adminEdit.status, 200);
    assert.equal(adminEdit.body.data.trip_type, "dropoff");

    const prevNotif = notificationsSent.length;
    const statusRes = await apiRequest(app, "PATCH", "/api/s1/schooladmin/transport-leaves/1/status", ADMIN_1, {
      status: "rejected",
      staff_remarks: "Rejected by admin",
    });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.body.data.status, "rejected");
    assert.equal(notificationsSent.length, prevNotif + 1);

    const del = await apiRequest(app, "DELETE", "/api/s1/schooladmin/transport-leaves/3", ADMIN_1);
    assert.equal(del.status, 200);
    assert.equal((await apiRequest(app, "GET", "/api/s1/schooladmin/transport-leaves", ADMIN_1)).body.data.length, 2);
  });
});
