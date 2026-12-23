import React from 'react';

export const BrandLogo = ({ className = 'h-10 w-auto' }) => {
  return (
    <img
      src="/logo.png"
      alt="Sri Rama Engineering Stores"
      className={`${className} object-contain select-none`}
    />
  );
};
