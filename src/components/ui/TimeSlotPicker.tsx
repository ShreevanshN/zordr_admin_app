import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Clock, CheckCircle2 } from "lucide-react";
import { formatDisplayTime, isPastSlot } from "@/utils/timeSlots";

interface TimeSlot {
    time: string;
    available: boolean;
    ordersCount: number;
    maxOrders: number;
    isPast: boolean;
}

interface TimeSlotPickerProps {
    slots: string[];
    selected: string | null;
    onSelect: (slot: string) => void;
    maxOrdersPerSlot?: number;
    currentOrders?: Record<string, number>;
    className?: string;
}

export function TimeSlotPicker({
    slots,
    selected,
    onSelect,
    maxOrdersPerSlot = 20,
    currentOrders = {},
    className,
}: TimeSlotPickerProps) {
    const prepareSlots = (): TimeSlot[] => {
        return slots.map((time) => {
            const ordersCount = currentOrders[time] || 0;
            const isPast = isPastSlot(time);
            const available = !isPast && ordersCount < maxOrdersPerSlot;

            return {
                time,
                available,
                ordersCount,
                maxOrders: maxOrdersPerSlot,
                isPast,
            };
        });
    };

    const timeSlots = prepareSlots();

    return (
        <Card className={cn("p-6", className)}>
            <div className="space-y-4">
                <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-primary" />
                    <Label className="text-base font-semibold">Select Pickup Time</Label>
                </div>

                <div className="grid grid-cols-4 gap-3">
                    {timeSlots.map((slot) => {
                        const isSelected = selected === slot.time;
                        const isDisabled = !slot.available;
                        const isFull = slot.ordersCount >= slot.maxOrders;

                        return (
                            <button
                                key={slot.time}
                                onClick={() => slot.available && onSelect(slot.time)}
                                disabled={isDisabled}
                                className={cn(
                                    "relative p-3 rounded-lg border-2 transition-all duration-200",
                                    "flex flex-col items-center justify-center gap-1",
                                    "hover:scale-105 active:scale-95",
                                    isSelected && "border-primary bg-primary/10 shadow-md",
                                    !isSelected && !isDisabled && "border-border hover:border-primary/50 hover:bg-accent",
                                    isDisabled && "opacity-40 cursor-not-allowed hover:scale-100"
                                )}
                            >
                                {/* Time */}
                                <span
                                    className={cn(
                                        "text-sm font-semibold",
                                        isSelected && "text-primary",
                                        !isSelected && !isDisabled && "text-foreground",
                                        isDisabled && "text-muted-foreground"
                                    )}
                                >
                                    {formatDisplayTime(slot.time)}
                                </span>

                                {/* Capacity Indicator */}
                                {!slot.isPast && (
                                    <span
                                        className={cn(
                                            "text-xs font-medium",
                                            isFull && "text-destructive",
                                            !isFull && slot.ordersCount > slot.maxOrders * 0.7 && "text-yellow-600",
                                            !isFull && slot.ordersCount <= slot.maxOrders * 0.7 && "text-muted-foreground"
                                        )}
                                    >
                                        {slot.ordersCount}/{slot.maxOrders}
                                    </span>
                                )}

                                {/* Past Indicator */}
                                {slot.isPast && (
                                    <span className="text-xs text-muted-foreground">Past</span>
                                )}

                                {/* Full Indicator */}
                                {isFull && !slot.isPast && (
                                    <span className="text-xs text-destructive font-medium">Full</span>
                                )}

                                {/* Selected Check */}
                                {isSelected && (
                                    <div className="absolute -top-1 -right-1">
                                        <CheckCircle2 className="h-5 w-5 text-primary fill-primary-foreground" />
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Legend */}
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-muted-foreground border-t">
                    <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 rounded border-2 border-primary bg-primary/10" />
                        <span>Selected</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 rounded border-2 border-border" />
                        <span>Available</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div className="w-3 h-3 rounded border-2 border-border opacity-40" />
                        <span>Unavailable</span>
                    </div>
                </div>
            </div>
        </Card>
    );
}
