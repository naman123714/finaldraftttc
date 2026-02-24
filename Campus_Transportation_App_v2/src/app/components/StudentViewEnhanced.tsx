import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog';
import {
  Car,
  MapPin,
  Navigation,
  Users,
  RefreshCw,
  Map as MapIcon,
  List,
  BellRing,
  Send,
  Clock,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';

interface Driver {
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
  latitude: number | null;
  longitude: number | null;
  lastUpdated: string;
}

interface StudentData {
  id: string;
  name: string;
  studentId: string;
}

interface StudentViewEnhancedProps {
  apiUrl: string;
  apiKey: string;
  studentData: StudentData;
}

// Campus center coordinates (Abu Dhabi area based on prompt)
const CAMPUS_CENTER = { lat: 24.383333, lng: 54.583333 }; // 24°23'N 54°35'E
const DORM_CENTER   = { lat: 24.4,      lng: 54.583333 }; // 24°24'N 54°35'E

declare global {
  interface Window {
    initMap: () => void;
    google: any;
  }
}

export function StudentViewEnhanced({ apiUrl, apiKey, studentData }: StudentViewEnhancedProps) {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [lastNotifiedTrips, setLastNotifiedTrips] = useState<Set<string>>(new Set());
  const [lastNotifiedLeaving, setLastNotifiedLeaving] = useState<Set<string>>(new Set());
  const [leavingNowAlerts, setLeavingNowAlerts] = useState<any[]>([]);
  const [waitSentTo, setWaitSentTo] = useState<Set<string>>(new Set());
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
  const [requestForm, setRequestForm] = useState({
    pickupLocation: '',
    destination: '',
    message: '',
  });
  const [mapReady, setMapReady] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const googleMapRef = useRef<any>(null);
  const markersRef = useRef<Map<string, any>>(new Map());

  // Load Google Maps API
  useEffect(() => {
    if (window.google && window.google.maps) {
      setMapReady(true);
      return;
    }

    window.initMap = () => {
      setMapReady(true);
    };

    if (!document.getElementById('google-maps-script')) {
      const script = document.createElement('script');
      script.id = 'google-maps-script';
      script.src = 'https://maps.googleapis.com/maps/api/js?key=AIzaSyAOVYRIgupAurZup5y1PRh8Ismb1A3lLao&libraries=places&callback=initMap';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  }, []);

  // Initialize map when ready and tab is shown
  useEffect(() => {
    if (!mapReady || viewMode !== 'map' || !mapRef.current) return;

    if (!googleMapRef.current) {
      googleMapRef.current = new window.google.maps.Map(mapRef.current, {
        center: CAMPUS_CENTER,
        zoom: 15,
        mapTypeId: 'roadmap',
      });

      // Add static markers for campus and dorm
      new window.google.maps.Marker({
        position: CAMPUS_CENTER,
        map: googleMapRef.current,
        title: 'Campus',
        label: { text: '🏫', fontSize: '22px' },
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#4ade80',
          fillOpacity: 0.9,
          strokeColor: '#166534',
          strokeWeight: 2,
        },
      });

      new window.google.maps.Marker({
        position: DORM_CENTER,
        map: googleMapRef.current,
        title: 'Dorm',
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 12,
          fillColor: '#818cf8',
          fillOpacity: 0.9,
          strokeColor: '#3730a3',
          strokeWeight: 2,
        },
      });

      const campusInfo = new window.google.maps.InfoWindow({ content: '<b>Campus</b>' });
      const dormInfo   = new window.google.maps.InfoWindow({ content: '<b>Dorm</b>' });
      campusInfo.open(googleMapRef.current, new window.google.maps.Marker({ position: CAMPUS_CENTER, map: googleMapRef.current, visible: false }));
      dormInfo.open(googleMapRef.current,   new window.google.maps.Marker({ position: DORM_CENTER,   map: googleMapRef.current, visible: false }));
    } else {
      // Trigger resize so it fills the now-visible container
      setTimeout(() => {
        window.google.maps.event.trigger(googleMapRef.current, 'resize');
        googleMapRef.current.setCenter(CAMPUS_CENTER);
      }, 50);
    }
  }, [mapReady, viewMode]);

  // Update driver markers on the map
  const updateMapMarkers = useCallback(() => {
    if (!googleMapRef.current || !window.google) return;

    const driversWithGps = drivers.filter(d => d.latitude !== null && d.longitude !== null);
    const currentIds = new Set(driversWithGps.map(d => d.id));

    // Remove stale markers
    markersRef.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        marker.setMap(null);
        markersRef.current.delete(id);
      }
    });

    // Add/update markers
    driversWithGps.forEach(driver => {
      const position = { lat: driver.latitude!, lng: driver.longitude! };
      const label = driver.carNumber;
      const color = driver.tripStatus === 'active' ? '#2563eb' : '#64748b';

      if (markersRef.current.has(driver.id)) {
        const marker = markersRef.current.get(driver.id);
        marker.setPosition(position);
      } else {
        const marker = new window.google.maps.Marker({
          position,
          map: googleMapRef.current,
          title: `${driver.name} (${driver.carNumber}) - ${driver.vehicleType}`,
          label: {
            text: driver.vehicleType === 'bus' ? '🚌' : driver.vehicleType === 'coaster' ? '🚐' : '🚐',
            fontSize: '18px',
          },
          icon: {
            path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 6,
            fillColor: color,
            fillOpacity: 1,
            strokeColor: '#fff',
            strokeWeight: 1,
          },
        });

        const infoWindow = new window.google.maps.InfoWindow({
          content: `
            <div style="padding:6px;min-width:160px">
              <strong>${driver.name}</strong><br/>
              ${driver.carNumber} · ${driver.vehicleType}<br/>
              Status: <b>${driver.tripStatus === 'active' ? '🟢 On Trip' : '🔵 Idle'}</b><br/>
              ${driver.tripDirection ? `Direction: ${driver.tripDirection.replace('-', ' → ')}` : ''}
              ${driver.isFull ? '<br/><span style="color:red">⛔ FULL</span>' : ''}
            </div>
          `,
        });

        marker.addListener('click', () => {
          infoWindow.open(googleMapRef.current, marker);
        });

        markersRef.current.set(driver.id, marker);
      }
    });
  }, [drivers]);

  useEffect(() => {
    if (viewMode === 'map' && mapReady) {
      updateMapMarkers();
    }
  }, [drivers, viewMode, mapReady, updateMapMarkers]);

  // Fetch leaving-now notifications
  const fetchLeavingNowNotifications = async () => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/notifications`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (response.ok) {
        const data = await response.json();
        const leavingNotifs = (data.notifications || []).filter(
          (n: any) => n.type === 'leaving_now'
        );

        leavingNotifs.forEach((notif: any) => {
          if (!lastNotifiedLeaving.has(notif.id)) {
            // Show prominent alert
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification('🚐 Van Leaving NOW!', {
                body: `${notif.driverName} (${notif.carNumber}) is leaving now!`,
              });
            }
            toast(
              <div className="flex items-start gap-3">
                <Zap className="w-5 h-5 text-orange-500 mt-0.5" />
                <div>
                  <p className="font-bold text-orange-800">🚐 Van Leaving NOW!</p>
                  <p className="text-sm font-medium">{notif.driverName} ({notif.carNumber})</p>
                  <p className="text-xs text-muted-foreground">Hurry up — the van is departing!</p>
                </div>
              </div>,
              { duration: 8000 }
            );

            setLastNotifiedLeaving(prev => new Set([...prev, notif.id]));

            // Add to banner alerts (show for 60 seconds)
            setLeavingNowAlerts(prev => {
              const exists = prev.find(a => a.id === notif.id);
              if (!exists) {
                return [...prev, { ...notif, shownAt: Date.now() }];
              }
              return prev;
            });
          }
        });

        // Remove alerts older than 60 seconds
        setLeavingNowAlerts(prev => prev.filter(a => Date.now() - a.shownAt < 60000));
      }
    } catch (error) {
      console.error('Error fetching leaving notifications:', error);
    }
  };

  const handleWaitForMe = async (driverId: string, driverName: string) => {
    if (waitSentTo.has(driverId)) {
      toast.info('You already sent a wait request to this driver');
      return;
    }
    const url = `${apiUrl}/make-server-9ff07449/wait-request/create`;
    console.log('[WaitForMe] POST', url, { studentId: studentData.studentId, driverId });
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          studentId: studentData.studentId,
          studentName: studentData.name,
          driverId,
        }),
      });
      console.log('[WaitForMe] response status:', response.status);
      if (response.ok) {
        setWaitSentTo(prev => new Set([...prev, driverId]));
        toast.success(`✋ ${driverName} has been asked to wait for you!`);
      } else {
        const errText = await response.text();
        console.error('[WaitForMe] error response:', errText);
        toast.error(`Server error ${response.status}: ${errText}`);
      }
    } catch (err: any) {
      console.error('[WaitForMe] network error:', err);
      toast.error(`Network error: ${err?.message || 'Unknown'}`);
    }
  };

  // Fetch active drivers
  const fetchDrivers = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/drivers/active`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });

      if (response.ok) {
        const data = await response.json();
        const newDrivers = data.drivers || [];

        // Notifications for new trips
        newDrivers.forEach((driver: Driver) => {
          if (driver.tripStatus === 'active' && driver.tripDirection) {
            const tripKey = `${driver.id}-${driver.tripDirection}`;
            if (!lastNotifiedTrips.has(tripKey)) {
              if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('🚐 Trip Started!', {
                  body: `${driver.name} (${driver.carNumber}) → ${driver.tripDirection.replace('-', ' to ')}`,
                });
              }
              toast(
                <div className="flex items-start gap-3">
                  <BellRing className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <p className="font-medium">Trip Started!</p>
                    <p className="text-sm text-muted-foreground">
                      {driver.name} ({driver.carNumber}) - {driver.vehicleType}
                    </p>
                    <p className="text-sm text-blue-600 font-medium mt-1">
                      {driver.tripDirection.replace('-', ' → ').toUpperCase()}
                    </p>
                  </div>
                </div>,
                { duration: 5000 }
              );
              setLastNotifiedTrips(prev => new Set([...prev, tripKey]));
            }
          }
        });

        const activeTripKeys = new Set(
          newDrivers
            .filter((d: Driver) => d.tripStatus === 'active')
            .map((d: Driver) => `${d.id}-${d.tripDirection}`)
        );
        setLastNotifiedTrips(activeTripKeys);
        setDrivers(newDrivers);
      }
    } catch (error) {
      console.error('Error fetching drivers:', error);
      if (!silent) toast.error('Failed to load drivers');
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') toast.success('Push notifications enabled!');
      });
    }
  }, []);

  useEffect(() => {
    fetchDrivers();
    fetchLeavingNowNotifications();
    const interval = setInterval(() => {
      fetchDrivers(true);
      fetchLeavingNowNotifications();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleVanRequest = async () => {
    if (!requestForm.pickupLocation) {
      toast.error('Please enter pickup location');
      return;
    }

    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/van-request/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          studentId: studentData.studentId,
          studentName: studentData.name,
          ...requestForm,
        }),
      });

      if (response.ok) {
        toast.success('Van request sent successfully!');
        setIsRequestDialogOpen(false);
        setRequestForm({ pickupLocation: '', destination: '', message: '' });
      } else {
        toast.error('Failed to send request');
      }
    } catch (error) {
      console.error('Error sending van request:', error);
      toast.error('Failed to send request');
    }
  };

  const activeTrips = drivers.filter(d => d.tripStatus === 'active');
  const idleDrivers = drivers.filter(d => d.tripStatus === 'idle');

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      {/* Header */}
      <div className="bg-white shadow-sm sticky top-0 z-10">
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-xl font-bold">Campus Transport</h1>
              <p className="text-sm text-muted-foreground">
                Welcome, {studentData.name} · ID: {studentData.studentId}
              </p>
            </div>
            <div className="flex gap-2">
              <Dialog open={isRequestDialogOpen} onOpenChange={setIsRequestDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-gradient-to-r from-green-600 to-teal-600">
                    <Send className="w-4 h-4 mr-2" />
                    Request Van
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Request a Van</DialogTitle>
                    <DialogDescription>
                      Fill in your pickup details. All drivers will be notified.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="p-3 bg-green-50 rounded-lg border border-green-200 text-sm">
                      <span className="font-medium">Requesting as:</span> {studentData.name} ({studentData.studentId})
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="pickup">Pickup Location *</Label>
                      <Input
                        id="pickup"
                        placeholder="e.g., Dorm Building A"
                        value={requestForm.pickupLocation}
                        onChange={(e) => setRequestForm({ ...requestForm, pickupLocation: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="destination">Destination</Label>
                      <Input
                        id="destination"
                        placeholder="e.g., Main Campus"
                        value={requestForm.destination}
                        onChange={(e) => setRequestForm({ ...requestForm, destination: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="message">Additional Message</Label>
                      <Textarea
                        id="message"
                        placeholder="Any special requirements..."
                        value={requestForm.message}
                        onChange={(e) => setRequestForm({ ...requestForm, message: e.target.value })}
                        rows={3}
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={handleVanRequest}
                      className="flex-1 bg-gradient-to-r from-green-600 to-teal-600"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Send Request
                    </Button>
                    <Button variant="outline" onClick={() => setIsRequestDialogOpen(false)}>
                      Cancel
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              <Button onClick={() => fetchDrivers()} variant="outline" size="icon" disabled={isLoading}>
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {drivers.length} driver{drivers.length !== 1 ? 's' : ''} online
            </p>
            <div className="flex gap-2">
              <Button onClick={() => setViewMode('list')} variant={viewMode === 'list' ? 'default' : 'outline'} size="sm">
                <List className="w-4 h-4 mr-2" />List
              </Button>
              <Button onClick={() => setViewMode('map')} variant={viewMode === 'map' ? 'default' : 'outline'} size="sm">
                <MapIcon className="w-4 h-4 mr-2" />Map
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Leaving Now Alerts Banner */}
        {leavingNowAlerts.length > 0 && (
          <div className="space-y-2">
            {leavingNowAlerts.map(alert => (
              <div key={alert.id} className="bg-orange-500 text-white rounded-lg p-4 flex items-center gap-3 shadow-lg animate-pulse">
                <Zap className="w-6 h-6 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-bold text-base">🚐 Van Leaving NOW!</p>
                  <p className="text-sm opacity-90">{alert.driverName} ({alert.carNumber}) is departing — hurry up!</p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-white hover:bg-orange-600"
                  onClick={() => setLeavingNowAlerts(prev => prev.filter(a => a.id !== alert.id))}
                >
                  ✕
                </Button>
              </div>
            ))}
          </div>
        )}

        {drivers.length === 0 && !isLoading && (
          <Card>
            <CardContent className="pt-6 text-center">
              <Car className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No drivers are currently online</p>
            </CardContent>
          </Card>
        )}

        {/* Active Trips */}
        {activeTrips.length > 0 && viewMode === 'list' && (
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
              <Navigation className="w-4 h-4" />
              ACTIVE TRIPS ({activeTrips.length})
            </h2>
            <div className="space-y-3">
              {activeTrips.map(driver => <DriverCard key={driver.id} driver={driver} isActive onWaitForMe={handleWaitForMe} waitSentTo={waitSentTo} />)}
            </div>
          </div>
        )}

        {/* Idle Drivers */}
        {idleDrivers.length > 0 && viewMode === 'list' && (
          <div>
            <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
              <Car className="w-4 h-4" />
              AVAILABLE DRIVERS ({idleDrivers.length})
            </h2>
            <div className="space-y-3">
              {idleDrivers.map(driver => <DriverCard key={driver.id} driver={driver} isActive={false} onWaitForMe={handleWaitForMe} waitSentTo={waitSentTo} />)}
            </div>
          </div>
        )}

        {/* Map View - div always in DOM so Google Maps initializes correctly */}
        <div style={{ display: viewMode === 'map' ? 'block' : 'none' }}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                Live Driver Map
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {!mapReady ? (
                <div className="h-[400px] flex items-center justify-center bg-gray-50 rounded-b-lg">
                  <div className="text-center">
                    <RefreshCw className="w-8 h-8 text-muted-foreground animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Loading Google Maps...</p>
                  </div>
                </div>
              ) : null}
              <div ref={mapRef} className="w-full rounded-b-lg" style={{ height: '400px', display: mapReady ? 'block' : 'none' }} />
            </CardContent>
          </Card>
        </div>

        {/* Map legend */}
        {viewMode === 'map' && activeTrips.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">ACTIVE DRIVERS ON MAP</p>
            {activeTrips.map(driver => (
              <div key={driver.id} className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 bg-blue-600 rounded-full" />
                <span className="font-medium">{driver.name}</span>
                <span className="text-muted-foreground">· {driver.carNumber} · {driver.tripDirection?.replace('-', ' → ')}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DriverCard({ driver, isActive, onWaitForMe, waitSentTo }: {
  driver: Driver;
  isActive: boolean;
  onWaitForMe: (driverId: string, driverName: string) => void;
  waitSentTo: Set<string>;
}) {
  const alreadyWaiting = waitSentTo.has(driver.id);
  return (
    <Card className={isActive ? 'border-green-200 bg-green-50' : ''}>
      <CardContent className="pt-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-start gap-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isActive ? 'bg-green-600' : 'bg-blue-600'}`}>
              <Car className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-base">{driver.name}</h3>
              <p className="text-sm text-muted-foreground">{driver.carNumber}</p>
              <div className="flex items-center gap-2 mt-1">
                <Badge variant="outline" className="text-xs capitalize">{driver.vehicleType}</Badge>
                <Badge variant="outline" className="text-xs">{driver.capacity} seats</Badge>
              </div>
            </div>
          </div>
          {isActive && <div className="w-3 h-3 bg-green-600 rounded-full animate-pulse" />}
        </div>

        {isActive && driver.tripDirection && (
          <div className="bg-white rounded-lg p-3 mb-3">
            <div className="flex items-center gap-2 mb-1">
              <Navigation className="w-4 h-4 text-green-600" />
              <span className="text-sm font-medium text-green-900">Active Trip</span>
            </div>
            <p className="text-sm font-bold capitalize">
              {driver.tripDirection.replace('-', ' → ')}
            </p>
          </div>
        )}

        {driver.currentLocation && !isActive && (
          <div className="flex items-center gap-2 mb-3 text-sm">
            <MapPin className="w-4 h-4 text-blue-600" />
            <span>Currently at:</span>
            <Badge className="capitalize">{driver.currentLocation === 'dorm' ? '🏠 Dorm' : '🏫 Campus'}</Badge>
          </div>
        )}

        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm">Capacity</span>
          </div>
          <Badge variant={driver.isFull ? 'destructive' : 'default'} className="text-xs">
            {driver.isFull ? 'FULL' : 'AVAILABLE'}
          </Badge>
        </div>

        {/* Wait for Me button */}
        <Button
          onClick={() => onWaitForMe(driver.id, driver.name)}
          disabled={alreadyWaiting || driver.isFull}
          variant="outline"
          className={`w-full text-sm font-medium ${alreadyWaiting ? 'border-yellow-400 text-yellow-700 bg-yellow-50' : 'border-blue-300 text-blue-700 hover:bg-blue-50'}`}
          size="sm"
        >
          <Clock className="w-4 h-4 mr-2" />
          {alreadyWaiting ? '✅ Wait Request Sent' : '✋ Wait for Me (1-2 min)'}
        </Button>
      </CardContent>
    </Card>
  );
}
