# Campus Transport Management System

A comprehensive real-time transportation management system for campus environments, featuring separate portals for drivers, students, and administrators with secure authentication and student management capabilities.

## Features

### 🚐 Driver Portal
- **Secure Login**: Driver-specific authentication with vehicle information
- **Real-time GPS Tracking**: Automatic location sharing during active trips
- **Trip Management**: Easy start/stop controls with direction selection
- **Capacity Status**: Toggle between "available" and "full" status
- **Auto-Logout**: Sessions expire after 5 hours for security
- **Van Request Notifications**: Receive student requests in real-time

### 🎓 Student Portal
- **Secure Authentication**: Login using Student ID and password
- **Forced Password Change**: First-time login requires password change
- **Live Tracking**: View all active drivers and their locations in real-time
- **Push Notifications**: Get instant alerts when drivers start trips
- **Van Requests**: Send pickup requests to all drivers and admin
- **Google Maps Integration**: View driver locations on interactive map
- **List & Map Views**: Toggle between different viewing modes

### 🔒 Admin Portal
- **System Monitoring**: View all active drivers and trips
- **Student Management**:
  - Add students individually with auto-generated passwords
  - Bulk import students via CSV format
  - Reset student passwords
  - Delete student accounts
  - View student login history
- **Driver Management**: Delete expired or inactive drivers
- **Van Request Management**: Monitor and respond to student requests
- **Activity Dashboard**: Real-time system statistics
- **Auto-Cleanup**: Remove expired driver sessions (5+ hours)
- **Secure Credentials**: Bcrypt password hashing for all users

## User Roles & Access

### 🚗 Driver Login
- **Requirements**: Name, Vehicle Number, Vehicle Type
- **Auto-assigned capacity**: Van (12), Coaster (22), Bus (64)
- **Session expires**: After 5 hours

### 👨‍🎓 Student Login
- **Requirements**: Student ID (username), Password
- **First Login**: Must change temporary password
- **Access**: View drivers, request vans, receive notifications

### 🛡️ Admin Login
- **Credentials**: 
  - Username: `iitdadadmin`
  - Password: `24A1ENB0069@123`
- **Security**: Password stored with bcrypt hashing
- **Access**: Full system management and monitoring

⚠️ **Important**: Admin password is securely hashed using bcrypt. DO NOT share credentials publicly!

## Admin Student Management

### Adding Students

**Option 1: Single Student**
1. Click "Add Student" in admin dashboard
2. Enter student name and ID
3. System generates temporary password
4. Share password with student securely

**Option 2: Bulk Upload (CSV)**
1. Click "Bulk Add (CSV)" in admin dashboard
2. Enter data in format: `Name, StudentID` (one per line)
   ```
   John Doe, 2024001234
   Jane Smith, 2024001235
   Bob Wilson, 2024001236
   ```
3. System generates passwords for all students
4. Download CSV file with all credentials
5. Share credentials securely with students

### Student First Login Process
1. Student logs in with Student ID and temporary password
2. System forces password change
3. Student creates new secure password (min 6 characters)
4. Student can now access the portal normally

### Password Management
- **Reset Password**: Admin can reset any student password
- **Temporary Passwords**: Auto-generated, alphanumeric, 8 characters
- **Password Requirements**: Minimum 6 characters
- **Secure Storage**: All passwords hashed with bcrypt

## Security Features

1. **Bcrypt Password Hashing**: All passwords securely hashed (cost factor 10)
2. **Separate Authentication**: Each role has dedicated login portal
3. **Session Management**: Secure session handling for all users
4. **Forced Password Change**: Students must change temp password on first login
5. **Role-based Access**: Drivers can't access student portal and vice versa
6. **Admin Authorization**: Required for system management operations
7. **Auto-Cleanup**: Expired sessions automatically removed
8. **Login Logging**: All authentications logged with timestamps

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Styling**: Tailwind CSS v4 + shadcn/ui components
- **Animations**: Motion (Framer Motion)
- **Maps**: Google Maps React API
- **Backend**: Supabase Edge Functions (Deno + Hono)
- **Database**: Supabase KV Store
- **Notifications**: Web Push API + Sonner toasts

