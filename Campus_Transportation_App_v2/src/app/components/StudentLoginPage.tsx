import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { GraduationCap, LogIn, UserCheck, Hash } from 'lucide-react';
import { motion } from 'motion/react';

interface StudentLoginPageProps {
  onLogin: (name: string, studentId: string) => Promise<void>;
  onBack: () => void;
}

export function StudentLoginPage({ onLogin, onBack }: StudentLoginPageProps) {
  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !studentId.trim()) {
      alert('Please fill in your name and student ID');
      return;
    }

    setIsLoading(true);
    try {
      await onLogin(name.trim(), studentId.trim());
    } catch (error) {
      console.error('Login error:', error);
      alert('Login failed. Please check your Name and Student ID.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-600 via-teal-600 to-cyan-700 flex items-center justify-center p-4">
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
              className="mx-auto w-20 h-20 bg-gradient-to-br from-green-600 to-teal-700 rounded-2xl flex items-center justify-center shadow-lg"
            >
              <GraduationCap className="w-10 h-10 text-white" />
            </motion.div>
            <div>
              <CardTitle className="text-3xl font-bold">Student Portal</CardTitle>
              <CardDescription className="text-base mt-2">
                Track campus transport in real-time
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-base">Full Name</Label>
                <div className="relative">
                  <UserCheck className="absolute left-3 top-3.5 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="name"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="h-12 text-base pl-10"
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="studentId" className="text-base">Student ID</Label>
                <div className="relative">
                  <Hash className="absolute left-3 top-3.5 w-5 h-5 text-muted-foreground" />
                  <Input
                    id="studentId"
                    placeholder="Enter your Student ID"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    required
                    className="h-12 text-base pl-10"
                    autoComplete="off"
                  />
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                transition={{ delay: 0.3 }}
                className="p-4 bg-green-50 rounded-xl border border-green-200"
              >
                <p className="text-sm text-green-900 flex items-start gap-2">
                  <UserCheck className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>
                    Enter your name and student ID to access real-time transport tracking.
                  </span>
                </p>
              </motion.div>

              <Button
                type="submit"
                className="w-full h-12 text-base bg-gradient-to-r from-green-600 to-teal-700 hover:from-green-700 hover:to-teal-800 shadow-lg"
                size="lg"
                disabled={isLoading}
              >
                {isLoading ? (
                  'Logging in...'
                ) : (
                  <>
                    <LogIn className="w-5 h-5 mr-2" />
                    Login to Student Portal
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-center text-muted-foreground">
                Need help? Contact campus admin for access assistance
              </p>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
