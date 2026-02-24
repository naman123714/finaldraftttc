import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as bcrypt from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import * as kv from "./kv_store.tsx";

const app = new Hono();

const ADMIN_USERNAME = "iitdadadmin";

// Enable logger
app.use('*', logger(console.log));

// Enable CORS
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check
app.get("/make-server-9ff07449/health", (c) => {
  return c.json({ status: "ok" });
});

// ==================== ADMIN SETUP ====================

app.post("/make-server-9ff07449/admin/initialize", async (c) => {
  try {
    const existingAdmin = await kv.get("admin:credentials");
    if (existingAdmin) {
      return c.json({ error: "Admin already initialized" }, 400);
    }
    const passwordHash = await bcrypt.hash("24A1ENB0069@123");
    await kv.set("admin:credentials", {
      username: ADMIN_USERNAME,
      passwordHash,
      createdAt: new Date().toISOString()
    });
    return c.json({ success: true, message: "Admin initialized" });
  } catch (error) {
    return c.json({ error: "Failed to initialize admin" }, 500);
  }
});

// ==================== AUTHENTICATION ====================

// Admin login
app.post("/make-server-9ff07449/auth/admin/login", async (c) => {
  try {
    const body = await c.req.json();
    const { username, password } = body;

    if (!username || !password) {
      return c.json({ error: "Missing credentials" }, 400);
    }

    let adminCreds = await kv.get("admin:credentials");
    if (!adminCreds) {
      const passwordHash = await bcrypt.hash("24A1ENB0069@123");
      adminCreds = { username: ADMIN_USERNAME, passwordHash, createdAt: new Date().toISOString() };
      await kv.set("admin:credentials", adminCreds);
    }

    if (username !== adminCreds.username) {
      return c.json({ error: "Invalid credentials" }, 401);
    }

    const isValidPassword = await bcrypt.compare(password, adminCreds.passwordHash);
    if (!isValidPassword) {
      return c.json({ error: "Invalid credentials" }, 401);
    }

    const sessionId = `admin_session_${Date.now()}`;
    const adminData = { id: sessionId, username, role: "admin", loginTime: new Date().toISOString() };
    await kv.set(`admin:session:${sessionId}`, adminData);

    return c.json({ success: true, sessionId, admin: adminData });
  } catch (error) {
    return c.json({ error: `Failed to login: ${error.message}` }, 500);
  }
});

