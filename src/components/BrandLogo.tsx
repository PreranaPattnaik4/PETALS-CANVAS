import React, { useState } from 'react';

const PETALS_LOGO_URL =
  'https://www.dropbox.com/scl/fi/x040w4safo16ojdk0p8ep/b30a63e6-edf4-45e8-9ab3-f4c640dff3d0.png?rlkey=4xzfip8o6dmii4u1yci39sw3f&st=retgnpwt&raw=1';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 28, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src={PETALS_LOGO_URL}
        alt="PETALS CANVAS logo"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-contain shrink-0 select-none ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 6C41 16 47 28 44 43C41 53 35.5 58 32 60C28.5 58 23 53 20 43C17 28 23 16 32 6Z"
        fill="#2B2825"
        fillOpacity="0.07"
        stroke="#2B2825"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M32 6C38 19 56 22 55 37C54 48 43 54 32 60"
        stroke="#8C6F4D"
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M32 6C26 19 8 22 9 37C10 48 21 54 32 60"
        stroke="#8C6F4D"
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line x1="32" y1="14" x2="32" y2="57" stroke="#2B2825" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="30" r="3.4" fill="#FAF8F4" stroke="#2B2825" strokeWidth="1.9" />
    </svg>
  );
};

