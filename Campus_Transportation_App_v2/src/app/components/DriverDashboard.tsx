import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Switch } from './ui/switch';
import { Label } from './ui/label';
import { Badge } from './ui/badge';
import {
  Car,
  MapPin,
  Navigation,
  Users,
  Power,
  ArrowRight,
  AlertCircle,
  Satellite,
  Bell,
  Clock,
  CheckCircle,
} from 'lucide-react';
import { toast } from 'sonner';

interface DriverData {
  id: string;
  name: string;
  carNumber: string;
  vehicleType: string;
  capacity: number;
  isOnline: boolean;
  currentLocation: string | null;
  tripStatus: 'idle' | 'active';
  tripDirection: string | null;
  isFull: boolean;
}

interface DriverDashboardProps {
  driverData: DriverData;
  onLogout: () => void;
  apiUrl: string;
  apiKey: string;
}

function detectLocationFromCoords(lat: number, lng: number): 'dorm' | 'campus' | null {
  const lngDeg = Math.floor(lng);
  const lngMin = Math.floor((lng - lngDeg) * 60);
  if (lngDeg !== 54 || lngMin !== 35) return null;
  const latDeg = Math.floor(lat);
  const latMin = Math.floor((lat - latDeg) * 60);
  if (latDeg === 24 && latMin === 24) return 'dorm';
  if (latDeg === 24 && latMin === 23) return 'campus';
  return null;
}