## Setup Instructions

### 1. Environment Setup

The app is already connected to Supabase. No additional environment setup needed!

### 2. Google Maps Integration (Optional)

To enable live map tracking:

1. Get a Google Maps API key from [Google Cloud Console](https://console.cloud.google.com/)
2. Enable the **Maps JavaScript API** and **Places API**
3. Open `/src/app/components/StudentViewEnhanced.tsx`
4. Replace this line:
   ```typescript
   const GOOGLE_MAPS_API_KEY = 'YOUR_GOOGLE_MAPS_API_KEY_HERE';
   ```
   With:
   ```typescript
   const GOOGLE_MAPS_API_KEY = 'YOUR_ACTUAL_API_KEY';
   ```

If you don't add an API key, the app will use a fallback simple map visualization.

## Key Features Explained

### Auto-Deletion System
- Driver sessions automatically expire after 5 hours
- Expired drivers are removed when active drivers are queried
- Manual cleanup available in admin panel

### Push Notifications
- Browser notification permission requested on student login
- Notifications sent when drivers start trips
- Works even when app tab is in background (if permission granted)

### Van Request System
- Students can request vans with pickup location and message
- Requests broadcast to all drivers in real-time
- Admin receives all requests in dashboard
- Drivers get toast notifications for new requests

### Real-time Updates
- Students: Poll every 3 seconds for driver updates
- Drivers: Poll every 5 seconds for van requests
- Admin: Poll every 5 seconds for system data

## API Endpoints

### Authentication
- `POST /auth/driver/login` - Driver login
- `POST /auth/student/login` - Student login
- `POST /auth/admin/login` - Admin login

### Driver Operations
- `POST /driver/status` - Update online/offline status
- `POST /driver/set-location` - Set current location
- `POST /driver/trip` - Start/stop trip
- `POST /driver/location` - Update GPS coordinates
- `POST /driver/capacity` - Update capacity status

### Van Requests
- `POST /van-request/create` - Create new request
- `GET /van-requests` - Get all requests
- `GET /van-requests/pending` - Get pending requests
- `POST /van-request/update` - Update request status

### Admin Operations
- `GET /drivers/active` - Get active drivers (auto-cleanup)
- `GET /drivers/all` - Get all drivers
- `DELETE /driver/:id` - Delete specific driver
- `DELETE /drivers/clear-all` - Delete all drivers
- `POST /cleanup/expired-drivers` - Manual cleanup

## Browser Compatibility

- Chrome/Edge: ✅ Full support
- Firefox: ✅ Full support
- Safari: ✅ Full support (iOS 13+)
- Opera: ✅ Full support

**Note**: Push notifications require HTTPS in production and user permission.

## Mobile Optimization

The entire app is mobile-optimized with:
- Touch-friendly interfaces
- Responsive layouts
- Mobile-first design approach
- Optimized for both portrait and landscape

## Production Deployment

Before deploying to production:

1. ✅ Change admin credentials in server code
2. ✅ Add your Google Maps API key
3. ✅ Enable HTTPS for push notifications
4. ✅ Test on actual mobile devices
5. ✅ Set up proper error logging
6. ✅ Consider rate limiting for API endpoints

## Support & Troubleshooting

### GPS Not Working?
- Check browser location permissions
- Ensure HTTPS in production
- Try refreshing the page

### Notifications Not Showing?
- Grant notification permission when prompted
- Check browser notification settings
- Ensure you're not in incognito mode

### Driver Not Appearing?
- Check if session expired (5+ hours)
- Verify driver is online
- Refresh student view

## License

This project uses components from [shadcn/ui](https://ui.shadcn.com/) under MIT license.

---

**Built with ❤️ for Campus Transportation Management**