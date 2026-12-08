import React from 'react';
import { getColorStyle } from '../../utils/productColorCoding';

interface ProductBadgeProps {
  name: string;
  colorKey?: string;
  /** Kept for backwards-compatible callers; badge rendering never resolves identity from it. */
  productId?: string;
  variant?: string;
  className?: string;
  showDot?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const ProductBadge: React.FC<ProductBadgeProps> = ({
  name,
  colorKey,
  variant,
  className = '',
  showDot = true,
  size = 'md'
}) => {
  // Product identity and its color are resolved before rendering this component.
  // A neutral fallback avoids assigning identity or colors from the table UI.
  const color = getColorStyle(colorKey);

  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5'
  };

  return (
    <div className={`inline-flex flex-col items-start gap-1 max-w-full ${className}`}>
      {/* Product Tag Badge */}
      <span
        title={name}
        style={{
          backgroundColor: color.hexBg,
          color: color.hexText,
          borderColor: color.hexBorder
        }}
        className={`inline-flex items-center gap-1.5 font-bold rounded-lg border shadow-2xs transition-colors truncate max-w-full ${sizeClasses[size]}`}
      >
        {showDot && (
          <span
            style={{ backgroundColor: color.hexDot }}
            className="w-1.5 h-1.5 rounded-full shrink-0"
          />
        )}
        <span className="truncate">{name || 'Sản phẩm'}</span>
      </span>

      {/* Product Variant Text */}
      {variant && variant.trim() !== '' && (
        <span title={variant} className="text-[11px] text-slate-500 font-medium px-0.5 truncate max-w-full">
          {variant}
        </span>
      )}
    </div>
  );
};
