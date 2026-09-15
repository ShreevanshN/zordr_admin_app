import { useState, useEffect } from 'react';

export const PrepTimer = ({ startTime, prepTimeMinutes }: { startTime: string, prepTimeMinutes: number }) => {
    const [timeLeft, setTimeLeft] = useState<string>("");
    const [isOverdue, setIsOverdue] = useState(false);

    useEffect(() => {
        const calculateTimeLeft = () => {
            const startTimestamp = new Date(startTime).getTime();
            const prepTimeMs = prepTimeMinutes * 60 * 1000;
            // Removed buffer: Exact prep time from acceptance
            const targetTime = startTimestamp + prepTimeMs;
            const now = new Date().getTime();
            const diff = targetTime - now;

            if (diff <= 0) {
                setTimeLeft("00:00");
                setIsOverdue(true);
                return;
            }

            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            setTimeLeft(`${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
            setIsOverdue(false);
        };

        calculateTimeLeft();
        const timer = setInterval(calculateTimeLeft, 1000);

        return () => clearInterval(timer);
    }, [startTime, prepTimeMinutes]);

    return (
        <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${isOverdue ? 'text-red-600 bg-red-100' : 'text-orange-600 bg-orange-100'}`}>
            {timeLeft}
        </span>
    );
};
