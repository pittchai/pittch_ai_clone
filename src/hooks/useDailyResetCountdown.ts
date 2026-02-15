import { useState, useEffect } from 'react';

interface CountdownTime {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  resetTimeLocal: string; // e.g., "4:00 PM" in user's local timezone
}

export const useDailyResetCountdown = (): CountdownTime | null => {
  const [timeRemaining, setTimeRemaining] = useState<CountdownTime | null>(null);

  useEffect(() => {
    const calculateTimeToMidnightUTC = (): CountdownTime => {
      const now = new Date();
      
      // Get next midnight UTC
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      
      const diff = tomorrow.getTime() - now.getTime();
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      const formatted = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
      
      // Format reset time in user's local timezone
      const resetTimeLocal = tomorrow.toLocaleTimeString([], { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      });
      
      return { hours, minutes, seconds, formatted, resetTimeLocal };
    };

    // Update immediately
    setTimeRemaining(calculateTimeToMidnightUTC());
    
    // Update every second
    const interval = setInterval(() => {
      setTimeRemaining(calculateTimeToMidnightUTC());
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  return timeRemaining;
};