// Student login - name + studentId only, no password required
app.post("/make-server-9ff07449/auth/student/login", async (c) => {
  try {
    const body = await c.req.json();
    const { name, studentId } = body;

    if (!name || !studentId) {
      return c.json({ error: "Missing name or studentId" }, 400);
    }

    const trimmedName = name.trim();
    const trimmedId = studentId.trim();

    // Create or update student session - no password needed
    const sessionId = `student_session_${Date.now()}`;
    const sessionData = {
      id: sessionId,
      studentId: trimmedId,
      name: trimmedName,
      role: "student",
      loginTime: new Date().toISOString()
    };

    await kv.set(`student:session:${sessionId}`, sessionData);

    // Store/update student record so admin can see them
    await kv.set(`student:${trimmedId}`, {
      studentId: trimmedId,
      name: trimmedName,
      lastLogin: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    console.log(`Student logged in: ${trimmedId} (${trimmedName})`);
    return c.json({
      success: true,
      sessionId,
      student: {
        id: trimmedId,
        name: trimmedName,
        studentId: trimmedId,
      }
    });
  } catch (error) {
    return c.json({ error: `Failed to login: ${error.message}` }, 500);
  }
});

// ==================== STUDENT MANAGEMENT (ADMIN VIEW) ====================

// Get all students who have logged in
app.get("/make-server-9ff07449/admin/students", async (c) => {
  try {
    const allData = await kv.getByPrefix('student:');
    const students = [];
    for (const item of allData) {
      if (item.studentId && !JSON.stringify(item).includes('session')) {
        students.push({
          studentId: item.studentId,
          name: item.name,
          lastLogin: item.lastLogin,
        });
      }
    }
    return c.json({ success: true, students });
  } catch (error) {
    return c.json({ error: `Failed to retrieve students: ${error.message}` }, 500);
  }
});

// ==================== DRIVER MANAGEMENT ====================

app.post("/make-server-9ff07449/auth/driver/login", async (c) => {
  try {
    const body = await c.req.json();
    const { name, carNumber, vehicleType } = body;

    if (!name || !carNumber || !vehicleType) {
      return c.json({ error: "Missing required fields: name, carNumber, vehicleType" }, 400);
    }

    const capacityMap: Record<string, number> = { van: 12, coaster: 22, bus: 64 };
    const capacity = capacityMap[vehicleType.toLowerCase()];
    if (!capacity) {
      return c.json({ error: "Invalid vehicle type. Must be van, coaster, or bus" }, 400);
    }

    const driverId = `driver_${carNumber.replace(/\s+/g, '_')}`;
    const driverData = {
      id: driverId,
      name,
      carNumber,
      vehicleType,
      capacity,
      isOnline: true,
      currentLocation: null,
      tripStatus: "idle",
      tripDirection: null,
      isFull: false,
      latitude: null,
      longitude: null,
      loginTime: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString()
    };

    await kv.set(`driver:${driverId}`, driverData);
    return c.json({ success: true, driverId, driver: driverData });
  } catch (error) {
    return c.json({ error: `Failed to login driver: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/driver/status", async (c) => {
  try {
    const body = await c.req.json();
    const { driverId, isOnline } = body;

    if (!driverId || typeof isOnline !== 'boolean') {
      return c.json({ error: "Missing required fields: driverId, isOnline" }, 400);
    }

    const driverData = await kv.get(`driver:${driverId}`);
    if (!driverData) return c.json({ error: "Driver not found" }, 404);

    if (!isOnline) {
      await kv.del(`driver:${driverId}`);
      return c.json({ success: true, message: "Driver logged out" });
    }

    driverData.isOnline = isOnline;
    driverData.lastUpdated = new Date().toISOString();
    await kv.set(`driver:${driverId}`, driverData);
    return c.json({ success: true, driver: driverData });
  } catch (error) {
    return c.json({ error: `Failed to update status: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/driver/set-location", async (c) => {
  try {
    const body = await c.req.json();
    const { driverId, currentLocation } = body;

    if (!driverId || !currentLocation) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    if (!['dorm', 'campus'].includes(currentLocation.toLowerCase())) {
      return c.json({ error: "Location must be 'dorm' or 'campus'" }, 400);
    }

    const driverData = await kv.get(`driver:${driverId}`);
    if (!driverData) return c.json({ error: "Driver not found" }, 404);

    driverData.currentLocation = currentLocation.toLowerCase();
    driverData.lastUpdated = new Date().toISOString();
    await kv.set(`driver:${driverId}`, driverData);
    return c.json({ success: true, driver: driverData });
  } catch (error) {
    return c.json({ error: `Failed to set location: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/driver/trip", async (c) => {
  try {
    const body = await c.req.json();
    const { driverId, action, tripDirection } = body;

    if (!driverId || !action) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const driverData = await kv.get(`driver:${driverId}`);
    if (!driverData) return c.json({ error: "Driver not found" }, 404);

    if (action === 'start') {
      if (!tripDirection) return c.json({ error: "tripDirection required" }, 400);
      if (!['dorm-to-campus', 'campus-to-dorm'].includes(tripDirection)) {
        return c.json({ error: "Invalid trip direction" }, 400);
      }

      driverData.tripStatus = 'active';
      driverData.tripDirection = tripDirection;

      const notificationId = `trip_${driverId}_${Date.now()}`;
      await kv.set(`notification:${notificationId}`, {
        id: notificationId,
        type: 'trip_started',
        driverId,
        driverName: driverData.name,
        carNumber: driverData.carNumber,
        vehicleType: driverData.vehicleType,
        tripDirection,
        timestamp: new Date().toISOString(),
        read: false
      });
    } else if (action === 'stop') {
      driverData.tripStatus = 'idle';
      driverData.tripDirection = null;
      driverData.latitude = null;
      driverData.longitude = null;
    }

    driverData.lastUpdated = new Date().toISOString();
    await kv.set(`driver:${driverId}`, driverData);
    return c.json({ success: true, driver: driverData });
  } catch (error) {
    return c.json({ error: `Failed to manage trip: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/driver/location", async (c) => {
  try {
    const body = await c.req.json();
    const { driverId, latitude, longitude } = body;

    if (!driverId || latitude === undefined || longitude === undefined) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const driverData = await kv.get(`driver:${driverId}`);
    if (!driverData) return c.json({ error: "Driver not found" }, 404);

    driverData.latitude = latitude;
    driverData.longitude = longitude;
    driverData.lastUpdated = new Date().toISOString();
    await kv.set(`driver:${driverId}`, driverData);
    return c.json({ success: true, driver: driverData });
  } catch (error) {
    return c.json({ error: `Failed to update location: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/driver/capacity", async (c) => {
  try {
    const body = await c.req.json();
    const { driverId, isFull } = body;

    if (!driverId || typeof isFull !== 'boolean') {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const driverData = await kv.get(`driver:${driverId}`);
    if (!driverData) return c.json({ error: "Driver not found" }, 404);

    driverData.isFull = isFull;
    driverData.lastUpdated = new Date().toISOString();
    await kv.set(`driver:${driverId}`, driverData);
    return c.json({ success: true, driver: driverData });
  } catch (error) {
    return c.json({ error: `Failed to update capacity: ${error.message}` }, 500);
  }
});

app.get("/make-server-9ff07449/drivers/active", async (c) => {
  try {
    const allDrivers = await kv.getByPrefix('driver:');
    const now = new Date();
    const activeDrivers = [];

    for (const driver of allDrivers) {
      const expiresAt = new Date(driver.expiresAt);
      if (now > expiresAt) {
        await kv.del(`driver:${driver.id}`);
      } else if (driver.isOnline) {
        activeDrivers.push(driver);
      }
    }

    return c.json({ success: true, drivers: activeDrivers });
  } catch (error) {
    return c.json({ error: `Failed to retrieve drivers: ${error.message}` }, 500);
  }
});

app.get("/make-server-9ff07449/drivers/all", async (c) => {
  try {
    const allDrivers = await kv.getByPrefix('driver:');
    return c.json({ success: true, drivers: allDrivers });
  } catch (error) {
    return c.json({ error: `Failed to retrieve drivers: ${error.message}` }, 500);
  }
});

app.delete("/make-server-9ff07449/driver/:driverId", async (c) => {
  try {
    const driverId = c.req.param('driverId');
    await kv.del(`driver:${driverId}`);
    return c.json({ success: true, message: "Driver deleted" });
  } catch (error) {
    return c.json({ error: `Failed to delete driver: ${error.message}` }, 500);
  }
});

// ==================== VAN REQUESTS ====================

app.post("/make-server-9ff07449/van-request/create", async (c) => {
  try {
    const body = await c.req.json();
    const { studentId, studentName, pickupLocation, destination, message } = body;

    if (!studentId || !studentName || !pickupLocation) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const requestId = `request_${studentId}_${Date.now()}`;
    const requestData = {
      id: requestId,
      studentId,
      studentName,
      pickupLocation,
      destination: destination || 'Not specified',
      message: message || '',
      status: 'pending',
      timestamp: new Date().toISOString(),
      read: false
    };

    await kv.set(`vanrequest:${requestId}`, requestData);
    return c.json({ success: true, requestId, request: requestData });
  } catch (error) {
    return c.json({ error: `Failed to create request: ${error.message}` }, 500);
  }
});

app.get("/make-server-9ff07449/van-requests", async (c) => {
  try {
    const requests = await kv.getByPrefix('vanrequest:');
    return c.json({ success: true, requests });
  } catch (error) {
    return c.json({ error: `Failed to retrieve requests: ${error.message}` }, 500);
  }
});

app.get("/make-server-9ff07449/van-requests/pending", async (c) => {
  try {
    const allRequests = await kv.getByPrefix('vanrequest:');
    const pendingRequests = allRequests.filter((req: any) => req.status === 'pending');
    return c.json({ success: true, requests: pendingRequests });
  } catch (error) {
    return c.json({ error: `Failed to retrieve requests: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/van-request/update", async (c) => {
  try {
    const body = await c.req.json();
    const { requestId, status } = body;

    if (!requestId || !status) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const requestData = await kv.get(`vanrequest:${requestId}`);
    if (!requestData) return c.json({ error: "Request not found" }, 404);

    requestData.status = status;
    requestData.read = true;
    await kv.set(`vanrequest:${requestId}`, requestData);
    return c.json({ success: true, request: requestData });
  } catch (error) {
    return c.json({ error: `Failed to update request: ${error.message}` }, 500);
  }
});

// ==================== LEAVING NOW NOTIFICATION ====================

app.post("/make-server-9ff07449/driver/leaving-now", async (c) => {
  try {
    const body = await c.req.json();
    const { driverId } = body;

    if (!driverId) {
      return c.json({ error: "Missing driverId" }, 400);
    }

    const driverData = await kv.get(`driver:${driverId}`);
    if (!driverData) return c.json({ error: "Driver not found" }, 404);

    const notificationId = `leaving_${driverId}_${Date.now()}`;
    const notification = {
      id: notificationId,
      type: 'leaving_now',
      driverId,
      driverName: driverData.name,
      carNumber: driverData.carNumber,
      vehicleType: driverData.vehicleType,
      currentLocation: driverData.currentLocation,
      tripDirection: driverData.tripDirection,
      timestamp: new Date().toISOString(),
      read: false,
    };

    await kv.set(`notification:${notificationId}`, notification);

    driverData.leavingNow = true;
    driverData.leavingNowAt = new Date().toISOString();
    driverData.lastUpdated = new Date().toISOString();
    await kv.set(`driver:${driverId}`, driverData);

    return c.json({ success: true, notification });
  } catch (error) {
    return c.json({ error: `Failed to send leaving notification: ${error.message}` }, 500);
  }
});

// ==================== WAIT REQUESTS ====================

app.post("/make-server-9ff07449/wait-request/create", async (c) => {
  try {
    const body = await c.req.json();
    const { studentId, studentName, driverId } = body;

    if (!studentId || !studentName || !driverId) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    const waitId = `wait_${studentId}_${Date.now()}`;
    const waitData = {
      id: waitId,
      studentId,
      studentName,
      driverId,
      status: 'pending',
      timestamp: new Date().toISOString(),
    };

    await kv.set(`waitrequest:${waitId}`, waitData);
    return c.json({ success: true, waitId, waitRequest: waitData });
  } catch (error) {
    return c.json({ error: `Failed to create wait request: ${error.message}` }, 500);
  }
});

app.get("/make-server-9ff07449/wait-requests/:driverId", async (c) => {
  try {
    const driverId = c.req.param('driverId');
    const allRequests = await kv.getByPrefix('waitrequest:');
    const driverRequests = allRequests.filter(
      (r: any) => r.driverId === driverId && r.status === 'pending'
    );
    return c.json({ success: true, requests: driverRequests });
  } catch (error) {
    return c.json({ error: `Failed to retrieve wait requests: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/wait-request/dismiss", async (c) => {
  try {
    const body = await c.req.json();
    const { waitId } = body;
    if (!waitId) return c.json({ error: "Missing waitId" }, 400);

    const waitData = await kv.get(`waitrequest:${waitId}`);
    if (!waitData) return c.json({ error: "Wait request not found" }, 404);

    waitData.status = 'dismissed';
    await kv.set(`waitrequest:${waitId}`, waitData);
    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: `Failed to dismiss wait request: ${error.message}` }, 500);
  }
});

app.get("/make-server-9ff07449/notifications", async (c) => {
  try {
    const notifications = await kv.getByPrefix('notification:');
    const sorted = notifications.sort((a: any, b: any) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    return c.json({ success: true, notifications: sorted });
  } catch (error) {
    return c.json({ error: `Failed to retrieve notifications: ${error.message}` }, 500);
  }
});

app.post("/make-server-9ff07449/cleanup/expired-drivers", async (c) => {
  try {
    const allDrivers = await kv.getByPrefix('driver:');
    const now = new Date();
    let deletedCount = 0;
    for (const driver of allDrivers) {
      const expiresAt = new Date(driver.expiresAt);
      if (now > expiresAt) {
        await kv.del(`driver:${driver.id}`);
        deletedCount++;
      }
    }
    return c.json({ success: true, message: `Cleaned up ${deletedCount} expired drivers`, deletedCount });
  } catch (error) {
    return c.json({ error: `Failed to cleanup: ${error.message}` }, 500);
  }
});

Deno.serve(app.fetch);
