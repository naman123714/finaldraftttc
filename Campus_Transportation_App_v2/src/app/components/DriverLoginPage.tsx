import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Car, LogIn, Shield } from 'lucide-react';
import { motion } from 'motion/react';

interface DriverLoginPageProps {
  onLogin: (name: string, carNumber: string, vehicleType: string) => Promise<void>;
  onBack: () => void;
}

export function DriverLoginPage({ onLogin, onBack }: DriverLoginPageProps) {
  const [name, setName] = useState('');
  const [carNumber, setCarNumber] = useState('');
  const [vehicleType, setVehicleType] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !carNumber || !vehicleType) {
      alert('Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      await onLogin(name, carNumber, vehicleType);
    } catch (error) {
      console.error('Login error:', error);
      alert('Failed to login. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getCapacity = (type: string) => {
    const capacityMap: Record<string, number> = {
      van: 12,
      coaster: 22,
      bus: 64,
    };
    return capacityMap[type] || 0;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900 flex items-center justify-center p-4">
      <Button
        onClick={onBack}
        variant="ghost"
        className="absolute top-4 left-4 text-white hover:bg-white/20"
      >
        ← Back
      </Button>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <Card className="shadow-2xl border-0">
          <CardHeader className="text-center space-y-4 pb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="mx-auto w-20 h-20 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center shadow-lg"
            >
              <Car className="w-10 h-10 text-white" />
            </motion.div>
            <div>
              <CardTitle className="text-3xl font-bold">Driver Portal</CardTitle>
              <CardDescription className="text-base mt-2">
                Login to start managing your trips
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-base">Full Name</Label>
                <Input
                  id="name"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-12 text-base"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="carNumber" className="text-base">Vehicle Number</Label>
                <Input
                  id="carNumber"
                  placeholder="e.g., ABC 1234"
                  value={carNumber}
                  onChange={(e) => setCarNumber(e.target.value)}
                  required
                  className="h-12 text-base"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="vehicleType" className="text-base">Vehicle Type</Label>
                <Select value={vehicleType} onValueChange={setVehicleType} required>
                  <SelectTrigger id="vehicleType" className="h-12 text-base">
                    <SelectValue placeholder="Select your vehicle type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="van">
                      <div className="flex items-center justify-between w-full">
                        <span>Van</span>
                        <span className="text-sm text-muted-foreground ml-4">12 seats</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="coaster">
                      <div className="flex items-center justify-between w-full">
                        <span>Coaster</span>
                        <span className="text-sm text-muted-foreground ml-4">22 seats</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="bus">
                      <div className="flex items-center justify-between w-full">
                        <span>Bus</span>
                        <span className="text-sm text-muted-foreground ml-4">64 seats</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {vehicleType && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="p-4 bg-blue-50 rounded-xl border border-blue-200"
                >
                  <p className="text-sm text-blue-900 flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    <span>
                      <strong>Capacity:</strong> {getCapacity(vehicleType)} passengers
                    </span>
                  </p>
                  <p className="text-xs text-blue-700 mt-2">
                    Your session will expire after 5 hours of inactivity
                  </p>
                </motion.div>
              )}

              <Button
                type="submit"
                className="w-full h-12 text-base bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 shadow-lg"
                size="lg"
                disabled={isLoading}
              >
                {isLoading ? (
                  'Logging in...'
                ) : (
                  <>
                    <LogIn className="w-5 h-5 mr-2" />
                    Login & Go Online
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-center text-muted-foreground">
                By logging in, you agree to follow campus transportation guidelines
                and maintain professional conduct.
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