export function DriverDashboard({ driverData, onLogout, apiUrl, apiKey }: DriverDashboardProps) {
  const [isOnline, setIsOnline] = useState(driverData.isOnline);
  const [currentLocation, setCurrentLocation] = useState<string | null>(driverData.currentLocation);
  const [tripStatus, setTripStatus] = useState(driverData.tripStatus);
  const [tripDirection, setTripDirection] = useState<string | null>(driverData.tripDirection);
  const [isFull, setIsFull] = useState(driverData.isFull);
  const [isTracking, setIsTracking] = useState(false);
  const [vanRequests, setVanRequests] = useState<any[]>([]);
  const [waitRequests, setWaitRequests] = useState<any[]>([]);
  const [leavingNowSent, setLeavingNowSent] = useState(false);
  const [gpsDetectedLocation, setGpsDetectedLocation] = useState<string | null>(null);
  const [showManualOverride, setShowManualOverride] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const vanRequestsRef = useRef<any[]>([]);
  const waitRequestsRef = useRef<any[]>([]);
  const currentLocationRef = useRef<string | null>(driverData.currentLocation);

  vanRequestsRef.current = vanRequests;
  waitRequestsRef.current = waitRequests;
  currentLocationRef.current = currentLocation;

  // GPS functions defined first with useCallback so effects can depend on them
  const updateLocation = useCallback(async (latitude: number, longitude: number) => {
    const detected = detectLocationFromCoords(latitude, longitude);
    if (detected && detected !== currentLocationRef.current) {
      setGpsDetectedLocation(detected);
      setCurrentLocation(detected);
      currentLocationRef.current = detected;
      try {
        await fetch(`${apiUrl}/make-server-9ff07449/driver/set-location`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ driverId: driverData.id, currentLocation: detected }),
        });
        toast.success(`Location auto-detected: ${detected === 'dorm' ? 'Dorm' : 'Campus'}`);
      } catch {}
    }
    try {
      await fetch(`${apiUrl}/make-server-9ff07449/driver/location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ driverId: driverData.id, latitude, longitude }),
      });
    } catch (error) {
      console.error('Error updating GPS location:', error);
    }
  }, [apiUrl, apiKey, driverData.id]);

  const stopGPSTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setIsTracking(false);
    }
  }, []);

  const startGPSTracking = useCallback(() => {
    if (!navigator.geolocation) {
      toast.error('GPS not supported on this device');
      return;
    }
    setIsTracking(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { updateLocation(pos.coords.latitude, pos.coords.longitude); },
      (err) => {
        setIsTracking(false);
        if (err.code === err.PERMISSION_DENIED) toast.error('Location permission denied. Enable GPS in browser settings.');
        else if (err.code === err.POSITION_UNAVAILABLE) toast.error('Location unavailable. Check GPS settings.');
        else if (err.code === err.TIMEOUT) toast.error('Location request timed out.');
        else toast.error('Unable to get location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => { await updateLocation(pos.coords.latitude, pos.coords.longitude); },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) { toast.error('Location permission denied. GPS stopped.'); stopGPSTracking(); }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }, [updateLocation, stopGPSTracking]);

  const fetchVanRequests = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/make-server-9ff07449/van-requests/pending`, { headers: { Authorization: `Bearer ${apiKey}` } });
      if (res.ok) {
        const data = await res.json();
        const newReqs = data.requests || [];
        if (newReqs.length > vanRequestsRef.current.length) toast.info('New van request from student!');
        setVanRequests(newReqs);
      }
    } catch {}
  }, [apiUrl, apiKey]);

  const fetchWaitRequests = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/make-server-9ff07449/wait-requests/${driverData.id}`, { headers: { Authorization: `Bearer ${apiKey}` } });
      if (res.ok) {
        const data = await res.json();
        const newReqs = data.requests || [];
        if (newReqs.length > waitRequestsRef.current.length) toast.warning('⏳ A student is asking you to wait!');
        setWaitRequests(newReqs);
      }
    } catch {}
  }, [apiUrl, apiKey, driverData.id]);

  // Effects after all functions are defined
  useEffect(() => {
    startGPSTracking();
    return () => stopGPSTracking();
  }, [startGPSTracking, stopGPSTracking]);

  useEffect(() => {
    fetchVanRequests();
    fetchWaitRequests();
    const interval = setInterval(() => { fetchVanRequests(); fetchWaitRequests(); }, 5000);
    return () => clearInterval(interval);
  }, [fetchVanRequests, fetchWaitRequests]);

  const handleDismissWaitRequest = async (waitId: string) => {
    try {
      await fetch(`${apiUrl}/make-server-9ff07449/wait-request/dismiss`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ waitId }),
      });
      setWaitRequests(prev => prev.filter(r => r.id !== waitId));
      toast.success('Wait request dismissed');
    } catch {}
  };

  const handleLeavingNow = async () => {
    const url = `${apiUrl}/make-server-9ff07449/driver/leaving-now`;
    console.log('[LeavingNow] POST', url, 'driverId:', driverData.id);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ driverId: driverData.id }),
      });
      console.log('[LeavingNow] response status:', res.status);
      if (res.ok) {
        setLeavingNowSent(true);
        toast.success('🚐 Students have been notified that you are leaving now!');
        setTimeout(() => setLeavingNowSent(false), 30000);
      } else {
        const errText = await res.text();
        console.error('[LeavingNow] error response:', errText);
        toast.error(`Server error ${res.status}: ${errText}`);
      }
    } catch (err: any) {
      console.error('[LeavingNow] network error:', err);
      toast.error(`Network error: ${err?.message || 'Unknown'}`);
    }
  };

  const handleOnlineToggle = async (checked: boolean) => {
    if (!checked) {
      try {
        await fetch(`${apiUrl}/make-server-9ff07449/driver/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({ driverId: driverData.id, isOnline: false }),
        });
        stopGPSTracking();
        toast.success('You are now offline');
        onLogout();
      } catch { toast.error('Failed to go offline'); }
    } else {
      setIsOnline(checked);
    }
  };

  const handleSetLocationManual = async (location: 'dorm' | 'campus') => {
    try {
      const res = await fetch(`${apiUrl}/make-server-9ff07449/driver/set-location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ driverId: driverData.id, currentLocation: location }),
      });
      if (res.ok) { setCurrentLocation(location); setShowManualOverride(false); toast.success(`Location set to ${location}`); }
    } catch { toast.error('Failed to set location'); }
  };

  const handleStartTrip = async (direction: 'dorm-to-campus' | 'campus-to-dorm') => {
    if (!currentLocation) { toast.error('Please set your current location first'); return; }
    try {
      const res = await fetch(`${apiUrl}/make-server-9ff07449/driver/trip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ driverId: driverData.id, action: 'start', tripDirection: direction }),
      });
      if (res.ok) { setTripStatus('active'); setTripDirection(direction); toast.success(`Trip started: ${direction.replace('-', ' → ').toUpperCase()}`); }
    } catch { toast.error('Failed to start trip'); }
  };

  const handleStopTrip = async () => {
    try {
      const res = await fetch(`${apiUrl}/make-server-9ff07449/driver/trip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ driverId: driverData.id, action: 'stop' }),
      });
      if (res.ok) { setTripStatus('idle'); setTripDirection(null); toast.success('Trip stopped'); }
    } catch { toast.error('Failed to stop trip'); }
  };

  const handleCapacityToggle = async (full: boolean) => {
    try {
      const res = await fetch(`${apiUrl}/make-server-9ff07449/driver/capacity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ driverId: driverData.id, isFull: full }),
      });
      if (res.ok) { setIsFull(full); toast.success(full ? 'Vehicle marked as FULL' : 'Vehicle marked as AVAILABLE'); }
    } catch { toast.error('Failed to update capacity'); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white p-4 pb-20">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
              <Car className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-lg">{driverData.name}</h2>
              <p className="text-sm text-muted-foreground">{driverData.carNumber}</p>
            </div>
          </div>
          <Badge variant={isOnline ? 'default' : 'secondary'} className="text-xs">
            {isOnline ? 'Online' : 'Offline'}
          </Badge>
        </div>
        <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
          <Label htmlFor="online-toggle" className="flex items-center gap-2">
            <Power className="w-4 h-4" />
            Online Status
          </Label>
          <Switch id="online-toggle" checked={isOnline} onCheckedChange={handleOnlineToggle} />
        </div>
      </div>

      {/* Vehicle Info */}
      <Card className="mb-4">
        <CardHeader><CardTitle className="text-base">Vehicle Information</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Type:</span>
            <span className="font-medium capitalize">{driverData.vehicleType}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Capacity:</span>
            <span className="font-medium">{driverData.capacity} seats</span>
          </div>
        </CardContent>
      </Card>

      {/* Location Card */}
      <Card className="mb-4">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Satellite className="w-4 h-4 text-blue-600" />
            Location Detection
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {currentLocation ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                <span className="text-sm font-medium">Current Location:</span>
              </div>
              <Badge className="capitalize bg-blue-600">
                {currentLocation === 'dorm' ? '🏠 Dorm' : '🏫 Campus'}
              </Badge>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-sm text-orange-700 bg-orange-50 p-3 rounded-lg">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{isTracking ? 'GPS active — detecting your location...' : 'GPS tracking starting...'}</span>
            </div>
          )}
          {gpsDetectedLocation && (
            <p className="text-xs text-green-700 bg-green-50 p-2 rounded">
              ✓ Auto-detected via GPS · {isTracking ? '🟢 Live tracking' : '⚪ Inactive'}
            </p>
          )}
          <Button variant="ghost" size="sm" className="w-full text-xs text-muted-foreground" onClick={() => setShowManualOverride(!showManualOverride)}>
            {showManualOverride ? 'Hide' : 'GPS failed?'} Manual Override
          </Button>
          {showManualOverride && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground text-center">Use only if GPS auto-detection fails</p>
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => handleSetLocationManual('dorm')} variant={currentLocation === 'dorm' ? 'default' : 'outline'} size="sm">
                  <MapPin className="w-3 h-3 mr-1" /> Dorm
                </Button>
                <Button onClick={() => handleSetLocationManual('campus')} variant={currentLocation === 'campus' ? 'default' : 'outline'} size="sm">
                  <MapPin className="w-3 h-3 mr-1" /> Campus
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Trip Controls */}
      {tripStatus === 'idle' && (
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Navigation className="w-5 h-5" /> Start a Trip
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button onClick={() => handleStartTrip('dorm-to-campus')} className="w-full" size="lg">
              Dorm <ArrowRight className="w-4 h-4 mx-2" /> Campus
            </Button>
            <Button onClick={() => handleStartTrip('campus-to-dorm')} className="w-full" size="lg" variant="outline">
              Campus <ArrowRight className="w-4 h-4 mx-2" /> Dorm
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Active Trip */}
      {tripStatus === 'active' && (
        <Card className="mb-4 border-green-200 bg-green-50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-3 h-3 bg-green-600 rounded-full animate-pulse" />
              <span className="font-medium text-green-900">Trip Active</span>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Direction:</span>
                <span className="font-medium capitalize">{tripDirection?.replace('-', ' → ')}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">GPS Tracking:</span>
                <Badge variant="outline" className="text-green-700 border-green-700">{isTracking ? '● Live' : 'Inactive'}</Badge>
              </div>
              {currentLocation && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Location:</span>
                  <Badge className="capitalize">{currentLocation}</Badge>
                </div>
              )}
              <Button onClick={handleStopTrip} variant="destructive" className="w-full" size="lg">Stop Trip</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 🚐 Leaving Now Button */}
      <Card className="mb-4 border-orange-200">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="w-5 h-5 text-orange-600" /> Notify Students
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button
            onClick={handleLeavingNow}
            disabled={leavingNowSent}
            className={`w-full font-bold text-base py-6 ${leavingNowSent ? 'bg-gray-400 text-white' : 'bg-orange-500 hover:bg-orange-600 text-white'}`}
            size="lg"
          >
            {leavingNowSent ? (
              <span className="flex items-center gap-2"><CheckCircle className="w-5 h-5" /> Notification Sent!</span>
            ) : (
              <span className="flex items-center gap-2"><Bell className="w-5 h-5" /> 🚐 Leaving Now!</span>
            )}
          </Button>
          <p className="text-xs text-center text-muted-foreground mt-2">
            Tap to alert all students that your van is departing now
          </p>
        </CardContent>
      </Card>

      {/* ⏳ Wait Requests */}
      {waitRequests.length > 0 && (
        <Card className="mb-4 border-yellow-300 bg-yellow-50">
          <CardHeader>
            <CardTitle className="text-base text-yellow-900 flex items-center gap-2">
              <Clock className="w-5 h-5" /> ⏳ Students Asking to Wait ({waitRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {waitRequests.map((req) => (
              <div key={req.id} className="bg-white rounded-lg p-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-sm">{req.studentName}</p>
                  <p className="text-xs text-muted-foreground">Asking you to wait 1–2 min</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => handleDismissWaitRequest(req.id)}>Dismiss</Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Capacity Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Users className="w-5 h-5" /> Capacity Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{isFull ? 'Vehicle Full' : 'Seats Available'}</span>
              <Badge variant={isFull ? 'destructive' : 'default'}>{isFull ? 'FULL' : 'AVAILABLE'}</Badge>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => handleCapacityToggle(false)} variant={!isFull ? 'default' : 'outline'} className="flex-1">Available</Button>
              <Button onClick={() => handleCapacityToggle(true)} variant={isFull ? 'destructive' : 'outline'} className="flex-1">Full</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Van Requests */}
      {vanRequests.length > 0 && (
        <Card className="mt-4 border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-base text-orange-900">📬 Pending Van Requests ({vanRequests.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {vanRequests.map((req) => (
              <div key={req.id} className="bg-white rounded-lg p-3 text-sm">
                <p className="font-medium">{req.studentName}</p>
                <p className="text-muted-foreground">Pickup: {req.pickupLocation}</p>
                {req.message && <p className="text-xs mt-1 text-gray-600">{req.message}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
