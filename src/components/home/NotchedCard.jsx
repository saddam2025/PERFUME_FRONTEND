import { useId } from "react";

const paths = (n) => ({
  none: "M0 0H100V100H0Z",
  topLeft: `M${n} 0H100V100H0V${n}Q${n} ${n} ${n} 0Z`,
  topRight: `M0 0H${100-n}Q${100-n} ${n} 100 ${n}V100H0Z`,
  bottomLeft: `M0 0H100V100H${n}Q${n} ${100-n} 0 ${100-n}Z`,
  bottomRight: `M0 0H100V${100-n}Q${100-n} ${100-n} ${100-n} 100H0Z`,
  topLeftBottomRight: `M${n} 0H100V${100-n}L${100-n} 100H0V${n}Q${n} ${n} ${n} 0Z`,
  topLeftTopRight: `M${n} 0H${100-n}Q${100-n} ${n} 100 ${n}V100H0V${n}Q${n} ${n} ${n} 0Z`,
  topLeftBottomLeft: `M${n} 0H100V100H${n}Q${n} ${100-n} 0 ${100-n}V${n}Q${n} ${n} ${n} 0Z`,
  topRightBottomRight: `M0 0H${100-n}Q${100-n} ${n} 100 ${n}V${100-n}Q${100-n} ${100-n} ${100-n} 100H0Z`,
  diagonalBottomRight: "M0 0H100V84L84 100H0Z",
});

export default function NotchedCard({ as: Element = "article", notchedCorners = "none", mirrored = false, className = "", children, ...props }) {
  const id = useId().replaceAll(":", "");
  const clipPath = paths(3.5)[notchedCorners] || paths(3.5).none;
  return <Element className={`notched-card ${className}`} {...props}>
    <svg className="notched-card-mask" aria-hidden="true" focusable="false">
      <defs><clipPath id={id} clipPathUnits="objectBoundingBox"><path d={clipPath} transform={mirrored ? "matrix(-0.01 0 0 0.01 1 0)" : "scale(.01)"} /></clipPath></defs>
    </svg>
    <div className="notched-card-shape" style={{ clipPath: `url(#${id})` }}>{children()}</div>
  </Element>;
}
