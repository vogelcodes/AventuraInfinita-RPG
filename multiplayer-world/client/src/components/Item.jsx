import React, { memo } from 'react';

const Item = memo(({ item, lowQuality }) => {
    const isDeployed = item.type === '🪤' && item.owner;

    return (
        <div
            className={`absolute ${isDeployed ? 'text-3xl opacity-60' : 'animate-pulse'} ${(item.type === '🍌' || item.type === '🌀') ? 'text-6xl' : (!isDeployed ? 'text-2xl' : '')}`}
            style={{
                // Optimizing position with transform
                transform: `translate3d(${item.x}px, ${item.y}px, 0) translate(-50%, -50%)`,
                left: 0, // Reset default
                top: 0   // Reset default
            }}
        >
            {item.type}
        </div>
    );
}, (prevProps, nextProps) => {
    return (
        prevProps.item.x === nextProps.item.x &&
        prevProps.item.y === nextProps.item.y &&
        prevProps.item.type === nextProps.item.type &&
        prevProps.item.owner === nextProps.item.owner &&
        prevProps.lowQuality === nextProps.lowQuality
    );
});

export default Item;
