import React, { memo } from 'react';

const Player = memo(({ player, isMe, onNameClick, lowQuality }) => {
    const isSpinning = player.spin_until > Date.now() / 1000;
    const isMagnet = player.magnet_until > Date.now() / 1000;

    return (
        <div
            className="absolute flex flex-col items-center justify-center transition-transform duration-100 ease-linear will-change-transform"
            style={{
                transform: `translate3d(${player.x}px, ${player.y}px, 0) translate(-50%, -50%)`,
                zIndex: Math.floor(player.y)
            }}
        >
            {/* Magnet Aura */}
            {isMagnet && !lowQuality && (
                <div className="absolute w-24 h-24 border-2 border-yellow-400 rounded-full animate-ping opacity-20 pointer-events-none" />
            )}

            <span className={`text-4xl select-none ${!lowQuality ? 'filter drop-shadow-md' : ''} ${isSpinning ? 'animate-spin' : 'animate-bounce-slow'}`}>
                {player.emoji}
            </span>
            <span
                className={`bg-black/50 text-white text-[10px] px-2 py-0.5 rounded-full mt-[-5px] whitespace-nowrap ${!lowQuality ? 'backdrop-blur-sm' : ''} ${isMe ? 'cursor-pointer hover:bg-black/70 pointer-events-auto' : ''}`}
                onClick={isMe ? onNameClick : undefined}
            >
                {player.name} {isMe && '✏️'}
            </span>
        </div>
    );
}, (prevProps, nextProps) => {
    // Custom comparison for performance
    return (
        prevProps.player.x === nextProps.player.x &&
        prevProps.player.y === nextProps.player.y &&
        prevProps.player.score === nextProps.player.score &&
        prevProps.player.emoji === nextProps.player.emoji &&
        prevProps.player.name === nextProps.player.name &&
        prevProps.player.spin_until === nextProps.player.spin_until &&
        prevProps.player.magnet_until === nextProps.player.magnet_until &&
        prevProps.isMe === nextProps.isMe &&
        prevProps.lowQuality === nextProps.lowQuality
    );
});

export default Player;
