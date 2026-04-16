import React, { memo } from 'react';

const Enemy = memo(({ enemy, lowQuality }) => {
    return (
        <div
            className="absolute flex flex-col items-center transition-transform duration-100 ease-linear will-change-transform"
            style={{
                transform: `translate3d(${enemy.x}px, ${enemy.y}px, 0) translate(-50%, -50%)`,
                zIndex: 999
            }}
        >
            {/* Danger aura */}
            {!lowQuality && (
                <div className="absolute w-16 h-16 bg-red-500/30 rounded-full animate-ping pointer-events-none" />
            )}
            <span className={`text-4xl select-none ${!lowQuality ? 'filter drop-shadow-lg' : ''}`}>
                {enemy.emoji}
            </span>
            <span className="bg-red-600/80 text-white text-[9px] px-2 py-0.5 rounded-full mt-[-4px] whitespace-nowrap font-bold">
                THIEF!
            </span>
        </div>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.enemy.x === nextProps.enemy.x &&
        prevProps.enemy.y === nextProps.enemy.y &&
        prevProps.enemy.emoji === nextProps.enemy.emoji &&
        prevProps.lowQuality === nextProps.lowQuality
    );
});

export default Enemy;
