import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Car, 
  Trash2, 
  RefreshCw, 
  Users, 
  MessageSquare, 
  Activity,
  MapPin,
  Navigation,
  Map as MapIcon,
} from 'lucide-react';
import { toast } from 'sonner';

interface AdminDashboardFullProps {
  apiUrl: string;
  apiKey: string;
}

// Abu Dhabi coordinates
const CAMPUS_CENTER = { lat: 24.383333, lng: 54.583333 }; // 24°23'N 54°35'E
const DORM_CENTER   = { lat: 24.4,      lng: 54.583333 }; // 24°24'N 54°35'E

declare global {
  interface Window {
    initMap: () => void;
    google: any;
  }
}

export function AdminDashboardFull({ apiUrl, apiKey }: AdminDashboardFullProps) {
  const [drivers, setDrivers] = useState<any[]>([]);
  const [vanRequests, setVanRequests] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('drivers');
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

    const existingCallback = window.initMap;
    window.initMap = () => {
      setMapReady(true);
      if (existingCallback) existingCallback();
    };

    if (!document.getElementById('google-maps-script')) {
      const script = document.createElement('script');
      script.id = 'google-maps-script';
      script.src = 'https://maps.googleapis.com/maps/api/js?key=AIzaSyAOVYRIgupAurZup5y1PRh8Ismb1A3lLao&libraries=places&callback=initMap';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    } else {
      // Script already added, poll for google to become available
      const checkInterval = setInterval(() => {
        if (window.google && window.google.maps) {
          setMapReady(true);
          clearInterval(checkInterval);
        }
      }, 200);
    }
  }, []);

  // Initialize map — reset ref when tab changes so it re-init with correct container size
  useEffect(() => {
    if (!mapReady || activeTab !== 'map' || !mapRef.current) return;

    if (!googleMapRef.current) {
      googleMapRef.current = new window.google.maps.Map(mapRef.current, {
        center: CAMPUS_CENTER,
        zoom: 15,
        mapTypeId: 'roadmap',
      });

      // Static markers for campus & dorm
      [
        { pos: CAMPUS_CENTER, title: 'Campus', color: '#4ade80', border: '#166534' },
        { pos: DORM_CENTER,   title: 'Dorm',   color: '#818cf8', border: '#3730a3' },
      ].forEach(({ pos, title, color, border }) => {
        const marker = new window.google.maps.Marker({
          position: pos,
          map: googleMapRef.current,
          title,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 14,
            fillColor: color,
            fillOpacity: 0.9,
            strokeColor: border,
            strokeWeight: 2,
          },
        });
        const iw = new window.google.maps.InfoWindow({ content: `<b>${title}</b>` });
        marker.addListener('click', () => iw.open(googleMapRef.current, marker));
      });
    } else {
      // Map already exists — trigger resize so it fills the now-visible container
      setTimeout(() => {
        window.google.maps.event.trigger(googleMapRef.current, 'resize');
        googleMapRef.current.setCenter(CAMPUS_CENTER);
      }, 50);
    }
  }, [mapReady, activeTab]);

  // Update driver markers
  const updateMapMarkers = useCallback(() => {
    if (!googleMapRef.current || !window.google) return;

    const driversWithGps = drivers.filter(d => d.latitude !== null && d.longitude !== null);
    const currentIds = new Set(driversWithGps.map((d: any) => d.id));

    markersRef.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        marker.setMap(null);
        markersRef.current.delete(id);
      }
    });

    driversWithGps.forEach((driver: any) => {
      const position = { lat: driver.latitude, lng: driver.longitude };
      const color = driver.tripStatus === 'active' ? '#2563eb' : '#64748b';

      if (markersRef.current.has(driver.id)) {
        markersRef.current.get(driver.id).setPosition(position);
      } else {
        const marker = new window.google.maps.Marker({
          position,
          map: googleMapRef.current,
          title: `${driver.name} (${driver.carNumber})`,
          icon: {
            path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
            scale: 7,
            fillColor: color,
            fillOpacity: 1,
            strokeColor: '#fff',
            strokeWeight: 1,
          },
        });

        const iw = new window.google.maps.InfoWindow({
          content: `
            <div style="padding:6px;min-width:180px">
              <strong>${driver.name}</strong><br/>
              ${driver.carNumber} · ${driver.vehicleType} (${driver.capacity} seats)<br/>
              Status: <b>${driver.tripStatus === 'active' ? '🟢 Active Trip' : '🔵 Idle'}</b><br/>
              ${driver.tripDirection ? `Route: ${driver.tripDirection.replace('-', ' → ')}` : ''}<br/>
              ${driver.currentLocation ? `Location: ${driver.currentLocation}` : ''}
              ${driver.isFull ? '<br/><span style="color:red">⛔ FULL</span>' : ''}
              <br/><small>Updated: ${new Date(driver.lastUpdated).toLocaleTimeString()}</small>
            </div>
          `,
        });

        marker.addListener('click', () => iw.open(googleMapRef.current, marker));
        markersRef.current.set(driver.id, marker);
      }
    });
  }, [drivers]);

  useEffect(() => {
    if (activeTab === 'map' && mapReady) {
      updateMapMarkers();
    }
  }, [drivers, activeTab, mapReady, updateMapMarkers]);

  const fetchDrivers = async () => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/drivers/all`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (response.ok) {
        const data = await response.json();
        setDrivers(data.drivers || []);
      }
    } catch (error) {
      console.error('Error fetching drivers:', error);
    }
  };

  const fetchVanRequests = async () => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/van-requests`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (response.ok) {
        const data = await response.json();
        setVanRequests(data.requests || []);
      }
    } catch (error) {
      console.error('Error fetching van requests:', error);
    }
  };

  const handleDeleteDriver = async (driverId: string) => {
    if (!confirm('Remove this driver?')) return;
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/driver/${driverId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (response.ok) {
        toast.success('Driver removed');
        fetchDrivers();
      }
    } catch (error) {
      toast.error('Failed to remove driver');
    }
  };

  const handleUpdateRequestStatus = async (requestId: string, status: string) => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/van-request/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ requestId, status }),
      });
      if (response.ok) {
        toast.success(`Request marked as ${status}`);
        fetchVanRequests();
      }
    } catch (error) {
      toast.error('Failed to update request');
    }
  };

  useEffect(() => {
    fetchDrivers();
    fetchVanRequests();
    const interval = setInterval(() => {
      fetchDrivers();
      fetchVanRequests();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const activeDrivers = drivers.filter(d => d.isOnline);
  const activeTrips = drivers.filter(d => d.tripStatus === 'active');
  const pendingRequests = vanRequests.filter(r => r.status === 'pending');

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 to-white p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Drivers</p>
                  <p className="text-2xl font-bold">{drivers.length}</p>
                </div>
                <Car className="w-8 h-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Online</p>
                  <p className="text-2xl font-bold text-green-600">{activeDrivers.length}</p>
                </div>
                <Activity className="w-8 h-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Active Trips</p>
                  <p className="text-2xl font-bold text-blue-600">{activeTrips.length}</p>
                </div>
                <Navigation className="w-8 h-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Pending Requests</p>
                  <p className="text-2xl font-bold text-orange-600">{pendingRequests.length}</p>
                </div>
                <MessageSquare className="w-8 h-8 text-orange-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Admin Dashboard</CardTitle>
              <Button
                onClick={() => { fetchDrivers(); fetchVanRequests(); }}
                variant="outline"
                size="icon"
                disabled={isLoading}
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="drivers">
                  <Car className="w-4 h-4 mr-2" />
                  Drivers
                </TabsTrigger>
                <TabsTrigger value="map">
                  <MapIcon className="w-4 h-4 mr-2" />
                  Live Map
                </TabsTrigger>
                <TabsTrigger value="requests">
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Requests
                  {pendingRequests.length > 0 && (
                    <Badge variant="destructive" className="ml-2">{pendingRequests.length}</Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              {/* Drivers Tab */}
              <TabsContent value="drivers">
                <p className="text-sm text-muted-foreground mb-3">
                  {drivers.length} total · {activeDrivers.length} online · {activeTrips.length} on trip
                </p>
                {drivers.length === 0 ? (
                  <div className="text-center py-8">
                    <Car className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">No drivers yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {drivers.map((driver) => (
                      <Card key={driver.id} className={driver.tripStatus === 'active' ? 'border-green-200 bg-green-50' : ''}>
                        <CardContent className="pt-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-bold">{driver.name}</h3>
                                <Badge variant={driver.isOnline ? 'default' : 'secondary'}>
                                  {driver.isOnline ? 'Online' : 'Offline'}
                                </Badge>
                                {driver.tripStatus === 'active' && (
                                  <Badge className="bg-green-600">On Trip</Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground mb-2">{driver.carNumber} · {driver.vehicleType} · {driver.capacity} seats</p>
                              <div className="flex flex-wrap gap-2 text-xs">
                                {driver.currentLocation && (
                                  <span className="flex items-center gap-1 text-blue-700">
                                    <MapPin className="w-3 h-3" />
                                    {driver.currentLocation === 'dorm' ? '🏠 Dorm' : '🏫 Campus'}
                                  </span>
                                )}
                                {driver.tripDirection && (
                                  <span className="flex items-center gap-1 text-green-700">
                                    <Navigation className="w-3 h-3" />
                                    {driver.tripDirection.replace('-', ' → ')}
                                  </span>
                                )}
                                {driver.latitude && (
                                  <span className="text-gray-500">
                                    GPS: {driver.latitude.toFixed(4)}, {driver.longitude.toFixed(4)}
                                  </span>
                                )}
                                {driver.isFull && (
                                  <Badge variant="destructive" className="text-xs">FULL</Badge>
                                )}
                              </div>
                            </div>
                            <Button
                              onClick={() => handleDeleteDriver(driver.id)}
                              variant="ghost"
                              size="icon"
                              className="text-destructive flex-shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Live Map Tab */}
              <TabsContent value="map">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="w-3 h-3 rounded-full bg-blue-600" />
                    <span>Active driver</span>
                    <div className="w-3 h-3 rounded-full bg-slate-400 ml-2" />
                    <span>Idle driver</span>
                    <div className="w-3 h-3 rounded-full bg-green-400 ml-2" />
                    <span>Campus</span>
                    <div className="w-3 h-3 rounded-full bg-indigo-400 ml-2" />
                    <span>Dorm</span>
                  </div>

                  {!mapReady && (
                    <div className="h-[480px] flex items-center justify-center bg-gray-50 rounded-lg border">
                      <div className="text-center">
                        <RefreshCw className="w-8 h-8 text-muted-foreground animate-spin mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">Loading Google Maps...</p>
                      </div>
                    </div>
                  )}
                  {/* Map div is always rendered so Google Maps initializes into a real container */}
                  <div
                    ref={mapRef}
                    className="w-full rounded-lg border"
                    style={{ height: '480px', display: mapReady ? 'block' : 'none' }}
                  />

                  {/* Driver list under map */}
                  {drivers.filter(d => d.latitude).length === 0 && (
                    <p className="text-sm text-center text-muted-foreground py-2">
                      No drivers currently sharing GPS location
                    </p>
                  )}
                  {drivers.filter(d => d.latitude).map(driver => (
                    <div key={driver.id} className="flex items-center gap-3 text-sm p-2 rounded-lg bg-gray-50">
                      <div className={`w-2 h-2 rounded-full ${driver.tripStatus === 'active' ? 'bg-blue-600' : 'bg-slate-400'}`} />
                      <span className="font-medium">{driver.name}</span>
                      <span className="text-muted-foreground">{driver.carNumber}</span>
                      {driver.tripDirection && (
                        <Badge variant="outline" className="text-xs">
                          {driver.tripDirection.replace('-', ' → ')}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </TabsContent>

              {/* Requests Tab */}
              <TabsContent value="requests">
                {vanRequests.length === 0 ? (
                  <div className="text-center py-8">
                    <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground">No van requests yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {vanRequests
                      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                      .map((request) => (
                      <Card
                        key={request.id}
                        className={request.status === 'pending' ? 'border-orange-200 bg-orange-50' : ''}
                      >
                        <CardContent className="pt-4">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              {/* Student identity - always visible */}
                              <div className="flex items-center gap-2 mb-2">
                                <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                                  <Users className="w-4 h-4 text-white" />
                                </div>
                                <div>
                                  <p className="font-bold">{request.studentName}</p>
                                  <p className="text-xs text-muted-foreground">
                                    ID: {request.studentId}
                                  </p>
                                </div>
                              </div>

                              <div className="space-y-1 ml-10">
                                <p className="text-sm">
                                  <span className="text-muted-foreground">Pickup:</span>{' '}
                                  <span className="font-medium">{request.pickupLocation}</span>
                                </p>
                                {request.destination && request.destination !== 'Not specified' && (
                                  <p className="text-sm">
                                    <span className="text-muted-foreground">Destination:</span>{' '}
                                    {request.destination}
                                  </p>
                                )}
                                {request.message && (
                                  <p className="text-sm text-gray-600 italic">"{request.message}"</p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                  {new Date(request.timestamp).toLocaleString()}
                                </p>
                              </div>

                              <div className="flex gap-2 mt-3 ml-10">
                                <Badge
                                  variant={request.status === 'pending' ? 'default' : 'secondary'}
                                >
                                  {request.status}
                                </Badge>
                                {request.status === 'pending' && (
                                  <>
                                    <Button
                                      size="sm"
                                      className="h-6 text-xs bg-green-600"
                                      onClick={() => handleUpdateRequestStatus(request.id, 'acknowledged')}
                                    >
                                      Acknowledge
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-6 text-xs"
                                      onClick={() => handleUpdateRequestStatus(request.id, 'resolved')}
                                    >
                                      Resolve
                                    </Button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
